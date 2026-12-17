<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceSetting;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InvoiceService
{
    /**
     * Preview the next auto-generated invoice number for display purposes.
     */
    public function previewNextInvoiceNumber(User $user, ?InvoiceSetting $settings = null): string
    {
        $settings = $settings ?? $user->invoiceSetting()->first();
        $prefix = $settings?->invoice_prefix ?: 'INV';
        $startingNumber = max(1, (int) ($settings?->starting_invoice_number ?? 1));

        $nextSequence = $this->resolveNextSequenceNumber($user, $prefix, $startingNumber, lockRows: false);

        return $this->formatInvoiceNumber($prefix, $nextSequence);
    }

    /**
     * Calculate line totals, subtotal, tax amount, and grand total using exact fixed-point decimal arithmetic.
     *
     * @param  array<int, array{product_id?: int|null, product_name: string, description?: string|null, quantity: numeric-string|int|float, unit_price: numeric-string|int|float}>  $items
     * @return array{
     *     subtotal: string,
     *     tax_percentage: string,
     *     tax_amount: string,
     *     grand_total: string,
     *     items: array<int, array{product_id: int|null, product_name: string, description: string|null, quantity: string, unit_price: string, line_total: string}>
     * }
     */
    public function calculateTotals(array $items, string|int|float|null $taxPercentage): array
    {
        $subtotalScaled = '0';
        $calculatedItems = [];

        foreach ($items as $item) {
            $quantityScaled = $this->parseScaled((string) $item['quantity']);
            $unitPriceScaled = $this->parseScaled((string) $item['unit_price']);

            $rawLineTotalScaled = $this->multiplyBigInts($quantityScaled, $unitPriceScaled);
            $lineTotalScaled = $this->dividePow10RoundHalfUp($rawLineTotalScaled, 2);

            $subtotalScaled = $this->addBigInts($subtotalScaled, $lineTotalScaled);

            $calculatedItems[] = [
                'product_id' => $item['product_id'] ?? null,
                'product_name' => $item['product_name'],
                'description' => $item['description'] ?? null,
                'quantity' => $this->formatScaled($quantityScaled),
                'unit_price' => $this->formatScaled($unitPriceScaled),
                'line_total' => $this->formatScaled($lineTotalScaled),
            ];
        }

        $taxPctScaled = $this->parseScaled((string) ($taxPercentage ?? '0.00'));
        $rawTaxScaled = $this->multiplyBigInts($subtotalScaled, $taxPctScaled);
        $taxAmountScaled = $this->dividePow10RoundHalfUp($rawTaxScaled, 4);
        $grandTotalScaled = $this->addBigInts($subtotalScaled, $taxAmountScaled);

        return [
            'subtotal' => $this->formatScaled($subtotalScaled),
            'tax_percentage' => $this->formatScaled($taxPctScaled),
            'tax_amount' => $this->formatScaled($taxAmountScaled),
            'grand_total' => $this->formatScaled($grandTotalScaled),
            'items' => $calculatedItems,
        ];
    }

    /**
     * Validate ownership, compute totals server-side, and persist invoice + items atomically.
     *
     * @param  array<string, mixed>  $validated
     */
    public function createInvoice(User $user, array $validated): Invoice
    {
        return DB::transaction(function () use ($user, $validated): Invoice {
            // Lock user row to serialize concurrent invoice number generation per account
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            $customer = Customer::withTrashed()->find($validated['customer_id']);

            if (! $customer || $customer->trashed()) {
                throw ValidationException::withMessages([
                    'customer_id' => ['The selected customer is invalid.'],
                ]);
            }

            if (! $customer->isOwnedBy($user)) {
                abort(403, 'You do not have permission to use the selected customer.');
            }

            $productIds = collect($validated['items'])
                ->pluck('product_id')
                ->filter(fn ($id) => $id !== null)
                ->unique()
                ->values()
                ->all();

            $products = $productIds !== []
                ? Product::withTrashed()->whereIn('id', $productIds)->get()->keyBy('id')
                : collect();

            $resolvedItems = [];

            foreach ($validated['items'] as $index => $itemInput) {
                $productId = $itemInput['product_id'] ?? null;

                if ($productId !== null) {
                    /** @var Product|null $product */
                    $product = $products->get((int) $productId);

                    if (! $product || $product->trashed()) {
                        throw ValidationException::withMessages([
                            "items.{$index}.product_id" => ['The selected product is invalid.'],
                        ]);
                    }

                    if (! $product->isOwnedBy($user)) {
                        abort(403, 'You do not have permission to use one or more selected products.');
                    }

                    $resolvedItems[] = [
                        'product_id' => $product->id,
                        'product_name' => filled($itemInput['product_name'] ?? null)
                            ? (string) $itemInput['product_name']
                            : $product->name,
                        'description' => array_key_exists('description', $itemInput)
                            ? $itemInput['description']
                            : $product->description,
                        'quantity' => $itemInput['quantity'],
                        'unit_price' => $itemInput['unit_price'],
                    ];
                } else {
                    $resolvedItems[] = [
                        'product_id' => null,
                        'product_name' => (string) $itemInput['product_name'],
                        'description' => $itemInput['description'] ?? null,
                        'quantity' => $itemInput['quantity'],
                        'unit_price' => $itemInput['unit_price'],
                    ];
                }
            }

            $settings = $user->invoiceSetting()->lockForUpdate()->first();

            if (! $settings) {
                $settings = $user->invoiceSetting()->create([
                    'business_name' => $user->name,
                    'business_email' => $user->email,
                    'currency' => 'USD',
                    'invoice_prefix' => 'INV',
                    'starting_invoice_number' => 1,
                    'default_tax_percentage' => '0.00',
                ]);
            }

            $invoiceNumber = $this->generateUniqueInvoiceNumber($user, $settings);
            $calculated = $this->calculateTotals($resolvedItems, $settings->default_tax_percentage ?? '0.00');

            $invoice = $user->invoices()->create([
                'customer_id' => $customer->id,
                'invoice_number' => $invoiceNumber,
                'invoice_date' => $validated['invoice_date'],
                'due_date' => $validated['due_date'],
                'currency' => $settings->currency ?: 'USD',
                'subtotal' => $calculated['subtotal'],
                'tax_percentage' => $calculated['tax_percentage'],
                'tax_amount' => $calculated['tax_amount'],
                'grand_total' => $calculated['grand_total'],
                'customer_name_snapshot' => $customer->name,
                'customer_email_snapshot' => $customer->email,
                'customer_phone_snapshot' => $customer->phone,
                'customer_address_snapshot' => $customer->address,
            ]);

            $invoice->items()->createMany($calculated['items']);

            return $invoice->load('items');
        });
    }

    /**
     * Generate a guaranteed-unique invoice number for the user inside an active transaction.
     */
    private function generateUniqueInvoiceNumber(User $user, InvoiceSetting $settings): string
    {
        $prefix = $settings->invoice_prefix ?: 'INV';
        $startingNumber = max(1, (int) ($settings->starting_invoice_number ?? 1));

        $nextSequence = $this->resolveNextSequenceNumber($user, $prefix, $startingNumber, lockRows: true);
        $candidate = $this->formatInvoiceNumber($prefix, $nextSequence);

        while (Invoice::ownedBy($user)->where('invoice_number', $candidate)->lockForUpdate()->exists()) {
            $nextSequence++;
            $candidate = $this->formatInvoiceNumber($prefix, $nextSequence);
        }

        return $candidate;
    }

    private function resolveNextSequenceNumber(User $user, string $prefix, int $startingNumber, bool $lockRows): int
    {
        $query = Invoice::ownedBy($user)->where('invoice_number', 'like', $prefix.'-%');

        if ($lockRows) {
            $query->lockForUpdate();
        }

        $existingNumbers = $query->pluck('invoice_number');
        $maxExisting = 0;
        $prefixLength = strlen($prefix) + 1;

        foreach ($existingNumbers as $number) {
            $suffix = substr($number, $prefixLength);
            if ($suffix !== '' && ctype_digit($suffix)) {
                $maxExisting = max($maxExisting, (int) $suffix);
            }
        }

        return max($startingNumber, $maxExisting + 1);
    }

    private function formatInvoiceNumber(string $prefix, int $sequence): string
    {
        return sprintf('%s-%04d', $prefix, $sequence);
    }

    /**
     * Parse a non-negative decimal string (up to 2 decimal places) into a base-10 integer string scaled by 100.
     */
    private function parseScaled(string $value): string
    {
        $trimmed = trim($value);
        if ($trimmed === '') {
            return '0';
        }

        $parts = explode('.', $trimmed, 2);
        $whole = ltrim($parts[0] === '' ? '0' : $parts[0], '0');
        $frac = substr(str_pad($parts[1] ?? '', 2, '0'), 0, 2);

        $scaled = ltrim(($whole === '' ? '0' : $whole).$frac, '0');

        return $scaled === '' ? '0' : $scaled;
    }

    /**
     * Format a base-10 integer string scaled by 100 into a 2-decimal string.
     */
    private function formatScaled(string $scaled): string
    {
        $padded = str_pad($scaled, 3, '0', STR_PAD_LEFT);

        return substr($padded, 0, -2).'.'.substr($padded, -2);
    }

    private function addBigInts(string $a, string $b): string
    {
        $i = strlen($a) - 1;
        $j = strlen($b) - 1;
        $carry = 0;
        $result = '';

        while ($i >= 0 || $j >= 0 || $carry > 0) {
            $digitA = $i >= 0 ? (int) $a[$i] : 0;
            $digitB = $j >= 0 ? (int) $b[$j] : 0;
            $sum = $digitA + $digitB + $carry;
            $result = (string) ($sum % 10).$result;
            $carry = intdiv($sum, 10);
            $i--;
            $j--;
        }

        $trimmed = ltrim($result, '0');

        return $trimmed === '' ? '0' : $trimmed;
    }

    private function multiplyBigInts(string $a, string $b): string
    {
        if ($a === '0' || $b === '0') {
            return '0';
        }

        $lenA = strlen($a);
        $lenB = strlen($b);
        $product = array_fill(0, $lenA + $lenB, 0);

        for ($i = $lenA - 1; $i >= 0; $i--) {
            $digitA = (int) $a[$i];
            for ($j = $lenB - 1; $j >= 0; $j--) {
                $sum = $digitA * (int) $b[$j] + $product[$i + $j + 1];
                $product[$i + $j + 1] = $sum % 10;
                $product[$i + $j] += intdiv($sum, 10);
            }
        }

        $result = ltrim(implode('', $product), '0');

        return $result === '' ? '0' : $result;
    }

    private function dividePow10RoundHalfUp(string $scaled, int $dropDigits): string
    {
        $padded = str_pad($scaled, $dropDigits + 1, '0', STR_PAD_LEFT);
        $quotient = substr($padded, 0, -$dropDigits);
        $remainder = substr($padded, -$dropDigits);
        $half = '5'.str_repeat('0', $dropDigits - 1);

        if ($remainder >= $half) {
            $quotient = $this->addBigInts($quotient, '1');
        }

        $trimmed = ltrim($quotient, '0');

        return $trimmed === '' ? '0' : $trimmed;
    }
}

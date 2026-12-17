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
     * Calculate line totals, subtotal, tax amount, and grand total using bcmath.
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
        $subtotal = '0.00';
        $calculatedItems = [];

        foreach ($items as $item) {
            $quantity = $this->normalizeDecimal((string) $item['quantity']);
            $unitPrice = $this->normalizeDecimal((string) $item['unit_price']);

            $rawLineTotal = bcmul($quantity, $unitPrice, 6);
            $lineTotal = $this->roundHalfUp($rawLineTotal);

            $subtotal = bcadd($subtotal, $lineTotal, 2);

            $calculatedItems[] = [
                'product_id' => $item['product_id'] ?? null,
                'product_name' => $item['product_name'],
                'description' => $item['description'] ?? null,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'line_total' => $lineTotal,
            ];
        }

        $taxPct = $this->normalizeDecimal((string) ($taxPercentage ?? '0.00'));
        $rawTaxAmount = bcdiv(bcmul($subtotal, $taxPct, 6), '100', 6);
        $taxAmount = $this->roundHalfUp($rawTaxAmount);
        $grandTotal = bcadd($subtotal, $taxAmount, 2);

        return [
            'subtotal' => $subtotal,
            'tax_percentage' => $taxPct,
            'tax_amount' => $taxAmount,
            'grand_total' => $grandTotal,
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

    private function normalizeDecimal(string $value): string
    {
        return bcadd(trim($value), '0', 2);
    }

    private function roundHalfUp(string $value): string
    {
        return bcadd(bcadd($value, '0.005', 6), '0', 2);
    }
}

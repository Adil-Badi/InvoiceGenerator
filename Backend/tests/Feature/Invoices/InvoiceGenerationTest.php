<?php

namespace Tests\Feature\Invoices;

use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\User;
use App\Services\InvoiceService;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoiceGenerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_cannot_create_invoices(): void
    {
        $this->postJson('/api/invoices', [])->assertUnauthorized();
    }

    public function test_user_can_create_single_product_invoice_with_snapshots(): void
    {
        $user = User::factory()->create();
        $user->invoiceSetting()->create([
            'business_name' => 'Studio One',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1001,
            'default_tax_percentage' => '10.00',
        ]);

        $customer = Customer::factory()->for($user)->create([
            'name' => 'Acme Corp',
            'email' => 'ap@acme.test',
            'phone' => '555-1234',
            'address' => '100 Main St',
        ]);

        $product = Product::factory()->for($user)->create([
            'name' => 'Consulting',
            'description' => 'Hourly architecture review',
            'price' => '200.00',
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/invoices', [
            'user_id' => 99999,
            'invoice_number' => 'FORGED-999',
            'subtotal' => '1.00',
            'tax_amount' => '0.00',
            'grand_total' => '1.00',
            'customer_id' => $customer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-31',
            'items' => [
                [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'description' => $product->description,
                    'quantity' => '2',
                    'unit_price' => '200.00',
                ],
            ],
        ]);

        $response->assertCreated()
            ->assertJsonPath('invoice.user_id', $user->id)
            ->assertJsonPath('invoice.invoice_number', 'INV-1001')
            ->assertJsonPath('invoice.currency', 'USD')
            ->assertJsonPath('invoice.subtotal', '400.00')
            ->assertJsonPath('invoice.tax_percentage', '10.00')
            ->assertJsonPath('invoice.tax_amount', '40.00')
            ->assertJsonPath('invoice.grand_total', '440.00')
            ->assertJsonPath('invoice.customer_name_snapshot', 'Acme Corp')
            ->assertJsonPath('invoice.customer_email_snapshot', 'ap@acme.test')
            ->assertJsonCount(1, 'invoice.items')
            ->assertJsonPath('invoice.items.0.line_total', '400.00');
    }

    public function test_user_can_create_multiple_product_and_custom_item_invoice_with_quantity_and_price_overrides(): void
    {
        $user = User::factory()->create();
        $user->invoiceSetting()->create([
            'business_name' => 'Multi Co',
            'currency' => 'EUR',
            'invoice_prefix' => 'MC',
            'starting_invoice_number' => 1,
            'default_tax_percentage' => '0.00',
        ]);

        $customer = Customer::factory()->for($user)->create();
        $productA = Product::factory()->for($user)->create([
            'name' => 'Design Sprint',
            'price' => '500.00',
        ]);
        $productB = Product::factory()->for($user)->create([
            'name' => 'Hosting',
            'price' => '25.00',
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/invoices', [
            'customer_id' => $customer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-24',
            'items' => [
                [
                    'product_id' => $productA->id,
                    'product_name' => 'Design Sprint',
                    'quantity' => '2.5',
                    'unit_price' => '450.00', // Overridden on invoice
                ],
                [
                    'product_id' => $productB->id,
                    'product_name' => 'Hosting',
                    'quantity' => '3',
                    'unit_price' => '25.00',
                ],
                [
                    'product_id' => null,
                    'product_name' => 'Custom Rush Fee',
                    'description' => 'Weekend delivery surcharge',
                    'quantity' => '1',
                    'unit_price' => '75.50',
                ],
            ],
        ]);

        // 2.5 * 450 = 1125.00; 3 * 25 = 75.00; 1 * 75.50 = 75.50 => Subtotal 1275.50
        $response->assertCreated()
            ->assertJsonPath('invoice.invoice_number', 'MC-0001')
            ->assertJsonPath('invoice.subtotal', '1275.50')
            ->assertJsonPath('invoice.tax_amount', '0.00')
            ->assertJsonPath('invoice.grand_total', '1275.50')
            ->assertJsonCount(3, 'invoice.items')
            ->assertJsonPath('invoice.items.0.line_total', '1125.00')
            ->assertJsonPath('invoice.items.1.line_total', '75.00')
            ->assertJsonPath('invoice.items.2.product_id', null)
            ->assertJsonPath('invoice.items.2.product_name', 'Custom Rush Fee')
            ->assertJsonPath('invoice.items.2.line_total', '75.50');

        // Changing price on invoice must NOT alter original product price
        $this->assertSame('500.00', $productA->fresh()->price);
    }

    public function test_decimal_precision_and_tax_calculations_are_exact(): void
    {
        $service = new InvoiceService;

        // Binary float traps: 0.10 + 0.20 = 0.30; 19.99 * 3 = 59.97; 10.125 half-up = 10.13
        $result = $service->calculateTotals([
            ['product_name' => 'Item 1', 'quantity' => '1', 'unit_price' => '0.10'],
            ['product_name' => 'Item 2', 'quantity' => '1', 'unit_price' => '0.20'],
            ['product_name' => 'Item 3', 'quantity' => '3', 'unit_price' => '19.99'],
            ['product_name' => 'Item 4', 'quantity' => '0.50', 'unit_price' => '20.25'], // 10.125 -> 10.13
        ], '18.50');

        // Subtotal = 0.10 + 0.20 + 59.97 + 10.13 = 70.40
        // Tax = 70.40 * 18.50 / 100 = 13.024 -> 13.02
        // Grand Total = 70.40 + 13.02 = 83.42
        $this->assertSame('70.40', $result['subtotal']);
        $this->assertSame('18.50', $result['tax_percentage']);
        $this->assertSame('13.02', $result['tax_amount']);
        $this->assertSame('83.42', $result['grand_total']);
    }

    public function test_invalid_or_deleted_customer_and_product_ids_are_rejected(): void
    {
        $user = User::factory()->create();
        $deletedCustomer = Customer::factory()->for($user)->create();
        $deletedCustomer->delete();

        $activeCustomer = Customer::factory()->for($user)->create();
        $deletedProduct = Product::factory()->for($user)->create();
        $deletedProduct->delete();

        Sanctum::actingAs($user);

        // Nonexistent customer
        $this->postJson('/api/invoices', [
            'customer_id' => 999999,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [
                ['product_name' => 'Custom', 'quantity' => 1, 'unit_price' => 10],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['customer_id']);

        // Soft-deleted customer
        $this->postJson('/api/invoices', [
            'customer_id' => $deletedCustomer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [
                ['product_name' => 'Custom', 'quantity' => 1, 'unit_price' => 10],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['customer_id']);

        // Nonexistent product
        $this->postJson('/api/invoices', [
            'customer_id' => $activeCustomer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [
                ['product_id' => 999999, 'product_name' => 'Ghost', 'quantity' => 1, 'unit_price' => 10],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['items.0.product_id']);

        // Soft-deleted product
        $this->postJson('/api/invoices', [
            'customer_id' => $activeCustomer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [
                ['product_id' => $deletedProduct->id, 'product_name' => 'Old', 'quantity' => 1, 'unit_price' => 10],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['items.0.product_id']);

        $this->assertDatabaseCount('invoices', 0);
        $this->assertDatabaseCount('invoice_items', 0);
    }

    public function test_user_a_cannot_create_invoice_using_user_bs_customer_or_product(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $customerA = Customer::factory()->for($userA)->create();
        $customerB = Customer::factory()->for($userB)->create();
        $productB = Product::factory()->for($userB)->create();

        Sanctum::actingAs($userA);

        // User B's customer
        $this->postJson('/api/invoices', [
            'customer_id' => $customerB->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [
                ['product_name' => 'Custom', 'quantity' => 1, 'unit_price' => 100],
            ],
        ])->assertForbidden();

        // User B's product
        $this->postJson('/api/invoices', [
            'customer_id' => $customerA->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [
                [
                    'product_id' => $productB->id,
                    'product_name' => $productB->name,
                    'quantity' => 1,
                    'unit_price' => $productB->price,
                ],
            ],
        ])->assertForbidden();

        $this->assertDatabaseCount('invoices', 0);
        $this->assertDatabaseCount('invoice_items', 0);
    }

    public function test_invoice_numbers_are_sequential_and_unique_per_user(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $customerA = Customer::factory()->for($userA)->create();
        $customerB = Customer::factory()->for($userB)->create();

        Sanctum::actingAs($userA);
        $inv1 = $this->postJson('/api/invoices', [
            'customer_id' => $customerA->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [['product_name' => 'Work', 'quantity' => 1, 'unit_price' => 50]],
        ])->assertCreated();

        $inv2 = $this->postJson('/api/invoices', [
            'customer_id' => $customerA->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [['product_name' => 'Work 2', 'quantity' => 1, 'unit_price' => 60]],
        ])->assertCreated();

        $this->assertSame('INV-0001', $inv1->json('invoice.invoice_number'));
        $this->assertSame('INV-0002', $inv2->json('invoice.invoice_number'));

        // User B gets independent INV-0001 without colliding with User A
        Sanctum::actingAs($userB);
        $invB = $this->postJson('/api/invoices', [
            'customer_id' => $customerB->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'items' => [['product_name' => 'Work B', 'quantity' => 1, 'unit_price' => 70]],
        ])->assertCreated();

        $this->assertSame('INV-0001', $invB->json('invoice.invoice_number'));

        // Database unique constraint prevents duplicate invoice_number within same user
        $this->expectException(QueryException::class);

        $userA->invoices()->create([
            'customer_id' => $customerA->id,
            'invoice_number' => 'INV-0001',
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-20',
            'currency' => 'USD',
            'subtotal' => '50.00',
            'tax_percentage' => '0.00',
            'tax_amount' => '0.00',
            'grand_total' => '50.00',
            'customer_name_snapshot' => $customerA->name,
        ]);
    }

    public function test_historical_invoice_snapshots_remain_unchanged_after_customer_or_product_edits_and_deletions(): void
    {
        $user = User::factory()->create();
        $customer = Customer::factory()->for($user)->create([
            'name' => 'Original Client',
            'email' => 'orig@client.test',
        ]);
        $product = Product::factory()->for($user)->create([
            'name' => 'Original Service',
            'description' => 'Original Description',
            'price' => '120.00',
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/invoices', [
            'customer_id' => $customer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-25',
            'items' => [
                [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'description' => $product->description,
                    'quantity' => 2,
                    'unit_price' => $product->price,
                ],
            ],
        ])->assertCreated();

        $invoiceId = $response->json('invoice.id');

        // Edit and soft-delete both customer and product
        $customer->update(['name' => 'Renamed Client', 'email' => 'new@client.test']);
        $customer->delete();
        $product->update(['name' => 'Renamed Service', 'price' => '999.00']);
        $product->delete();

        $invoice = Invoice::with('items')->findOrFail($invoiceId);

        $this->assertSame('Original Client', $invoice->customer_name_snapshot);
        $this->assertSame('orig@client.test', $invoice->customer_email_snapshot);
        $this->assertSame('Original Service', $invoice->items->first()->product_name);
        $this->assertSame('Original Description', $invoice->items->first()->description);
        $this->assertSame('120.00', $invoice->items->first()->unit_price);
        $this->assertSame('240.00', $invoice->grand_total);
    }
}

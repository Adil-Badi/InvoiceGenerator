<?php

namespace Tests\Feature\Invoices;

use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoiceListAndDetailsTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_cannot_list_or_view_invoices(): void
    {
        $user = User::factory()->create();
        $customer = Customer::factory()->for($user)->create();
        $invoice = $user->invoices()->create([
            'customer_id' => $customer->id,
            'invoice_number' => 'INV-0001',
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-24',
            'currency' => 'USD',
            'subtotal' => '100.00',
            'tax_percentage' => '0.00',
            'tax_amount' => '0.00',
            'grand_total' => '100.00',
            'customer_name_snapshot' => $customer->name,
        ]);

        $this->getJson('/api/invoices')->assertUnauthorized();
        $this->getJson("/api/invoices/{$invoice->id}")->assertUnauthorized();
    }

    public function test_user_only_sees_their_own_invoices_in_list(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $customerA = Customer::factory()->for($userA)->create(['name' => 'Client Alpha']);
        $customerB = Customer::factory()->for($userB)->create(['name' => 'Client Beta']);

        $invoiceA = $userA->invoices()->create([
            'customer_id' => $customerA->id,
            'invoice_number' => 'INV-0001',
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-27',
            'currency' => 'USD',
            'subtotal' => '250.00',
            'tax_percentage' => '10.00',
            'tax_amount' => '25.00',
            'grand_total' => '275.00',
            'customer_name_snapshot' => 'Client Alpha',
        ]);

        $userB->invoices()->create([
            'customer_id' => $customerB->id,
            'invoice_number' => 'INV-0001',
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-27',
            'currency' => 'EUR',
            'subtotal' => '500.00',
            'tax_percentage' => '0.00',
            'tax_amount' => '0.00',
            'grand_total' => '500.00',
            'customer_name_snapshot' => 'Client Beta',
        ]);

        Sanctum::actingAs($userA);

        $response = $this->getJson('/api/invoices');

        $response->assertOk()
            ->assertJsonCount(1, 'invoices')
            ->assertJsonPath('invoices.0.id', $invoiceA->id)
            ->assertJsonPath('invoices.0.invoice_number', 'INV-0001')
            ->assertJsonPath('invoices.0.customer_name_snapshot', 'Client Alpha')
            ->assertJsonPath('invoices.0.invoice_date', '2026-12-17')
            ->assertJsonPath('invoices.0.due_date', '2026-12-27')
            ->assertJsonPath('invoices.0.grand_total', '275.00');
    }

    public function test_user_can_view_their_own_invoice_details_with_items_and_snapshots(): void
    {
        $user = User::factory()->create();
        $user->invoiceSetting()->create([
            'business_name' => 'Alpha Studio',
            'business_email' => 'hello@alpha.test',
            'business_phone' => '555-9999',
            'business_address' => '10 Studio Lane',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'default_tax_percentage' => '10.00',
        ]);

        $customer = Customer::factory()->for($user)->create([
            'name' => 'Snapshot Client',
            'email' => 'client@snapshot.test',
            'phone' => '555-1111',
            'address' => '22 Client Rd',
        ]);

        $product = Product::factory()->for($user)->create([
            'name' => 'Design Package',
            'description' => 'UI/UX deliverables',
            'price' => '300.00',
        ]);

        Sanctum::actingAs($user);

        $created = $this->postJson('/api/invoices', [
            'customer_id' => $customer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-31',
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

        $invoiceId = $created->json('invoice.id');

        // Mutate and soft-delete customer and product after invoice creation
        $customer->update(['name' => 'Changed Client']);
        $customer->delete();
        $product->update(['name' => 'Changed Product', 'price' => '999.00']);
        $product->delete();

        $this->getJson("/api/invoices/{$invoiceId}")
            ->assertOk()
            ->assertJsonPath('business.business_name', 'Alpha Studio')
            ->assertJsonPath('business.business_email', 'hello@alpha.test')
            ->assertJsonPath('invoice.invoice_number', 'INV-0001')
            ->assertJsonPath('invoice.customer_name_snapshot', 'Snapshot Client')
            ->assertJsonPath('invoice.customer_email_snapshot', 'client@snapshot.test')
            ->assertJsonPath('invoice.subtotal', '600.00')
            ->assertJsonPath('invoice.tax_amount', '60.00')
            ->assertJsonPath('invoice.grand_total', '660.00')
            ->assertJsonCount(1, 'invoice.items')
            ->assertJsonPath('invoice.items.0.product_name', 'Design Package')
            ->assertJsonPath('invoice.items.0.unit_price', '300.00')
            ->assertJsonPath('invoice.items.0.line_total', '600.00');
    }

    public function test_user_a_cannot_view_user_bs_invoice_details(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();
        $customerB = Customer::factory()->for($userB)->create();

        $invoiceB = $userB->invoices()->create([
            'customer_id' => $customerB->id,
            'invoice_number' => 'INV-0001',
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-24',
            'currency' => 'USD',
            'subtotal' => '100.00',
            'tax_percentage' => '0.00',
            'tax_amount' => '0.00',
            'grand_total' => '100.00',
            'customer_name_snapshot' => $customerB->name,
        ]);

        Sanctum::actingAs($userA);

        $this->getJson("/api/invoices/{$invoiceB->id}")
            ->assertForbidden();
    }
}

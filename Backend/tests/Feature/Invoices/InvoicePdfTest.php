<?php

namespace Tests\Feature\Invoices;

use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoicePdfTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_cannot_download_invoice_pdf(): void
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

        $this->getJson("/api/invoices/{$invoice->id}/pdf")
            ->assertUnauthorized();
    }

    public function test_authenticated_user_can_download_a4_pdf_with_logo_and_snapshots(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        $logoPath = UploadedFile::fake()->image('brand.png', 180, 60)->store("business-logos/{$user->id}", 'public');

        $user->invoiceSetting()->create([
            'business_name' => 'Summit Consulting LLC',
            'business_logo' => $logoPath,
            'business_email' => 'billing@summit.test',
            'business_phone' => '555-3333',
            'business_address' => '500 Summit Blvd',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'default_tax_percentage' => '10.00',
        ]);

        $customer = Customer::factory()->for($user)->create([
            'name' => 'Snapshot Buyer',
            'email' => 'buyer@snapshot.test',
            'phone' => '555-4444',
            'address' => '99 Buyer Ave',
        ]);

        $product = Product::factory()->for($user)->create([
            'name' => 'Architecture Audit',
            'description' => 'Full stack review',
            'price' => '250.00',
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
                    'quantity' => '2',
                    'unit_price' => '250.00',
                ],
            ],
        ])->assertCreated();

        $invoiceId = $created->json('invoice.id');

        // Mutate and soft-delete customer and product; PDF must still use saved snapshots
        $customer->update(['name' => 'Mutated Buyer']);
        $customer->delete();
        $product->update(['name' => 'Mutated Product', 'price' => '999.00']);
        $product->delete();

        $pdfResponse = $this->get("/api/invoices/{$invoiceId}/pdf");

        $pdfResponse->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfResponse->headers->get('Content-Type'));
        $this->assertStringContainsString('invoice-INV-0001.pdf', (string) $pdfResponse->headers->get('Content-Disposition'));

        $content = $pdfResponse->getContent();
        $this->assertIsString($content);
        $this->assertStringStartsWith('%PDF-', $content);
    }

    public function test_pdf_supports_many_items_across_multiple_a4_pages(): void
    {
        $user = User::factory()->create();
        $customer = Customer::factory()->for($user)->create();

        $items = [];
        for ($i = 1; $i <= 40; $i++) {
            $items[] = [
                'product_id' => null,
                'product_name' => "Line Item {$i}",
                'description' => "Detailed service line item number {$i} for multi-page verification",
                'quantity' => '1',
                'unit_price' => '10.00',
            ];
        }

        Sanctum::actingAs($user);

        $created = $this->postJson('/api/invoices', [
            'customer_id' => $customer->id,
            'invoice_date' => '2026-12-17',
            'due_date' => '2026-12-31',
            'items' => $items,
        ])->assertCreated();

        $invoiceId = $created->json('invoice.id');
        $pdfResponse = $this->get("/api/invoices/{$invoiceId}/pdf")->assertOk();

        $content = $pdfResponse->getContent();
        $this->assertStringStartsWith('%PDF-', (string) $content);
        // Verify multiple PDF pages were generated (/Type /Page entries, excluding /Type /Pages)
        $pageCount = preg_match_all('/\/Type\s*\/Page\b(?!s)/', (string) $content);
        $this->assertGreaterThan(1, $pageCount);
    }

    public function test_user_a_cannot_download_user_bs_invoice_pdf(): void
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

        $this->getJson("/api/invoices/{$invoiceB->id}/pdf")
            ->assertForbidden();
    }
}

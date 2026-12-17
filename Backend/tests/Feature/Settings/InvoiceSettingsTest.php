<?php

namespace Tests\Feature\Settings;

use App\Models\InvoiceSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InvoiceSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_cannot_access_invoice_settings(): void
    {
        $this->getJson('/api/invoice-settings')->assertUnauthorized();
        $this->putJson('/api/invoice-settings', ['business_name' => 'Acme'])->assertUnauthorized();
    }

    public function test_authenticated_user_receives_user_scoped_defaults_when_unconfigured(): void
    {
        $user = User::factory()->create([
            'name' => 'Alice Studio',
            'email' => 'alice@studio.test',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/invoice-settings')
            ->assertOk()
            ->assertJsonPath('settings.business_name', 'Alice Studio')
            ->assertJsonPath('settings.business_email', 'alice@studio.test')
            ->assertJsonPath('settings.currency', 'USD')
            ->assertJsonPath('settings.invoice_prefix', 'INV')
            ->assertJsonPath('settings.starting_invoice_number', 1);
    }

    public function test_authenticated_user_can_create_and_update_invoice_settings_ignoring_forged_user_id(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        Sanctum::actingAs($userA);

        $createResponse = $this->putJson('/api/invoice-settings', [
            'user_id' => $userB->id,
            'business_name' => 'Alpha Design Co.',
            'business_email' => 'billing@alpha.test',
            'business_phone' => '555-0101',
            'business_address' => '101 Alpha Way',
            'currency' => 'eur',
            'invoice_prefix' => 'ALP',
            'starting_invoice_number' => 1001,
            'default_tax_percentage' => '18.50',
        ]);

        $createResponse->assertOk()
            ->assertJsonPath('settings.user_id', $userA->id)
            ->assertJsonPath('settings.business_name', 'Alpha Design Co.')
            ->assertJsonPath('settings.currency', 'EUR')
            ->assertJsonPath('settings.invoice_prefix', 'ALP')
            ->assertJsonPath('settings.starting_invoice_number', 1001)
            ->assertJsonPath('settings.default_tax_percentage', '18.50');

        $this->assertDatabaseHas('invoice_settings', [
            'user_id' => $userA->id,
            'business_name' => 'Alpha Design Co.',
            'currency' => 'EUR',
            'invoice_prefix' => 'ALP',
            'starting_invoice_number' => 1001,
        ]);

        $this->assertDatabaseMissing('invoice_settings', [
            'user_id' => $userB->id,
        ]);

        // Update existing settings
        $updateResponse = $this->putJson('/api/invoice-settings', [
            'user_id' => $userB->id,
            'business_name' => 'Alpha Global Ltd.',
            'currency' => 'GBP',
            'invoice_prefix' => 'AGL-2026',
            'starting_invoice_number' => 2000,
            'default_tax_percentage' => '20.00',
        ]);

        $updateResponse->assertOk()
            ->assertJsonPath('settings.user_id', $userA->id)
            ->assertJsonPath('settings.business_name', 'Alpha Global Ltd.')
            ->assertJsonPath('settings.currency', 'GBP')
            ->assertJsonPath('settings.starting_invoice_number', 2000);

        $this->assertSame(1, InvoiceSetting::where('user_id', $userA->id)->count());
    }

    public function test_user_can_upload_replace_and_remove_business_logo_securely(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $firstLogo = UploadedFile::fake()->image('logo1.png', 200, 100);

        $uploadResponse = $this->post('/api/invoice-settings', [
            '_method' => 'PUT',
            'business_name' => 'Logo Corp',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'business_logo' => $firstLogo,
        ], ['Accept' => 'application/json']);

        $uploadResponse->assertOk();
        $firstPath = $uploadResponse->json('settings.business_logo');
        $this->assertNotNull($firstPath);
        $this->assertStringStartsWith("business-logos/{$user->id}/", $firstPath);
        $this->assertSame("/storage/{$firstPath}", $uploadResponse->json('settings.business_logo_url'));
        Storage::disk('public')->assertExists($firstPath);

        // Replace with a second logo; old file should be deleted
        $secondLogo = UploadedFile::fake()->image('logo2.jpg', 200, 100);

        $replaceResponse = $this->post('/api/invoice-settings', [
            '_method' => 'PUT',
            'business_name' => 'Logo Corp',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'business_logo' => $secondLogo,
        ], ['Accept' => 'application/json']);

        $replaceResponse->assertOk();
        $secondPath = $replaceResponse->json('settings.business_logo');
        $this->assertNotSame($firstPath, $secondPath);
        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($secondPath);

        // Remove logo
        $removeResponse = $this->putJson('/api/invoice-settings', [
            'business_name' => 'Logo Corp',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'remove_logo' => true,
        ]);

        $removeResponse->assertOk()
            ->assertJsonPath('settings.business_logo', null)
            ->assertJsonPath('settings.business_logo_url', null);

        Storage::disk('public')->assertMissing($secondPath);
    }

    public function test_invoice_settings_validate_fields_and_logo_constraints(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        // Invalid fields
        $this->putJson('/api/invoice-settings', [
            'business_name' => '',
            'business_email' => 'not-an-email',
            'currency' => '',
            'invoice_prefix' => 'INV @#!',
            'starting_invoice_number' => 0,
            'default_tax_percentage' => 150,
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'business_name',
                'business_email',
                'currency',
                'invoice_prefix',
                'starting_invoice_number',
                'default_tax_percentage',
            ]);

        // Reject unsafe non-image file (e.g., SVG / PHP script)
        $unsafeFile = UploadedFile::fake()->create('malicious.svg', 50, 'image/svg+xml');
        $this->post('/api/invoice-settings', [
            '_method' => 'PUT',
            'business_name' => 'Safe Corp',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'business_logo' => $unsafeFile,
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['business_logo']);

        // Reject oversized image (> 2048 KB)
        $oversizedImage = UploadedFile::fake()->image('huge.png')->size(3000);
        $this->post('/api/invoice-settings', [
            '_method' => 'PUT',
            'business_name' => 'Safe Corp',
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'business_logo' => $oversizedImage,
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['business_logo']);
    }

    public function test_users_have_completely_isolated_invoice_settings(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        Sanctum::actingAs($userA);
        $this->putJson('/api/invoice-settings', [
            'business_name' => 'User A Business',
            'currency' => 'USD',
            'invoice_prefix' => 'USA',
            'starting_invoice_number' => 10,
            'default_tax_percentage' => '5.00',
        ])->assertOk();

        Sanctum::actingAs($userB);
        $this->putJson('/api/invoice-settings', [
            'user_id' => $userA->id,
            'business_name' => 'User B Business',
            'currency' => 'EUR',
            'invoice_prefix' => 'USB',
            'starting_invoice_number' => 500,
            'default_tax_percentage' => '21.00',
        ])->assertOk();

        Sanctum::actingAs($userA);
        $this->getJson('/api/invoice-settings')
            ->assertOk()
            ->assertJsonPath('settings.business_name', 'User A Business')
            ->assertJsonPath('settings.invoice_prefix', 'USA')
            ->assertJsonPath('settings.starting_invoice_number', 10);

        Sanctum::actingAs($userB);
        $this->getJson('/api/invoice-settings')
            ->assertOk()
            ->assertJsonPath('settings.business_name', 'User B Business')
            ->assertJsonPath('settings.invoice_prefix', 'USB')
            ->assertJsonPath('settings.starting_invoice_number', 500);
    }
}

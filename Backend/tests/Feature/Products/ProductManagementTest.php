<?php

namespace Tests\Feature\Products;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_cannot_access_product_endpoints(): void
    {
        $product = Product::factory()->create();

        $this->getJson('/api/products')->assertUnauthorized();
        $this->postJson('/api/products', ['name' => 'Consulting', 'price' => '150.00'])->assertUnauthorized();
        $this->getJson("/api/products/{$product->id}")->assertUnauthorized();
        $this->putJson("/api/products/{$product->id}", ['name' => 'Updated', 'price' => '100.00'])->assertUnauthorized();
        $this->deleteJson("/api/products/{$product->id}")->assertUnauthorized();
    }

    public function test_authenticated_user_only_lists_their_own_products(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $productA = Product::factory()->for($userA)->create([
            'name' => 'User A Service',
            'price' => '99.95',
        ]);
        Product::factory()->for($userB)->create([
            'name' => 'User B Service',
            'price' => '199.95',
        ]);

        Sanctum::actingAs($userA);

        $response = $this->getJson('/api/products');

        $response->assertOk()
            ->assertJsonCount(1, 'products')
            ->assertJsonPath('products.0.id', $productA->id)
            ->assertJsonPath('products.0.name', 'User A Service')
            ->assertJsonPath('products.0.price', '99.95');
    }

    public function test_authenticated_user_can_create_product_with_decimal_price_and_forged_user_id_is_ignored(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        Sanctum::actingAs($userA);

        $response = $this->postJson('/api/products', [
            'user_id' => $userB->id,
            'name' => 'Web Development',
            'description' => 'Full-stack engineering retainer',
            'price' => '1250.50',
        ]);

        $response->assertCreated()
            ->assertJsonPath('product.name', 'Web Development')
            ->assertJsonPath('product.price', '1250.50')
            ->assertJsonPath('product.user_id', $userA->id);

        $this->assertDatabaseHas('products', [
            'name' => 'Web Development',
            'price' => 1250.50,
            'user_id' => $userA->id,
        ]);

        $this->assertDatabaseMissing('products', [
            'name' => 'Web Development',
            'user_id' => $userB->id,
        ]);
    }

    public function test_product_creation_and_update_validate_fields(): void
    {
        $user = User::factory()->create();
        $product = Product::factory()->for($user)->create();

        Sanctum::actingAs($user);

        $this->postJson('/api/products', [
            'name' => '',
            'price' => '-10',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'price']);

        $this->postJson('/api/products', [
            'name' => 'Bad Precision',
            'price' => '10.999',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['price']);

        $this->putJson("/api/products/{$product->id}", [
            'name' => '',
            'price' => 'not-a-number',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'price']);
    }

    public function test_authenticated_user_can_view_update_and_soft_delete_their_product(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $product = Product::factory()->for($user)->create([
            'name' => 'Old Package',
            'price' => '50.00',
        ]);

        Sanctum::actingAs($user);

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('product.id', $product->id)
            ->assertJsonPath('product.price', '50.00');

        $this->putJson("/api/products/{$product->id}", [
            'user_id' => $otherUser->id,
            'name' => 'Updated Package',
            'description' => 'Updated scope',
            'price' => '75.25',
        ])
            ->assertOk()
            ->assertJsonPath('product.name', 'Updated Package')
            ->assertJsonPath('product.price', '75.25')
            ->assertJsonPath('product.user_id', $user->id);

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'user_id' => $user->id,
            'name' => 'Updated Package',
            'price' => 75.25,
        ]);

        // Soft delete preserves row so existing invoice history is never broken
        $this->deleteJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Product deleted successfully.');

        $this->assertSoftDeleted('products', ['id' => $product->id]);

        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonCount(0, 'products');

        $this->getJson("/api/products/{$product->id}")
            ->assertNotFound();
    }

    public function test_user_a_cannot_view_update_or_delete_user_bs_product(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $productB = Product::factory()->for($userB)->create([
            'name' => 'User B Private Product',
            'price' => '300.00',
        ]);

        Sanctum::actingAs($userA);

        $this->getJson("/api/products/{$productB->id}")
            ->assertForbidden();

        $this->putJson("/api/products/{$productB->id}", [
            'name' => 'Tampered Product',
            'price' => '1.00',
        ])
            ->assertForbidden();

        $this->deleteJson("/api/products/{$productB->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('products', [
            'id' => $productB->id,
            'user_id' => $userB->id,
            'name' => 'User B Private Product',
            'price' => 300.00,
            'deleted_at' => null,
        ]);
    }
}

<?php

namespace Tests\Feature\Customers;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CustomerManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_cannot_access_customer_endpoints(): void
    {
        $customer = Customer::factory()->create();

        $this->getJson('/api/customers')->assertUnauthorized();
        $this->postJson('/api/customers', ['name' => 'Acme Corp'])->assertUnauthorized();
        $this->getJson("/api/customers/{$customer->id}")->assertUnauthorized();
        $this->putJson("/api/customers/{$customer->id}", ['name' => 'Updated'])->assertUnauthorized();
        $this->deleteJson("/api/customers/{$customer->id}")->assertUnauthorized();
    }

    public function test_authenticated_user_only_lists_their_own_customers(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $customerA = Customer::factory()->for($userA)->create(['name' => 'User A Customer']);
        Customer::factory()->for($userB)->create(['name' => 'User B Customer']);

        Sanctum::actingAs($userA);

        $response = $this->getJson('/api/customers');

        $response->assertOk()
            ->assertJsonCount(1, 'customers')
            ->assertJsonPath('customers.0.id', $customerA->id)
            ->assertJsonPath('customers.0.name', 'User A Customer');
    }

    public function test_authenticated_user_can_create_customer_and_forged_user_id_is_ignored(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        Sanctum::actingAs($userA);

        $response = $this->postJson('/api/customers', [
            'user_id' => $userB->id,
            'name' => 'Wayne Enterprises',
            'email' => 'billing@wayne.example.com',
            'phone' => '555-0100',
            'address' => '1007 Mountain Drive',
        ]);

        $response->assertCreated()
            ->assertJsonPath('customer.name', 'Wayne Enterprises')
            ->assertJsonPath('customer.email', 'billing@wayne.example.com')
            ->assertJsonPath('customer.user_id', $userA->id);

        $this->assertDatabaseHas('customers', [
            'name' => 'Wayne Enterprises',
            'user_id' => $userA->id,
        ]);

        $this->assertDatabaseMissing('customers', [
            'name' => 'Wayne Enterprises',
            'user_id' => $userB->id,
        ]);
    }

    public function test_customer_creation_and_update_validate_fields(): void
    {
        $user = User::factory()->create();
        $customer = Customer::factory()->for($user)->create();

        Sanctum::actingAs($user);

        $this->postJson('/api/customers', [
            'name' => '',
            'email' => 'not-an-email',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email']);

        $this->putJson("/api/customers/{$customer->id}", [
            'name' => '',
            'email' => 'bad-email',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email']);
    }

    public function test_authenticated_user_can_view_update_and_soft_delete_their_customer(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $customer = Customer::factory()->for($user)->create(['name' => 'Old Name']);

        Sanctum::actingAs($user);

        // Show
        $this->getJson("/api/customers/{$customer->id}")
            ->assertOk()
            ->assertJsonPath('customer.id', $customer->id)
            ->assertJsonPath('customer.name', 'Old Name');

        // Update (also ensure forged user_id cannot reassign ownership)
        $this->putJson("/api/customers/{$customer->id}", [
            'user_id' => $otherUser->id,
            'name' => 'New Name',
            'email' => 'new@example.com',
            'phone' => '555-0199',
            'address' => '42 New St',
        ])
            ->assertOk()
            ->assertJsonPath('customer.name', 'New Name')
            ->assertJsonPath('customer.user_id', $user->id);

        $this->assertDatabaseHas('customers', [
            'id' => $customer->id,
            'user_id' => $user->id,
            'name' => 'New Name',
        ]);

        // Soft Delete (preserves row for historical invoices while removing from active queries)
        $this->deleteJson("/api/customers/{$customer->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Customer deleted successfully.');

        $this->assertSoftDeleted('customers', ['id' => $customer->id]);

        $this->getJson('/api/customers')
            ->assertOk()
            ->assertJsonCount(0, 'customers');

        $this->getJson("/api/customers/{$customer->id}")
            ->assertNotFound();
    }

    public function test_user_a_cannot_view_update_or_delete_user_bs_customer(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $customerB = Customer::factory()->for($userB)->create([
            'name' => 'User B Private Client',
            'email' => 'private@userb.test',
        ]);

        Sanctum::actingAs($userA);

        $this->getJson("/api/customers/{$customerB->id}")
            ->assertForbidden();

        $this->putJson("/api/customers/{$customerB->id}", [
            'name' => 'Hacked Client',
        ])
            ->assertForbidden();

        $this->deleteJson("/api/customers/{$customerB->id}")
            ->assertForbidden();

        // Confirm User B's customer remains intact and not deleted
        $this->assertDatabaseHas('customers', [
            'id' => $customerB->id,
            'user_id' => $userB->id,
            'name' => 'User B Private Client',
            'deleted_at' => null,
        ]);
    }
}

<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    private const SPA_ORIGIN = 'http://localhost:5173';

    public function test_user_can_register_and_receives_authenticated_session(): void
    {
        $response = $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/register', [
                'id' => 9999,
                'name' => 'Alice Example',
                'email' => 'alice@example.com',
                'password' => 'StrongPassword123!',
                'password_confirmation' => 'StrongPassword123!',
            ]);

        $response->assertCreated()
            ->assertJsonStructure([
                'message',
                'user' => ['id', 'name', 'email', 'created_at'],
            ])
            ->assertJsonPath('user.name', 'Alice Example')
            ->assertJsonPath('user.email', 'alice@example.com')
            ->assertJsonMissingPath('user.password');

        $this->assertNotSame(9999, $response->json('user.id'));

        $user = User::where('email', 'alice@example.com')->first();
        $this->assertNotNull($user);
        $this->assertTrue(Hash::check('StrongPassword123!', $user->password));
        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_registration_validates_duplicate_email_and_password_confirmation(): void
    {
        User::factory()->create(['email' => 'alice@example.com']);

        $response = $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/register', [
                'name' => 'Alice',
                'email' => 'alice@example.com',
                'password' => 'StrongPassword123!',
                'password_confirmation' => 'DifferentPassword123!',
            ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);

        $this->assertGuest('web');
    }

    public function test_user_can_login_with_valid_credentials(): void
    {
        $user = User::factory()->create([
            'email' => 'bob@example.com',
            'password' => 'SecretPass123!',
        ]);

        $response = $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/login', [
                'email' => 'bob@example.com',
                'password' => 'SecretPass123!',
            ]);

        $response->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.email', 'bob@example.com')
            ->assertJsonMissingPath('user.password');

        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_user_cannot_login_with_invalid_credentials(): void
    {
        User::factory()->create([
            'email' => 'bob@example.com',
            'password' => 'SecretPass123!',
        ]);

        $response = $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/login', [
                'email' => 'bob@example.com',
                'password' => 'WrongPassword!',
            ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->assertGuest('web');
    }

    public function test_unauthenticated_users_cannot_access_protected_endpoints(): void
    {
        $this->getJson('/api/user')
            ->assertUnauthorized();

        $this->postJson('/api/logout')
            ->assertUnauthorized();
    }

    public function test_authenticated_user_can_fetch_their_profile(): void
    {
        $user = User::factory()->create([
            'name' => 'Carol Test',
            'email' => 'carol@example.com',
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/user');

        $response->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.name', 'Carol Test')
            ->assertJsonPath('user.email', 'carol@example.com')
            ->assertJsonMissingPath('user.password');
    }

    public function test_user_can_logout_and_session_is_invalidated(): void
    {
        $user = User::factory()->create([
            'email' => 'dave@example.com',
            'password' => 'Password123!',
        ]);

        $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/login', [
                'email' => 'dave@example.com',
                'password' => 'Password123!',
            ])
            ->assertOk();

        $this->assertAuthenticatedAs($user, 'web');

        $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logged out successfully.');

        $this->assertGuest('web');

        // Confirm subsequent request to protected route fails
        $this->app['auth']->forgetGuards();

        $this->withHeader('Origin', self::SPA_ORIGIN)
            ->getJson('/api/user')
            ->assertUnauthorized();
    }

    public function test_sanctum_csrf_cookie_and_stateful_session_flow(): void
    {
        $user = User::factory()->create([
            'email' => 'spa@example.com',
            'password' => 'SpaPassword123!',
        ]);

        $csrfResponse = $this->withHeader('Origin', self::SPA_ORIGIN)
            ->get('/sanctum/csrf-cookie');

        $csrfResponse->assertNoContent();
        $csrfResponse->assertCookie('XSRF-TOKEN');

        $sessionBeforeLogin = session()->getId();

        $loginResponse = $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/login', [
                'email' => 'spa@example.com',
                'password' => 'SpaPassword123!',
            ]);

        $loginResponse->assertOk()
            ->assertJsonPath('user.id', $user->id);

        // Session ID must regenerate on login to prevent session fixation
        $this->assertNotSame($sessionBeforeLogin, session()->getId());

        $this->withHeader('Origin', self::SPA_ORIGIN)
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id);

        $this->withHeader('Origin', self::SPA_ORIGIN)
            ->postJson('/api/logout')
            ->assertOk();

        $this->app['auth']->forgetGuards();

        $this->withHeader('Origin', self::SPA_ORIGIN)
            ->getJson('/api/user')
            ->assertUnauthorized();
    }
}

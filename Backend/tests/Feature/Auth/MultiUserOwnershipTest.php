<?php

namespace Tests\Feature\Auth;

use App\Http\Controllers\Controller;
use App\Models\Concerns\BelongsToUser;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class MultiUserOwnershipTest extends TestCase
{
    use DatabaseTruncation;

    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('test_owned_records');
        Schema::create('test_owned_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Schema::dropIfExists('test_owned_records');

        parent::tearDown();
    }

    public function test_authenticated_user_endpoint_isolates_active_user_identity(): void
    {
        $userA = User::factory()->create(['email' => 'usera@example.com']);
        $userB = User::factory()->create(['email' => 'userb@example.com']);

        // Even if a request passes user_id in query/body, backend must return authenticated user
        $this->actingAs($userA, 'sanctum');
        $this->getJson('/api/user?user_id='.$userB->id)
            ->assertOk()
            ->assertJsonPath('user.id', $userA->id)
            ->assertJsonPath('user.email', 'usera@example.com');

        $this->actingAs($userB, 'sanctum');
        $this->getJson('/api/user?user_id='.$userA->id)
            ->assertOk()
            ->assertJsonPath('user.id', $userB->id)
            ->assertJsonPath('user.email', 'userb@example.com');
    }

    public function test_belongs_to_user_trait_scopes_queries_to_owner(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $recordA = new TestOwnedRecord(['title' => 'A Record']);
        $recordA->user_id = $userA->id;
        $recordA->save();

        $recordB = new TestOwnedRecord(['title' => 'B Record']);
        $recordB->user_id = $userB->id;
        $recordB->save();

        $userARecords = TestOwnedRecord::ownedBy($userA)->get();
        $this->assertCount(1, $userARecords);
        $this->assertSame($recordA->id, $userARecords->first()->id);

        $this->assertTrue($recordA->isOwnedBy($userA));
        $this->assertFalse($recordA->isOwnedBy($userB));
        $this->assertSame($userA->id, $recordA->user->id);
    }

    public function test_controller_ownership_guard_blocks_cross_user_access_and_forged_user_id(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $recordA = new TestOwnedRecord(['title' => 'User A Secret']);
        $recordA->user_id = $userA->id;
        $recordA->save();

        $controller = new class extends Controller
        {
            public function checkUser(Request $request): User
            {
                return $this->authenticatedUser($request);
            }

            public function checkOwnership(Request $request, Model $record): void
            {
                $this->ensureOwnership($request, $record);
            }
        };

        // Request from User A containing forged user_id of User B must still resolve to User A
        $requestFromA = Request::create('/api/test', 'POST', ['user_id' => $userB->id]);
        $requestFromA->setUserResolver(fn () => $userA);

        $this->assertSame($userA->id, $controller->checkUser($requestFromA)->id);
        $controller->checkOwnership($requestFromA, $recordA);

        // Request from User B trying to access User A's record must abort with 403
        $requestFromB = Request::create('/api/test', 'GET', ['user_id' => $userA->id]);
        $requestFromB->setUserResolver(fn () => $userB);

        $this->expectException(HttpException::class);
        $this->expectExceptionMessage('You do not have permission to access this resource.');

        try {
            $controller->checkOwnership($requestFromB, $recordA);
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
            throw $e;
        }
    }
}

class TestOwnedRecord extends Model
{
    use BelongsToUser;

    protected $table = 'test_owned_records';

    protected $fillable = ['title'];
}

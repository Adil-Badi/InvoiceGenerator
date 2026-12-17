<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * Retrieve the currently authenticated user from Laravel auth, never from request input.
     */
    protected function authenticatedUser(Request $request): User
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(401, 'Unauthenticated.');
        }

        return $user;
    }

    /**
     * Ensure the authenticated user owns the given model record (prevents IDOR).
     */
    protected function ensureOwnership(Request $request, Model $record): void
    {
        $user = $this->authenticatedUser($request);

        if ((int) $record->getAttribute('user_id') !== (int) $user->id) {
            abort(403, 'You do not have permission to access this resource.');
        }
    }

    /**
     * Format the safe user payload exposed to the frontend.
     *
     * @return array{id: int, name: string, email: string, created_at: mixed}
     */
    protected function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'created_at' => $user->created_at,
        ];
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CustomerRequest;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    /**
     * List all customers belonging to the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $customers = $user->customers()
            ->latest('id')
            ->get(['id', 'user_id', 'name', 'email', 'phone', 'address', 'created_at', 'updated_at']);

        return response()->json([
            'customers' => $customers,
        ]);
    }

    /**
     * Store a newly created customer owned by the authenticated user.
     */
    public function store(CustomerRequest $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $customer = $user->customers()->create($request->validated());

        return response()->json([
            'message' => 'Customer created successfully.',
            'customer' => $customer,
        ], 201);
    }

    /**
     * Display the specified customer if owned by the authenticated user.
     */
    public function show(Request $request, Customer $customer): JsonResponse
    {
        $this->ensureOwnership($request, $customer);

        return response()->json([
            'customer' => $customer,
        ]);
    }

    /**
     * Update the specified customer if owned by the authenticated user.
     */
    public function update(CustomerRequest $request, Customer $customer): JsonResponse
    {
        $this->ensureOwnership($request, $customer);

        $customer->update($request->validated());

        return response()->json([
            'message' => 'Customer updated successfully.',
            'customer' => $customer->fresh(),
        ]);
    }

    /**
     * Soft-delete the specified customer to preserve historical invoice references.
     */
    public function destroy(Request $request, Customer $customer): JsonResponse
    {
        $this->ensureOwnership($request, $customer);

        $customer->delete();

        return response()->json([
            'message' => 'Customer deleted successfully.',
        ]);
    }
}

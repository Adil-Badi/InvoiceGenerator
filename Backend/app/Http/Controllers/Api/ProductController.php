<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductRequest;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    /**
     * List all products belonging to the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $products = $user->products()
            ->latest('id')
            ->get(['id', 'user_id', 'name', 'description', 'price', 'created_at', 'updated_at']);

        return response()->json([
            'products' => $products,
        ]);
    }

    /**
     * Store a newly created product owned by the authenticated user.
     */
    public function store(ProductRequest $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $product = $user->products()->create($request->validated());

        return response()->json([
            'message' => 'Product created successfully.',
            'product' => $product,
        ], 201);
    }

    /**
     * Display the specified product if owned by the authenticated user.
     */
    public function show(Request $request, Product $product): JsonResponse
    {
        $this->ensureOwnership($request, $product);

        return response()->json([
            'product' => $product,
        ]);
    }

    /**
     * Update the specified product if owned by the authenticated user.
     */
    public function update(ProductRequest $request, Product $product): JsonResponse
    {
        $this->ensureOwnership($request, $product);

        $product->update($request->validated());

        return response()->json([
            'message' => 'Product updated successfully.',
            'product' => $product->fresh(),
        ]);
    }

    /**
     * Soft-delete the specified product to preserve existing invoice history.
     */
    public function destroy(Request $request, Product $product): JsonResponse
    {
        $this->ensureOwnership($request, $product);

        $product->delete();

        return response()->json([
            'message' => 'Product deleted successfully.',
        ]);
    }
}

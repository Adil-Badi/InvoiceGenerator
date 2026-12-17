<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreInvoiceRequest;
use App\Services\InvoiceService;
use Illuminate\Http\JsonResponse;

class InvoiceController extends Controller
{
    public function __construct(
        private readonly InvoiceService $invoiceService,
    ) {}

    /**
     * Generate and save a new invoice with its line items for the authenticated user.
     */
    public function store(StoreInvoiceRequest $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $invoice = $this->invoiceService->createInvoice($user, $request->validated());

        return response()->json([
            'message' => 'Invoice generated successfully.',
            'invoice' => $invoice,
        ], 201);
    }
}

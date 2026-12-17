<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\InvoiceSettingRequest;
use App\Models\InvoiceSetting;
use App\Services\InvoiceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class InvoiceSettingController extends Controller
{
    public function __construct(
        private readonly InvoiceService $invoiceService,
    ) {}

    /**
     * Retrieve the authenticated user's invoice settings (or user-scoped defaults).
     */
    public function show(Request $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $settings = $user->invoiceSetting()->first() ?? new InvoiceSetting([
            'business_name' => $user->name,
            'business_logo' => null,
            'business_email' => $user->email,
            'business_phone' => null,
            'business_address' => null,
            'currency' => 'USD',
            'invoice_prefix' => 'INV',
            'starting_invoice_number' => 1,
            'default_tax_percentage' => '0.00',
        ]);

        return response()->json([
            'settings' => $settings,
            'next_invoice_number' => $this->invoiceService->previewNextInvoiceNumber($user, $settings),
        ]);
    }

    /**
     * Create or update the authenticated user's independent invoice settings.
     */
    public function update(InvoiceSettingRequest $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);
        $validated = $request->validated();
        $existing = $user->invoiceSetting()->first();

        $data = [
            'business_name' => $validated['business_name'],
            'business_email' => $validated['business_email'] ?? null,
            'business_phone' => $validated['business_phone'] ?? null,
            'business_address' => $validated['business_address'] ?? null,
            'currency' => strtoupper(trim($validated['currency'])),
            'invoice_prefix' => trim($validated['invoice_prefix']),
            'starting_invoice_number' => (int) $validated['starting_invoice_number'],
            'default_tax_percentage' => $validated['default_tax_percentage'] ?? null,
        ];

        if ($request->hasFile('business_logo')) {
            if ($existing?->business_logo && Storage::disk('public')->exists($existing->business_logo)) {
                Storage::disk('public')->delete($existing->business_logo);
            }

            $data['business_logo'] = $request->file('business_logo')
                ->store("business-logos/{$user->id}", 'public');
        } elseif ($request->boolean('remove_logo')) {
            if ($existing?->business_logo && Storage::disk('public')->exists($existing->business_logo)) {
                Storage::disk('public')->delete($existing->business_logo);
            }

            $data['business_logo'] = null;
        }

        $settings = $user->invoiceSetting()->updateOrCreate(
            ['user_id' => $user->id],
            $data,
        );

        return response()->json([
            'message' => 'Invoice settings saved successfully.',
            'settings' => $settings->fresh(),
        ]);
    }
}

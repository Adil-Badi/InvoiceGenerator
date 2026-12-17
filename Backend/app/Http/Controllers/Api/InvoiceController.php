<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreInvoiceRequest;
use App\Models\Invoice;
use App\Services\InvoiceService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

class InvoiceController extends Controller
{
    public function __construct(
        private readonly InvoiceService $invoiceService,
    ) {}

    /**
     * List all invoices belonging to the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);

        $invoices = $user->invoices()
            ->latest('id')
            ->get([
                'id',
                'user_id',
                'customer_id',
                'invoice_number',
                'invoice_date',
                'due_date',
                'currency',
                'subtotal',
                'tax_percentage',
                'tax_amount',
                'grand_total',
                'customer_name_snapshot',
                'created_at',
                'updated_at',
            ]);

        return response()->json([
            'invoices' => $invoices,
        ]);
    }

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

    /**
     * Display a specific invoice with items and business profile if owned by the authenticated user.
     */
    public function show(Request $request, Invoice $invoice): JsonResponse
    {
        $this->ensureOwnership($request, $invoice);

        $user = $this->authenticatedUser($request);
        $settings = $user->invoiceSetting()->first();

        return response()->json([
            'invoice' => $invoice->load('items'),
            'business' => [
                'business_name' => $settings?->business_name ?? $user->name,
                'business_logo_url' => $settings?->business_logo_url,
                'business_email' => $settings?->business_email ?? $user->email,
                'business_phone' => $settings?->business_phone,
                'business_address' => $settings?->business_address,
            ],
        ]);
    }

    /**
     * Generate and download an A4 PDF for the specified invoice after verifying ownership.
     */
    public function pdf(Request $request, Invoice $invoice): Response
    {
        $this->ensureOwnership($request, $invoice);

        $user = $this->authenticatedUser($request);
        $invoice->load('items');
        $settings = $user->invoiceSetting()->first();

        $logoDataUri = null;
        if ($settings?->business_logo && Storage::disk('public')->exists($settings->business_logo)) {
            $mimeType = Storage::disk('public')->mimeType($settings->business_logo) ?: 'image/png';
            $contents = Storage::disk('public')->get($settings->business_logo);
            if ($contents !== null) {
                $logoDataUri = 'data:'.$mimeType.';base64,'.base64_encode($contents);
            }
        }

        $business = [
            'business_name' => $settings?->business_name ?? $user->name,
            'business_email' => $settings?->business_email ?? $user->email,
            'business_phone' => $settings?->business_phone,
            'business_address' => $settings?->business_address,
        ];

        $pdf = Pdf::loadView('invoices.pdf', [
            'invoice' => $invoice,
            'business' => $business,
            'logoDataUri' => $logoDataUri,
        ])->setPaper('a4', 'portrait');

        $safeNumber = preg_replace('/[^A-Za-z0-9_-]+/', '-', $invoice->invoice_number) ?: 'invoice';

        return $pdf->download("invoice-{$safeNumber}.pdf");
    }
}

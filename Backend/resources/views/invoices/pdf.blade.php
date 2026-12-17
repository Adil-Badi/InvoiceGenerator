<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Invoice {{ $invoice->invoice_number }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 16mm 15mm;
        }

        body {
            font-family: 'DejaVu Sans', sans-serif;
            font-size: 12px;
            line-height: 1.45;
            color: #1f2937;
            margin: 0;
            padding: 0;
        }

        table {
            width: 100%;
            border-collapse: collapse;
        }

        .header-table {
            margin-bottom: 24px;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 16px;
        }

        .header-table td {
            vertical-align: top;
        }

        .logo {
            max-height: 64px;
            max-width: 180px;
            margin-bottom: 8px;
        }

        .business-name {
            font-size: 18px;
            font-weight: bold;
            color: #111827;
            margin: 0 0 4px 0;
        }

        .muted {
            color: #6b7280;
            font-size: 11px;
        }

        .invoice-title {
            font-size: 22px;
            font-weight: bold;
            color: #111827;
            letter-spacing: 0.5px;
            margin: 0 0 6px 0;
            text-align: right;
        }

        .invoice-meta {
            text-align: right;
            font-size: 11px;
        }

        .invoice-meta strong {
            color: #111827;
        }

        .section-label {
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.8px;
            color: #6b7280;
            margin-bottom: 4px;
        }

        .bill-to {
            margin-bottom: 22px;
        }

        .customer-name {
            font-size: 13px;
            font-weight: bold;
            color: #111827;
            margin-bottom: 2px;
        }

        .items-table {
            margin-bottom: 20px;
        }

        .items-table thead {
            display: table-header-group;
        }

        .items-table th {
            background-color: #f3f4f6;
            color: #111827;
            font-size: 11px;
            font-weight: bold;
            text-align: left;
            padding: 9px 10px;
            border-top: 1px solid #d1d5db;
            border-bottom: 1px solid #d1d5db;
        }

        .items-table td {
            padding: 9px 10px;
            border-bottom: 1px solid #e5e7eb;
            vertical-align: top;
            font-size: 11px;
        }

        .items-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .text-right {
            text-align: right !important;
        }

        .item-name {
            font-weight: bold;
            color: #111827;
        }

        .totals-wrapper {
            width: 100%;
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .totals-table {
            width: 280px;
            margin-left: auto;
        }

        .totals-table td {
            padding: 5px 8px;
            font-size: 12px;
        }

        .totals-table .grand-total-row td {
            border-top: 2px solid #111827;
            padding-top: 8px;
            font-size: 14px;
            font-weight: bold;
            color: #111827;
        }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td style="width: 58%;">
                @if (!empty($logoDataUri))
                    <img src="{{ $logoDataUri }}" alt="{{ $business['business_name'] }} Logo" class="logo">
                @endif
                <div class="business-name">{{ $business['business_name'] }}</div>
                @if (!empty($business['business_address']))
                    <div class="muted" style="white-space: pre-line;">{{ $business['business_address'] }}</div>
                @endif
                @if (!empty($business['business_email']))
                    <div class="muted">{{ $business['business_email'] }}</div>
                @endif
                @if (!empty($business['business_phone']))
                    <div class="muted">{{ $business['business_phone'] }}</div>
                @endif
            </td>
            <td style="width: 42%;">
                <div class="invoice-title">INVOICE</div>
                <div class="invoice-meta">
                    <div><strong>Invoice #:</strong> {{ $invoice->invoice_number }}</div>
                    <div><strong>Invoice Date:</strong> {{ $invoice->invoice_date->format('Y-m-d') }}</div>
                    <div><strong>Due Date:</strong> {{ $invoice->due_date->format('Y-m-d') }}</div>
                </div>
            </td>
        </tr>
    </table>

    <div class="bill-to">
        <div class="section-label">Bill To</div>
        <div class="customer-name">{{ $invoice->customer_name_snapshot }}</div>
        @if (!empty($invoice->customer_address_snapshot))
            <div class="muted" style="white-space: pre-line;">{{ $invoice->customer_address_snapshot }}</div>
        @endif
        @if (!empty($invoice->customer_email_snapshot))
            <div class="muted">{{ $invoice->customer_email_snapshot }}</div>
        @endif
        @if (!empty($invoice->customer_phone_snapshot))
            <div class="muted">{{ $invoice->customer_phone_snapshot }}</div>
        @endif
    </div>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 24%;">Product / Item</th>
                <th style="width: 34%;">Description</th>
                <th class="text-right" style="width: 12%;">Quantity</th>
                <th class="text-right" style="width: 15%;">Unit Price</th>
                <th class="text-right" style="width: 15%;">Line Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($invoice->items as $item)
                <tr>
                    <td class="item-name">{{ $item->product_name }}</td>
                    <td>{{ $item->description ?: '-' }}</td>
                    <td class="text-right">{{ $item->quantity }}</td>
                    <td class="text-right">{{ $invoice->currency }} {{ $item->unit_price }}</td>
                    <td class="text-right">{{ $invoice->currency }} {{ $item->line_total }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="totals-wrapper">
        <table class="totals-table">
            <tr>
                <td class="muted">Subtotal</td>
                <td class="text-right">{{ $invoice->currency }} {{ $invoice->subtotal }}</td>
            </tr>
            <tr>
                <td class="muted">Tax ({{ $invoice->tax_percentage }}%)</td>
                <td class="text-right">{{ $invoice->currency }} {{ $invoice->tax_amount }}</td>
            </tr>
            <tr class="grand-total-row">
                <td>Grand Total</td>
                <td class="text-right">{{ $invoice->currency }} {{ $invoice->grand_total }}</td>
            </tr>
        </table>
    </div>
</body>
</html>

<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class InvoiceSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'business_name' => ['required', 'string', 'max:255'],
            'business_logo' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_logo' => ['sometimes', 'boolean'],
            'business_email' => ['nullable', 'string', 'email', 'max:255'],
            'business_phone' => ['nullable', 'string', 'max:50'],
            'business_address' => ['nullable', 'string', 'max:1000'],
            'currency' => ['required', 'string', 'max:10'],
            'invoice_prefix' => ['required', 'string', 'max:20', 'regex:/^[A-Za-z0-9_-]+$/'],
            'starting_invoice_number' => ['required', 'integer', 'min:1', 'max:999999999'],
            'default_tax_percentage' => ['nullable', 'numeric', 'min:0', 'max:100', 'regex:/^\d+(\.\d{1,2})?$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'business_logo.image' => 'The business logo must be a valid image file.',
            'business_logo.mimes' => 'The business logo must be a JPG, JPEG, PNG, or WEBP image.',
            'business_logo.max' => 'The business logo must not exceed 2 MB.',
            'invoice_prefix.regex' => 'The invoice prefix may only contain letters, numbers, dashes, and underscores.',
            'default_tax_percentage.regex' => 'The default tax percentage must have at most two decimal places.',
        ];
    }
}

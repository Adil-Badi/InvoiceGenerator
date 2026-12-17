<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'business_name',
    'business_logo',
    'business_email',
    'business_phone',
    'business_address',
    'currency',
    'invoice_prefix',
    'starting_invoice_number',
    'default_tax_percentage',
])]
#[Appends(['business_logo_url'])]
class InvoiceSetting extends Model
{
    use BelongsToUser, HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starting_invoice_number' => 'integer',
            'default_tax_percentage' => 'decimal:2',
        ];
    }

    /**
     * Get the public URL path for the business logo, if configured.
     */
    protected function businessLogoUrl(): Attribute
    {
        return Attribute::get(function (): ?string {
            if (! $this->business_logo) {
                return null;
            }

            return '/storage/'.ltrim($this->business_logo, '/');
        });
    }
}

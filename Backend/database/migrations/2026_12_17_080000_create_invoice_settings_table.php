<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('invoice_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('business_name');
            $table->string('business_logo')->nullable();
            $table->string('business_email')->nullable();
            $table->string('business_phone', 50)->nullable();
            $table->text('business_address')->nullable();
            $table->string('currency', 10)->default('USD');
            $table->string('invoice_prefix', 20)->default('INV');
            $table->unsignedInteger('starting_invoice_number')->default(1);
            $table->decimal('default_tax_percentage', 5, 2)->nullable()->default(0.00);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('invoice_settings');
    }
};

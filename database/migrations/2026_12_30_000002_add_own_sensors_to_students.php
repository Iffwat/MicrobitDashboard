<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Names of the student's own values, by the letter used in readings.data: {"A": "Soil"}
        Schema::table('students', function (Blueprint $table) {
            $table->json('own_sensors')->nullable()->after('microbit_name');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn('own_sensors');
        });
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The look of each own value, by its letter: {"A": {"look": "water", "low": 3, "high": 610}}
        Schema::table('students', function (Blueprint $table) {
            $table->json('own_looks')->nullable()->after('own_sensors');
        });

        // Nothing here says which student asked, so a request can stay when the workshop is deleted.
        Schema::create('sensor_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workshop_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 40);
            $table->string('measures', 120);
            $table->string('idea', 200)->nullable();
            $table->timestamp('done_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sensor_requests');
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn('own_looks');
        });
    }
};

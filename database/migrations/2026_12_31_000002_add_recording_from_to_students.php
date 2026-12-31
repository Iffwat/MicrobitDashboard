<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Set when a recording is deleted. Older readings that a laptop still has waiting are not saved.
        Schema::table('students', function (Blueprint $table) {
            $table->timestamp('recording_from')->nullable()->after('own_looks');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn('recording_from');
        });
    }
};

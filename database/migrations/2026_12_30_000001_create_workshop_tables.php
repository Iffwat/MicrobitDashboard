<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workshops', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->char('class_code', 6)->unique();
            $table->date('ends_on');
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
        });

        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workshop_id')->constrained()->cascadeOnDelete();
            $table->string('nickname', 20);
            $table->char('return_code', 6);
            $table->string('microbit_name', 20)->nullable();
            $table->timestamps();

            $table->unique(['workshop_id', 'nickname']);
            $table->unique(['workshop_id', 'return_code']);
        });

        // One row per student for each 5-second slot. The unique key makes a repeated send harmless.
        Schema::create('readings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('slot');
            $table->dateTime('taken_at');
            $table->json('data');

            $table->unique(['student_id', 'slot']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('readings');
        Schema::dropIfExists('students');
        Schema::dropIfExists('workshops');
    }
};

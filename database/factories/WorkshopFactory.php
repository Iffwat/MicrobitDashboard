<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Workshop;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Workshop> */
class WorkshopFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => 'Smart Weather',
            'class_code' => Workshop::newClassCode(),
            'ends_on' => now(config('app.local_timezone'))->addDays(3)->format('Y-m-d'),
        ];
    }
}

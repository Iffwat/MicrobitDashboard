<?php

namespace Database\Factories;

use App\Models\Student;
use App\Models\Workshop;
use App\Support\Code;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Student> */
class StudentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'workshop_id' => Workshop::factory(),
            'nickname' => fake()->unique()->lexify('Student ????'),
            'return_code' => Code::make(),
        ];
    }
}

<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\Workshop;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class JoinTest extends TestCase
{
    use RefreshDatabase;

    private function workshop(array $with = []): Workshop
    {
        return Workshop::factory()->create(['class_code' => 'HKT492', ...$with]);
    }

    public function test_a_student_joins_with_a_code_and_a_nickname(): void
    {
        $workshop = $this->workshop();

        $this->post('/join', ['class_code' => ' hkt-492 ', 'nickname' => '  Aina  '])->assertRedirect('/student')->assertCookie('student');

        $student = $workshop->students()->sole();
        $this->assertSame('Aina', $student->nickname);
        $this->assertMatchesRegularExpression('/^[A-HJKMNP-Z2-9]{6}$/', $student->return_code);
    }

    public function test_wrong_code_ended_workshop_and_used_nickname_are_explained(): void
    {
        $workshop = $this->workshop();
        Student::factory()->for($workshop)->create(['nickname' => 'Aina']);

        $this->post('/join', ['class_code' => 'XXXXXX', 'nickname' => 'Ben'])->assertSessionHasErrorsIn('join', 'class_code');
        $this->post('/join', ['class_code' => 'HKT492', 'nickname' => 'Aina'])->assertSessionHasErrorsIn('join', 'nickname');
        $this->post('/join', ['class_code' => 'HKT492', 'nickname' => '<b>'])->assertSessionHasErrorsIn('join', 'nickname');
        $this->post('/join', [])->assertSessionHasErrorsIn('join', ['class_code', 'nickname']);

        $workshop->update(['ended_at' => now()]);
        $this->post('/join', ['class_code' => 'HKT492', 'nickname' => 'Ben'])->assertSessionHasErrorsIn('join', 'class_code');
        $this->assertSame(1, Student::count());
    }

    public function test_a_return_code_opens_the_page_even_after_the_workshop_ended(): void
    {
        $workshop = $this->workshop(['ended_at' => now()->subDay()]);
        $student = Student::factory()->for($workshop)->create(['return_code' => 'K7P4QX']);

        $this->post('/return', ['class_code' => 'HKT492', 'return_code' => 'k7p4qx'])->assertRedirect('/student');
        $this->withCookie('student', (string) $student->id)->get('/student')->assertOk()->assertSee('data-open="no"', false);
    }

    public function test_a_return_code_from_another_workshop_is_refused(): void
    {
        $this->workshop();
        $other = Student::factory()->create();

        $this->post('/return', ['class_code' => 'HKT492', 'return_code' => $other->return_code])->assertSessionHasErrorsIn('return', 'return_code');
    }

    public function test_guessing_return_codes_is_stopped_for_that_workshop_only(): void
    {
        $workshop = $this->workshop();
        $student = Student::factory()->for($workshop)->create(['return_code' => 'K7P4QX']);
        $elsewhere = Student::factory()->create();

        for ($i = 0; $i < 60; $i++) {
            $this->post('/return', ['class_code' => 'HKT492', 'return_code' => 'AAAAAA']);
        }

        $this->post('/return', ['class_code' => 'HKT492', 'return_code' => 'K7P4QX'])->assertSessionHasErrorsIn('return', 'class_code');
        $this->post('/join', ['class_code' => 'HKT492', 'nickname' => 'Ben'])->assertRedirect('/student');
        $this->post('/return', ['class_code' => $elsewhere->workshop->class_code, 'return_code' => $elsewhere->return_code])->assertRedirect('/student');

        $this->travel(61)->seconds();
        $this->post('/return', ['class_code' => 'HKT492', 'return_code' => $student->return_code])->assertRedirect('/student');
    }

    public function test_a_whole_class_can_join_from_one_address(): void
    {
        $this->workshop();
        for ($i = 1; $i <= 40; $i++) {
            $this->post('/join', ['class_code' => 'HKT492', 'nickname' => "Student {$i}"])->assertRedirect('/student');
        }
        $this->assertSame(40, Student::count());
    }

    public function test_the_demo_command_makes_a_workshop_students_can_join(): void
    {
        $this->artisan('workshop:demo')->assertSuccessful();
        $this->post('/join', ['class_code' => Workshop::sole()->class_code, 'nickname' => 'Aina'])->assertRedirect('/student');
    }
}

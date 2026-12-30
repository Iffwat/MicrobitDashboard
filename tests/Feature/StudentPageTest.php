<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\Workshop;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_student_sees_the_connection_and_every_live_card(): void
    {
        $student = Student::factory()->create(['nickname' => 'Aina']);

        $this->withCookie('student', (string) $student->id)->get('/student')
            ->assertOk()
            ->assertSee('Hi, Aina')
            ->assertSee($student->return_code)
            ->assertSeeInOrder(['Temperature', 'Light', 'Sound', 'Tilt', 'Buttons'])
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_someone_who_has_not_joined_goes_to_the_join_page(): void
    {
        $this->get('/student')->assertRedirect('/');
        $this->withCookie('student', '999')->get('/student')->assertRedirect('/');
    }

    public function test_a_changed_cookie_is_refused(): void
    {
        $student = Student::factory()->create();

        $this->withUnencryptedCookie('student', (string) $student->id)->get('/student')->assertRedirect('/');
    }

    public function test_the_page_closes_7_days_after_the_workshop_ends(): void
    {
        // Ends at midnight after 10 March in Malaysia, which is 16:00 UTC on 10 March.
        $workshop = Workshop::factory()->create(['ends_on' => '2027-03-10']);
        $student = Student::factory()->for($workshop)->create();

        $this->travelTo('2027-03-17 15:59:00');
        $this->withCookie('student', (string) $student->id)->get('/student')->assertOk()->assertSee('until 17 March');
        $this->travelTo('2027-03-17 16:01:00');
        $this->withCookie('student', (string) $student->id)->get('/student')->assertRedirect('/');
    }
}

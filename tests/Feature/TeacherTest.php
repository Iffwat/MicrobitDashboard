<?php

namespace Tests\Feature;

use App\Livewire\Account;
use App\Livewire\ClassScreen;
use App\Livewire\StudentDetail;
use App\Livewire\Workshops;
use App\Models\Reading;
use App\Models\Student;
use App\Models\User;
use App\Models\Workshop;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class TeacherTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private Workshop $workshop;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2027-03-15 02:00:00');         // 10:00 in Malaysia
        $this->teacher = User::factory()->create(['email' => 'teacher@example.test']);
        $this->workshop = Workshop::factory()->for($this->teacher)->create(['name' => 'Smart Weather', 'ends_on' => '2027-03-19']);
    }

    private function student(string $nickname, ?int $secondsAgo = null, array $data = ['T' => 28, 'L' => 120, 'S' => 45]): Student
    {
        $student = Student::factory()->for($this->workshop)->create(['nickname' => $nickname]);
        if ($secondsAgo !== null) {
            $time = now()->subSeconds($secondsAgo);
            Reading::query()->insert(['student_id' => $student->id, 'slot' => intdiv($time->timestamp, 5), 'taken_at' => $time, 'data' => json_encode($data)]);
        }

        return $student;
    }

    public function test_the_right_password_opens_the_workshops(): void
    {
        $this->get('/teacher')->assertRedirect('/login');
        $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'wrong'])->assertSessionHasErrors('email');
        $this->assertGuest();
        $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'password'])->assertRedirect('/teacher');
        $this->get('/teacher')->assertOk()->assertSee('Smart Weather');
        $this->post('/logout')->assertRedirect('/login');
        $this->get('/teacher')->assertRedirect('/login');
    }

    public function test_guessing_a_password_is_slowed_down(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'wrong']);
        }
        $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
        $this->travel(61)->seconds();
        $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'password'])->assertRedirect('/teacher');
    }

    public function test_a_disabled_teacher_cannot_log_in_and_is_logged_out(): void
    {
        $this->actingAs($this->teacher)->get('/teacher')->assertOk();
        $this->teacher->update(['disabled_at' => now()]);
        $this->get('/teacher')->assertRedirect('/login');
        $this->assertGuest();
        $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_a_teacher_creates_a_workshop(): void
    {
        $page = Livewire::actingAs($this->teacher)->test(Workshops::class);

        $page->set('name', '')->call('create')->assertHasErrors('name');
        $page->set('name', 'Robots')->set('endsOn', '2027-03-14')->call('create')->assertHasErrors('endsOn');
        $page->set('endsOn', '2027-04-15')->call('create')->assertHasErrors('endsOn');
        $page->set('endsOn', '2027-03-20')->call('create')->assertHasNoErrors();

        $workshop = Workshop::where('name', 'Robots')->sole();
        $page->assertRedirect(route('class', $workshop));
        $this->assertTrue($workshop->user->is($this->teacher));
        $this->assertMatchesRegularExpression('/^[A-HJKMNP-Z2-9]{6}$/', $workshop->class_code);
    }

    public function test_the_class_screen_shows_who_is_connected_and_puts_the_others_first(): void
    {
        $this->student('Aina', 4);
        $this->student('Zara', 60);
        $this->student('Mei');

        Livewire::actingAs($this->teacher)->test(ClassScreen::class, ['workshop' => $this->workshop])
            ->assertSeeInOrder(['3 students', '1 connected', '2 not connected'])
            ->assertSeeInOrder(['Mei', 'No readings yet', 'Zara', 'Last: 1m ago', 'Aina', '28 °C', '120', '45']);
    }

    public function test_the_class_screen_uses_the_newest_reading_even_if_it_was_saved_first(): void
    {
        $student = $this->student('Aina', 2, ['T' => 31]);
        $time = now()->subSeconds(40);
        Reading::query()->insert(['student_id' => $student->id, 'slot' => intdiv($time->timestamp, 5), 'taken_at' => $time, 'data' => '{"T":19}']);

        Livewire::actingAs($this->teacher)->test(ClassScreen::class, ['workshop' => $this->workshop])->assertSee('31 °C')->assertDontSee('19 °C');
    }

    public function test_another_teachers_workshop_looks_as_if_it_does_not_exist(): void
    {
        $student = $this->student('Aina', 5);
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $base = "/teacher/workshops/{$this->workshop->id}";

        foreach (['', '/readings.csv', "/students/{$student->id}", "/students/{$student->id}/readings", "/students/{$student->id}/readings.csv"] as $page) {
            $this->get($base.$page)->assertNotFound();
        }
        $this->get('/teacher')->assertOk()->assertDontSee($this->workshop->class_code);
        Livewire::test(ClassScreen::class, ['workshop' => $this->workshop])->assertNotFound();
    }

    public function test_a_student_of_another_workshop_cannot_be_opened_through_this_one(): void
    {
        $other = Student::factory()->create();

        $this->actingAs($this->teacher)->get("/teacher/workshops/{$this->workshop->id}/students/{$other->id}")->assertNotFound();
        $this->get("/teacher/workshops/{$this->workshop->id}/students/{$other->id}/readings")->assertNotFound();
    }

    public function test_the_teacher_sees_a_students_chart_and_return_code(): void
    {
        $student = $this->student('Aina', 5);
        $this->actingAs($this->teacher);

        $this->get("/teacher/workshops/{$this->workshop->id}/students/{$student->id}")->assertOk()->assertSee($student->return_code)->assertSee('id="chart"', false);
        $this->getJson("/teacher/workshops/{$this->workshop->id}/students/{$student->id}/readings")->assertJsonPath('readings.0.data.T', 28);
    }

    public function test_renaming_and_removing_a_student(): void
    {
        $this->student('Mei');
        $student = $this->student('Aina', 5);
        $page = Livewire::actingAs($this->teacher)->test(StudentDetail::class, ['workshop' => $this->workshop, 'student' => $student]);

        $page->set('nickname', 'Mei')->call('rename')->assertHasErrors('nickname');
        $page->set('nickname', '  Aina S ')->call('rename')->assertHasNoErrors();
        $this->assertSame('Aina S', $student->fresh()->nickname);

        $page->call('remove')->assertRedirect(route('class', $this->workshop));
        $this->assertSame(['Mei'], Student::pluck('nickname')->all());
        $this->assertSame(0, Reading::count());
        $this->withCookie('student', (string) $student->id)->get('/student')->assertRedirect('/');
    }

    public function test_ending_a_workshop_stops_saving_and_shows_the_deletion_date(): void
    {
        $student = $this->student('Aina', 5);
        $page = Livewire::actingAs($this->teacher)->test(ClassScreen::class, ['workshop' => $this->workshop]);

        $page->call('deleteData');
        $this->assertSame(1, Workshop::count(), 'An open workshop must be ended first.');

        $page->call('end')->assertSee('Ended.')->assertSee('deleted after 22 March');
        $this->withCredentials()->withCookie('student', (string) $student->id)
            ->postJson('/readings', ['student' => $student->id, 'readings' => [['taken_at' => now()->getTimestampMs(), 'data' => ['T' => 1]]]])->assertGone();

        $page->call('deleteData')->assertRedirect('/teacher');
        $this->assertSame([0, 0, 0], [Workshop::count(), Student::count(), Reading::count()]);
        $this->assertSame(1, User::count());
    }

    public function test_the_class_csv_has_a_nickname_column(): void
    {
        $this->student('Mei', 5);
        $this->student('Aina', 5);

        $csv = $this->actingAs($this->teacher)->get("/teacher/workshops/{$this->workshop->id}/readings.csv")->assertDownload('microbit-readings-smart-weather.csv')->streamedContent();
        $lines = explode("\n", trim($csv));
        $this->assertStringStartsWith("\u{FEFF}Nickname,Time,", $lines[0]);
        $this->assertStringStartsWith('Aina,"2027-03-15 09:59:55",28,120,45', $lines[1]);
        $this->assertStringStartsWith('Mei,', $lines[2]);
    }

    public function test_old_workshops_are_deleted_on_day_8_and_the_account_stays(): void
    {
        $this->student('Aina', 5);
        $this->travelTo('2027-03-26 15:59:00');         // 23:59 on the 7th day after 19 March
        $this->artisan('workshops:delete-old')->assertSuccessful();
        $this->assertSame(1, Workshop::count());

        $this->travelTo('2027-03-26 16:00:00');
        $this->artisan('workshops:delete-old')->assertSuccessful();
        $this->assertSame([0, 0, 0, 1], [Workshop::count(), Student::count(), Reading::count(), User::count()]);
        $this->artisan('schedule:list')->expectsOutputToContain('workshops:delete-old')->assertSuccessful();
    }

    public function test_changing_the_password_keeps_this_browser_logged_in(): void
    {
        $this->post('/login', ['email' => 'teacher@example.test', 'password' => 'password']);
        $this->get('/teacher')->assertOk();
        $page = Livewire::test(Account::class);
        $page->set('current', 'wrong')->set('password', 'a-new-password')->call('save')->assertHasErrors('current');
        $page->set('current', 'password')->set('password', 'short')->call('save')->assertHasErrors('password');
        $page->set('current', 'password')->set('password', 'a-new-password')->call('save')->assertHasNoErrors()->assertSee('Password changed.');

        $this->get('/teacher')->assertOk();
        $this->assertTrue(password_verify('a-new-password', $this->teacher->fresh()->password));
    }

    public function test_the_teacher_deletes_recordings_and_keeps_the_students(): void
    {
        [$aina, $mei] = [$this->student('Aina', 5), $this->student('Mei', 5)];

        Livewire::actingAs($this->teacher)->test(StudentDetail::class, ['workshop' => $this->workshop, 'student' => $aina])
            ->assertSee('Delete recording')->call('deleteRecording')->assertDispatched('recording-deleted')->assertDontSeeHtml("getElementById('recording-dialog')");
        $this->assertSame([$mei->id], Reading::pluck('student_id')->all());

        Livewire::actingAs($this->teacher)->test(ClassScreen::class, ['workshop' => $this->workshop])
            ->assertSeeHtml("getElementById('recordings-dialog')")->call('deleteRecordings')
            ->assertSee('No readings yet')->assertDontSeeHtml("getElementById('recordings-dialog')");
        $this->assertSame(0, Reading::count());
        $this->assertSame(2, $this->workshop->students()->whereNotNull('recording_from')->count());
    }

    public function test_another_teacher_cannot_delete_recordings(): void
    {
        $student = $this->student('Aina', 5);
        $page = Livewire::actingAs($this->teacher)->test(StudentDetail::class, ['workshop' => $this->workshop, 'student' => $student]);
        $this->actingAs(User::factory()->create());

        $page->call('deleteRecording')->assertNotFound();
        $this->assertSame(1, Reading::count());
    }
}

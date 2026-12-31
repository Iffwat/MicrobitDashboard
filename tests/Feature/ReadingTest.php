<?php

namespace Tests\Feature;

use App\Models\Reading;
use App\Models\Student;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class ReadingTest extends TestCase
{
    use RefreshDatabase;

    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2027-03-15 02:00:00');
        $this->student = Student::factory()->create();
        $this->travel(1)->hours();
    }

    private function send(array $readings, ?int $as = null): TestResponse
    {
        return $this->withCredentials()->withCookie('student', (string) $this->student->id)
            ->postJson('/readings', ['student' => $as ?? $this->student->id, 'microbit' => 'vopet', 'readings' => $readings]);
    }

    private function reading(int $secondsAgo, array $data = ['T' => 28, 'L' => 120]): array
    {
        return ['taken_at' => now()->subSeconds($secondsAgo)->getTimestampMs(), 'data' => $data];
    }

    public function test_readings_are_saved_with_the_time_they_were_taken(): void
    {
        $this->send([$this->reading(600), $this->reading(0, ['T' => 29, 'P' => -12])])->assertOk()->assertJson(['saved' => 2]);

        $late = Reading::orderBy('slot')->first();
        $this->assertSame('2027-03-15 02:50:00', $late->taken_at->format('Y-m-d H:i:s'));
        $this->assertEquals(['T' => 28, 'L' => 120], $late->data);
        $this->assertSame('vopet', $this->student->fresh()->microbit_name);
    }

    public function test_sending_the_same_readings_twice_saves_them_once(): void
    {
        $readings = [$this->reading(10), $this->reading(5)];

        $this->send($readings)->assertJson(['saved' => 2]);
        $this->send($readings)->assertJson(['saved' => 0]);
        $this->assertSame(2, Reading::count());
    }

    public function test_ten_minutes_saves_at_most_121_rows(): void
    {
        for ($minute = 10; $minute > 0; $minute--) {
            $this->send(array_map(fn ($i) => $this->reading($minute * 60 - $i), range(0, 59)))->assertOk();
        }
        $this->assertGreaterThanOrEqual(120, Reading::count());
        $this->assertLessThanOrEqual(121, Reading::count());
    }

    public function test_bad_readings_are_skipped_and_good_ones_saved(): void
    {
        $this->send([
            $this->reading(-3600),                       // in the future
            $this->reading(86400),                       // before the workshop
            ['taken_at' => 'now', 'data' => ['T' => 1]],
            $this->reading(20, ['T' => 'hot']),
            $this->reading(20, ['temperature' => 28]),
            $this->reading(20, []),
            $this->reading(5),
        ])->assertOk()->assertJson(['saved' => 1]);
    }

    public function test_an_ended_workshop_saves_nothing(): void
    {
        $this->student->workshop->update(['ended_at' => now()]);

        $this->send([$this->reading(5)])->assertGone();
        $this->assertSame(0, Reading::count());
    }

    public function test_a_workshop_ends_by_itself_on_its_end_date(): void
    {
        $this->student->workshop->update(['ends_on' => '2027-03-15']);

        $this->travelTo('2027-03-15 15:59:00');     // 23:59 in Malaysia
        $this->send([$this->reading(5)])->assertOk();
        $this->travelTo('2027-03-15 16:00:00');     // midnight in Malaysia
        $this->send([$this->reading(5)])->assertGone();
    }

    public function test_readings_need_a_student_and_never_land_under_another_name(): void
    {
        $this->postJson('/readings', ['readings' => [$this->reading(5)]])->assertUnauthorized();
        $this->send([$this->reading(5)], as: Student::factory()->create()->id)->assertUnauthorized();
        $this->assertSame(0, Reading::count());
    }

    public function test_too_many_readings_at_once_are_refused(): void
    {
        $this->send(array_fill(0, 101, $this->reading(5)))->assertUnprocessable();
    }

    public function test_deleting_a_workshop_deletes_its_students_and_readings(): void
    {
        $this->send([$this->reading(5)]);
        $this->student->workshop->delete();

        $this->assertSame(0, Student::count());
        $this->assertSame(0, Reading::count());
    }

    public function test_a_deleted_recording_stays_deleted(): void
    {
        $this->student->update(['own_sensors' => ['A' => 'Soil'], 'own_looks' => ['A' => ['look' => 'water']]]);
        $other = Student::factory()->for($this->student->workshop)->create();
        Reading::query()->insert(['student_id' => $other->id, 'slot' => 1, 'taken_at' => now(), 'data' => '{"T":1}']);
        $this->send([$this->reading(60), $this->reading(30)])->assertJson(['saved' => 2, 'total' => 2]);

        $this->deleteJson('/readings', ['student' => $other->id])->assertUnauthorized();
        $this->deleteJson('/readings', ['student' => $this->student->id])->assertNoContent();
        $this->assertSame([$other->id], Reading::pluck('student_id')->all());
        $this->assertSame(['A' => 'Soil'], $this->student->fresh()->own_sensors);
        $this->assertNotNull($this->student->fresh()->own_looks);

        // The laptop still had older readings waiting, and then records again.
        $this->travel(20)->seconds();
        $this->send([$this->reading(45), $this->reading(25), $this->reading(5)])->assertJson(['saved' => 1, 'total' => 1]);
    }
}

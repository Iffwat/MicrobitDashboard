<?php

namespace Tests\Feature;

use App\Models\Reading;
use App\Models\Student;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HistoryTest extends TestCase
{
    use RefreshDatabase;

    private const START = 1805076000;       // 2027-03-15 02:00:00 UTC, 10:00:00 in Malaysia

    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2027-03-15 02:00:00');
        $this->student = Student::factory()->create(['nickname' => 'Aina Sofia']);
        $this->withCredentials()->withCookie('student', (string) $this->student->id);
    }

    private function save(array $slots, ?Student $student = null, array $data = ['T' => 28, 'B' => 0]): void
    {
        foreach (array_chunk($slots, 500) as $some) {
            Reading::query()->insert(array_map(fn ($n) => [
                'student_id' => ($student ?? $this->student)->id,
                'slot' => intdiv(self::START, 5) + $n,
                'taken_at' => gmdate('Y-m-d H:i:s', self::START + $n * 5),
                'data' => json_encode($data),
            ], $some));
        }
    }

    public function test_readings_come_in_time_order_with_the_time_they_were_taken(): void
    {
        $this->save([2, 0, 1]);

        $this->getJson('/readings')->assertOk()
            ->assertJsonPath('step', 5)
            ->assertJsonPath('readings.*.t', [self::START * 1000, (self::START + 5) * 1000, (self::START + 10) * 1000])
            ->assertJsonPath('readings.0.data', ['T' => 28, 'B' => 0]);
    }

    public function test_a_student_gets_only_their_own_readings(): void
    {
        $classmate = Student::factory()->for($this->student->workshop)->create();
        $this->save([0, 1], $classmate, ['T' => 99]);
        $this->save([0]);

        $this->getJson("/readings?student={$classmate->id}")->assertJsonCount(1, 'readings')->assertJsonPath('readings.0.data.T', 28);
        $this->assertStringNotContainsString('99', $this->get("/readings.csv?student={$classmate->id}")->streamedContent());
    }

    public function test_the_last_minutes_count_back_from_the_last_reading(): void
    {
        $this->save(range(0, 239));             // 20 minutes
        $this->travelTo('2027-03-16 02:00:00'); // opened the next day

        $this->getJson('/readings?minutes=10')->assertJsonCount(120, 'readings');
        $this->getJson('/readings?minutes=0')->assertUnprocessable();
    }

    public function test_a_long_recording_is_thinned_for_the_chart_but_not_in_the_csv(): void
    {
        $this->save(range(0, 4319));            // 6 hours

        $response = $this->getJson('/readings')->assertJsonPath('step', 15);
        $this->assertEqualsWithDelta(1440, count($response->json('readings')), 1);
        $this->assertCount(4321, explode("\n", trim($this->get('/readings.csv')->streamedContent())));
    }

    public function test_the_csv_has_local_time_and_one_column_for_each_sensor(): void
    {
        $this->save([0], data: ['T' => 28, 'L' => 120, 'S' => 45, 'P' => -12, 'R' => 5, 'B' => 3]);
        $this->save([1], data: ['T' => 29, 'M' => 640]);

        $response = $this->get('/readings.csv')->assertOk()->assertDownload('microbit-readings-aina-sofia.csv');
        $lines = explode("\n", trim($response->streamedContent()));

        $this->assertSame("\u{FEFF}Time,\"Temperature (°C)\",\"Light (0-255)\",\"Sound (0-255)\",\"Tilt forward/back (degrees)\",\"Tilt left/right (degrees)\",\"Buttons pressed\",M", $lines[0]);
        $this->assertSame('"2027-03-15 10:00:00",28,120,45,-12,5,"A and B",', $lines[1]);
        $this->assertSame('"2027-03-15 10:00:05",29,,,,,,640', $lines[2]);
    }

    public function test_history_needs_a_student_and_closes_after_7_days(): void
    {
        $this->travel(11)->days();
        $this->getJson('/readings')->assertUnauthorized();
        $this->get('/readings.csv')->assertRedirect('/');
    }
}

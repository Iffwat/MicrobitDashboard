<?php

namespace Tests\Feature;

use App\Models\Student;
use App\Models\Workshop;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OwnSensorsTest extends TestCase
{
    use RefreshDatabase;

    private function send(Student $student, array $names, array $data, int $secondsAgo = 0): void
    {
        $this->withCredentials()->withCookie('student', (string) $student->id)->postJson('/readings', [
            'student' => $student->id, 'names' => $names,
            'readings' => [['taken_at' => now()->subSeconds($secondsAgo)->getTimestampMs(), 'data' => $data]],
        ])->assertOk()->assertExactJson(['saved' => 1]);
    }

    public function test_a_students_own_value_is_saved_with_its_name(): void
    {
        $student = Student::factory()->create();
        $this->travel(1)->hours();
        $this->send($student, ['A' => 'Soil'], ['T' => 28, 'A' => 41.256]);

        $this->assertSame(['A' => 'Soil'], $student->fresh()->own_sensors);
        $this->getJson('/readings')->assertJsonPath('names', ['A' => 'Soil'])->assertJsonPath('readings.0.data.A', 41.26);
        $this->get('/student')->assertSee('{&quot;A&quot;:&quot;Soil&quot;}', false);
    }

    public function test_a_letter_never_changes_its_name_and_bad_names_are_left_out(): void
    {
        $student = Student::factory()->create();
        $this->travel(1)->hours();
        $this->send($student, ['A' => 'Soil'], ['A' => 1], 10);
        $this->send($student, ['A' => 'Steps', 'C' => 'Steps', 'T' => 'Mine', 'D' => '=1+1', 'E' => str_repeat('x', 17), 'F' => ['x'], 'W' => 'No'], ['C' => 2]);

        $this->assertSame(['A' => 'Soil', 'C' => 'Steps'], $student->fresh()->own_sensors);
    }

    public function test_the_class_csv_puts_the_same_name_in_one_column(): void
    {
        $workshop = Workshop::factory()->create();
        $aina = Student::factory()->for($workshop)->create(['nickname' => 'Aina']);
        $ben = Student::factory()->for($workshop)->create(['nickname' => 'Ben']);
        $this->travel(1)->hours();
        $this->send($aina, ['A' => 'Steps', 'C' => 'Soil'], ['T' => 28, 'A' => 7, 'C' => 40]);
        $this->send($ben, ['A' => 'soil'], ['T' => 29, 'A' => 55.5]);

        $csv = $this->actingAs($workshop->user)->get("/teacher/workshops/{$workshop->id}/readings.csv")->streamedContent();
        [$head, $first, $second] = explode("\n", trim($csv));
        $this->assertStringEndsWith('"Buttons pressed",Steps,Soil', $head);
        $this->assertStringEndsWith(',28,,,,,,7,40', $first);
        $this->assertStringEndsWith(',29,,,,,,,55.5', $second);
    }
}

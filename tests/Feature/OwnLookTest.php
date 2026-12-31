<?php

namespace Tests\Feature;

use App\Livewire\AdminRequests;
use App\Models\Reading;
use App\Models\SensorRequest;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class OwnLookTest extends TestCase
{
    use RefreshDatabase;

    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();
        $this->student = Student::factory()->create();
        $this->withCredentials()->withCookie('student', (string) $this->student->id);
    }

    public function test_the_look_and_the_two_ends_are_remembered(): void
    {
        $this->putJson('/own-looks', ['student' => $this->student->id, 'letter' => 'A', 'label' => 'Tank', 'look' => 'water', 'low' => 610, 'high' => 3.5, 'unit' => 'm³/s'])->assertNoContent();
        $this->putJson('/own-looks', ['student' => $this->student->id, 'letter' => 'C', 'label' => 'Soil', 'look' => null, 'low' => null, 'high' => null])->assertNoContent();

        $this->assertEquals(['look' => 'water', 'low' => 610, 'high' => 3.5, 'unit' => 'm³/s'], $this->student->fresh()->own_looks['A']);
        $this->assertArrayHasKey('C', $this->student->fresh()->own_looks);
        $this->get('/student')->assertSee('&quot;look&quot;:&quot;water&quot;', false);
    }

    public function test_wrong_looks_and_other_students_are_refused(): void
    {
        $good = ['student' => $this->student->id, 'letter' => 'A', 'label' => 'Tank', 'look' => 'water'];
        $this->putJson('/own-looks', [...$good, 'look' => 'dragon'])->assertUnprocessable();
        $this->putJson('/own-looks', [...$good, 'letter' => 'T'])->assertUnprocessable();
        $this->putJson('/own-looks', [...$good, 'low' => 'x'])->assertUnprocessable();
        $this->putJson('/own-looks', [...$good, 'unit' => '<b>'])->assertUnprocessable();
        $this->putJson('/own-looks', [...$good, 'unit' => 'kilometres'])->assertUnprocessable();
        $this->putJson('/own-looks', [...$good, 'student' => Student::factory()->create()->id])->assertUnauthorized();

        $this->assertNull($this->student->fresh()->own_looks);
    }

    public function test_the_csv_file_names_the_units(): void
    {
        $this->student->update([
            'own_sensors' => ['A' => 'Distance', 'C' => 'Soil', 'D' => 'Speed', 'E' => 'Heart rate', 'F' => 'Bilik'],
            'own_looks' => ['C' => ['look' => null, 'low' => 0, 'high' => 900], 'D' => ['look' => null, 'unit' => 'km/h'], 'E' => ['look' => 'plain'], 'F' => ['look' => 'temperature']],
        ]);

        $this->assertStringNotContainsString('Distance', $this->get('/readings.csv')->streamedContent(), 'nothing was measured yet');
        Reading::query()->insert(['student_id' => $this->student->id, 'slot' => 1, 'taken_at' => now(), 'data' => '{"A":1,"C":1,"D":1,"E":1,"F":1}']);
        $this->assertStringContainsString('"Distance (cm)",Soil,"Speed (km/h)","Heart rate","Bilik (°C)"', $this->get('/readings.csv')->streamedContent());
        $this->assertSame(900, $this->getJson('/readings')->json('looks.C.high'));
    }

    public function test_the_csv_file_has_five_outputs_that_excel_keeps(): void
    {
        $this->student->update(['own_sensors' => ['A' => 'Line sensors']]);
        Reading::query()->insert(['student_id' => $this->student->id, 'slot' => 1, 'taken_at' => now(), 'data' => '{"A":4}']);

        $this->assertStringContainsString('"Line sensors (OUT1 to OUT5)"', $this->get('/readings.csv')->streamedContent());
        $this->assertStringContainsString('"0 0 1 0 0"', $this->get('/readings.csv')->streamedContent());
    }

    public function test_the_csv_file_tells_an_angle_from_a_speed(): void
    {
        $this->student->update(['own_sensors' => ['A' => 'Servo P1', 'C' => 'Spin servo P16', 'D' => 'My servo P1']]);
        Reading::query()->insert(['student_id' => $this->student->id, 'slot' => 1, 'taken_at' => now(), 'data' => '{"A":90,"C":-50,"D":1}']);

        $this->assertStringContainsString('"Servo P1 (°)","Spin servo P16 (%)","My servo P1"', $this->get('/readings.csv')->streamedContent());
    }

    public function test_a_request_reaches_the_admin_and_stays_after_the_workshop(): void
    {
        $sensor = ['student' => $this->student->id, 'name' => 'pH <b>probe</b>', 'measures' => 'How sour water is', 'idea' => ''];
        $this->postJson('/sensor-requests', $sensor)->assertCreated();
        $this->postJson('/sensor-requests', [...$sensor, 'measures' => ''])->assertUnprocessable();
        $this->student->workshop->delete();

        $page = Livewire::actingAs(User::factory()->create(['role' => 'admin']))->test(AdminRequests::class)
            ->assertSee('How sour water is')->assertSee('pH &lt;b&gt;probe', false)->assertSee('Deleted');
        $page->call('toggle', SensorRequest::sole()->id)->assertSee('Not done');
        $page->call('delete', SensorRequest::sole()->id)->assertSee('No student has asked');
    }

    public function test_a_student_can_send_five_requests_an_hour(): void
    {
        $sensor = ['student' => $this->student->id, 'name' => 'pH', 'measures' => 'Acid'];
        foreach (range(1, 5) as $n) {
            $this->postJson('/sensor-requests', $sensor)->assertCreated();
        }
        $this->postJson('/sensor-requests', $sensor)->assertTooManyRequests();
        $this->travel(61)->minutes();
        $this->postJson('/sensor-requests', $sensor)->assertCreated();
    }

    public function test_a_teacher_cannot_see_the_requests(): void
    {
        $this->actingAs(User::factory()->create())->get('/admin/requests')->assertNotFound();
    }

    public function test_a_look_stays_with_the_name_it_was_chosen_for(): void
    {
        $this->student->update(['own_sensors' => ['A' => 'Soil']]);
        $look = ['student' => $this->student->id, 'letter' => 'A', 'label' => 'Jarak', 'look' => 'distance'];

        $this->putJson('/own-looks', $look)->assertConflict();
        $this->assertNull($this->student->fresh()->own_looks);

        $this->putJson('/own-looks', [...$look, 'letter' => 'C'])->assertNoContent();
        $this->assertSame(['A' => 'Soil', 'C' => 'Jarak'], $this->student->fresh()->own_sensors);
    }

    public function test_a_workshop_can_send_sixty_requests_an_hour(): void
    {
        foreach (range(1, 13) as $n) {
            $student = Student::factory()->for($this->student->workshop)->create();
            foreach (range(1, 5) as $m) {
                $this->withCookie('student', (string) $student->id)->postJson('/sensor-requests', ['student' => $student->id, 'name' => 'pH', 'measures' => 'Acid']);
            }
        }
        $this->assertSame(60, SensorRequest::count());
    }

    public function test_requests_are_deleted_after_thirty_days(): void
    {
        $this->postJson('/sensor-requests', ['student' => $this->student->id, 'name' => 'pH', 'measures' => 'Acid'])->assertCreated();

        $this->travel(29)->days();
        $this->artisan('workshops:delete-old');
        $this->assertSame(1, SensorRequest::count());
        $this->travel(2)->days();
        $this->artisan('workshops:delete-old');
        $this->assertSame(0, SensorRequest::count());
    }
}

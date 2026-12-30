<?php

namespace Tests\Feature;

use App\Livewire\AdminTeachers;
use App\Models\User;
use App\Models\Workshop;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    public function test_a_teacher_cannot_open_the_admin_pages(): void
    {
        $this->actingAs(User::factory()->create());

        $this->get('/admin/teachers')->assertNotFound();
        $this->get('/admin/workshops')->assertNotFound();
        $this->get('/teacher')->assertOk()->assertDontSee('All workshops');
        Livewire::test(AdminTeachers::class)->assertNotFound();
    }

    public function test_a_new_teacher_can_log_in_with_the_password_that_is_shown_once(): void
    {
        $page = Livewire::actingAs($this->admin)->test(AdminTeachers::class)
            ->set('name', 'Cikgu Farah')->set('email', 'Farah@Example.test')->call('add')->assertHasNoErrors();
        $password = $page->get('newPassword');
        $page->assertSee($password)->call('hidePassword')->assertDontSee($password);
        $page->set('name', 'Again')->set('email', 'farah@example.test')->call('add')->assertHasErrors('email');

        auth()->logout();
        $this->post('/login', ['email' => 'farah@example.test', 'password' => $password])->assertRedirect('/teacher');
        $this->assertFalse(auth()->user()->isAdmin());
    }

    public function test_a_disabled_teacher_is_stopped_and_can_be_enabled_again(): void
    {
        $teacher = User::factory()->create();
        $page = Livewire::actingAs($this->admin)->test(AdminTeachers::class);

        $page->call('toggle', $teacher->id)->assertSee('Disabled');
        $this->assertTrue($teacher->fresh()->isDisabled());
        $page->call('toggle', $teacher->id);
        $this->assertFalse($teacher->fresh()->isDisabled());

        $page->call('toggle', $this->admin->id);
        $this->assertFalse($this->admin->fresh()->isDisabled(), 'An admin cannot lock themselves out.');
    }

    public function test_the_admin_sees_every_workshop(): void
    {
        Workshop::factory()->for(User::factory()->create(['name' => 'Cikgu Farah']))->create(['name' => 'Robots', 'ends_on' => '2027-03-19']);

        $this->actingAs($this->admin)->get('/admin/workshops')->assertOk()->assertSeeInOrder(['Robots', 'Cikgu Farah', '19 March 2027', '26 March 2027']);
    }

    public function test_the_first_admin_is_made_from_the_terminal(): void
    {
        $this->artisan('admin:add')->expectsQuestion('Email', 'me@example.test')->expectsQuestion('Name', 'Me')
            ->expectsQuestion('Password (10 or more, nothing shows while you type)', 'short')->assertFailed();
        $this->artisan('admin:add')->expectsQuestion('Email', 'me@example.test')->expectsQuestion('Name', 'Me')
            ->expectsQuestion('Password (10 or more, nothing shows while you type)', 'long-enough-1')->assertSuccessful();

        $this->assertTrue(User::where('email', 'me@example.test')->sole()->isAdmin());
    }
}

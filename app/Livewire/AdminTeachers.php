<?php

namespace App\Livewire;

use App\Models\User;
use App\Support\Code;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Str;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;

/** The admin adds teachers and disables accounts. There is no public sign-up. */
#[Layout('layouts.teacher')]
#[Title('Teachers')]
class AdminTeachers extends Component
{
    public string $name = '';

    public string $email = '';

    /** Shown once, right after it is made. It is stored only as a hash. */
    public ?string $newPassword = null;

    public ?string $newPasswordFor = null;

    public function boot(): void
    {
        abort_unless(auth()->user()?->isAdmin(), 404);
    }

    public function add(): void
    {
        $this->email = Str::lower(trim($this->email));
        $given = $this->validate([
            'name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:255', 'unique:users'],
        ], [
            'name.required' => 'Enter the teacher’s name.',
            'email.required' => 'Enter the teacher’s email.',
            'email.email' => 'Enter a full email address.',
            'email.unique' => 'A teacher with that email already exists.',
        ]);

        $password = $this->makePassword();
        $teacher = User::create([...$given, 'password' => $password]);
        $this->reset('name', 'email');
        $this->show($teacher, $password);
    }

    public function resetPassword(int $id): void
    {
        $teacher = User::findOrFail($id);
        $password = $this->makePassword();
        $teacher->update(['password' => $password]);
        $this->show($teacher, $password);
    }

    public function toggle(int $id): void
    {
        $teacher = User::findOrFail($id);
        if ($teacher->is(auth()->user())) {
            return;     // an admin cannot lock themselves out
        }
        $teacher->update(['disabled_at' => $teacher->isDisabled() ? null : now()]);
    }

    public function hidePassword(): void
    {
        $this->reset('newPassword', 'newPasswordFor');
    }

    public function render(): View
    {
        return view('livewire.admin-teachers', ['teachers' => User::withCount('workshops')->orderBy('name')->get()]);
    }

    private function makePassword(): string
    {
        return Code::make().'-'.Code::make();
    }

    private function show(User $teacher, string $password): void
    {
        $this->newPassword = $password;
        $this->newPasswordFor = $teacher->name;
    }
}

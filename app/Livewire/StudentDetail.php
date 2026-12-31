<?php

namespace App\Livewire;

use App\Models\Student;
use App\Models\Workshop;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Locked;
use Livewire\Component;

/** One student, as the teacher sees them: the chart, the return code, and rename, remove or delete the recording. */
#[Layout('layouts.teacher')]
class StudentDetail extends Component
{
    #[Locked]
    public Workshop $workshop;

    #[Locked]
    public Student $student;

    public string $nickname = '';

    public function boot(): void
    {
        if (isset($this->workshop)) {
            $this->authorize('manage', $this->workshop);
        }
    }

    public function mount(Workshop $workshop, Student $student): void
    {
        $this->authorize('manage', $workshop);
        abort_unless($student->workshop_id === $workshop->id, 404);
        $this->workshop = $workshop;
        $this->student = $student;
        $this->nickname = $student->nickname;
    }

    public function rename(): void
    {
        $this->nickname = Str::squish($this->nickname);
        $this->validate([
            'nickname' => [...Student::NICKNAME_RULES, Rule::unique('students')->where('workshop_id', $this->workshop->id)->ignore($this->student)],
        ], [
            'nickname.required' => 'Enter a nickname.',
            'nickname.max' => 'Use a nickname of 20 letters or fewer.',
            'nickname.regex' => 'Use letters and numbers in the nickname.',
            'nickname.unique' => 'Someone in this workshop already uses that nickname.',
        ]);
        $this->student->update(['nickname' => $this->nickname]);
        $this->dispatch('renamed');
    }

    public function deleteRecording(): void
    {
        $this->student->deleteRecording();
        $this->dispatch('recording-deleted');
    }

    public function remove(): void
    {
        $this->student->delete();
        session()->flash('done', "{$this->student->nickname} is removed, and their readings are deleted.");
        $this->redirectRoute('class', $this->workshop);
    }

    public function render(): View
    {
        return view('livewire.student-detail', ['savedCount' => $this->student->readings()->count()])
            ->title($this->student->nickname);
    }
}

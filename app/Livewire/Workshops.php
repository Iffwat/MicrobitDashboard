<?php

namespace App\Livewire;

use App\Models\Workshop;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;

/** The teacher's own workshops, and the form for a new one. */
#[Layout('layouts.teacher')]
#[Title('Workshops')]
class Workshops extends Component
{
    private const LONGEST_DAYS = 30;

    public string $name = '';

    public string $endsOn = '';

    public function mount(): void
    {
        $this->endsOn = $this->today();
    }

    public function create(): void
    {
        $latest = now(config('app.local_timezone'))->addDays(self::LONGEST_DAYS)->format('Y-m-d');
        $given = $this->validate([
            'name' => ['required', 'string', 'max:80'],
            'endsOn' => ['required', 'date_format:Y-m-d', "after_or_equal:{$this->today()}", "before_or_equal:{$latest}"],
        ], [
            'name.required' => 'Give the workshop a name.',
            'name.max' => 'Use a name of 80 letters or fewer.',
            'endsOn.*' => 'Choose a day from today up to '.self::LONGEST_DAYS.' days from now.',
        ]);

        $workshop = auth()->user()->workshops()->create([
            'name' => $given['name'],
            'class_code' => Workshop::newClassCode(),
            'ends_on' => $given['endsOn'],
        ]);

        $this->redirectRoute('class', $workshop);
    }

    public function render(): View
    {
        return view('livewire.workshops', [
            'workshops' => auth()->user()->workshops()->withCount('students')->latest('id')->get()->filter->isKept(),
        ]);
    }

    private function today(): string
    {
        return now(config('app.local_timezone'))->format('Y-m-d');
    }
}

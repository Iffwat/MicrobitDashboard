<?php

namespace App\Livewire;

use App\Models\Reading;
use App\Models\Student;
use App\Models\Workshop;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Collection;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Locked;
use Livewire\Component;

/** The whole class on one screen. The page asks for news every 3 seconds. */
#[Layout('layouts.teacher')]
class ClassScreen extends Component
{
    private const CONNECTED_SECONDS = 10;

    #[Locked]
    public Workshop $workshop;

    /** Runs before every action and every refresh, not only when the page opens. */
    public function boot(): void
    {
        if (isset($this->workshop)) {
            $this->authorize('manage', $this->workshop);
        }
    }

    public function mount(Workshop $workshop): void
    {
        $this->authorize('manage', $workshop);
        $this->workshop = $workshop;
    }

    public function end(): void
    {
        if ($this->workshop->isOpen()) {
            $this->workshop->update(['ended_at' => now()]);
        }
    }

    public function deleteRecordings(): void
    {
        $this->workshop->deleteRecordings();
    }

    public function deleteData(): void
    {
        if ($this->workshop->isOpen()) {
            return;     // end the workshop first
        }
        $this->workshop->delete();
        session()->flash('done', "All data of “{$this->workshop->name}” is deleted.");
        $this->redirectRoute('teacher');
    }

    public function render(): View
    {
        $students = $this->students();

        return view('livewire.class-screen', [
            'students' => $students,
            'connected' => $students->where('connected', true)->count(),
        ])->title($this->workshop->name);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function students(): Collection
    {
        $students = $this->workshop->students()->get(['id', 'nickname']);
        $newest = Reading::query()
            ->joinSub(
                Reading::query()->selectRaw('student_id as of_student, max(slot) as last_slot')
                    ->whereIn('student_id', $students->pluck('id'))->groupBy('student_id'),
                'newest',
                fn ($join) => $join->on('readings.student_id', 'newest.of_student')->on('readings.slot', 'newest.last_slot'),
            )
            ->get(['readings.*'])->keyBy('student_id');

        return $students->map(function (Student $student) use ($newest) {
            $reading = $newest->get($student->id);
            $connected = $this->workshop->isOpen() && $reading?->taken_at->gt(now()->subSeconds(self::CONNECTED_SECONDS));

            return [
                'id' => $student->id,
                'nickname' => $student->nickname,
                'connected' => (bool) $connected,
                'data' => $reading?->data ?? [],
                'last' => $reading ? $reading->taken_at->diffForHumans(short: true) : null,
            ];
        })->sortBy([['connected', 'asc'], fn ($a, $b) => strnatcasecmp($a['nickname'], $b['nickname'])])->values();
    }
}

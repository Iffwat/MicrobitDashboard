<?php

namespace App\Livewire;

use App\Models\Reading;
use App\Models\Workshop;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;

#[Layout('layouts.teacher')]
#[Title('All workshops')]
class AdminWorkshops extends Component
{
    public function boot(): void
    {
        abort_unless(auth()->user()?->isAdmin(), 404);
    }

    public function render(): View
    {
        return view('livewire.admin-workshops', [
            'workshops' => Workshop::with('user')->withCount('students')->latest('id')->get(),
            'readings' => Reading::query()->join('students', 'students.id', 'readings.student_id')
                ->groupBy('workshop_id')->selectRaw('workshop_id, count(*) as total')->pluck('total', 'workshop_id'),
        ]);
    }
}

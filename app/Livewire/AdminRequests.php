<?php

namespace App\Livewire;

use App\Models\SensorRequest;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;

/** Sensors that students asked for. */
#[Layout('layouts.teacher')]
#[Title('Sensor requests')]
class AdminRequests extends Component
{
    public function boot(): void
    {
        abort_unless(auth()->user()?->isAdmin(), 404);
    }

    public function toggle(int $id): void
    {
        $request = SensorRequest::findOrFail($id);
        $request->update(['done_at' => $request->done_at ? null : now()]);
    }

    public function delete(int $id): void
    {
        SensorRequest::whereKey($id)->delete();
    }

    public function render(): View
    {
        return view('livewire.admin-requests', [
            'requests' => SensorRequest::with('workshop')->orderByRaw('done_at is not null')->latest('id')->limit(200)->get(),
        ]);
    }
}

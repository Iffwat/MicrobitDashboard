<?php

namespace App\Livewire;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Auth;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;

#[Layout('layouts.teacher')]
#[Title('Change password')]
class Account extends Component
{
    public string $current = '';

    public string $password = '';

    public bool $changed = false;

    public function save(): void
    {
        $this->changed = false;
        $this->validate([
            'current' => ['required', 'current_password'],
            'password' => ['required', 'string', 'min:10', 'max:72'],
        ], [
            'current.*' => 'That is not your current password.',
            'password.*' => 'Use 10 letters, numbers or signs, or more.',
        ]);
        auth()->user()->update(['password' => $this->password]);
        // Other browsers with the old password are logged out. This one stays.
        session()->forget('password_hash_'.Auth::getDefaultDriver());
        $this->reset('current', 'password');
        $this->changed = true;
    }

    public function render(): View
    {
        return view('livewire.account');
    }
}

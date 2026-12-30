<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LoginController extends Controller
{
    private const TRIES_A_MINUTE = 5;

    public function show(): View
    {
        return view('teacher.login');
    }

    public function login(Request $request): RedirectResponse
    {
        $given = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.*' => 'Enter your full email address.',
            'password.*' => 'Enter your password.',
        ]);

        $tries = 'login:'.Str::lower($given['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($tries, self::TRIES_A_MINUTE)) {
            $this->fail('Too many tries. Wait one minute, then try again.');
        }
        if (! Auth::attempt($given)) {
            RateLimiter::hit($tries);
            $this->fail('That email and password do not match.');
        }

        // Only someone with the right password learns that the account is disabled.
        if ($request->user()->isDisabled()) {
            Auth::logout();
            $this->fail('This account is disabled. Ask the admin.');
        }

        RateLimiter::clear($tries);
        $request->session()->regenerate();

        return redirect()->intended(route('teacher'));
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['email' => $message]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Workshop;
use App\Support\Code;
use App\Support\CurrentStudent;
use Illuminate\Contracts\View\View;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class JoinController extends Controller
{
    private const WRONG_CODES_A_MINUTE = 60;

    public function show(Request $request): View
    {
        return view('join', ['student' => CurrentStudent::find($request)]);
    }

    public function join(Request $request): RedirectResponse
    {
        $request->merge(['nickname' => Str::squish((string) $request->input('nickname'))]);
        $request->validateWithBag('join', [
            'class_code' => ['required', 'string'],
            'nickname' => ['required', 'string', 'max:20', 'regex:/^[\pL\pN][\pL\pM\pN \'._-]*$/u'],
        ], [
            'class_code.required' => 'Enter the class code your teacher shows.',
            'nickname.required' => 'Enter a nickname.',
            'nickname.max' => 'Use a nickname of 20 letters or fewer.',
            'nickname.regex' => 'Use letters and numbers in your nickname.',
        ]);

        $workshop = $this->workshop($request, 'join');
        if (! $workshop->isOpen()) {
            $this->fail('join', 'class_code', 'This workshop has ended. To see your chart, use your return code.');
        }

        try {
            $student = $workshop->students()->create([
                'nickname' => $request->input('nickname'),
                'return_code' => Student::newReturnCode($workshop),
            ]);
        } catch (UniqueConstraintViolationException) {
            $this->fail('join', 'nickname', 'Someone in this workshop already uses that nickname. Choose another one.');
        }

        return redirect()->route('student')->withCookie(CurrentStudent::cookie($student));
    }

    public function return(Request $request): RedirectResponse
    {
        $request->validateWithBag('return', [
            'class_code' => ['required', 'string'],
            'return_code' => ['required', 'string'],
        ], [
            'class_code.required' => 'Enter the class code.',
            'return_code.required' => 'Enter your return code. If you forgot it, ask your teacher.',
        ]);

        $workshop = $this->workshop($request, 'return');
        $student = $workshop->students()->where('return_code', Code::clean($request->input('return_code')))->first();
        if (! $student) {
            RateLimiter::hit("wrong-code:workshop:{$workshop->id}");
            $this->fail('return', 'return_code', 'That return code is not in this workshop. Check it, or ask your teacher.');
        }

        return redirect()->route('student')->withCookie(CurrentStudent::cookie($student));
    }

    /**
     * Wrong codes are counted for each workshop, because a whole class usually shares one
     * internet address. Only codes that match no workshop are counted by address.
     */
    private function workshop(Request $request, string $form): Workshop
    {
        $workshop = Workshop::where('class_code', Code::clean($request->input('class_code')))->first();
        $counter = $workshop ? "wrong-code:workshop:{$workshop->id}" : "wrong-code:address:{$request->ip()}";

        if ($form === 'return' || ! $workshop) {
            if (RateLimiter::tooManyAttempts($counter, self::WRONG_CODES_A_MINUTE)) {
                $this->fail($form, 'class_code', 'Too many wrong codes. Wait one minute, then try again.');
            }
        }
        if (! $workshop?->isKept()) {
            RateLimiter::hit($counter);
            $this->fail($form, 'class_code', 'No workshop has that class code. Check it with your teacher.');
        }

        return $workshop;
    }

    private function fail(string $form, string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message])->errorBag($form);
    }
}

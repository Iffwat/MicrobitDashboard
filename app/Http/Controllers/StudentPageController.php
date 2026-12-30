<?php

namespace App\Http\Controllers;

use App\Support\CurrentStudent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StudentPageController extends Controller
{
    /** Compiled from class-test/microbit-program.ts in MakeCode, then saved in public/starter. */
    private const STARTER_FILE = 'microbit-starter.hex';

    public function __invoke(Request $request): Response|RedirectResponse
    {
        $student = CurrentStudent::find($request);
        if (! $student) {
            return redirect()->route('join');
        }

        // Never cached: the page carries the server's clock and this student's return code.
        return response()->view('student', [
            'student' => $student,
            'workshop' => $student->workshop,
            'lastDay' => $student->workshop->deletedAt()->setTimezone(config('app.local_timezone'))->subSecond(),
            'savedCount' => $student->readings()->count(),
            'serverNow' => now()->getTimestampMs(),
            'starterFile' => self::STARTER_FILE,
            'starterReady' => is_file(public_path('starter/'.self::STARTER_FILE)),
        ])->header('Cache-Control', 'no-store, private');
    }
}

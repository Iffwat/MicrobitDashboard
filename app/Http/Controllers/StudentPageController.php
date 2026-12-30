<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class StudentPageController extends Controller
{
    /** Compiled from class-test/microbit-program.ts in MakeCode, then saved in public/starter. */
    private const STARTER_FILE = 'microbit-starter.hex';

    public function __invoke(): View
    {
        return view('student', [
            'starterFile' => self::STARTER_FILE,
            'starterReady' => is_file(public_path('starter/'.self::STARTER_FILE)),
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\SensorRequest;
use App\Support\CurrentStudent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/** Saves a student's request for a new sensor. The request does not say who sent it. */
class SensorRequestController extends Controller
{
    private const STUDENT_AN_HOUR = 5;

    /** Joining again makes a new student, so the workshop has a limit too. */
    private const WORKSHOP_AN_HOUR = 60;

    public function __invoke(Request $request): JsonResponse
    {
        $student = CurrentStudent::find($request);
        if (! $student || $request->input('student') !== $student->id) {
            return response()->json(['message' => 'Join the workshop again.'], 401);
        }
        $given = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'measures' => ['required', 'string', 'max:120'],
            'idea' => ['nullable', 'string', 'max:200'],
        ]);
        if (! RateLimiter::attempt("sensor-request:student:{$student->id}", self::STUDENT_AN_HOUR, fn () => true, 3600)
            || ! RateLimiter::attempt("sensor-request:workshop:{$student->workshop_id}", self::WORKSHOP_AN_HOUR, fn () => true, 3600)) {
            return response()->json(['message' => 'Too many requests.'], 429);
        }
        SensorRequest::create([...$given, 'workshop_id' => $student->workshop_id]);

        return response()->json(['message' => 'Sent.'], 201);
    }
}

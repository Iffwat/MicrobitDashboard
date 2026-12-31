<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Support\CurrentStudent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Remembers how a student wants to see one of their own values. */
class OwnLookController extends Controller
{
    public function __invoke(Request $request): JsonResponse|Response
    {
        $student = CurrentStudent::find($request);
        if (! $student || $request->input('student') !== $student->id) {
            return response()->json(['message' => 'Join the workshop again.'], 401);
        }

        $given = $request->validate([
            'letter' => ['required', Rule::in(str_split(Student::OWN_LETTERS))],
            'label' => ['required', 'string', 'max:16'],
            'look' => ['nullable', Rule::in(Student::LOOKS)],
            'low' => ['nullable', 'numeric', 'between:-100000,100000'],
            'high' => ['nullable', 'numeric', 'between:-100000,100000'],
            'unit' => ['nullable', 'string', 'max:8', 'regex:/^[\pL\pM\pN %°\/·^.-]+$/u'],
        ]);
        $letter = $given['letter'];

        // Two tabs can save at the same time, so the row is locked while it is read and changed.
        $saved = DB::transaction(function () use ($student, $letter, $given) {
            $student = Student::lockForUpdate()->findOrFail($student->id);
            $student->learnOwnSensors([$letter => $given['label']]);
            // The look belongs to a name. If the letter has another name, it is not this sensor.
            if (($student->own_sensors[$letter] ?? null) !== $given['label']) {
                return false;
            }

            return $student->update(['own_looks' => [
                ...$student->own_looks ?? [],
                $letter => ['look' => $given['look'] ?? null, 'low' => $given['low'] ?? null, 'high' => $given['high'] ?? null, 'unit' => $given['unit'] ?? null],
            ]]);
        });
        if (! $saved) {
            return response()->json(['message' => 'That letter belongs to another sensor.'], 409);
        }

        return response()->noContent();
    }
}

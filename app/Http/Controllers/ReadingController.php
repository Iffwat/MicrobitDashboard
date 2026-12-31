<?php

namespace App\Http\Controllers;

use App\Models\Reading;
use App\Models\Student;
use App\Support\CurrentStudent;
use App\Support\History;
use App\Support\ReadingsCsv;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReadingController extends Controller
{
    private const MOST_AT_ONCE = 100;

    private const MOST_SENSORS = 12;

    /** Readings for the chart: the last part of the recording, or all of it. */
    public function index(Request $request): JsonResponse
    {
        $student = CurrentStudent::find($request);
        if (! $student) {
            return response()->json(['message' => 'Join the workshop again.'], 401);
        }

        return History::json($student, $request);
    }

    public function csv(Request $request): StreamedResponse|RedirectResponse
    {
        $student = CurrentStudent::find($request);
        if (! $student) {
            return redirect()->route('join');
        }

        return ReadingsCsv::student($student);
    }

    /**
     * Saves the page's waiting readings. A reading with an impossible time or value is skipped,
     * not refused, so one bad reading cannot hold back the good ones behind it.
     */
    public function store(Request $request): JsonResponse
    {
        $student = CurrentStudent::find($request);
        // The page says whose it is. If another student joined in this browser since, their
        // cookie replaced this one, and the readings must not be saved under the wrong name.
        if (! $student || $request->input('student') !== $student->id) {
            return response()->json(['message' => 'Join the workshop again.'], 401);
        }
        if (! $student->workshop->isOpen()) {
            return response()->json(['message' => 'This workshop has ended.'], 410);
        }

        $request->validate([
            'microbit' => ['nullable', 'string', 'max:20'],
            'readings' => ['required', 'array', 'list', 'max:'.self::MOST_AT_ONCE],
            'readings.*' => ['array'],
        ]);

        $earliest = $student->workshop->created_at->getTimestampMs();
        $latest = now()->addMinute()->getTimestampMs();
        $rows = [];
        foreach ($request->input('readings') as $reading) {
            $takenAt = $reading['taken_at'] ?? null;
            $data = $this->clean($reading['data'] ?? null);
            if (! is_int($takenAt) || $takenAt < $earliest || $takenAt > $latest || ! $data) {
                continue;
            }
            $rows[] = [
                'student_id' => $student->id,
                'slot' => intdiv($takenAt, Reading::SLOT_SECONDS * 1000),
                'taken_at' => Carbon::createFromTimestampMsUTC($takenAt)->format('Y-m-d H:i:s'),
                'data' => json_encode($data),
            ];
        }

        // The row is locked, so a recording that is deleted at this moment does not get old readings back.
        $saved = DB::transaction(function () use ($student, $rows) {
            $from = Student::sharedLock()->find($student->id)?->recording_from?->format('Y-m-d H:i:s');
            $rows = array_filter($rows, fn (array $row) => $from === null || $row['taken_at'] >= $from);

            // Slots that are already saved are left as they are.
            return $rows ? Reading::query()->insertOrIgnore(array_values($rows)) : 0;
        });

        if ($request->filled('microbit') && $student->microbit_name !== $request->input('microbit')) {
            $student->update(['microbit_name' => $request->input('microbit')]);
        }

        $student->learnOwnSensors($request->input('names'));

        return response()->json(['saved' => $saved, 'total' => $student->readings()->count()]);
    }

    /** Deletes the student's own recording, for example after a test. */
    public function destroy(Request $request): JsonResponse|Response
    {
        $student = CurrentStudent::find($request);
        if (! $student || $request->input('student') !== $student->id) {
            return response()->json(['message' => 'Join the workshop again.'], 401);
        }
        $student->deleteRecording();

        return response()->noContent();
    }

    /** @return array<string, int|float>|null */
    private function clean(mixed $data): ?array
    {
        if (! is_array($data) || ! $data || count($data) > self::MOST_SENSORS) {
            return null;
        }
        foreach ($data as $letter => $value) {
            if (! preg_match('/^[A-Z]$/', (string) $letter) || (! is_int($value) && ! is_float($value)) || abs($value) > 100000) {
                return null;
            }
            $data[$letter] = is_float($value) ? round($value, 2) : $value;
        }

        return $data;
    }
}

<?php

namespace App\Support;

use App\Models\Reading;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** One student's readings for the history chart, for the student and for their teacher. */
class History
{
    private const MOST_ON_CHART = 1500;

    /** The last part of the recording, or all of it. */
    public static function json(Student $student, Request $request): JsonResponse
    {
        $minutes = $request->validate(['minutes' => ['nullable', 'integer', 'between:1,1440']])['minutes'] ?? null;

        $query = $student->readings();
        if ($minutes) {
            $query->where('slot', '>', (int) $student->readings()->max('slot') - $minutes * 60 / Reading::SLOT_SECONDS);
        }

        // A long recording has more points than the screen can show, so take the first
        // reading of every few slots.
        $every = max(1, (int) ceil($query->count() / self::MOST_ON_CHART));
        if ($every > 1) {
            $ids = $query->clone()->selectRaw('min(id)')->groupByRaw('slot - (slot % ?)', [$every]);
            $query->whereIn('id', $ids);
        }

        return response()->json([
            'step' => $every * Reading::SLOT_SECONDS,
            'names' => (object) ($student->own_sensors ?? []),
            'looks' => (object) ($student->own_looks ?? []),
            'readings' => $query->orderBy('slot')->get()->map(fn (Reading $reading) => [
                't' => $reading->taken_at->getTimestampMs(),
                'data' => $reading->data,
            ]),
        ])->header('Cache-Control', 'no-store, private');
    }
}

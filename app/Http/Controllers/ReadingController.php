<?php

namespace App\Http\Controllers;

use App\Models\Reading;
use App\Models\Student;
use App\Support\CurrentStudent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReadingController extends Controller
{
    private const MOST_AT_ONCE = 100;

    private const MOST_SENSORS = 12;

    private const MOST_ON_CHART = 1500;

    private const CSV_COLUMNS = [
        'T' => 'Temperature (°C)',
        'L' => 'Light (0-255)',
        'S' => 'Sound (0-255)',
        'P' => 'Tilt forward/back (degrees)',
        'R' => 'Tilt left/right (degrees)',
        'B' => 'Buttons pressed',
    ];

    private const BUTTONS = ['None', 'A', 'B', 'A and B'];

    /** Readings for the chart: the last part of the recording, or all of it. */
    public function index(Request $request): JsonResponse
    {
        $student = CurrentStudent::find($request);
        if (! $student) {
            return response()->json(['message' => 'Join the workshop again.'], 401);
        }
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
            'readings' => $query->orderBy('slot')->get()->map(fn (Reading $reading) => [
                't' => $reading->taken_at->getTimestampMs(),
                'data' => $reading->data,
            ]),
        ])->header('Cache-Control', 'no-store, private');
    }

    public function csv(Request $request): StreamedResponse|RedirectResponse
    {
        $student = CurrentStudent::find($request);
        if (! $student) {
            return redirect()->route('join');
        }

        $name = 'microbit-readings-'.(Str::slug($student->nickname) ?: 'student').'.csv';

        return response()->streamDownload(function () use ($student) {
            $extra = $this->extraLetters($student);
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");       // so that Excel reads °C correctly
            fputcsv($out, ['Time', ...array_values(self::CSV_COLUMNS), ...$extra], escape: '');

            foreach ($student->readings()->orderBy('slot')->lazy() as $reading) {
                $row = [$reading->taken_at->setTimezone(config('app.local_timezone'))->format('Y-m-d H:i:s')];
                foreach ([...array_keys(self::CSV_COLUMNS), ...$extra] as $letter) {
                    $value = $reading->data[$letter] ?? '';
                    $row[] = $letter === 'B' ? (self::BUTTONS[$value] ?? '') : $value;
                }
                fputcsv($out, $row, escape: '');
            }
            fclose($out);
        }, $name, ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'no-store, private']);
    }

    /**
     * Sensors added in a later version of the micro:bit program still get a column.
     *
     * @return list<string>
     */
    private function extraLetters(Student $student): array
    {
        $letters = [];
        foreach ($student->readings()->orderBy('slot')->lazy() as $reading) {
            $letters += array_diff_key($reading->data, self::CSV_COLUMNS);
        }
        ksort($letters);

        return array_keys($letters);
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

        // Slots that are already saved are left as they are.
        $saved = $rows ? Reading::query()->insertOrIgnore($rows) : 0;

        if ($request->filled('microbit') && $student->microbit_name !== $request->input('microbit')) {
            $student->update(['microbit_name' => $request->input('microbit')]);
        }

        return response()->json(['saved' => $saved]);
    }

    /** @return array<string, int>|null */
    private function clean(mixed $data): ?array
    {
        if (! is_array($data) || ! $data || count($data) > self::MOST_SENSORS) {
            return null;
        }
        foreach ($data as $letter => $value) {
            if (! preg_match('/^[A-Z]$/', (string) $letter) || ! is_int($value) || abs($value) > 100000) {
                return null;
            }
        }

        return $data;
    }
}

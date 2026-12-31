<?php

namespace App\Support;

use App\Models\Reading;
use App\Models\Student;
use App\Models\Workshop;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Every saved reading of one student, or of a whole workshop, as a file for Excel. */
class ReadingsCsv
{
    private const COLUMNS = [
        'T' => 'Temperature (°C)',
        'L' => 'Light (0-255)',
        'S' => 'Sound (0-255)',
        'P' => 'Tilt forward/back (degrees)',
        'R' => 'Tilt left/right (degrees)',
        'B' => 'Buttons pressed',
    ];

    private const BUTTONS = ['None', 'A', 'B', 'A and B'];

    public static function student(Student $student): StreamedResponse
    {
        return self::download($student->nickname, collect([$student]), false);
    }

    public static function workshop(Workshop $workshop): StreamedResponse
    {
        return self::download($workshop->name, $workshop->students()->orderBy('nickname')->get(), true);
    }

    /** @param Collection<int, Student> $students */
    private static function download(string $title, Collection $students, bool $names): StreamedResponse
    {
        $file = 'microbit-readings-'.(Str::slug($title) ?: 'data').'.csv';

        return response()->streamDownload(function () use ($students, $names) {
            $used = self::usedLetters($students);
            $own = self::ownNames($students, $used);
            $extra = self::extraLetters($students, $used);
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");       // so that Excel reads °C correctly
            fputcsv($out, [...($names ? ['Nickname'] : []), 'Time', ...array_values(self::COLUMNS), ...$own, ...$extra], escape: '');

            foreach ($students as $student) {
                $letters = [...array_keys(self::COLUMNS), ...array_map(fn ($name) => self::letterOf($student, $name), $own), ...$extra];
                foreach ($student->readings()->orderBy('slot')->lazy() as $reading) {
                    fputcsv($out, [...($names ? [$student->nickname] : []), ...self::row($reading, $letters, $student)], escape: '');
                }
            }
            fclose($out);
        }, $file, ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'no-store, private']);
    }

    /**
     * @param  list<string|null>  $letters
     * @return list<int|string>
     */
    private static function row(Reading $reading, array $letters, Student $student): array
    {
        $row = [$reading->taken_at->setTimezone(config('app.local_timezone'))->format('Y-m-d H:i:s')];
        foreach ($letters as $letter) {
            $value = $letter === null ? '' : ($reading->data[$letter] ?? '');
            $row[] = match (true) {
                $letter === 'B' => self::BUTTONS[$value] ?? '',
                // With spaces, or Excel would turn 00100 into 100.
                $letter !== null && $value !== '' && $student->hasFiveOutputs($letter) => implode(' ', str_split(sprintf('%05b', $value & 31))),
                default => $value,
            };
        }

        return $row;
    }

    /**
     * The students' own values, one column for each name and unit. Two students who both send "Soil"
     * share a column, whichever letter each of them uses. A name without readings has no column.
     *
     * @param  Collection<int, Student>  $students
     * @param  array<int, array<string, mixed>>  $used
     * @return list<string>
     */
    private static function ownNames(Collection $students, array $used): array
    {
        return $students->flatMap(fn (Student $student) => array_values(array_intersect_key($student->ownTitles(), $used[$student->id] ?? [])))
            ->unique(fn (string $name) => Str::lower($name))->values()->all();
    }

    private static function letterOf(Student $student, string $name): ?string
    {
        foreach ($student->ownTitles() as $letter => $label) {
            if (Str::lower($label) === Str::lower($name)) {
                return $letter;
            }
        }

        return null;
    }

    /**
     * Sensors added in a later version of the micro:bit program still get a column.
     *
     * @param  Collection<int, Student>  $students
     * @param  array<int, array<string, mixed>>  $used
     * @return list<string>
     */
    private static function extraLetters(Collection $students, array $used): array
    {
        $letters = [];
        foreach ($students as $student) {
            $letters += array_diff_key($used[$student->id] ?? [], self::COLUMNS, $student->own_sensors ?? []);
        }
        ksort($letters);

        return array_keys($letters);
    }

    /**
     * The letters each student has readings of, by the student's id.
     *
     * @param  Collection<int, Student>  $students
     * @return array<int, array<string, mixed>>
     */
    private static function usedLetters(Collection $students): array
    {
        $used = [];
        foreach (Reading::whereIn('student_id', $students->pluck('id'))->lazyById() as $reading) {
            $used[$reading->student_id] = ($used[$reading->student_id] ?? []) + $reading->data;
        }

        return $used;
    }
}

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
            $extra = self::extraLetters($students);
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");       // so that Excel reads °C correctly
            fputcsv($out, [...($names ? ['Nickname'] : []), 'Time', ...array_values(self::COLUMNS), ...$extra], escape: '');

            foreach ($students as $student) {
                foreach ($student->readings()->orderBy('slot')->lazy() as $reading) {
                    fputcsv($out, [...($names ? [$student->nickname] : []), ...self::row($reading, $extra)], escape: '');
                }
            }
            fclose($out);
        }, $file, ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'no-store, private']);
    }

    /**
     * @param  list<string>  $extra
     * @return list<int|string>
     */
    private static function row(Reading $reading, array $extra): array
    {
        $row = [$reading->taken_at->setTimezone(config('app.local_timezone'))->format('Y-m-d H:i:s')];
        foreach ([...array_keys(self::COLUMNS), ...$extra] as $letter) {
            $value = $reading->data[$letter] ?? '';
            $row[] = $letter === 'B' ? (self::BUTTONS[$value] ?? '') : $value;
        }

        return $row;
    }

    /**
     * Sensors added in a later version of the micro:bit program still get a column.
     *
     * @param  Collection<int, Student>  $students
     * @return list<string>
     */
    private static function extraLetters(Collection $students): array
    {
        $letters = [];
        foreach (Reading::whereIn('student_id', $students->pluck('id'))->lazyById() as $reading) {
            $letters += array_diff_key($reading->data, self::COLUMNS);
        }
        ksort($letters);

        return array_keys($letters);
    }
}

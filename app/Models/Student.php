<?php

namespace App\Models;

use App\Support\Code;
use Database\Factories\StudentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

#[Fillable(['nickname', 'return_code', 'microbit_name', 'own_sensors', 'own_looks', 'recording_from'])]
class Student extends Model
{
    /** @use HasFactory<StudentFactory> */
    use HasFactory;

    /** @return BelongsTo<Workshop, $this> */
    public function workshop(): BelongsTo
    {
        return $this->belongsTo(Workshop::class);
    }

    /** @return HasMany<Reading, $this> */
    public function readings(): HasMany
    {
        return $this->hasMany(Reading::class);
    }

    /** Deletes the readings. The student keeps their codes, names, pictures and units, and can record again. */
    public function deleteRecording(): void
    {
        DB::transaction(function () {
            $this->update(['recording_from' => self::nextSecond()]);
            $this->readings()->delete();
        });
    }

    /** The database keeps whole seconds, so round up: a reading taken just before must not come back. */
    public static function nextSecond(): Carbon
    {
        return now()->addSecond()->startOfSecond();
    }

    /** Letters and numbers from any language, starting with one of them. */
    public const NICKNAME_RULES = ['required', 'string', 'max:20', 'regex:/^[\pL\pN][\pL\pM\pN \'._-]*$/u'];

    /** Letters for the student's own values. T, L, S, P, R and B belong to the built-in sensors. */
    public const OWN_LETTERS = 'ACDEFGHIJKMNOQUVWXYZ';

    /** The pictures a card of an own value can have. The same list is in public/js/looks.js. */
    public const LOOKS = ['soil', 'water', 'temperature', 'humidity', 'distance', 'infrared', 'lines', 'road', 'motion', 'smoke', 'rain', 'light', 'heart', 'compass', 'servo', 'spin', 'counter', 'plain'];

    /** The unit of a look, as in public/js/looks.js. */
    private const LOOK_UNITS = ['temperature' => '°C', 'humidity' => '%', 'distance' => 'cm', 'heart' => 'bpm', 'compass' => '°', 'servo' => '°', 'spin' => '%'];

    /** The unit of the names that the MakeCode extension gives to the sensors in its list. */
    private const NAME_UNITS = ['Air temperature' => '°C', 'Air humidity' => '%', 'Distance' => 'cm', 'Heart rate' => 'bpm', 'Compass' => '°'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['own_sensors' => 'array', 'own_looks' => 'array', 'recording_from' => 'datetime'];
    }

    /**
     * Remembers new names. A letter that has a name keeps it, because older readings use it.
     */
    public function learnOwnSensors(mixed $names): void
    {
        $known = $this->own_sensors ?? [];
        foreach (is_array($names) ? $names : [] as $letter => $label) {
            $fits = is_string($letter) && strlen($letter) === 1 && str_contains(self::OWN_LETTERS, $letter)
                && is_string($label) && preg_match('/^[\pL\pN][\pL\pM\pN \'._%°\/()-]{0,15}$/u', $label);
            if ($fits && ! isset($known[$letter])) {
                $known[$letter] = $label;
            }
        }
        if ($known !== ($this->own_sensors ?? [])) {
            $this->update(['own_sensors' => $known]);
        }
    }

    /**
     * The student's own values with their units, for the CSV file: ['A' => 'Distance (cm)'].
     * The file has the numbers as the sensor gave them, so a percentage the page worked out is not named.
     *
     * @return array<string, string>
     */
    public function ownTitles(): array
    {
        $titles = [];
        foreach ($this->own_sensors ?? [] as $letter => $label) {
            $chosen = $this->own_looks[$letter] ?? [];
            $unit = $chosen['unit'] ?? (isset($chosen['look']) ? self::LOOK_UNITS[$chosen['look']] ?? null : self::NAME_UNITS[$label] ?? $this->servoUnit($label));
            $unit = $this->hasFiveOutputs($letter) ? 'OUT1 to OUT5' : $unit;
            $titles[$letter] = $unit ? "{$label} ({$unit})" : $label;
        }

        return $titles;
    }

    /** The extension names a servo after its pin: "Servo P1" has an angle and "Spin servo P2" a speed. */
    private function servoUnit(string $label): ?string
    {
        return match (preg_match('/^(Spin s|S)ervo P\d{1,2}$/', $label, $found) ? $found[1] : null) {
            'S' => '°',
            'Spin s' => '%',
            default => null,
        };
    }

    /** Five line sensors arrive in one number: OUT1 is worth 16 and OUT5 is worth 1. */
    public function hasFiveOutputs(string $letter): bool
    {
        $look = $this->own_looks[$letter]['look'] ?? null;

        return $look ? in_array($look, ['lines', 'road'], true) : ($this->own_sensors[$letter] ?? null) === 'Line sensors';
    }

    public static function newReturnCode(Workshop $workshop): string
    {
        do {
            $code = Code::make();
        } while ($workshop->students()->where('return_code', $code)->exists());

        return $code;
    }
}

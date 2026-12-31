<?php

namespace App\Models;

use App\Support\Code;
use Database\Factories\StudentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['nickname', 'return_code', 'microbit_name', 'own_sensors', 'own_looks'])]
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

    /** Letters and numbers from any language, starting with one of them. */
    public const NICKNAME_RULES = ['required', 'string', 'max:20', 'regex:/^[\pL\pN][\pL\pM\pN \'._-]*$/u'];

    /** Letters for the student's own values. T, L, S, P, R and B belong to the built-in sensors. */
    public const OWN_LETTERS = 'ACDEFGHIJKMNOQUVWXYZ';

    /** The pictures a card of an own value can have. The same list is in public/js/looks.js. */
    public const LOOKS = ['soil', 'water', 'temperature', 'humidity', 'distance', 'infrared', 'motion', 'smoke', 'rain', 'light', 'heart', 'counter', 'plain'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['own_sensors' => 'array', 'own_looks' => 'array'];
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

    public static function newReturnCode(Workshop $workshop): string
    {
        do {
            $code = Code::make();
        } while ($workshop->students()->where('return_code', $code)->exists());

        return $code;
    }
}

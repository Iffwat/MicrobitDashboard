<?php

namespace App\Models;

use App\Support\Code;
use Database\Factories\StudentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['nickname', 'return_code', 'microbit_name'])]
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

    public static function newReturnCode(Workshop $workshop): string
    {
        do {
            $code = Code::make();
        } while ($workshop->students()->where('return_code', $code)->exists());

        return $code;
    }
}

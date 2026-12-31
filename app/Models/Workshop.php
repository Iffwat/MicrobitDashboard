<?php

namespace App\Models;

use App\Support\Code;
use Database\Factories\WorkshopFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

#[Fillable(['name', 'class_code', 'ends_on', 'ended_at'])]
class Workshop extends Model
{
    /** @use HasFactory<WorkshopFactory> */
    use HasFactory;

    public const KEEP_DAYS = 7;

    protected function casts(): array
    {
        return ['ends_on' => 'date:Y-m-d', 'ended_at' => 'datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<Student, $this> */
    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    /** Deletes every student's readings. The students stay in the workshop. */
    public function deleteRecordings(): void
    {
        DB::transaction(function () {
            $this->students()->update(['recording_from' => Student::nextSecond()]);
            Reading::whereIn('student_id', $this->students()->select('id'))->delete();
        });
    }

    public static function newClassCode(): string
    {
        do {
            $code = Code::make();
        } while (self::where('class_code', $code)->exists());

        return $code;
    }

    /** When recording stops: the teacher's button, or midnight after the end date in Malaysia. */
    public function endsAt(): Carbon
    {
        $lastMoment = Carbon::parse($this->ends_on->format('Y-m-d'), config('app.local_timezone'))->addDay()->utc();

        return $this->ended_at?->lt($lastMoment) ? $this->ended_at : $lastMoment;
    }

    public function isOpen(): bool
    {
        return now()->lt($this->endsAt());
    }

    public function deletedAt(): Carbon
    {
        return $this->endsAt()->copy()->addDays(self::KEEP_DAYS);
    }

    public function isKept(): bool
    {
        return now()->lt($this->deletedAt());
    }
}

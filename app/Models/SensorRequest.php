<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student asks for a picture for a sensor that the page does not have. */
#[Fillable(['workshop_id', 'name', 'measures', 'idea', 'done_at'])]
class SensorRequest extends Model
{
    /** A student may write something personal, so a request is not kept for ever. */
    public const DAYS_KEPT = 30;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['done_at' => 'datetime'];
    }

    /** @return BelongsTo<Workshop, $this> */
    public function workshop(): BelongsTo
    {
        return $this->belongsTo(Workshop::class);
    }
}

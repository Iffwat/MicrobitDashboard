<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Reading extends Model
{
    public const SLOT_SECONDS = 5;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['taken_at' => 'datetime', 'data' => 'array'];
    }
}

<?php

namespace App\Console\Commands;

use App\Models\SensorRequest;
use App\Models\Workshop;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Runs every hour. A workshop needs no job to close it: recording stops at its end date
 * because every save checks the date.
 */
#[Signature('workshops:delete-old')]
#[Description('Delete workshops that ended more than 7 days ago, with their students and readings, and old sensor requests')]
class DeleteOldWorkshops extends Command
{
    public function handle(): int
    {
        $old = Workshop::all()->reject->isKept();
        $old->each->delete();
        SensorRequest::where('created_at', '<', now()->subDays(SensorRequest::DAYS_KEPT))->delete();
        $this->info("Deleted: {$old->count()}");

        return self::SUCCESS;
    }
}

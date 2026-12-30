<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Models\Workshop;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/** Stands in for the teacher's "new workshop" page until that page is built. */
#[Signature('workshop:demo {--days=7 : Days until the workshop ends}')]
#[Description('Create a demo workshop and show its class code')]
class DemoWorkshop extends Command
{
    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('Demo workshops are for testing only.');

            return self::FAILURE;
        }

        // The password is random, so this account cannot be used to log in.
        $teacher = User::firstOrCreate(
            ['email' => 'demo@example.test'],
            ['name' => 'Demo teacher', 'password' => Str::random(40)],
        );
        $workshop = $teacher->workshops()->create([
            'name' => 'Demo workshop',
            'class_code' => Workshop::newClassCode(),
            'ends_on' => now(config('app.local_timezone'))->addDays((int) $this->option('days'))->format('Y-m-d'),
        ]);

        $this->info("Class code: {$workshop->class_code}");
        $this->line('Join at '.url('/'));

        return self::SUCCESS;
    }
}

<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

#[Signature('admin:add')]
#[Description('Create the first admin, or give an existing admin a new password')]
class AddAdmin extends Command
{
    public function handle(): int
    {
        $email = Str::lower(trim((string) $this->ask('Email')));
        $user = User::where('email', $email)->first();
        $name = $user?->name ?? trim((string) $this->ask('Name'));
        $password = (string) $this->secret('Password (10 or more, nothing shows while you type)');

        $check = Validator::make(compact('email', 'name', 'password'), [
            'email' => ['required', 'email', 'max:255'],
            'name' => ['required', 'max:80'],
            'password' => ['required', 'min:10', 'max:72'],
        ]);
        if ($check->fails()) {
            collect($check->errors()->all())->each(fn ($message) => $this->error($message));

            return self::FAILURE;
        }

        User::updateOrCreate(['email' => $email], ['name' => $name, 'password' => $password, 'role' => 'admin', 'disabled_at' => null]);
        $this->info('Done. Log in at '.url('/login'));

        return self::SUCCESS;
    }
}

<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('workshops:delete-old')->hourly();

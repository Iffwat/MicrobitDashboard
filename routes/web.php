<?php

use App\Http\Controllers\StudentPageController;
use Illuminate\Support\Facades\Route;

// The join page takes over "/" when workshops are built (Development step 4).
Route::redirect('/', '/student');
Route::get('/student', StudentPageController::class)->name('student');

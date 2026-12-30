<?php

use App\Http\Controllers\JoinController;
use App\Http\Controllers\ReadingController;
use App\Http\Controllers\StudentPageController;
use Illuminate\Support\Facades\Route;

Route::get('/', [JoinController::class, 'show'])->name('join');
Route::post('/join', [JoinController::class, 'join'])->name('join.store');
Route::post('/return', [JoinController::class, 'return'])->name('return.store');

Route::get('/student', StudentPageController::class)->name('student');
Route::get('/readings', [ReadingController::class, 'index'])->name('readings.index');
Route::get('/readings.csv', [ReadingController::class, 'csv'])->name('readings.csv');
Route::post('/readings', [ReadingController::class, 'store'])->name('readings.store');

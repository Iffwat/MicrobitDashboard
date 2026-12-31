<?php

use App\Http\Controllers\JoinController;
use App\Http\Controllers\LoginController;
use App\Http\Controllers\OwnLookController;
use App\Http\Controllers\ReadingController;
use App\Http\Controllers\SensorRequestController;
use App\Http\Controllers\StudentPageController;
use App\Http\Controllers\TeacherDataController;
use App\Livewire\Account;
use App\Livewire\AdminRequests;
use App\Livewire\AdminTeachers;
use App\Livewire\AdminWorkshops;
use App\Livewire\ClassScreen;
use App\Livewire\StudentDetail;
use App\Livewire\Workshops;
use Illuminate\Support\Facades\Route;

// Students have no account. A cookie remembers who joined in this browser.
Route::get('/', [JoinController::class, 'show'])->name('join');
Route::post('/join', [JoinController::class, 'join'])->name('join.store');
Route::post('/return', [JoinController::class, 'return'])->name('return.store');
Route::get('/student', StudentPageController::class)->name('student');
Route::get('/readings', [ReadingController::class, 'index'])->name('readings.index');
Route::get('/readings.csv', [ReadingController::class, 'csv'])->name('readings.csv');
Route::post('/readings', [ReadingController::class, 'store'])->name('readings.store');
Route::delete('/readings', [ReadingController::class, 'destroy'])->name('readings.destroy');
Route::put('/own-looks', OwnLookController::class)->name('own-looks');
Route::post('/sensor-requests', SensorRequestController::class)->name('sensor-requests');

Route::middleware('guest')->group(function () {
    Route::get('/login', [LoginController::class, 'show'])->name('login');
    Route::post('/login', [LoginController::class, 'login'])->name('login.store');
});

Route::middleware(['auth', 'auth.session', 'active'])->group(function () {
    Route::post('/logout', [LoginController::class, 'logout'])->name('logout');
    Route::get('/teacher', Workshops::class)->name('teacher');
    Route::get('/teacher/account', Account::class)->name('account');

    Route::prefix('/teacher/workshops/{workshop}')->middleware('can:manage,workshop')->scopeBindings()->group(function () {
        Route::get('/', ClassScreen::class)->name('class');
        Route::get('/readings.csv', [TeacherDataController::class, 'workshopCsv'])->name('class.csv');
        Route::get('/students/{student}', StudentDetail::class)->name('class.student');
        Route::get('/students/{student}/readings', [TeacherDataController::class, 'history'])->name('class.student.readings');
        Route::get('/students/{student}/readings.csv', [TeacherDataController::class, 'studentCsv'])->name('class.student.csv');
    });

    Route::get('/admin/teachers', AdminTeachers::class)->name('admin.teachers');
    Route::get('/admin/workshops', AdminWorkshops::class)->name('admin.workshops');
    Route::get('/admin/requests', AdminRequests::class)->name('admin.requests');
});

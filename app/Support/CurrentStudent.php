<?php

namespace App\Support;

use App\Models\Student;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Remembers which student uses this browser. Laravel encrypts its cookies, so the number
 * inside cannot be read or changed to open a classmate's data.
 */
class CurrentStudent
{
    private const COOKIE = 'student';

    private const DAYS = 60;

    public static function find(Request $request): ?Student
    {
        $id = $request->cookie(self::COOKIE);
        $student = is_string($id) && ctype_digit($id) ? Student::with('workshop')->find((int) $id) : null;

        return $student?->workshop->isKept() ? $student : null;
    }

    public static function cookie(Student $student): Cookie
    {
        return cookie(self::COOKIE, (string) $student->id, self::DAYS * 24 * 60);
    }
}

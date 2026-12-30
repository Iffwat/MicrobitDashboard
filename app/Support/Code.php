<?php

namespace App\Support;

/** Class codes and return codes: six characters, without ones that look alike (0 O, 1 I L). */
class Code
{
    private const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    public static function make(): string
    {
        $code = '';
        for ($i = 0; $i < 6; $i++) {
            $code .= self::LETTERS[random_int(0, strlen(self::LETTERS) - 1)];
        }

        return $code;
    }

    /** Students may type small letters, spaces or dashes. */
    public static function clean(?string $typed): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $typed));
    }
}

<?php

namespace Tests\Feature;

use Tests\TestCase;

class StudentPageTest extends TestCase
{
    public function test_the_home_page_opens_the_student_page(): void
    {
        $this->get('/')->assertRedirect('/student');
    }

    public function test_the_student_page_has_the_connection_and_every_live_card(): void
    {
        $this->get('/student')
            ->assertOk()
            ->assertSee('Connect micro:bit')
            ->assertSeeInOrder(['Temperature', 'Light', 'Sound', 'Tilt', 'Buttons'])
            ->assertSee('js/student.js');
    }

    public function test_the_download_button_shows_only_when_the_program_exists(): void
    {
        $response = $this->get('/student')->assertOk();

        is_file(public_path('starter/microbit-starter.hex'))
            ? $response->assertSee('Download starter program')
            : $response->assertDontSee('Download starter program');
    }
}

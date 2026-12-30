<?php

namespace App\Http\Controllers;

use App\Models\Student;
use App\Models\Workshop;
use App\Support\History;
use App\Support\ReadingsCsv;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Data for the teacher's pages. The routes check that the workshop belongs to the teacher. */
class TeacherDataController extends Controller
{
    public function history(Request $request, Workshop $workshop, Student $student): JsonResponse
    {
        return History::json($student, $request);
    }

    public function studentCsv(Workshop $workshop, Student $student): StreamedResponse
    {
        return ReadingsCsv::student($student);
    }

    public function workshopCsv(Workshop $workshop): StreamedResponse
    {
        return ReadingsCsv::workshop($workshop);
    }
}

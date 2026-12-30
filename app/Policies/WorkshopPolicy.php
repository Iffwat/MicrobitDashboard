<?php

namespace App\Policies;

use App\Models\User;
use App\Models\Workshop;
use Illuminate\Auth\Access\Response;

class WorkshopPolicy
{
    /** Only its own teacher, and only until its data is due for deletion. Others see "not found". */
    public function manage(User $user, Workshop $workshop): Response
    {
        return $workshop->user_id === $user->id && $workshop->isKept()
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}

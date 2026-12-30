<main class="wrap teacher-page">
    <section>
        <h1>Workshops</h1>
        @if ($workshops->isEmpty())
            <p class="note">You have no workshops yet. Create one to get a class code for your students.</p>
        @else
            <div class="table-box">
                <table>
                    <thead><tr><th>Workshop</th><th>Class code</th><th>Students</th><th>Status</th><th>Data deleted</th></tr></thead>
                    <tbody>
                        @foreach ($workshops as $workshop)
                            <tr wire:key="{{ $workshop->id }}">
                                <td><a href="{{ route('class', $workshop) }}"><b>{{ $workshop->name }}</b></a></td>
                                <td>{{ $workshop->class_code }}</td>
                                <td>{{ $workshop->students_count }}</td>
                                <td>{{ $workshop->isOpen() ? 'Open until '.$workshop->ends_on->format('j F') : 'Ended' }}</td>
                                <td>{{ $workshop->deletedAt()->subSecond()->setTimezone(config('app.local_timezone'))->format('j F Y') }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        @endif
    </section>

    <section>
        <h2>New workshop</h2>
        <form class="inline-form" wire:submit="create" novalidate>
            <div class="field">
                <label for="name">Name</label>
                <input id="name" wire:model="name" maxlength="80" placeholder="Smart Weather" @error('name') aria-invalid="true" aria-describedby="name-error" @enderror>
                @error('name') <span class="error" id="name-error" role="alert">{{ $message }}</span> @enderror
            </div>
            <div class="field">
                <label for="ends-on">Last day</label>
                <input id="ends-on" type="date" wire:model="endsOn" aria-describedby="ends-on-note" @error('endsOn') aria-invalid="true" @enderror>
                @error('endsOn')
                    <span class="error" id="ends-on-note" role="alert">{{ $message }}</span>
                @else
                    <span class="hint" id="ends-on-note">Recording stops at midnight. Data is deleted 7 days later.</span>
                @enderror
            </div>
            <button class="button" type="submit">Create workshop</button>
        </form>
    </section>
</main>

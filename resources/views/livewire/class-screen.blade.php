@php($open = $workshop->isOpen())
@php($day = fn ($time) => $time->copy()->setTimezone(config('app.local_timezone'))->format('j F'))
<div @if ($open) wire:poll.3s @endif>
    <header class="class-header">
        <div class="class-name">
            <h1>{{ $workshop->name }}</h1>
            <p>{{ $open ? 'Ends '.$workshop->ends_on->format('j F').'.' : 'Ended. No new readings are saved.' }} Data is deleted after {{ $day($workshop->deletedAt()->subSecond()) }}.</p>
        </div>
        @if ($open)
            <button class="class-code" type="button" onclick="document.getElementById('big-code').showModal()" title="Show the code in large letters">
                <span>Class code</span> <strong>{{ $workshop->class_code }}</strong>
            </button>
        @endif
        <div class="class-actions">
            <a class="button plain" href="{{ route('class.csv', $workshop) }}" download>Download CSV</a>
            @if ($open)
                @if ($students->contains(fn ($student) => $student['last'] !== null))
                    <button class="button plain" type="button" onclick="document.getElementById('recordings-dialog').showModal()">Delete recordings</button>
                @endif
                <button class="button plain" type="button" onclick="document.getElementById('end-dialog').showModal()">End workshop</button>
            @else
                <button class="button plain" type="button" onclick="document.getElementById('delete-dialog').showModal()">Delete data now</button>
            @endif
        </div>
    </header>

    <main class="class-main">
        <p class="class-counts">
            <b>{{ $students->count() }} {{ Str::plural('student', $students->count()) }}</b>
            @if ($open && $students->isNotEmpty())
                <span>{{ $connected }} connected</span>
                @if ($connected < $students->count())
                    <span class="alert">{{ $students->count() - $connected }} not connected, shown first</span>
                @endif
            @endif
            <span class="hint">Choose a student to see their chart and return code.</span>
        </p>
        <p class="alert" wire:offline role="alert">This screen cannot reach the server, so it is not up to date.</p>

        @if ($students->isEmpty())
            <p class="note">{{ $open ? 'No one has joined yet. Show the class code, and students appear here as they join.' : 'No one joined this workshop.' }}</p>
        @endif

        <div class="tiles">
            @foreach ($students as $student)
                <a class="tile" wire:key="s{{ $student['id'] }}" href="{{ route('class.student', [$workshop, $student['id']]) }}" data-connected="{{ $student['connected'] || ! $open ? 'yes' : 'no' }}">
                    <b>{{ $student['nickname'] }}</b>
                    @if ($student['connected'])
                        <strong>{{ $student['data']['T'] ?? '--' }} °C</strong>
                        <span class="tile-pairs"><span>Light</span><span>{{ $student['data']['L'] ?? '--' }}</span><span>Sound</span><span>{{ $student['data']['S'] ?? '--' }}</span></span>
                    @else
                        @if ($open) <span class="alert">Not connected</span> @endif
                        <span class="tile-last">{{ $student['last'] ? 'Last: '.$student['last'] : 'No readings yet' }}</span>
                    @endif
                </a>
            @endforeach
        </div>
    </main>

    <dialog id="big-code" class="big-code" wire:ignore.self aria-label="Class code">
        <p>Open <b>{{ preg_replace('#^https?://#', '', url('/')) }}</b> and enter</p>
        <strong>{{ $workshop->class_code }}</strong>
        <form method="dialog"><button class="button">Close</button></form>
    </dialog>

    <dialog id="recordings-dialog" wire:ignore.self aria-labelledby="recordings-title">
        <h2 id="recordings-title">Delete all recordings?</h2>
        <p>The readings of every student in this workshop are deleted at once, and this cannot be undone. Use this after a test, before the real lesson. The students stay in the workshop with their nicknames and return codes, and every connected micro:bit starts a new recording.</p>
        <form method="dialog">
            <button class="button danger" wire:click="deleteRecordings">Delete recordings</button>
            <button class="button plain">Keep recordings</button>
        </form>
    </dialog>

    <dialog id="end-dialog" wire:ignore.self aria-labelledby="end-title">
        <h2 id="end-title">End this workshop now?</h2>
        <p>Recording stops for everyone, and you can't start it again. You and the students can still see charts and download data until {{ $day(now()->addDays(7)) }}. After that, readings and nicknames are deleted.</p>
        <form method="dialog">
            <button class="button danger" wire:click="end">End workshop</button>
            <button class="button plain">Keep recording</button>
        </form>
    </dialog>

    <dialog id="delete-dialog" wire:ignore.self aria-labelledby="delete-title">
        <h2 id="delete-title">Delete all data now?</h2>
        <p>Every reading, nickname and return code of this workshop is deleted at once. This cannot be undone. Download the CSV first if you need the data.</p>
        <form method="dialog">
            <button class="button danger" wire:click="deleteData">Delete everything</button>
            <button class="button plain">Keep the data</button>
        </form>
    </dialog>
</div>

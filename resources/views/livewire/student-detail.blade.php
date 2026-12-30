@push('head')
    <script src="{{ asset('vendor/chartjs/chart-4.6.4.min.js') }}" defer></script>
    <script type="module" src="{{ asset('js/teacher-chart.js') }}"></script>
@endpush
<main class="wrap teacher-page">
    <section>
        <p><a href="{{ route('class', $workshop) }}">Back to {{ $workshop->name }}</a></p>
        <div class="student-head">
            <h1>{{ $student->nickname }}</h1>
            <p>Return code <strong>{{ $student->return_code }}</strong></p>
            <p>micro:bit <strong>{{ $student->microbit_name ?? 'none yet' }}</strong></p>
        </div>
    </section>

    <section id="history" wire:ignore data-zone="{{ config('app.local_timezone') }}" data-url="{{ route('class.student.readings', [$workshop, $student], false) }}" data-open="{{ $workshop->isOpen() ? 'yes' : 'no' }}">
        <h2>History</h2>
        @include('partials.history')
        @if ($savedCount)
            <p><a class="button plain" href="{{ route('class.student.csv', [$workshop, $student]) }}" download>Download CSV</a></p>
        @endif
    </section>

    <section>
        <h2>Change</h2>
        <form class="inline-form" wire:submit="rename" novalidate>
            <div class="field">
                <label for="nickname">Nickname</label>
                <input id="nickname" wire:model="nickname" maxlength="20" autocomplete="off" @error('nickname') aria-invalid="true" aria-describedby="nickname-error" @enderror>
                @error('nickname') <span class="error" id="nickname-error" role="alert">{{ $message }}</span> @enderror
            </div>
            <button class="button" type="submit">Rename</button>
            <button class="button danger-plain" type="button" onclick="document.getElementById('remove-dialog').showModal()">Remove student</button>
        </form>
        <p role="status" x-data="{ shown: false }" x-on:renamed.window="shown = true; setTimeout(() => shown = false, 4000)"><span x-show="shown" x-cloak>Renamed.</span></p>
    </section>

    <dialog id="remove-dialog" wire:ignore.self aria-labelledby="remove-title">
        <h2 id="remove-title">Remove {{ $student->nickname }}?</h2>
        <p>Their readings are deleted at once, and this cannot be undone. They can join again with a new nickname.</p>
        <form method="dialog">
            <button class="button danger" wire:click="remove">Remove student</button>
            <button class="button plain">Keep student</button>
        </form>
    </dialog>
</main>

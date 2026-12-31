<main class="wrap teacher-page">
    <section>
        <h1>Sensor requests</h1>
        <p class="note">A request is deleted {{ \App\Models\SensorRequest::DAYS_KEPT }} days after it was sent.</p>
        @if ($requests->isEmpty())
            <p class="note">No student has asked for a sensor. Requests appear here when they do.</p>
        @else
            <div class="table-box">
                <table>
                    <thead><tr><th>Sensor</th><th>Measures</th><th>Idea for the card</th><th>Workshop</th><th>Sent</th><th></th></tr></thead>
                    <tbody>
                        @foreach ($requests as $request)
                            <tr wire:key="{{ $request->id }}" @class(['is-done' => $request->done_at])>
                                <td><b>{{ $request->name }}</b></td>
                                <td>{{ $request->measures }}</td>
                                <td>{{ $request->idea ?? '-' }}</td>
                                <td>{{ $request->workshop?->name ?? 'Deleted' }}</td>
                                <td>{{ $request->created_at->setTimezone(config('app.local_timezone'))->format('j M Y') }}</td>
                                <td class="actions">
                                    <button class="button plain" type="button" wire:click="toggle({{ $request->id }})">{{ $request->done_at ? 'Not done' : 'Done' }}</button>
                                    <button class="button danger-plain" type="button" wire:click="delete({{ $request->id }})">Delete</button>
                                </td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        @endif
    </section>
</main>

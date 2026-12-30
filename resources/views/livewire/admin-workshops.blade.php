<main class="wrap teacher-page">
    <section>
        <h1>All workshops</h1>
        @if ($workshops->isEmpty())
            <p class="note">There are no workshops.</p>
        @else
            <div class="table-box">
                <table>
                    <thead><tr><th>Workshop</th><th>Teacher</th><th>Last day</th><th>Students</th><th>Readings</th><th>Data deleted</th></tr></thead>
                    <tbody>
                        @foreach ($workshops as $workshop)
                            <tr wire:key="{{ $workshop->id }}">
                                <td><b>{{ $workshop->name }}</b></td>
                                <td>{{ $workshop->user->name }}</td>
                                <td>{{ $workshop->ends_on->format('j F Y') }}{{ $workshop->ended_at ? ', ended early' : '' }}</td>
                                <td>{{ $workshop->students_count }}</td>
                                <td>{{ number_format($readings[$workshop->id] ?? 0) }}</td>
                                <td>{{ $workshop->deletedAt()->subSecond()->setTimezone(config('app.local_timezone'))->format('j F Y') }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        @endif
    </section>
</main>

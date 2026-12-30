<main class="wrap teacher-page">
    <section>
        <h1>Teachers</h1>
        @if ($newPassword)
            <div class="new-password" role="status">
                <p>Password for <b>{{ $newPasswordFor }}</b>. Give it to them now, because it is not shown again.</p>
                <strong>{{ $newPassword }}</strong>
                <button class="button plain" type="button" wire:click="hidePassword">Done</button>
            </div>
        @endif
        <div class="table-box">
            <table>
                <thead><tr><th>Name</th><th>Email</th><th>Workshops</th><th>Status</th><th>Change</th></tr></thead>
                <tbody>
                    @foreach ($teachers as $teacher)
                        <tr wire:key="{{ $teacher->id }}">
                            <td><b>{{ $teacher->name }}</b>{{ $teacher->isAdmin() ? ' (admin)' : '' }}</td>
                            <td>{{ $teacher->email }}</td>
                            <td>{{ $teacher->workshops_count }}</td>
                            <td>{{ $teacher->isDisabled() ? 'Disabled' : 'Active' }}</td>
                            <td class="row-actions">
                                @unless ($teacher->is(auth()->user()))
                                    <button type="button" wire:click="resetPassword({{ $teacher->id }})" wire:confirm="Make a new password for {{ $teacher->name }}? The old one stops working.">New password</button>
                                    <button type="button" wire:click="toggle({{ $teacher->id }})">{{ $teacher->isDisabled() ? 'Enable' : 'Disable' }}</button>
                                @endunless
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    </section>

    <section>
        <h2>Add a teacher</h2>
        <form class="inline-form" wire:submit="add" novalidate>
            <div class="field">
                <label for="name">Name</label>
                <input id="name" wire:model="name" maxlength="80" autocomplete="off" @error('name') aria-invalid="true" @enderror>
                @error('name') <span class="error" role="alert">{{ $message }}</span> @enderror
            </div>
            <div class="field">
                <label for="email">Email</label>
                <input id="email" type="email" wire:model="email" autocomplete="off" @error('email') aria-invalid="true" @enderror>
                @error('email') <span class="error" role="alert">{{ $message }}</span> @enderror
            </div>
            <button class="button" type="submit">Add teacher</button>
        </form>
    </section>
</main>

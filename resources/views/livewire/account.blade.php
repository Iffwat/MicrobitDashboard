<main class="wrap teacher-page">
    <section>
        <h1>Change password</h1>
        <form class="stack-form" wire:submit="save" novalidate>
            <div class="field">
                <label for="current">Current password</label>
                <input id="current" type="password" wire:model="current" autocomplete="current-password" @error('current') aria-invalid="true" @enderror>
                @error('current') <span class="error" role="alert">{{ $message }}</span> @enderror
            </div>
            <div class="field">
                <label for="password">New password</label>
                <input id="password" type="password" wire:model="password" autocomplete="new-password" @error('password') aria-invalid="true" @enderror>
                @error('password') <span class="error" role="alert">{{ $message }}</span> @else <span class="hint">10 characters or more.</span> @enderror
            </div>
            <button class="button" type="submit">Change password</button>
            @if ($changed) <p role="status"><b>Password changed.</b> Other browsers are logged out.</p> @endif
        </form>
    </section>
</main>

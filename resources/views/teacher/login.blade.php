<!DOCTYPE html>
<html lang="en">
<head>
    @include('partials.head', ['title' => 'Teacher login'])
</head>
<body>
    <main class="join-forms login">
        <form method="post" action="{{ route('login.store') }}" novalidate>
            @csrf
            <h1>Teacher login</h1>
            <div class="field">
                <label for="email">Email</label>
                <input id="email" name="email" type="email" value="{{ old('email') }}" autocomplete="username" autofocus @error('email') aria-invalid="true" aria-describedby="login-error" @enderror>
            </div>
            <div class="field">
                <label for="password">Password</label>
                <input id="password" name="password" type="password" autocomplete="current-password">
                @if ($errors->any())
                    <span class="error" id="login-error" role="alert">{{ $errors->first() }}</span>
                @endif
            </div>
            <button class="button" type="submit">Log in</button>
        </form>
        <p class="hint-link">No account, or forgot your password? Ask the admin.<br>Are you a student? <a href="{{ route('join') }}">Join a workshop</a></p>
    </main>
</body>
</html>

<!DOCTYPE html>
<html lang="en">
<head>
    @include('partials.head', ['title' => 'Join a workshop'])
</head>
<body>
    <div class="join">
        <div class="join-side">
            <strong>{{ config('app.name') }}</strong>
            <div class="big-board" aria-hidden="true">
                <div class="leds">
                @foreach (str_split('0101011111111110111000100') as $led)
                    <i @class(['on' => $led === '1'])></i>
                @endforeach
                </div>
            </div>
            <h1>See what your micro:bit senses, live</h1>
        </div>

        <main class="join-forms">
            @if ($student)
                <p class="welcome-back">You joined as <b>{{ $student->nickname }}</b>. <a href="{{ route('student') }}"><b>Go to your page</b></a></p>
            @endif

            <form method="post" action="{{ route('join.store') }}" novalidate>
                @csrf
                <h2>Join your workshop</h2>
                <div class="field">
                    <label for="class-code">Class code</label>
                    <input class="code" id="class-code" name="class_code" value="{{ $errors->return->any() ? '' : old('class_code') }}" maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters" aria-describedby="class-code-note" @if ($errors->join->has('class_code')) aria-invalid="true" @endif>
                    @error('class_code', 'join')
                        <span class="error" id="class-code-note" role="alert">{{ $message }}</span>
                    @else
                        <span class="hint" id="class-code-note">Your teacher shows this on the screen.</span>
                    @enderror
                </div>
                <div class="field">
                    <label for="nickname">Nickname</label>
                    <input id="nickname" name="nickname" value="{{ old('nickname') }}" maxlength="20" autocomplete="off" spellcheck="false" aria-describedby="nickname-note" @if ($errors->join->has('nickname')) aria-invalid="true" @endif>
                    @error('nickname', 'join')
                        <span class="error" id="nickname-note" role="alert">{{ $message }}</span>
                    @else
                        <span class="hint" id="nickname-note">Don't use your full name.</span>
                    @enderror
                </div>
                <button class="button" type="submit">Join</button>
            </form>

            <details @if ($errors->return->any()) open @endif>
                <summary>Joined before? Open your page again</summary>
                <form method="post" action="{{ route('return.store') }}" novalidate>
                    @csrf
                    <div class="field">
                        <label for="return-class-code">Class code</label>
                        <input class="code" id="return-class-code" name="class_code" value="{{ $errors->return->any() ? old('class_code') : '' }}" maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters" @if ($errors->return->has('class_code')) aria-invalid="true" aria-describedby="return-class-error" @endif>
                        @error('class_code', 'return')
                            <span class="error" id="return-class-error" role="alert">{{ $message }}</span>
                        @enderror
                    </div>
                    <div class="field">
                        <label for="return-code">Your return code</label>
                        <input class="code" id="return-code" name="return_code" maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters" aria-describedby="return-code-note" @if ($errors->return->has('return_code')) aria-invalid="true" @endif>
                        @error('return_code', 'return')
                            <span class="error" id="return-code-note" role="alert">{{ $message }}</span>
                        @else
                            <span class="hint" id="return-code-note">Forgot it? Ask your teacher.</span>
                        @enderror
                    </div>
                    <button class="button plain" type="submit">Open my page</button>
                </form>
            </details>
            <p class="hint-link">Are you a teacher? <a href="{{ route('login') }}">Log in</a></p>
        </main>
    </div>
</body>
</html>

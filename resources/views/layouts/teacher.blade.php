<!DOCTYPE html>
<html lang="en">
<head>
    @include('partials.head', ['title' => $title ?? 'Teacher'])
    @stack('head')
</head>
<body>
    <header class="teacher-bar">
        <strong>{{ config('app.name') }}</strong>
        <nav aria-label="Main">
            <a href="{{ route('teacher') }}" @if (request()->routeIs('teacher', 'class*')) aria-current="page" @endif>Workshops</a>
            @if (auth()->user()->isAdmin())
                <a href="{{ route('admin.teachers') }}" @if (request()->routeIs('admin.teachers')) aria-current="page" @endif>Teachers</a>
                <a href="{{ route('admin.workshops') }}" @if (request()->routeIs('admin.workshops')) aria-current="page" @endif>All workshops</a>
                <a href="{{ route('admin.requests') }}" @if (request()->routeIs('admin.requests')) aria-current="page" @endif>Sensor requests</a>
            @endif
            <a href="{{ route('account') }}" @if (request()->routeIs('account')) aria-current="page" @endif>Password</a>
        </nav>
        <form method="post" action="{{ route('logout') }}">
            @csrf
            <button type="submit">Log out {{ auth()->user()->name }}</button>
        </form>
    </header>
    @if (session('done'))
        <p class="done" role="status">{{ session('done') }}</p>
    @endif
    {{ $slot }}
</body>
</html>

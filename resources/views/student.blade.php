<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Student page | {{ config('app.name') }}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600&display=swap">
    <link rel="stylesheet" href="{{ asset('css/app.css') }}">
    <script src="{{ asset('vendor/chartjs/chart-4.6.4.min.js') }}" defer></script>
    <script type="module" src="{{ asset('js/student.js') }}"></script>
</head>
<body data-student="{{ $student->id }}" data-server-now="{{ $serverNow }}" data-saved="{{ $savedCount }}"
      data-open="{{ $workshop->isOpen() ? 'yes' : 'no' }}" data-csrf="{{ csrf_token() }}" data-zone="{{ config('app.local_timezone') }}">
    <header class="site-header">
        <div class="wrap header-row">
            <div>
                <h1>Hi, {{ $student->nickname }}</h1>
                <p>{{ $workshop->name }}, class code {{ $workshop->class_code }}</p>
            </div>
            <div class="return-code">
                <strong>{{ $student->return_code }}</strong>
                <span>Your return code. Write it down to open this page again until {{ $lastDay->format('j F') }}.</span>
            </div>
        </div>
    </header>

    <nav class="sections" aria-label="Sections on this page">
        <div class="wrap">
            <a href="#connection-section">Connection</a>
            <a href="#live">Live readings</a>
            <a href="#history">History</a>
            <a href="#download">Download</a>
            <a href="#starter">Starter program</a>
        </div>
    </nav>

    <main class="wrap">
        <section id="connection-section">
            <h2>Connection</h2>
            <div class="connection" id="connection" data-state="idle">
                <div class="connection-words" role="status">
                    <div class="dot" aria-hidden="true"></div>
                    <div>
                        <strong id="state-title">Not connected</strong>
                        <span id="state-help">Switch on your micro:bit, then connect.</span>
                    </div>
                </div>
                <button class="button" id="connect" type="button">Connect micro:bit</button>
                <button class="button plain" id="disconnect" type="button" hidden>Disconnect</button>
            </div>
            <p class="problem" id="problem" role="alert" hidden></p>
            <noscript><p class="problem">This page needs JavaScript. Turn it on in your browser, then reload.</p></noscript>
            <p class="saving" id="saving" role="status"></p>
            <p>First time with this micro:bit? <a href="#starter"><b>Get the starter program</b></a></p>
        </section>

        <section id="live">
            <h2>Live readings</h2>
            <p class="freshness" id="freshness">Readings appear here when your micro:bit is connected.</p>
            <div class="cards">
                <div class="card">
                    <h3>Temperature</h3>
                    <div class="value" id="temperature">--</div>
                    <div class="bar" aria-hidden="true"><div id="temperature-bar"></div></div>
                    <div class="scale"><span>-5</span><span>50</span></div>
                </div>
                <div class="card">
                    <h3>Light</h3>
                    <div class="value" id="light">--</div>
                    <div class="bar" aria-hidden="true"><div id="light-bar"></div></div>
                    <div class="scale"><span>0 dark</span><span>255 bright</span></div>
                </div>
                <div class="card">
                    <h3>Sound</h3>
                    <div class="value" id="sound">--</div>
                    <div class="bar" aria-hidden="true"><div id="sound-bar"></div></div>
                    <div class="scale"><span>0 quiet</span><span>255 loud</span></div>
                </div>
                <div class="card">
                    <h3>Tilt</h3>
                    <div class="board-box" aria-hidden="true">
                        <div class="board" id="board">
                            @foreach (str_split('0101011111111110111000100') as $led)
                                <i @class(['on' => $led === '1'])></i>
                            @endforeach
                        </div>
                    </div>
                    <div class="pairs">
                        <div><span>Forward, back</span><b id="tilt-forward">--</b></div>
                        <div><span>Left, right</span><b id="tilt-side">--</b></div>
                    </div>
                </div>
                <div class="card">
                    <h3>Buttons</h3>
                    <div class="pads">
                        <div><div class="pad" id="button-A" data-pressed="false">A</div><span id="button-A-text">Not pressed</span></div>
                        <div><div class="pad" id="button-B" data-pressed="false">B</div><span id="button-B-text">Not pressed</span></div>
                    </div>
                </div>
            </div>
        </section>

        <section id="history">
            <h2>History</h2>
            <div class="chart-controls">
                <div class="chips" role="group" aria-label="Choose a sensor">
                    <button type="button" data-sensor="temperature" aria-pressed="true">Temperature</button>
                    <button type="button" data-sensor="light" aria-pressed="false">Light</button>
                    <button type="button" data-sensor="sound" aria-pressed="false">Sound</button>
                    <button type="button" data-sensor="tilt" aria-pressed="false">Tilt</button>
                    <button type="button" data-sensor="buttons" aria-pressed="false">Buttons</button>
                </div>
                <div class="chips" role="group" aria-label="Choose how much time to show">
                    <button type="button" data-range="short" aria-pressed="false">Last 10 minutes</button>
                    <button type="button" data-range="hour" aria-pressed="true">Last hour</button>
                    <button type="button" data-range="all" aria-pressed="false">Everything</button>
                </div>
            </div>
            <p class="note" id="history-empty">Your chart appears here a few seconds after the first reading is saved.</p>
            <div id="history-body" hidden>
                <div class="chart-key" id="history-key"></div>
                <div class="chart-box"><canvas id="chart" role="img"></canvas></div>
                <p id="history-summary"></p>
                <p class="chart-breaks" id="history-breaks"></p>
                <p class="note" id="history-thinned" hidden></p>
            </div>
            <p class="problem" id="history-problem" role="status" hidden>The chart could not be updated. It will try again with the next saved reading.</p>
        </section>

        <section id="download">
            <h2>Download</h2>
            <p class="note">All your readings in a CSV file that opens in Excel. They are deleted after {{ $lastDay->format('j F') }}.</p>
            <p id="csv-empty" class="note" @if ($savedCount) hidden @endif>There is nothing to download yet.</p>
            <p><a class="button" id="csv" href="{{ route('readings.csv') }}" download @if (! $savedCount) hidden @endif>Download CSV</a></p>
        </section>

        <section id="starter">
            <h2>Starter program</h2>
            @if ($starterReady)
                <ol class="steps">
                    <li>Plug the micro:bit into this computer with its USB cable. A drive named <b>MICROBIT</b> appears.</li>
                    <li>Download the program and copy the file onto the <b>MICROBIT</b> drive.</li>
                    <li>Wait until the light on the back stops flashing. The micro:bit then scrolls its name, such as <b>vopet</b>.</li>
                    <li>Click <b>Connect micro:bit</b> and choose that name. Touch the gold logo to see the name again.</li>
                </ol>
                <p><a class="button plain" href="{{ asset('starter/'.$starterFile) }}" download>Download starter program</a></p>
            @else
                <p class="note">The starter program is not on this site yet. Ask your teacher for a micro:bit that is ready to use.</p>
            @endif
        </section>
    </main>
</body>
</html>

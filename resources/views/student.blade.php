<!DOCTYPE html>
<html lang="en">
<head>
    @include('partials.head', ['title' => 'Student page'])
    <script src="{{ asset('vendor/chartjs/chart-4.6.4.min.js') }}" defer></script>
    <script type="module" src="{{ asset('js/student.js') }}"></script>
</head>
<body data-student="{{ $student->id }}" data-server-now="{{ $serverNow }}" data-saved="{{ $savedCount }}"
      data-open="{{ $workshop->isOpen() ? 'yes' : 'no' }}" data-csrf="{{ csrf_token() }}" data-own-names="{{ json_encode($student->own_sensors ?? (object) []) }}" data-own-looks="{{ json_encode($student->own_looks ?: (object) []) }}" data-zone="{{ config('app.local_timezone') }}">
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
            <a href="#starter">Program</a>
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
            <p>First time with this micro:bit? <a href="#starter"><b>Put the program on it</b></a></p>
        </section>

        <section id="live">
            <h2>Live readings</h2>
            <p class="freshness" id="freshness">Readings appear here when your micro:bit is connected.</p>
            <div class="bench" id="bench" data-live="no">
                <div class="column">
                    <div class="card" id="card-T">
                        <h3>Temperature</h3>
                        <div class="value" id="temperature">--</div>
                        <p class="change" id="temperature-change"></p>
                        <div class="bar" aria-hidden="true"><div id="temperature-bar"></div></div>
                        <div class="scale"><span>-5</span><span>50</span></div>
                    </div>
                    <div class="card" id="card-L">
                        <h3>Light</h3>
                        <div class="value" id="light">--</div>
                        <div class="bar" aria-hidden="true"><div id="light-bar"></div></div>
                        <div class="scale"><span>0 dark</span><span>255 bright</span></div>
                    </div>
                    <div class="card" id="card-S">
                        <h3>Sound</h3>
                        <div class="value" id="sound">--</div>
                        <p class="change" id="loudness-word"></p>
                    </div>
                </div>

                <div class="stage" id="stage">
                    <div class="stage-view" id="stage-view" aria-hidden="true">
                        <div class="board" id="board">
                            @foreach (str_split('0101011111111110111000100') as $led)
                                <i @class(['on' => $led === '1'])></i>
                            @endforeach
                        </div>
                    </div>
                    <p id="posture">Your micro:bit appears here</p>
                </div>

                <div class="column">
                    <div class="card" id="card-tilt">
                        <h3>Tilt</h3>
                        <div class="dials">
                            <div class="dial">
                                <svg viewBox="-50 -50 100 100" aria-hidden="true">
                                    <circle r="44" /><path class="ticks" d="M-44 0h8M36 0h8M0-44v8M0 36v8" /><path class="level" d="M-32 0h64" />
                                    <g id="dial-forward"><path d="M-36 0h72" /><circle class="logo-end" cx="36" r="6" /></g>
                                </svg>
                                <b id="tilt-forward">--</b><span>Forward, back</span>
                            </div>
                            <div class="dial">
                                <svg viewBox="-50 -50 100 100" aria-hidden="true">
                                    <circle r="44" /><path class="ticks" d="M-44 0h8M36 0h8M0-44v8M0 36v8" /><path class="level" d="M-32 0h64" />
                                    <g id="dial-side"><path d="M-36 0h72" /></g>
                                </svg>
                                <b id="tilt-side">--</b><span>Left, right</span>
                            </div>
                        </div>
                        <p class="dial-note">The red dot is the logo end.</p>
                    </div>
                    <div class="card" id="card-B">
                        <h3>Buttons</h3>
                        <div class="pads">
                            <div><div class="pad" id="button-A" data-pressed="false">A</div><span id="button-A-text">Not pressed</span></div>
                            <div><div class="pad" id="button-B" data-pressed="false">B</div><span id="button-B-text">Not pressed</span></div>
                        </div>
                    </div>
                </div>

                <div class="own-cards" id="own-cards"></div>
            </div>
        </section>

        <section id="history">
            <h2 id="history-title" tabindex="-1">History</h2>
            @include('partials.history')
            <p id="delete-line" @if (! $savedCount) hidden @endif>Was this only a test? <button class="link" type="button" id="delete-open">Delete this recording</button></p>
        </section>

        <section id="download">
            <h2>Download</h2>
            <p class="note">All your readings in a CSV file that opens in Excel. It has the numbers just as your sensors gave them, not the percentages on the cards. They are deleted after {{ $lastDay->format('j F') }}.</p>
            <p id="csv-empty" class="note" @if ($savedCount) hidden @endif>There is nothing to download yet.</p>
            <p><a class="button" id="csv" href="{{ route('readings.csv') }}" download @if (! $savedCount) hidden @endif>Download CSV</a></p>
        </section>

        <section id="starter">
            <h2>Program your micro:bit</h2>
            <h3>Make it with blocks</h3>
            <ol class="steps">
                <li>Open <a href="https://makecode.microbit.org" target="_blank" rel="noopener">makecode.microbit.org</a> and click <b>New Project</b>.</li>
                <li>Click <b>Extensions</b>, paste <code>https://github.com/Iffwat/iot-Dashboard</code> into the search box and press Enter. Choose <b>iot-dashboard</b>. If MakeCode asks to remove Radio, agree.</li>
                <li>From <b>IoT Dashboard</b>, drag <b>start IoT dashboard</b> into <b>on start</b>.</li>
                <li>To show a sensor, drag <b>show soil moisture value on dashboard</b> into <b>forever</b>. Choose your sensor from the list and add its number.</li>
                <li>For a DHT11 or DHT22, drag <b>show DHT11 at pin P0 on dashboard</b> into <b>on start</b>. It shows the air temperature and the humidity, and needs no other extension.</li>
                <li>For the compass, drag <b>show compass on dashboard</b> into <b>on start</b>. The first time, tilt your micro:bit until all its lights are on.</li>
                <li>For a line sensor with five outputs, drag <b>show line sensors on dashboard</b> into <b>on start</b> and choose the pins of OUT1 to OUT5.</li>
                <li>To move a servo and show it, use <b>turn servo at P1 to 90° and show on dashboard</b>. For a 360° servo, use the block that starts with <b>spin servo</b>. Give the servo its own 5 V power and connect the GND wires.</li>
                <li>Is your sensor not in the list, or do you have two of the same? Use the block with a name, such as <b>Tank 1</b>. You can change the picture on the card.</li>
                <li>Download the program to your micro:bit. It scrolls its name, such as <b>vopet</b>. Then click <b>Connect micro:bit</b> on this page and choose that name.</li>
            </ol>
            <p class="note">Is there no picture for your sensor? <button class="link" type="button" data-ask-sensor>Ask for a new sensor</button></p>
            @if ($starterReady)
                <h3>Or use the ready-made program</h3>
                <ol class="steps">
                    <li>Plug the micro:bit into this computer with its USB cable. A drive named <b>MICROBIT</b> appears.</li>
                    <li>Download the program and copy the file onto the <b>MICROBIT</b> drive.</li>
                    <li>Wait until the light on the back stops flashing. The micro:bit then scrolls its name.</li>
                </ol>
                <p><a class="button plain" href="{{ asset('starter/'.$starterFile) }}" download>Download starter program</a></p>
            @endif
        </section>
    </main>

    <dialog id="delete-dialog" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this recording?</h2>
        <p>All your saved readings are deleted, and this cannot be undone. If you need them, download the CSV file first. Your cards keep their pictures and units, and if your micro:bit is connected, a new recording starts by itself.</p>
        <p class="alert" id="delete-problem" role="alert"></p>
        <div class="dialog-foot">
            <button class="button plain" type="button" data-close>Keep recording</button>
            <button class="button danger" type="button" id="delete-yes">Delete recording</button>
        </div>
    </dialog>

    <dialog id="look-dialog" class="wide" aria-labelledby="look-title">
        <h2 id="look-title">How should it look?</h2>
        <p id="look-guess"></p>
        <div class="look-list" id="look-list" role="radiogroup" aria-labelledby="look-title"></div>
        <div class="unit" id="unit">
            <label for="look-unit">Unit</label>
            <input id="look-unit" maxlength="8" autocomplete="off" aria-describedby="look-unit-help">
            <p id="look-unit-help"></p>
        </div>
        <section class="ends" id="line-ends" hidden>
            <h3>Are the right lights on?</h3>
            <p>Hold the sensor over the black line. The lights above the line should be red. <span id="line-now"></span></p>
            <div class="ends-buttons">
                <button class="button plain" type="button" id="line-right">Yes, they are right</button>
                <button class="button plain" type="button" id="line-swap">No, swap them</button>
            </div>
            <p class="ends-state" id="line-state" role="status"></p>
        </section>
        <section class="ends" id="ends">
            <h3>Teach the page your sensor</h3>
            <p><span id="ends-now"></span> Put the sensor in each place, then press the button that fits.</p>
            <div class="ends-buttons">
                <button class="button plain" type="button" id="set-low"></button>
                <button class="button plain" type="button" id="set-high"></button>
                <button class="link" type="button" id="set-percent">It gives 0 to 100</button>
                <button class="link" type="button" id="set-auto">Start again</button>
            </div>
            <p class="ends-state" id="ends-state" role="status"></p>
        </section>
        <div class="dialog-foot">
            <button class="link" type="button" data-ask-sensor>My sensor is not here</button>
            <button class="button" type="button" data-close>Done</button>
        </div>
    </dialog>

    <dialog id="request-dialog" aria-labelledby="request-title">
        <h2 id="request-title">Ask for a new sensor</h2>
        <form id="request-form" class="request-form" novalidate>
            <div class="field"><label for="request-name">Name of the sensor</label><input id="request-name" maxlength="40" autocomplete="off"></div>
            <div class="field"><label for="request-measures">What does it measure?</label><input id="request-measures" maxlength="120" autocomplete="off"></div>
            <div class="field"><label for="request-idea">How should the card look? (optional)</label><input id="request-idea" maxlength="200" autocomplete="off"></div>
            <p class="hint">Don't write your own name here. Requests are deleted after 30 days.</p>
            <p class="alert" id="request-problem" role="alert"></p>
            <div class="dialog-foot">
                <button class="button plain" type="button" data-close>Cancel</button>
                <button class="button" id="request-send">Send request</button>
            </div>
        </form>
        <div id="request-done" hidden>
            <p id="request-sent">Request sent. Until the new picture is ready, your card can use one of the others or show only the number.</p>
            <button class="button" type="button" data-close aria-describedby="request-sent">Close</button>
        </div>
    </dialog>
</body>
</html>

<div class="chart-controls">
    <div class="chips" id="history-sensors" role="group" aria-label="Choose a sensor">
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
<p class="note" id="history-empty">The chart appears here a few seconds after the first reading is saved.</p>
<div id="history-body" hidden>
    <div class="chart-key" id="history-key"></div>
    <div class="chart-box"><canvas id="chart" role="img"></canvas></div>
    <p id="history-summary"></p>
    <p class="chart-breaks" id="history-breaks"></p>
    <p class="note" id="history-thinned" hidden></p>
</div>
<p class="problem" id="history-problem" role="status" hidden>The chart could not be updated. It will try again with the next saved reading.</p>

// The student page: connects the buttons and cards to the micro:bit.

import { MicrobitLink } from './microbit-link.js';

const LATE_MS = 3000;           // an older reading goes to the history, not to the live cards
const QUIET_MS = 5000;          // after this long without a reading, say so
const PRESS_SHOWN_MS = 1200;    // a quick press stays visible this long

const PROBLEMS = {
    'no-board': 'No micro:bit was chosen. If yours was not in the list, turn Bluetooth off and on, press the reset button on the micro:bit, then try again. A micro:bit that is connected to another computer does not appear.',
    'search-failed': 'The browser could not search for a micro:bit. Check that Bluetooth is on, then try again.',
    'wrong-program': 'This micro:bit does not have the newest starter program. Put the program from this page on it, then connect again.',
    'connect-failed': 'Could not connect. Press the reset button on the micro:bit, wait for its name to scroll past, then try again.',
};

const $ = (id) => document.getElementById(id);
const link = new MicrobitLink();
const pressedUntil = { A: 0, B: 0 };
let lastReadingAt = null;

function showProblem(text) {
    $('problem').textContent = text;
    $('problem').hidden = !text;
}

function showState({ state, name }) {
    const words = {
        idle: ['Not connected', 'Switch on your micro:bit, then connect.'],
        connecting: [`Connecting to ${name}`, 'This takes a few seconds.'],
        connected: [`Connected to ${name}`, 'Keep this page open. Closing it stops the readings.'],
        lost: [`Lost ${name}`, 'Trying to reconnect. Check that the micro:bit is switched on and close to this computer.'],
    }[state];

    $('connection').dataset.state = state;
    $('state-title').textContent = words[0];
    $('state-help').textContent = words[1];
    $('connect').hidden = state !== 'idle';
    $('disconnect').hidden = state === 'idle';
    if (state === 'connected') lastReadingAt = Date.now();
    showFreshness();
}

function showBar(id, value, min, max) {
    const share = Math.min(1, Math.max(0, (value - min) / (max - min)));
    $(id).style.width = `${share * 100}%`;
}

function showReading({ data, takenAt }) {
    lastReadingAt = Date.now();
    if (lastReadingAt - takenAt > LATE_MS) return;

    if ('T' in data) {
        $('temperature').textContent = `${data.T} °C`;
        showBar('temperature-bar', data.T, -5, 50);
    }
    if ('L' in data) {
        $('light').textContent = data.L;
        showBar('light-bar', data.L, 0, 255);
    }
    if ('S' in data) {
        $('sound').textContent = data.S;
        showBar('sound-bar', data.S, 0, 255);
    }
    if ('P' in data && 'R' in data) {
        $('tilt-forward').textContent = `${data.P}°`;
        $('tilt-side').textContent = `${data.R}°`;
        $('board').style.transform = `rotate(${data.R}deg)`;
    }
    if (data.B & 1) pressedUntil.A = lastReadingAt + PRESS_SHOWN_MS;
    if (data.B & 2) pressedUntil.B = lastReadingAt + PRESS_SHOWN_MS;
    showButtons();
    showFreshness();
}

function showButtons() {
    for (const name of ['A', 'B']) {
        const pressed = pressedUntil[name] > Date.now();
        $(`button-${name}`).dataset.pressed = pressed;
        $(`button-${name}-text`).textContent = pressed ? 'Pressed' : 'Not pressed';
    }
}

// Students must be able to tell live numbers from old ones.
function showFreshness() {
    let text = '';
    if (lastReadingAt === null) text = 'Readings appear here when your micro:bit is connected.';
    else if (link.state === 'connected') {
        const quiet = Date.now() - lastReadingAt;
        if (quiet > QUIET_MS) text = `No new readings for ${Math.round(quiet / 1000)} seconds. Waiting for the micro:bit to catch up.`;
    } else text = 'Not live: these are the last readings before the micro:bit disconnected.';
    $('freshness').textContent = text;
    $('freshness').hidden = !text;
}

link.addEventListener('state', (event) => showState(event.detail));
link.addEventListener('reading', (event) => showReading(event.detail));
link.addEventListener('problem', (event) => showProblem(PROBLEMS[event.detail.code]));

$('connect').addEventListener('click', () => {
    showProblem('');
    link.connect();
});
$('disconnect').addEventListener('click', () => link.disconnect());

window.addEventListener('beforeunload', (event) => {
    if (link.state !== 'idle') event.preventDefault();      // the browser asks before closing
});

setInterval(() => {
    showButtons();
    showFreshness();
}, 500);

if (!MicrobitLink.supported) {
    $('connect').disabled = true;
    showProblem(window.isSecureContext
        ? 'This browser cannot connect to a micro:bit. Open this page in Chrome or Edge on a Windows or Mac computer.'
        : 'Bluetooth only works on a secure address. Open this page with https, or use http://localhost:8000 on your own computer.');
}

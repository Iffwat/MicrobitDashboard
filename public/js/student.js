// The student page: connects the buttons and cards to the micro:bit.

import { HistoryChart } from './history-chart.js';
import { MicrobitLink } from './microbit-link.js';
import { OwnSensors } from './own-sensors.js';
import { Outbox, Sender, SlotMaker } from './recorder.js';

const LATE_MS = 3000;           // an older reading goes to the history, not to the live cards
const QUIET_MS = 5000;          // after this long without a reading, say so
const PRESS_SHOWN_MS = 1200;    // a quick press stays visible this long

const PROBLEMS = {
    'no-board': 'No micro:bit was chosen. If yours was not in the list, turn Bluetooth off and on, press the reset button on the micro:bit, then try again. A micro:bit that is connected to another computer does not appear.',
    'search-failed': 'The browser could not search for a micro:bit. Check that Bluetooth is on, then try again.',
    'wrong-program': 'This micro:bit is not sending to the dashboard. Follow the steps under "Program your micro:bit", then connect again.',
    'connect-failed': 'Could not connect. Press the reset button on the micro:bit, wait for its name to scroll past, then try again.',
};

const $ = (id) => document.getElementById(id);
const link = new MicrobitLink();

// The server's clock, so a wrong clock on this computer cannot move readings on the chart.
const page = document.body.dataset;
const clockOffset = Number(page.serverNow) - Date.now();
const slots = new SlotMaker();
const outbox = new Outbox(`readings:${page.student}`);
const own = new OwnSensors(JSON.parse(page.ownNames));
const pressedUntil = { A: 0, B: 0 };
const chart = new HistoryChart(page.zone, '/readings');
let savedOnChart = null;
let lastReadingAt = null;

function showProblem(text) {
    $('problem').textContent = text;
    $('problem').hidden = !text;
}

function showState({ state, name }) {
    const words = {
        idle: ['Not connected', 'Switch on your micro:bit, then connect.'],
        connecting: [`Connecting to ${name}`, 'This takes a few seconds.'],
        connected: [`Connected to ${name}`, 'Keep this page open. Closing it stops the recording.'],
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

function showReading({ data: sent, takenAt }) {
    const data = own.translate(sent);
    lastReadingAt = Date.now();
    keep(slots.add(takenAt + clockOffset, data));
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
    for (const card of document.querySelectorAll('[data-own]')) {
        if (card.dataset.own in data) card.querySelector('.value').textContent = data[card.dataset.own];
    }
    if (data.B & 1) pressedUntil.A = lastReadingAt + PRESS_SHOWN_MS;
    if (data.B & 2) pressedUntil.B = lastReadingAt + PRESS_SHOWN_MS;
    showButtons();
    showFreshness();
}

// A card for a value the student named with the "show value" block.
function showOwnCard({ letter: boardLetter, label: text }) {
    const named = own.learn(boardLetter, text);
    if (!named || document.querySelector(`[data-own="${named.letter}"]`)) return;
    const card = document.createElement('div');
    const title = document.createElement('h3');
    const value = document.createElement('div');
    card.className = 'card own';
    card.dataset.own = named.letter;
    title.textContent = named.label;
    value.className = 'value';
    value.textContent = '--';
    card.append(title, value);
    $('cards').append(card);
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

function keep(reading) {
    if (!reading || sender.stopped) return;
    outbox.add(reading);
    sender.nudge();     // sent at once, so the teacher's screen is at most a few seconds behind
}

function showSaving({ state, saved, waiting }) {
    if (saved !== savedOnChart && waiting === 0) {
        savedOnChart = saved;
        chart.news();
        $('csv').hidden = saved === 0;
        $('csv-empty').hidden = saved > 0;
    }
    const count = `${saved} ${saved === 1 ? 'reading' : 'readings'} saved`;
    $('saving').dataset.state = state;
    $('saving').textContent = {
        saving: waiting > 1 ? `${count}, ${waiting} waiting.` : `${count}.`,
        offline: `Cannot reach the server. ${waiting} ${waiting === 1 ? 'reading is' : 'readings are'} waiting on this computer and will be sent when it is back.`,
        ended: `This workshop has ended, so new readings are not saved. ${count}.`,
        left: 'Readings are no longer saved here, because someone else joined in this browser. Open the join page and use your return code.',
    }[state];
}

const sender = new Sender({
    outbox,
    saved: Number(page.saved),
    onChange: showSaving,
    post: async (readings) => {
        const response = await fetch('/readings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': page.csrf },
            body: JSON.stringify({ student: Number(page.student), microbit: link.name.slice(0, 20) || null, names: own.names, readings }),
            signal: AbortSignal.timeout(15000),
        });
        const body = response.ok ? await response.json() : {};
        return { status: response.status, saved: body.saved };
    },
});

link.addEventListener('state', (event) => showState(event.detail));
link.addEventListener('restart', () => {
    own.forgetBoard();
    for (const card of document.querySelectorAll('[data-own]')) card.remove();
});
link.addEventListener('name', (event) => showOwnCard(event.detail));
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

window.addEventListener('online', () => sender.now());
window.addEventListener('pagehide', () => keep(slots.finish()));

setInterval(() => {
    // A slot normally ends when the next reading arrives. This closes the last one after a stop.
    if (slots.endsAt !== null && Date.now() + clockOffset > slots.endsAt + LATE_MS) keep(slots.finish());
    showButtons();
    showFreshness();
}, 500);

if (!MicrobitLink.supported) {
    $('connect').disabled = true;
    showProblem(window.isSecureContext
        ? 'This browser cannot connect to a micro:bit. Open this page in Chrome or Edge on a Windows or Mac computer.'
        : 'Bluetooth only works on a secure address. Open this page with https, or use http://localhost:8000 on your own computer.');
}

if (page.open === 'yes') sender.start();
else showSaving({ state: 'ended', saved: Number(page.saved), waiting: 0 });

// The student page: connects the buttons and cards to the micro:bit.

import { HeatCard, LightCard } from './card-effects.js';
import { HistoryChart } from './history-chart.js';
import { MicrobitLink } from './microbit-link.js';
import { LookDialog } from './look-dialog.js';
import { OwnCard } from './own-card.js';
import { afterNumber } from './looks.js';
import { OwnSensors } from './own-sensors.js';
import { Outbox, Sender, SlotMaker } from './recorder.js';
import { loudnessWord, SoundCard } from './sound-bars.js';
import { posture } from './tilt.js';
import { Tracks } from './tracks.js';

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
const ownLooks = JSON.parse(page.ownLooks);       // { A: { look: 'water', low: 3, high: 610 } }
const ownCards = new Map();
const unsavedLooks = new Set();
let savingLooks = false;
const pressedUntil = { A: 0, B: 0 };
const chart = new HistoryChart(page.zone, '/readings');
const tracks = new Tracks($('bench'), $('stage'));
const heat = new HeatCard($('card-T'), $('temperature-change'));
const light = new LightCard($('card-L'));
const sound = new SoundCard($('card-S'));
const looks = new LookDialog({
    onChoice: (card) => {
        ownLooks[card.letter] = card.choice;
        showOwnValue(card);
        unsavedLooks.add(card.letter);
        saveLooks();
    },
    request: (sensor) => send('POST', '/sensor-requests', sensor),
});
let board3d = null;            // stays null when this browser cannot draw 3D
let savedOnChart = null;
let lastReadingAt = null;
let shownTilt = null;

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

// Puts a value on its card. When it changed, a pulse runs from the board to the card.
function showValue(card, id, text, unit = '') {
    const place = typeof id === 'string' ? $(id) : id;
    if (place.textContent === `${text}${afterNumber(unit)}`) return;
    place.textContent = text;
    if (unit === '°') place.textContent += unit;       // too small to read in small print
    else if (unit) {
        const small = document.createElement('small');
        small.textContent = afterNumber(unit);
        place.append(small);
    }
    tracks.pulse(card);
}

function showTilt(pitch, roll) {
    shownTilt = [pitch, roll];
    showValue($('card-tilt'), 'tilt-forward', `${pitch}°`);
    showValue($('card-tilt'), 'tilt-side', `${roll}°`);
    $('dial-forward').style.transform = `rotate(${-pitch}deg)`;
    $('dial-side').style.transform = `rotate(${roll}deg)`;
    $('posture').textContent = posture(pitch, roll);
    if (board3d) board3d.turn(pitch, roll);
    else $('board').style.transform = `rotate(${roll}deg)`;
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
        showValue($('card-T'), 'temperature', data.T, '°C');
        showBar('temperature-bar', data.T, -5, 50);
        heat.show(data.T);
    }
    if ('L' in data) {
        showValue($('card-L'), 'light', data.L, '/ 255');
        showBar('light-bar', data.L, 0, 255);
        light.show(data.L);
    }
    if ('S' in data) {
        showValue($('card-S'), 'sound', data.S, '/ 255');
        $('loudness-word').textContent = loudnessWord(data.S);
        sound.show(data.S);
    }
    if ('P' in data && 'R' in data) showTilt(data.P, data.R);
    showOwnValues(data);
    for (const [name, bit] of [['A', 1], ['B', 2]]) {
        if (!(data.B & bit)) continue;
        pressedUntil[name] = lastReadingAt + PRESS_SHOWN_MS;
        ringLight(name);
    }
    showButtons();
    showFreshness();
}

function showOwnValues(data) {
    for (const [letter, card] of ownCards) {
        if (!(letter in data)) continue;
        card.show(data[letter]);
        showOwnValue(card);
    }
    looks.refresh();
}

function showOwnValue(card) {
    if (card.value !== null) showValue(card.element, card.number, card.amount, card.measure.unit);
}

// A card for a value the student named with the "show value" block.
function showOwnCard({ letter: boardLetter, label: text }) {
    const named = own.learn(boardLetter, text);
    if (!named && own.full) showProblem(`There is no room for "${text}", because you have used 20 different names. Use one of your earlier names in the program.`);
    if (!named || ownCards.has(named.letter)) return;
    const card = new OwnCard({ ...named, choice: ownLooks[named.letter], onChange: (chosen) => looks.open(chosen) });
    ownCards.set(named.letter, card);
    $('own-cards').append(card.element);
    tracks.draw();
}

// Remembers the looks on the server, so they are there after a refresh. Saves one at a time, so
// an old choice cannot arrive after a newer one. After a failure, the timer below tries again.
async function saveLooks() {
    if (savingLooks) return;
    savingLooks = true;
    while (unsavedLooks.size) {
        const [letter] = unsavedLooks;
        unsavedLooks.delete(letter);
        const status = await send('PUT', '/own-looks', { letter, label: own.names[letter], ...ownLooks[letter] }).catch(() => 0);
        if (status === 0 || status >= 500) {
            unsavedLooks.add(letter);
            break;
        }
        chart.news();       // the chart uses the same unit
    }
    savingLooks = false;
}

async function send(method, address, body) {
    const response = await fetch(address, {
        method,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': page.csrf },
        body: JSON.stringify({ student: Number(page.student), ...body }),
        signal: AbortSignal.timeout(15000),
    });
    return response.status;
}

// Rings of light spread out from a button. A button that is held sends new ones with every reading.
function ringLight(name) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const wait of [0, 140, 280]) {
        const ring = document.createElement('i');
        ring.className = 'ring';
        $(`button-${name}`).append(ring);
        ring.animate(
            [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(2.7)', opacity: 0 }],
            { duration: 750, delay: wait, easing: 'cubic-bezier(.2, .6, .4, 1)' },
        ).finished.finally(() => ring.remove());
    }
}

function showButtons() {
    for (const name of ['A', 'B']) {
        const pressed = pressedUntil[name] > Date.now();
        if (pressed && $(`button-${name}`).dataset.pressed === 'false') tracks.pulse($('card-B'));
        $(`button-${name}`).dataset.pressed = pressed;
        board3d?.press(name, pressed);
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
    showLive(!text);
    $('freshness').textContent = text;
    $('freshness').hidden = !text;
}

// The board is bright only while readings arrive.
function showLive(live) {
    const word = live ? 'yes' : 'no';
    if ($('bench').dataset.live === word) return;
    $('bench').dataset.live = word;
    if (board3d) board3d.live = live;
    if (!live) {
        heat.rest();
        light.rest();
        sound.rest();
        for (const card of ownCards.values()) card.rest();
        looks.refresh();
    }
}

// The 3D board loads after the page works, and the flat one stays if it cannot.
async function start3d() {
    try {
        const { Board3D } = await import('./board-3d.js');
        await document.fonts.load('600 20px Oxanium');
        const view = $('stage-view');
        board3d = new Board3D(view, () => {
            board3d = null;
            view.querySelector('canvas').remove();
            $('board').hidden = false;
        });
        $('board').hidden = true;
        board3d.live = $('bench').dataset.live === 'yes';
        if (shownTilt) board3d.turn(...shownTilt);
    } catch (error) {
        console.info('The 3D board is not available in this browser.', error);
    }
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
        $('csv').hidden = $('delete-line').hidden = saved === 0;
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
        return { status: response.status, saved: body.saved, total: body.total };
    },
});

link.addEventListener('state', (event) => showState(event.detail));
link.addEventListener('restart', () => {
    heat.restart();
    own.forgetBoard();
    looks.close();
    for (const card of ownCards.values()) card.element.remove();
    ownCards.clear();
    tracks.draw();
});
link.addEventListener('name', (event) => showOwnCard(event.detail));
link.addEventListener('live', (event) => showOwnValues(own.translate(event.detail)));
link.addEventListener('reading', (event) => showReading(event.detail));
link.addEventListener('problem', (event) => showProblem(PROBLEMS[event.detail.code]));

$('connect').addEventListener('click', () => {
    showProblem('');
    link.connect();
});
$('disconnect').addEventListener('click', () => link.disconnect());

$('delete-open').addEventListener('click', () => {
    $('delete-problem').textContent = '';
    $('delete-dialog').showModal();
});
$('delete-yes').addEventListener('click', async () => {
    $('delete-yes').disabled = true;
    const status = await send('DELETE', '/readings').catch(() => 0);
    $('delete-yes').disabled = false;
    if (status !== 204) {
        $('delete-problem').textContent = 'The recording could not be deleted. Check the internet connection, then try again.';
        return;
    }
    slots.finish();
    if (page.open === 'yes') sender.forget();
    else showSaving({ state: 'ended', saved: 0, waiting: 0 });
    chart.refresh();
    $('delete-dialog').close();
    $('history-title').focus();     // the button that opened the window is hidden now
});

window.addEventListener('beforeunload', (event) => {
    if (link.state !== 'idle') event.preventDefault();      // the browser asks before closing
});

window.addEventListener('online', () => sender.now());
setInterval(saveLooks, 10000);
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

start3d();
if (page.open === 'yes') sender.start();
else showSaving({ state: 'ended', saved: Number(page.saved), waiting: 0 });

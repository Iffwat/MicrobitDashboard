// Rules for the history chart. No page code here, so they can be tested on their own.
// A reading from the server is { t, data }: t is the time it was taken, in milliseconds.

import { positionOf, seen, wordOfPosition } from './line.js';
import { LOOKS, afterNumber, amountOf, directionOf, guessLook, measureOf, turningOf } from './looks.js';
import { SLOT_MS } from './recorder.js';
import { shortWay } from './swing.js';

// Each choice shows one kind of value, so a chart never needs two scales.
export const SENSORS = {
    temperature: { label: 'Temperature', unit: ' °C', lines: [{ letter: 'T', label: 'Temperature' }], room: 2 },
    light: { label: 'Light', unit: '', lines: [{ letter: 'L', label: 'Light' }], min: 0, max: 255 },
    sound: { label: 'Sound', unit: '', lines: [{ letter: 'S', label: 'Sound' }], min: 0, max: 255 },
    tilt: { label: 'Tilt', unit: '°', lines: [{ letter: 'P', label: 'Forward, back' }, { letter: 'R', label: 'Left, right' }], min: -180, max: 180 },
    buttons: { label: 'Buttons', lines: [{ letter: 'B', bit: 1, label: 'A' }, { letter: 'B', bit: 2, label: 'B' }] },
};

// The built-in sensors, and the student's own values: { A: 'Soil' }. The looks tell which unit they have.
export function allSensors(names, looks = {}, readings = []) {
    const own = Object.entries(names).map(([letter, label]) => {
        const look = looks[letter]?.look ?? guessLook(label);
        const seenSoFar = summary(readings, letter);
        const measure = measureOf(look, looks[letter], seenSoFar?.highest);
        const within = (min, max) => !seenSoFar || (seenSoFar.lowest >= min && seenSoFar.highest <= max);
        return [`own-${letter}`, {
            label, unit: afterNumber(measure.unit), own: true, lines: [{ letter, label }],
            // `ticks` are words on the scale, and `say` tells one value in words.
            ...(LOOKS[look].circle ? {
                min: 0, max: 360, circle: true, say: (value) => `${value}°, ${directionOf(value).toLowerCase()}`,
                ticks: [0, 90, 180, 270, 360].map((value) => [value, directionOf(value)]),
            } : {}),
            // The place of the line, with left at the top. Nothing is drawn while no sensor sees it.
            ...(LOOKS[look].line ? {
                min: -2.4, max: 2.4, say: (value) => wordOfPosition(-value).toLowerCase(),
                ticks: [[2, 'Far left'], [1, 'Left'], [0, 'Middle'], [-1, 'Right'], [-2, 'Far right']],
                turn: (value) => {
                    const place = positionOf(seen(value, looks[letter]));
                    return place === null ? null : 0 - place;
                },
            } : {}),
            ...(look === 'servo' && within(0, 180) ? { min: 0, max: 180, ticks: [0, 45, 90, 135, 180].map((value) => [value, `${value}°`]) } : {}),
            ...(LOOKS[look].spins && within(-100, 100) ? {
                min: -105, max: 105, say: (value) => (value ? `${turningOf(value).toLowerCase()} at ${Math.abs(value)}%` : 'stopped'),
                ticks: [[100, 'Left 100%'], [50, '50%'], [0, 'Stopped'], [-50, '50%'], [-100, 'Right 100%']],
            } : {}),
            ...(measure.percent ? { min: 0, max: 100, turn: (value) => amountOf(value, measure, looks[letter]) } : {}),
        }];
    });
    return { ...SENSORS, ...Object.fromEntries(own) };
}

// The readings in the units of the cards: a raw 512 becomes the 52 of "52%".
export function inUnits(readings, sensors) {
    const turns = Object.values(sensors).filter(({ turn }) => turn).map(({ turn, lines }) => [lines[0].letter, turn]);
    if (turns.length === 0) return readings;
    return readings.map(({ t, data }) => {
        const turned = { ...data };
        for (const [letter, turn] of turns) {
            if (!(letter in data)) continue;
            turned[letter] = turn(data[letter]);
            if (turned[letter] === null) delete turned[letter];
        }
        return { t, data: turned };
    });
}

// The scale for a value that has no fixed range: a little room above and below.
export function roomFor({ lowest, highest }) {
    const room = Math.max((highest - lowest) * 0.1, 1);
    return { min: Math.floor(lowest - room), max: Math.ceil(highest + room) };
}

// Points for one line. A null point between two readings makes the chart break the line,
// so time without readings is never drawn as if it had been measured. A compass that turns past
// north goes from 359 to 0, and that is no line across the chart either.
export function linePoints(readings, letter, stepMs = SLOT_MS, circle = false) {
    const points = [];
    let before = null;
    for (const { t, data } of readings) {
        if (!(letter in data)) continue;
        const past = circle && before !== null && Math.abs(data[letter] - points.at(-1).y) !== Math.abs(shortWay(points.at(-1).y, data[letter]));
        if (before !== null && (past || isBreak(before, t, stepMs))) points.push({ x: (before + t) / 2, y: null });
        points.push({ x: t, y: data[letter] });
        before = t;
    }
    return points;
}

// Button presses, as points on two rows: A above, B below.
export function pressPoints(readings, bit) {
    return readings.filter(({ data }) => data.B & bit).map(({ t }) => ({ x: t, y: bit === 1 ? 1 : 0 }));
}

function isBreak(from, to, stepMs) {
    return Math.floor(to / stepMs) - Math.floor(from / stepMs) > 1;
}

// The breaks long enough to mention, oldest first.
export function breaks(readings, stepMs = SLOT_MS, shortest = 15000) {
    const found = [];
    for (let i = 1; i < readings.length; i++) {
        const from = readings[i - 1].t;
        const to = readings[i].t;
        if (isBreak(from, to, stepMs) && to - from >= shortest) found.push({ from, to });
    }
    return found;
}

export function summary(readings, letter) {
    const values = readings.filter(({ data }) => letter in data).map(({ data }) => data[letter]);
    if (values.length === 0) return null;
    return {
        lowest: values.reduce((a, b) => Math.min(a, b)),
        highest: values.reduce((a, b) => Math.max(a, b)),
        latest: values.at(-1),
    };
}

// Round clock times for the axis, about six of them.
export function timeTicks(from, to, most = 7) {
    const minute = 60000;
    const steps = [1 / 6, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 2880].map((n) => n * minute);
    const step = steps.find((size) => (to - from) / size <= most) ?? steps.at(-1);
    const ticks = [];
    for (let t = Math.ceil(from / step) * step; t <= to; t += step) ticks.push(t);
    return ticks;
}

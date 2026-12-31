// The looks a student's own card can have. The name of a sensor is the student's own words, so
// the page guesses the look from it, and the student can choose another one.
//
// words:  low, middle and high (two words when it is only yes or no)
// auto:   the top of the scale before calibration; the next one is used when a value passes it
// unit:   what the numbers of this sensor are counted in
// circle: a direction, so 359 is next to 0
// spins:  a speed, so the picture keeps turning while the number stays the same
// calm:   nothing moves, so it is drawn only when the value changes
// line:   five outputs in one number, see line.js

import { seen, wordOfLine } from './line.js';

// Most of these are read from a pin, 0 to 1023. A dry sensor often gives less than 100, so the
// page cannot tell by itself that a value is a percentage. The student can say so with one click.
const ANALOG = [1023];

export const LOOKS = {
    soil: { label: 'Plant', words: ['Dry', 'Moist', 'Wet'], auto: ANALOG },
    water: { label: 'Water', words: ['Empty', 'Half full', 'Full'], auto: ANALOG },
    temperature: { label: 'Thermometer', words: ['Cold', 'Warm', 'Hot'], unit: '°C', auto: [50, 100], calm: true },
    humidity: { label: 'Humidity', words: ['Dry air', 'Normal', 'Humid'], unit: '%', auto: [100, 1023] },
    distance: { label: 'Distance', words: ['Near', 'Medium', 'Far'], unit: 'cm', auto: [100, 400] },
    infrared: { label: 'Infrared', words: ['Clear', 'Detected'], auto: [1, 1023] },
    lines: { label: 'Line lights', words: null, line: true, calm: true },
    road: { label: 'Line road', words: null, line: true },
    motion: { label: 'Motion', words: ['No movement', 'Movement'], auto: [1, 1023] },
    smoke: { label: 'Smoke, gas', words: ['Clean air', 'Some smoke', 'Smoky'], auto: ANALOG },
    rain: { label: 'Rain', words: ['No rain', 'Light rain', 'Heavy rain'], auto: ANALOG },
    light: { label: 'Light', words: ['Dark', 'Medium', 'Bright'], auto: ANALOG },
    heart: { label: 'Heartbeat', words: null, unit: 'bpm' },
    compass: { label: 'Compass', words: null, unit: '°', circle: true, calm: true },
    servo: { label: 'Servo', words: null, unit: '°', auto: [180], calm: true },
    spin: { label: 'Spinning servo', words: null, unit: '%', spins: true, calm: true },
    counter: { label: 'Counter', words: null, calm: true },
    plain: { label: 'Number only', words: null, calm: true },
};

// Words in English and Malay. The first row that fits wins, so "soil temp" is a thermometer and
// "soil humidity" a plant. The first list is found anywhere in a word ("roomtemp", "kepanasan") and
// forgives a small mistake. The second list must be the whole word, because it is short or hides in
// other words: "rain" in "train", "nadi" in "Nadia", "ultra" in "Ultraman".
const NAMES = [
    ['servo', [], ['servo', 'servos', 'servomotor']],          // what moves, even next to a sensor word: "water gate servo"
    // Not a sensor picture, even next to a sensor word: "water pump", "tank game", "air pressure".
    ['plain', [], ['pump', 'pam', 'game', 'pressure', 'tekanan', 'sound', 'bunyi', 'traffic', 'emotion', 'tempat', 'tempoh', 'tempo', 'template', 'attempt']],
    ['compass', ['compass', 'kompas'], ['heading', 'bearing', 'arah']],
    ['temperature', ['temperature', 'temp', 'suhu', 'thermo', 'panas', 'celsius'], ['tmp', 'heat', 'haba']],
    ['soil', ['soil', 'tanah', 'moisture', 'moist', 'plant', 'pokok', 'bunga'], ['tnh', 'pasu']],
    ['humidity', ['humidity', 'humid', 'lembap', 'lembab', 'kelembapan'], ['hum', 'hmdty', 'rh']],
    ['rain', ['hujan', 'raindrop', 'rainfall'], ['rain', 'rainsensor']],
    ['heart', ['heart', 'heartbeat', 'jantung', 'pulse', 'denyut'], ['nadi', 'bpm']],
    ['infrared', ['infrared', 'inframerah', 'obstacle', 'halangan'], ['ir', 'infra', 'irsensor', 'irkiri', 'irkanan', 'irleft', 'irright', 'line', 'garis', 'garisan']],
    ['motion', ['motion', 'movement', 'gerak'], ['pir', 'pirsensor']],
    ['distance', ['distance', 'jarak', 'ultrasonic', 'ultrasonik', 'usonic', 'sonar', 'proximity'], ['ultra', 'ultrasound', 'dist', 'jrk', 'us', 'cm', 'hc', 'hcsr']],
    ['light', ['cahaya', 'brightness', 'kecerahan', 'sunlight'], ['light', 'lite', 'lightlevel', 'lightsensor', 'ldr', 'lux']],
    ['smoke', ['smoke', 'asap', 'pollution'], ['gas', 'gassensor', 'mq', 'co']],
    ['water', ['water', 'tangki', 'flood', 'banjir', 'sungai'], ['tank', 'wtr', 'watr', 'wather', 'wl', 'paras', 'parasair', 'paraair', 'arasair']],
    // Weak words, only when nothing above fits: "dht hum" is humidity, "jarak air" is distance.
    ['temperature', ['dht'], []],
    ['smoke', [], ['quality', 'udara']],
    ['water', [], ['air']],
    ['counter', ['counter', 'langkah'], ['step', 'steps', 'count', 'kira', 'kiraan', 'pengiraan', 'bil', 'bilangan', 'jumlah', 'total', 'score', 'markah', 'lap', 'laps']],
];

export function guessLook(name) {
    if (name.trim().toLowerCase() === 'line sensors') return 'lines';       // the name that the block with five pins gives
    if (/^spin servo\b/i.test(name.trim())) return 'spin';                    // and the block for a 360 degree servo
    const parts = name.toLowerCase().replace(/\d+/g, ' ').split(/[^\p{L}]+/u).filter(Boolean);
    for (const [look, inside, whole] of NAMES) {
        if (parts.some((part) => whole.includes(part) || inside.some((word) => part.includes(word) || nearly(part, word)))) return look;
    }
    return 'plain';
}

// Forgives a small spelling mistake in a long word: "humidty", "distnce".
function nearly(part, word) {
    if (part.length < 6 || word.length < 6) return false;
    return differences(part, word) <= (word.length >= 9 ? 2 : 1);
}

function differences(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return row[b.length];
}

// The two ends of the scale: what the student set, or else a scale that fits what was seen.
export function scaleOf(look, { low = null, high = null }, largest) {
    const auto = LOOKS[look].auto ?? [100];
    return { low: low ?? 0, high: high ?? auto.find((top) => largest <= top) ?? largest };
}

// Where the value is on the scale, 0 to 1. Also right for sensors that count backwards.
export function shareOf(value, { low, high }) {
    return high === low ? 0 : Math.max(0, Math.min(1, (value - low) / (high - low)));
}

const DIRECTIONS = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'];

export function directionOf(degrees) {
    return DIRECTIONS[((Math.round(degrees / 45) % 8) + 8) % 8];
}

// Seen from above, with the wheel on top of the servo.
export function turningOf(speed) {
    return speed === 0 ? 'Stopped' : speed > 0 ? 'Turning left' : 'Turning right';
}

export function wordOf(look, share, value, ends) {
    if (LOOKS[look].line) return wordOfLine(seen(value, ends));
    if (look === 'compass') return directionOf(value);
    if (look === 'servo') return { 0: 'At the start', 90: 'In the middle', 180: 'At the end' }[value] ?? '';
    if (look === 'spin') return turningOf(value);
    if (look === 'heart') return value > 0 ? 'Beats a minute' : 'No heartbeat found';
    const words = LOOKS[look].words;
    if (!words) return '';
    if (words.length === 2) return words[share >= 0.5 ? 1 : 0];
    return words[share < 0.25 ? 0 : share > 0.75 ? 2 : 1];
}

// The unit of a card, and whether its number is turned into a percentage. A sensor on a pin gives
// 0 to 1023, which has no unit. Once the student has set both ends, the page can show how full or
// how wet it is. A unit the student typed always wins, and then the number stays as it is.
export function measureOf(look, { low = null, high = null, unit = null } = {}, largest = 0) {
    if (LOOKS[look].line) return { unit: '', percent: false };
    const pin = LOOKS[look].auto === ANALOG || (look === 'humidity' && largest > 100);
    if (unit && !(pin && unit === '%')) return { unit, percent: false };
    if (!pin) return { unit: LOOKS[look].unit ?? '', percent: false };
    const percent = low !== null && high !== null && low !== high;
    return { unit: percent ? '%' : '', percent };
}

export function amountOf(value, measure, ends) {
    return measure.percent ? Math.round(shareOf(value, ends) * 100) : value;
}

// "28 °C" and "60 cm" have a space, "60%" and "45°" do not.
export function afterNumber(unit) {
    return ['', '%', '°'].includes(unit) ? unit : ` ${unit}`;
}

// The server accepts the same characters.
export function cleanUnit(text) {
    return text.replace(/[^\p{L}\p{M}\p{N} %°/·^.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 8).trim() || null;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOOKS, afterNumber, amountOf, cleanUnit, guessLook, measureOf, scaleOf, shareOf, wordOf, directionOf } from '../../public/js/looks.js';
import { SCENES } from '../../public/js/look-scenes.js';

const GUESSES = {
    soil: ['Soil', 'soil moisture', 'SOIL MOSTURE', 'Tanah', 'kelembapan tanah', 'My plant', 'pokok bunga', 'soilmoisture1', 'Mositure soil'],
    water: ['Water level', 'WATER', 'Air', 'Paras air', 'tangki 2', 'Tank', 'Banjir', 'water_level'],
    temperature: ['Temp', 'Suhu bilik', 'Temprature', 'roomtemp', 'Suhu tanah', 'soil temp', 'Room temperature', 'DHT11', 'Air temp', 'water temp'],
    humidity: ['Humid', 'Humidity', 'humidty', 'Kelembapan', 'kelembapan udara', 'Lembap', 'Air humidity'],
    distance: ['Distance', 'distnce', 'Jarak', 'Ultrasonic', 'ultrasonik', 'Sonar cm', 'cm'],
    infrared: ['Infra red', 'infrared', 'IR', 'IR sensor 2', 'Halangan', 'Obstacle'],
    lines: ['Line sensors'],
    motion: ['Motion', 'PIR', 'Pergerakan'],
    smoke: ['Smoke', 'Gas', 'MQ-2', 'MQ135', 'Asap', 'Air quality', 'Kualiti udara'],
    rain: ['Rain', 'Hujan'],
    light: ['Light', 'LDR', 'Cahaya'],
    heart: ['Heart rate', 'BPM', 'Nadi'],
    compass: ['Compass', 'Kompas', 'compas', 'Heading', 'Arah'],
    servo: ['Servo P1', 'Servo', 'servo 2', 'Water gate servo'],
    spin: ['Spin servo P2', 'Spin servo P16'],
    counter: ['Steps', 'Langkah', 'Lap count'],
    plain: ['My robot eye', 'abc', 'Right wheel', 'Speed', 'Fan', 'Chair', '42', 'Ali', 'Nadia', 'Train', 'battery level', 'sound level', 'level 2', 'Water pump', 'Tank game', 'Tempat 1', 'Air pressure', 'Reservoir'],
};

test('names in English and Malay, with small mistakes', () => {
    for (const [look, names] of Object.entries(GUESSES)) for (const name of names) assert.equal(guessLook(name), look, name);
});

// The names that the "show (sensor) value" block of the MakeCode extension sends.
test('every sensor in the extension gets its own picture', () => {
    const names = ['Soil moisture', 'Water level', 'Air temperature', 'Air humidity', 'Distance', 'Infrared', 'Motion', 'Gas and smoke', 'Rain', 'Light sensor', 'Heart rate', 'Counter'];
    assert.deepEqual(names.map(guessLook), ['soil', 'water', 'temperature', 'humidity', 'distance', 'infrared', 'motion', 'smoke', 'rain', 'light', 'heart', 'counter']);
    assert.ok(names.every((name) => name.length <= 16));
});

test('every look has a picture, and the server knows the same looks', () => {
    assert.deepEqual(Object.keys(SCENES).sort(), Object.keys(LOOKS).sort());
    const server = /LOOKS = \[(.+?)\]/s.exec(readFileSync(new URL('../../app/Models/Student.php', import.meta.url), 'utf8'))[1].match(/\w+/g);
    assert.deepEqual(server.sort(), Object.keys(LOOKS).sort());
});

test('the scale grows until the student sets it', () => {
    assert.deepEqual(scaleOf('water', {}, 60), { low: 0, high: 1023 });
    assert.deepEqual(scaleOf('humidity', {}, 60), { low: 0, high: 100 });
    assert.deepEqual(scaleOf('water', {}, 480), { low: 0, high: 1023 });
    assert.deepEqual(scaleOf('water', {}, 4000), { low: 0, high: 4000 });
    assert.deepEqual(scaleOf('infrared', {}, 1), { low: 0, high: 1 });
    assert.deepEqual(scaleOf('water', { low: 12, high: 610 }, 480), { low: 12, high: 610 });
});

test('also right for sensors that count backwards', () => {
    assert.equal(shareOf(800, { low: 800, high: 300 }), 0);
    assert.equal(shareOf(300, { low: 800, high: 300 }), 1);
    assert.equal(shareOf(550, { low: 800, high: 300 }), 0.5);
    assert.equal(shareOf(900, { low: 800, high: 300 }), 0);
    assert.equal(shareOf(5, { low: 5, high: 5 }), 0);
});

test('words for the value', () => {
    assert.equal(wordOf('water', 0.1), 'Empty');
    assert.equal(wordOf('water', 0.5), 'Half full');
    assert.equal(wordOf('soil', 0.9), 'Wet');
    assert.equal(wordOf('infrared', 1), 'Detected');
    assert.equal(wordOf('counter', 0.4, 12), '');
});

test('each kind of sensor has its unit', () => {
    const unit = (name, choice, largest) => measureOf(guessLook(name), choice, largest).unit;
    assert.deepEqual(['Air temperature', 'Air humidity', 'Distance', 'Heart rate', 'Motion', 'Counter', 'Water level'].map((name) => unit(name)), ['°C', '%', 'cm', 'bpm', '', '', '']);
    assert.equal(unit('Air humidity', {}, 700), '', 'a raw number is not a percentage');
    assert.equal(unit('Distance', { unit: 'inch' }), 'inch');
    assert.deepEqual(['°C', '%', '°', ''].map(afterNumber), [' °C', '%', '°', '']);
    assert.equal(cleanUnit('  <m³/s> '), 'm³/s');
    assert.equal(cleanUnit(' '), null);
});

test('a sensor on a pin becomes a percentage when both ends are set', () => {
    const ends = { low: 100, high: 500 };
    assert.deepEqual(measureOf('water', ends), { unit: '%', percent: true });
    assert.equal(amountOf(300, measureOf('water', ends), ends), 50);
    assert.equal(amountOf(900, measureOf('water', ends), ends), 100);
    assert.equal(measureOf('water', { low: 100 }).percent, false);
    assert.equal(measureOf('water', { low: 100, high: 100 }).percent, false);
    assert.deepEqual(measureOf('water', { ...ends, unit: 'cm' }), { unit: 'cm', percent: false });
    assert.equal(amountOf(300, measureOf('temperature', ends), ends), 300);
});

test('a direction has a name', () => {
    assert.deepEqual([0, 22, 23, 90, 225, 337, 338, 359, 360].map(directionOf), ['North', 'North', 'North-east', 'East', 'South-west', 'North-west', 'North', 'North', 'North']);
    assert.equal(measureOf('compass').unit, '°');
});

test('a servo has an angle, and one that spins has a speed', () => {
    assert.deepEqual([0, 45, 90, 180].map((angle) => wordOf('servo', 0, angle)), ['At the start', '', 'In the middle', 'At the end']);
    assert.deepEqual([-60, 0, 60].map((speed) => wordOf('spin', 0, speed)), ['Turning right', 'Stopped', 'Turning left']);
    assert.equal(shareOf(45, scaleOf('servo', {}, 45)), 0.25);
    assert.deepEqual([measureOf('servo'), measureOf('spin')], [{ unit: '°', percent: false }, { unit: '%', percent: false }]);
});

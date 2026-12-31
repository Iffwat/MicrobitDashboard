// Run with: node --test --test-force-exit tests/js/reading.test.js tests/js/recorder.test.js tests/js/history.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { breaks, linePoints, pressPoints, summary, timeTicks, allSensors, inUnits } from '../../public/js/history.js';

const at = (seconds, data) => ({ t: seconds * 1000, data });

test('a missing slot breaks the line', () => {
    const points = linePoints([at(0, { T: 1 }), at(9, { T: 2 }), at(20, { T: 3 })], 'T');
    assert.deepEqual(points.map((p) => p.y), [1, 2, null, 3]);
});

test('a thinned recording is not full of false breaks', () => {
    assert.equal(linePoints([at(0, { T: 1 }), at(15, { T: 2 }), at(30, { T: 3 })], 'T', 15000).length, 3);
});

test('a sensor that was added later starts where it starts', () => {
    assert.deepEqual(linePoints([at(0, { T: 1 }), at(5, { T: 1, M: 7 })], 'M'), [{ x: 5000, y: 7 }]);
});

test('only breaks of 15 seconds or more are mentioned', () => {
    const found = breaks([at(0, {}), at(10, {}), at(40, {}), at(45, {})]);
    assert.deepEqual(found, [{ from: 10000, to: 40000 }]);
});

test('finds the presses of each button', () => {
    const readings = [at(0, { B: 0 }), at(5, { B: 1 }), at(10, { B: 3 })];
    assert.deepEqual(pressPoints(readings, 1), [{ x: 5000, y: 1 }, { x: 10000, y: 1 }]);
    assert.deepEqual(pressPoints(readings, 2), [{ x: 10000, y: 0 }]);
});

test('sums up a sensor', () => {
    assert.deepEqual(summary([at(0, { P: -12 }), at(5, { P: 30 }), at(10, { P: 4 })], 'P'), { lowest: -12, highest: 30, latest: 4 });
    assert.equal(summary([at(0, { T: 1 })], 'P'), null);
});

test('time labels fall on round times', () => {
    const minute = 60000;
    assert.deepEqual(timeTicks(3 * minute, 63 * minute).map((t) => t / minute), [10, 20, 30, 40, 50, 60]);
});

test('the chart uses the units of the cards', () => {
    const readings = [{ t: 1, data: { T: 28, A: 512, C: 60 } }, { t: 2, data: { T: 28, C: 61 } }];
    const sensors = allSensors({ A: 'Water level', C: 'Distance' }, { A: { look: null, low: 0, high: 1024 } }, readings);
    assert.deepEqual([sensors['own-A'].unit, sensors['own-A'].max, sensors['own-C'].unit, sensors['own-C'].max], ['%', 100, ' cm', undefined]);
    assert.deepEqual(inUnits(readings, sensors).map(({ data }) => data), [{ T: 28, A: 50, C: 60 }, { T: 28, C: 61 }]);
});

test('the compass line does not cross the chart when it turns past north', () => {
    const readings = [350, 358, 4, 90].map((A, i) => ({ t: i * 5000, data: { A } }));
    assert.equal(allSensors({ A: 'Compass' })['own-A'].circle, true);
    assert.deepEqual(linePoints(readings, 'A', 5000, true).map(({ y }) => y), [350, 358, null, 4, 90]);
    assert.deepEqual(linePoints(readings, 'A', 5000).map(({ y }) => y), [350, 358, 4, 90]);
});

test('the chart shows where the line was, and nothing while it was lost', () => {
    const readings = [16, 4, 0, 1].map((A, i) => ({ t: i, data: { T: 28, A } }));
    const places = (looks) => inUnits(readings, allSensors({ A: 'Line sensors' }, looks, readings)).map(({ data }) => data.A);
    assert.deepEqual(places({}), [2, 0, undefined, -2]);
    assert.deepEqual(places({ A: { look: 'road', low: 1, high: 0 } }), [-0.5, 0, 0, 0.5]);
    assert.equal(allSensors({ A: 'Line sensors' })['own-A'].say(2), 'line far left');
});

test('servos have a fixed scale, unless a value does not fit on it', () => {
    const at = (value) => [{ t: 0, data: { A: value, C: value } }];
    const { 'own-A': servo, 'own-C': spin } = allSensors({ A: 'Servo P1', C: 'Spin servo P2' }, {}, at(45));
    assert.deepEqual([servo.min, servo.max, servo.unit], [0, 180, '°']);
    assert.deepEqual([60, 0, -100].map(spin.say), ['turning left at 60%', 'stopped', 'turning right at 100%']);
    assert.equal(allSensors({ A: 'Servo P1' }, {}, at(270))['own-A'].max, undefined);
});

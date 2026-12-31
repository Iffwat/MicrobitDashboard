import test from 'node:test';
import assert from 'node:assert/strict';
import { OwnSensors } from '../../public/js/own-sensors.js';
import { allSensors, roomFor } from '../../public/js/history.js';
import { parseLine } from '../../public/js/reading.js';

test('reads names and decimals', () => {
    assert.deepEqual(parseLine('W=Soil moisture\r'), { name: { letter: 'W', label: 'Soil moisture' } });
    assert.deepEqual(parseLine('9,T28,W-3.75').data, { T: 28, W: -3.75 });
});

test('a change between two readings', () => {
    assert.deepEqual(parseLine('U4\r'), { live: { U: 4 } });
    assert.deepEqual(parseLine('M-50'), { live: { M: -50 } });
    assert.equal(parseLine('U'), null);
    assert.equal(parseLine('M-'), null);
});

test('a new program on the board does not mix up two names', () => {
    const own = new OwnSensors();
    own.learn('W', 'Soil');
    assert.deepEqual(own.translate({ T: 28, W: 40 }), { T: 28, A: 40 });
    own.forgetBoard();
    assert.deepEqual(own.translate({ W: 5 }), {});
    own.learn('W', 'Steps');
    assert.deepEqual(own.translate({ W: 5 }), { C: 5 });
    own.learn('X', 'soil');
    assert.deepEqual(own.translate({ X: 41 }), { A: 41 });
    assert.deepEqual(own.names, { A: 'Soil', C: 'Steps' });
});

test('a servo of the board does not mix up with a letter of the student', () => {
    const own = new OwnSensors({ A: 'Soil', M: 'Steps' });
    assert.equal(own.learn('M', 'Servo P1').letter, 'C');
    assert.deepEqual(own.translate({ T: 28, M: 90 }), { T: 28, C: 90 });
});

test('names are cleaned, and there is a limit', () => {
    const own = new OwnSensors();
    assert.equal(own.learn('W', '=<b>Soil</b>  %').label, 'bSoil/b %');
    assert.equal(own.learn('W', '***'), null);
    assert.equal(own.learn('T', 'Mine'), null);
    for (let n = 0; n < 19; n++) assert.ok(own.learn('W', `Name ${n}`));
    assert.equal(own.learn('W', 'One more'), null);
});

test('own values get a chart with room around them', () => {
    assert.equal(allSensors({ A: 'Soil' })['own-A'].label, 'Soil');
    assert.deepEqual(roomFor({ lowest: 0, highest: 1000 }), { min: -100, max: 1100 });
    assert.deepEqual(roomFor({ lowest: 5, highest: 5 }), { min: 4, max: 6 });
});

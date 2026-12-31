import test from 'node:test';
import assert from 'node:assert/strict';
import { changeWords, contrast, heatOf, lightLook } from '../../public/js/card-effects.js';

test('fire and ice follow the change since the start', () => {
    assert.equal(heatOf(28, 28), 0);
    assert.equal(heatOf(29, 28), 0);        // the sensor often moves by 1 degree
    assert.ok(heatOf(30, 28) > 0.1 && heatOf(30, 28) < 0.3);
    assert.equal(heatOf(35, 28), 1);
    assert.ok(heatOf(26, 28) < -0.1);
    assert.equal(heatOf(20, 28), -1);
});

test('real heat and cold show even when nothing changed', () => {
    assert.equal(heatOf(46, 46), 1);
    assert.equal(heatOf(4, 4), -1);
    assert.equal(heatOf(20, 20), 0);
});

test('words for the change', () => {
    assert.equal(changeWords(31, 28), '3° warmer than at the start');
    assert.equal(changeWords(27, 28), '1° colder than at the start');
    assert.equal(changeWords(28, 28), 'Same as at the start');
});

test('the light card gets brighter with every step, and its words stay readable', () => {
    let before = 0;
    for (let level = 0; level <= 255; level++) {
        const { colour, darkWords } = lightLook(level);
        const brightness = contrast(colour, [0, 0, 0]);
        assert.ok(brightness >= before - 0.02, `level ${level}`);
        before = brightness;
        assert.ok(contrast(colour, darkWords ? [0, 0, 0] : [255, 255, 255]) >= 4.5, `level ${level}`);
    }
});

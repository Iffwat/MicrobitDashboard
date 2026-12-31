import test from 'node:test';
import assert from 'node:assert/strict';
import { barHeights, loudnessWord } from '../../public/js/sound-bars.js';

test('silence is flat, and louder is always higher', () => {
    assert.deepEqual(barHeights(0, 3), Array(15).fill(0));
    for (const time of [0, 0.4, 2.7, 91]) {
        const [quiet, loud] = [barHeights(60, time), barHeights(200, time)];
        quiet.forEach((height, i) => assert.ok(loud[i] > height));
    }
});

test('no bar is higher than the loudness, and the bars differ', () => {
    for (let time = 0; time < 20; time += 0.37) {
        const heights = barHeights(128, time);
        assert.ok(Math.max(...heights) <= 128 / 255 + 1e-9);
        assert.ok(Math.min(...heights) >= 0.45 * 128 / 255 - 1e-9);
        assert.ok(new Set(heights.map((height) => height.toFixed(3))).size > 5);
    }
    assert.ok(Math.max(...barHeights(9999, 1)) <= 1);
});

test('words for the loudness', () => {
    assert.deepEqual([0, 39, 40, 110, 190, 255].map(loudnessWord), ['Quiet', 'Quiet', 'Medium', 'Loud', 'Very loud', 'Very loud']);
});

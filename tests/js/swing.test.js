import test from 'node:test';
import assert from 'node:assert/strict';
import { Swing, shortWay } from '../../public/js/swing.js';

test('the short way round', () => {
    assert.deepEqual([[350, 10], [10, 350], [0, 180], [90, 90], [725, 10]].map(([from, to]) => shortWay(from, to)), [20, -20, -180, 0, 5]);
});

test('the needle goes past north, swings and comes to rest', () => {
    const swing = new Swing();
    swing.jump(350);
    let furthest = 0;
    let seconds = 0;
    do {
        swing.step(10, 1 / 30);
        furthest = Math.max(furthest, shortWay(350, swing.angle));
        seconds += 1 / 30;
    } while (!swing.still && seconds < 10);
    assert.ok(furthest > 22 && furthest < 32, `it went ${furthest} degrees`);
    assert.ok(seconds > 0.8 && seconds < 4, `it took ${seconds} seconds`);
    assert.equal(swing.angle, 10);
});

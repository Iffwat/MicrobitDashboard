import test from 'node:test';
import assert from 'node:assert/strict';
import { boardTurn, posture, turned as exactly } from '../../public/js/tilt.js';

const turned = (side, turn) => exactly(side, turn).map((n) => Math.round(n * 1000) / 1000 + 0);
const RIGHT = [1, 0, 0], LOGO = [0, 1, 0], FACE = [0, 0, 1];

test('a flat board lies face up with its logo away from the viewer', () => {
    const turn = boardTurn(0, 0);
    assert.deepEqual(turned(FACE, turn), [0, 1, 0]);
    assert.deepEqual(turned(LOGO, turn), [0, 0, -1]);
    assert.deepEqual(turned(RIGHT, turn), [1, 0, 0]);
});

test('each side goes down by the angle the micro:bit gives', () => {
    const heights = (pitch, roll, side) => Math.round(Math.asin(turned(side, boardTurn(pitch, roll))[1]) * 1800 / Math.PI) / 10;
    assert.equal(heights(0, 30, RIGHT), -30);
    assert.equal(heights(0, -45, RIGHT), 45);
    assert.equal(heights(30, 0, LOGO), 30);
    assert.equal(heights(-60, 0, LOGO), -60);
    assert.equal(heights(40, 25, LOGO), 40);
});

test('upright and upside down', () => {
    assert.deepEqual(turned(FACE, boardTurn(90, 0)), [0, 0, 1]);        // stands up, face to the viewer
    assert.deepEqual(turned(FACE, boardTurn(0, 180)), [0, -1, 0]);
    assert.deepEqual(turned(FACE, boardTurn(180, 180)), [0, -1, 0]);    // the micro:bit gives both when face down
    assert.deepEqual(turned(RIGHT, boardTurn(0, 90)), [0, -1, 0]);
});

test('words for the position', () => {
    assert.equal(posture(2, -3), 'Lying flat');
    assert.equal(posture(5, 40), 'Right side down');
    assert.equal(posture(-10, -60), 'Left side down');
    assert.equal(posture(70, 5), 'Logo end up');
    assert.equal(posture(-50, 0), 'Logo end down');
    assert.equal(posture(180, 180), 'Upside down');
});

test('sensor noise does not spin a board that lies upside down', () => {
    let turn = boardTurn(0, 0);
    for (let roll = 0; roll <= 180; roll += 10) turn = boardTurn(0, roll, turn);
    assert.deepEqual(turned(LOGO, turn), [0, 0, -1]);       // turned over its side, so the logo is still away
    for (const [pitch, roll] of [[178, 176], [-179, -177], [177, -178], [-178, 179], [180, 180]]) {
        turn = boardTurn(pitch, roll, turn);
        assert.ok(turned(LOGO, turn)[2] < -0.98);
        assert.ok(turned(FACE, turn)[1] < -0.99);
    }
});

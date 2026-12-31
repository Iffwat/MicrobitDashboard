import test from 'node:test';
import assert from 'node:assert/strict';
import { outputs, positionOf, seen, toNumber, wordOfLine } from '../../public/js/line.js';

const bits = (text) => [...text].map((bit) => bit === '1');

test('one number holds the five outputs', () => {
    assert.equal(outputs(4), '00100');
    assert.deepEqual(seen(16), bits('10000'));
    assert.deepEqual(seen(0b11011, { low: 1, high: 0 }), bits('00100'), 'this sensor gives 0 on the line');
    assert.equal(toNumber(bits('10001')), 17);
});

test('where the line is', () => {
    assert.deepEqual(['10000', '11000', '00100', '00110', '00001'].map((text) => positionOf(bits(text))), [-2, -1.5, 0, 0.5, 2]);
    assert.equal(positionOf(bits('00000')), null);
});

test('words for the line', () => {
    const words = { 10000: 'Line far left', 11000: 'Line far left', '01000': 'Line left', '01100': 'Line left', '00100': 'On the line', '01110': 'On the line', '00110': 'Line right', '00001': 'Line far right', '00000': 'No line found', 11111: 'Crossing line', 11110: 'Crossing line', 10001: 'Two lines', '01010': 'Two lines' };
    for (const [text, word] of Object.entries(words)) assert.equal(wordOfLine(bits(text)), word, text);
});

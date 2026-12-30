// Run with: node --test --test-force-exit tests/js/reading.test.js tests/js/recorder.test.js tests/js/history.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { LineJoiner, ReadingClock, parseLine } from '../../public/js/reading.js';

test('reads a full line', () => {
    assert.deepEqual(parseLine('123,T28,L120,S45,P-12,R5,B1\r'), { count: 123, data: { T: 28, L: 120, S: 45, P: -12, R: 5, B: 1 } });
});

test('keeps letters it does not know', () => {
    assert.equal(parseLine('5,T28,M640').data.M, 640);
});

test('reads the program version', () => {
    assert.deepEqual(parseLine('v2'), { version: 2 });
});

test('ignores lines that do not fit', () => {
    for (const line of ['', 'hello', '12', '12,28', '12,T', 'T28,L120']) assert.equal(parseLine(line), null);
});

test('joins a line that arrives in pieces', () => {
    const joiner = new LineJoiner();
    assert.deepEqual(joiner.add('1,T2'), []);
    assert.deepEqual(joiner.add('8,L9\r\n2,T'), ['1,T28,L9\r']);
    joiner.clear();
    assert.deepEqual(joiner.add('3,T28\n'), ['3,T28']);
});

test('gives waiting readings the time they were taken', () => {
    const clock = new ReadingClock();
    assert.equal(clock.place(10, 5000).takenAt, 5000);
    // 10 seconds of silence, then the waiting readings arrive together
    assert.equal(clock.place(11, 15000).takenAt, 5500);
    assert.equal(clock.place(12, 15040).takenAt, 6000);
});

test('ignores a reading sent twice and counts missing ones', () => {
    const clock = new ReadingClock();
    clock.place(1, 500);
    assert.equal(clock.place(1, 900), null);
    assert.equal(clock.place(5, 2500).missing, 3);
});

test('notices a restarted board', () => {
    const clock = new ReadingClock();
    clock.place(400, 200000);
    const place = clock.place(1, 210000);
    assert.equal(place.restarted, true);
    assert.equal(place.takenAt, 210000);
    assert.equal(place.missing, 0);
});

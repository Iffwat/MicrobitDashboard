// Run with: node --test --test-force-exit tests/js/reading.test.js tests/js/recorder.test.js tests/js/history.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { Outbox, Sender, SlotMaker } from '../../public/js/recorder.js';

const memory = () => {
    const kept = new Map();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
};
const reading = (n) => ({ taken_at: n * 5000, data: { T: n } });
const later = (ms) => new Promise((done) => setTimeout(done, ms));

test('keeps the newest reading of a slot and any button press in it', () => {
    const slots = new SlotMaker();
    assert.equal(slots.add(10000, { T: 28, B: 0 }), null);
    assert.equal(slots.add(11000, { T: 29, B: 1 }), null);
    assert.equal(slots.add(14500, { T: 30, B: 2 }), null);
    assert.deepEqual(slots.add(15000, { T: 31, B: 0 }), { taken_at: 14500, data: { T: 30, B: 3 } });
    assert.equal(slots.endsAt, 20000);
    assert.deepEqual(slots.finish(), { taken_at: 15000, data: { T: 31, B: 0 } });
    assert.equal(slots.finish(), null);
});

test('the waiting list survives a refresh and keeps one hour', () => {
    const store = memory();
    const outbox = new Outbox('a', store);
    for (let n = 0; n < 800; n++) outbox.add(reading(n));
    const again = new Outbox('a', store).all();
    assert.equal(again.length, 720);
    assert.equal(again.at(-1).data.T, 799);
    assert.equal(new Outbox('b', store).all().length, 0);
});

test('sends everything in batches of 100', async () => {
    const outbox = new Outbox('a', memory());
    for (let n = 0; n < 250; n++) outbox.add(reading(n));
    const sizes = [];
    let last;
    new Sender({ outbox, onChange: (s) => { last = s; }, post: async (b) => { sizes.push(b.length); return { status: 200, saved: b.length }; } }).start();
    await later(30);
    assert.deepEqual(sizes, [100, 100, 50]);
    assert.deepEqual(last, { state: 'saving', saved: 250, waiting: 0 });
});

test('keeps readings while the server cannot be reached, then sends them', async () => {
    const outbox = new Outbox('a', memory());
    outbox.add(reading(1));
    let online = false;
    let last;
    const sender = new Sender({ outbox, onChange: (s) => { last = s; }, post: async () => { if (!online) throw new Error('offline'); return { status: 200, saved: 1 }; } });
    sender.start();
    await later(20);
    assert.deepEqual(last, { state: 'offline', saved: 0, waiting: 1 });
    online = true;
    sender.now();
    await later(20);
    assert.deepEqual(last, { state: 'saving', saved: 1, waiting: 0 });
});

test('a server error keeps the readings, an ended workshop stops sending', async () => {
    const outbox = new Outbox('a', memory());
    outbox.add(reading(1));
    let status = 500;
    let last;
    const sender = new Sender({ outbox, onChange: (s) => { last = s; }, post: async () => ({ status }) });
    sender.start();
    await later(20);
    assert.equal(last.waiting, 1);
    status = 410;
    sender.now();
    await later(20);
    assert.equal(last.state, 'ended');
    assert.equal(sender.stopped, true);
});

test('after a delete nothing old waits, and the count starts again', async () => {
    const outbox = new Outbox('a', memory());
    for (let n = 0; n < 3; n++) outbox.add(reading(n));
    let last;
    let total = 3;
    const sender = new Sender({ outbox, saved: 40, onChange: (s) => { last = s; }, post: async (b) => ({ status: 200, saved: b.length, total }) });
    outbox.add(reading(4));
    sender.forget();
    assert.deepEqual(last, { state: 'saving', saved: 0, waiting: 0 });
    total = 1;
    outbox.add(reading(5));
    sender.nudge();
    await later(20);
    assert.deepEqual(last, { state: 'saving', saved: 1, waiting: 0 });
});

// Turns live readings into one saved reading for every 5 seconds, and gets them to the server.
// No page code here, so these rules can be tested on their own.

export const SLOT_MS = 5000;
const KEEP = 720;                   // one hour of saved readings
const SEND_AT_ONCE = 100;           // the server's limit
const SEND_EVERY_MS = 5000;
const SLOWEST_RETRY_MS = 30000;

// Collects the readings of one 5-second slot. The newest value wins, except for buttons,
// which count as pressed if they were pressed at any moment in the slot.
export class SlotMaker {
    #slot = null;
    #reading = null;

    // Returns the finished reading when a new slot begins, otherwise null.
    add(takenAt, data) {
        const slot = Math.floor(takenAt / SLOT_MS);
        const finished = this.#slot !== null && slot !== this.#slot ? this.finish() : null;
        const before = this.#reading?.data;
        const joined = { ...before, ...data };
        if (before?.B || data.B) joined.B = (before?.B ?? 0) | (data.B ?? 0);
        this.#slot = slot;
        this.#reading = { taken_at: Math.round(takenAt), data: joined };
        return finished;
    }

    finish() {
        const reading = this.#reading;
        this.#slot = null;
        this.#reading = null;
        return reading;
    }

    // The time at which the current slot is over, or null when it is empty.
    get endsAt() {
        return this.#slot === null ? null : (this.#slot + 1) * SLOT_MS;
    }
}

// The waiting list. It is kept in the browser, so a refresh or a lost connection loses nothing.
export class Outbox {
    #key;
    #store;

    constructor(key, store = globalThis.localStorage) {
        this.#key = key;
        this.#store = store;
    }

    all() {
        try {
            const list = JSON.parse(this.#store.getItem(this.#key));
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    }

    add(reading) {
        this.#save([...this.all(), reading].slice(-KEEP));
    }

    remove(readings) {
        const sent = new Set(readings.map((reading) => reading.taken_at));
        this.#save(this.all().filter((reading) => !sent.has(reading.taken_at)));
    }

    clear() {
        this.#save([]);
    }

    #save(list) {
        this.#store.setItem(this.#key, JSON.stringify(list));
    }
}

// Sends the waiting list. Reports through onChange({ state, saved, waiting }), where state is
// saving, offline, ended or left (this browser no longer belongs to a student).
export class Sender {
    #outbox;
    #post;
    #onChange;
    #saved;
    #state = 'saving';
    #busy = false;
    #waitMs = SEND_EVERY_MS;
    #timer = null;

    constructor({ outbox, post, onChange, saved = 0 }) {
        this.#outbox = outbox;
        this.#post = post;
        this.#onChange = onChange;
        this.#saved = saved;
    }

    get stopped() {
        return this.#state === 'ended' || this.#state === 'left';
    }

    start() {
        this.#report();
        this.#plan(0);
    }

    // Called when the browser says the internet is back.
    now() {
        this.#waitMs = SEND_EVERY_MS;
        if (!this.stopped && !this.#busy) this.#plan(0);
    }

    // A new reading is waiting. While the server cannot be reached, the slower retry stays in charge.
    nudge() {
        if (this.#state === 'saving' && !this.#busy) this.#plan(0);
    }

    // The recording was deleted, so nothing that waits belongs to it any more.
    forget() {
        this.#outbox.clear();
        this.#saved = 0;
        this.#report();
    }

    #plan(ms) {
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => this.#send(), ms);
    }

    async #send() {
        this.#busy = true;
        try {
            for (;;) {
                const batch = this.#outbox.all().slice(0, SEND_AT_ONCE);
                if (batch.length === 0) break;
                const { status, saved, total } = await this.#post(batch);

                if (status === 410) this.#state = 'ended';
                else if (status === 401) this.#state = 'left';
                else if (status === 200 || status === 422) {
                    // 422 means the server can never accept this batch, so it must not block the rest.
                    this.#outbox.remove(batch);
                    this.#saved = total ?? this.#saved + (saved ?? 0);     // the total is right after a delete too
                    this.#state = 'saving';
                    this.#waitMs = SEND_EVERY_MS;
                    this.#report();
                    continue;
                } else throw new Error(`The server answered ${status}`);
                break;
            }
        } catch {
            this.#state = 'offline';
            this.#waitMs = Math.min(this.#waitMs * 2, SLOWEST_RETRY_MS);
        }
        this.#busy = false;

        if (this.stopped) this.#outbox.clear();
        else this.#plan(this.#waitMs);
        this.#report();
    }

    #report() {
        this.#onChange({ state: this.#state, saved: this.#saved, waiting: this.#outbox.all().length });
    }
}

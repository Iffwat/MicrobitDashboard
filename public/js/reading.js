// Turns the text a micro:bit sends into readings. No Bluetooth and no page code here,
// so these rules can be tested on their own.

export const STEP_MS = 500;        // the board takes a reading every half second

// "123,T28,L120,S45,P-12,R5,B1" becomes { count: 123, data: { T: 28, L: 120, ... } }.
// Letters this page does not know are kept, so a newer program still works.
// "W=Soil" becomes { name: { letter: 'W', label: 'Soil' } }: a value the student named.
export function parseLine(line) {
    const text = line.trim();
    if (/^v\d+$/.test(text)) return { version: Number(text.slice(1)) };
    const name = /^([A-Z])=(.+)$/.exec(text);
    if (name) return { name: { letter: name[1], label: name[2] } };
    // "U4" or "M-50" is a change that cannot wait for the next reading. It is shown, but not saved.
    const live = /^([A-Z])(-?\d+)$/.exec(text);
    if (live) return { live: { [live[1]]: Number(live[2]) } };
    if (!/^\d+(,[A-Z]-?\d+(\.\d+)?)+$/.test(text)) return null;

    const [count, ...parts] = text.split(',');
    const data = {};
    for (const part of parts) data[part[0]] = Number(part.slice(1));
    return { count: Number(count), data };
}

// Bluetooth delivers 20 bytes at a time, so one line can arrive in pieces.
export class LineJoiner {
    #rest = '';

    add(text) {
        const lines = (this.#rest + text).split('\n');
        this.#rest = lines.pop();
        return lines.filter((line) => line.trim() !== '');
    }

    clear() {
        this.#rest = '';
    }
}

// Works out when each reading was taken. The board's counter goes up every half second,
// so readings that waited on the board get their real time, not their arrival time.
export class ReadingClock {
    #start = null;      // the moment the counter was 0, by this computer's clock
    #last = null;

    // Returns null for a reading that already arrived.
    place(count, now) {
        if (count === this.#last) return null;

        const restarted = this.#last !== null && count < this.#last;
        const missing = this.#last === null || restarted ? 0 : count - this.#last - 1;
        const start = now - count * STEP_MS;

        this.#start = this.#start === null || restarted ? start : Math.min(this.#start, start);
        this.#last = count;
        return { takenAt: this.#start + count * STEP_MS, restarted, missing };
    }
}

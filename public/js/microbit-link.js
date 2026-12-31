// Keeps one micro:bit connected over Bluetooth and reports what happens as events:
//   state    { state, name }       state is idle, connecting, connected or lost
//   reading  { count, data, takenAt, restarted, missing }
//   name     { letter, label }     the student's own value on this board
//   live     { U: 4 }             a change between two readings, only to show
//   restart                        a board was chosen, so earlier names no longer count
//   problem  { code, detail }      code is no-board, search-failed, wrong-program or connect-failed

import { LineJoiner, ReadingClock, parseLine } from './reading.js';

const UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const RETRY_MS = 3000;
const BAD_LINES = 3;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export class MicrobitLink extends EventTarget {
    #device = null;
    #output = null;
    #state = 'idle';
    #joiner = new LineJoiner();
    #decoder = new TextDecoder();
    #clock = new ReadingClock();
    #version = null;
    #started = false;       // true once this board has sent a reading
    #badLines = 0;

    static get supported() {
        return Boolean(globalThis.navigator?.bluetooth);
    }

    get state() {
        return this.#state;
    }

    // "BBC micro:bit [vopet]" becomes "vopet", the name that scrolls across the LEDs.
    get name() {
        const name = this.#device?.name ?? '';
        return /\[(.+)\]/.exec(name)?.[1] ?? name;
    }

    // Must be called from a click: the browser shows its own list of boards.
    async connect() {
        if (this.#state !== 'idle') return;

        let picked;
        try {
            picked = await navigator.bluetooth.requestDevice({
                filters: [{ namePrefix: 'BBC micro:bit' }],
                optionalServices: [UART_SERVICE],
            });
        } catch (error) {
            this.#problem(error.name === 'NotFoundError' ? 'no-board' : 'search-failed', error.message);
            return;
        }

        this.#device?.removeEventListener('gattserverdisconnected', this.#onDrop);
        this.#device = picked;
        this.#device.addEventListener('gattserverdisconnected', this.#onDrop);
        this.#clock = new ReadingClock();
        this.#version = null;
        this.#started = false;
        this.#send('restart');
        this.#setState('connecting');

        try {
            await this.#open();
        } catch (error) {
            if (this.#state !== 'connecting') return;
            this.disconnect();
            this.#problem(error.name === 'NotFoundError' ? 'wrong-program' : 'connect-failed', error.message);
        }
    }

    disconnect() {
        this.#setState('idle');
        this.#device?.gatt.disconnect();
    }

    async #open() {
        const server = await this.#device.gatt.connect();
        const service = await server.getPrimaryService(UART_SERVICE);
        const channels = await service.getCharacteristics();
        const output = channels.find((c) => c.properties.indicate || c.properties.notify);
        const input = channels.find((c) => c.properties.write);
        if (!output || !input) throw new DOMException('The micro:bit has no message channel.', 'NotFoundError');

        this.#output?.removeEventListener('characteristicvaluechanged', this.#onData);
        this.#output = output;
        this.#joiner.clear();
        this.#decoder = new TextDecoder();      // a letter such as é can arrive in two pieces
        this.#badLines = 0;
        output.addEventListener('characteristicvaluechanged', this.#onData);
        await output.startNotifications();

        // "new" starts fresh. "go" asks for the readings that waited during a lost connection.
        const word = this.#started ? 'go' : 'new';
        await input.writeValueWithResponse(new TextEncoder().encode(`${word}\n`));

        if (this.#state === 'idle') this.#device.gatt.disconnect();      // stopped while connecting
        else this.#setState('connected');
    }

    #onDrop = async () => {
        if (this.#state !== 'connected') return;
        this.#setState('lost');
        while (this.#state === 'lost') {
            try {
                await this.#open();
            } catch {
                await wait(RETRY_MS);
            }
        }
    };

    #onData = (event) => {
        for (const line of this.#joiner.add(this.#decoder.decode(event.target.value, { stream: true }))) this.#read(line);
    };

    #read(line) {
        const message = parseLine(line);
        if (message?.version) {
            this.#version = message.version;
            return;
        }
        if (message?.name && this.#version !== null) {
            this.#send('name', message.name);
            return;
        }
        if (message?.live && this.#version !== null) {
            this.#send('live', message.live);
            return;
        }
        if (!message || this.#version === null) {
            this.#badLines += 1;
            if (this.#badLines === BAD_LINES && !this.#started) {
                this.disconnect();
                this.#problem('wrong-program', line);
            }
            return;
        }

        const place = this.#clock.place(message.count, Date.now());
        if (!place) return;
        this.#started = true;
        this.#send('reading', { ...message, ...place });
    }

    #setState(state) {
        if (state === this.#state) return;
        this.#state = state;
        this.#send('state', { state, name: this.name });
    }

    #problem(code, detail) {
        this.#send('problem', { code, detail });
    }

    #send(type, detail) {
        this.dispatchEvent(new CustomEvent(type, { detail }));
    }
}

// The card of a value the student named: its number, a picture that follows it, and the button
// to choose another picture.

import { outputs, positionOf, seen, toNumber } from './line.js';
import { LOOKS, amountOf, guessLook, measureOf, scaleOf, shareOf, wordOf } from './looks.js';
import { SCENES } from './look-scenes.js';
import { Swing } from './swing.js';

const FRAME_MS = 32;        // 30 pictures a second are enough here

const make = (name, className, text = '') => {
    const part = document.createElement(name);
    part.className = className;
    part.textContent = text;
    return part;
};

export class OwnCard {
    element = make('div', 'card own');
    letter;
    label;
    value = null;
    #choice;                    // { look, low, high, unit }, each null until the student sets it
    #number = make('div', 'value', '--');
    #word = make('span', 'look-word');
    #button = make('button', 'look-button');
    #canvas = make('canvas', 'dance');
    #pen = this.#canvas.getContext('2d');
    #largest = 0;
    #share = 0;
    #swing = new Swing();       // for a compass
    #speed = 0;                 // for a spinning servo, in turns a second
    #time = Math.random() * 10;
    #live = false;
    #frame = null;
    #last = 0;
    #still = matchMedia('(prefers-reduced-motion: reduce)');

    constructor({ letter, label, choice, onChange }) {
        this.letter = letter;
        this.label = label;
        this.#choice = { look: null, low: null, high: null, unit: null, ...choice };
        this.element.dataset.own = letter;
        this.#canvas.setAttribute('aria-hidden', 'true');
        this.#button.type = 'button';
        this.#button.addEventListener('click', () => onChange(this));
        const foot = make('div', 'own-foot');
        foot.append(this.#word, this.#button);
        this.element.append(this.#canvas, make('h3', '', label), this.#number, foot);
        new ResizeObserver(() => {
            const sharp = Math.min(window.devicePixelRatio, 2);
            this.#canvas.width = this.element.offsetWidth * sharp;
            this.#canvas.height = this.element.offsetHeight * sharp;
            this.#pen.setTransform(sharp, 0, 0, sharp, 0, 0);
            this.#wake();
        }).observe(this.element);
        this.#dress();
    }

    get live() {
        return this.#live;
    }

    get number() {
        return this.#number;
    }

    get choice() {
        return { ...this.#choice };
    }

    get look() {
        return this.#choice.look ?? guessLook(this.label);
    }

    get scale() {
        return scaleOf(this.look, this.#choice, this.#largest);
    }

    get largest() {
        return this.#largest;
    }

    get measure() {
        return measureOf(this.look, this.#choice, this.#largest);
    }

    // What the card says: the number in its unit.
    get amount() {
        return LOOKS[this.look].line ? outputs(this.value) : amountOf(this.value, this.measure, this.#choice);
    }

    choose(change) {
        Object.assign(this.#choice, change);
        this.#dress();
    }

    show(value) {
        this.value = value;
        this.#largest = Math.max(this.#largest, value);
        this.#live = true;
        this.#dress();
    }

    rest() {
        this.#live = false;
        this.#wake();
    }

    #dress() {
        this.element.dataset.look = this.look;
        const length = String(this.amount).length + Math.max(0, this.measure.unit.length - 3) / 2;
        this.#number.dataset.size = length > 6 ? 'small' : length > 4 ? 'medium' : 'normal';
        // Until the page knows what empty and full mean, the button asks for it.
        const waiting = this.look === 'compass' && this.value === null;
        const ready = !(LOOKS[this.look].words || LOOKS[this.look].line) || (this.#choice.low !== null && this.#choice.high !== null);
        const text = ready ? 'Change look' : 'Set up';
        if (this.#button.textContent !== text) {
            this.#button.textContent = text;
            this.#button.setAttribute('aria-label', `${text}: ${this.label}`);
        }
        this.#button.hidden = waiting;
        this.#word.textContent = waiting ? 'Tilt your micro:bit until all its lights are on.' : this.value === null ? '' : wordOf(this.look, shareOf(this.value, this.scale), this.value, this.#choice);
        this.#wake();
    }

    #wake() {
        if (this.#frame) return;
        this.#last = performance.now();
        this.#frame = requestAnimationFrame((now) => this.#draw(now));
    }

    // Both move the picture towards the value, and tell whether it is there.
    #slide(still, passed) {
        let goal = this.value === null ? 0 : shareOf(this.value, this.scale);
        if (LOOKS[this.look].line) {
            const place = positionOf(seen(this.value ?? 0, this.#choice));
            goal = place === null ? this.#share : (place + 2) / 4;      // a lost line stays where it was
        }
        this.#share += (goal - this.#share) * (still ? 1 : 1 - Math.exp(-passed / 220));
        if (Math.abs(goal - this.#share) < 0.004) this.#share = goal;
        return this.#share === goal;
    }

    #turn(still, passed) {
        const goal = this.value ?? 0;
        if (still) this.#swing.jump(goal);
        else this.#swing.step(goal, Math.max(0, passed) / 1000);
        this.#share = this.#swing.angle / 360;
        return this.#swing.still;
    }

    // A spinning servo has no place to arrive at: it turns until its speed is 0.
    #spin(still, passed) {
        const goal = this.#live ? Math.max(-1, Math.min(1, (this.value ?? 0) / 100)) : 0;
        this.#speed += (goal - this.#speed) * (still ? 1 : 1 - Math.exp(-passed / 180));
        if (Math.abs(goal - this.#speed) < 0.01) this.#speed = goal;
        if (!still) this.#share = (this.#share + this.#speed * Math.min(0.1, passed / 1000)) % 1;
        return this.#speed === 0;
    }

    #draw(now) {
        const passed = now - this.#last;
        if (passed < FRAME_MS && passed > 0) {
            this.#frame = requestAnimationFrame((next) => this.#draw(next));
            return;
        }
        this.#last = now;
        const still = this.#still.matches;
        if (!still) this.#time += Math.min(0.1, passed / 1000);
        const { circle, spins } = LOOKS[this.look];
        const arrived = circle ? this.#turn(still, passed) : spins ? this.#spin(still, passed) : this.#slide(still, passed);

        const [wide, high] = [this.element.offsetWidth, this.element.offsetHeight];
        this.#pen.clearRect(0, 0, wide, high);
        this.#pen.save();
        this.#pen.globalAlpha = 1;
        SCENES[this.look](this.#pen, wide, high, this.#share, this.#time, LOOKS[this.look].line ? toNumber(this.value === null ? [] : seen(this.value, this.#choice)) : this.value ?? 0);
        this.#pen.restore();

        const moves = !still && this.element.isConnected && (!arrived || (this.#live && !LOOKS[this.look].calm));
        this.#frame = moves ? requestAnimationFrame((next) => this.#draw(next)) : null;
    }
}

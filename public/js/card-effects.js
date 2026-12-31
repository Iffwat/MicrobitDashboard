// The cards show what they measure: the temperature card burns or freezes, and the light card
// is as bright as the light around the micro:bit.

import { frost, Flames, Snow } from './fire-and-ice.js';

const PART = [20, 43, 114];         // the normal colour of a card
const EMBER = [104, 24, 20];
const ICE = [22, 92, 146];
const GROW_MS = 700;                // how fast fire and ice grow and shrink
const MARGIN = 56;                  // the drawing reaches this far outside the card

// Rooms are rarely freezing, so the effect follows the change since the micro:bit connected:
// 2 degrees starts it, 7 degrees is full. Real heat and cold count as well.
// Returns -1 (frozen) to 1 (on fire).
export function heatOf(now, start) {
    const change = now - start;
    const fire = Math.max((change - 1) / 6, (now - 38) / 7);
    const ice = Math.max((-change - 1) / 6, (14 - now) / 9);
    const strength = fire >= ice ? fire : -ice;
    return Math.max(fire, ice) <= 0 ? 0 : Math.max(-1, Math.min(1, strength));
}

export function changeWords(now, start) {
    const change = now - start;
    if (change === 0) return 'Same as at the start';
    return `${Math.abs(change)}° ${change > 0 ? 'warmer' : 'colder'} than at the start`;
}

// The card's colour for a light level of 0 to 255, like the sky from night to sunrise to noon, and the colour of the words on it.
const LIGHT_STOPS = [[0, [2, 4, 12]], [45, PART], [95, [112, 74, 150]], [140, [232, 138, 118]], [190, [255, 212, 122]], [255, [255, 250, 226]]];

export function lightLook(level) {
    const value = Math.max(0, Math.min(255, level));
    const next = Math.max(1, LIGHT_STOPS.findIndex(([at]) => at >= value));
    const [[from, a], [to, b]] = [LIGHT_STOPS[next - 1], LIGHT_STOPS[next]];
    const colour = mix(a, b, (value - from) / (to - from));
    return { colour, darkWords: contrast(colour, [0, 0, 0]) > contrast(colour, [255, 255, 255]), glow: Math.max(0, (value - 90) / 165) };
}

export function contrast(a, b) {
    const shine = (colour) => colour.map((c) => c / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const [high, low] = [shine(a), shine(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
}

const mix = (a, b, share) => a.map((n, i) => Math.round(n + (b[i] - n) * share));
const css = (colour) => `rgb(${colour.join(' ')})`;

export class LightCard {
    #card;

    constructor(card) {
        this.#card = card;
    }

    show(level) {
        const { colour, darkWords, glow } = lightLook(level);
        this.#card.style.setProperty('--card', css(colour));
        this.#card.style.setProperty('--glow', glow.toFixed(2));
        this.#card.dataset.words = darkWords ? 'dark' : 'light';
    }

    rest() {
        this.#card.style.removeProperty('--card');
        this.#card.style.removeProperty('--glow');
        delete this.#card.dataset.words;
    }
}

export class HeatCard {
    #card;
    #note;
    #canvas = document.createElement('canvas');
    #pen = this.#canvas.getContext('2d');
    #flames = new Flames();
    #snow = new Snow();
    #start = null;
    #goal = 0;
    #heat = 0;
    #size = { wide: 0, high: 0 };
    #frame = null;
    #last = 0;
    #still = matchMedia('(prefers-reduced-motion: reduce)');

    constructor(card, note) {
        this.#card = card;
        this.#note = note;
        this.#canvas.className = 'effect';
        this.#canvas.setAttribute('aria-hidden', 'true');
        card.prepend(this.#canvas);
        new ResizeObserver(() => {
            this.#size = { wide: card.offsetWidth, high: card.offsetHeight };
            const sharp = Math.min(window.devicePixelRatio, 2);
            this.#canvas.width = (this.#size.wide + 2 * MARGIN) * sharp;
            this.#canvas.height = (this.#size.high + 2 * MARGIN) * sharp;
            this.#pen.setTransform(sharp, 0, 0, sharp, MARGIN * sharp, MARGIN * sharp);     // 0,0 is the corner of the card
            this.#wake();
        }).observe(card);
    }

    show(temperature) {
        this.#start ??= temperature;
        this.#note.textContent = changeWords(temperature, this.#start);
        this.#aim(heatOf(temperature, this.#start));
    }

    rest() {
        this.#aim(0);
    }

    // Another board was chosen, so the next reading is the new start.
    restart() {
        this.#start = null;
        this.#note.textContent = '';
        this.rest();
    }

    #aim(goal) {
        this.#goal = goal;
        this.#wake();
    }

    #wake() {
        if (this.#frame) return;
        this.#last = performance.now();
        this.#frame = requestAnimationFrame((now) => this.#draw(now));
    }

    // Draws only while there is fire or ice, so a normal card costs nothing.
    #draw(now) {
        const passed = Math.min(0.05, (now - this.#last) / 1000);
        this.#last = now;
        const still = this.#still.matches;
        this.#heat += (this.#goal - this.#heat) * (still ? 1 : 1 - Math.exp(-passed * 1000 / GROW_MS));
        if (Math.abs(this.#goal - this.#heat) < 0.004) this.#heat = this.#goal;

        const strength = Math.abs(this.#heat);
        const { wide, high } = this.#size;
        this.#card.style.setProperty('--card', css(mix(PART, this.#heat > 0 ? EMBER : ICE, Math.min(1, strength * 1.3))));
        this.#card.dataset.heat = strength < 0.02 ? 'none' : this.#heat > 0 ? 'fire' : 'ice';
        this.#pen.clearRect(-MARGIN, -MARGIN, wide + 2 * MARGIN, high + 2 * MARGIN);

        const fire = Math.max(0, this.#heat);
        const ice = Math.max(0, -this.#heat);
        const burning = this.#flames.step(passed, fire, wide, high);
        if (burning) this.#flames.draw(this.#pen, wide, high, fire);
        if (ice > 0.02) {
            frost(this.#pen, wide, high, ice);
            this.#snow.step(passed, ice, wide, high);
            this.#snow.draw(this.#pen, ice);
        }
        const more = !still && (burning || strength > 0 || this.#goal !== 0);
        this.#frame = more ? requestAnimationFrame((next) => this.#draw(next)) : null;
    }
}

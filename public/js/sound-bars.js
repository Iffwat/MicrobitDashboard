// Dancing bars on the sound card. The micro:bit sends one loudness, so the height of all the bars
// together is real, and the dance between them is only for show.

const WORDS = 124;          // this much on the left is kept free for the number
const EDGE = 20;
const STEP = 11.5;          // from one bar to the next
const GAP = 3;
const RISE_MS = 60;         // jumps up at once, falls slowly, as on a music player
const FALL_MS = 420;
const BLOCK = 5;            // one light of a bar, and the space above it
const SPACE = 2;
const COLOURS = [[0.4, '#ff5a45'], [0.72, '#ff8b2d'], [1, '#f5c04a']];

// The height of each bar, 0 to 1. No bar is ever higher than the loudness.
export function barHeights(loudness, time, count = 15) {
    const share = Math.max(0, Math.min(1, loudness / 255));
    return Array.from({ length: count }, (_, i) => {
        const dance = Math.abs(Math.sin(time * (2.6 + (i * 7) % 5 * 0.7) + i * 1.9));
        return share * (0.45 + 0.55 * dance);
    });
}

export function loudnessWord(loudness) {
    if (loudness < 40) return 'Quiet';
    if (loudness < 110) return 'Medium';
    return loudness < 190 ? 'Loud' : 'Very loud';
}

export class SoundCard {
    #canvas = document.createElement('canvas');
    #pen = this.#canvas.getContext('2d');
    #card;
    #goal = 0;
    #loudness = 0;
    #time = 0;
    #last = 0;
    #frame = null;
    #still = matchMedia('(prefers-reduced-motion: reduce)');

    constructor(card) {
        this.#card = card;
        this.#canvas.className = 'dance';
        this.#canvas.setAttribute('aria-hidden', 'true');
        card.prepend(this.#canvas);
        new ResizeObserver(() => {
            const sharp = Math.min(window.devicePixelRatio, 2);
            this.#canvas.width = card.offsetWidth * sharp;
            this.#canvas.height = card.offsetHeight * sharp;
            this.#pen.setTransform(sharp, 0, 0, sharp, 0, 0);
            this.#wake();
        }).observe(card);
    }

    show(loudness) {
        this.#goal = loudness;
        this.#wake();
    }

    rest() {
        this.show(0);
    }

    #wake() {
        if (this.#frame) return;
        this.#last = performance.now();
        this.#frame = requestAnimationFrame((now) => this.#draw(now));
    }

    // Draws only while there is sound to show.
    #draw(now) {
        const passed = Math.min(50, now - this.#last);
        this.#last = now;
        this.#time += passed / 1000;
        const still = this.#still.matches;
        const speed = this.#goal > this.#loudness ? RISE_MS : FALL_MS;
        this.#loudness += (this.#goal - this.#loudness) * (still ? 1 : 1 - Math.exp(-passed / speed));
        if (Math.abs(this.#goal - this.#loudness) < 0.5) this.#loudness = this.#goal;
        this.#bars(barHeights(this.#loudness, still ? 0 : this.#time, Math.floor((this.#card.offsetWidth - WORDS - EDGE) / STEP)));
        this.#frame = !still && (this.#loudness > 0 || this.#goal > 0) ? requestAnimationFrame((next) => this.#draw(next)) : null;
    }

    #bars(heights) {
        const [wide, high] = [this.#card.offsetWidth, this.#card.offsetHeight];
        const pen = this.#pen;
        pen.clearRect(0, 0, wide, high);
        const blocks = Math.floor((high - 2 * EDGE) / (BLOCK + SPACE));
        heights.forEach((height, i) => {
            const lit = Math.max(1, Math.round(height * blocks));       // one light stays on in silence
            for (let n = 0; n < lit; n++) {
                pen.fillStyle = COLOURS.find(([upTo]) => (n + 1) / blocks <= upTo + 0.001)[1];
                pen.fillRect(wide - EDGE - (heights.length - i) * STEP + GAP, high - EDGE - (n + 1) * (BLOCK + SPACE) + SPACE, STEP - GAP, BLOCK);
            }
        });
    }
}

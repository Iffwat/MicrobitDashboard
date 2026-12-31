// The copper tracks from the board to each card. A short pulse runs along a track when the value
// on that card changes.

const SVG = 'http://www.w3.org/2000/svg';
const PULSE = 26;

export class Tracks {
    #bench;
    #stage;
    #svg;
    #lines = new Map();
    #still = matchMedia('(prefers-reduced-motion: reduce)');

    constructor(bench, stage) {
        this.#bench = bench;
        this.#stage = stage;
        this.#svg = document.createElementNS(SVG, 'svg');
        this.#svg.classList.add('tracks');
        this.#svg.setAttribute('aria-hidden', 'true');
        bench.prepend(this.#svg);
        const watch = new ResizeObserver(() => this.draw());
        watch.observe(bench);
        watch.observe(stage);
    }

    // Draws every track again. Called when the page changes size or a card is added.
    draw() {
        this.#svg.replaceChildren();
        this.#lines.clear();
        const origin = this.#bench.getBoundingClientRect();
        const stage = this.#stage.getBoundingClientRect();
        const cards = (place) => [...this.#bench.querySelectorAll(`${place} .card`)].map((card) => ({ card, box: card.getBoundingClientRect() }));
        const beside = cards('.column');
        const left = beside.filter(({ box }) => box.right <= stage.left);
        const right = beside.filter(({ box }) => box.left >= stage.right);
        // Only the first row, because a track to a second row would cross the cards above it. None on
        // a phone, where all the cards are stacked.
        const below = left.length ? cards('.own-cards').filter(({ box }, i, all) => box.top < all[0].box.bottom) : [];

        left.forEach(({ card, box }, i) => this.#side(card, stage.left - origin.left, box.right - origin.left, stage, box, origin, i, left.length));
        right.forEach(({ card, box }, i) => this.#side(card, stage.right - origin.left, box.left - origin.left, stage, box, origin, i, right.length));
        below.forEach(({ card, box }) => {
            const x = box.left + box.width / 2 - origin.left;
            const start = Math.min(stage.right - origin.left - 30, Math.max(stage.left - origin.left + 30, x));
            const [top, bottom] = [stage.bottom - origin.top, box.top - origin.top];
            const bend = Math.min(Math.abs(x - start), (bottom - top) / 2);
            const way = Math.sign(x - start);
            const middle = (top + bottom) / 2;
            this.#line(card, [[start, top], [start, middle - bend / 2], [start + way * bend, middle + bend / 2], [x, middle + bend / 2], [x, bottom]].filter((point, i) => i !== 3 || Math.abs(x - start) > bend));
        });
    }

    // From the edge of the stage to the middle of a card, with one 45 degree bend as on a real board.
    #side(card, from, to, stage, box, origin, i, count) {
        const y1 = stage.top - origin.top + stage.height * (0.5 + (i - (count - 1) / 2) * 0.16);
        const y2 = box.top - origin.top + box.height / 2;
        const way = Math.sign(to - from);
        const middle = (from + to) / 2;
        const bend = Math.min(Math.abs(y2 - y1), 14);
        const down = Math.sign(y2 - y1);
        this.#line(card, [[from, y1], [middle - way * bend / 2, y1], [middle, y1 + down * bend / 2], [middle, y2 - down * bend / 2], [middle + way * bend / 2, y2], [to, y2]]);
    }

    #line(card, points) {
        const path = `M${points.map((point) => point.map((n) => n.toFixed(1)).join(' ')).join('L')}`;
        const make = (name, attributes) => {
            const part = document.createElementNS(SVG, name);
            for (const [key, value] of Object.entries(attributes)) part.setAttribute(key, value);
            this.#svg.append(part);
            return part;
        };
        const track = make('path', { d: path, class: 'track' });
        const length = track.getTotalLength();
        const pulse = make('path', { d: path, class: 'pulse', 'stroke-dasharray': `${PULSE} ${length + PULSE}`, 'stroke-dashoffset': PULSE });
        for (const [x, y] of [points[0], points.at(-1)]) make('circle', { cx: x, cy: y, r: 5, class: 'pad-dot' });
        this.#lines.set(card, { pulse, length });
    }

    pulse(card) {
        const line = this.#lines.get(card);
        if (!line || this.#still.matches) return;
        line.pulse.animate([{ strokeDashoffset: PULSE }, { strokeDashoffset: -line.length }], { duration: 420, easing: 'ease-out' });
    }
}

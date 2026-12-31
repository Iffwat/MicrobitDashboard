// Draws the fire and the ice around a card. The corner of the card is at 0,0.

const CORNER = 10;

// ---------- Fire ----------

// Every flame is drawn three times: red, then orange, then a yellow heart.
const LAYERS = [['#e5342c', 1], ['#ff8b2d', 0.7], ['#ffdb66', 0.4]];
const TALLEST = 38;

export class Flames {
    #time = 0;
    #random = steadyRandom(11);
    #top = [];
    #sides = [];
    #sparks = Array.from({ length: 9 }, () => ({ at: this.#random(), start: this.#random(), sway: this.#random() * 6, speed: 0.7 + this.#random() * 0.6 }));
    #wide = 0;

    // Returns whether anything is burning.
    step(passed, strength, wide, high) {
        this.#time += passed;
        if (wide !== this.#wide) this.#place(wide, high);
        return strength > 0.02;
    }

    // Flames stand side by side on the top edge, and climb the two sides.
    #place(wide, high) {
        this.#wide = wide;
        const flame = () => ({ tall: 0.55 + this.#random() * 0.45, beat: 3.5 + this.#random() * 4, late: this.#random() * 7 });
        this.#top = [];
        for (let x = 13; x < wide - 10; x += 11 + this.#random() * 5) this.#top.push({ x, across: 21 + this.#random() * 10, ...flame() });
        this.#sides = [];
        for (let y = high - 4; y > 16; y -= 15 + this.#random() * 7) for (const side of [-1, 1]) this.#sides.push({ y, side, across: 13 + this.#random() * 5, ...flame() });
    }

    draw(pen, wide, high, strength) {
        const time = this.#time;
        const flicker = ({ tall, beat, late }) => tall * (0.74 + 0.18 * Math.sin(time * beat + late) + 0.12 * Math.sin(time * beat * 2.3 + late * 3));
        pen.save();
        // Only outside the card and on its rim, so the numbers stay easy to read.
        const area = new Path2D();
        area.rect(-60, -60, wide + 120, high + 120);
        area.roundRect(2, 2, wide - 4, high - 4, CORNER - 2);
        pen.clip(area, 'evenodd');
        for (const [colour, share] of LAYERS) {
            pen.fillStyle = colour;
            for (const flame of this.#sides) {
                // The higher the heat, the further up the sides it burns
                const reach = Math.min(1, Math.max(0, (strength * 1.5 - 0.15 - (1 - flame.y / high) * 0.5) * 2));
                const long = flicker(flame) * reach * 26 * share;
                if (long < 2) continue;
                const x = flame.side < 0 ? 2 : wide - 2;
                const out = flame.side * long * 0.42;
                const thick = flame.across * share * Math.min(1, reach + 0.3);
                pen.beginPath();
                pen.moveTo(x, flame.y + thick * 0.5);
                pen.quadraticCurveTo(x + out * 1.5, flame.y + thick * 0.2, x + out + flame.side * Math.sin(time * flame.beat + flame.late) * 1.5, flame.y - long);
                pen.quadraticCurveTo(x + out * 0.35, flame.y - thick * 0.55, x, flame.y - thick * 0.5);
                pen.fill();
            }
            for (const flame of this.#top) {
                const long = flicker(flame) * (0.2 + 0.8 * strength) * TALLEST * share;
                const half = flame.across * (0.55 + 0.45 * strength) * share / 2;
                const lean = Math.sin(time * flame.beat * 0.6 + flame.late) * 5 * share;
                pen.beginPath();
                pen.moveTo(flame.x - half, 4);
                pen.bezierCurveTo(flame.x - half * 1.25, -long * 0.42, flame.x + lean * 0.3 - half * 0.15, -long * 0.5, flame.x + lean, -long);
                pen.bezierCurveTo(flame.x + lean * 0.4 + half * 0.35, -long * 0.55, flame.x + half * 1.25, -long * 0.35, flame.x + half, 4);
                pen.fill();
            }
        }
        for (const { at, start, sway, speed } of this.#sparks.slice(0, Math.round(9 * strength))) {
            const age = (time * speed + start) % 1;
            pen.globalAlpha = 1 - age;
            pen.fillStyle = '#ffc04d';
            pen.beginPath();
            pen.arc(at * wide + Math.sin(sway + age * 6) * 5, -8 - age * 44, 1.8 - age * 0.8, 0, 7);
            pen.fill();
        }
        pen.restore();
        pen.save();
        pen.globalAlpha = Math.min(1, strength * 1.5);
        pen.strokeStyle = '#ff8b2d';
        pen.lineWidth = 2;
        pen.beginPath();
        pen.roundRect(1, 1, wide - 2, high - 2, CORNER);
        pen.stroke();
        pen.restore();
    }
}

// ---------- Ice ----------

// The same frost every time, so it grows in place and does not jump about.
function steadyRandom(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}

export function frost(pen, wide, high, strength) {
    const random = steadyRandom(7);
    pen.save();
    pen.lineCap = 'round';

    // Icicles under the card
    for (let x = 14; x < wide - 12;) {
        const across = 6 + random() * 8;
        const long = (5 + random() * 13) * strength;
        pen.beginPath();
        pen.moveTo(x, high - 1);
        pen.quadraticCurveTo(x + across * 0.42, high + long * 0.4, x + across / 2, high + long);
        pen.quadraticCurveTo(x + across * 0.58, high + long * 0.4, x + across, high - 1);
        pen.fillStyle = random() < 0.5 ? '#e4f5ff' : '#a9dcf8';
        pen.fill();
        x += across + random() * 9;
    }

    // A frozen rim, thick with snow on the top edge
    pen.strokeStyle = `rgba(226, 244, 255, ${0.35 + 0.6 * strength})`;
    pen.lineWidth = 1 + 2.5 * strength;
    pen.beginPath();
    pen.roundRect(1, 1, wide - 2, high - 2, CORNER);
    pen.stroke();
    pen.fillStyle = '#f2faff';
    pen.beginPath();
    pen.moveTo(6, 3);
    for (let x = 6; x < wide - 8;) {
        const step = Math.min(wide - 6 - x, 14 + random() * 20);
        pen.quadraticCurveTo(x + step / 2, 2 - (4 + random() * 9) * strength, x + step, 2);
        x += step;
    }
    pen.lineTo(wide - 6, 4);
    pen.fill();

    // Crystals grow in from the rim: long on the right, where there are no words
    pen.beginPath();
    pen.roundRect(0, 0, wide, high, CORNER);
    pen.clip();
    const crystals = [
        [wide, 0, 2.45, 62], [wide, 0, 2.95, 44], [wide, 0, 1.95, 46], [wide, high * 0.3, 3.0, 40], [wide, high * 0.52, 3.35, 46], [wide, high * 0.42, 2.75, 30],
        [wide, high, -2.5, 34], [wide * 0.78, 0, 1.5, 26], [wide * 0.62, 0, 1.75, 14], [0, high, -0.6, 30], [0, high * 0.5, 0.1, 15], [0, 0, 0.75, 20], [wide * 0.4, high, -1.5, 9], [wide * 0.7, high, -1.7, 10],
    ];
    for (const [x, y, way, long] of crystals) crystal(pen, x, y, way, long * Math.min(1, strength * 1.15), 0);
    pen.restore();
}

function crystal(pen, x, y, way, long, depth) {
    if (long < 3) return;
    const [endX, endY] = [x + Math.cos(way) * long, y + Math.sin(way) * long];
    pen.strokeStyle = `rgba(232, 247, 255, ${0.7 - depth * 0.18})`;
    pen.lineWidth = 1.8 - depth * 0.5;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(endX, endY);
    pen.stroke();
    if (depth === 2) return;
    for (const at of [0.3, 0.52, 0.74]) {
        for (const side of [-1.05, 1.05]) crystal(pen, x + Math.cos(way) * long * at, y + Math.sin(way) * long * at, way + side, long * (0.5 - at * 0.38), depth + 1);
    }
}

export class Snow {
    #flakes = [];

    step(passed, strength, wide, high) {
        const wanted = Math.round(12 * strength);
        while (this.#flakes.length < wanted) this.#flakes.push({ x: Math.random() * wide, y: Math.random() * high, size: 1.2 + Math.random() * 1.8, speed: 9 + Math.random() * 13, sway: Math.random() * 6 });
        this.#flakes.length = wanted;
        for (const flake of this.#flakes) {
            flake.sway += passed;
            flake.x += Math.sin(flake.sway) * 6 * passed;
            flake.y += flake.speed * passed;
            if (flake.y > high - 4) Object.assign(flake, { x: Math.random() * wide, y: 0 });
        }
    }

    draw(pen) {
        pen.fillStyle = 'rgba(240, 250, 255, .55)';
        for (const { x, y, size } of this.#flakes) {
            pen.beginPath();
            pen.arc(x, y, size, 0, 7);
            pen.fill();
        }
    }
}

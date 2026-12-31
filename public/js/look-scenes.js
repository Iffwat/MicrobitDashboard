// The picture behind a student's own card. Each one draws on a card of w by h, where `share` is
// the value from 0 to 1 and `time` is in seconds. The words are on the left and on the last 56
// pixels, so the pictures stay on the right or are dark enough to read white words on.

const PRINT = '#f4f7ff', RED = '#ff5a45', ORANGE = '#ff8b2d', GOLD = '#f5c04a', COPPER = '#3458bd', WELL = '#071236', OFF = '#2b3d78';
const FOOT = 56;

const circle = (g, x, y, r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
};
const block = (g, x, y, w, h, r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
};
// Places that look random but stay the same: 0 to 1.
const spread = (i) => (i * 0.618034) % 1;
const mix = (a, b, share) => `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * share)).join(' ')})`;

// The box of a servo from above, with the shaft at 0, 0, and the white arm on top of it.
const servoBody = (g) => {
    block(g, -46, -11, 76, 22, 4, '#1d4fb8');
    block(g, -36, -17, 56, 34, 5, '#2f6be0');
    for (const x of [-41, 25]) circle(g, x, 0, 2.6, WELL);
    circle(g, 0, 0, 15, '#2459c4');
};
const horn = (g, length) => {
    g.fillStyle = PRINT;
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(length - 5, -4.5);
    g.arc(length - 5, 0, 4.5, -Math.PI / 2, Math.PI / 2);
    g.lineTo(0, 9);
    g.arc(0, 0, 9, Math.PI / 2, Math.PI * 1.5);
    g.fill();
    g.shadowColor = 'transparent';
    for (let x = 16; x < length; x += 8) circle(g, x, 0, 1.6, '#8fa6ee');
    circle(g, 0, 0, 4, GOLD);
    circle(g, 0, 0, 1.6, '#7d5514');
};

export const SCENES = {
    water(g, w, h, share, time) {
        const top = h - share * (h - 8);
        const wave = share > 0.01 ? 4 : 0;
        for (const [colour, late, speed, lift] of [['#1a5690', 0, 1.5, 4], ['#1f69ae', 2, 2.2, 0]]) {
            g.fillStyle = colour;
            g.beginPath();
            g.moveTo(0, h);
            for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, top + Math.sin(x * 0.045 + time * speed + late) * wave - (wave ? lift : 0));
            g.lineTo(w + 6, h);
            g.fill();
        }
        for (let i = 0; i < 8; i++) {
            const rise = (time * 0.2 * (1 + (i % 3) * 0.4) + i * 0.37) % 1;
            const y = h - rise * (h - top);
            if (share > 0.08 && y > top + 9) circle(g, w * 0.55 + spread(i) * w * 0.4, y, 2 + (i % 3), 'rgba(220, 242, 255, .5)');
        }
    },

    soil(g, w, h, share, time) {
        const ground = h - FOOT;
        g.fillStyle = mix([138, 88, 46], [66, 40, 26], share);
        g.fillRect(0, ground, w, FOOT);
        if (share < 0.3) {
            g.strokeStyle = '#5e3a1e';
            g.lineWidth = 2;
            for (const x of [w * 0.55, w * 0.72, w * 0.93]) {
                g.beginPath();
                g.moveTo(x, ground);
                g.lineTo(x - 5, ground + 7);
                g.lineTo(x + 2, ground + 14);
                g.stroke();
            }
        }
        const x = w - 60;
        const tall = 34 + 46 * share;
        const droop = (1 - share) * 26;
        const colour = share < 0.25 ? '#c9a24a' : share < 0.5 ? '#9fc04e' : '#4fbf5b';
        const [tipX, tipY] = [x + droop + Math.sin(time * 1.3) * 2 * share, ground - tall + droop * 0.8];
        g.strokeStyle = colour;
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x, ground);
        g.quadraticCurveTo(x, ground - tall, tipX, tipY);
        g.stroke();
        for (const side of [-1, 1]) {
            g.save();
            g.translate(x + droop * 0.18, ground - tall * 0.5);
            g.rotate(side * (0.75 - share * 1.1));
            g.fillStyle = colour;
            g.beginPath();
            g.ellipse(side * 15, 0, 15, 6.5, 0, 0, 7);
            g.fill();
            g.restore();
        }
        if (share < 0.5) return;
        for (let i = 0; i < 5; i++) circle(g, tipX + Math.cos(i * 1.257 + time * 0.3) * 8, tipY + Math.sin(i * 1.257 + time * 0.3) * 8, 6, RED);
        circle(g, tipX, tipY, 5, GOLD);
    },

    temperature(g, w, h, share) {
        const [x, top, bulb] = [w - 50, 24, h - FOOT - 14];
        const colour = share < 0.5 ? mix([111, 190, 255], [255, 192, 74], share * 2) : mix([255, 192, 74], [255, 74, 52], share * 2 - 1);
        block(g, x - 11, top - 6, 22, bulb - top + 14, 11, WELL);
        circle(g, x, bulb, 19, WELL);
        circle(g, x, bulb, 13, colour);
        const tall = (bulb - top) * Math.max(0.03, share);
        block(g, x - 5, bulb - tall, 10, tall + 4, 5, colour);
        g.fillStyle = '#8fa6ee';
        for (let i = 0; i <= 4; i++) g.fillRect(x + 17, top + i * (bulb - 26 - top) / 4, i % 2 ? 7 : 12, 2);
    },

    humidity(g, w, h, share, time) {
        for (let i = 0; i < Math.round(share * 26); i++) {
            const fall = (time * 0.03 * (1 + (i % 4) * 0.5) + i * 0.41) % 1;
            circle(g, (i * 61) % w, fall * (h - FOOT + 6), 1.5 + (i % 3), 'rgba(150, 205, 255, .3)');
        }
        const [x, y] = [w - 54, (h - FOOT) / 2 + 20];
        const drop = new Path2D(`M${x} ${y - 52} C${x + 12} ${y - 28} ${x + 32} ${y - 12} ${x + 32} ${y + 6} A32 32 0 0 1 ${x - 32} ${y + 6} C${x - 32} ${y - 12} ${x - 12} ${y - 28} ${x} ${y - 52}Z`);
        g.fillStyle = WELL;
        g.fill(drop);
        g.save();
        g.clip(drop);
        g.fillStyle = '#58b4f5';
        g.beginPath();
        const top = y + 38 - share * 90;
        g.moveTo(x - 34, y + 40);
        for (let dx = -34; dx <= 34; dx += 4) g.lineTo(x + dx, top + Math.sin(dx * 0.12 + time * 2) * 2.5);
        g.lineTo(x + 34, y + 40);
        g.fill();
        g.restore();
        g.strokeStyle = '#a9d8ff';
        g.lineWidth = 3;
        g.stroke(drop);
    },

    distance(g, w, h, share, time) {
        const base = h - FOOT;
        const wall = 74 + share * (w - 74 - 40);
        g.fillStyle = '#0e2059';
        g.fillRect(0, base, w, FOOT);
        block(g, 18, base - 26, 34, 26, 4, COPPER);
        circle(g, 27, base - 14, 6, PRINT);
        circle(g, 43, base - 14, 6, PRINT);
        g.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
            const go = (time * 0.7 + i / 4) % 1;
            const x = 54 + go * (wall - 56);
            g.strokeStyle = `rgba(255, 213, 122, ${0.95 * (1 - go * 0.8)})`;
            g.beginPath();
            g.arc(x - 12, base - 14, 14, -0.7, 0.7);
            g.stroke();
        }
        block(g, wall, base - 40, 24, 40, 4, ORANGE);
        block(g, wall, base - 40, 7, 40, 3, '#ffb067');
    },

    infrared(g, w, h, share, time) {
        const base = h - FOOT;
        const seen = share;
        const thing = w - 64;
        g.fillStyle = '#0e2059';
        g.fillRect(0, base, w, FOOT);
        block(g, 18, base - 26, 30, 26, 4, WELL);
        circle(g, 33, base - 13, 7, RED);
        g.lineWidth = 4;
        g.lineCap = 'round';
        g.setLineDash([3, 11]);
        g.lineDashOffset = -time * 34;
        g.strokeStyle = RED;
        g.beginPath();
        g.moveTo(50, base - 13);
        g.lineTo(seen > 0.5 ? thing - 6 : w + 10, base - 13);
        g.stroke();
        g.setLineDash([]);
        if (seen < 0.03) return;
        g.globalAlpha = seen;
        block(g, thing, base - 58 * seen, 42, 58 * seen, 6, GOLD);
        circle(g, thing + 14, base - 36, 4, WELL);
        circle(g, thing + 28, base - 36, 4, WELL);
        g.globalAlpha = 1;
        const glow = 0.5 + 0.5 * Math.sin(time * 7);
        g.strokeStyle = `rgba(255, 90, 69, ${seen * glow})`;
        g.beginPath();
        g.arc(33, base - 13, 14, 0, 7);
        g.stroke();
    },

    // `value` has a 1 for each sensor that sees the line, OUT1 first.
    lines(g, w, h, share, time, value) {
        const y = h - FOOT - 23;
        block(g, 14, y - 20, w - 28, 40, 10, WELL);
        g.font = '600 14px Oxanium, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (let i = 0; i < 5; i++) {
            const on = value & (16 >> i);
            const x = 14 + (w - 28) * (i + 0.5) / 5;
            g.save();
            if (on) {
                g.shadowColor = RED;
                g.shadowBlur = 14;
            }
            circle(g, x, y, 14, on ? RED : OFF);
            g.restore();
            g.fillStyle = on ? '#2a0600' : '#b4c2ee';
            g.fillText(i + 1, x, y + 1);
        }
    },

    // What a driver on the robot would see: the line ahead, moving to the side as the robot leaves it.
    road(g, w, h, share, time, value) {
        const [wide, high] = [112, h - FOOT - 18];
        const place = share * 4 - 2;
        g.save();
        g.translate(w - wide - 14, 14);
        g.beginPath();
        g.roundRect(0, 0, wide, high, 8);
        g.clip();
        g.fillStyle = WELL;
        g.fillRect(0, 0, wide, high);
        const [far, near, middle] = [24, high - 20, wide / 2];
        const edge = (y) => 22 + (y - far) / (near - far) * 40;     // half the width of the floor
        g.fillStyle = '#dfe5f5';
        g.beginPath();
        g.moveTo(middle - edge(far), far);
        g.lineTo(middle + edge(far), far);
        g.lineTo(middle + edge(near), near);
        g.lineTo(middle - edge(near), near);
        g.fill();
        g.fillStyle = '#9fb0e0';
        for (let i = 0; i < 4; i++) {
            const y = far + ((time * 0.5 + i / 4) % 1) ** 2 * (near - far);
            const long = 3 + (y - far) * 0.07;
            for (const side of [-1, 1]) g.fillRect(middle + side * (edge(y) - 5) - 2, y, 4, long);
        }
        if (value) {
            const [top, bend, foot] = [middle + place * 9, middle + place * 3, middle + place * 20];
            g.fillStyle = '#10131f';
            g.beginPath();
            g.moveTo(top - 2.5, far);
            g.quadraticCurveTo(bend - 6, (far + near) / 2, foot - 10, near);
            g.lineTo(foot + 10, near);
            g.quadraticCurveTo(bend + 6, (far + near) / 2, top + 2.5, far);
            g.fill();
        }
        g.fillStyle = COPPER;
        g.fillRect(0, near, wide, 20);
        for (let i = 0; i < 5; i++) circle(g, middle + (i - 2) * 20, near + 10, 5, value & (16 >> i) ? RED : WELL);
        g.restore();
    },

    motion(g, w, h, share, time) {
        const base = h - FOOT;
        g.fillStyle = '#0e2059';
        g.fillRect(0, base, w, FOOT);
        const x = w - 58;
        const swing = Math.sin(time * 9) * share;
        g.strokeStyle = share > 0.5 ? GOLD : '#5f7bd0';
        g.lineWidth = 7;
        g.lineCap = g.lineJoin = 'round';
        const line = (...points) => {
            g.beginPath();
            points.forEach(([px, py]) => g.lineTo(x + px, base + py));
            g.stroke();
        };
        const lean = share * 6;
        line([lean, -56], [0, -32]);
        line([0, -32], [swing * 14, -17], [swing * 14 - 9 * share, -4]);
        line([0, -32], [-swing * 14, -17], [-swing * 14 - 9 * share, -4]);
        line([lean, -52], [-swing * 13, -40], [-swing * 13 + 10 * share, -36]);
        line([lean, -52], [swing * 13, -40], [swing * 13 + 10 * share, -36]);
        circle(g, x + lean + 2, base - 72, 10, g.strokeStyle);
        g.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
            g.strokeStyle = `rgba(255, 213, 122, ${share * (0.3 + 0.7 * ((time * 2 + i / 3) % 1))})`;
            g.beginPath();
            g.moveTo(x - 24 - i * 3, base - 58 + i * 18);
            g.lineTo(x - 40 - i * 3, base - 58 + i * 18);
            g.stroke();
        }
    },

    smoke(g, w, h, share, time) {
        for (let i = 0; i < Math.round(share * 30); i++) {
            const rise = (time * 0.13 * (1 + (i % 4) * 0.25) + i * 0.29) % 1;
            const left = share > 0.7 && i % 4 === 0 ? 0.1 : 0.55;
            circle(g, w * left + (i * 37) % (w * 0.42) + Math.sin(time + i) * 7, h - FOOT + 8 - rise * (h - FOOT), 9 + rise * 18, `rgba(168, 176, 200, ${0.34 * (1 - rise)})`);
        }
        const [x, base] = [w - 60, h - FOOT + 4];
        block(g, x - 22, base - 12, 44, 12, 3, WELL);
        circle(g, x, base - 13, 6, mix([79, 191, 91], [255, 90, 69], share));
    },

    rain(g, w, h, share, time) {
        const x = w - 62;
        g.strokeStyle = '#7cc4ff';
        g.lineWidth = 3;
        g.lineCap = 'round';
        for (let i = 0; i < Math.round(share * 22); i++) {
            const fall = (time * (0.9 + (i % 3) * 0.25) + i * 0.29) % 1;
            const [dx, dy] = [w * 0.48 + spread(i) * w * 0.5, 54 + fall * (h - FOOT - 54)];
            g.globalAlpha = 0.85;
            g.beginPath();
            g.moveTo(dx, dy);
            g.lineTo(dx - 2, dy + 9);
            g.stroke();
        }
        g.globalAlpha = 1;
        const cloud = mix([214, 224, 250], [116, 130, 176], share);
        circle(g, x - 22, 44, 15, cloud);
        circle(g, x, 34, 20, cloud);
        circle(g, x + 23, 43, 16, cloud);
        block(g, x - 36, 42, 74, 17, 8, cloud);
        if (share < 0.05) return;
        g.fillStyle = '#1f69ae';
        g.beginPath();
        g.ellipse(x, h - FOOT + 2, 18 + 34 * share, 5, 0, 0, 7);
        g.fill();
    },

    light(g, w, h, share, time) {
        const [x, y] = [w - 56, (h - FOOT) / 2 + 10];
        const colour = mix([70, 88, 150], [255, 214, 96], Math.min(1, share * 1.4));
        g.strokeStyle = colour;
        g.lineWidth = 5;
        g.lineCap = 'round';
        for (let i = 0; i < 10 && share > 0.04; i++) {
            const way = i * Math.PI / 5 + time * 0.25;
            const long = 6 + share * 15;
            g.beginPath();
            g.moveTo(x + Math.cos(way) * 30, y + Math.sin(way) * 30);
            g.lineTo(x + Math.cos(way) * (30 + long), y + Math.sin(way) * (30 + long));
            g.stroke();
        }
        circle(g, x, y, 22, colour);
        if (share < 0.25) circle(g, x + 9 + share * 80, y - 7 - share * 60, 19, '#142b72');     // a moon while it is dark
    },

    heart(g, w, h, share, time, value) {
        const beats = Math.max(0, Math.min(220, value)) / 60;
        const moment = beats ? (time * beats) % 1 : 1;
        const size = 1 + 0.2 * Math.exp(-moment * 9) + 0.1 * Math.exp(-(((moment - 0.28) * 9) ** 2));
        const [x, y] = [w - 58, (h - FOOT) / 2 + 12];
        if (beats) {
            g.strokeStyle = `rgba(255, 90, 69, ${0.6 * (1 - moment)})`;
            g.lineWidth = 3;
            g.beginPath();
            g.arc(x, y, 32 + moment * 26, 0, 7);
            g.stroke();
        }
        g.save();
        g.translate(x, y);
        g.scale(size, size);
        g.fillStyle = beats ? RED : '#7a4a78';
        g.fill(new Path2D('M0 24 C-34 2 -28 -24 -11 -22 C-4 -21 0 -15 0 -11 C0 -15 4 -21 11 -22 C28 -24 34 2 0 24Z'));
        g.restore();
    },

    // The dial turns under a fixed gold mark, which is the top edge of the micro:bit. The needle
    // is fixed to the dial, so its red end shows where north is. A share of 1 is a full turn.
    compass(g, w, h, share) {
        const r = 59;
        g.save();
        g.translate(w - r - 15, (h - FOOT) / 2 + 6);

        const metal = g.createLinearGradient(-r, -r, r, r);
        for (const [place, colour] of [[0, '#ffe7a8'], [0.35, '#c08a2a'], [0.6, '#f0bd52'], [1, '#7d5514']]) metal.addColorStop(place, colour);
        circle(g, 0, 0, r, metal);
        const face = g.createRadialGradient(0, 0, 4, 0, 0, r - 6);
        face.addColorStop(0, '#16306f');
        face.addColorStop(1, WELL);
        circle(g, 0, 0, r - 6, face);

        g.save();
        g.rotate(-share * Math.PI * 2);
        for (let i = 0; i < 24; i++) {
            const long = i % 6 === 0 ? 7 : i % 3 === 0 ? 5 : 3;
            g.save();
            g.rotate(i * Math.PI / 12);
            g.fillStyle = i % 3 ? '#8fa6ee' : PRINT;
            g.fillRect(-0.75, -(r - 8), 1.5, long);
            g.restore();
        }
        g.font = '700 14px Oxanium, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (const [i, letter] of ['N', 'E', 'S', 'W'].entries()) {
            g.save();
            g.rotate(i * Math.PI / 2);
            g.fillStyle = i ? PRINT : RED;
            g.fillText(letter, 0, -(r - 23));
            g.restore();
        }
        // A star with a light and a dark side on each point, as on old maps.
        const point = (length, wide, light, dark) => {
            for (const [side, colour] of [[-1, light], [1, dark]]) {
                g.fillStyle = colour;
                g.beginPath();
                g.moveTo(0, -length);
                g.lineTo(side * wide, -wide);
                g.lineTo(0, 0);
                g.fill();
            }
        };
        for (let i = 0; i < 8; i++) {
            g.save();
            g.rotate((i % 4) * Math.PI / 2 + (i < 4 ? Math.PI / 4 : 0));
            point(i < 4 ? 17 : 26, i < 4 ? 4 : 5, '#4f6fd0', '#2b4696');
            g.restore();
        }
        g.shadowColor = 'rgba(0, 0, 0, .55)';
        g.shadowBlur = 5;
        g.shadowOffsetY = 3;
        for (const [turn, light, dark] of [[Math.PI, '#ffffff', '#b9c4e6'], [0, '#ff7a66', '#d6331f']]) {
            g.save();
            g.rotate(turn);
            for (const [side, colour] of [[-1, light], [1, dark]]) {
                g.fillStyle = colour;
                g.beginPath();
                g.moveTo(0, -28);
                g.lineTo(side * 5.5, 0);
                g.lineTo(0, 0);
                g.fill();
            }
            g.restore();
        }
        g.restore();

        circle(g, 0, 0, 4.5, GOLD);
        circle(g, 0, 0, 1.8, '#7d5514');
        g.fillStyle = 'rgba(255, 255, 255, .09)';       // the glass
        g.beginPath();
        g.ellipse(-10, -20, 36, 22, -0.5, 0, 7);
        g.fill();
        g.fillStyle = GOLD;
        g.strokeStyle = WELL;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -(r - 13));
        g.lineTo(-7, -(r + 3));
        g.lineTo(7, -(r + 3));
        g.closePath();
        g.stroke();
        g.fill();
        g.restore();
    },

    // A small servo seen from above. 0 is on the right and it turns to the left, as most servos do.
    servo(g, w, h, share) {
        const r = 56;
        const angle = -share * Math.PI;
        g.save();
        g.translate(w - r - 18, h - FOOT - 38);
        servoBody(g);
        g.lineCap = 'round';
        g.lineWidth = 6;
        for (const [to, colour] of [[-Math.PI, OFF], [angle, GOLD]]) {
            g.strokeStyle = colour;
            g.beginPath();
            g.arc(0, 0, r - 3, 0, to, true);
            if (to) g.stroke();
        }
        for (let i = 0; i <= 6; i++) {
            g.save();
            g.rotate(-i * Math.PI / 6);
            g.fillStyle = i % 3 ? '#8fa6ee' : PRINT;
            g.fillRect(r - (i % 3 ? 14 : 17), -1, i % 3 ? 5 : 8, 2);
            g.restore();
        }
        g.rotate(angle);
        g.shadowColor = 'rgba(0, 0, 0, .5)';
        g.shadowBlur = 5;
        horn(g, 44);
        g.restore();
    },

    // Here `share` is how far the wheel has turned, in turns, and `value` its speed.
    spin(g, w, h, share, time, value) {
        const r = 40;
        g.save();
        g.translate(w - r - 32, (h - FOOT) / 2 + 6);
        if (value) {
            const side = Math.sign(value);      // 1 turns to the left, against the clock
            g.save();
            g.scale(side, 1);
            g.strokeStyle = g.fillStyle = GOLD;
            g.globalAlpha = 0.35 + 0.65 * Math.min(1, Math.abs(value) / 100);
            g.lineWidth = 4;
            g.lineCap = 'round';
            for (const turn of [0, Math.PI]) {
                g.save();
                g.rotate(turn);
                g.beginPath();
                g.arc(0, 0, r + 13, -0.35, -1.5, true);
                g.stroke();
                g.rotate(-1.5);
                g.beginPath();
                g.moveTo(r + 13, -12);
                g.lineTo(r + 5, 1);
                g.lineTo(r + 21, 1);
                g.fill();
                g.restore();
            }
            g.restore();
        }
        g.rotate(-share * Math.PI * 2);
        circle(g, 0, 0, r, '#0a0f22');
        g.strokeStyle = '#3a466f';
        g.lineWidth = 4;
        g.setLineDash([5, 5.47]);           // 24 blocks of rubber around the wheel
        g.beginPath();
        g.arc(0, 0, r - 2, 0, 7);
        g.stroke();
        g.setLineDash([]);
        circle(g, 0, 0, r - 10, PRINT);
        for (let i = 0; i < 5; i++) {
            const turn = i * Math.PI * 0.4;
            circle(g, Math.cos(turn) * 18, Math.sin(turn) * 18, 6.5, i ? COPPER : RED);
        }
        circle(g, 0, 0, 6, GOLD);
        circle(g, 0, 0, 2.2, '#7d5514');
        g.restore();
    },

    // Counts on 25 lights like the ones on the micro:bit, and then starts again in gold.
    counter(g, w, h, share, time, value) {
        const count = Math.max(0, Math.floor(value));
        const lit = count === 0 ? 0 : ((count - 1) % 25) + 1;
        const colour = Math.floor((count - 1) / 25) % 2 ? GOLD : RED;
        for (let i = 0; i < 25; i++) block(g, w - 104 + (i % 5) * 18, 24 + Math.floor(i / 5) * 21, 11, 15, 2, i < lit ? colour : OFF);
    },

    plain() {},
};

export { FOOT };

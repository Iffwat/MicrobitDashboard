// The rules for a line sensor with five outputs, as under a line-following robot. The board sends
// one number: OUT1 is worth 16 and OUT5 is worth 1, so 4 means that only OUT3 is on.

const WORTH = [16, 8, 4, 2, 1];

// Which sensors see the line, from left to right. Some sensors give 1 on the line and others
// give 0. The student tells the page: `high` is what the sensor gives on the line.
export function seen(value, { high = null } = {}) {
    const onLine = high ?? 1;
    return WORTH.map((worth) => (value & worth ? 1 : 0) === onLine);
}

export function toNumber(bits) {
    return bits.reduce((sum, on, i) => sum + (on ? WORTH[i] : 0), 0);
}

// The outputs as the sensor gives them: "00100".
export function outputs(value) {
    return (value & 31).toString(2).padStart(5, '0');
}

// Where the line is: -2 is under OUT1, 0 is in the middle, 2 is under OUT5. Null when nobody sees it.
export function positionOf(bits) {
    const places = bits.flatMap((on, i) => (on ? [i - 2] : []));
    return places.length ? places.reduce((a, b) => a + b) / places.length : null;
}

export function wordOfPosition(position) {
    if (Math.abs(position) < 0.3) return 'On the line';
    return `Line ${Math.abs(position) > 1.2 ? 'far ' : ''}${position < 0 ? 'left' : 'right'}`;
}

export function wordOfLine(bits) {
    const count = bits.filter(Boolean).length;
    if (count === 0) return 'No line found';
    if (count >= 4) return 'Crossing line';
    if (bits.lastIndexOf(true) - bits.indexOf(true) >= count) return 'Two lines';
    return wordOfPosition(positionOf(bits));
}

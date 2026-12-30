// Turns the micro:bit's two tilt angles into the way a 3D board must be turned.
//
// Pitch is positive when the logo end is up, and roll is positive when the right side is down.
// The board measures them from gravity, so it cannot know which way it points on the table (its
// heading). Here the logo end always points away from the viewer.

const RAD = Math.PI / 180;
const FLAT = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];

// Which way is up, seen from the board: x to its right, y to its logo, z out of its face.
export function upOnBoard(pitch, roll) {
    const p = pitch * RAD;
    const r = roll * RAD;
    const flat = Math.abs(Math.cos(p));
    return [-flat * Math.sin(r), Math.sin(p), flat * Math.cos(r)];
}

// The turn, as a quaternion [x, y, z, w], for a board drawn face to the viewer (+z), logo up (+y),
// in a world where +y is up. A flat board then lies face up with its logo away from the viewer.
// Give the turn that is shown now as well. When the board is nearly upside down there is no natural
// heading, and small sensor noise would spin it, so there it only moves on from the turn it has.
export function boardTurn(pitch, roll, now = null) {
    const up = upOnBoard(pitch, roll);
    const start = now && up[2] < -0.3 ? now : FLAT;
    return multiply(shortestTurnToUp(turned(up, start)), start);
}

// The smallest turn that brings this direction to straight up.
function shortestTurnToUp([x, y, z]) {
    if (y < -0.9999) return [0, 0, 1, 0];       // upside down: any half turn will do
    const turn = [-z, 0, x, 1 + y];
    const size = Math.hypot(...turn);
    return turn.map((n) => n / size);
}

// A direction on the board, as a direction in the world.
export function turned([vx, vy, vz], [x, y, z, w]) {
    const [tx, ty, tz] = [2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)];
    return [vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx];
}

function multiply([ax, ay, az, aw], [bx, by, bz, bw]) {
    return [
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ];
}

// The position in a few words.
export function posture(pitch, roll) {
    const [x, y, z] = upOnBoard(pitch, roll);
    if (z > 0.985) return 'Lying flat';
    if (z < -0.8) return 'Upside down';
    if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'Right side down' : 'Left side down';
    return y > 0 ? 'Logo end up' : 'Logo end down';
}

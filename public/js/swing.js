// The movement of a compass needle. It turns the short way round, goes a little too far, and
// swings until it is still, like a needle in a real compass. Angles are in degrees.

const PULL = 60;
const DRAG = 5;
const STEP = 1 / 120;       // small steps, so the movement is the same on a slow computer

// The short way from one direction to another: 350 to 10 is 20, not -340.
export function shortWay(from, to) {
    return ((((to - from) % 360) + 540) % 360) - 180;
}

export class Swing {
    angle = 0;
    still = true;
    #speed = 0;

    // Moves the needle towards the goal, for this many seconds.
    step(goal, seconds) {
        for (let left = Math.min(seconds, 0.1); left > 0; left -= STEP) {
            const time = Math.min(left, STEP);
            this.#speed += (shortWay(this.angle, goal) * PULL - this.#speed * DRAG) * time;
            this.angle += this.#speed * time;
        }
        this.still = Math.abs(shortWay(this.angle, goal)) < 0.2 && Math.abs(this.#speed) < 1;
        if (this.still) this.jump(goal);
    }

    jump(goal) {
        this.angle = goal;
        this.#speed = 0;
        this.still = true;
    }
}

// Students can send their own numbers under a name they choose, such as "Soil".
// The board calls them W, X, Y and Z. V is its compass, U its line sensors, and M, N, O and Q
// are its servos. A student may change the program during a workshop,
// so W can be "Soil" today and "Steps" tomorrow. Each name therefore gets a letter of its
// own here, and that letter never changes meaning.

const BOARD_LETTERS = 'MNOQUVWXYZ';
export const OWN_LETTERS = 'ACDEFGHIJKMNOQUVWXYZ';

export class OwnSensors {
    #names;             // this student's letters: { A: 'Soil' }
    #onBoard = {};      // what the board means now: { W: 'A' }

    constructor(names = {}) {
        this.#names = { ...names };
    }

    get names() {
        return { ...this.#names };
    }

    get full() {
        return Object.keys(this.#names).length >= OWN_LETTERS.length;
    }

    // The board starts again, perhaps with another program.
    forgetBoard() {
        this.#onBoard = {};
    }

    // The board says that its letter carries this name. Returns { letter, label }, or null
    // when the name cannot be used or all letters are taken.
    learn(boardLetter, text) {
        const label = cleanLabel(text);
        if (!BOARD_LETTERS.includes(boardLetter) || !label) return null;

        const same = (name) => name.toLowerCase() === label.toLowerCase();
        const letter = Object.keys(this.#names).find((key) => same(this.#names[key]))
            ?? [...OWN_LETTERS].find((key) => !(key in this.#names));
        if (!letter) return null;

        this.#names[letter] ??= label;
        this.#onBoard[boardLetter] = letter;
        return { letter, label: this.#names[letter] };
    }

    // Swaps the board's letters for this student's own. A value without a name is left out.
    translate(data) {
        const result = {};
        for (const [letter, value] of Object.entries(data)) {
            if (!BOARD_LETTERS.includes(letter)) result[letter] = value;
            else if (this.#onBoard[letter]) result[this.#onBoard[letter]] = value;
        }
        return result;
    }
}

// The server accepts the same characters. A name always starts with a letter or number.
function cleanLabel(text) {
    return text.replace(/[^\p{L}\p{M}\p{N} '._%°/()-]/gu, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 16).trim();
}

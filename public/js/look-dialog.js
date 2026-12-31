// The window where a student chooses the look of a card, and tells the page which numbers mean
// empty and full (or dry and wet, near and far). It also holds the form to ask for a new sensor.

import { seen } from './line.js';
import { LOOKS, cleanUnit, guessLook, measureOf } from './looks.js';
import { SCENES } from './look-scenes.js';

const $ = (id) => document.getElementById(id);
const HAS_ENDS = (look) => LOOKS[look].words !== null;

export class LookDialog {
    #box = $('look-dialog');
    #card = null;
    #onChoice;
    #visit = 0;         // goes up each time the request form opens

    constructor({ onChoice, request }) {
        this.#onChoice = onChoice;
        for (const look of Object.keys(LOOKS)) $('look-list').append(this.#option(look));
        $('set-low').addEventListener('click', () => this.#change({ low: this.#card.value }));
        $('set-high').addEventListener('click', () => this.#change({ high: this.#card.value }));
        $('set-percent').addEventListener('click', () => {
            this.#change({ low: 0, high: 100 });
            $('set-auto').focus();
        });
        $('set-auto').addEventListener('click', () => {
            this.#change({ low: null, high: null });
            $('set-low').focus();       // this button is hidden now
        });
        for (const button of document.querySelectorAll('[data-ask-sensor]')) button.addEventListener('click', () => this.#ask());
        $('request-form').addEventListener('submit', (event) => this.#send(event, request));
        for (const button of document.querySelectorAll('[data-close]')) button.addEventListener('click', () => button.closest('dialog').close());
        $('line-right').addEventListener('click', () => this.#setLine(this.#card.choice.high ?? 1));
        $('line-swap').addEventListener('click', () => this.#setLine(1 - (this.#card.choice.high ?? 1)));
        $('look-unit').addEventListener('change', () => this.#saveUnit());
        this.#box.addEventListener('close', () => {
            this.#saveUnit();
            this.#card = null;
        });
    }

    open(card) {
        this.#card = card;
        $('look-title').textContent = `How should "${card.label}" look?`;
        $('look-unit').value = card.choice.unit ?? '';
        this.refresh();
        this.#box.showModal();
        $('look-list').querySelector(':checked').focus();
    }

    close() {
        this.#box.close();
    }

    // Called with every reading, so the number in the window is live.
    refresh() {
        const card = this.#card;
        if (!card) return;
        const { look } = card;
        for (const input of $('look-list').querySelectorAll('input')) input.checked = input.value === look;
        $('look-guess').textContent = card.choice.look === null
            ? guessLook(card.label) === 'plain' ? 'The page does not know this name, so it shows only the number. Choose a picture that fits your sensor.' : 'The page guessed this from the name. Choose another one if it is wrong.'
            : 'You chose this one.';

        const automatic = measureOf(look, { ...card.choice, unit: null }, card.largest).unit;
        const help = automatic ? `Leave it empty to use ${automatic}.`
            : LOOKS[look].words?.length === 3 ? 'Set both ends below, and the card shows a percentage. Or type a unit, such as lux.'
                : 'Type a unit if your number has one, such as km/h.';
        if ($('look-unit-help').textContent !== help) $('look-unit-help').textContent = help;
        $('look-unit').placeholder = automatic;

        const { line } = LOOKS[look];
        $('unit').hidden = Boolean(line);
        $('line-ends').hidden = !line;
        if (line) this.#refreshLine(card);
        $('ends').hidden = !HAS_ENDS(look);
        if (!HAS_ENDS(look)) return;
        const words = LOOKS[look].words;
        const [low, high] = [words[0], words.at(-1)].map((word) => word.toLowerCase());
        const { choice, value, live } = card;
        $('ends-now').textContent = !live ? 'Connect your micro:bit to set the two ends.' : `Your sensor gives ${value} now.`;
        $('set-low').textContent = `This is "${low}"`;
        $('set-high').textContent = `This is "${high}"`;
        $('set-low').disabled = $('set-high').disabled = !live;
        const set = [choice.low !== null, choice.high !== null];
        $('set-auto').hidden = !set[0] && !set[1];
        $('set-percent').hidden = set[0] || set[1] || card.scale.high !== 1023;
        const state = set[0] && set[1]
            ? choice.low === choice.high ? `Both ends are ${choice.low}. Change what the sensor feels, then set one of them again.` : `Ready: ${choice.low} means ${low}, and ${choice.high} means ${high}.`
            : set[0] || set[1] ? `${set[0] ? choice.low : choice.high} means ${set[0] ? low : high}. Now set the other end.`
                : `Not set yet, so the page uses ${card.scale.low} to ${card.scale.high}.`;
        if ($('ends-state').textContent !== state) $('ends-state').textContent = state;     // a screen reader reads each change
    }

    #setLine(high) {
        this.#change({ low: 1 - high, high });
    }

    #refreshLine({ value, live, choice }) {
        const on = value === null ? [] : seen(value, choice).flatMap((lit, i) => (lit ? [`OUT${i + 1}`] : []));
        $('line-now').textContent = !live ? 'Connect your micro:bit to see the lights.' : on.length ? `On now: ${on.join(', ')}.` : 'No light is on now.';
        $('line-right').disabled = $('line-swap').disabled = !live;
        const state = choice.high === null ? 'Not checked yet.' : `Ready: your sensor gives ${choice.high} on the line.`;
        if ($('line-state').textContent !== state) $('line-state').textContent = state;
    }

    #saveUnit() {
        const unit = cleanUnit($('look-unit').value);
        $('look-unit').value = unit ?? '';
        if (this.#card && unit !== this.#card.choice.unit) this.#change({ unit });
    }

    #change(change) {
        if (!this.#card) return;
        this.#card.choose(change);
        this.refresh();
        this.#onChoice(this.#card);
    }

    #option(look) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        const canvas = document.createElement('canvas');
        const name = document.createElement('span');
        label.className = 'look-option';
        input.type = 'radio';
        input.name = 'look';
        input.value = look;
        input.addEventListener('change', () => {
            // Line sensors keep 0 or 1 as their ends, which means nothing to the other looks.
            const other = LOOKS[look].line !== LOOKS[this.#card.look].line;
            this.#change(other ? { look, low: null, high: null } : { look });
        });
        [canvas.width, canvas.height] = [220, 176];
        canvas.setAttribute('aria-hidden', 'true');
        SCENES[look](canvas.getContext('2d'), 220, 176, 0.62, 1.1, { counter: 14, lines: 4, road: 4 }[look] ?? 75);
        if (look === 'plain') {
            const pen = canvas.getContext('2d');
            pen.fillStyle = '#f4f7ff';
            pen.font = '600 72px Oxanium, sans-serif';
            pen.fillText('42', 66, 112);
        }
        name.textContent = LOOKS[look].label;
        label.append(input, canvas, name);
        return label;
    }

    #ask() {
        this.#visit++;
        this.#box.close();
        $('request-form').reset();
        $('request-form').hidden = false;
        $('request-done').hidden = true;
        $('request-problem').textContent = '';
        $('request-dialog').showModal();
    }

    async #send(event, request) {
        event.preventDefault();
        const [name, measures, idea] = ['name', 'measures', 'idea'].map((key) => $(`request-${key}`).value.trim());
        const missing = !name ? 'name' : !measures ? 'measures' : null;
        $('request-problem').textContent = { name: 'Write the name of the sensor.', measures: 'Write what the sensor measures.' }[missing] ?? '';
        if (missing) return $(`request-${missing}`).focus();
        const visit = this.#visit;
        $('request-send').disabled = true;
        const status = await request({ name, measures, idea }).catch(() => 0);
        $('request-send').disabled = false;
        if (visit !== this.#visit || !$('request-dialog').open) return;     // the form was closed while it was sent
        if (status === 201) {
            $('request-form').reset();
            $('request-form').hidden = true;
            $('request-done').hidden = false;
            $('request-done').querySelector('button').focus();
        } else {
            $('request-problem').textContent = status === 429 ? 'You have sent several requests already. Try again in an hour.' : 'The request could not be sent. Check the internet connection, then try again.';
            $('request-send').focus();
        }
    }
}

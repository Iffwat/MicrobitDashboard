// The history section, on the student page and on the teacher's page for one student. Chart.js draws; history.js decides what to draw.

import { allSensors, breaks, inUnits, linePoints, pressPoints, roomFor, summary, timeTicks } from './history.js';

const COLOURS = ['#c98a12', '#4d9bff'];
const INK = '#b4c2ee';
const GRID = '#24407f';
const FONT = { family: 'Lexend, system-ui, "Segoe UI", sans-serif', size: 13 };
const NEWS_EVERY_MS = 15000;
const MINUTES = { short: 10, hour: 60, all: null };

const $ = (id) => document.getElementById(id);

export class HistoryChart {
    #zone;
    #url;
    #sensor = 'temperature';
    #range = 'hour';
    #readings = [];
    #stepMs = 5000;
    #sensors = allSensors({});
    #chart = null;
    #loading = null;
    #again = false;
    #newsAt = 0;
    #newsTimer = null;

    constructor(zone, url) {
        this.#zone = zone;
        this.#url = url;
        $('history-sensors').addEventListener('click', ({ target }) => {
            if (!target.dataset.sensor) return;
            this.#sensor = target.dataset.sensor;
            this.#show();
        });
        for (const button of document.querySelectorAll('[data-range]')) {
            button.addEventListener('click', () => {
                this.#range = button.dataset.range;
                this.#show();
                this.refresh();
            });
        }
    }

    // New readings were saved. With 40 students, every page asking at once would be wasteful,
    // so the chart follows at most every 15 seconds.
    news() {
        if (this.#newsTimer) return;
        this.#newsTimer = setTimeout(() => {
            this.#newsTimer = null;
            this.#newsAt = Date.now();
            this.refresh();
        }, Math.max(0, this.#newsAt + NEWS_EVERY_MS - Date.now()));
    }

    // Loads the chosen range. Calls that arrive while loading are joined into one more load.
    async refresh() {
        if (this.#loading) {
            this.#again = true;
            return;
        }
        do {
            this.#again = false;
            const range = this.#range;
            this.#loading = this.#load(range);
            await this.#loading;
            this.#loading = null;
        } while (this.#again);
    }

    async #load(range) {
        const minutes = MINUTES[range];
        try {
            const response = await fetch(`${this.#url}${minutes ? `?minutes=${minutes}` : ''}`, {
                headers: { Accept: 'application/json' },
                signal: AbortSignal.timeout(15000),
            });
            if (!response.ok) throw new Error(`The server answered ${response.status}`);
            const { step, readings, names, looks } = await response.json();
            if (range !== this.#range) return;
            this.#stepMs = step * 1000;
            this.#sensors = allSensors(names, looks, readings);
            this.#readings = inUnits(readings, this.#sensors);
            if (readings.length === 0) this.#sensor = 'temperature';
            this.#addButtons();
            $('history-problem').hidden = true;
            this.#show();
        } catch {
            $('history-problem').hidden = false;       // the chart keeps what it already shows
        }
    }

    // One button for each of the student's own values that was measured in this time, so the names
    // of a test do not stay after its recording is deleted.
    #addButtons() {
        for (const [key, { label, own, lines }] of Object.entries(this.#sensors)) {
            if (!own) continue;
            const shown = document.querySelector(`[data-sensor="${key}"]`);
            const measured = key === this.#sensor || this.#readings.some(({ data }) => lines[0].letter in data);
            if (shown) shown.hidden = !measured;
            if (shown || !measured) continue;
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.sensor = key;
            button.textContent = label;
            $('history-sensors').append(button);
        }
    }

    #show() {
        for (const button of document.querySelectorAll('[data-sensor]')) button.setAttribute('aria-pressed', button.dataset.sensor === this.#sensor);
        for (const button of document.querySelectorAll('[data-range]')) button.setAttribute('aria-pressed', button.dataset.range === this.#range);

        const empty = this.#readings.length === 0;
        $('history-empty').hidden = !empty;
        $('history-body').hidden = empty;
        if (empty) return;

        const sensor = this.#sensors[this.#sensor];
        $('history-key').replaceChildren(...(sensor.lines.length > 1 && this.#sensor !== 'buttons' ? sensor.lines.map((line, i) => this.#keyItem(line.label, i)) : []));
        $('history-summary').textContent = this.#words(sensor);
        $('history-breaks').textContent = this.#breakWords();
        $('history-thinned').hidden = this.#stepMs <= 5000;
        $('history-thinned').textContent = `To keep this chart fast, it shows one reading for every ${this.#length(this.#stepMs)}. The CSV file has them all.`;
        $('chart').setAttribute('aria-label', `${sensor.label} from ${this.#time(this.#readings[0].t)} to ${this.#time(this.#readings.at(-1).t)}. ${this.#words(sensor)}`);
        this.#draw(sensor);
    }

    #keyItem(label, i) {
        const item = document.createElement('span');
        const mark = document.createElement('i');
        mark.style.background = COLOURS[i];
        item.append(mark, label);
        return item;
    }

    #words(sensor) {
        if (this.#sensor === 'buttons') {
            const count = (bit) => pressPoints(this.#readings, bit).length;
            return `Each dot is a 5-second period in which the button was pressed. A: ${count(1)}, B: ${count(2)}.`;
        }
        return sensor.lines.map((line) => {
            const found = summary(this.#readings, line.letter);
            const name = sensor.lines.length > 1 ? `${line.label}: ` : '';
            if (!found) return `No readings of ${line.label} in this time.`;
            if (sensor.say) return `Latest: ${sensor.say(found.latest)}.`;
            return `${name}lowest ${found.lowest}${sensor.unit}, highest ${found.highest}${sensor.unit}, latest ${found.latest}${sensor.unit}.`;
        }).join(' ').replace(/^l/, 'L');
    }

    #breakWords() {
        const found = breaks(this.#readings, this.#stepMs);
        if (found.length === 0) return '';
        const longest = found.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
        const when = `from ${this.#time(longest.from)} to ${this.#time(longest.to)}`;
        return found.length === 1 ? `No readings ${when}.` : `${found.length} breaks without readings. The longest was ${when}.`;
    }

    #draw(sensor) {
        const buttons = this.#sensor === 'buttons';
        const from = this.#readings[0].t;
        const to = Math.max(this.#readings.at(-1).t, from + 60000);
        const range = summary(this.#readings, sensor.lines[0].letter) ?? { lowest: 0, highest: 1 };
        const scale = buttons ? { min: -0.5, max: 1.5 }
            : sensor.room ? { min: range.lowest - sensor.room, max: range.highest + sensor.room }
                : sensor.max === undefined ? roomFor(range) : sensor;
        const zones = breaks(this.#readings, this.#stepMs);

        const datasets = sensor.lines.map((line, i) => ({
            label: line.label,
            data: buttons ? pressPoints(this.#readings, line.bit) : linePoints(this.#readings, line.letter, this.#stepMs, sensor.circle),
            borderColor: COLOURS[i],
            backgroundColor: COLOURS[i],
            borderWidth: 2.5,
            showLine: !buttons,
            // A reading with a break on both sides has no line, so it needs a dot to be seen.
            pointRadius: buttons ? 5 : (context) => {
                const list = context.dataset.data;
                const alone = (n) => !list[n] || list[n].y === null;
                return alone(context.dataIndex - 1) && alone(context.dataIndex + 1) ? 3 : 0;
            },
            pointHoverRadius: buttons ? 7 : 5,
            pointHitRadius: 12,
        }));

        const options = {
            animation: false,
            maintainAspectRatio: false,
            parsing: false,
            interaction: buttons ? { mode: 'nearest', intersect: true } : { mode: 'nearest', axis: 'x', intersect: false },
            scales: {
                x: {
                    type: 'linear', min: from, max: to,
                    afterBuildTicks: (axis) => { axis.ticks = timeTicks(from, to, axis.width < 500 ? 4 : 7).map((value) => ({ value })); },
                    ticks: { color: INK, font: FONT, autoSkip: false, maxRotation: 0, callback: (value) => this.#time(value, to - from < 300000) },
                    grid: { display: false }, border: { color: GRID },
                },
                y: {
                    min: scale.min,
                    max: scale.max,
                    afterBuildTicks: (axis) => {
                        if (buttons) axis.ticks = [{ value: 0 }, { value: 1 }];
                        else if (sensor.max === 255) axis.ticks = [0, 50, 100, 150, 200, 255].map((value) => ({ value }));
                        else if (sensor.ticks) axis.ticks = sensor.ticks.map(([value]) => ({ value })).sort((a, b) => a.value - b.value);
                        else if (sensor.max === 180) axis.ticks = [-180, -90, 0, 90, 180].map((value) => ({ value }));
                    },
                    ticks: { color: INK, font: FONT, precision: sensor.own ? undefined : 0, callback: (value) => (buttons ? ['B', 'A'][value] : sensor.ticks ? sensor.ticks.find(([place]) => place === value)?.[1] ?? '' : `${Number(value.toFixed(2))}${sensor.unit}`) },
                    grid: { color: GRID }, border: { display: false },
                },
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#060e2b', titleFont: FONT, bodyFont: FONT, padding: 10, displayColors: sensor.lines.length > 1,
                    callbacks: {
                        title: (items) => (items.length ? this.#time(items[0].raw.x, true) : ''),
                        label: (item) => (buttons ? `Button ${item.dataset.label} pressed` : `${item.dataset.label}: ${sensor.say?.(item.raw.y) ?? `${item.raw.y}${sensor.unit}`}`),
                    },
                },
                breakZones: { zones },
            },
        };

        if (this.#chart) {
            this.#chart.data.datasets = datasets;
            this.#chart.options = options;
            this.#chart.update('none');
        } else {
            this.#chart = new window.Chart($('chart'), { type: 'line', data: { datasets }, options, plugins: [breakZones] });
        }
    }

    #time(ms, seconds = false) {
        const today = this.#day(ms) === this.#day(Date.now());
        const manyDays = this.#readings.length > 0 && this.#day(this.#readings[0].t) !== this.#day(this.#readings.at(-1).t);
        return new Intl.DateTimeFormat('en-GB', {
            timeZone: this.#zone, hour: '2-digit', minute: '2-digit',
            ...(seconds ? { second: '2-digit' } : {}),
            ...(manyDays || !today ? { day: 'numeric', month: 'short' } : {}),
        }).format(ms);
    }

    #day(ms) {
        return new Intl.DateTimeFormat('en-CA', { timeZone: this.#zone }).format(ms);
    }

    #length(ms) {
        return ms % 60000 === 0 ? `${ms / 60000} minutes`.replace(/^1 minutes$/, 'minute') : `${ms / 1000} seconds`;
    }
}

// Shades the time without readings behind the lines.
const breakZones = {
    id: 'breakZones',
    beforeDatasetsDraw(chart, args, { zones }) {
        const { ctx, chartArea: area, scales: { x } } = chart;
        ctx.save();
        ctx.fillStyle = '#4a2450';
        for (const zone of zones ?? []) {
            const left = x.getPixelForValue(zone.from);
            ctx.fillRect(left, area.top, x.getPixelForValue(zone.to) - left, area.bottom - area.top);
        }
        ctx.restore();
    },
};

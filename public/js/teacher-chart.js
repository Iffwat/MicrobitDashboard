// The history chart on the teacher's page for one student.

import { HistoryChart } from './history-chart.js';

const REFRESH_MS = 15000;
const { zone, url, open } = document.getElementById('history').dataset;
const chart = new HistoryChart(zone, url);

chart.refresh();
window.addEventListener('recording-deleted', () => {
    document.getElementById('csv-line')?.remove();
    chart.refresh();
});
if (open === 'yes') setInterval(() => chart.refresh(), REFRESH_MS);

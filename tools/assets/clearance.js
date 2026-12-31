/*
 * Clearance holes for bolts and screws, ISO 273: the hole diameter of the fine, medium and coarse series for a thread, the limits
 * of the hole from its tolerance class (fine H12, medium H13, coarse H14, limits from the ISO 286 engine), and the position
 * tolerance the clearance leaves for the holes of a bolted joint. Shared by the browser, the build and the tests.
 *
 * The position tolerance is the usual rule for fasteners (ASME Y14.5 uses the same formulas): the holes are at their smallest
 * (H) and the bolt at its largest (d). Floating fastener (a bolt through clearance holes in both parts): T = H - d for each
 * part. Fixed fastener (a screw in a tapped hole of one part): T = (H - d) / 2 for each part. Derived on the page.
 */
import { parseD } from './fasteners.js';

export const SERIES = [
  { key: 'fine', name: 'Fine', cls: 'H12', grade: 12 },
  { key: 'medium', name: 'Medium', cls: 'H13', grade: 13 },
  { key: 'coarse', name: 'Coarse', cls: 'H14', grade: 14 },
];

const r3 = (x) => Math.round(x * 1000) / 1000;

/** @param data iso273-clearance-holes.json  @param iso an ISO 286 engine (createIso286) or null: then no limits */
export function createClearance(data, iso) {
  const rows = data.rows;
  const sizes = rows.map((r) => r.d);
  /** one series of one size: hole, limits, clearance and position tolerance, in mm */
  function series(row, s) {
    const H = row[s.key];
    const itUm = iso ? iso.it(H, s.grade) : null; // IT12..14 of the hole size, micrometres
    const itMm = itUm === null ? null : itUm / 1000;
    return {
      ...s, H, hmin: H, hmax: itMm === null ? null : r3(H + itMm), it: itMm,
      radial: r3((H - row.d) / 2),
      floating: r3(H - row.d),
      fixed: r3((H - row.d) / 2),
    };
  }
  function find(text) {
    const d = parseD(text);
    if (!Number.isFinite(d)) return { error: 'Enter a thread such as M10 or 10.' };
    const row = rows.find((x) => Math.abs(x.d - d) < 1e-9);
    if (!row) return { error: `M${d} is not in the table. Sizes: ${sizes.map((s) => `M${s}`).join(', ')}.` };
    return { row, kind: 'clearance', series: SERIES.map((s) => series(row, s)) };
  }
  return { rows, sizes, find, series, source: data.source };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mm = (v) => String(r3(v));
const fx = (v, n) => Number(v).toFixed(n);

/** the table of one thread: three series side by side */
export function renderClearance(res) {
  if (res.error) return `<p class="calc-error" role="alert">${esc(res.error)}</p>`;
  const S = res.series, d = res.row.d;
  const cells = (g) => S.map((s) => `<td>${g(s)}</td>`).join('');
  const lim = (s) => (s.hmax === null ? '\u2013' : `${fx(s.hmin, 3)} \u2013 ${fx(s.hmax, 3)} mm`);
  const body = [
    ['Clearance hole diameter H', (s) => `<strong>${mm(s.H)} mm</strong>`],
    ['Tolerance class of the hole', (s) => s.cls],
    ['Limits of the hole', lim],
    ['Radial clearance to the bolt (min.)', (s) => `${fx(s.radial, 2)} mm`],
    ['Position tolerance of each hole, bolt through both parts (floating)', (s) => `\u2300 ${fx(s.floating, 2)} mm`],
    ['Position tolerance of the hole, screw in a tapped hole (fixed)', (s) => `\u2300 ${fx(s.fixed, 2)} mm`],
  ];
  return `<div class="tbl-wrap"><table class="calc-table"><caption>Clearance holes for M${d} (ISO 273)</caption><thead><tr><th scope="col">M${d}</th>${S.map((s) => `<th scope="col">${s.name}</th>`).join('')}</tr></thead><tbody>${body.map(([a, g], i) => `<tr${i === 0 ? ' data-headline' : ''}><th scope="row">${a}</th>${cells(g)}</tr>`).join('')}</tbody></table></div>`;
}

/** the chart of every size */
export function renderClearanceChart(rows) {
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Thread</th><th scope="col">Fine, mm (H12)</th><th scope="col">Medium, mm (H13)</th><th scope="col">Coarse, mm (H14)</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">M${r.d}</th><td>${mm(r.fine)}</td><td>${mm(r.medium)}</td><td>${mm(r.coarse)}</td></tr>`).join('')}</tbody></table></div>`;
}

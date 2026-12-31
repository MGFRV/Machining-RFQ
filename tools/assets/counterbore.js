/*
 * Counterbore for a hexagon socket head cap screw (ISO 4762): the diameter and depth of the flat-bottomed recess that lets the head sit
 * in the part, with the through hole of ISO 273 under it. The head sizes are those of ISO 4762 (the largest head the standard allows,
 * the knurled one, so one counterbore takes both heads) and the clearance hole is the series of ISO 273. The allowance round the head
 * and the depth below the surface are the choice of the user: no standard fixes them, they are shop practice.
 *
 *   counterbore diameter D = dk(knurled, max) + room, rounded up to 0.1 mm
 *   counterbore depth    t = k(max) + the distance the head sits below the surface
 *   bearing ring under the head = (dw(min) - H) / 2, H = the clearance hole
 *   material left under the counterbore = plate thickness - t        (if the plate is given)
 *
 * Shared by the browser, the build and the tests.
 */
import { parseD } from './fasteners.js';
import { SERIES } from './clearance.js';

export const ROOMS = [0.5, 1, 2];            // mm added to the head diameter: close, normal, loose
export const BELOW = [0, 0.5, 1, 2];         // mm the head sits below the surface
const r3 = (x) => Math.round(x * 1000) / 1000;
/** rounded UP to 0.1 mm (a hole size you can name on a drawing); the 1e-9 keeps 14.3 from becoming 14.4 through float noise */
export const up01 = (x) => Math.ceil(x * 10 - 1e-9) / 10;

/** @param shcs iso4762-shcs.json  @param holes iso273-clearance-holes.json */
export function createCounterbore(shcs, holes) {
  const rows = shcs.rows;
  const sizes = rows.map((r) => r.d);
  const holeOf = (d) => holes.rows.find((x) => Math.abs(x.d - d) < 1e-9);
  /** one size, one choice: everything in mm */
  function size(row, { room = 1, below = 0, series = 'medium', plate = null } = {}) {
    const hole = holeOf(row.d);
    const H = hole[series];
    const D = up01(row.dk_knurled + room);
    const t = r3(row.k_max + below);
    const out = {
      row, series, room, below, H, D, t,
      dkSmooth: row.dk_smooth, dkKnurled: row.dk_knurled, k: row.k_max, s: row.s_nom, dw: row.dw_min,
      ring: r3((row.dw_min - H) / 2),            // width of the bearing ring under the head
      wall: r3((D - row.dk_knurled) / 2),        // radial room round the largest head
      floor: null,
    };
    if (plate !== null) out.floor = r3(plate - t);
    return out;
  }
  function find(text, opt = {}) {
    const d = parseD(text);
    if (!Number.isFinite(d)) return { error: 'Enter a thread such as M8 or 8.' };
    const row = rows.find((x) => Math.abs(x.d - d) < 1e-9);
    if (!row) return { error: `M${d} is not in the table. Sizes: ${sizes.map((s) => `M${s}`).join(', ')}.` };
    const room = opt.room === undefined || opt.room === '' ? 1 : Number(String(opt.room).replace(',', '.'));
    const below = opt.below === undefined || opt.below === '' ? 0 : Number(String(opt.below).replace(',', '.'));
    const series = opt.series || 'medium';
    if (!Number.isFinite(room) || room < 0) return { error: 'The room round the head must be a number of 0 or more.' };
    if (!Number.isFinite(below) || below < 0) return { error: 'The depth below the surface must be a number of 0 or more.' };
    if (!SERIES.some((s) => s.key === series)) return { error: 'The series must be fine, medium or coarse.' };
    let plate = null;
    const ptxt = String(opt.plate ?? '').trim().replace(',', '.');
    if (ptxt !== '') {
      plate = /^\d*\.?\d+$/.test(ptxt) ? Number(ptxt) : NaN;
      if (!(plate > 0)) return { error: 'The plate thickness must be a number above 0, or left empty.' };
    }
    const res = size(row, { room, below, series, plate });
    if (plate !== null && res.floor <= 0) return { error: `The counterbore (${res.t} mm deep) is as deep as the plate or deeper (${plate} mm): nothing is left for the through hole.` };
    return res;
  }
  return { rows, sizes, find, size, source: shcs.source };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mm = (v) => String(r3(v));
const fx = (v, n) => Number(v).toFixed(n);

export function renderCounterbore(res) {
  if (res.error) return `<p class="calc-error" role="alert">${esc(res.error)}</p>`;
  const d = res.row.d;
  const rows = [
    ['Counterbore diameter', `<strong>\u2300 ${fx(res.D, 1)} mm</strong>`, true],
    ['Counterbore depth', `<strong>${fx(res.t, 2)} mm</strong>`],
    ['Through hole under it (ISO 273, ' + res.series + ')', `\u2300 ${mm(res.H)} mm`],
    ['Head of the screw: diameter (smooth, knurled), height', `${mm(res.dkSmooth)}, ${mm(res.dkKnurled)} mm, ${mm(res.k)} mm`],
    ['Room round the largest head, each side', `${mm(res.wall)} mm`],
    ['Bearing ring under the head (width)', res.ring > 0 ? `${mm(res.ring)} mm` : 'none: the hole is wider than the bearing face'],
  ];
  if (res.floor !== null) rows.push(['Material left under the counterbore', `${fx(res.floor, 2)} mm`]);
  return `<div class="tbl-wrap"><table class="calc-table"><caption>Counterbore for an M${d} socket head cap screw</caption><tbody>${rows.map(([a, b, h]) => `<tr${h ? ' data-headline' : ''}><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>`;
}

/** the chart of every size: head, the counterbore with the three allowances, and the depth with the head flush */
export function renderCounterboreChart(C) {
  const head = '<tr><th scope="col">Screw</th><th scope="col">Head \u2300 max, mm</th><th scope="col">Head height, mm</th><th scope="col">Through hole (medium), mm</th>' +
    ROOMS.map((r) => `<th scope="col">Counterbore \u2300, head + ${r} mm</th>`).join('') + '</tr>';
  const body = C.rows.map((r) => {
    const x = C.size(r, { room: 1 });
    return `<tr><th scope="row">M${r.d}</th><td>${mm(r.dk_knurled)}</td><td>${mm(r.k_max)}</td><td>${mm(x.H)}</td>${ROOMS.map((room) => `<td>${fx(up01(r.dk_knurled + room), 1)}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

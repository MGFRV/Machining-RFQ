/*
 * Metric fastener dimension tables: the result of a lookup and the full chart of a family. Used by the browser, the build and the tests.
 */
import { washerMassG } from './fasteners.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = (v, n = 2) => Number(v).toFixed(n);
const dim = (min, max, n = 2) => `${f(min, n)} \u2013 ${f(max, n)} mm`;

export function nutRows(r) {
  return [
    ['Thread', `M${r.d} \u00d7 ${r.P} mm (coarse)`],
    ['Width across flats s', dim(r.smin, r.smax)],
    ['Width across corners e', `min ${f(r.emin)} mm`],
    ['Thickness m', dim(r.mmin, r.mmax)],
    ['Wrenching height m\u2032<sub>w</sub>', `min ${f(r.mwmin)} mm`],
    ['Bearing face diameter d<sub>w</sub>', `min ${f(r.dwmin)} mm`],
    ['Chamfer c', dim(r.cmin, r.cmax)],
    ['Diameter d<sub>a</sub> (seat)', dim(r.damin, r.damax)],
    ['Preference', r.pref ? 'Table 1: threads of preferred use' : 'Table 2: additional threads of limited use'],
  ];
}
export function washerRows(r) {
  return [
    ['Nominal size', `M${r.d}`],
    ['Hole d<sub>1</sub>', dim(r.d1min, r.d1max)],
    ['Outside diameter d<sub>2</sub>', dim(r.d2min, r.d2max)],
    ['Thickness h', `${f(r.hnom, r.hnom < 1 ? 2 : 1)} mm (${f(r.hmin, r.hmin < 1 ? 2 : 1)} \u2013 ${f(r.hmax, r.hmax < 1 ? 2 : 1)} mm)`],
    ['Approximate mass', `${f(washerMassG(r), washerMassG(r) < 1 ? 3 : 2)} g (steel, nominal dimensions)`],
    ['Preference', r.pref ? 'Table 1: preferred sizes' : 'Table 2: non-preferred sizes'],
  ];
}
export function shcsRows(r) {
  return [
    ['Thread', `M${r.d} \u00d7 ${r.P} mm${r.pref ? '' : ' (not recommended)'}`],
    ['Head diameter d<sub>k</sub>', `smooth head max ${f(r.dk_smooth)} mm, knurled head max ${f(r.dk_knurled)} mm, min ${f(r.dk_min)} mm`],
    ['Head height k', dim(r.k_min, r.k_max)],
    ['Hexagon socket s', `${f(r.s_nom, r.s_nom < 10 ? 1 : 0)} mm nominal (${f(r.s_min, 3)} \u2013 ${f(r.s_max, 3)} mm)`],
    ['Socket across corners e', `min ${f(r.e_min, 3)} mm`],
    ['Socket depth t', `min ${f(r.t_min)} mm`],
    ['Shank d<sub>s</sub>', dim(r.ds_min, r.ds_max)],
    ['Bearing face d<sub>w</sub>, width w', `d<sub>w</sub> min ${f(r.dw_min)} mm, w min ${f(r.w_min)} mm`],
    ['Fillet and seat', `r min ${f(r.r_min)} mm, d<sub>a</sub> max ${f(r.da, 1)} mm`],
    ['Thread length b (reference)', `${r.b} mm for screws long enough to be threaded as in the standard`],
  ];
}
export function boltRows(r) {
  const A = r.sminA !== null;
  const gr = (a, b, n = 2) => (A ? `grade A ${f(a, n)} mm, grade B ${f(b, n)} mm` : `grade B ${f(b, n)} mm`);
  const dim2 = (aMin, aMax, bMin, bMax) => (A ? `A ${f(aMin, 3)} \u2013 ${f(aMax, 3)} mm; B ${f(bMin, 3)} \u2013 ${f(bMax, 3)} mm` : `B ${f(bMin, 3)} \u2013 ${f(bMax, 3)} mm`);
  return [
    ['Thread', `M${r.d} \u00d7 ${r.P} mm (coarse)`],
    ['Width across flats s', A ? `max ${f(r.smax)} mm; min A ${f(r.sminA)} mm, B ${f(r.sminB)} mm` : `max ${f(r.smax)} mm; min ${f(r.sminB)} mm (grade B)`],
    ['Width across corners e', `min ${gr(r.eminA, r.eminB)}`],
    ['Head height k', `nominal ${r.knom} mm; ${dim2(r.kAmin, r.kAmax, r.kBmin, r.kBmax)}`],
    ['Wrenching height k<sub>w</sub>', `min ${gr(r.kwA, r.kwB)}`],
    ['Bearing face diameter d<sub>w</sub>', `min ${gr(r.dwminA, r.dwminB)}`],
    ['Shank d<sub>s</sub>', `max ${f(r.dsmax)} mm; min ${A ? `A ${f(r.dsminA)} mm, B ${f(r.dsminB)} mm` : `${f(r.dsminB)} mm (grade B)`}`],
    ['Thread length b (reference)', `${r.b1 ?? '\u2013'} mm for l \u2264 125; ${r.b2 ?? '\u2013'} mm for 125 < l \u2264 200; ${r.b3} mm for l > 200`],
    ['Under-head fillet r, thread run-out l<sub>f</sub>', `r min ${f(r.rmin)} mm; l<sub>f</sub> max ${f(r.lf, r.lf < 1 ? 2 : 1)} mm`],
    ['Chamfer c, seat d<sub>a</sub>', `c ${f(r.cmin)} \u2013 ${f(r.cmax)} mm; d<sub>a</sub> max ${f(r.damax, 1)} mm`],
    ['Product grade', A ? 'A (up to M24 and l \u2264 10 d or 150 mm) and B' : 'B (grade A does not apply above M24)'],
  ];
}
const ROWS = { nut: nutRows, washer: washerRows, shcs: shcsRows, bolt: boltRows };

export function renderLookup(res, title) {
  if (res.error) return `<p class="calc-error" role="alert">${esc(res.error)}</p>`;
  const rows = ROWS[res.kind](res.row);
  return `<div class="tbl-wrap"><table class="calc-table"><caption>${esc(title)} M${res.row.d}</caption><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>`;
}

/** the full chart of a family: head row and one row per size, each size linking to the lookup */
export function renderChart(kind, rows) {
  const defs = {
    nut: [['Thread', (r) => `M${r.d}`], ['P', (r) => r.P], ['s max', (r) => f(r.smax)], ['s min', (r) => f(r.smin)], ['e min', (r) => f(r.emin)], ['m max', (r) => f(r.mmax)], ['m min', (r) => f(r.mmin)], ['m\u2032w min', (r) => f(r.mwmin)], ['dw min', (r) => f(r.dwmin)], ['c max', (r) => f(r.cmax)], ['da max', (r) => f(r.damax)]],
    washer: [['Size', (r) => `M${r.d}`], ['d1 min', (r) => f(r.d1min)], ['d1 max', (r) => f(r.d1max)], ['d2 max', (r) => f(r.d2max)], ['d2 min', (r) => f(r.d2min)], ['h nom', (r) => f(r.hnom, 2)], ['h max', (r) => f(r.hmax, 2)], ['h min', (r) => f(r.hmin, 2)], ['Mass, g', (r) => { const m = washerMassG(r); return f(m, m < 1 ? 3 : 2); }]],
    bolt: [['Thread', (r) => `M${r.d}`], ['P', (r) => r.P], ['s max', (r) => f(r.smax)], ['s min B', (r) => f(r.sminB)], ['e min B', (r) => f(r.eminB)], ['k nom', (r) => r.knom], ['k max B', (r) => f(r.kBmax)], ['k min B', (r) => f(r.kBmin)], ['dw min B', (r) => f(r.dwminB)], ['b l\u2264125', (r) => r.b1 ?? '\u2013'], ['b \u2264200', (r) => r.b2 ?? '\u2013'], ['b >200', (r) => r.b3]],
    shcs: [['Thread', (r) => `M${r.d}${r.pref ? '' : '*'}`], ['P', (r) => r.P], ['dk max', (r) => f(r.dk_smooth)], ['dk min', (r) => f(r.dk_min)], ['k max', (r) => f(r.k_max)], ['k min', (r) => f(r.k_min)], ['s nom', (r) => f(r.s_nom, r.s_nom < 10 ? 1 : 0)], ['e min', (r) => f(r.e_min, 3)], ['t min', (r) => f(r.t_min)], ['ds max', (r) => f(r.ds_max)], ['b ref.', (r) => r.b]],
  }[kind];
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr>${defs.map(([h], i) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${defs[0][1](r)}</th>${defs.slice(1).map(([, g]) => `<td>${g(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

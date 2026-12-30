/*
 * Tap drill and thread-class limits for unified inch threads: HTML for the finder result and the table rows of the static page.
 * Uses createInchThreads (inch-threads.js), createInchLimits (inch-limits.js) and createDrills (drills.js).
 */
import { sizeName, tpiText, fmt4 } from './inch-threads.js';
import { EXT, INT, f4, fMinor, tapDrills } from './inch-limits.js';
import { label, fmtMm } from './drills.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const drillName = (g) => g.names.map(label).join(' = ');
const pct = (p) => `${Math.round(p)} %`;

function extTable(L, r) {
  const rows = EXT.map((c) => {
    const e = L.ext(r, c);
    if (!e) return '';
    return `<tr><th scope="row">${c}</th><td>${f4(e.allow)}</td><td>${f4(e.majmax)}</td><td>${f4(e.majmin)}${e.majmin3 ? ` (${f4(e.majmin3)})` : ''}</td><td>${f4(e.pmax)}</td><td>${f4(e.pmin)}</td><td>${f4(e.tol)}</td></tr>`;
  }).join('');
  const hot = EXT.some((c) => { const e = L.ext(r, c); return e && e.majmin3; });
  return `<div class="tbl-wrap"><table class="calc-table"><caption>External thread (screw), limits in inches</caption><thead><tr><th scope="col">Class</th><th scope="col">Allowance</th><th scope="col">Major max</th><th scope="col">Major min</th><th scope="col">Pitch max</th><th scope="col">Pitch min</th><th scope="col">Pitch tol.</th></tr></thead><tbody>${rows}</tbody></table></div>${hot ? '<p class="calc-hint">Bracketed major minimum: for unfinished hot material, not including standard fasteners with rolled threads (note 3 of the table).</p>' : ''}`;
}
function intTable(L, r) {
  const rows = INT.map((c) => {
    const i = L.int(r, c);
    if (!i) return '';
    return `<tr><th scope="row">${c}</th><td>${fMinor(i.minmin, c)}</td><td>${fMinor(i.minmax, c)}</td><td>${f4(i.pmin)}</td><td>${f4(i.pmax)}</td><td>${f4(i.tol)}</td><td>${f4(i.majmin)}</td></tr>`;
  }).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><caption>Internal thread (nut or tapped hole), limits in inches</caption><thead><tr><th scope="col">Class</th><th scope="col">Minor min</th><th scope="col">Minor max</th><th scope="col">Pitch min</th><th scope="col">Pitch max</th><th scope="col">Pitch tol.</th><th scope="col">Major min</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function drillTable(t, D, n) {
  if (!t) return '';
  const rg = (c) => `${fMinor(c.minmin, c === t.range3 ? '3B' : '2B')} to ${fMinor(c.minmax, c === t.range3 ? '3B' : '2B')} in`;
  const head = `<p>Minor diameter of the tapped hole: ${rg(t.range)} (class 2B)${t.range3 ? `, ${rg(t.range3)} (class 3B)` : ''}.</p>`;
  if (!t.list.length) {
    const nr = t.near;
    const near = nr && !nr.error ? ` The nearest drills are ${[nr.below, nr.above].filter(Boolean).map((g) => `${drillName(g)} (${fmt4(g.in)} in)`).join(' and ')}.` : '';
    return `${head}<p class="calc-warn" role="status">No standard drill of the table lies inside these limits.${near}</p>`;
  }
  const rows = t.list.map((x) => `<tr><th scope="row">${esc(drillName(x.g))}</th><td>${fmt4(x.g.in)}</td><td>${fmtMm(x.g.mm)}</td><td>${pct(x.pct)}</td><td>${pct(x.pctOld)}</td><td>${x.classes.join(', ')}</td></tr>`).join('');
  return `${head}<div class="tbl-wrap"><table class="calc-table"><caption>Drills inside the minor-diameter limits</caption><thead><tr><th scope="col">Drill</th><th scope="col">Diameter, in</th><th scope="col">Diameter, mm</th><th scope="col">Full thread, 1.0825 P basis</th><th scope="col">Full thread, older 1.299 P charts</th><th scope="col">Within the limits of class</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** HTML for the finder result: class limits and tap drills of every thread that matches the text. */
export function renderTap(T, L, Dr, text) {
  const p = T.parse(text);
  if (p.error) return `<p class="calc-error" role="alert">${esc(p.error)}</p>`;
  const hit = T.find(p);
  if (!hit.length) {
    const near = T.pitchesFor(p.D);
    if (near.length) return `<p class="calc-warn" role="status">${esc(sizeName(p.D))} in is not listed with ${p.n ? `${p.n} threads per inch` : 'that pitch or series'} in the standard series. Listed for this size: ${esc(near.join(', '))}.</p>`;
    return `<p class="calc-warn" role="status">${esc(String(p.D))} in is not a size of the standard series. Sizes run from #0 (0.060 in) to 6 in.</p>`;
  }
  return hit.map((r) => {
    const row = L.get(r.d, r.n);
    const title = `${esc(sizeName(r.d))}-${esc(tpiText(r.n))} ${esc(r.series.join(', '))}`;
    if (!row) return `<h3>${title}</h3><p class="calc-warn" role="status">Limits of size for this combination are not in Table 3A.</p>`;
    return `<h3>${title}</h3>${drillTable(tapDrills(L, Dr, r.d, r.n), r.d, r.n)}${intTable(L, row)}${extTable(L, row)}`;
  }).join('');
}

/** Cells of the static table of one series: thread, minor limits and the drills inside them. */
export function tapRows(T, L, Dr, series) {
  return T.bySeries(series).map((r) => {
    const t = tapDrills(L, Dr, r.d, r.n);
    if (!t) return null;
    const drills = t.list.length ? t.list.map((x) => `${esc(drillName(x.g))} (${fmt4(x.g.in)} in)`).join(', ') : `none (nearest: ${t.near && !t.near.error ? [t.near.below, t.near.above].filter(Boolean).map((g) => esc(drillName(g))).join(', ') : ''})`;
    return [esc(r.name), esc(tpiText(r.n)), fmt4(r.d), fMinor(t.range.minmin, '2B'), fMinor(t.range.minmax, '2B'), t.range3 ? f4(t.range3.minmax) : '', drills];
  }).filter(Boolean);
}

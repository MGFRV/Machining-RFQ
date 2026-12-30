/*
 * Percent of full thread: HTML for the calculator result and the rows of the static tables.
 */
import { label, fmtMm, fmtIn } from './drills.js';
import { pctOf, drillFor, BASES } from './engagement.js';
import { H8, H8_OLD } from './metric-tap.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p1 = (v) => `${v.toFixed(1)} %`;
const f3 = (v) => v.toFixed(3);
const f4 = (v) => v.toFixed(4);
const drillName = (g) => g.names.map(label).join(' = ');

function dia(r, mm) { return r.sys === 'inch' ? `${f4(mm / 25.4)} in (${f3(mm)} mm)` : `${f3(mm)} mm (${f4(mm / 25.4)} in)`; }

function statusHtml(r) {
  const L = r.limits;
  if (!L) return `<p class="calc-hint">The limits of size of the hole are not listed for this thread.</p>`;
  const range = r.sys === 'inch' ? `${f4(L.min / 25.4)} to ${f4(L.max / 25.4)} in (${f3(L.min)} to ${f3(L.max)} mm)` : `${f3(L.min)} to ${f3(L.max)} mm`;
  const cls = esc(L.cls);
  const note = L.cls !== L.requested ? ` (ISO 965-1:2013 prints no ${esc(L.requested)} for this pitch)` : '';
  if (r.status === 'inside') return `<p class="calc-note" role="status">The drill is inside the minor-diameter limits of class ${cls}${note}: ${range}.</p>`;
  if (r.status === 'below') return `<p class="calc-warn" role="status">The drill is smaller than the minimum minor diameter of class ${cls}${note} (${range}): the hole leaves more than the full thread height of the basic profile and the tap cuts more than it should.</p>`;
  return `<p class="calc-warn" role="status">The drill is larger than the maximum minor diameter of class ${cls}${note} (${range}): the thread of the tapped hole can be thinner than the class allows.</p>`;
}

function wantHtml(r) {
  const w = r.want;
  const k = BASES[w.basis];
  const basisText = w.basis === 'unified' ? '1.0825 P basis' : 'older 1.299 P basis';
  const head = `<p>For <strong>${w.pct} %</strong> of full thread on the ${basisText} the hole is <strong>${dia(r, w.ideal)}</strong>.</p>`;
  if (w.error || !w.near) return `${head}<p class="calc-hint">${esc(w.error || 'No standard drill is near this size.')}</p>`;
  const list = [w.near.below, w.near.above].filter((g, i, a) => g && a.indexOf(g) === i);
  if (!list.length) return head;
  const rows = list.map((g) => `<tr><th scope="row">${esc(drillName(g))}</th><td>${fmtMm(g.mm)}</td><td>${fmtIn(g.in)}</td><td>${p1(pctOf(r.D, r.P, g.mm, H8))}</td><td>${p1(pctOf(r.D, r.P, g.mm, H8_OLD))}</td></tr>`).join('');
  return `${head}<div class="tbl-wrap"><table class="calc-table"><caption>Nearest standard drills (the largest not over, the smallest not under)</caption><thead><tr><th scope="col">Drill</th><th scope="col">Diameter, mm</th><th scope="col">Diameter, in</th><th scope="col">Full thread, 1.0825 P basis</th><th scope="col">Full thread, older 1.299 P basis</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function targetTable(r) {
  const rows = r.targetRows.map((x) => `<tr><th scope="row">${x.pct} %</th><td>${f3(x.unified)}</td><td>${f4(x.unified / 25.4)}</td><td>${f3(x.older)}</td><td>${f4(x.older / 25.4)}</td></tr>`).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><caption>Hole diameter for a wanted percent of full thread, ${esc(r.name)}</caption><thead><tr><th scope="col">Full thread</th><th scope="col">1.0825 P basis, mm</th><th scope="col">1.0825 P basis, in</th><th scope="col">Older 1.299 P basis, mm</th><th scope="col">Older 1.299 P basis, in</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** HTML for a result of engagement.analyze */
export function renderEngagement(r) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const d = r.drill;
  const dName = d.designation ? ` (${esc(label(d.designation))})` : '';
  const warn = r.pct > 100.0001 ? `<p class="calc-warn" role="status">More than 100 %: the hole is smaller than the basic minor diameter ${dia(r, r.basicMinor)}.</p>` : r.pct <= 0 ? '' : '';
  const eng = r.sys === 'inch' ? `${f4(r.engaged / 25.4)} in of ${f4(r.full / 25.4)} in` : `${f3(r.engaged)} mm of ${f3(r.full)} mm`;
  return `${r.note ? `<p class="calc-hint">${esc(r.note)}</p>` : ''}<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">Thread</th><td>${esc(r.name)}: major diameter ${dia(r, r.D)}, pitch ${r.sys === 'inch' ? `${f4(r.P / 25.4)} in` : `${r.P} mm`}</td></tr>
<tr><th scope="row">Drill</th><td>${dia(r, d.mm)}${dName}</td></tr>
<tr><th scope="row">Full thread, 1.0825 P basis</th><td><strong>${p1(r.pct)}</strong></td></tr>
<tr><th scope="row">Full thread, older 1.299 P basis</th><td><strong>${p1(r.pctOld)}</strong></td></tr>
<tr><th scope="row">Thread height left in the hole</th><td>${eng}</td></tr>
<tr><th scope="row">Basic minor diameter (100 %)</th><td>${dia(r, r.basicMinor)}</td></tr>
</tbody></table></div>${warn}${statusHtml(r)}${wantHtml(r)}${targetTable(r)}`;
}

/** Static table, metric coarse threads, class 6H: what the minor-diameter limits mean as percent of full thread */
export function metricBandRows(TM) {
  const out = [];
  for (const s of TM.sizes) {
    if (!s.coarse || s.d > 24 || s.d < 1.6) continue;
    const r = TM.limits(s.d, s.coarse, '6g', '6H').internal;
    if (r.error) continue;
    const D = s.d, P = s.coarse;
    out.push([`M${D}`, String(P), f3(r.minor.min), f3(r.minor.max), p1(pctOf(D, P, r.minor.max, H8)), p1(pctOf(D, P, r.minor.max, H8_OLD)), f3(drillFor(D, P, 75, H8_OLD)), f3(drillFor(D, P, 75, H8))]);
  }
  return out;
}

/** Static table, UNC threads, class 2B */
export function inchBandRows(TI, LI) {
  const out = [];
  for (const t of TI.bySeries('UNC')) {
    const row = LI.get(t.d, t.n);
    const i = row && LI.int(row, '2B');
    if (!i) continue;
    const D = t.d, P = 1 / t.n;
    out.push([esc(t.name), String(t.n), f4(i.minmin), f4(i.minmax), p1(pctOf(D, P, i.minmax, H8)), p1(pctOf(D, P, i.minmax, H8_OLD)), f4(drillFor(D, P, 75, H8_OLD)), f4(drillFor(D, P, 75, H8))]);
  }
  return out;
}

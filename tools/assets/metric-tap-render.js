/*
 * Tap drill of ISO metric threads: HTML for the finder result and the rows of the static table.
 * Uses createThread (thread.js), createDrills (drills.js) and metric-tap.js.
 */
import { metricTap, parseMetric, findMetric } from './metric-tap.js';
import { label, fmtMm, fmtIn } from './drills.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f3 = (v) => v.toFixed(3);
const drillName = (g) => g.names.map(label).join(' = ');
const pct = (p) => `${Math.round(p)} %`;
const name = (d, P, coarse) => `M${d}${coarse ? '' : `×${P}`}`;

function limitsTable(r) {
  const i = r.internal;
  return `<div class="tbl-wrap"><table class="calc-table"><caption>Internal thread ${esc(r.usedCls)}, limits in millimetres</caption><thead><tr><th scope="col"></th><th scope="col">Minimum</th><th scope="col">Maximum</th></tr></thead><tbody>
<tr><th scope="row">Minor diameter D<sub>1</sub> (the hole before tapping)</th><td>${f3(i.minor.min)}</td><td>${f3(i.minor.max)}</td></tr>
<tr><th scope="row">Pitch diameter D<sub>2</sub></th><td>${f3(i.pitch.min)}</td><td>${f3(i.pitch.max)}</td></tr>
<tr><th scope="row">Major diameter D</th><td>${f3(i.major.min)}</td><td></td></tr></tbody></table></div>`;
}

function drillTable(r) {
  const head = `<p>Minor diameter D<sub>1</sub> of the tapped hole, class ${esc(r.usedCls)}: ${f3(r.minor.min)} to ${f3(r.minor.max)} mm.${r.usedCls !== r.cls ? ` ISO 965-1:2013 prints no ${esc(r.cls)} for this pitch, so the finer class ${esc(r.usedCls)} is used.` : ''}</p>`;
  if (!r.list.length) {
    const nr = r.near;
    if (!nr || nr.error) return `${head}<p class="calc-warn" role="status">The drill table (ASME B94.11M) ends at 25 mm, so no drill of the table lies inside these limits.</p>`;
    const near = [nr.below, nr.above].filter(Boolean).map((g) => `${esc(drillName(g))} (${fmtMm(g.mm)} mm)`).join(' and ');
    return `${head}<p class="calc-warn" role="status">No drill of the table lies inside these limits.${near ? ` The nearest are ${near}.` : ''}</p>`;
  }
  const rows = r.list.map((x) => `<tr><th scope="row">${esc(drillName(x.g))}</th><td>${fmtMm(x.g.mm)}</td><td>${fmtIn(x.g.in)}</td><td>${pct(x.pct)}</td><td>${pct(x.pctOld)}</td></tr>`).join('');
  return `${head}<div class="tbl-wrap"><table class="calc-table"><caption>Drills inside the minor-diameter limits</caption><thead><tr><th scope="col">Drill</th><th scope="col">Diameter, mm</th><th scope="col">Diameter, in</th><th scope="col">Full thread, 1.0825 P basis</th><th scope="col">Full thread, older 1.299 P charts</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** HTML for the finder: every ISO 262 thread matching the text, for the internal class `cls`. */
export function renderMetricTap(T, Dr, text, cls = '6H') {
  const p = parseMetric(text);
  if (p.error) return `<p class="calc-error" role="alert">${esc(p.error)}</p>`;
  const clsText = String(cls).trim() || '6H';
  const pc = T.parseInternal(clsText);
  if (pc.error) return `<p class="calc-error" role="alert">${esc(pc.error)}</p>`;
  const hit = findMetric(T, p);
  if (!hit.length) {
    const sz = T.sizes.find((s) => s.d === p.d);
    if (sz) return `<p class="calc-warn" role="status">M${esc(String(p.d))} is not listed with ${p.P !== null ? `a pitch of ${esc(String(p.P))} mm` : `that thread kind`} in ISO 262. Listed pitches: ${esc(T.pitches(sz).join(', '))} mm.</p>`;
    return `<p class="calc-warn" role="status">M${esc(String(p.d))} is not a size selected in ISO 262 (M1 to M100).</p>`;
  }
  return hit.map((h) => {
    const r = metricTap(T, Dr, h.d, h.P, clsText);
    const title = `${esc(name(h.d, h.P, h.coarse))}${h.coarse ? ' (coarse, pitch ' + esc(String(h.P)) + ' mm)' : ''}`;
    if (r.error) return `<h3>${title}</h3><p class="calc-warn" role="status">${esc(r.error)}</p>`;
    return `<h3>${title}</h3>${drillTable(r)}${limitsTable(r)}`;
  }).join('');
}

/** Rows of the static table: thread, pitch, D1 limits and the drills inside them, for the sizes whose limits reach the drill table (up to 25 mm). */
export function metricTapRows(T, Dr, cls = '6H') {
  const rows = [];
  for (const s of T.sizes) {
    for (const P of T.pitches(s)) {
      const r = metricTap(T, Dr, s.d, P, cls);
      if (r.error || r.minor.min > 25) continue;
      const withMm = (g) => (g.names.some((n) => n.t === 'm') ? esc(drillName(g)) : `${esc(drillName(g))} (${fmtMm(g.mm)} mm)`);
      const drills = r.list.length ? r.list.map((x) => withMm(x.g)).join(', ') : 'none';
      rows.push({ d: s.d, P, cls: r.usedCls, cells: [esc(name(s.d, P, r.coarse)), String(P), `${f3(r.minor.min)}`, `${f3(r.minor.max)}`, esc(r.usedCls), drills] });
    }
  }
  return rows;
}

/*
 * Bolt torque calculator: HTML for the result.
 */
import { N_PER_LBF, NM_PER_FTLB, NM_PER_INLB, MPA_PER_KSI, MM2_PER_IN2, DB_FACTOR } from './bolt-torque.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmt = (v) => (v >= 1000 ? v.toFixed(0) : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3));
const nm = (T) => `${fmt(T)} N\u00b7m`;
const both = (T) => `<strong>${fmt(T)} N\u00b7m</strong> = ${fmt(T / NM_PER_FTLB)} ft\u00b7lb = ${fmt(T / NM_PER_INLB)} in\u00b7lb`;
const force = (F) => `<strong>${fmt(F / 1000)} kN</strong> = ${fmt(F / N_PER_LBF)} lbf`;
const stressText = (s) => `${fmt(s)} MPa = ${fmt(s / MPA_PER_KSI)} ksi`;

export function renderTorque(r) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const src = { strength: 'from the strength and the share entered', force: 'entered', torque: 'worked back from the torque entered' }[r.source];
  let warn = '';
  if (r.ratio !== null && r.ratio > 1) warn = `<p class="calc-warn" role="status">The stress in the stress area is ${(r.ratio * 100).toFixed(0)} % of the strength entered: above it. The bolt would yield.</p>`;
  else if (r.ratio !== null && r.ratio > 0.9) warn = `<p class="calc-warn" role="status">The stress in the stress area is ${(r.ratio * 100).toFixed(0)} % of the strength entered: very close to it.</p>`;
  const parts = r.parts ? (() => {
    const tot = r.parts.lift + r.parts.thread + r.parts.bearing;
    const row = (n, v) => `<tr><th scope="row">${n}</th><td>${nm(v * r.F)}</td><td>${(v / tot * 100).toFixed(0)} %</td></tr>`;
    return `<div class="tbl-wrap"><table class="calc-table"><caption>Where the torque goes (friction form)</caption><thead><tr><th scope="col">Part</th><th scope="col">Torque</th><th scope="col">Share</th></tr></thead><tbody>${row('Lifting the load along the thread (P / 2\u03c0)', r.parts.lift)}${row('Friction in the thread', r.parts.thread)}${row(`Friction under the head or nut (D<sub>b</sub> = ${fmt(r.Db)} mm)`, r.parts.bearing)}</tbody></table></div>${r.Db === DB_FACTOR * r.D ? `<p class="calc-hint">No bearing diameter was entered: ${DB_FACTOR} \u00d7 d was assumed.</p>` : ''}`;
  })() : '';
  const rows = r.table.map((x) => `<tr><th scope="row">${x.K}</th><td>${fmt(x.T)} N\u00b7m (${fmt(x.T / NM_PER_FTLB)} ft\u00b7lb)</td><td>${fmt(x.F / 1000)} kN (${fmt(x.F / N_PER_LBF)} lbf)</td></tr>`).join('');
  return `${r.note ? `<p class="calc-hint">${esc(r.note)}</p>` : ''}<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">Thread</th><td>${esc(r.name)}: major diameter ${fmt(r.D)} mm, pitch ${r.sys === 'inch' ? `${(r.P / 25.4).toFixed(4)} in` : `${r.P} mm`}</td></tr>
<tr><th scope="row">Tensile stress area A<sub>s</sub></th><td>${fmt(r.As)} mm\u00b2 = ${(r.As / MM2_PER_IN2).toFixed(4)} in\u00b2</td></tr>
<tr><th scope="row">Preload F (${esc(src)})</th><td>${force(r.F)}</td></tr>
<tr><th scope="row">Stress F / A<sub>s</sub></th><td>${stressText(r.stress)}${r.ratio !== null ? `, ${(r.ratio * 100).toFixed(0)} % of the strength entered` : ''}</td></tr>
<tr data-headline><th scope="row">Tightening torque T</th><td>${both(r.T)}</td></tr>
<tr><th scope="row">${r.mode === 'K' ? 'Nut factor K (entered)' : 'Equivalent nut factor K = T / (d F)'}</th><td>${r.mode === 'K' ? r.K : r.Keq.toFixed(3)}</td></tr>
</tbody></table></div>${warn}${parts}
<div class="tbl-wrap"><table class="calc-table"><caption>How much the nut factor matters (same preload and same torque)</caption><thead><tr><th scope="col">K</th><th scope="col">Torque for this preload</th><th scope="col">Preload at this torque</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

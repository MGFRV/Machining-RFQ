/*
 * Steel pipe tools: HTML for the calculator result and for the wall-thickness table of one size. Used by the browser,
 * by the build (static result and size pages) and by the tests.
 */
import { MM_PER_IN, M_PER_FT } from './pipe.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sp = (s) => String(s).replace(/ /g, '\u202f'); // thin no-break space inside thousands groups
export const f2 = (v) => sp(v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/,/g, ' '));
export const f3 = (v) => v.toFixed(3);
/** significant figures that read well for areas and volumes */
export const sig = (v) => (v >= 1000 ? sp(Math.round(v).toLocaleString('en-US').replace(/,/g, ' ')) : v >= 100 ? v.toFixed(1) : v >= 10 ? v.toFixed(2) : v >= 1 ? v.toFixed(3) : v.toFixed(4));
export const odMmText = (z) => (z.odMm >= 800 ? String(Math.round(z.odMm)) : z.odMm >= 250 ? z.odMm.toFixed(1) : z.odMm.toFixed(2));
const odIn = (z) => (z.odIn >= 32 ? z.odIn.toFixed(1) : z.odIn >= 10 ? z.odIn.toFixed(2) : z.odIn.toFixed(3));

/** "STD / Sch 40" style label of a table row */
export const wallLabel = (r) => [r.ident, r.sched ? `Sch ${r.sched}` : ''].filter(Boolean).join(' / ') || '\u2013';

/** the table of every wall of a size: designation, wall, inside diameter, weight; ID is computed, the rest is printed in the standard */
export function renderSizeTable(size) {
  const rows = size.rows.map((r) => {
    const id = size.odMm - 2 * r.tMm;
    return `<tr><th scope="row">${esc(wallLabel(r))}</th><td>${f3(r.tIn)}</td><td>${f2(r.tMm)}</td><td>${f3(id / MM_PER_IN)}</td><td>${f2(id)}</td><td>${f2(r.lbFt)}</td><td>${f2(r.kgM)}</td></tr>`;
  }).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><caption>NPS ${esc(size.nps)} (DN ${size.dn}): outside diameter ${odIn(size)} in (${odMmText(size)} mm)</caption><thead><tr><th scope="col">Designation</th><th scope="col">Wall, in</th><th scope="col">Wall, mm</th><th scope="col">Inside dia., in</th><th scope="col">Inside dia., mm</th><th scope="col">Weight, lb/ft</th><th scope="col">Mass, kg/m</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderPipe(r) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  if (r.kind === 'size') return `<p class="calc-hint">Enter a schedule (for example 40, 80, STD, XS or XXS) to get the weight. The walls of this size:</p>${renderSizeTable(r.size)}`;
  const title = r.row
    ? `NPS ${esc(r.size.nps)} (DN ${r.size.dn}), ${esc(wallLabel(r.row))}`
    : `Custom pipe, OD ${f3(r.odIn)} in (${f2(r.odMm)} mm), wall ${f3(r.tIn)} in (${f2(r.tMm)} mm)`;
  const mat = Math.abs(r.factor - 1) < 1e-9 ? 'steel (the equation of ASME B36.10M, 7850 kg/m\u00b3)' : `density ${sp(String(r.rho))} kg/m\u00b3 (the steel value scaled by ${r.factor.toFixed(4)})`;
  const total = r.lengthM === null ? '' : `<tr><th scope="row">Weight of ${esc(sig(r.lengthM))} m (${esc(sig(r.lengthM / M_PER_FT))} ft)</th><td><strong>${f2(r.totalKg)} kg</strong> = ${f2(r.totalLb)} lb</td></tr>`;
  const note = (r.notes || []).map((n) => `<p class="calc-note">${n.kind === 'misprint'
    ? `The standard prints ${esc(n.printed)} for ${n.cell === 't_mm' ? 'this wall in mm' : 'this mass in kg/m'}; the equation and the other columns of the same row give ${esc(String(n.value))}. This page uses ${esc(String(n.value))}.`
    : `The equation gives ${esc(String(n.equation))} kg/m, a value at a rounding edge (372.905); the standard prints ${esc(n.printed)}. The printed value is shown.`}</p>`).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><caption>${title}</caption><tbody>
<tr><th scope="row">Outside diameter</th><td>${f3(r.odIn)} in = ${f2(r.odMm)} mm</td></tr>
<tr><th scope="row">Wall thickness</th><td>${f3(r.tIn)} in = ${f2(r.tMm)} mm</td></tr>
<tr><th scope="row">Inside diameter (computed)</th><td>${f3(r.idIn)} in = ${f2(r.idMm)} mm</td></tr>
<tr><th scope="row">Plain end weight (${r.row ? 'table of the standard' : 'equation, rounded to 0.01'}${Math.abs(r.factor - 1) < 1e-9 ? '' : ', scaled'})</th><td><strong>${f2(r.lbFt)} lb/ft</strong> = <strong>${f2(r.kgM)} kg/m</strong></td></tr>
${total}
<tr><th scope="row">Metal cross-section</th><td>${sig(r.metalMm2)} mm\u00b2 = ${sig(r.metalMm2 / (MM_PER_IN * MM_PER_IN))} in\u00b2</td></tr>
<tr><th scope="row">Flow area (inside)</th><td>${sig(r.flowMm2)} mm\u00b2 = ${sig(r.flowMm2 / (MM_PER_IN * MM_PER_IN))} in\u00b2</td></tr>
<tr><th scope="row">Inside volume</th><td>${sig(r.volLm)} L/m = ${sig(r.galFt)} US gal/ft</td></tr>
<tr><th scope="row">Outside surface</th><td>${sig(r.surfaceM2m)} m\u00b2 per metre = ${sig(r.surfaceM2m * M_PER_FT * 10.763910416709722)} ft\u00b2 per foot</td></tr>
<tr><th scope="row">Material</th><td>${mat}</td></tr>
</tbody></table></div>${note}<p class="calc-hint">Plain end: the weight of the pipe body without threads, coupling or coating. Welded pipe is also weighed as plain end.</p>`;
}

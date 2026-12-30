/*
 * Roughness parameters (ISO 4287): HTML for the result.
 */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const g = (v, d = 3) => (v === null || v === undefined || !Number.isFinite(v) ? '\u2013' : Math.abs(v) >= 100 ? v.toFixed(1) : Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(d));

export function renderRoughness(r, unit = '\u00b5m') {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const u = esc(unit || '');
  const rows = [
    ['Ra', 'Arithmetic mean deviation', `${g(r.Ra)} ${u}`],
    ['Rq', 'Root mean square deviation', `${g(r.Rq)} ${u}`],
    ['Rz', 'Maximum height of the profile (peak + valley) per sampling length', `${g(r.Rz)} ${u}`],
    ['Rp / Rv', 'Maximum peak height / maximum valley depth', `${g(r.Rp)} / ${g(r.Rv)} ${u}`],
    ['Rt', 'Total height over the evaluation length', `${g(r.Rt)} ${u}`],
    ['Rsk', 'Skewness (symmetry of the heights about the mean line)', g(r.Rsk)],
    ['Rku', 'Kurtosis (sharpness of the height distribution; 3 is a normal profile)', g(r.Rku)],
    ['RSm', 'Mean width of the profile elements (10 % of Rz and 1 % of the length discrimination)', r.RSm === null ? 'no complete element' : `${g(r.RSm, 4)} ${u === '\u00b5m' ? 'in the unit of x' : u}`],
    ['R\u0394q', 'Root mean square slope (7-point formula of ISO 4287)', r.Rdq === null ? (r.equal ? 'not available' : 'needs equal spacing of x') : `${g(r.Rdq, 4)}`],
  ];
  if (r.Rmr !== undefined) rows.push([`Rmr(${r.cut})`, `Material ratio at a level ${r.cut} ${u} below the highest peak`, `${(r.Rmr * 100).toFixed(1)} %`]);
  const sec = r.n > 1 ? `<div class="tbl-wrap"><table class="calc-table"><caption>The ${r.n} sampling lengths</caption><thead><tr><th scope="col">No.</th><th scope="col">Ra</th><th scope="col">Rq</th><th scope="col">Rz</th><th scope="col">Rsk</th><th scope="col">Rku</th></tr></thead><tbody>${r.sections.map((s, i) => `<tr><th scope="row">${i + 1}</th><td>${g(s.Ra)}</td><td>${g(s.Rq)}</td><td>${g(s.Rz)}</td><td>${g(s.Rsk)}</td><td>${g(s.Rku)}</td></tr>`).join('')}</tbody></table></div>` : '';
  return `<div class="tbl-wrap"><table class="calc-table"><caption>${r.points} points, evaluation length ${g(r.length, 4)}${r.n > 1 ? `, ${r.n} sampling lengths (the value shown is the mean of them; Rt is over the whole length)` : ''}</caption><thead><tr><th scope="col">Parameter</th><th scope="col">Meaning</th><th scope="col">Value</th></tr></thead><tbody>${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="calc-wrap">${esc(b)}</td><td><strong>${c}</strong></td></tr>`).join('')}</tbody></table></div>${sec}<p class="calc-hint">${r.mean === 'asis' ? 'The mean line is taken as zero in your data.' : 'The mean of each sampling length was subtracted, so that the mean line is zero.'} The profile must already be a roughness profile (filtered): this page does not apply the cut-off filter.</p>`;
}

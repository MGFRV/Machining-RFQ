/*
 * One-dimensional tolerance stack-up: worst case and statistical (RSS). Pure functions, no DOM.
 *
 * Each dimension has a nominal, a plus tolerance, a minus tolerance (both >= 0) and a direction (+1 adds to the gap,
 * -1 subtracts). Asymmetric tolerances are converted to a mean and a half-range:
 *   mean = nominal + (plus - minus) / 2,  half = (plus + minus) / 2
 * Gap mean = sum(direction x mean).
 * Worst case:  gap = mean +- sum(half)               (every part at its limit in the worst direction)
 * RSS:         gap = mean +- sqrt(sum(half^2))       (assumes independent, centred, normally distributed dimensions
 *                                                      with the tolerance equal to +-3 sigma; about 99.7 % of assemblies)
 * RSS is NOT a guarantee. It is only valid for processes that are in statistical control, and it is optimistic when
 * dimensions are correlated or off-centre. Worst case is the safe number.
 */

const fin = (v) => typeof v === 'number' && Number.isFinite(v);

export function stackUp(dims) {
  if (!Array.isArray(dims) || dims.length < 2) return { error: 'Enter at least two dimensions.' };
  let mean = 0, wc = 0, ss = 0;
  const rows = [];
  for (const [k, d] of dims.entries()) {
    if (!fin(d.nominal) || !fin(d.plus) || !fin(d.minus) || d.plus < 0 || d.minus < 0) return { error: `Dimension ${k + 1}: nominal must be a number and the tolerances zero or more.` };
    const dir = d.dir === -1 ? -1 : 1;
    const m = d.nominal + (d.plus - d.minus) / 2;
    const h = (d.plus + d.minus) / 2;
    mean += dir * m; wc += h; ss += h * h;
    rows.push({ name: d.name || `Dimension ${k + 1}`, dir, nominal: d.nominal, plus: d.plus, minus: d.minus, mean: m, half: h });
  }
  const rss = Math.sqrt(ss);
  return {
    rows, mean,
    worst: { half: wc, min: mean - wc, max: mean + wc },
    rss: { half: rss, min: mean - rss, max: mean + rss },
    nominalGap: rows.reduce((s, r) => s + r.dir * r.nominal, 0),
    // share of the worst-case variation that each dimension contributes
    contribution: rows.map((r) => (wc > 0 ? r.half / wc : 0)),
  };
}

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** One editable table row, shared by the static page and the browser script. */
export function rowHtml(d = {}) {
  const dir = d.dir === -1 ? -1 : 1;
  return `<tr class="su-row"><td><input class="su-name" aria-label="Name" value="${attr(d.name ?? '')}" /></td><td><select class="su-dir" aria-label="Direction"><option value="1"${dir === 1 ? ' selected' : ''}>+ adds to the gap</option><option value="-1"${dir === -1 ? ' selected' : ''}>− subtracts</option></select></td><td><input class="su-nom" inputmode="decimal" aria-label="Nominal" value="${attr(d.nominal ?? '')}" /></td><td><input class="su-plus" inputmode="decimal" aria-label="Plus tolerance" value="${attr(d.plus ?? '')}" /></td><td><input class="su-minus" inputmode="decimal" aria-label="Minus tolerance" value="${attr(d.minus ?? '')}" /></td><td><button type="button" class="su-del" aria-label="Remove this dimension">×</button></td></tr>`;
}

export const EXAMPLE = [
  { name: 'A  housing bore depth', nominal: 50, plus: 0.1, minus: 0.1, dir: 1 },
  { name: 'B  bearing width', nominal: 20, plus: 0.05, minus: 0.05, dir: -1 },
  { name: 'C  spacer', nominal: 29.5, plus: 0.2, minus: 0, dir: -1 },
];

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
export function renderStack(r, u = 'mm') {
  if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
  return `<p class="calc-fit">Gap: nominal ${t(r.nominalGap)} ${u}; mean ${t(r.mean)} ${u}</p>
<table class="calc-table"><thead><tr><th scope="col">Method</th><th scope="col">Min, ${u}</th><th scope="col">Max, ${u}</th><th scope="col">± about the mean</th></tr></thead><tbody>
<tr><th scope="row">Worst case</th><td><strong>${t(r.worst.min)}</strong></td><td><strong>${t(r.worst.max)}</strong></td><td>${t(r.worst.half)}</td></tr>
<tr><th scope="row">RSS (±3σ, independent)</th><td>${t(r.rss.min)}</td><td>${t(r.rss.max)}</td><td>${t(r.rss.half)}</td></tr>
</tbody></table>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Dimension</th><th scope="col">Direction</th><th scope="col">Nominal</th><th scope="col">+tol</th><th scope="col">−tol</th><th scope="col">Share of worst case</th></tr></thead><tbody>${r.rows.map((x, i) => `<tr><th scope="row">${x.name.replace(/[<>&"]/g, '')}</th><td>${x.dir > 0 ? '+' : '−'}</td><td>${t(x.nominal)}</td><td>${t(x.plus)}</td><td>${t(x.minus)}</td><td>${(r.contribution[i] * 100).toFixed(0)} %</td></tr>`).join('')}</tbody></table></div>`;
}

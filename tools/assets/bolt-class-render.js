/*
 * Property classes (ISO 898-1): HTML for the calculator result and for the table of classes.
 */
import { N_PER_LBF } from './bolt-torque.js';
import { sf3 } from './bolt-class.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kN = (N) => { const v = sf3(N) / 1000; return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3); };
const lbf = (N) => { const v = sf3(N / N_PER_LBF); return v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 100 ? v.toFixed(0) : v.toFixed(1); };
const rng = (a) => (a ? `${a[0]}\u2013${a[1]}` : '\u2013');
export const v = (x, unit = '') => (x === null || x === undefined ? '\u2013' : `${x}${unit}`);

export function renderClassTable(classes) {
  const rows = classes.map((c) => `<tr><th scope="row">${esc(c.id)}${c.size === 'all' ? '' : `<br><small>${esc(c.size)}</small>`}</th><td>${c.rm_min}</td><td>${v(c.rel_min ?? c.rp02_min ?? c.rpf_min)}</td><td>${c.sp}</td><td>${v(c.a_min)}</td><td>${v(c.z_min)}</td><td>${rng(c.hv)}</td><td>${rng(c.hbw)}</td><td>${c.hrc ? rng(c.hrc) : c.hrb ? `${c.hrb[0]}\u2013${c.hrb[1]} HRB` : '\u2013'}</td></tr>`).join('');
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th><th scope="col">R<sub>m</sub> min, MPa</th><th scope="col">Yield min, MPa</th><th scope="col">S<sub>p</sub>, MPa</th><th scope="col">A min, %</th><th scope="col">Z min, %</th><th scope="col">HV</th><th scope="col">HBW</th><th scope="col">HRC</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderBoltClass(r) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const rows = r.all.map((x) => `<tr${r.sel && r.sel.id === x.id ? ' class="pref"' : ''}><th scope="row">${esc(x.id)}</th><td>${kN(x.Fm)} kN<br><small>${lbf(x.Fm)} lbf</small></td><td>${kN(x.Fp)} kN<br><small>${lbf(x.Fp)} lbf</small></td><td>${x.Fy === null ? '\u2013' : `${kN(x.Fy)} kN<br><small>${lbf(x.Fy)} lbf</small>`}</td></tr>`).join('');
  let sel = '';
  if (r.sel) {
    const s = r.sel, c = s.c;
    sel = `<p class="calc-fit"><strong>${esc(r.name)}, class ${esc(s.id)}:</strong> breaking load at least <strong>${kN(s.Fm)} kN</strong> (${lbf(s.Fm)} lbf), proof load <strong>${kN(s.Fp)} kN</strong> (${lbf(s.Fp)} lbf).</p>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">Stress area A<sub>s</sub></th><td>${r.As.toFixed(r.As < 100 ? 2 : 1)} mm\u00b2 = ${(r.As / 645.16).toFixed(4)} in\u00b2</td></tr>
<tr><th scope="row">Minimum tensile strength R<sub>m</sub></th><td>${c.rm_min} MPa (${(c.rm_min / 6.894757293168361).toFixed(0)} ksi)</td></tr>
<tr><th scope="row">Stress under proof load S<sub>p</sub></th><td>${c.sp} MPa</td></tr>
<tr><th scope="row">${s.yieldName ? `Yield strength (${esc(s.yieldName)}, min)` : 'Yield'}</th><td>${s.yieldStrength === null ? 'not specified' : `${s.yieldStrength} MPa; A<sub>s</sub> \u00d7 yield = ${kN(s.Fy)} kN`}${c.rpf_min ? ' (value for the proof load ratio only, not a test result)' : ''}</td></tr>
<tr><th scope="row">Elongation after fracture A</th><td>${c.a_min ? `${c.a_min} % min` : c.af_min ? `A<sub>f</sub> ${c.af_min} min (full-size fastener)` : '\u2013'}</td></tr>
<tr><th scope="row">Hardness</th><td>${rng(c.hv)} HV, ${rng(c.hbw)} HBW${c.hrc ? `, ${rng(c.hrc)} HRC` : `, ${c.hrb[0]}\u2013${c.hrb[1]} HRB`}</td></tr>
</tbody></table></div>`;
  }
  return `${sel}<div class="tbl-wrap"><table class="calc-table"><caption>${esc(r.name)}: loads of every class (A<sub>s</sub> = ${r.As.toFixed(r.As < 100 ? 2 : 1)} mm\u00b2)</caption><thead><tr><th scope="col">Class</th><th scope="col">Min. breaking load F<sub>m</sub></th><th scope="col">Proof load F<sub>p</sub></th><th scope="col">A<sub>s</sub> \u00d7 yield</th></tr></thead><tbody>${rows}</tbody></table></div><p class="calc-hint">Loads are A<sub>s</sub> times the strength, rounded to three significant figures like Tables 4 to 7 of ISO 898-1. A bolt with a reduced head or shank (low head, countersunk, waisted) can carry less than these loads.</p>`;
}

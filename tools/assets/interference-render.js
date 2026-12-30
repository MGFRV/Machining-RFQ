/*
 * Interference fit calculator: HTML for the result.
 */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmt = (v) => (Math.abs(v) >= 1000 ? v.toFixed(0) : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3));
const um = (v) => `${v.toFixed(1)} \u00b5m`;
const mmv = (v) => v.toFixed(4);

export function renderInterference(r) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const f = r.fit;
  const L = r.limits;
  const cell = (c, x) => (c === null ? '\u2013' : x);
  const mn = r.min, mx = r.max;
  const sf = (s) => (s === null ? '\u2013' : s.toFixed(2));
  const rows = [
    ['Interference of the fit \u03b4 (diametral)', mn ? um(mn.delta) : 'none guaranteed', um(mx.delta)],
    ...(r.flat > 0 ? [[`Effective interference (less ${r.flat} \u00b5m flattened)`, mn ? um(mn.eff) : '\u2013', um(mx.eff)]] : []),
    ['Contact pressure p', cell(mn, mn && `${fmt(mn.p)} MPa`), `${fmt(mx.p)} MPa`],
    ['Hoop stress at the bore of the hub', cell(mn, mn && `${fmt(mn.hub.hoop)} MPa`), `${fmt(mx.hub.hoop)} MPa`],
    ['Equivalent stress in the hub (von Mises)', cell(mn, mn && `${fmt(mn.hub.vm)} MPa`), `${fmt(mx.hub.vm)} MPa`],
    ...(r.Syh ? [['Safety factor of the hub against its yield strength', cell(mn, mn && sf(mn.hub.safety)), sf(mx.hub.safety)]] : []),
    ['Hoop stress at the surface of the shaft', cell(mn, mn && `${fmt(mn.shaft.hoop)} MPa`), `${fmt(mx.shaft.hoop)} MPa`],
    ['Equivalent stress in the shaft (von Mises)', cell(mn, mn && `${fmt(mn.shaft.vm)} MPa`), `${fmt(mx.shaft.vm)} MPa`],
    ...(r.Sys ? [['Safety factor of the shaft against its yield strength', cell(mn, mn && sf(mn.shaft.safety)), sf(mx.shaft.safety)]] : []),
    ['Axial force \u03bc p \u03c0 d L (holds; the largest value is also the force to press in)', cell(mn, mn && `${fmt(mn.F / 1000)} kN`), `${fmt(mx.F / 1000)} kN`],
    ['Torque the fit transmits (F d / 2)', cell(mn, mn && `${fmt(mn.T)} N\u00b7m`), `${fmt(mx.T)} N\u00b7m`],
  ];
  const lowSafety = [r.max.hub.safety, r.max.shaft.safety].filter((s) => s !== null && s < 1);
  const warn = lowSafety.length ? '<p class="calc-warn" role="status">At the largest interference the equivalent stress reaches the yield strength entered: the elastic calculation no longer holds there.</p>' : '';
  const trans = r.type === 'transition' ? '<p class="calc-note">This is a transition fit: the smallest pair can have a clearance, so no holding force is guaranteed; the figures in the right column are for the largest interference.</p>' : '';
  const shrink = r.shrink ? `<p>Shrink fitting: heating the hub by <strong>${fmt(r.shrink.dT)} K</strong> above the shaft opens the largest interference (${um(f.maxInterference)}) plus an assembly clearance of ${r.shrink.clearance} \u00b5m, for a coefficient of thermal expansion of ${r.shrink.alpha} \u00d7 10<sup>\u22126</sup> per K.</p>` : '';
  return `<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">Fit</th><td>${esc(f.hole.cls)}/${esc(f.shaft.cls)} at ${r.d} mm: ${esc(f.type)} fit, interference ${f.minInterference > 0 ? `${um(f.minInterference)} to ${um(f.maxInterference)}` : `up to ${um(f.maxInterference)} (clearance up to ${um(f.maxClearance)})`}</td></tr>
<tr><th scope="row">Hole ${esc(f.hole.cls)}</th><td>${mmv(L.hole.min)} to ${mmv(L.hole.max)} mm</td></tr>
<tr><th scope="row">Shaft ${esc(f.shaft.cls)}</th><td>${mmv(L.shaft.min)} to ${mmv(L.shaft.max)} mm</td></tr>
<tr><th scope="row">Hub and shaft</th><td>hub outer diameter ${r.Do} mm (Q = ${r.co.Qh.toFixed(3)}); ${r.di > 0 ? `hollow shaft, bore ${r.di} mm` : 'solid shaft'}; length ${r.L} mm; friction coefficient ${r.mu}</td></tr>
</tbody></table></div>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col"></th><th scope="col">Smallest interference</th><th scope="col">Largest interference</th></tr></thead><tbody>${rows.map((x) => `<tr><th scope="row">${x[0]}</th><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('')}</tbody></table></div>${trans}${warn}${shrink}`;
}

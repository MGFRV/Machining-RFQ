import { mount, guard, num } from './calc-ui.js';
import { taper, smallDiameter, sineBar, sineBarAngle } from './taper.js';

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
const opt = (v) => (String(v).trim() === '' ? NaN : num(v));
const row = (a, b) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`;

guard(() => {
  mount({
    ids: ['D', 'd', 'L', 'unit', 'angle', 'sbL', 'sbA', 'sbH'],
    compute: (v) => ({
      tp: taper({ D: num(v.D), d: num(v.d), L: num(v.L) }),
      sd: String(v.angle).trim() === '' ? null : smallDiameter({ D: num(v.D), L: num(v.L), includedDeg: num(v.angle) }),
      sb: String(v.sbA).trim() === '' ? null : sineBar({ length: num(v.sbL), angleDeg: num(v.sbA) }),
      sa: String(v.sbH).trim() === '' ? null : sineBarAngle({ length: num(v.sbL), height: num(v.sbH) }),
    }),
    render: (r, v) => {
      const u = v.unit;
      const parts = [];
      if (r.tp.error) parts.push(`<p class="calc-error" role="alert">${r.tp.error}</p>`);
      else parts.push(`<table class="calc-table"><tbody>
${row('Taper ratio', `<strong>${t(r.tp.ratio, 6)}</strong> (1:${t(r.tp.oneIn, 4)})`)}
${row('Half angle (angle to the axis)', `<strong>${t(r.tp.halfDeg, 4)}°</strong>`)}
${row('Included angle', `${t(r.tp.includedDeg, 4)}°`)}
${row('Taper per foot (when lengths are in inches)', `${t(r.tp.perFoot, 4)} in/ft`)}
${row('Change in diameter per 100 mm of length', `${t(r.tp.ratio * 100, 4)} mm`)}
</tbody></table>`);
      if (r.sd) parts.push(r.sd.error ? `<p class="calc-error" role="alert">${r.sd.error}</p>` : `<p class="calc-note">Small diameter for D = ${v.D}, L = ${v.L} and an included angle of ${v.angle}°: <strong>${t(r.sd.d, 4)} ${u}</strong>.</p>`);
      if (r.sb) parts.push(r.sb.error ? `<p class="calc-error" role="alert">${r.sb.error}</p>` : `<p class="calc-note">Sine bar ${v.sbL} ${u} set to ${v.sbA}°: gauge block stack <strong>${t(r.sb.height, 4)} ${u}</strong>.</p>`);
      if (r.sa) parts.push(r.sa.error ? `<p class="calc-error" role="alert">${r.sa.error}</p>` : `<p class="calc-note">Sine bar ${v.sbL} ${u} on a stack of ${v.sbH} ${u}: angle <strong>${t(r.sa.angleDeg, 4)}°</strong>.</p>`);
      return parts.join('');
    },
    rfq: (r, v) => (r.tp.error ? null : { subject: 'RFQ — tapered part', lines: ['Part description:', `Taper 1:${t(r.tp.oneIn, 3)} (included angle ${t(r.tp.includedDeg, 3)}°), D ${v.D}, d ${v.d}, L ${v.L} ${v.unit}`, 'Material:', 'Quantity:'] }),
  });
});

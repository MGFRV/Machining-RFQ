import { mount, guard, num } from './calc-ui.js';
import { spur, pair, moduleFromDP, renderGear } from './gear.js';

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
const blank = (v) => String(v).trim() === '';

guard(() => {
  mount({
    ids: ['mode', 'size', 'z', 'alpha', 'z2'],
    onUpdate: (v) => { document.getElementById('l-size').textContent = v.mode === 'dp' ? 'Diametral pitch P, teeth per inch' : 'Module m, mm'; },
    compute: (v) => {
      const m = v.mode === 'dp' ? moduleFromDP(num(v.size)) : num(v.size);
      const z = num(v.z), alpha = num(v.alpha);
      return { g: spur({ m, z, alpha }), p: blank(v.z2) ? null : pair({ m, z1: z, z2: num(v.z2), alpha }), m };
    },
    render: (r, v) => `${v.mode === 'dp' && !r.g.error ? `<p class="calc-note">Module = 25.4 ÷ ${v.size} = ${t(r.m, 5)} mm.</p>` : ''}${renderGear(r.g)}${r.p ? (r.p.error ? `<p class="calc-error" role="alert">${r.p.error}</p>` : `<h3>Pair with ${v.z2} teeth</h3><table class="calc-table"><tbody><tr><th scope="row">Centre distance</th><td><strong>${t(r.p.centre)} mm</strong></td></tr><tr><th scope="row">Ratio z2 ÷ z1</th><td>${t(r.p.ratio, 5)}</td></tr><tr><th scope="row">Pitch diameter of the second gear</th><td>${t(r.p.b.d)} mm</td></tr><tr><th scope="row">Outside diameter of the second gear</th><td>${t(r.p.b.da)} mm</td></tr></tbody></table>`) : ''}`,
    rfq: (r, v) => (r.g.error ? null : { subject: 'RFQ — spur gear', lines: ['Part description:', `Spur gear: module ${t(r.m, 4)}, ${v.z} teeth, pressure angle ${v.alpha}°, pitch diameter ${t(r.g.d)} mm`, 'Material and heat treatment:', 'Quality class:', 'Quantity:'] }),
  });
});

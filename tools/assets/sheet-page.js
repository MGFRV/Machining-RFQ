import { mount, guard, num } from './calc-ui.js';
import { bend, kFromBA, kFromFlat, renderBend } from './sheet-metal.js';

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
const blank = (v) => String(v).trim() === '';

guard(() => {
  mount({
    ids: ['unit', 'T', 'R', 'angle', 'K', 'dims', 'a', 'b', 'kflat', 'kba'],
    compute: (v) => {
      const base = { T: num(v.T), R: num(v.R), angle: num(v.angle) };
      return {
        b: bend({ ...base, K: num(v.K), a: num(v.a), b: num(v.b), dims: v.dims }),
        kf: blank(v.kflat) ? null : kFromFlat({ ...base, a: num(v.a), b: num(v.b), flat: num(v.kflat) }),
        kb: blank(v.kba) ? null : kFromBA({ ...base, BA: num(v.kba) }),
      };
    },
    render: (r, v) => {
      const k = (x, what) => (x.error ? `<p class="calc-error" role="alert">${x.error}</p>` : `<p class="calc-note">K-factor from ${what}: <strong>${t(x.K, 4)}</strong>${x.warn ? ` (${x.warn})` : ''}. Enter it in the K-factor field to use it.</p>`);
      return `${renderBend(r.b, v.unit)}${r.kf ? k(r.kf, 'your test strip') : ''}${r.kb ? k(r.kb, 'the bend allowance') : ''}`;
    },
    rfq: (r, v) => (r.b.error ? null : { subject: 'RFQ — sheet metal part with bends', lines: ['Part description:', `Sheet ${v.T} ${v.unit}, inside bend radius ${v.R} ${v.unit}, bend angle ${v.angle}°`, 'Material:', 'Quantity:'] }),
  });
});

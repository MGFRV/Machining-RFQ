import { mount, guard, num } from './calc-ui.js';
import { drillPoint, countersink } from './drill-depth.js';

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
const blank = (v) => String(v).trim() === '';

guard(() => {
  mount({
    ids: ['D', 'point', 'depth', 'Dc', 'cangle'],
    compute: (v) => ({
      d: drillPoint({ D: num(v.D), point: num(v.point), depth: blank(v.depth) ? NaN : num(v.depth) }),
      c: blank(v.Dc) ? null : countersink({ D: num(v.D), Dc: num(v.Dc), angle: num(v.cangle) }),
    }),
    render: ({ d, c }) => `${d.error ? `<p class="calc-error" role="alert">${d.error}</p>` : `<table class="calc-table"><tbody>
<tr><th scope="row">Point length</th><td><strong>${t(d.pointLength)}</strong> (${t(d.ratio, 4)} × diameter)</td></tr>
${d.programmedDepth !== undefined ? `<tr><th scope="row">Programmed depth for the full diameter</th><td><strong>${t(d.programmedDepth)}</strong></td></tr><tr><th scope="row">Volume of the hole</th><td>${t(d.volume, 2)} (diameter unit³)</td></tr>` : ''}
</tbody></table>`}${c ? (c.error ? `<p class="calc-error" role="alert">${c.error}</p>` : `<p class="calc-note">Countersink or chamfer depth: <strong>${t(c.depth)}</strong></p>`) : ''}`,
    rfq: ({ d }, v) => (d.error ? null : { subject: 'RFQ — part with drilled holes', lines: ['Part description:', `Hole diameter ${v.D}, depth ${v.depth || '(see drawing)'}`, 'Material:', 'Quantity:'] }),
  });
});

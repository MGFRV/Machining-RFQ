import { mount, guard, num } from './calc-ui.js';
import { turnedRoughness, feedForRa } from './taper.js';

const t = (v, d = 3) => Number(v.toFixed(d)).toString();

guard(() => {
  mount({
    ids: ['feed', 'nose', 'target'],
    compute: (v) => ({
      r: turnedRoughness({ feed: num(v.feed), noseRadius: num(v.nose) }),
      f: String(v.target).trim() === '' ? null : feedForRa({ RaUm: num(v.target), noseRadius: num(v.nose) }),
    }),
    render: (r, v) => `${r.r.error ? `<p class="calc-error" role="alert">${r.r.error}</p>` : `${r.r.warn ? `<p class="calc-warn">${r.r.warn}</p>` : ''}<table class="calc-table"><tbody>
<tr><th scope="row">Theoretical Ra</th><td><strong>${t(r.r.RaUm)} µm</strong> (${t(r.r.RaUm / 0.0254, 1)} µin)</td></tr>
<tr><th scope="row">Theoretical Rz</th><td>${t(r.r.RzUm)} µm</td></tr>
</tbody></table>`}${r.f ? (r.f.error ? `<p class="calc-error" role="alert">${r.f.error}</p>` : `<p class="calc-note">To stay at Ra ${v.target} µm with a ${v.nose} mm nose radius, feed at most <strong>${t(r.f.feed, 4)} mm/rev</strong>.</p>`) : ''}`,
    rfq: (r, v) => (r.r.error ? null : { subject: 'RFQ — turned part with a surface finish requirement', lines: ['Part description:', `Surface finish target: Ra ${v.target || t(r.r.RaUm)} µm`, 'Material:', 'Quantity:'] }),
  });
});

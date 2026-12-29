import { mount, guard, num } from './calc-ui.js';
import { overWires, pitchFromM, ANGLES } from './thread-wire.js';
import { createThread } from './thread.js';

const t = (v, d = 4) => Number(v.toFixed(d)).toString();
const blank = (v) => String(v).trim() === '';

async function main() {
  const $ = (id) => document.getElementById(id);
  const data = await (await fetch('/tools/data/thread-metric.json')).json();
  const T = createThread(data);
  $('angle').innerHTML = Object.entries(ANGLES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('angle').value = '60';
  $('msize').innerHTML = T.sizes.map((s) => `<option value="${s.d}">M${s.d}</option>`).join('');
  $('msize').value = '10';
  const fillPitch = () => {
    const s = T.sizes.find((x) => String(x.d) === $('msize').value);
    const keep = $('mpitch').value;
    $('mpitch').innerHTML = T.pitches(s).map((P) => `<option value="${P}">${P}${P === s.coarse ? ' (coarse)' : ' (fine)'}</option>`).join('');
    $('mpitch').value = T.pitches(s).map(String).includes(keep) ? keep : String(s.coarse ?? T.pitches(s)[0]);
  };
  fillPitch();
  $('msize').addEventListener('change', fillPitch);

  mount({
    ids: ['angle', 'P', 'E', 'W', 'M', 'msize', 'mpitch', 'mext'],
    onUpdate: () => {},
    compute: (v) => {
      const angle = num(v.angle), P = num(v.P), W = blank(v.W) ? NaN : num(v.W);
      const m = blank(v.M) ? null : num(v.M);
      const gen = { fwd: overWires({ E: num(v.E), P, angle, W }), back: m === null ? null : pitchFromM({ M: m, P, angle, W }) };
      // ISO metric block: pitch diameter limits from the thread engine, M over the best wire at each limit
      const d = Number(v.msize), Pm = Number(v.mpitch);
      const l = T.limits(d, Pm, v.mext, 'H');
      let iso = { error: l.error };
      if (!l.error) {
        const e = l.external.pitch;
        iso = { d, P: Pm, cls: `6${v.mext}`, lo: e.min, hi: e.max, Mlo: overWires({ E: e.min, P: Pm }), Mhi: overWires({ E: e.max, P: Pm }) };
        if (m !== null && num(v.P) === Pm && angle === 60) iso.check = pitchFromM({ M: m, P: Pm, W: iso.Mlo.W });
      }
      return { gen, iso };
    },
    render: ({ gen, iso }, v) => {
      let h = '';
      if (gen.fwd.error) h += `<p class="calc-error" role="alert">${gen.fwd.error}</p>`;
      else h += `<table class="calc-table"><tbody><tr><th scope="row">Dimension over the wires M</th><td><strong>${t(gen.fwd.M)} mm</strong></td></tr><tr><th scope="row">Wire diameter used</th><td>${t(gen.fwd.W, 5)} mm${gen.fwd.best ? ' (best wire)' : ''}</td></tr></tbody></table>`;
      if (gen.back) h += gen.back.error ? `<p class="calc-error" role="alert">${gen.back.error}</p>` : `<p class="calc-note">Measured M ${v.M} mm with wires of ${t(gen.back.W, 5)} mm: pitch diameter <strong>${t(gen.back.E, 4)} mm</strong>.</p>`;
      h += '<h3>ISO metric thread: limits from the pitch diameter tolerance</h3>';
      if (iso.error) h += `<p class="calc-error" role="alert">${iso.error}</p>`;
      else {
        h += `<table class="calc-table"><tbody><tr><th scope="row">M${iso.d}×${iso.P} ${iso.cls}, pitch diameter</th><td>${t(iso.lo, 3)} to ${t(iso.hi, 3)} mm</td></tr><tr><th scope="row">Best wire</th><td>${t(iso.Mlo.W, 5)} mm</td></tr><tr><th scope="row">Dimension over the wires M</th><td><strong>${t(iso.Mlo.M, 3)} to ${t(iso.Mhi.M, 3)} mm</strong></td></tr></tbody></table>`;
        if (iso.check && !iso.check.error) h += `<p class="${iso.check.E >= iso.lo - 1e-9 && iso.check.E <= iso.hi + 1e-9 ? 'calc-note' : 'calc-error'}" role="status"><strong>${iso.check.E >= iso.lo - 1e-9 && iso.check.E <= iso.hi + 1e-9 ? 'Pitch diameter within the limits' : 'Pitch diameter outside the limits'}</strong> (${t(iso.check.E, 4)} mm from the measured M, assuming the best wire).</p>`;
      }
      return h;
    },
    rfq: ({ gen }, v) => (gen.fwd.error ? null : { subject: 'RFQ — threaded part', lines: ['Part description:', `Thread pitch ${v.P}, pitch diameter ${v.E}`, 'Material:', 'Quantity:'] }),
  });
}
main().catch(() => { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not start. Reload the page.</p>'); });

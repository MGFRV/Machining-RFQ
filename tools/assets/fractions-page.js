import { mount, guard } from './calc-ui.js';
import { parseInput, renderConvert } from './fractions.js';

guard(() => {
  mount({
    ids: ['val', 'unit', 'den'],
    compute: (v) => { const p = parseInput(v.val, v.unit); return p.error ? p : { inch: p.inch, den: Number(v.den) }; },
    render: (r) => (r.error ? `<p class="calc-error" role="alert">${r.error}</p>` : renderConvert(r.inch, r.den)),
  });
});

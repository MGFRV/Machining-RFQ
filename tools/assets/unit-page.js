import { mount, guard, num } from './calc-ui.js';
import { CATEGORIES, convert, fmt, renderAll } from './units.js';

guard(() => {
  const form = document.getElementById('calc');
  const cat = form.dataset.cat;
  const c = CATEGORIES[cat];
  const opts = Object.entries(c.units).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('');
  const from = document.getElementById('from'), to = document.getElementById('to');
  const f0 = form.dataset.from, t0 = form.dataset.to;
  from.innerHTML = opts; to.innerHTML = opts; from.value = f0; to.value = t0;
  mount({
    ids: ['value', 'from', 'to'],
    compute: (v) => {
      const x = num(v.value);
      const r = convert(cat, v.from, v.to, x);
      return r.error ? r : { x, r, from: v.from, to: v.to };
    },
    render: (r) => {
      if (r.error) return `<p class="calc-error" role="alert">${r.error}</p>`;
      const sy = (k) => c.units[k][2];
      return `<p class="calc-fit"><strong>${fmt(r.x)} ${sy(r.from)} = ${fmt(r.r.value)} ${sy(r.to)}</strong></p><h3>The same value in every unit</h3>${renderAll(cat, r.from, r.x)}`;
    },
  });
});

import { convert } from './hardness.js';
import { renderHardness } from './hardness-render.js';
import { mount, guard, num } from './calc-ui.js';

guard(() => {
  mount({
    ids: ['scale', 'value'],
    compute: (v) => { const x = num(v.value); return { r: convert(v.scale, x), from: v.scale, x }; },
    render: (o) => renderHardness(o.r, o.from, o.x),
  });
});

import { createPipe } from './pipe.js';
import { renderPipe } from './pipe-render.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  fetch('/tools/data/pipe-b3610.json').then((r) => r.json()).then((data) => {
    const E = createPipe(data);
    const $ = (id) => document.getElementById(id);
    mount({
      ids: ['mode', 'val', 'sched', 'od', 'wall', 'unit', 'length', 'lunit', 'rho'],
      compute: (v) => E.analyze(v),
      render: (r) => renderPipe(r),
      onUpdate: (v) => {
        const custom = v.mode === 'custom';
        for (const id of ['val', 'sched']) { const w = $(`${id}-field`); if (w) w.hidden = custom; }
        for (const id of ['od', 'wall', 'unit']) { const w = $(`${id}-field`); if (w) w.hidden = !custom; }
      },
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The pipe table could not be loaded. The worked examples below are plain HTML.</p>');
  });
});

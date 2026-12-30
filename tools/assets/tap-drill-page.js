import { createInchThreads } from './inch-threads.js';
import { createInchLimits } from './inch-limits.js';
import { createDrills } from './drills.js';
import { renderTap } from './tap-drill.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  const get = (u) => fetch(u).then((r) => r.json());
  Promise.all([get('/tools/data/inch-threads.json'), get('/tools/data/inch-thread-limits.json'), get('/tools/data/drill-sizes.json')]).then(([threads, limits, drills]) => {
    const T = createInchThreads(threads), L = createInchLimits(limits), Dr = createDrills(drills);
    mount({
      ids: ['val'],
      compute: (v) => v,
      render: (v) => renderTap(T, L, Dr, v.val),
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The thread tables could not be loaded. The full tables below are plain HTML.</p>');
  });
});

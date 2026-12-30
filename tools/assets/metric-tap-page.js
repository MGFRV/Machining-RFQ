import { createThread } from './thread.js';
import { createDrills } from './drills.js';
import { renderMetricTap } from './metric-tap-render.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  const get = (u) => fetch(u).then((r) => r.json());
  Promise.all([get('/tools/data/thread-metric.json'), get('/tools/data/drill-sizes.json')]).then(([threads, drills]) => {
    const T = createThread(threads), Dr = createDrills(drills);
    mount({
      ids: ['val', 'cls'],
      compute: (v) => v,
      render: (v) => renderMetricTap(T, Dr, v.val, v.cls),
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The thread data could not be loaded. The full table below is plain HTML.</p>');
  });
});

import { createThread } from './thread.js';
import { createInchThreads } from './inch-threads.js';
import { createInchLimits } from './inch-limits.js';
import { createDrills } from './drills.js';
import { createEngagement } from './engagement.js';
import { renderEngagement } from './engagement-render.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  const get = (u) => fetch(u).then((r) => r.json());
  Promise.all([get('/tools/data/thread-metric.json'), get('/tools/data/inch-threads.json'), get('/tools/data/inch-thread-limits.json'), get('/tools/data/drill-sizes.json')]).then(([tm, ti, li, dr]) => {
    const E = createEngagement({ TM: createThread(tm), TI: createInchThreads(ti), LI: createInchLimits(li), Dr: createDrills(dr) });
    mount({
      ids: ['val', 'drill', 'target', 'basis', 'cls'],
      compute: (v) => E.analyze(v.val, v.drill, v.target === '' ? 75 : Number(String(v.target).replace(',', '.')), v.basis, v.cls || ''),
      render: (r) => renderEngagement(r),
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The thread data could not be loaded. The tables below are plain HTML.</p>');
  });
});

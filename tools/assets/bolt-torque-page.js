import { createThread } from './thread.js';
import { createInchThreads } from './inch-threads.js';
import { createTorque } from './bolt-torque.js';
import { renderTorque } from './bolt-torque-render.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  const get = (u) => fetch(u).then((r) => r.json());
  Promise.all([get('/tools/data/thread-metric.json'), get('/tools/data/inch-threads.json')]).then(([tm, ti]) => {
    const E = createTorque({ TM: createThread(tm), TI: createInchThreads(ti) });
    const fr = document.getElementById('friction-fields');
    mount({
      ids: ['val', 'strength', 'pct', 'force', 'torque', 'mode', 'K', 'muth', 'mub', 'db'],
      compute: (v) => E.analyze(v),
      render: (r) => renderTorque(r),
      onUpdate: (v) => { if (fr) fr.hidden = v.mode !== 'friction'; const k = document.getElementById('K-field'); if (k) k.hidden = v.mode === 'friction'; },
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The thread data could not be loaded. The worked examples below are plain HTML.</p>');
  });
});

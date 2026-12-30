import { createThread } from './thread.js';
import { createInchThreads } from './inch-threads.js';
import { createBoltClass } from './bolt-class.js';
import { renderBoltClass } from './bolt-class-render.js';
import { mount, guard } from './calc-ui.js';
guard(() => {
  const get = (u) => fetch(u).then((r) => r.json());
  Promise.all([get('/tools/data/thread-metric.json'), get('/tools/data/inch-threads.json'), get('/tools/data/iso898-1-classes.json')]).then(([tm, ti, data]) => {
    const E = createBoltClass({ TM: createThread(tm), TI: createInchThreads(ti), data });
    mount({ ids: ['val', 'cls'], compute: (v) => E.analyze(v), render: (r) => renderBoltClass(r) });
  }).catch(() => { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The data could not be loaded; the tables below are plain HTML.</p>'); });
});

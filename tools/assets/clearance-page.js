import { createClearance, renderClearance } from './clearance.js';
import { createIso286 } from './iso286.js';
import { mount, guard } from './calc-ui.js';
guard(() => {
  Promise.all([fetch('/tools/data/iso273-clearance-holes.json').then((r) => r.json()), fetch('/tools/data/iso286.json').then((r) => r.json())]).then(([d, i]) => {
    const C = createClearance(d, createIso286(i));
    mount({ ids: ['val'], compute: (v) => C.find(v.val), render: renderClearance });
  }).catch(() => { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The table could not be loaded; the chart below is plain HTML.</p>'); });
});

import { createCounterbore, renderCounterbore } from './counterbore.js';
import { mount, guard } from './calc-ui.js';
guard(() => {
  Promise.all([fetch('/tools/data/iso4762-shcs.json').then((r) => r.json()), fetch('/tools/data/iso273-clearance-holes.json').then((r) => r.json())]).then(([s, h]) => {
    const C = createCounterbore(s, h);
    mount({ ids: ['val', 'room', 'below', 'series', 'plate'], compute: (v) => C.find(v.val, { room: v.room, below: v.below, series: v.series, plate: v.plate }), render: renderCounterbore });
  }).catch(() => { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The table could not be loaded; the chart below is plain HTML.</p>'); });
});

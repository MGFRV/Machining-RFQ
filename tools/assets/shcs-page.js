import { createFamily } from './fasteners.js';
import { renderLookup } from './fasteners-render.js';
import { mount, guard } from './calc-ui.js';
guard(() => {
  fetch('/tools/data/iso4762-shcs.json').then((r) => r.json()).then((d) => {
    const F = createFamily(d, 'shcs');
    mount({ ids: ['val'], compute: (v) => F.find(v.val), render: (r) => renderLookup(r, 'Socket head cap screw ISO 4762') });
  }).catch(() => { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The table could not be loaded; the chart below is plain HTML.</p>'); });
});

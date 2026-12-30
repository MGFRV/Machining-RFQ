import { createFamily } from './fasteners.js';
import { renderLookup } from './fasteners-render.js';
import { mount, guard } from './calc-ui.js';
guard(() => {
  fetch('/tools/data/iso7089-washers.json').then((r) => r.json()).then((d) => {
    const F = createFamily(d, 'washer');
    mount({ ids: ['val'], compute: (v) => F.find(v.val), render: (r) => renderLookup(r, 'Plain washer ISO 7089') });
  }).catch(() => { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The table could not be loaded; the chart below is plain HTML.</p>'); });
});

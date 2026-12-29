import { createDrills, renderDrills } from './drills.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  fetch('/tools/data/drill-sizes.json').then((r) => r.json()).then((data) => {
    const D = createDrills(data);
    mount({
      ids: ['val', 'unit'],
      compute: (v) => v,
      render: (v) => renderDrills(D, v.val, v.unit),
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The drill table could not be loaded. The full tables below are plain HTML.</p>');
  });
});

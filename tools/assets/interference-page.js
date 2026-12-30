import { createInterference } from './interference.js';
import { renderInterference } from './interference-render.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  fetch('/tools/data/iso286.json').then((r) => r.json()).then((data) => {
    const E = createInterference(data);
    mount({
      ids: ['d', 'hole', 'shaft', 'Do', 'di', 'L', 'mu', 'Eh', 'nuh', 'Es', 'nus', 'Syh', 'Sys', 'flat', 'alpha', 'clearance'],
      compute: (v) => E.analyze(v),
      render: (r) => renderInterference(r),
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The ISO 286 data could not be loaded. The worked examples below are plain HTML.</p>');
  });
});

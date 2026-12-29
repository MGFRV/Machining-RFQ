import { createInchThreads, renderInch } from './inch-threads.js';
import { mount, guard } from './calc-ui.js';

guard(() => {
  fetch('/tools/data/inch-threads.json').then((r) => r.json()).then((data) => {
    const T = createInchThreads(data);
    mount({
      ids: ['val'],
      compute: (v) => v,
      render: (v) => renderInch(T, v.val),
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The thread table could not be loaded. The full tables below are plain HTML.</p>');
  });
});

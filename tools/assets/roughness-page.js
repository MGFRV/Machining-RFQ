import { analyze } from './roughness.js';
import { renderRoughness } from './roughness-render.js';
import { mount, guard } from './calc-ui.js';
guard(() => {
  mount({ ids: ['data', 'dx', 'n', 'mean', 'cut', 'unit'], compute: (v) => analyze(v), render: (r, v) => renderRoughness(r, v.unit === undefined ? '\u00b5m' : v.unit) });
});

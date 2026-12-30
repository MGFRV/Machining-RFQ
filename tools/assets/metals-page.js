import { createMetals, newer } from './metals.js';
import { renderMetal, renderOverview } from './metals-render.js';
import { mount, guard } from './calc-ui.js';

const LIVE = 'https://pm-metals.pmrfq.workers.dev/api/metals';
const SNAPSHOT = '/tools/data/metals-monthly.json';

async function getJson(url, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(String(r.status)); return await r.json(); } finally { clearTimeout(t); }
}

guard(() => {
  // The page already shows the snapshot built into it. Ask the live data (kept fresh by the pm-metals Worker) and use it if it is newer.
  Promise.all([getJson(SNAPSHOT, 8000).catch(() => null), getJson(LIVE, 6000).catch(() => null)]).then(([snap, live]) => {
    const data = newer(snap, live);
    if (!data || !data.series) throw new Error('no data');
    const E = createMetals(data);
    const ov = document.getElementById('metals-overview');
    if (ov) ov.innerHTML = renderOverview(E.overview());
    const $ = (id) => document.getElementById(id);
    mount({
      ids: ['metal', 'unit', 'years'],
      compute: (v) => E.analyze(v),
      render: (r) => renderMetal(r),
      onUpdate: (v) => { const w = $('unit-field'); if (w) w.hidden = (E.series(v.metal) || {}).kind === 'index'; },
    });
  }).catch(() => {
    const r = document.getElementById('result');
    if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The latest data could not be loaded. The values shown are from the last build of the page.</p>');
  });
});

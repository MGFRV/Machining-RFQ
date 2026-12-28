import { createIso286 } from './iso286.js';
import { renderItTable } from './iso286-ui.js';

const $ = (id) => document.getElementById(id);

async function main() {
  const iso = createIso286(await (await fetch('/tools/data/iso286.json')).json());
  const dEl = $('d');
  const gEl = $('grade');
  const params = new URLSearchParams(location.search);
  if (params.has('d')) dEl.value = params.get('d');
  if (params.has('grade')) gEl.value = params.get('grade');
  function update() {
    const raw = dEl.value.trim().replace(',', '.');
    if (!/^\d*\.?\d+$/.test(raw)) {
      $('result').innerHTML = '<p class="calc-error" role="alert">Enter the nominal size as a number in millimetres, for example 25 or 12.5.</p>';
      return;
    }
    const g = gEl.value.trim().replace(/^IT/i, '');
    $('result').innerHTML = renderItTable(Number(raw), iso.it, g || undefined);
    const q = new URLSearchParams({ d: dEl.value.trim() });
    if (g) q.set('grade', g);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }
  for (const el of [dEl, gEl]) el.addEventListener('input', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('copy-link').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
}
main().catch(() => { $('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not load its data. Reload the page.</p>'); });

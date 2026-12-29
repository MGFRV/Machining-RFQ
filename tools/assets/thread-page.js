import { createThread } from './thread.js';
import { renderThread } from './thread-render.js';
import { rfqHref, num } from './calc-ui.js';

const $ = (id) => document.getElementById(id);

async function main() {
  const data = await (await fetch('/tools/data/thread-metric.json')).json();
  const T = createThread(data);
  const sizeEl = $('size'), pitchEl = $('pitch'), extEl = $('ext'), intEl = $('int'), lenEl = $('length');
  sizeEl.innerHTML = T.sizes.map((s) => `<option value="${s.d}">M${s.d}${s.choice === 2 ? ' (2nd choice)' : ''}</option>`).join('');
  $('ext-list').innerHTML = T.listedClasses('external').map((c) => `<option value="${c}">`).join('');
  $('int-list').innerHTML = T.listedClasses('internal').map((c) => `<option value="${c}">`).join('');
  const p = new URLSearchParams(location.search);
  sizeEl.value = '10'; // the default of the static page (M10x1.5); a link can override it
  if (p.has('d') && T.sizes.some((s) => String(s.d) === p.get('d'))) sizeEl.value = p.get('d');
  function fillPitch(keep) {
    const s = T.sizes.find((x) => String(x.d) === sizeEl.value);
    pitchEl.innerHTML = T.pitches(s).map((P) => `<option value="${P}">${P}${P === s.coarse ? ' (coarse)' : ' (fine)'}</option>`).join('');
    pitchEl.value = String(T.pitches(s)[0]);
    if (keep && T.pitches(s).map(String).includes(keep)) pitchEl.value = keep;
  }
  fillPitch(p.has('p') ? p.get('p') : '1.5');
  // the old links use ext=g|h and int=H|G (grade 6); any class of the standard is accepted
  extEl.value = p.get('ext') ? (['g', 'h'].includes(p.get('ext')) ? `6${p.get('ext')}` : p.get('ext')) : '6g';
  intEl.value = p.get('int') ? (['H', 'G'].includes(p.get('int')) ? `6${p.get('int')}` : p.get('int')) : '6H';
  if (p.has('l')) lenEl.value = p.get('l');

  function update() {
    const d = Number(sizeEl.value), P = Number(pitchEl.value), ext = extEl.value.trim(), int = intEl.value.trim();
    const len = String(lenEl.value).trim() === '' ? NaN : num(lenEl.value);
    $('result').innerHTML = renderThread(T, { d, P, ext, int, length: len });
    const q = new URLSearchParams({ d: String(d), p: String(P), ext, int });
    if (Number.isFinite(len)) q.set('l', String(len));
    history.replaceState(null, '', `${location.pathname}?${q}`);
    $('rfq-link').href = rfqHref(`RFQ — M${d}×${P} threaded part`, ['Part description:', `Thread: M${d}×${P} - ${ext} (external) / ${int} (internal)`, 'Material:', 'Quantity:']);
  }
  sizeEl.addEventListener('input', () => { fillPitch(); update(); });
  for (const el of [pitchEl, extEl, intEl, lenEl]) el.addEventListener('input', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('copy-link').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
}
main().catch(() => { $('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not load its data. Reload the page.</p>'); });

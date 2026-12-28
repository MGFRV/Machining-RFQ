import { createIso286 } from './iso286.js';
import { renderFit, renderSingle } from './iso286-ui.js';

const QUICK = ['H7/f6', 'H7/g6', 'H7/h6', 'H7/k6', 'H7/n6', 'H7/p6', 'H7/s6', 'H8/f7', 'H9/e8', 'H10/d9', 'H11/c11', 'G7/h6', 'F8/h7'];

const $ = (id) => document.getElementById(id);
const order = 'A B C CD D E EF F FG G H J JS K M N P R S T U V X Y Z ZA ZB ZC'.split(' ');

async function main() {
  const res = await fetch('/tools/data/iso286.json');
  const data = await res.json();
  const iso = createIso286(data);
  const dEl = $('d');
  const hEl = $('hole');
  const sEl = $('shaft');
  const out = $('result');

  const params = new URLSearchParams(location.search);
  if (params.has('d')) dEl.value = params.get('d');
  if (params.has('hole')) hEl.value = params.get('hole');
  if (params.has('shaft')) sEl.value = params.get('shaft');

  const parseSize = () => {
    const raw = dEl.value.trim().replace(',', '.');
    if (!/^\d*\.?\d+$/.test(raw)) return NaN;
    return Number(raw);
  };

  function classList(d, hole) {
    return Object.keys(data.avail)
      .filter((c) => (hole ? c[0] === c[0].toUpperCase() : c[0] === c[0].toLowerCase()) && iso.isTabulated(c, d))
      .sort((a, b) => {
        const la = order.indexOf(a.replace(/\d+$/, '').toUpperCase());
        const lb = order.indexOf(b.replace(/\d+$/, '').toUpperCase());
        return la - lb || Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, ''));
      });
  }

  function refreshLists(d) {
    if (!(d > 0 && d <= iso.MAX_SIZE)) return;
    $('hole-list').innerHTML = classList(d, true).map((c) => `<option value="${c}">`).join('');
    $('shaft-list').innerHTML = classList(d, false).map((c) => `<option value="${c}">`).join('');
  }

  function update() {
    const d = parseSize();
    const h = hEl.value.trim();
    const s = sEl.value.trim();
    if (Number.isNaN(d)) {
      out.innerHTML = '<p class="calc-error" role="alert">Enter the nominal size as a number in millimetres, for example 25 or 12.5.</p>';
      return;
    }
    refreshLists(d);
    if (!h && !s) out.innerHTML = '<p class="calc-error" role="alert">Enter a hole class, a shaft class, or both.</p>';
    else if (h && s) out.innerHTML = renderFit(iso.fit(d, h, s), iso.sizeLimits);
    else out.innerHTML = renderSingle(iso.limits(d, h || s), iso.sizeLimits, d);
    const q = new URLSearchParams();
    q.set('d', dEl.value.trim());
    if (h) q.set('hole', h);
    if (s) q.set('shaft', s);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }

  const quick = document.querySelector('.calc-quick');
  quick.innerHTML = QUICK.map((f) => `<button type="button" data-fit="${f}">${f}</button>`).join('');
  quick.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-fit]');
    if (!b) return;
    const [h, s] = b.dataset.fit.split('/');
    hEl.value = h;
    sEl.value = s;
    update();
  });

  for (const el of [dEl, hEl, sEl]) el.addEventListener('input', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('print').addEventListener('click', () => window.print());
  $('copy-link').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(location.href);
      e.target.textContent = 'Link copied';
    } catch {
      e.target.textContent = 'Copy the address from the browser bar';
    }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
}

main().catch(() => {
  $('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not load its data. Reload the page.</p>');
});

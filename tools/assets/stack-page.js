import { guard, num, rfqHref } from './calc-ui.js';
import { stackUp, renderStack, rowHtml, EXAMPLE } from './stack-up.js';

guard(() => {
  const $ = (id) => document.getElementById(id);
  const body = $('rows');
  const unitEl = $('unit');

  const p = new URLSearchParams(location.search);
  if (p.get('unit') === 'in') unitEl.value = 'in';
  if (p.has('d')) {
    const rows = p.get('d').split(';').map((s) => s.split('|')).filter((a) => a.length === 5).map(([name, nominal, plus, minus, dir]) => ({ name, nominal, plus, minus, dir: Number(dir) === -1 ? -1 : 1 }));
    if (rows.length) body.innerHTML = rows.map(rowHtml).join('');
  }

  function read() {
    return [...body.querySelectorAll('.su-row')].map((tr) => ({
      name: tr.querySelector('.su-name').value.trim(), dir: Number(tr.querySelector('.su-dir').value),
      nominal: num(tr.querySelector('.su-nom').value), plus: num(tr.querySelector('.su-plus').value || '0'), minus: num(tr.querySelector('.su-minus').value || '0'),
      raw: [tr.querySelector('.su-name').value.trim().replace(/[|;]/g, ' '), tr.querySelector('.su-nom').value.trim(), tr.querySelector('.su-plus').value.trim(), tr.querySelector('.su-minus').value.trim(), tr.querySelector('.su-dir').value].join('|'),
    }));
  }
  function update() {
    const dims = read();
    const r = stackUp(dims);
    $('result').innerHTML = renderStack(r, unitEl.value);
    const q = new URLSearchParams({ unit: unitEl.value, d: dims.map((x) => x.raw).join(';') });
    history.replaceState(null, '', `${location.pathname}?${q}`);
    const link = $('rfq-link');
    if (r.error) { link.hidden = true; return; }
    link.href = rfqHref('RFQ — assembly with a tolerance stack', ['Part description:', `Gap: ${r.worst.min.toFixed(4)} to ${r.worst.max.toFixed(4)} ${unitEl.value} (worst case of ${dims.length} dimensions)`, 'Material:', 'Quantity:']);
    link.hidden = false;
  }
  body.addEventListener('input', update);
  body.addEventListener('change', update);
  body.addEventListener('click', (e) => {
    const del = e.target.closest('.su-del');
    if (!del) return;
    if (body.querySelectorAll('.su-row').length > 2) { del.closest('tr').remove(); update(); }
  });
  $('add-row').addEventListener('click', () => { if (body.querySelectorAll('.su-row').length < 30) { body.insertAdjacentHTML('beforeend', rowHtml({ dir: -1 })); update(); } });
  $('reset').addEventListener('click', () => { body.innerHTML = EXAMPLE.map(rowHtml).join(''); update(); });
  unitEl.addEventListener('change', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('copy-link').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
});

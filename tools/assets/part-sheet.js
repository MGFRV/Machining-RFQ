/* The part sheet (/part/): shows what the calculators saved, lets the visitor name the part and set material and quantity, and sends it on. */
import { partNow, partPatch, partClear, onPart } from './part-browser.js';
import { FIELDS, isEmpty, summaryLines, materialName, rfqUrl, steps } from './part-store.js';
import { MATERIALS } from './stock.js';

const $ = (id) => document.getElementById(id);
const g = (v, d = 4) => String(Number(Number(v).toPrecision(d)));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) e.append(k); return e; };
const SOURCE = {
  material: ['/tools/stock-weight-calculator/', 'stock weight'], density: ['/tools/stock-weight-calculator/', 'stock weight'], blankVolume: ['/tools/stock-weight-calculator/', 'stock weight'], blankMass: ['/tools/stock-weight-calculator/', 'stock weight'],
  partVolume: ['/tools/stl-volume-calculator/', 'STL / STEP volume'], size: ['/tools/stl-volume-calculator/', 'STL / STEP volume'], pricePerKg: ['/tools/machining-cost-estimator/', 'cost estimator'], rate: ['/tools/machining-cost-estimator/', 'cost estimator'],
};

function fmtValue(k, d) {
  if (k === 'material') return `${materialName(d.material)}${d.density ? ` (${d.density} g/cm³)` : ''}`;
  if (k === 'size') return `${d.size.join(' × ')} mm`;
  const v = d[k], u = FIELDS[k].unit;
  return `${typeof v === 'number' ? g(v) : v}${u ? ' ' + u : ''}`;
}

function render() {
  const p = partNow(), d = p.data, empty = isEmpty(p);
  $('empty').hidden = !empty; $('sheet').hidden = empty; $('actions').hidden = empty;
  if (!empty) {
    if (document.activeElement !== $('p-name')) $('p-name').value = d.name || '';
    if (document.activeElement !== $('p-qty')) $('p-qty').value = d.qty ? String(d.qty) : '';
    if (document.activeElement !== $('p-material')) $('p-material').value = d.material || '';
    const rows = $('facts').tBodies[0]; rows.textContent = '';
    for (const k of ['material', 'blankNote', 'blankVolume', 'blankMass', 'partVolume', 'size', 'pricePerKg', 'rate']) {
      if (d[k] === undefined) continue;
      const src = SOURCE[k];
      rows.append(el('tr', {}, el('th', { scope: 'row', textContent: FIELDS[k].label }), el('td', { textContent: k === 'blankNote' ? d[k] : fmtValue(k, d) }), el('td', {}, src ? el('a', { href: src[0], textContent: 'change in ' + src[1] }) : '')));
    }
    const res = $('results').tBodies[0]; res.textContent = '';
    const list = Object.entries(p.results);
    $('results-card').hidden = !list.length;
    for (const [slug, r] of list) res.append(el('tr', {}, el('th', { scope: 'row', textContent: r.title }), el('td', { textContent: r.summary }), el('td', {}, el('a', { href: `/tools/${slug}/`, textContent: 'open' }))));
    $('rfq').href = rfqUrl(p);
  }
  const route = $('route'); route.textContent = '';
  for (const s of steps(p)) route.append(el('li', { className: s.done ? 'done' : '' }, el('div', {}, el('a', { href: s.href, textContent: s.title + (s.optional ? ' (optional)' : '') }), el('small', { textContent: s.why }))));
}

$('p-material').append(el('option', { value: '', textContent: 'Not chosen' }), ...MATERIALS.map((m) => el('option', { value: m.id, textContent: m.name })));
$('p-name').addEventListener('input', (e) => partPatch({ data: { name: e.target.value } }));
$('p-qty').addEventListener('input', (e) => { const n = Number(e.target.value.replace(',', '.')); partPatch({ data: { qty: Number.isFinite(n) && n >= 1 ? n : null } }); });
$('p-material').addEventListener('change', (e) => { const m = MATERIALS.find((x) => x.id === e.target.value); partPatch({ data: { material: m ? m.id : null, density: m ? m.density : null } }); });
$('copy').addEventListener('click', async (e) => {
  const t = summaryLines(partNow()).join('\n');
  try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Select and copy from the request form'; }
  setTimeout(() => { e.target.textContent = 'Copy as text'; }, 2200);
});
$('print').addEventListener('click', () => window.print());
$('clear').addEventListener('click', () => { if (confirm('Remove the saved part from this browser?')) partClear(); });
onPart(render);
render();

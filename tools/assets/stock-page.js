import { MATERIALS, SHAPES, stockWeight, renderStock, fmtWeight, LB_PER_KG } from './stock.js';

const $ = (id) => document.getElementById(id);
const num = (v) => {
  const s = String(v).trim().replace(',', '.');
  return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};

function main() {
  const shapeEl = $('shape'), matEl = $('material'), unitEl = $('unit');
  const d1 = $('dim1'), d2 = $('dim2'), len = $('length'), qty = $('qty'), price = $('price');
  shapeEl.innerHTML = Object.entries(SHAPES).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
  matEl.innerHTML = MATERIALS.map((m) => `<option value="${m.id}">${m.name}</option>`).join('');

  const p = new URLSearchParams(location.search);
  if (SHAPES[p.get('shape')]) shapeEl.value = p.get('shape');
  if (MATERIALS.some((m) => m.id === p.get('material'))) matEl.value = p.get('material');
  if (p.get('unit') === 'in') unitEl.value = 'in';
  for (const [el, key] of [[d1, 'a'], [d2, 'b'], [len, 'l'], [qty, 'q'], [price, 'p']]) if (p.has(key)) el.value = p.get(key);

  const u0 = () => unitEl.value;
  function layout() {
    const dims = SHAPES[shapeEl.value].dims;
    $('dim1-label').textContent = `${dims[0]}, ${unitEl.value}`;
    $('dim2-field').hidden = dims.length < 2;
    if (dims[1]) $('dim2-label').textContent = `${dims[1]}, ${unitEl.value}`;
    $('len-label').textContent = `Length, ${unitEl.value}`;
    $('price-label').textContent = `Material price per ${unitEl.value === 'in' ? 'lb' : 'kg'} (optional)`;
  }

  function update() {
    layout();
    const shape = shapeEl.value;
    const nd = SHAPES[shape].dims.length;
    const dims = [num(d1.value), num(d2.value)].slice(0, nd);
    const mat = MATERIALS.find((m) => m.id === matEl.value);
    const r = stockWeight({ shape, dims, length: num(len.value), unit: unitEl.value, density: mat.density, qty: num(qty.value), price: num(price.value) });
    $('result').innerHTML = renderStock(r, unitEl.value) + (r.error ? '' : `<p class="calc-note">Density used: ${mat.density} g/cm³ (typical value, ±1–2 % by alloy).</p>`);
    const q = new URLSearchParams({ shape, material: mat.id, unit: unitEl.value, a: d1.value.trim(), l: len.value.trim() });
    if (nd > 1) q.set('b', d2.value.trim());
    if (qty.value.trim()) q.set('q', qty.value.trim());
    if (price.value.trim()) q.set('p', price.value.trim());
    history.replaceState(null, '', `${location.pathname}?${q}`);

    const rfq = $('rfq-link'), cost = $('cost-link');
    if (r.error) { rfq.hidden = true; if (cost) cost.hidden = true; return; }
    if (cost) {
      // hand the blank over to the cost estimator; the finished part volume is left empty on purpose (STL tool or CAD gives it)
      const pricePerKg = num(price.value) > 0 ? (u0() === 'in' ? num(price.value) * LB_PER_KG : num(price.value)) : NaN;
      const cq = new URLSearchParams({ blank: r.volumeCm3.toFixed(3), part: '', density: String(mat.density), qty: String(r.qty) });
      if (Number.isFinite(pricePerKg)) cq.set('price', String(Number(pricePerKg.toFixed(4))));
      cost.href = `/tools/machining-cost-estimator/?${cq}`;
      cost.hidden = false;
    }
    const u = unitEl.value;
    const dimText = SHAPES[shape].dims.map((n, i) => `${n} ${dims[i]} ${u}`).join(', ');
    const body = [
      'Part description:', `Material: ${mat.name}`, `Stock: ${SHAPES[shape].name}, ${dimText}, length ${num(len.value)} ${u}`,
      `Quantity: ${r.qty}`, `Estimated stock weight per piece: ${fmtWeight(r.kg)} kg / ${fmtWeight(r.lb)} lb (precisionmachining.co stock weight calculator)`,
      'Process (milling / turning / other):', 'Lead time:', 'Tolerance requirements:', 'Notes:', '', '(Please attach the drawing: PDF, STEP or DXF.)',
    ].join('\r\n');
    rfq.href = `mailto:rfq@precisionmachining.co?subject=${encodeURIComponent('RFQ — ' + SHAPES[shape].name + ' ' + mat.name)}&body=${encodeURIComponent(body)}`;
    rfq.hidden = false;
  }

  for (const el of [shapeEl, matEl, unitEl, d1, d2, len, qty, price]) el.addEventListener('input', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('copy-link').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
}
try { main(); } catch { document.getElementById('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not start. Reload the page.</p>'); }

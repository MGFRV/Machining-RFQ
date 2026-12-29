import * as g from './general-tol.js';

const $ = (id) => document.getElementById(id);
const num = (v) => { const s = String(v).trim().replace(',', '.'); return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN; };

function row(label, r, fmt) {
  if (r.error) return `<tr><th scope="row">${label}</th><td class="calc-note">${r.error}</td></tr>`;
  return `<tr><th scope="row">${label}</th><td><strong>${fmt(r)}</strong> <span class="calc-note">(${g.fmtRange(r.range)} mm)</span></td></tr>`;
}

function update() {
  const c1 = $('cls1').value, c2 = $('cls2').value;
  const size = num($('size').value), side = num($('side').value), len = num($('len').value);
  let html = '<div class="tbl-wrap"><table class="calc-table"><tbody>';
  html += row('Linear dimension', g.linear(c1, size), (r) => `±${r.tol} mm`);
  html += row('Broken edge (radius or chamfer height)', g.edge(c1, size), (r) => `±${r.tol} mm`);
  html += row('Angle, shorter side ' + (Number.isFinite(side) ? side + ' mm' : ''), g.angle(c1, side), (r) => `±${g.fmtAngle(r)}`);
  html += row('Straightness / flatness', g.straightnessFlatness(c2, len), (r) => `${r.tol} mm`);
  html += row('Perpendicularity', g.perpendicularity(c2, len), (r) => `${r.tol} mm`);
  html += row('Symmetry', g.symmetry(c2, len), (r) => `${r.tol} mm`);
  html += `<tr><th scope="row">Circular run-out</th><td><strong>${g.runout(c2).tol} mm</strong></td></tr>`;
  html += '</tbody></table></div>';
  html += `<p class="calc-note">Drawing note: <code>ISO 2768-${c1}${c2}</code> (linear and angular class ${c1}, form and position class ${c2}).</p>`;
  $('result').innerHTML = html;
  const q = new URLSearchParams({ c1, c2, size: $('size').value.trim(), side: $('side').value.trim(), len: $('len').value.trim() });
  history.replaceState(null, '', `${location.pathname}?${q}`);
}

function main() {
  const p = new URLSearchParams(location.search);
  if (g.LINEAR[p.get('c1')]) $('cls1').value = p.get('c1');
  if (g.RUNOUT[p.get('c2')]) $('cls2').value = p.get('c2');
  for (const [id, k] of [['size', 'size'], ['side', 'side'], ['len', 'len']]) if (p.has(k)) $(id).value = p.get(k);
  for (const id of ['cls1', 'cls2', 'size', 'side', 'len']) $(id).addEventListener('input', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('copy-link').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
}
try { main(); } catch { $('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not start. Reload the page.</p>'); }

import { mount, guard, num } from './calc-ui.js';
import { boltCircle, gcode, toCSV, renderBolt } from './bolt-circle.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

guard(() => {
  const $ = (id) => document.getElementById(id);
  let last = null;
  const calc = (v) => {
    const r = boltCircle({ holes: num(v.holes), pcd: num(v.pcd), startAngle: v.start.trim() === '' ? 0 : num(v.start), cx: v.cx.trim() === '' ? 0 : num(v.cx), cy: v.cy.trim() === '' ? 0 : num(v.cy), clockwise: v.dir === 'cw', decimals: v.unit === 'in' ? 5 : 4 });
    r.opts = { unit: v.unit, depth: num(v.depth) || 10, retract: num(v.retract) || 2, feed: num(v.feed) || 100, cycle: v.cycle, peck: num(v.peck) || undefined };
    return r;
  };
  mount({
    ids: ['holes', 'pcd', 'start', 'cx', 'cy', 'dir', 'unit', 'depth', 'retract', 'feed', 'cycle', 'peck'],
    onUpdate: (v) => { $('peck-field').hidden = v.cycle !== 'G83'; },
    compute: calc,
    render: (r, v) => {
      last = r;
      if (r.error) return renderBolt(r);
      const code = gcode(r, r.opts);
      return `${renderBolt(r, v.unit)}<h3>G-code (drilling cycle)</h3><pre class="code" id="gcode">${esc(code)}</pre><div class="calc-actions"><button type="button" data-copy="gcode">Copy G-code</button><button type="button" data-copy="csv">Copy coordinates (CSV)</button></div><p class="calc-note">Generic absolute-mode program. Controllers differ: add your tool call, work offset and spindle start, and prove it out in the simulator before cutting.</p>`;
    },
    rfq: (r, v) => ({ subject: `RFQ — ${r.holes} holes on a Ø${r.pcd} ${v.unit} bolt circle`, lines: ['Part description:', `Bolt circle: ${r.holes} holes on Ø${r.pcd} ${v.unit}, first hole at ${num(v.start) || 0}°`, 'Hole size and depth:', 'Material:', 'Quantity:'] }),
  });
  $('result').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-copy]');
    if (!b || !last || last.error) return;
    const text = b.dataset.copy === 'csv' ? toCSV(last) : $('gcode').textContent;
    const old = b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Select the text and copy it'; }
    setTimeout(() => { b.textContent = old; }, 2000);
  });
});

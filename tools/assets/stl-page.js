import { parseSTL, measureMesh, checkClosed, weightOf, renderStl, TO_MM, fmtNum } from './stl.js';
import { readStep, loadOcct } from './step.js';
import { rfqHref } from './calc-ui.js';
import { partNow, partPatch } from './part-browser.js';
import { MATERIALS } from './stock.js';

const MATS = MATERIALS.map((m) => [m.id, m.name, m.density]);

const $ = (id) => document.getElementById(id);
let mesh = null; // {tris, name, format}
let last = null;

function show() {
  const res = $('result');
  if (!mesh) return;
  const [id, name, density] = MATS.find((m) => m[0] === $('material').value) || MATS[0];
  const isStep = mesh.format === 'STEP';
  const scale = isStep ? 1 : (TO_MM[$('unit').value] || 1); // a STEP file states its units; the reader returns millimetres
  const m = measureMesh(mesh.tris, scale);
  m.closed = mesh.closed;
  last = { m, name, density };
  res.innerHTML = `<p class="calc-note">File: ${mesh.name.replace(/[<>&"]/g, '')} (${isStep ? `STEP, ${mesh.bodies} ${mesh.bodies === 1 ? 'body' : 'bodies'}, units read from the file` : `${mesh.format} STL, interpreted in ${$('unit').value}`}).</p>${renderStl(m, density, name)}`;
  const w = weightOf(m.volume, density);
  partPatch({ data: { material: id, density, partVolume: m.volume / 1000, size: m.size }, result: { slug: 'stl-volume-calculator', title: 'Model', summary: `${fmtNum(m.volume / 1000, 4)} cm³, ${m.size.map((v) => fmtNum(v, 1)).join(' × ')} mm, ${name}: ${fmtNum(w.kg, 4)} kg` } });
  const rfq = $('rfq-link'), cost = $('cost-link');
  rfq.href = rfqHref(`RFQ — ${name} part`, ['Part description:', `Material: ${name}`, `Volume ${fmtNum(m.volume / 1000, 3)} cm³, weight ${fmtNum(w.kg, 4)} kg, bounding box ${m.size.map((v) => fmtNum(v, 1)).join(' × ')} mm (precisionmachining.co STL tool; the file itself was not uploaded)`, 'Quantity:']);
  rfq.hidden = false;
  cost.href = `/tools/machining-cost-estimator/?part=${encodeURIComponent((m.volume / 1000).toFixed(3))}&density=${density}`;
  cost.hidden = false;
}

const isStepName = (name) => /\.(stp|step)$/i.test(name);

async function load(file) {
  const res = $('result');
  if (!file) return;
  if (file.size > 400 * 1024 * 1024) { res.innerHTML = '<p class="calc-error" role="alert">The file is larger than 400 MB. Export a coarser mesh.</p>'; return; }
  const stepFile = isStepName(file.name);
  res.innerHTML = stepFile ? '<p class="calc-note">Loading the STEP reader (7.6 MB, only the first time) and reading the file in your browser…</p>' : '<p class="calc-note">Reading the file in your browser…</p>';
  $('unit-field') && ($('unit-field').hidden = stepFile);
  try {
    const buf = await file.arrayBuffer();
    if (stepFile) {
      const occt = await loadOcct();
      res.innerHTML = '<p class="calc-note">Building the solid and measuring it…</p>';
      await new Promise((r) => setTimeout(r, 30)); // let the message paint before the heavy work
      const { tris, bodies } = readStep(occt, new Uint8Array(buf));
      mesh = { tris, format: 'STEP', bodies, name: file.name, closed: checkClosed(tris) };
    } else {
      const { tris, format } = parseSTL(buf);
      mesh = { tris, format, name: file.name, closed: checkClosed(tris) };
    }
    show();
  } catch (e) {
    mesh = null;
    $('rfq-link').hidden = true; $('cost-link').hidden = true;
    res.innerHTML = `<p class="calc-error" role="alert">${String(e.message).replace(/[<>&]/g, '')}</p>`;
  }
}

try {
  $('material').innerHTML = MATS.map(([id, name, d]) => `<option value="${id}">${name} (${d} g/cm³)</option>`).join('');
  $('material').value = MATS.some((m) => m[0] === partNow().data.material) ? partNow().data.material : 'steel';
  $('file').addEventListener('change', (e) => load(e.target.files[0]));
  for (const id of ['material', 'unit']) $(id).addEventListener('change', show);
  const drop = $('drop');
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => load(e.dataTransfer.files[0]));
} catch { $('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The tool could not start. Reload the page.</p>'); }

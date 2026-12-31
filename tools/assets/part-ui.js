/* The "My part" bar on tool pages: appears once a calculator has stored something, links to the part sheet, and clears it. */
import { partNow, partClear, onPart } from './part-browser.js';
import { isEmpty, materialName } from './part-store.js';

const g = (v, d = 3) => String(Number(Number(v).toPrecision(d)));
const short = (id) => materialName(id).replace(/\s*\(.*\)\s*$/, '');

function mount() {
  const host = document.querySelector('.article-header .container, .page .container');
  if (!host) return;
  let bar = document.getElementById('part-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'part-bar'; bar.className = 'part-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'My part'); bar.hidden = true;
    bar.innerHTML = '<span class="part-bar-text"></span><a class="part-bar-link" href="/part/">Part sheet</a><button type="button" class="part-bar-clear">Clear</button>';
    host.prepend(bar);
    bar.querySelector('.part-bar-clear').addEventListener('click', () => { if (confirm('Remove the saved part from this browser?')) partClear(); });
  }
  const p = partNow();
  if (isEmpty(p)) { bar.hidden = true; return; }
  const d = p.data, bits = [];
  if (d.name) bits.push(d.name);
  if (d.material) bits.push(short(d.material));
  if (d.partVolume) bits.push(`${g(d.partVolume, 4)} cm³`); else if (d.blankVolume) bits.push(`blank ${g(d.blankVolume, 4)} cm³`);
  if (d.qty) bits.push(`${d.qty} pcs`);
  bar.querySelector('.part-bar-text').textContent = `My part: ${bits.length ? bits.join(' · ') : 'saved in this browser'}`;
  bar.hidden = false;
}

mount();
onPart(mount);

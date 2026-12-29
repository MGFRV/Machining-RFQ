import { createThread } from './thread.js';

const $ = (id) => document.getElementById(id);
const f3 = (v) => v.toFixed(3);

async function main() {
  const data = await (await fetch('/tools/data/thread-metric.json')).json();
  const T = createThread(data);
  const sizeEl = $('size'), pitchEl = $('pitch'), extEl = $('ext'), intEl = $('int');
  sizeEl.innerHTML = T.sizes.map((s) => `<option value="${s.d}">M${s.d}${s.choice === 2 ? ' (2nd choice)' : ''}</option>`).join('');
  const p = new URLSearchParams(location.search);
  if (p.has('d') && T.sizes.some((s) => String(s.d) === p.get('d'))) sizeEl.value = p.get('d');
  function fillPitch(keep) {
    const s = T.sizes.find((x) => String(x.d) === sizeEl.value);
    pitchEl.innerHTML = T.pitches(s).map((P) => `<option value="${P}">${P}${P === s.coarse ? ' (coarse)' : ' (fine)'}</option>`).join('');
    pitchEl.value = String(T.pitches(s)[0]);
    if (keep && T.pitches(s).map(String).includes(keep)) pitchEl.value = keep;
  }
  fillPitch(p.get('p'));
  if (['g', 'h'].includes(p.get('ext'))) extEl.value = p.get('ext');
  if (['H', 'G'].includes(p.get('int'))) intEl.value = p.get('int');

  function update() {
    const d = Number(sizeEl.value), P = Number(pitchEl.value), ext = extEl.value, int = intEl.value;
    const r = T.limits(d, P, ext, int);
    if (r.error) { $('result').innerHTML = `<p class="calc-error" role="alert">${r.error}</p>`; return; }
    const b = r.basic, e = r.external, i = r.internal;
    $('result').innerHTML = `<h3>M${d}×${P} basic dimensions, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">Major diameter d, D</th><td>${d}</td></tr>
<tr><th scope="row">Pitch diameter d2, D2</th><td>${f3(b.D2)}</td></tr>
<tr><th scope="row">Minor diameter D1 (internal thread)</th><td>${f3(b.D1)}</td></tr>
<tr><th scope="row">Thread depth: external h3, internal H1</th><td>${f3(b.h3)}, ${f3(b.H1)}</td></tr></tbody></table></div>
<h3>External thread 6${ext}, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th></th><th>Max</th><th>Min</th></tr></thead><tbody>
<tr><th scope="row">Major diameter d</th><td>${f3(e.major.max)}</td><td>${f3(e.major.min)}</td></tr>
<tr><th scope="row">Pitch diameter d2</th><td>${f3(e.pitch.max)}</td><td>${f3(e.pitch.min)}</td></tr></tbody></table></div>
<h3>Internal thread 6${int}, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th></th><th>Min</th><th>Max</th></tr></thead><tbody>
<tr><th scope="row">Pitch diameter D2</th><td>${f3(i.pitch.min)}</td><td>${f3(i.pitch.max)}</td></tr>
<tr><th scope="row">Minor diameter D1 (hole before tapping)</th><td>${f3(i.minor.min)}</td><td>${f3(i.minor.max)}</td></tr>
<tr><th scope="row">Major diameter D</th><td>${f3(i.major.min)}</td><td class="calc-note">not limited</td></tr></tbody></table></div>`;
    const q = new URLSearchParams({ d: String(d), p: String(P), ext, int });
    history.replaceState(null, '', `${location.pathname}?${q}`);
    const body = ['Part description:', `Thread: M${d}×${P} - 6${ext} (external) / 6${int} (internal)`, 'Material:', 'Quantity:', 'Process:', 'Tolerance requirements:', 'Notes:', '', '(Please attach the drawing: PDF, STEP or DXF.)'].join('\r\n');
    $('rfq-link').href = `mailto:rfq@precisionmachining.co?subject=${encodeURIComponent(`RFQ — M${d}×${P} threaded part`)}&body=${encodeURIComponent(body)}`;
  }
  sizeEl.addEventListener('input', () => { fillPitch(); update(); });
  for (const el of [pitchEl, extEl, intEl]) el.addEventListener('input', update);
  $('calc').addEventListener('submit', (e) => { e.preventDefault(); update(); });
  $('copy-link').addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
}
main().catch(() => { $('result').insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not load its data. Reload the page.</p>'); });

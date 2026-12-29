/*
 * Shared browser glue for the calculator pages: reads the inputs, runs the engine, writes the result, keeps the state in the
 * URL (so a result can be shared) and builds the "request a quote" mailto link. No network requests are made.
 */

export const num = (v) => {
  const s = String(v ?? '').trim().replace(',', '.');
  return /^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};

export function rfqHref(subject, lines) {
  const body = [...lines, '', 'Process (milling / turning / other):', 'Lead time:', 'Tolerance requirements:', 'Notes:', '', '(Please attach the drawing: PDF, STEP or DXF.)'].join('\r\n');
  return `mailto:rfq@precisionmachining.co?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * @param {{ids: string[], compute: (v: Record<string,string>) => any, render: (r: any, v: Record<string,string>) => string,
 *          rfq?: (r: any, v: Record<string,string>) => ({subject: string, lines: string[]} | null), onUpdate?: (v) => void}} cfg
 */
export function mount({ ids, compute, render, rfq, onUpdate }) {
  const $ = (id) => document.getElementById(id);
  const els = ids.map((id) => $(id)).filter(Boolean);
  const p = new URLSearchParams(location.search);
  for (const el of els) if (p.has(el.id)) el.value = p.get(el.id);
  const values = () => Object.fromEntries(els.map((el) => [el.id, el.value]));

  function update() {
    const v = values();
    if (onUpdate) onUpdate(v);
    const r = compute(v);
    $('result').innerHTML = render(r, v);
    const q = new URLSearchParams();
    for (const [k, val] of Object.entries(v)) if (String(val).trim() !== '') q.set(k, String(val).trim());
    history.replaceState(null, '', `${location.pathname}?${q}`);
    const link = $('rfq-link');
    if (link) {
      const info = rfq && !(r && r.error) ? rfq(r, v) : null;
      if (info) { link.href = rfqHref(info.subject, info.lines); link.hidden = false; } else link.hidden = true;
    }
  }
  for (const el of els) { el.addEventListener('input', update); el.addEventListener('change', update); }
  const form = $('calc');
  if (form) form.addEventListener('submit', (e) => { e.preventDefault(); update(); });
  const copy = $('copy-link');
  if (copy) copy.addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = 'Copy the address from the browser bar'; }
    setTimeout(() => { e.target.textContent = 'Copy link to this result'; }, 2500);
  });
  update();
  return { update, values };
}

export function guard(fn) {
  try { fn(); } catch (e) { const r = document.getElementById('result'); if (r) r.insertAdjacentHTML('beforeend', '<p class="calc-error" role="alert">The calculator could not start. Reload the page.</p>'); }
}

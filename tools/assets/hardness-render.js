import { SCALES, ORDER, HUB_RANGE, LEEB_RANGE } from './hardness.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BRANCH_TITLE = {
  C: (b) => `Rockwell C range: HRC ${b.hub} (Annex A1)`,
  B: (b) => `Rockwell B range: HRB ${b.hub} (Annex A2)`,
  L: (b) => `Leeb D relations (Annex A10): HRC ${b.hub}`,
};

export function renderHardness(r, from, value) {
  if (!r.ok) return `<p class="calc-error" role="alert">${esc((r.errors || ['Check the value.']).join(' '))}</p>`;
  const out = r.branches.map((b) => {
    const all = [{ scale: from, value: Number(value), source: true }];
    if (b.hubScale !== from) all.push({ scale: b.hubScale, value: b.hub });
    for (const x of b.rows) if (!all.some((y) => y.scale === x.scale)) all.push(x);
    all.sort((p, q) => ORDER.indexOf(p.scale) - ORDER.indexOf(q.scale));
    const body = all.map((x) => `<tr${x.source ? ' class="is-source"' : ''}><th scope="row">${esc(SCALES[x.scale].label)}</th><td class="num">${x.paren ? `(${x.value})` : x.value}</td><td>${esc(SCALES[x.scale].test)}${x.source ? ' <em>(your value)</em>' : ''}</td></tr>`).join('');
    return `<h3 class="hard-h">${esc(BRANCH_TITLE[b.id](b))}</h3><div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Scale</th><th scope="col">Value</th><th scope="col">Test</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }).join('');
  const paren = r.branches.some((b) => b.rows.some((x) => x.paren)) ? '<p class="calc-note">A Brinell number in parentheses is outside the range recommended for Brinell testing (ASTM E10); the standard marks such values the same way.</p>' : '';
  return `${out}${paren}<p class="calc-note">Whole numbers, as the standard instructs. Approximate: the standard allows conversion only when the material cannot be tested in the scale that is needed.</p>`;
}

export const hardnessOptions = (selected) => Object.keys(SCALES).map((k) => [k, `${SCALES[k].label}`]).map(([k, t]) => [k, t, k === selected]);
export { HUB_RANGE, LEEB_RANGE };

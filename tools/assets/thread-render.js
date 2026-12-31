/*
 * HTML for the thread results, shared by the build script (static example) and the browser (calculator page),
 * so the page a visitor sees without JavaScript is exactly what the script produces for the same input.
 */
const f3 = (v) => v.toFixed(3);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const rankText = (list) => list.map((x) => (x.rank === 1 ? `<strong>${x.cls}</strong>` : x.rank === 3 ? `(${x.cls})` : x.cls)).join(', ') || '–';

/** the three length groups of a size as a sentence */
export function groupsText(T, d, P) {
  const g = T.lengthGroups(d, P);
  if (!g) return '';
  const n = (v) => Number(v.toFixed(2)).toString();
  return `Length of engagement groups (ISO 965-1:2013, Table 6): short S up to ${n(g.S.max)} mm, normal N over ${n(g.N.min)} up to ${n(g.N.max)} mm, long L over ${n(g.L.min)} mm.`;
}

/** recommended classes (Tables 7 and 8) for a length group: bold = first choice, plain = second, (brackets) = third */
export function recommendedHtml(T, group) {
  const rows = ['fine', 'medium', 'coarse'].map((q) => `<tr><th scope="row">${q[0].toUpperCase() + q.slice(1)}</th><td>${rankText(T.recommended('external', q, group))}</td><td>${rankText(T.recommended('internal', q, group))}</td></tr>`);
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Tolerance quality</th><th scope="col">External thread (bolt)</th><th scope="col">Internal thread (nut)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p class="calc-note">Recommended classes of ISO 965-1:2013, Tables 7 and 8, for the ${T.GROUPS[group]} (${group}) length of engagement. Bold: first choice, plain: second choice, in brackets: third choice.</p>`;
}

function externalTable(e) {
  if (e.error) return `<p class="calc-error" role="alert">${esc(e.error)}</p>`;
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th></th><th>Max</th><th>Min</th></tr></thead><tbody>
<tr><th scope="row">Major diameter d</th><td>${f3(e.major.max)}</td><td>${f3(e.major.min)}</td></tr>
<tr><th scope="row">Pitch diameter d2</th><td>${f3(e.pitch.max)}</td><td>${f3(e.pitch.min)}</td></tr></tbody></table></div>
<p class="calc-note">Fundamental deviation es ${e.es} µm; tolerances T<sub>d</sub> ${e.Td} µm (grade ${e.crestGrade}), T<sub>d2</sub> ${e.Td2} µm (grade ${e.pitchGrade}).</p>`;
}
function internalTable(i) {
  if (i.error) return `<p class="calc-error" role="alert">${esc(i.error)}</p>`;
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th></th><th>Min</th><th>Max</th></tr></thead><tbody>
<tr><th scope="row">Pitch diameter D2</th><td>${f3(i.pitch.min)}</td><td>${f3(i.pitch.max)}</td></tr>
<tr><th scope="row">Minor diameter D1 (hole before tapping)</th><td>${f3(i.minor.min)}</td><td>${f3(i.minor.max)}</td></tr>
<tr><th scope="row">Major diameter D</th><td>${f3(i.major.min)}</td><td class="calc-note">not limited</td></tr></tbody></table></div>
<p class="calc-note">Fundamental deviation EI ${i.EI > 0 ? "+" : ""}${i.EI} µm; tolerances T<sub>D2</sub> ${i.TD2} µm (grade ${i.pitchGrade}), T<sub>D1</sub> ${i.TD1} µm (grade ${i.minorGrade}).</p>`;
}

/** full result for the calculator. length is optional (mm). */
export function renderThread(T, { d, P, ext, int, length }) {
  const r = T.limits(d, P, ext, int);
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const b = r.basic;
  let html = `<h3>M${d}×${P} basic dimensions, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr data-headline><th scope="row">Major diameter d, D</th><td>${d}</td></tr>
<tr><th scope="row">Pitch diameter d2, D2</th><td>${f3(b.D2)}</td></tr>
<tr><th scope="row">Minor diameter D1 (internal thread)</th><td>${f3(b.D1)}</td></tr>
<tr><th scope="row">Thread depth: external h3, internal H1</th><td>${f3(b.h3)}, ${f3(b.H1)}</td></tr></tbody></table></div>
<h3>External thread ${esc(r.external.cls || ext)}, mm</h3>${externalTable(r.external)}
<h3>Internal thread ${esc(r.internal.cls || int)}, mm</h3>${internalTable(r.internal)}`;
  const gt = groupsText(T, d, P);
  if (gt) html += `<h3>Length of engagement</h3><p class="calc-note">${gt}</p>`;
  const grp = T.groupOf(d, P, length);
  if (grp) html += `<p>A length of engagement of ${Number(length)} mm is in the <strong>${T.GROUPS[grp]} (${grp})</strong> group.</p>${recommendedHtml(T, grp)}`;
  return html;
}

/** rows for one size and pitch: the classes of the normal (N) group of Tables 7 and 8, as a table of limits */
export function classTableHtml(T, d, P) {
  const ext = ['4h', '6e', '6f', '6g', '6h', '8g'], int = ['5H', '6G', '6H', '7G', '7H'];
  const rows = [];
  for (const c of ext) {
    const e = T.limits(d, P, c, '6H').external;
    rows.push(`<tr><th scope="row">External ${c}</th><td>${e.error ? '–' : `${f3(e.major.max)} / ${f3(e.major.min)}`}</td><td>${e.error ? '–' : `${f3(e.pitch.max)} / ${f3(e.pitch.min)}`}</td><td>–</td></tr>`);
  }
  for (const c of int) {
    const i = T.limits(d, P, '6g', c).internal;
    rows.push(`<tr><th scope="row">Internal ${c}</th><td>–</td><td>${i.error ? '–' : `${f3(i.pitch.min)} / ${f3(i.pitch.max)}`}</td><td>${i.error ? '–' : `${f3(i.minor.min)} / ${f3(i.minor.max)}`}</td></tr>`);
  }
  return `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th><th scope="col">Major diameter, max / min (external)</th><th scope="col">Pitch diameter, max / min (external) or min / max (internal)</th><th scope="col">Minor diameter, min / max (internal)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p class="calc-note">A dash means ISO 965-1:2013 prints no tolerance for this class at this size (insufficient thread overlap) or the position does not exist for this pitch.</p>`;
}

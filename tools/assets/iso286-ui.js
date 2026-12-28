/* Result formatting shared by the page script (browser) and the build script (server-side render). No DOM access. */

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const trim = (n) => String(Number(n.toFixed(4)));

/** Deviation in micrometres with sign: +21, 0, −7, +1.25 */
export function fmtDev(x) {
  if (Math.abs(x) < 1e-9) return '0';
  return `${x > 0 ? '+' : '−'}${trim(Math.abs(x))}`;
}

/** Size in millimetres, at least 3 decimals, at most 4 (0.1 um). */
export function fmtMm(x) {
  const s = x.toFixed(4).replace(/0$/, '');
  return s;
}

const um = (x) => `${trim(x)} µm`;

function classRows(label, lim, d, sizeLimits) {
  const sz = sizeLimits(d, lim);
  return `<tr><th scope="row">${esc(label)}</th><td>${esc(lim.cls)}</td><td>${um(lim.it)}</td><td>${fmtDev(lim.es)}</td><td>${fmtDev(lim.ei)}</td><td>${fmtMm(sz.max)}</td><td>${fmtMm(sz.min)}</td></tr>`;
}

const TYPE_LABEL = { clearance: 'Clearance fit', transition: 'Transition fit', interference: 'Interference fit' };

/** HTML for one fit result (object from engine.fit) */
export function renderFit(r, sizeLimits) {
  if (r.error) return `<p class="calc-error" role="alert">${esc(r.error)}</p>`;
  const head = `<thead><tr><th></th><th>Class</th><th>IT</th><th>Upper deviation (ES / es)</th><th>Lower deviation (EI / ei)</th><th>Max size, mm</th><th>Min size, mm</th></tr></thead>`;
  const rows = classRows('Hole', r.hole, r.d, sizeLimits) + classRows('Shaft', r.shaft, r.d, sizeLimits);
  let fitRows = '';
  if (r.type === 'clearance') {
    fitRows = `<tr><th scope="row">Minimum clearance</th><td>${um(r.minClearance)}</td></tr><tr><th scope="row">Maximum clearance</th><td>${um(r.maxClearance)}</td></tr>`;
  } else if (r.type === 'interference') {
    fitRows = `<tr><th scope="row">Minimum interference</th><td>${um(r.minInterference)}</td></tr><tr><th scope="row">Maximum interference</th><td>${um(r.maxInterference)}</td></tr>`;
  } else {
    fitRows = `<tr><th scope="row">Maximum clearance</th><td>${um(r.maxClearance)}</td></tr><tr><th scope="row">Maximum interference</th><td>${um(r.maxInterference)}</td></tr>`;
  }
  const warn = (r.warnings || []).map((w) => `<p class="calc-warn">${esc(w)}</p>`).join('');
  return `<div class="calc-out" data-type="${r.type}">
<h3 class="calc-fit">Ø${esc(trim(r.d))} ${esc(r.hole.cls)}/${esc(r.shaft.cls)} — ${TYPE_LABEL[r.type]}</h3>
<div class="tbl-wrap"><table class="calc-table">${head}<tbody>${rows}</tbody></table></div>
<div class="tbl-wrap"><table class="calc-table calc-fit-table"><tbody>${fitRows}<tr><th scope="row">Span of the fit (T<sub>hole</sub> + T<sub>shaft</sub>)</th><td>${um(r.span)}</td></tr></tbody></table></div>
${warn}
</div>`;
}

/** HTML for a single tolerance class */
export function renderSingle(lim, sizeLimits, d) {
  if (lim.error) return `<p class="calc-error" role="alert">${esc(lim.error)}</p>`;
  const head = `<thead><tr><th></th><th>Class</th><th>IT</th><th>Upper deviation</th><th>Lower deviation</th><th>Max size, mm</th><th>Min size, mm</th></tr></thead>`;
  const warn = lim.warning ? `<p class="calc-warn">${esc(lim.warning)}</p>` : '';
  return `<div class="calc-out"><h3 class="calc-fit">Ø${esc(trim(d))} ${esc(lim.cls)}</h3><div class="tbl-wrap"><table class="calc-table">${head}<tbody>${classRows(lim.hole ? 'Hole' : 'Shaft', lim, d, sizeLimits)}</tbody></table></div>${warn}</div>`;
}

/** All standard tolerance grades for one nominal size (Table 1 row). `it` is engine.it(d, grade) in micrometres or null. */
export function renderItTable(d, it, only) {
  if (!(d > 0 && d <= 3150)) return `<p class="calc-error" role="alert">Nominal size must be over 0 and up to 3150 mm.</p>`;
  const grades = ['01', '0', ...Array.from({ length: 18 }, (_, i) => String(i + 1))].filter((g) => it(d, g) !== null);
  const shown = only && grades.includes(String(only)) ? [String(only)] : grades;
  if (only && !grades.includes(String(only))) return `<p class="calc-error" role="alert">IT${esc(only)} does not exist for ${esc(trim(d))} mm (IT01 and IT0 stop at 500 mm; the table runs IT1 to IT18 above that).</p>`;
  const rows = shown.map((g) => {
    const v = it(d, g);
    const warn = d <= 1 && Number(g) >= 14 ? ' <span class="calc-note">not for sizes up to 1 mm</span>' : '';
    return `<tr><th scope="row">IT${g}</th><td>${trim(v)} µm</td><td>${trim(v / 1000)} mm</td><td>${warn}</td></tr>`;
  }).join('');
  return `<div class="calc-out"><h3 class="calc-fit">Standard tolerances for Ø${esc(trim(d))} mm</h3><div class="tbl-wrap"><table class="calc-table"><thead><tr><th>Grade</th><th>Tolerance, µm</th><th>Tolerance, mm</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

const fs = require('fs');
const path = require('path');
const { npsSlug, DESIGNATIONS } = require('../pipe-slug.js');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [pp, pr] = await Promise.all([
    import('../../tools/assets/pipe.js'),
    import('../../tools/assets/pipe-render.js'),
  ]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'pipe-b3610.json'), 'utf8'));
  const E = pp.createPipe(data);
  const ex = { val: '2' };
  const cols = DESIGNATIONS;
  const head = `<thead><tr><th scope="col">Size</th><th scope="col">OD</th>${cols.map((c) => `<th scope="col">${esc(c.short)}</th>`).join('')}</tr></thead>`;
  const matrix = (unit) => `<div class="tbl-wrap"><table class="calc-table pipe-chart">${head}<tbody>${E.sizes.map((z) => {
    const cells = cols.map((c) => { const r = E.pickWall(z, c.token); return `<td>${r ? (unit === 'in' ? r.tIn.toFixed(3) : pr.f2(r.tMm)) : '\u2013'}</td>`; }).join('');
    return `<tr><th scope="row"><a href="/tools/pipe-sizes/${npsSlug(z.nps)}/">NPS ${esc(z.nps)}</a> (DN ${z.dn})</th><td>${unit === 'in' ? (z.odIn >= 32 ? z.odIn.toFixed(1) : z.odIn >= 10 ? z.odIn.toFixed(2) : z.odIn.toFixed(3)) : pr.odMmText(z)}</td>${cells}</tr>`;
  }).join('')}</tbody></table></div>`;
  const s2 = E.findSize('2');
  const w40 = E.pickWall(s2, '40'), w80 = E.pickWall(s2, '80');
  const n4 = E.findSize('4');
  const sizeLinks = E.sizes.map((z) => `<a href="/tools/pipe-sizes/${npsSlug(z.nps)}/">NPS ${esc(z.nps)}</a>`).join(' \u00b7 ');
  const schedLinks = cols.map((c) => `<a href="/tools/pipe-schedules/${c.slug}/">${esc(c.name)}</a>`).join(' \u00b7 ');

  return {
    name: 'Pipe schedule chart',
    title: 'Pipe Schedule Chart: Wall Thickness of Steel Pipe by NPS (ASME B36.10M)',
    desc: 'Pipe schedule chart from ASME B36.10M: outside diameter and wall thickness of steel pipe NPS 1/8 to 80 for Sch 5 to 160, STD, XS and XXS, in inches and millimetres. A page per size and per schedule.',
    h1: 'Pipe <strong>Schedule</strong> Chart',
    crumb: 'Pipe schedule chart',
    lead: 'Wall thickness of welded and seamless wrought steel pipe by nominal size and schedule, in inches and millimetres, from ASME B36.10M-2022.',
    intro: `Look up one size below, or read the two charts: wall thickness in <strong>inches</strong> and in <strong>millimetres</strong> for every size and schedule number, with STD, XS and XXS. Every size and every schedule also has its own page with the outside diameter, the inside diameter and the weight. The values are those of Table 2-1 of ASME B36.10M-2022; the weights are checked against the equations of the standard.`,
    testFile: 'test/pipe.test.mjs',
    script: 'pipe-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('val', 'Nominal pipe size', { value: ex.val, mode: 'text', hint: 'NPS: 2, 1 1/2, 3/4, NPS 6, or DN 50. The table of every wall of the size appears below.' }))}
  </form>`,
    result: pr.renderPipe(E.analyze({ mode: 'std', val: ex.val, sched: '' })),
    sections: `
<h2>Wall thickness by schedule, inches</h2>
<p>Outside diameter and wall thickness in inches. A dash means that the size has no wall with that designation in the standard. Choose a size for all its walls, including those without a schedule number.</p>
${matrix('in')}

<h2>Wall thickness by schedule, millimetres</h2>
${matrix('mm')}

<h2>How to read the chart</h2>
<ul>
<li><strong>The schedule number</strong> designates the wall. For one size the wall grows with the number: NPS 2 has ${esc(w40.tIn.toFixed(3))} in in Sch 40 and ${esc(w80.tIn.toFixed(3))} in in Sch 80. For one schedule the wall grows with the size: Sch 40 is ${esc(E.pickWall(s2, '40').tIn.toFixed(3))} in at NPS 2 and ${esc(E.pickWall(n4, '40').tIn.toFixed(3))} in at NPS 4.</li>
<li><strong>STD, XS and XXS</strong> (standard, extra-strong and double extra-strong) are older designations that the standard keeps. In several sizes the wall is the same as a schedule number, which is why a column can repeat a value.</li>
<li><strong>The nominal size</strong> is a designator. From NPS 14 up it equals the outside diameter in inches; NPS 12 and smaller have a larger outside diameter (NPS 2 is 2.375 in). The metric designator DN is given with each size.</li>
<li><strong>Not in the chart:</strong> the S schedules (5S, 10S, 40S, 80S) are not part of ASME B36.10M. Sizes from NPS 26 up have only a few designations; the other walls of those sizes are on the size pages.</li>
</ul>

<h2>Pages for each size and each schedule</h2>
<p><strong>By size:</strong> ${sizeLinks}</p>
<p><strong>By schedule:</strong> ${schedLinks}</p>
<p>The weight of a pipe of any size, schedule or wall, or of a custom diameter, is calculated by the <a href="/tools/pipe-weight-calculator/">steel pipe weight calculator</a>.</p>`,
    checks: [
      'Table 2-1 of ASME B36.10M-2022 was read from a scan: 779 walls of 44 sizes. Each weight in the table reproduces from the equation of section 6 with the rounding rules of the standard, which checks the diameter and the wall of every row as well (<code>test/pipe.test.mjs</code>). Three cells where the scan disagrees with that equation are recorded on the size pages and on the calculator page.',
      'The designations (schedule numbers, STD, XS, XXS) were read from the scan twice and compared, and several full table pages were checked against the original by eye. The tests check that schedule numbers rise with the wall in every size and that each designation occurs once per size.',
      'Inch and millimetre walls were checked against each other (the millimetre value is the inch value times 25.4 within half a unit of the last printed digit).',
    ],
    limits: [
      'Nominal dimensions. Tolerances on diameter and wall belong to the product standards (ASTM, API) and are not on this page.',
      'No pressure rating: the standard gives dimensions, and the wall for a pressure is chosen under the piping code that governs the job.',
      'The chart lists the schedules of ASME B36.10M only. Sizes and walls of other standards (for example stainless pipe with S schedules, or plastic pipe) differ.',
    ],
    faq: [
      ['What is a pipe schedule?', 'A designation for the wall thickness of a pipe of a given nominal size, from Schedule 5 (thin) to Schedule 160 (thick). The number itself is not a thickness: the same schedule has a different wall at each size.'],
      ['What is the wall thickness of schedule 40 pipe?', `It depends on the size: ${esc(w40.tIn.toFixed(3))} in (${esc(pr.f2(w40.tMm))} mm) for NPS 2 and ${esc(E.pickWall(n4, '40').tIn.toFixed(3))} in (${esc(pr.f2(E.pickWall(n4, '40').tMm))} mm) for NPS 4. The <a href="/tools/pipe-schedules/schedule-40/">schedule 40 page</a> lists all sizes.`],
      ['Is schedule 40 the same as STD?', 'For the smaller sizes the wall is the same, up to NPS 10 in the table; from NPS 12 up STD has a different wall. The designation column of every size page shows which walls coincide.'],
      ['What is the difference between NPS and DN?', 'NPS is the inch-based designator and DN the metric one (DN 50 is NPS 2, DN 100 is NPS 4). They designate the same pipe, which has one outside diameter in inches and in millimetres.'],
      ['Where can I get the weight of the pipe?', 'The <a href="/tools/pipe-weight-calculator/">steel pipe weight calculator</a> gives lb/ft and kg/m for any size and schedule, the inside diameter and the volume, and the weight of a given length.'],
    ],
    related: 'See also the <a href="/tools/pipe-weight-calculator/">steel pipe weight calculator</a>, the <a href="/tools/inch-fraction-to-mm-chart/">fraction to decimal to mm chart</a> and the <a href="/tools/psi-to-bar-converter/">psi to bar converter</a>.',
    hub: '<a href="/tools/pipe-schedule-chart/"><strong>Pipe schedule chart</strong></a>: wall thickness of steel pipe NPS 1/8 to 80 by schedule, STD, XS and XXS from ASME B36.10M, with a page per size and per schedule.',
    teaser: { mark: '// Pipe', title: 'Pipe schedule chart', body: 'Wall thickness of steel pipe by NPS and schedule, in inches and mm.', cta: 'Open the chart →' },
  };
};

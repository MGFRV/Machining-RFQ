const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const [pp, pr] = await Promise.all([
    import('../../tools/assets/pipe.js'),
    import('../../tools/assets/pipe-render.js'),
  ]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'pipe-b3610.json'), 'utf8'));
  const E = pp.createPipe(data);
  const ex = { mode: 'std', val: '2', sched: '40', od: '', wall: '', unit: 'mm', length: '6', lunit: 'm', rho: '' };
  const a = E.analyze(ex);
  const b = E.analyze({ mode: 'std', val: '4', sched: '80', length: '20', lunit: 'ft' });
  const c = E.analyze({ mode: 'std', val: 'DN 300', sched: 'STD' });
  const d = E.analyze({ mode: 'custom', od: '60.3', wall: '3.91', unit: 'mm', length: '1', lunit: 'm' });
  const al = E.analyze({ mode: 'std', val: '2', sched: '40', length: '1', lunit: 'm', rho: '2700' });
  const f2 = pr.f2;
  const nps4 = E.findSize('4'), nps2 = E.findSize('2');
  const links = [['NPS 2', '/tools/pipe-sizes/nps-2/'], ['NPS 4', '/tools/pipe-sizes/nps-4/'], ['NPS 6', '/tools/pipe-sizes/nps-6/'], ['Schedule 40', '/tools/pipe-schedules/schedule-40/'], ['Schedule 80', '/tools/pipe-schedules/schedule-80/']]
    .map(([t, h]) => `<a href="${h}">${t}</a>`).join(', ');

  return {
    name: 'Steel pipe weight calculator',
    title: 'Steel Pipe Weight Calculator: ASME B36.10M Size and Schedule',
    desc: 'Free steel pipe weight calculator: lb/ft and kg/m of any ASME B36.10M size and schedule (NPS 1/8 to 80, Sch 5 to 160, STD, XS, XXS), or of any outside diameter and wall. Inside diameter, areas, volume, weight of a length.',
    h1: 'Steel Pipe <strong>Weight</strong> Calculator',
    crumb: 'Pipe weight calculator',
    lead: 'Weight per metre and per foot of steel pipe from the nominal size and schedule of ASME B36.10M, or from any diameter and wall, with the inside diameter, the areas and the inside volume.',
    intro: `Enter a nominal pipe size (<strong>2</strong>, <strong>1 1/2</strong>, <strong>DN 50</strong>) and a schedule (<strong>40</strong>, <strong>80</strong>, <strong>STD</strong>, <strong>XS</strong>, <strong>XXS</strong>), or a wall thickness such as <strong>0.154 in</strong>. For a pipe that is not in the table switch to <em>Custom diameter and wall</em>. Add a length to get the weight of the run, and a density to weigh the same pipe in another material. The numbers for the standard sizes are those of Table 2-1 of ASME B36.10M-2022; everything else is computed with the equation of section 6 of the same standard. Nothing is sent anywhere: the calculation runs in your browser.`,
    testFile: 'test/pipe.test.mjs',
    script: 'pipe-page.js',
    rfq: 'Need pipe or a machined part? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(
      field('mode', 'Pipe', { options: [['std', 'Standard size (ASME B36.10M)'], ['custom', 'Custom diameter and wall']], value: 'std' }),
      field('val', 'Nominal pipe size', { value: ex.val, mode: 'text', hint: 'NPS: 2, 1 1/2, 3/4, NPS 6. Or DN 50. From NPS 1/8 to NPS 80.' }),
      field('sched', 'Schedule or wall', { value: ex.sched, mode: 'text', hint: '5, 10, 20, 30, 40, 60, 80, 100, 120, 140, 160, STD, XS, XXS, or a wall such as 0.154 in or 3.91 mm. Empty = list the walls of the size.' }),
      field('od', 'Outside diameter', { value: '', hint: 'In the unit chosen below.', hidden: true }),
      field('wall', 'Wall thickness', { value: '', hint: 'In the same unit.', hidden: true }),
      field('unit', 'Unit of the diameter and wall', { options: [['mm', 'mm'], ['in', 'inch']], value: 'mm', hidden: true }),
      field('length', 'Length (optional)', { value: ex.length, hint: 'For the weight of a run.' }),
      field('lunit', 'Unit of the length', { options: [['m', 'metres'], ['ft', 'feet']], value: 'm' }),
      field('rho', 'Density, kg/m\u00b3 (optional)', { value: '', hint: 'Empty = steel as in the standard (7850). Enter the density of your material to scale the weight.' }),
    )}
  </form>`,
    result: pr.renderPipe(a),
    sections: `
<h2>The equations of the standard</h2>
<ul>
<li><strong>Plain end weight, inch.</strong> W = 10.69 (D \u2212 t) t in lb/ft, D and t in inches. ${esc(nps2.nps)}-inch Sch 40: D = ${esc(nps2.odIn.toFixed(3))}, t = ${esc(nps2.rows.find((r) => r.sched === 40).tIn.toFixed(3))}, W = ${esc(f2(a.lbFt))} lb/ft.</li>
<li><strong>Plain end mass, metric.</strong> W = 0.0246615 (D \u2212 t) t in kg/m, D and t in millimetres: ${esc(f2(a.kgM))} kg/m for the same pipe.</li>
<li><strong>Where the numbers come from.</strong> A tube is a ring of area \u03c0 (D \u2212 t) t. 0.0246615 is that area multiplied by the density of steel, 7850 kg/m\u00b3 (\u03c0 \u00d7 7850 / 10\u2076), and 10.69 is the same in lb/ft per in\u00b2. So any other material scales with its density: the density field multiplies the steel weight by \u03c1 / 7850.</li>
<li><strong>Rounding.</strong> The standard rounds D to 0.001 in up to NPS 8, to 0.01 in for NPS 10 to 30 and to 0.1 in from NPS 32 (in mm: 0.01 up to DN 200, 0.1 for DN 250 to 750, 1 from DN 800), t to 0.001 in and the weight to 0.01. The table is printed that way and so is the result for a standard size.</li>
<li><strong>Inside diameter, areas, volume.</strong> ID = D \u2212 2t; metal area = \u03c0/4 (D\u00b2 \u2212 ID\u00b2); flow area = \u03c0/4 ID\u00b2; the inside volume of a metre is the flow area times 1 m. The ID is computed here, it is not printed in the standard.</li>
</ul>

<h2>Worked examples</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">NPS 2, Sch 40, 6 m</th><td>${esc(f2(a.kgM))} kg/m = ${esc(f2(a.lbFt))} lb/ft, wall ${esc(f2(a.tMm))} mm, ID ${esc(f2(a.idMm))} mm, ${esc(f2(a.totalKg))} kg for 6 m</td></tr>
<tr><th scope="row">NPS 4, Sch 80, 20 ft</th><td>${esc(f2(b.lbFt))} lb/ft = ${esc(f2(b.kgM))} kg/m, ID ${esc(f2(b.idMm))} mm, ${esc(f2(b.totalLb))} lb = ${esc(f2(b.totalKg))} kg for 20 ft</td></tr>
<tr><th scope="row">DN 300 (NPS 12), STD</th><td>${esc(f2(c.kgM))} kg/m = ${esc(f2(c.lbFt))} lb/ft, wall ${esc(f2(c.tMm))} mm, flow area ${esc(pr.sig(c.flowMm2))} mm\u00b2</td></tr>
<tr><th scope="row">Custom 60.3 \u00d7 3.91 mm</th><td>${esc(f2(d.kgM))} kg/m: the equation gives the weight of the NPS 2 Sch 40 pipe to within a few hundredths, since 60.3 mm is its outside diameter rounded</td></tr>
<tr><th scope="row">NPS 2, Sch 40 in aluminium (2700 kg/m\u00b3)</th><td>${esc(f2(al.kgM))} kg/m: the steel value of ${esc(f2(a.kgM))} times 2700 / 7850. A density you enter is yours to check; the page lists no material densities.</td></tr>
</tbody></table></div>

<h2>Where to look up a size</h2>
<p>The same table as printed pages, with every wall of the size: ${links}. The <a href="/tools/pipe-schedule-chart/">pipe schedule chart</a> shows all sizes and schedules in one table.</p>`,
    checks: [
      'The table is Table 2-1 of ASME B36.10M-2022 (779 walls of 44 sizes), read from a scan. Every printed weight was compared with the equation of section 6: all 779 values in lb/ft and, after the correction of one misprinted cell described below, all 779 in kg/m but one reproduce exactly with the rounding rules of the standard (<code>test/pipe.test.mjs</code>).',
      'Three cells of the scan do not follow the equation, and they are recorded instead of copied. NPS 8 with a wall of 1.125 in prints 25.58 mm, which is 28.58 mm. NPS 42 with 0.875 in prints 527.52 kg/m, which is 572.52 kg/m (the lb/ft value of the same row gives 572.5). NPS 20 with 1.25 in prints 372.90 kg/m where the equation lands on the rounding edge 372.905. The page uses the corrected values and says so.',
      'The two coefficients are derived independently in the tests: 0.0246615 equals \u03c0 \u00d7 7850 / 10\u2076, 10.69 equals the same figure in lb/ft per in\u00b2 to 0.03 %, and the weight of a ring computed from the two areas equals the equation.',
      'Structure of the table is tested: one outside diameter per size, walls ascending, schedule numbers rising with the wall, the outside diameter equal to the NPS from NPS 14, DN = 25 \u00d7 NPS from NPS 14, and the rounding rules for the diameters.',
    ],
    limits: [
      'Plain end weight only: the pipe body. Threads, couplings, bevels, weld bead, lining and coating are not included.',
      'Nominal weights. Real pipe has a tolerance on the wall and on the mass, and the standards for the product (ASTM and API) give it. This page does not.',
      'Only the schedules of ASME B36.10M. The S schedules (5S, 10S, 40S, 80S) are not in that standard and are rejected.',
      'A size here is a dimension standard, not a pressure rating: nothing on the page says what pressure a pipe holds. Wall selection is the designer\u2019s task under the piping code, as the standard itself says.',
      'The weight in another material is the steel weight scaled by the density you enter: correct for a pipe of the same shape, but the standard\u2019s dimensions are for steel pipe.',
    ],
    faq: [
      ['How do I calculate the weight of a steel pipe?', `Weight per metre = 0.0246615 \u00d7 (OD \u2212 wall) \u00d7 wall, with OD and wall in millimetres. For NPS 2 Sch 40 (60.32 mm OD, 3.91 mm wall) that is ${esc(f2(a.kgM))} kg/m. In inches and pounds per foot: 10.69 \u00d7 (OD \u2212 wall) \u00d7 wall = ${esc(f2(a.lbFt))} lb/ft.`],
      ['What is the weight of schedule 40 pipe?', `It depends on the size. NPS 2 Sch 40 weighs ${esc(f2(a.lbFt))} lb/ft (${esc(f2(a.kgM))} kg/m) and NPS 4 Sch 40 weighs ${esc(f2(E.analyze({ mode: 'std', val: '4', sched: '40' }).lbFt))} lb/ft. The <a href="/tools/pipe-schedules/schedule-40/">schedule 40 table</a> lists every size.`],
      ['What does the schedule number mean?', `It is a designation of the wall thickness. For the same schedule the wall grows with the size, and for the same size it grows with the schedule number: NPS 4 has a wall of ${esc(nps4.rows.find((r) => r.sched === 40).tIn.toFixed(3))} in in Sch 40 and ${esc(nps4.rows.find((r) => r.sched === 80).tIn.toFixed(3))} in in Sch 80. STD, XS and XXS (standard, extra-strong and double extra-strong) are older names; in several sizes they coincide with a schedule number.`],
      ['Is the nominal pipe size the outside diameter?', 'Only from NPS 14 up. NPS 12 and smaller have an outside diameter larger than the NPS (NPS 2 is 2.375 in); the standard explains that these sizes keep an outside diameter chosen long ago, when a typical wall gave an inside diameter close to the nominal size.'],
      ['How do I get the inside diameter?', `Subtract twice the wall from the outside diameter. For NPS 2 Sch 40 that is ${esc(f2(a.idMm))} mm (${esc(a.idIn.toFixed(3))} in). The standard does not print it, so the result shows it as computed.`],
      ['Can I weigh a pipe that is not in the table?', 'Yes: choose Custom diameter and wall, enter the two values in mm or inches, and the same equation gives the weight. The density field scales the result for another material.'],
    ],
    related: 'See also the <a href="/tools/pipe-schedule-chart/">pipe schedule chart</a>, the <a href="/tools/stock-weight-calculator/">stock weight calculator</a> for bar, plate and tube, and the <a href="/tools/lb-to-kg-converter/">lb to kg converter</a>.',
    hub: '<a href="/tools/pipe-weight-calculator/"><strong>Steel pipe weight calculator</strong></a>: lb/ft and kg/m of any ASME B36.10M size and schedule or of a custom diameter and wall, with the inside diameter, areas and volume.',
    teaser: { mark: '// Pipe', title: 'Steel pipe weight calculator', body: 'Weight, inside diameter and volume of ASME B36.10M pipe by size and schedule.', cta: 'Open calculator →' },
  };
};

const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const [th, it, il, dr, en, er] = await Promise.all([
    import('../../tools/assets/thread.js'),
    import('../../tools/assets/inch-threads.js'),
    import('../../tools/assets/inch-limits.js'),
    import('../../tools/assets/drills.js'),
    import('../../tools/assets/engagement.js'),
    import('../../tools/assets/engagement-render.js'),
  ]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const TM = th.createThread(rd('thread-metric.json'));
  const TI = it.createInchThreads(rd('inch-threads.json'));
  const LI = il.createInchLimits(rd('inch-thread-limits.json'));
  const Dr = dr.createDrills(rd('drill-sizes.json'));
  const E = en.createEngagement({ TM, TI, LI, Dr });

  const a = E.analyze('M10', '8.5');
  const b = E.analyze('M10', '8.8');
  const c = E.analyze('1/4-20', '#7');
  const d = E.analyze('3/8-16', '5/16');
  const f1 = (v) => `${v.toFixed(1)} %`;
  const f3 = (v) => v.toFixed(3);
  const f4 = (v) => v.toFixed(4);
  const mrows = er.metricBandRows(TM);
  const irows = er.inchBandRows(TI, LI);
  const head = ['Thread', 'Pitch', 'Minor D<sub>1</sub> min (100 %)', 'Minor D<sub>1</sub> max', 'Full thread at D<sub>1</sub> max, 1.0825 P', 'Full thread at D<sub>1</sub> max, 1.299 P', 'Hole for 75 %, 1.299 P basis', 'Hole for 75 %, 1.0825 P basis'];
  const m = (r) => r.limits;
  // what the class limits mean in percent, from the same rows as the tables
  const stat = (rows, col) => { const v = rows.map((r) => parseFloat(r[col])); return [Math.min(...v), Math.max(...v)]; };
  const mU = stat(mrows, 4), mO = stat(mrows, 5), iU = stat(irows, 4), iO = stat(irows, 5);
  const tooBig = mrows.filter((r) => parseFloat(r[7]) > parseFloat(r[3])).length;
  const r0 = (v) => Math.round(v);

  return {
    name: 'Thread percentage calculator',
    title: 'Thread Percentage Calculator: Drill Size to % of Full Thread',
    desc: 'Free thread percentage calculator: percent of full thread from the drill diameter for metric and unified inch threads, drill size for 60, 75 or 80 percent, two conventions.',
    h1: 'Thread <strong>Percentage</strong> Calculator',
    crumb: 'Thread percentage calculator',
    lead: 'The percent of full thread that a drilled hole leaves, and the hole for a wanted percent, for ISO metric and unified inch threads, on both conventions in use.',
    intro: `Type a thread (<strong>M10</strong>, <strong>M10x1.25</strong>, <strong>1/4-20</strong>, <strong>#10-32</strong>) and the drill: a size (<strong>8.5</strong> is millimetres for a metric thread and inches for an inch thread; add <strong>mm</strong> or <strong>in</strong> to be explicit) or a designation (<strong>#7</strong>, <strong>Q</strong>, <strong>7/16</strong>). The result gives the percent of full thread on the ISO and unified basis and on the older tap-chart basis, the thread height left in the hole, whether the drill is inside the minor-diameter limits of the class, and the nearest standard drills for a wanted percent. For the full list of drills inside the limits see the <a href="/tools/metric-tap-drill-chart/">metric</a> and <a href="/tools/tap-drill-size-chart/">inch</a> tap drill charts.`,
    testFile: 'test/engagement.test.mjs',
    script: 'engagement-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(
      field('val', 'Thread', { value: 'M10', mode: 'text', hint: 'For example M10, M10x1.25, 1/4-20 or #10-32.' }),
      field('drill', 'Drill or hole diameter', { value: '8.5', mode: 'text', hint: 'For example 8.5, 8.5 mm, #7, Q, 7/16 or 0.201 in.' }),
      field('target', 'Wanted percent of full thread', { value: '75', hint: 'From 1 to 100.' }),
      field('basis', 'Convention for the wanted percent', { options: [['unified', '1.0825 P (ISO 68-1, ASME B1.1)'], ['older', '1.299 P (older tap charts)']], value: 'unified' }),
      field('cls', 'Class of the tapped hole (optional)', { value: '', mode: 'text', hint: '6H unless you write another (7H, 5H, 6G); 2B for inch threads (1B, 3B).' }),
    )}
  </form>`,
    result: er.renderEngagement(a),
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Full thread.</strong> The basic profile of both metric (ISO 68-1) and unified inch (ASME B1.1) threads has an internal-thread depth of 5/8 H = 0.5413 P, where H = 0.8660 P is the height of the sharp V. A hole at the basic minor diameter D<sub>1</sub> = D \u2212 1.0825 P therefore leaves 100 % of the thread height.</li>
<li><strong>Percent from the drill.</strong> percent = (D \u2212 drill) / (1.0825 P) \u00d7 100, with D the major diameter and P the pitch. The thread height left in the hole is (D \u2212 drill) / 2.</li>
<li><strong>Drill from the percent.</strong> drill = D \u2212 percent / 100 \u00d7 1.0825 P.</li>
<li><strong>The older convention.</strong> Many tap charts take 100 % at D \u2212 1.299 P (1.5 H). The same drill then gives a lower percentage: ${esc(f1(a.pct))} against ${esc(f1(a.pctOld))} for an M10 hole of 8.5 mm. A chart that says "75 %" and a calculator on the ISO basis can both be right and still differ by 15 points. This calculator shows both.</li>
</ul>

<h2>Worked examples</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">M10 with an 8.5 mm drill</th><td>${esc(f1(a.pct))} (1.0825 P basis), ${esc(f1(a.pctOld))} (1.299 P basis); minor diameter limits of 6H ${f3(m(a).min)} to ${f3(m(a).max)} mm, so the drill is inside.</td></tr>
<tr><th scope="row">M10 with an 8.8 mm drill</th><td>${esc(f1(b.pct))} on the 1.0825 P basis, ${esc(f1(b.pctOld))} on the 1.299 P basis; 8.8 mm is above the 6H maximum of ${f3(m(b).max)} mm.</td></tr>
<tr><th scope="row">1/4-20 UNC with a #7 drill</th><td>${esc(f1(c.pct))} and ${esc(f1(c.pctOld))}; class 2B limits ${f4(m(c).min / 25.4)} to ${f4(m(c).max / 25.4)} in, so the drill (${f4(c.drill.inch)} in) is inside.</td></tr>
<tr><th scope="row">3/8-16 UNC with a 5/16 in drill</th><td>${esc(f1(d.pct))} and ${esc(f1(d.pctOld))}; the same as a diameter minus pitch hole in metric (the drill is D \u2212 P for 16 threads per inch: 0.375 \u2212 0.0625 = 0.3125 in).</td></tr>
</tbody></table></div>

<h2>What the class limits mean in percent</h2>
<p>The minor diameter of a tapped hole is allowed to lie between the basic minor diameter (100 % on the 1.0825 P basis) and the maximum of its class. At the maximum the hole leaves the least thread the class allows. For the coarse metric threads below, a class 6H hole leaves no less than ${r0(mU[0])} to ${r0(mU[1])} % of the thread on the ISO basis (${r0(mO[0])} to ${r0(mO[1])} % on the 1.299 P basis); for the UNC threads in class 2B the figures are ${r0(iU[0])} to ${r0(iU[1])} % (${r0(iO[0])} to ${r0(iO[1])} % on the 1.299 P basis). The last two columns compare the holes for 75 %: on the ISO basis the hole is larger than the 6H maximum in ${tooBig} of the ${mrows.length} metric rows, on the 1.299 P basis never, @@</p>
<h3>ISO metric coarse threads, class 6H</h3>
${table(head, mrows)}
<h3>Unified inch UNC threads, class 2B (inches)</h3>
${table(head.map((h) => h.replace('Pitch', 'Threads per inch')), irows)}`,
    checks: [
      'Nothing is copied from a chart: the percent follows from the basic profile of ISO 68-1 and ASME B1.1 (internal thread depth 5/8 H, so D \u2212 D<sub>1</sub> = 1.0825 P), and the class limits come from the ISO 965-1:2013 engine of the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> and from the printed Table 3A of ASME B1.1 used on the <a href="/tools/tap-drill-size-chart/">UNC / UNF tap drill chart</a>.',
      'The calculator and the two tap drill charts use the same formulas, and the tests compare them: for every thread of the charts the percent of every listed drill is identical to the percent computed here, and a drill taken from the wanted-percent formula returns the same percent when put back (<code>test/engagement.test.mjs</code>).',
      'A hole at the basic minor diameter gives exactly 100 % on the ISO basis and 83.3 % on the 1.299 P basis for every thread (1.0825 / 1.299 = 5/6).',
    ],
    limits: [
      'Geometry only. The page says nothing about the strength of a thread or about how much engagement a joint needs; that depends on the material, the length of engagement and the load, and is outside this calculator.',
      'The hole drilled is usually a little larger than the drill, and the minor diameter of a tapped thread depends on the tap and the material, so the real percent can be lower than the figure for the drill. Gauge the thread.',
      'Cutting taps and standard series only: metric threads of ISO 262 (M1 to M100) and the standard unified inch series. For a rolled (forming) tap the hole size follows from the material displacement and is not computed here.',
      'Drills in the table are those of ASME B94.11M, up to 25 mm.',
    ],
    faq: [
      ['How do I calculate the percent of thread?', `percent = (D \u2212 drill) / (1.0825 P) \u00d7 100 with D the major diameter and P the pitch. For M10 with an 8.5 mm drill: (10 \u2212 8.5) / (1.0825 \u00d7 1.5) = ${esc(f1(a.pct))}.`],
      ['Why do two charts give different percentages for the same drill?', `They use different conventions. On the ISO / unified basis 100 % is a hole at D \u2212 1.0825 P; many tap charts take D \u2212 1.299 P. The 8.5 mm drill in M10 is ${esc(f1(a.pct))} on the first and ${esc(f1(a.pctOld))} on the second.`],
      ['What drill gives 75 % thread in M10?', `${f3(en.drillFor(10, 1.5, 75, en.BASES.older))} mm on the older 1.299 P basis (the 8.5 mm drill of the charts), ${f3(en.drillFor(10, 1.5, 75, en.BASES.unified))} mm on the ISO basis.`],
      ['Is 100 % thread the goal?', 'A hole at the basic minor diameter is the lower limit of the minor diameter in classes 6H and 2B (the H and B positions). A smaller hole leaves more than the full thread height of the basic profile and is outside the class; a larger one is allowed up to the maximum of the class.'],
      ['Does the calculator work for inch threads?', 'Yes: type 1/4-20, #10-32 or 1 1/8-7 and the drill in inches or as a designation (#7, Q, 7/16). Bare numbers mean millimetres for a metric thread and inches for an inch thread.'],
    ],
    related: 'See also the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a>, the <a href="/tools/tap-drill-size-chart/">UNC / UNF tap drill chart</a>, the <a href="/tools/drill-size-chart/">drill size chart</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> and the <a href="/tools/unified-inch-thread-chart/">unified inch thread chart</a>.',
    hub: '<a href="/tools/thread-percentage-calculator/"><strong>Thread percentage calculator</strong></a>: percent of full thread from the drill diameter, and the drill for a wanted percent, metric and inch, on the ISO and the older tap-chart convention.',
    teaser: { mark: '// Thread %', title: 'Thread percentage calculator', body: 'Percent of full thread from the drill, and the drill for 60, 75 or 80 percent, metric and inch.', cta: 'Open calculator →' },
  };
};

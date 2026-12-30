const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const [th, dr, mt, mr] = await Promise.all([
    import('../../tools/assets/thread.js'),
    import('../../tools/assets/drills.js'),
    import('../../tools/assets/metric-tap.js'),
    import('../../tools/assets/metric-tap-render.js'),
  ]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const T = th.createThread(rd('thread-metric.json'));
  const Dr = dr.createDrills(rd('drill-sizes.json'));
  const rows = mr.metricTapRows(T, Dr, '6H');
  const all = T.sizes.reduce((a, s) => a + T.pitches(s).length, 0);
  const m6 = mt.metricTap(T, Dr, 6, 1);
  const m8 = mt.metricTap(T, Dr, 8, 1.25);
  const m10 = mt.metricTap(T, Dr, 10, 1.5);
  const m12 = mt.metricTap(T, Dr, 12, 1.75);
  const m10_7 = mt.metricTap(T, Dr, 10, 1.5, '7H');
  const m10_6G = mt.metricTap(T, Dr, 10, 1.5, '6G');
  const metricOnly = (r) => r.list.filter((x) => x.g.names.some((n) => n.t === 'm')).map((x) => `${dr.fmtMm(x.g.mm)} mm`).join(', ');
  const f3 = (v) => v.toFixed(3);
  // the shop rule "drill = d - P": is it inside the 6H limits of every listed thread that the drill table reaches?
  let rule = 0, ruleIn = 0;
  for (const s of T.sizes) for (const P of T.pitches(s)) {
    const r = mt.metricTap(T, Dr, s.d, P);
    if (r.error || r.minor.min > 25) continue;
    rule += 1;
    const u = Math.round((s.d - P) * 1000);
    if (u >= Math.round(r.minor.min * 1000) && u <= Math.round(r.minor.max * 1000)) ruleIn += 1;
  }
  const fallback = rows.filter((r) => r.cls !== '6H').map((r) => r.cells[0]);
  const head = ['Thread', 'Pitch, mm', 'Minor D<sub>1</sub> min, mm', 'Minor D<sub>1</sub> max, mm', 'Class', 'Drills inside the limits'];

  return {
    name: 'Metric tap drill size chart',
    title: 'Metric Tap Drill Size Chart: M1 to M27 Drill Sizes',
    desc: 'Free metric tap drill chart from the ISO 965-1 limits: drills inside the minor-diameter limits of the 6H tapped hole for M1 to M27, thread engagement, other classes.',
    h1: 'Metric <strong>Tap Drill Chart</strong>',
    crumb: 'Metric tap drill chart',
    lead: 'Which drills fit inside the minor-diameter limits of an ISO metric tapped hole, computed from ISO 965-1:2013 for any internal class, with the share of full thread each drill leaves.',
    intro: `Type a thread (<strong>M10</strong>, <strong>M10x1.25</strong>, <strong>M8x1</strong>, or <strong>12 fine</strong>) and an internal tolerance class (6H unless you need another). The result lists the drills of the <a href="/tools/drill-size-chart/">drill size chart</a> whose diameter lies inside the minor-diameter limits D<sub>1</sub> of the tapped hole, how much of a full thread each one leaves, and the pitch and minor diameter limits of the internal thread. The table below gives the same for every ISO 262 thread whose hole reaches the 25 mm end of the drill table (M1 to M27), in class 6H.`,
    testFile: 'test/metric-tap.test.mjs',
    script: 'metric-tap-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('val', 'Thread', { value: 'M10', mode: 'text', hint: 'For example M10, M10x1.25, M8x1 or 12 fine. A size without a pitch lists all its ISO 262 pitches.' }), field('cls', 'Internal class', { value: '6H', mode: 'text', hint: 'For example 6H, 7H, 5H, 6G.' }))}
  </form>`,
    result: mr.renderMetricTap(T, Dr, 'M10', '6H'),
    sections: `
<h2>How the drills are chosen</h2>
<ul>
<li><strong>The limits.</strong> The minor diameter D<sub>1</sub> of a tapped hole must lie between the minimum and the maximum of its tolerance class (ISO 965-1:2013). In class 6H the minimum is the basic minor diameter d \u2212 1.0825 P and the width of the band is the tolerance T<sub>D1</sub> of grade 6. A drill is listed when its diameter is inside the band. The limits come from the same engine as the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>.</li>
<li><strong>Percent of full thread.</strong> Full thread on the ISO 68-1 basis means a hole at the basic minor diameter, d \u2212 1.0825 P, so percent = (d \u2212 drill) / (1.0825 P). Many tap charts use an older rule with 1.299 P, which gives lower percentages for the same drill; both figures are shown for every drill.</li>
<li><strong>The shop rule “drill = diameter \u2212 pitch”.</strong> It leaves 92 % of full thread on the 1.0825 P basis and 77 % on the older one, whatever the size. Checked against the limits computed here, that drill lies inside the class 6H band in ${ruleIn} of the ${rule} listed threads up to 25 mm.</li>
<li><strong>A drilled hole is not the thread.</strong> A drilled hole is usually a little larger than the drill, and the minor diameter of a tapped thread depends on the tap and the material. Use the list as a start and check the thread with a gauge.</li>
</ul>

<h2>Worked examples</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">M6, class 6H</th><td>minor diameter ${f3(m6.minor.min)} to ${f3(m6.minor.max)} mm; metric drills inside: ${esc(metricOnly(m6))}</td></tr>
<tr><th scope="row">M8, class 6H</th><td>minor diameter ${f3(m8.minor.min)} to ${f3(m8.minor.max)} mm; metric drills inside: ${esc(metricOnly(m8))}</td></tr>
<tr><th scope="row">M10, class 6H</th><td>minor diameter ${f3(m10.minor.min)} to ${f3(m10.minor.max)} mm; metric drills inside: ${esc(metricOnly(m10))}</td></tr>
<tr><th scope="row">M10, class 7H</th><td>minor diameter ${f3(m10_7.minor.min)} to ${f3(m10_7.minor.max)} mm; metric drills inside: ${esc(metricOnly(m10_7))}</td></tr>
<tr><th scope="row">M10, class 6G</th><td>minor diameter ${f3(m10_6G.minor.min)} to ${f3(m10_6G.minor.max)} mm (the G position raises the minimum by ${m10_6G.internal.EI} \u00b5m); metric drills inside: ${esc(metricOnly(m10_6G))}</td></tr>
<tr><th scope="row">M12, class 6H</th><td>minor diameter ${f3(m12.minor.min)} to ${f3(m12.minor.max)} mm; metric drills inside: ${esc(metricOnly(m12))}</td></tr>
</tbody></table></div>

<h2>Tap drills for ISO metric threads, class 6H</h2>
${table(head, rows.map((r) => r.cells))}`,
    checks: [
      `The limits are not copied from a tap chart. They are the minor-diameter limits D<sub>1</sub> of class 6H computed by the ISO 965-1:2013 engine of the metric thread calculator (basic profile of ISO 68-1, tolerances of ISO 965-1 Tables 1 and 2), for ${all} thread sizes and pitches of ISO 262. The drill diameters are those of ASME B94.11M; a drill is listed when its diameter in micrometres is inside the limits, with no rounding tolerance.`,
      `Where ISO 965-1:2013 prints no grade 6 tolerance for the pitch (a dash), the finer class 5H is used and the table says so: ${fallback.length ? fallback.join(', ') : 'none in this table'}. Threads whose minimum minor diameter is above 25 mm (from M30 up) are not in the table; the finder gives their limits and states that the drill table ends at 25 mm.`,
      `The shop rule “drill = diameter \u2212 pitch” was tested against the computed limits: it lies inside the 6H band in ${ruleIn} of the ${rule} threads of the table. The tests are in <code>test/metric-tap.test.mjs</code>.`,
    ],
    limits: [
      'ISO metric threads of ISO 262 only (M1 to M100, coarse and the fine pitches of the selected series). Inch threads are on the <a href="/tools/tap-drill-size-chart/">UNC / UNF tap drill chart</a>.',
      'The hole before tapping for a <em>rolled</em> (forming) tap is different: it follows from the material displacement and is not covered here. The list is for cutting taps.',
      'Drilled holes before coating or plating. The length of engagement, the tap tolerance and the material are not covered; a gauge decides.',
      'Drills up to 25 mm only (the end of the drill table). Larger holes are bored or reamed; the finder still gives the D<sub>1</sub> limits.',
    ],
    faq: [
      ['What is the tap drill size for M6?', `For the coarse M6 (pitch 1 mm) in class 6H the minor diameter must be ${f3(m6.minor.min)} to ${f3(m6.minor.max)} mm. The metric drills inside are ${esc(metricOnly(m6))}.`],
      ['What is the tap drill size for M8?', `For the coarse M8 (pitch 1.25 mm) in class 6H the minor diameter is ${f3(m8.minor.min)} to ${f3(m8.minor.max)} mm. The metric drills inside are ${esc(metricOnly(m8))}.`],
      ['What is the tap drill size for M10?', `For the coarse M10 (pitch 1.5 mm) in class 6H the minor diameter is ${f3(m10.minor.min)} to ${f3(m10.minor.max)} mm. The metric drills inside are ${esc(metricOnly(m10))}.`],
      ['What is the tap drill size for M12?', `For the coarse M12 (pitch 1.75 mm) in class 6H the minor diameter is ${f3(m12.minor.min)} to ${f3(m12.minor.max)} mm. The metric drills inside are ${esc(metricOnly(m12))}.`],
      ['Is diameter minus pitch the right tap drill?', `It is a good rule: the drill (diameter \u2212 pitch) lies inside the class 6H limits in ${ruleIn} of the ${rule} threads of the table. It leaves 92 % of full thread on the ISO basis, 77 % on the older 1.299 P basis.`],
      ['What does 75 % thread mean?', 'It is the share of the full thread height left in the hole. Many tap charts quote 75 % with the older 1.299 P convention; on the ISO basis (1.0825 P) the same drill leaves a higher figure. Both are shown for each drill.'],
      ['Where do these numbers come from?', 'The limits from ISO 965-1:2013 (with the ISO 68-1 basic profile and the sizes of ISO 262), computed; the drill diameters from ASME B94.11M.'],
    ],
    related: 'See also the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>, the <a href="/tools/tap-drill-size-chart/">UNC / UNF tap drill chart</a>, the <a href="/tools/thread-percentage-calculator/">thread percentage calculator</a>, the <a href="/tools/drill-size-chart/">drill size chart</a> and the <a href="/tools/thread-measuring-wires-calculator/">thread measuring wires calculator</a>.',
    hub: '<a href="/tools/metric-tap-drill-chart/"><strong>Metric tap drill chart</strong></a>: drills inside the ISO 965-1 minor-diameter limits of M1 to M27 tapped holes, any internal class, with the share of full thread.',
    teaser: { mark: '// Tap drills', title: 'Metric tap drill chart', body: 'Drills inside the ISO 965-1 minor-diameter limits of tapped metric holes, any class.', cta: 'Open chart →' },
  };
};

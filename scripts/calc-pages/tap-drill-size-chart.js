const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const [t, lim, dr, tap] = await Promise.all([
    import('../../tools/assets/inch-threads.js'),
    import('../../tools/assets/inch-limits.js'),
    import('../../tools/assets/drills.js'),
    import('../../tools/assets/tap-drill.js'),
  ]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const T = t.createInchThreads(rd('inch-threads.json'));
  const Ldata = rd('inch-thread-limits.json');
  const L = lim.createInchLimits(Ldata);
  const Dr = dr.createDrills(rd('drill-sizes.json'));
  const head = ['Size', 'Threads per inch', 'Major D, in', 'Minor min, in', 'Minor max 2B, in', 'Minor max 3B, in', 'Drills inside the 2B limits'];
  const at = (name, n) => T.rows.find((r) => r.name === name && r.n === n);
  const q = at('1/4', 20), f10 = at('#10', 32);
  const tq = lim.tapDrills(L, Dr, q.d, q.n), tf = lim.tapDrills(L, Dr, f10.d, f10.n);
  const names = (x) => x.list.map((y) => y.g.names.map(dr.label).join(' = ')).join(', ');
  const rowQ = L.get(q.d, q.n);
  const e2 = L.ext(rowQ, '2A'), e1 = L.ext(rowQ, '1A'), e3 = L.ext(rowQ, '3A'), i2 = L.int(rowQ, '2B');
  const seven = tq.list.find((x) => x.g.names.some((n) => n.t === 'n' && n.name === '7'));
  const nrows = L.rows.length;
  const nvals = L.rows.reduce((a, r) => a + Object.values(r.e).length * 6 + Object.values(r.i).length * 6, 0);

  return {
    name: 'Tap drill size chart (UNC, UNF)',
    title: 'UNC UNF Tap Drill Size Chart and Thread Class Limits',
    desc: 'Free UNC, UNF and UNEF tap drill chart: drills inside the minor-diameter limits, thread engagement, and the 1A to 3B limits of size from ASME B1.1.',
    h1: 'UNC / UNF <strong>Tap Drill Chart</strong>',
    crumb: 'UNC UNF tap drill chart',
    lead: 'Which drills fit inside the minor-diameter limits of a tapped unified inch thread, with the limits of size of classes 1A to 3B, from ASME B1.1.',
    intro: `Type a thread (<strong>1/4-20</strong>, <strong>#10-32</strong>, <strong>1 1/8-7</strong>, <strong>1/2 UNC</strong>). The result lists the drills of the <a href="/tools/drill-size-chart/">drill size chart</a> whose diameter lies inside the printed minor-diameter limits of the internal thread, how much of a full thread each one leaves, and the limits of size of the classes 1A, 2A, 3A, 1B, 2B and 3B. The tables below give the same for every UNC, UNF and UNEF size.`,
    testFile: 'test/inch-limits.test.mjs',
    script: 'tap-drill-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('val', 'Thread', { value: '1/4-20', mode: 'text', hint: 'For example 1/4-20, #10-32, 1 1/8-7, 1/2 UNC or just 9/16 to list its pitches.' }))}
  </form>`,
    result: tap.renderTap(T, L, Dr, '1/4-20'),
    sections: `
<h2>How the drills are chosen</h2>
<ul>
<li><strong>The limits.</strong> The minor diameter of a tapped hole must lie between the minimum and the maximum printed for the thread (Table 3A of ASME B1.1). The minimum is the same for classes 1B, 2B and 3B; the maximum of class 3B is smaller. A drill is listed when its diameter is inside these limits.</li>
<li><strong>Percent of full thread.</strong> The finder gives two figures for each drill. Full thread on the unified basis means a hole at the basic minor diameter, D \u2212 1.0825 P, and percent = (D \u2212 drill) / (1.0825 P). Many tap charts use the older rule with 1.299 P, which gives lower percentages for the same drill, so the same drill is called 90 % in one place and 75 % in another. The 1/4-20 example: ${seven ? `#7 (${t.fmt4(seven.g.in)} in) is ${Math.round(seven.pct)} % on the 1.0825 P basis and ${Math.round(seven.pctOld)} % on the 1.299 P basis.` : 'see the finder above.'}</li>
<li><strong>A drilled hole is not the thread.</strong> A drilled hole is usually a little larger than the drill, and the minor diameter of a tapped thread depends on the tap and the material. Use the list as a start and check the thread with a gauge.</li>
</ul>

<h2>Worked examples</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">1/4-20 UNC, class 2B</th><td>minor diameter ${lim.fMinor(tq.range.minmin, '2B')} to ${lim.fMinor(tq.range.minmax, '2B')} in; drills inside: ${esc(names(tq))}</td></tr>
<tr><th scope="row">#10-32 UNF, class 2B</th><td>minor diameter ${lim.fMinor(tf.range.minmin, '2B')} to ${lim.fMinor(tf.range.minmax, '2B')} in; drills inside: ${esc(names(tf))}</td></tr>
<tr><th scope="row">1/4-20 UNC pitch tolerance</th><td>${t.fmt4(e1.tol)} in (1A), ${t.fmt4(e2.tol)} in (2A), ${t.fmt4(e3.tol)} in (3A); internal ${t.fmt4(L.int(rowQ, '1B').tol)} in (1B), ${t.fmt4(i2.tol)} in (2B), ${t.fmt4(L.int(rowQ, '3B').tol)} in (3B)</td></tr>
<tr><th scope="row">1/4-20 UNC allowance</th><td>${t.fmt4(e2.allow)} in for classes 1A and 2A, zero for 3A (the major diameter maximum is ${t.fmt4(e2.majmax)} in for 1A and 2A, ${t.fmt4(e3.majmax)} in for 3A)</td></tr>
</tbody></table></div>

<h2>UNC coarse series</h2>
${table(head, tap.tapRows(T, L, Dr, 'UNC'))}

<h2>UNF fine series</h2>
${table(head, tap.tapRows(T, L, Dr, 'UNF'))}

<h2>UNEF extra-fine series</h2>
${table(head, tap.tapRows(T, L, Dr, 'UNEF'))}`,
    checks: [
      `The limits of size are the printed values of Table 3A of ASME B1.1-1989 for ${nrows} threads of the standard series, not recalculated. The standard itself says (General Note b) that in a number of cases the printed minimum pitch diameters do not agree with the pitch-diameter increments of its Table 19; the printed values have been in effect since the 1949 edition and the committee decided not to change them. The formulas of Section 5.8 therefore reproduce the printed pitch-diameter limits only to within 0.0001 in in about one row in four.`,
      `Each value was read from the scanned table five times by OCR at three resolutions, and a value was taken only when at least two resolutions agreed, or when the single reading matched the formula of the standard. All ${nvals.toLocaleString('en-US')} published values were then tested against arithmetic identities of the table: pitch maximum \u2212 minimum = tolerance, allowance + major maximum = nominal diameter, external pitch maximum = basic pitch diameter \u2212 allowance, internal pitch minimum = basic pitch diameter, internal major minimum = nominal diameter, minor minimum = basic minor diameter. 37 cells that failed a test or were read inconsistently were settled on the page image; 11 complete rows (all six classes) were also transcribed from the page images as a separate test sample.`,
      'One printed value is wrong in the standard and is not copied: the class 2B minor-diameter maximum of 5/8-32 UN is printed as 0.590, below the printed minimum of 0.591; the 3B row and the neighbouring rows give 0.599, which is used here.',
      'The minor-diameter maximum of internal threads has no formula in the standard that reproduces it, so these values were additionally checked for smoothness against the neighbouring sizes of the same pitch.',
      'The tap drill list is computed from the limits and the drill diameters of the <a href="/tools/drill-size-chart/">drill size chart</a>; the percentages follow the two formulas given above. The tests are in <code>test/inch-limits.test.mjs</code>.',
    ],
    limits: [
      `Standard series only (UNC, UNF, UNEF and the constant-pitch series, ${nrows} sizes listed in Table 3A). The 4-UN sizes from 2 5/8 in up, and the special (UNS) combinations, are not on this page.`,
      'The UNR minor diameter of external threads (a reference column of the standard) is not listed; the <a href="/tools/unified-inch-thread-chart/">unified inch thread chart</a> gives the design minor diameter d<sub>3</sub>.',
      'Limits before plating or coating. For class 2A threads with an additive finish the standard allows the maximum major and pitch diameters after coating to equal the basic sizes (the class 3A maxima; note 2 of the table). Length of engagement and gauging are not covered.',
      'Inch threads only; for ISO metric threads use the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a> and the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>.',
    ],
    faq: [
      ['What is the tap drill size for 1/4-20?', `The minor diameter of a 1/4-20 UNC tapped hole is ${lim.fMinor(tq.range.minmin, '2B')} to ${lim.fMinor(tq.range.minmax, '2B')} in (class 2B). The drills of the table inside these limits are ${esc(names(tq))}.`],
      ['What is the tap drill size for #10-32?', `${t.fmt4(f10.d)} in nominal diameter, 32 threads per inch (UNF): minor diameter ${lim.fMinor(tf.range.minmin, '2B')} to ${lim.fMinor(tf.range.minmax, '2B')} in (2B). Drills inside the limits: ${esc(names(tf))}.`],
      ['What is the difference between class 2B and 3B?', `Class 3B has the tighter limits: a smaller pitch-diameter tolerance (for 1/4-20: ${t.fmt4(i2.tol)} in for 2B, ${t.fmt4(L.int(rowQ, '3B').tol)} in for 3B) and a smaller maximum minor diameter. Class 3A has no allowance on the screw; 2A and 1A have one.`],
      ['What does 75 % thread mean?', 'It is the share of the full thread height left in the hole. Tap charts quote 75 % with the older 1.299 P convention; on the unified basis (1.0825 P) the same drill leaves a higher figure. Both are shown for each drill.'],
      ['Where do these numbers come from?', 'From ASME B1.1-1989, Unified Inch Screw Threads (UN and UNR Thread Form), Table 3A, and the drill diameters of ASME B94.11M.'],
    ],
    related: 'Every size has its own page, listed on the <a href="/tools/unified-inch-thread-chart/#sizes">unified inch thread chart</a>. See also the <a href="/tools/unified-inch-thread-chart/">unified inch thread chart</a>, the <a href="/tools/drill-size-chart/">drill size chart</a>, the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a>, the <a href="/tools/thread-percentage-calculator/">thread percentage calculator</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> and the <a href="/tools/inch-fraction-to-mm-chart/">fraction to decimal to mm chart</a>.',
    hub: '<a href="/tools/tap-drill-size-chart/"><strong>UNC / UNF tap drill chart</strong></a>: drills inside the minor-diameter limits and the 1A to 3B limits of size of the unified inch threads (ASME B1.1), with a finder.',
    teaser: { mark: '// Tap drills', title: 'UNC / UNF tap drill chart', body: 'Drills inside the minor-diameter limits and the class 1A to 3B limits of size of unified inch threads.', cta: 'Open chart →' },
  };
};

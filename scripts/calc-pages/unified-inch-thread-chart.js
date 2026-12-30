const fs = require('fs');
const path = require('path');

const { inchName, inchSlug } = require('../inch-slug.js');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const t = await import('../../tools/assets/inch-threads.js');
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'inch-threads.json'), 'utf8'));
  const T = t.createInchThreads(data);
  const rowsOf = (s) => T.bySeries(s).map((r) => [esc(r.name), esc(t.tpiText(r.n)), t.fmt4(r.d), t.fmt4(r.d2), t.fmt4(r.d3), t.fmt4(r.D1), t.fmtLead(r.lead), t.fmtArea(r.As)]);
  const head = ['Size', 'Threads per inch', 'Major D, in', 'Pitch d<sub>2</sub>, in', 'UNR minor d<sub>3</sub>, in', 'Internal minor D<sub>1</sub>, in', 'Lead angle', 'Stress area, sq in'];
  const at = (name, n) => T.rows.find((r) => r.name === name && r.n === n);
  const q = at('1/4', 20), q28 = at('1/4', 28), n10 = at('#10', 24), n10f = at('#10', 32), h = at('1/2', 13);
  const sizeLink = (d) => `<a href="/tools/inch-threads/${inchSlug(d)}/">${esc(inchName(d))}${inchName(d).startsWith('#') ? '' : ' in'}</a>`;
  const sz = T.sizes();
  const sizeLinks = `<p><strong>Number sizes:</strong> ${sz.filter((d) => inchName(d).startsWith('#')).map(sizeLink).join(' · ')}</p>\n<p><strong>Up to 1 in:</strong> ${sz.filter((d) => !inchName(d).startsWith('#') && d <= 1).map(sizeLink).join(' · ')}</p>\n<p><strong>Over 1 in:</strong> ${sz.filter((d) => d > 1).map(sizeLink).join(' · ')}</p>`;
  const counts = Object.fromEntries(t.SERIES.map((s) => [s, T.bySeries(s).length]));

  return {
    name: 'Unified inch thread chart',
    title: 'UNC UNF Thread Chart: Unified Inch Thread Sizes',
    desc: 'Free UNC, UNF and UNEF thread chart: major, pitch and minor diameters, lead angle and stress area of every standard unified inch thread, #0 to 6 in.',
    h1: 'UNC / UNF <strong>Thread Chart</strong>',
    crumb: 'UNC UNF thread chart',
    lead: 'Basic dimensions of the unified inch threads: coarse (UNC), fine (UNF), extra fine (UNEF) and the constant-pitch series, from ASME B1.1.',
    intro: `Type a thread (<strong>1/4-20</strong>, <strong>#10-32</strong>, <strong>1 1/8-7</strong>, <strong>1/2 UNC</strong>) to get its major diameter, pitch diameter, the minor diameter of the internal thread, the design minor diameter of the UNR external thread, the lead angle and the tensile stress area. The full tables below list all ${counts.UNC} UNC, ${counts.UNF} UNF and ${counts.UNEF} UNEF sizes. The finder also knows the constant-pitch series (4, 6, 8, 12, 16, 20, 28 and 32 threads per inch), ${T.rows.length} thread sizes in all. The dimensions are the basic sizes of ASME B1.1-1989 (Tables 8 to 18).`,
    testFile: 'test/inch-threads.test.mjs',
    script: 'inch-threads-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('val', 'Thread', { value: '1/4-20', mode: 'text', hint: 'For example 1/4-20, #10-32, 1 1/8-7, 1/2 UNC or just 9/16 to list its pitches.' }))}
  </form>`,
    result: t.renderInch(T, '1/4-20'),
    sections: `
<h2>How to read a unified thread</h2>
<ul>
<li><strong>Designation.</strong> <code>1/4-20 UNC</code> is a 1/4 in nominal diameter with 20 threads per inch in the coarse series. Number sizes are written <code>#10-24 UNC</code>. A class letter and number follow in a drawing (<code>1/4-20 UNC-2A</code>); this page gives the basic sizes, before any class tolerance.</li>
<li><strong>UN and UNR.</strong> UN and UNR threads have the same form. The root of a UNR external thread is rounded, so its design minor diameter d<sub>3</sub> is smaller than the flat-root minor diameter; internal threads have no UNR variant (the standard's tables give D<sub>1</sub> for both).</li>
<li><strong>Series.</strong> UNC (coarse), UNF (fine) and UNEF (extra fine) give one or two pitches per size. The constant-pitch series keep the same pitch over a range of diameters: for example 1/4-20 is both UNC and 20-UN.</li>
</ul>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">1/4-20 UNC</th><td>major ${t.fmt4(q.d)} in, pitch ${t.fmt4(q.d2)} in, internal minor ${t.fmt4(q.D1)} in, lead angle ${t.fmtLead(q.lead)}</td></tr>
<tr><th scope="row">1/4-28 UNF</th><td>major ${t.fmt4(q28.d)} in, pitch ${t.fmt4(q28.d2)} in, internal minor ${t.fmt4(q28.D1)} in, lead angle ${t.fmtLead(q28.lead)}</td></tr>
<tr><th scope="row">#10-24 UNC</th><td>major ${t.fmt4(n10.d)} in, pitch ${t.fmt4(n10.d2)} in, internal minor ${t.fmt4(n10.D1)} in</td></tr>
<tr><th scope="row">#10-32 UNF</th><td>major ${t.fmt4(n10f.d)} in, pitch ${t.fmt4(n10f.d2)} in, internal minor ${t.fmt4(n10f.D1)} in</td></tr>
<tr><th scope="row">1/2-13 UNC</th><td>major ${t.fmt4(h.d)} in, pitch ${t.fmt4(h.d2)} in, internal minor ${t.fmt4(h.D1)} in, stress area ${t.fmtArea(h.As)} sq in</td></tr>
</tbody></table></div>

<h2>UNC coarse series</h2>
${table(head, rowsOf('UNC'))}

<h2>UNF fine series</h2>
${table(head, rowsOf('UNF'))}

<h2>UNEF extra-fine series</h2>
${table(head, rowsOf('UNEF'))}

<h2 id="sizes">A page for every size</h2>
<p>Each of the ${T.sizes().length} standard nominal sizes has its own page with the basic dimensions of all its pitches, the tap drills and the printed class limits.</p>
${sizeLinks}`,
    checks: [
      `The ${T.rows.length} thread sizes (which diameter goes with which pitch in each series) and the printed values of Tables 8 to 18 of ASME B1.1-1989 were read from the standard and compared by machine with the formulas used here: pitch diameter, basic minor diameter and the UNR design minor diameter agree in every cell that could be read (about 1,150 cells in 394 rows), after two independent readings of the page images. Several pages were also compared with the page image by eye.`,
      'Five printed values of the UNR design minor diameter (a reference column) are out of line with the rows above and below them and with the formula: 3/4-16 UNF (printed 0.6763, here 0.6755), 1-12 UNF (0.9001, here 0.9008), 1 5/8-6 (1.4271, here 1.4266), 1 1/8-8 (0.9792, here 0.9762) and 1 5/8-8 (1.4806, here 1.4762). They look like misprints in the standard and are not copied.',
      'The UNR design minor diameter follows the rule of the standard\u2019s tables: the internal minor diameter D<sub>1</sub> rounded to four decimals minus 0.10825 times the pitch. Rounding is half up at the fourth decimal.',
      'The tensile stress area is calculated with the formula of the standard (0.7854 (D \u2212 0.9743 P)\u00b2). It agrees with the printed value to within one unit of the printed last digit; the standard prints three or four significant digits.',
      'The finder and the tables are tested for designations (1/4-20, #10-32, 1-8 against #1-64, decimals), unknown sizes and rounding ties (<code>test/inch-threads.test.mjs</code>).',
    ],
    limits: [
      'Basic (nominal) dimensions only. Allowances, tolerances and limits of size of the classes 1A, 2A, 3A, 1B, 2B and 3B, and the tap drills, are on the <a href="/tools/tap-drill-size-chart/">tap drill chart</a>.',
      'Standard series only (sizes #0 to 6 in). Special (UNS) combinations are not included.',
      'Inch threads only; for ISO metric threads use the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>.',
    ],
    faq: [
      ['What is the pitch diameter of a 1/4-20 UNC thread?', `${t.fmt4(q.d2)} in (basic). The major diameter is ${t.fmt4(q.d)} in and the basic minor diameter of the internal thread is ${t.fmt4(q.D1)} in.`],
      ['What is the difference between UNC and UNF?', `UNC has fewer, coarser threads per inch (1/4 in: 20), UNF has more and finer threads (1/4 in: 28). The same nominal diameter in UNF has a smaller pitch diameter and a shorter lead.`],
      ['What does UNR mean?', 'UNR is the UN thread form with a rounded root on the external thread, which reduces stress concentration. The dimensions of the mating internal thread are the same.'],
      ['What is a #10-24 thread?', `A number size 10 screw: 0.190 in nominal diameter, 24 threads per inch (UNC). Its basic pitch diameter is ${t.fmt4(n10.d2)} in. #10-32 is the fine-pitch version.`],
      ['Where do these numbers come from?', 'From ASME B1.1-1989, Unified Inch Screw Threads (UN and UNR Thread Form). The sizes are the basic dimensions of Tables 8 to 18.'],
    ],
    related: 'See also the <a href="/tools/tap-drill-size-chart/">tap drill chart with class limits</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>, the <a href="/tools/drill-size-chart/">drill size chart</a>, the <a href="/tools/inch-fraction-to-mm-chart/">fraction to decimal to mm chart</a> and the <a href="/tools/thread-measuring-wires-calculator/">thread measuring wires calculator</a>.',
    hub: '<a href="/tools/unified-inch-thread-chart/"><strong>UNC / UNF thread chart</strong></a>: major, pitch and minor diameters, lead angle and stress area of the standard unified inch threads (ASME B1.1), with a finder.',
    teaser: { mark: '// Inch threads', title: 'UNC / UNF thread chart', body: 'Major, pitch and minor diameters of UNC, UNF and UNEF threads, with a finder.', cta: 'Open chart →' },
  };
};

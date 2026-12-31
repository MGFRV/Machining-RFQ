const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [cl, isoMod] = await Promise.all([import('../../tools/assets/clearance.js'), import('../../tools/assets/iso286.js')]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const data = rd('iso273-clearance-holes.json');
  const C = cl.createClearance(data, isoMod.createIso286(rd('iso286.json')));
  const m8 = C.find('M8'), m10 = C.find('M10'), m12 = C.find('M12'), m6 = C.find('M6');
  const [f8, md8, c8] = m8.series;
  const n = (v, k = 2) => esc(Number(v).toFixed(k));
  return {
    name: 'Clearance hole size chart (ISO 273)',
    title: 'Clearance Hole Size Chart: ISO 273 Bolt Hole Diameters, M1 to M64',
    desc: 'What drill for a bolt to pass through: ISO 273 clearance hole diameters of the fine, medium and coarse series for M1 to M64, the limits of each hole, and the position tolerance the clearance leaves for a bolted joint.',
    h1: 'Clearance <strong>Hole</strong> Size Chart',
    crumb: 'Clearance hole size chart',
    lead: 'The diameter of the hole a bolt or screw passes through, from ISO 273: fine, medium and coarse series for M1 to M64, with the limits of the hole and the position tolerance the clearance leaves.',
    intro: `Enter the thread of the bolt (<strong>M8</strong>, <strong>10</strong>, <strong>M12</strong>) for the clearance hole in the part that the bolt passes through. ISO 273 gives three series: <strong>fine</strong>, <strong>medium</strong> and <strong>coarse</strong>. For M8 they are ${esc(String(f8.H))}, ${esc(String(md8.H))} and ${esc(String(c8.H))} mm. The page also shows the limits of each hole and how much position tolerance the clearance leaves for the holes. For the hole that is tapped for the thread, use the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a>. Nothing is sent anywhere: the look-up runs in your browser.`,
    testFile: 'test/clearance.test.mjs',
    script: 'clearance-page.js',
    rfq: 'Need drilled or tapped parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(field('val', 'Thread of the bolt or screw', { value: 'M8', mode: 'text', hint: '1 to 64, for example M8 or 8.' }))}</form>`,
    result: cl.renderClearance(m8),
    sections: `
<h2>Chart of all sizes (ISO 273)</h2>
<p>Diameter of the clearance hole in millimetres, by the thread of the bolt or screw. The tolerance class of the hole is H12 for the fine series, H13 for the medium and H14 for the coarse.</p>
${cl.renderClearanceChart(data.rows)}

<h2>Which series to choose</h2>
<p>The medium series is the usual choice for general work. The <strong>fine</strong> series gives the bolt less play: it suits parts that must stay close to their position, such as a flange located by the bolts alone, and holes that are drilled and reamed to a tight position. The <strong>coarse</strong> series makes assembly easy when the holes in the two parts will not line up exactly, as in welded or flame-cut work, or when many holes must match at once. The standard leaves the choice to the user; the larger the hole, the smaller the contact under the head, so with the coarse series a washer is normally used.</p>

<h2>How much position tolerance the clearance leaves</h2>
<p>A clearance hole is bigger than the bolt, and that difference is what the holes of the two parts can be out of position by before the bolt no longer goes in. With the hole at its smallest size H (the lower limit of its tolerance class) and the bolt at its largest size d:</p>
<ul>
<li><strong>Floating fastener</strong>, a bolt and nut through clearance holes in both parts. The holes can be off in opposite directions, each by half of its tolerance zone, so each hole gets a position tolerance of <strong>T = H \u2212 d</strong> (a diameter).</li>
<li><strong>Fixed fastener</strong>, a screw in a tapped hole of one part and through a clearance hole in the other. The screw sits in the thread, so only the radial clearance (H \u2212 d)/2 is available to share between the two parts: <strong>T = (H \u2212 d)/2</strong> for each part.</li>
</ul>
<p>Example for M8, medium series: H = ${esc(String(md8.H))} mm, d = 8 mm. A bolt and nut: T = ${n(md8.floating)} mm for each hole. A screw into a tapped hole: T = ${n(md8.fixed)} mm for each part. With the fine series (H = ${esc(String(f8.H))} mm) these shrink to ${n(f8.floating)} and ${n(f8.fixed)} mm; with the coarse series (H = ${esc(String(c8.H))} mm) they grow to ${n(c8.floating)} and ${n(c8.fixed)} mm. These are the largest values; a drawing often takes a smaller round number. To check a drilled hole against such a tolerance, use the <a href="/tools/true-position-calculator/">true position calculator</a>, and for a pattern of holes the <a href="/tools/bolt-circle-calculator/">bolt circle calculator</a>.</p>

<h2>Where tables disagree: M12, M14 and M16</h2>
<p>For M12, M14 and M16 the medium and coarse values of ISO 273 are <strong>${esc(String(m12.series[1].H))} and ${esc(String(m12.series[2].H))} mm for M12</strong> (and 15.5 and 16.5 for M14, 17.5 and 18.5 for M16). Some national tables print the rounder numbers 14 and 15 mm for M12 (16 and 17 for M14, 18 and 19 for M16) as the main values and give the ISO ones only in brackets as not recommended. If a drawing or a drill chart says 14 mm for an M12 bolt, it follows that older table and the hole is 0.5 mm larger than the ISO medium hole. This chart follows ISO 273.</p>`,
    checks: [
      'All 28 sizes of the three series (M1 to M64, 84 values) were compared line by line with an independent printed table of DIN EN 20273, the European edition of ISO 273, and with a national standard table of through holes for fasteners: all values agree. Only for M12, M14 and M16 does the national table print other main values, and it lists the ISO values in brackets (see above).',
      'The limits of each hole are the lower limit H and the upper limit H + IT12, IT13 or IT14 of the hole size, from the ISO 286 engine of this site; for M8, medium: 9.000 to 9.220 mm. The position tolerances are computed from the same numbers.',
      'In every size and every series the hole is larger than the thread, and the three series grow in order; the tests check both for every row.',
    ],
    limits: [
      'The text of ISO 273 itself was not read: the values come from the European edition as printed in other tables, which agree. The tolerance classes H12, H13 and H14 are those of the national standard table; check them against ISO 273 if you must quote it.',
      'The table covers M1 to M64. Larger holes, counterbores for screw heads, countersinks and holes for rivets are other tables and are not on this page.',
      'The position tolerances are the largest values the clearance allows with the bolt at its largest size (the nominal diameter) and the hole at its smallest; they do not allow for the slope of the holes through thick parts, for a bolt that is bent, or for the head seating.',
    ],
    faq: [
      ['What size hole for an M8 bolt?', `The ISO 273 medium series gives ${esc(String(md8.H))} mm. The fine series is ${esc(String(f8.H))} mm and the coarse series ${esc(String(c8.H))} mm.`],
      ['What drill size for an M6 clearance hole?', `${esc(String(m6.series[1].H))} mm in the medium series, ${esc(String(m6.series[0].H))} mm fine and ${esc(String(m6.series[2].H))} mm coarse. The drill for the tapped hole is another number: see the metric tap drill chart.`],
      ['What is the clearance hole for M10?', `${esc(String(m10.series[1].H))} mm medium, ${esc(String(m10.series[0].H))} mm fine, ${esc(String(m10.series[2].H))} mm coarse.`],
      ['Is the clearance hole 13 mm or 14 mm for M12?', `In ISO 273 the medium hole for M12 is ${esc(String(m12.series[1].H))} mm; 13 mm is the fine series and ${esc(String(m12.series[2].H))} mm the coarse. A national table that prints 14 mm gives a hole 0.5 mm larger.`],
      ['What is the difference between the fine, medium and coarse series?', 'The size of the hole above the bolt: for M8 the hole is 0.4, 1 or 2 mm larger than the bolt. A larger hole is easier to assemble and allows more error in the position of the holes; a smaller one holds the part closer to its place.'],
      ['What is a floating and a fixed fastener?', 'A floating fastener is a bolt with a nut that passes through clearance holes in all the parts, so each part has the same room. A fixed fastener is a screw threaded into one part (or a stud pressed into it) and passing through the others, so the room is shared with the part that holds the thread.'],
    ],
    related: 'See also the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a>, the <a href="/tools/hex-bolt-dimensions/">hex bolt dimensions</a>, the <a href="/tools/socket-head-cap-screw-dimensions/">socket head cap screw dimensions</a> and the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>.',
    hub: '<a href="/tools/clearance-hole-size-chart/"><strong>Clearance hole size chart</strong></a>: the ISO 273 hole a bolt passes through, fine, medium and coarse, M1 to M64.',
    teaser: { mark: '// Holes', title: 'Clearance hole size chart', body: 'ISO 273 fine, medium and coarse holes for M1 to M64, with limits and position tolerance.', cta: 'Open the chart →' },
  };
};

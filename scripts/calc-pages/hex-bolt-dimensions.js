const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [fa, fr] = await Promise.all([import('../../tools/assets/fasteners.js'), import('../../tools/assets/fasteners-render.js')]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'iso4014-bolts.json'), 'utf8'));
  const F = fa.createFamily(data, 'bolt');
  const r10 = F.find('M10').row, r12 = F.find('M12').row, r8 = F.find('M8').row, r30 = F.find('M30').row;
  const f = (v, n = 2) => v.toFixed(n);
  return {
    name: 'Hex bolt dimensions (ISO 4014)',
    title: 'Hex Bolt Dimensions Chart: ISO 4014 Head, Width Across Flats and Thread Length',
    desc: 'Metric hex head bolt dimensions from ISO 4014 (product grades A and B), M1.6 to M64: width across flats, head height, across corners, bearing face, shank and thread length b, with limits. Look up one thread or read the chart.',
    h1: 'Hex <strong>Bolt</strong> Dimensions',
    crumb: 'Hex bolt dimensions',
    lead: 'Width across flats, head height, width across corners, bearing face, shank and thread length of metric hex head bolts from ISO 4014, with the limits of every dimension.',
    intro: `Enter a thread (<strong>M10</strong>, <strong>M12</strong>, <strong>16</strong>) for the dimensions of a hex head bolt, or read the chart below. ISO 4014 covers the threads of preferred use <strong>M1.6 to M64</strong>; product grade A applies up to M24 for lengths up to 10 d or 150 mm (the smaller), grade B above that. Nothing is sent anywhere: the look-up runs in your browser.`,
    testFile: 'test/fasteners.test.mjs',
    script: 'bolts-page.js',
    rfq: 'Need bolts or machined parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(field('val', 'Thread', { value: 'M10', mode: 'text', hint: 'M1.6 to M64, for example M10 or 10. The pitch is the coarse pitch of ISO 262.' }))}</form>`,
    result: fr.renderLookup(F.find('M10'), 'Hexagon head bolt ISO 4014'),
    sections: `
<h2>Chart of all sizes (ISO 4014, product grade B values)</h2>
<p>Millimetres. s is the width across flats (maximum = nominal), e the width across corners, k the head height, dw the bearing face, b the reference thread length for bolts of length up to 125 mm, up to 200 mm and over 200 mm. The chart gives the limits of grade B; grade A (M1.6 to M24) has slightly tighter limits and is in the look-up above. Sizes M36 and larger have no thread length for short bolts, because the bolts of those sizes are not made that short in the standard.</p>
${fr.renderChart('bolt', data.rows)}

<h2>Relations in the table</h2>
<ul>
<li><strong>Width across corners.</strong> e<sub>min</sub> = 1.13 s<sub>min</sub> in both product grades: M10 grade B, ${esc(f(r10.sminB))} \u00d7 1.13 = ${esc(f(r10.sminB * 1.13))} mm against ${esc(f(r10.eminB))} mm in the table.</li>
<li><strong>Wrenching height.</strong> k<sub>w,min</sub> = 0.7 k<sub>min</sub>: M12 grade B, ${esc(f(r12.kBmin))} \u00d7 0.7 = ${esc(f(r12.kBmin * 0.7))} mm against ${esc(f(r12.kwB))} mm. The head height has symmetric limits around the nominal value, wider for grade B.</li>
<li><strong>Thread length.</strong> The reference thread length b is 2 d + 6 mm for bolts up to 125 mm long, 2 d + 12 mm up to 200 mm and 2 d + 25 mm above: M10 gives ${esc(String(r10.b1))}, ${esc(String(r10.b2))} and ${esc(String(r10.b3))} mm; M30 gives ${esc(String(r30.b1))}, ${esc(String(r30.b2))} and ${esc(String(r30.b3))} mm.</li>
<li><strong>Grip and shank length.</strong> The standard gives l<sub>g,max</sub> = l<sub>nom</sub> \u2212 b and l<sub>s,min</sub> = l<sub>g,max</sub> \u2212 5 P for bolts long enough to have a shank. M8 \u00d7 60: b = ${esc(String(r8.b1))}, so l<sub>g,max</sub> = ${esc(String(60 - r8.b1))} mm and l<sub>s,min</sub> = ${esc(String(60 - r8.b1))} \u2212 5 \u00d7 ${esc(String(r8.P))} = ${esc(String(60 - r8.b1 - 5 * r8.P))} mm.</li>
<li><strong>Which wrench.</strong> The width across flats s is the wrench size: ${esc(r8.smax.toFixed(0))} mm for M8, ${esc(r10.smax.toFixed(0))} mm for M10, ${esc(r12.smax.toFixed(0))} mm for M12.</li>
</ul>`,
    checks: [
      'The numbers are Table 1 of ISO 4014:2011 (19 sizes of preferred use), read from the scanned table page by page. The columns tie together through the standard\u2019s own relations, and the tests check every size: e<sub>min</sub> = 1.13 s<sub>min</sub> for grade A and B (all 19 printed values reproduce), k<sub>w,min</sub> = 0.7 k<sub>min</sub>, symmetric limits of the head height, b = 2 d + 6, 2 d + 12 and 2 d + 25 (to the whole millimetre of the table), and the pitch equal to the ISO 262 coarse pitch of the thread engine of this site (<code>test/fasteners.test.mjs</code>). A misread digit would break one of them.',
      'The same head dimensions are those of the hex head screws of ISO 4017 (threaded up to the head); the head rows of ISO 4017 were compared for M1.6 to M6.',
    ],
    limits: [
      'Head, shank and thread length dimensions only. The table of standard lengths with their limits and the grip and shank lengths of each length are in the standard and are not reproduced; the two formulas above give them for the standard lengths.',
      'The threads of limited use of Table 2 of the standard (M3.5, M14, M18, M22, M27, M33, M39, M45, M52, M60) are not in this chart.',
      'Strength is the property class of the bolt (ISO 898-1): see the <a href="/tools/bolt-property-class-calculator/">bolt property class calculator</a>.',
    ],
    faq: [
      ['What size wrench fits an M10 hex bolt?', `${esc(r10.smax.toFixed(0))} mm. The width across flats of an ISO 4014 M10 bolt is ${esc(f(r10.smax))} mm maximum and ${esc(f(r10.sminA))} mm minimum (grade A), ${esc(f(r10.sminB))} mm for grade B; the width across corners is at least ${esc(f(r10.eminA))} mm.`],
      ['What is the head height of an M10 hex bolt?', `The nominal head height is ${esc(String(r10.knom))} mm: ${esc(f(r10.kAmin, 3))} to ${esc(f(r10.kAmax, 3))} mm in grade A and ${esc(f(r10.kBmin, 3))} to ${esc(f(r10.kBmax, 3))} mm in grade B.`],
      ['How long is the thread on an M12 bolt?', `The reference thread length b of an M12 bolt is ${esc(String(r12.b1))} mm for lengths up to 125 mm, ${esc(String(r12.b2))} mm up to 200 mm and ${esc(String(r12.b3))} mm above 200 mm.`],
      ['What is the difference between product grade A and B?', 'The tolerances: grade A has tighter limits and applies to threads up to M24 and lengths up to 10 d or 150 mm, whichever is smaller; grade B applies to larger threads or longer bolts.'],
      ['What is the difference between a hex bolt and a hex screw?', 'ISO 4014 bolts have a shank and a thread of limited length; ISO 4017 screws are threaded up to the head (to within a short run-out). The head dimensions are the same.'],
    ],
    related: 'See also the <a href="/tools/hex-nut-dimensions/">hex nut dimensions</a>, the <a href="/tools/flat-washer-dimensions/">flat washer dimensions</a>, the <a href="/tools/bolt-property-class-calculator/">bolt property class calculator</a> and the <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a>.',
    hub: '<a href="/tools/hex-bolt-dimensions/"><strong>Hex bolt dimensions</strong></a>: width across flats, head height, bearing face, shank and thread length of ISO 4014 bolts M1.6 to M64.',
    teaser: { mark: '// Bolts', title: 'Hex bolt dimensions', body: 'ISO 4014 head, shank and thread length by size.', cta: 'Open the chart →' },
  };
};

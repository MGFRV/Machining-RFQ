const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [fa, fr] = await Promise.all([import('../../tools/assets/fasteners.js'), import('../../tools/assets/fasteners-render.js')]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'iso4032-nuts.json'), 'utf8'));
  const F = fa.createFamily(data, 'nut');
  const r10 = F.find('M10').row, r12 = F.find('M12').row, r6 = F.find('M6').row;
  const f = (v) => v.toFixed(2);
  return {
    name: 'Hex nut dimensions (ISO 4032)',
    title: 'Hex Nut Dimensions Chart: ISO 4032 Size, Width Across Flats, Thickness',
    desc: 'Metric hex nut dimensions from ISO 4032 (style 1, product grades A and B), M1.6 to M64: width across flats, across corners, thickness, bearing face diameter and chamfer, with limits. Look up one thread or read the chart.',
    h1: 'Hex <strong>Nut</strong> Dimensions',
    crumb: 'Hex nut dimensions',
    lead: 'Width across flats, across corners, thickness, bearing face and chamfer of metric hex nuts, style 1, from ISO 4032, with the limits of every dimension.',
    intro: `Enter a thread (<strong>M10</strong>, <strong>M12</strong>, <strong>8</strong>) for the dimensions of a regular hexagon nut, or read the chart below. The standard covers threads <strong>M1.6 to M64</strong>; Table 1 of the standard is the threads of preferred use and Table 2 the additional threads of limited use. Nothing is sent anywhere: the look-up runs in your browser.`,
    testFile: 'test/fasteners.test.mjs',
    script: 'nuts-page.js',
    rfq: 'Need fasteners or machined parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(field('val', 'Thread', { value: 'M10', mode: 'text', hint: 'M1.6 to M64, for example M10 or 10. The pitch is the coarse pitch of ISO 262.' }))}</form>`,
    result: fr.renderLookup(F.find('M10'), 'Hexagon nut ISO 4032'),
    sections: `
<h2>Chart of all sizes (ISO 4032)</h2>
<p>Millimetres. s is the width across flats (maximum = nominal), e the width across corners, m the thickness, m\u2032w the thickness the wrench takes hold of, dw the diameter of the bearing face, c the chamfer, da the diameter of the seat of the nut. P is the coarse pitch. A size marked in italics in the standard is in Table 2 (limited use); on this chart the sizes M3.5, M14, M18, M22, M27, M33, M39, M45, M52 and M60 belong to Table 2.</p>
${fr.renderChart('nut', data.rows)}

<h2>Relations in the table</h2>
<ul>
<li><strong>Width across corners.</strong> The minimum width across corners is 1.13 times the minimum width across flats: M10, ${esc(f(r10.smin))} \u00d7 1.13 = ${esc(f(r10.smin * 1.13))} mm against ${esc(f(r10.emin))} mm in the table.</li>
<li><strong>Wrenching height.</strong> m\u2032w is 0.8 times the minimum thickness, rounded to 0.1 mm: M12, ${esc(f(r12.mmin))} \u00d7 0.8 = ${esc(f(r12.mmin * 0.8))} mm against ${esc(f(r12.mwmin))} mm.</li>
<li><strong>Seat diameter.</strong> The minimum da equals the nominal thread diameter.</li>
<li><strong>Which wrench.</strong> The width across flats s is the wrench size: M6 takes a ${esc(r6.smax.toFixed(0))} mm wrench, M10 a ${esc(r10.smax.toFixed(0))} mm wrench, M12 an ${esc(r12.smax.toFixed(0))} mm wrench.</li>
</ul>`,
    checks: [
      'The numbers are Tables 1 and 2 of ISO 4032:2012 (29 sizes). Four relations tie the columns together and are tested for every size: e<sub>min</sub> = 1.13 s<sub>min</sub> (it reproduces all 29 printed values), m\u2032<sub>w,min</sub> = 0.8 m<sub>min</sub> to the 0.1 mm of the table, the minimum seat diameter equals the thread diameter, and the pitch equals the ISO 262 coarse pitch from the thread engine of this site (<code>test/fasteners.test.mjs</code>).',
      'Every dimension has its maximum above its minimum, and the chart is sorted by size.',
    ],
    limits: [
      'Dimensions only. The strength of a nut (property class) and the proof load come from ISO 898-2, which this page does not reproduce; for a bolt, the <a href="/tools/bolt-property-class-calculator/">property class calculator</a> gives the loads of the bolt.',
      'Style 1, coarse thread, product grade A for threads up to M16 and B above. Style 2 (taller) nuts, fine pitch nuts, thin nuts and nuts with flange are other standards.',
    ],
    faq: [
      ['What size wrench fits an M10 nut?', `${esc(r10.smax.toFixed(0))} mm. The ISO 4032 nut M10 has a width across flats of ${esc(f(r10.smax))} mm maximum and ${esc(f(r10.smin))} mm minimum, a thickness of ${esc(f(r10.mmin))} to ${esc(f(r10.mmax))} mm and a width across corners of at least ${esc(f(r10.emin))} mm.`],
      ['How thick is an M12 hex nut?', `Between ${esc(f(r12.mmin))} and ${esc(f(r12.mmax))} mm for ISO 4032 (style 1); the wrench takes hold of at least ${esc(f(r12.mwmin))} mm.`],
      ['What is the width across corners of a hex nut?', 'At least 1.13 times the minimum width across flats. For M10 that is 17.77 mm.'],
      ['Which threads are in Table 1 and which in Table 2?', 'Table 1 has the threads of preferred use (M1.6 to M12, M16, M20, M24, M30, M36, M42, M48, M56, M64). Table 2 has the additional threads of limited use (M3.5, M14, M18, M22, M27, M33, M39, M45, M52, M60).'],
      ['Is the pitch given?', 'Yes, the coarse pitch of every size (M10 \u00d7 1.5). Fine pitch nuts are in ISO 8673, a different standard.'],
    ],
    related: 'See also the <a href="/tools/flat-washer-dimensions/">flat washer dimensions</a>, the <a href="/tools/socket-head-cap-screw-dimensions/">socket head cap screw dimensions</a> and the <a href="/tools/bolt-property-class-calculator/">bolt property class calculator</a>.',
    hub: '<a href="/tools/hex-nut-dimensions/"><strong>Hex nut dimensions</strong></a>: width across flats, thickness, across corners, bearing face and chamfer of ISO 4032 nuts M1.6 to M64.',
    teaser: { mark: '// Nuts', title: 'Hex nut dimensions', body: 'ISO 4032 size chart with the limits of every dimension.', cta: 'Open the chart →' },
  };
};

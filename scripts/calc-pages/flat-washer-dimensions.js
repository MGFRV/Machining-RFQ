const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [fa, fr] = await Promise.all([import('../../tools/assets/fasteners.js'), import('../../tools/assets/fasteners-render.js')]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'iso7089-washers.json'), 'utf8'));
  const F = fa.createFamily(data, 'washer');
  const w8 = F.find('M8').row, w10 = F.find('M10').row;
  const m = (w) => fa.washerMassG(w);
  return {
    name: 'Flat washer dimensions (ISO 7089)',
    title: 'Flat Washer Dimensions Chart: ISO 7089 Hole, Outside Diameter, Thickness',
    desc: 'Metric plain washer dimensions from ISO 7089 (normal series, product grade A), sizes 1.6 to 64: hole diameter, outside diameter, thickness with limits, and mass per washer. Look up one size or read the chart.',
    h1: 'Flat <strong>Washer</strong> Dimensions',
    crumb: 'Flat washer dimensions',
    lead: 'Hole, outside diameter and thickness of metric plain washers, normal series, from ISO 7089, with limits, and the mass of one washer.',
    intro: `Enter the nominal size, which is the thread diameter of the bolt (<strong>M8</strong>, <strong>10</strong>, <strong>M12</strong>), for the dimensions of the washer: hole, outside diameter and thickness with their limits, and the approximate mass. ISO 7089 covers sizes <strong>1.6 to 64 mm</strong>, hardness classes 200 HV and 300 HV. Nothing is sent anywhere: the look-up runs in your browser.`,
    testFile: 'test/fasteners.test.mjs',
    script: 'washers-page.js',
    rfq: 'Need fasteners or machined parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(field('val', 'Washer size (thread diameter)', { value: 'M8', mode: 'text', hint: '1.6 to 64, for example M8 or 8.' }))}</form>`,
    result: fr.renderLookup(F.find('M8'), 'Plain washer ISO 7089'),
    sections: `
<h2>Chart of all sizes (ISO 7089)</h2>
<p>Millimetres. d1 is the hole (the minimum is the nominal size), d2 the outside diameter (the maximum is the nominal size), h the thickness. The mass is computed here from the nominal dimensions for steel of 7.85 g/cm\u00b3. Sizes 3.5, 14, 18, 22, 27, 33, 39, 45, 52 and 60 are in Table 2 of the standard (non-preferred); all others are preferred.</p>
${fr.renderChart('washer', data.rows)}

<h2>How the mass is computed</h2>
<p>A washer is a flat ring: mass = \u03c0/4 (d2\u00b2 \u2212 d1\u00b2) \u00d7 h \u00d7 density. For the M8 washer (d1 ${esc(w8.d1min.toFixed(2))}, d2 ${esc(w8.d2max.toFixed(2))}, h ${esc(w8.hnom.toFixed(1))} mm) that is ${esc(m(w8).toFixed(2))} g, and for M10 ${esc(m(w10).toFixed(2))} g. The mass is not in ISO 7089 itself; it is a computed convenience figure.</p>
<h2>Which washer for which bolt</h2>
<p>ISO 7089 washers with a hardness of 200 HV suit hex bolts of property classes up to 8.8 and nuts up to class 8; the 300 HV washers suit classes up to 10.9 and nuts up to class 10, as the scope of the standard says. When a soft material is clamped or the clearance holes are large, the standard asks the user to check that this type of washer is suitable.</p>`,
    checks: [
      'The numbers are Tables 1 and 2 of ISO 7089:2000 (19 preferred and 10 non-preferred sizes). The mass of every washer, computed from the ring, agrees to rounding with the informative weights printed in the national annex of the German edition of the standard for 23 of the 29 sizes (within 1.5 %, <code>test/fasteners.test.mjs</code>). For sizes 39, 42, 45, 56, 60 and 64 the annex prints 3 to 6 % more than the dimensions of ISO 7089 give; the German edition lists a change of thickness for 42, 45, 56, 60 and 64 against the earlier DIN 125, so this page shows the computed values.',
      'In every size the minimum hole is the nominal size, the maximum outside diameter is the nominal outside diameter, and each pair of limits is in order.',
    ],
    limits: [
      'Normal series, product grade A, hardness classes 200 HV and 300 HV. Other series (large, small), spring washers, lock washers and washers for other threads are other standards; the standard itself points to ISO 887 for other dimensions.',
      'The mass is for steel of 7.85 g/cm\u00b3 at nominal dimensions.',
    ],
    faq: [
      ['What are the dimensions of an M8 flat washer?', `ISO 7089: hole ${esc(w8.d1min.toFixed(2))} to ${esc(w8.d1max.toFixed(2))} mm, outside diameter ${esc(w8.d2min.toFixed(2))} to ${esc(w8.d2max.toFixed(2))} mm, thickness ${esc(w8.hmin.toFixed(1))} to ${esc(w8.hmax.toFixed(1))} mm (nominal ${esc(w8.hnom.toFixed(1))} mm).`],
      ['What is the outside diameter of an M10 washer?', `${esc(w10.d2max.toFixed(0))} mm, with a hole of ${esc(w10.d1min.toFixed(1))} mm and a thickness of ${esc(w10.hnom.toFixed(0))} mm.`],
      ['How heavy is a flat washer?', `${esc(m(w8).toFixed(2))} g for M8 and ${esc(m(w10).toFixed(2))} g for M10, steel. The chart gives the mass of every size.`],
      ['What do 200 HV and 300 HV mean?', 'The hardness class of the washer: 200 HV washers are in the range 200 to 300 HV, 300 HV washers in the range 300 to 370 HV (Vickers). Steel and stainless steel washers are in the 200 HV class; hardened steel washers are in the 300 HV class.'],
      ['Is the size the hole diameter?', 'No: the nominal size is the thread diameter of the bolt the washer is for. The hole is a little larger (M8: 8.4 mm).'],
    ],
    related: 'See also the <a href="/tools/hex-nut-dimensions/">hex nut dimensions</a>, the <a href="/tools/socket-head-cap-screw-dimensions/">socket head cap screw dimensions</a> and the <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a>.',
    hub: '<a href="/tools/flat-washer-dimensions/"><strong>Flat washer dimensions</strong></a>: hole, outside diameter, thickness and mass of ISO 7089 washers 1.6 to 64.',
    teaser: { mark: '// Washers', title: 'Flat washer dimensions', body: 'ISO 7089 chart with limits and the mass of one washer.', cta: 'Open the chart →' },
  };
};

module.exports = async ({ esc, field, grid, table }) => {
  const s = await import('../../tools/assets/sheet-metal.js');
  const r = s.bend({ T: 2, R: 2, angle: 90, K: 0.33, a: 50, b: 50 });
  const k = s.kFromFlat({ T: 2, R: 2, angle: 90, a: 50, b: 50, flat: r.flat });
  const n = (v, d = 4) => Number(v.toFixed(d)).toString();
  const rt = [0.5, 1, 2, 3, 4];
  const ks = [0.3, 0.35, 0.4, 0.45, 0.5];
  const bdTable = rt.map((x) => [x, ...ks.map((K) => n(2 * (x + 1) - (Math.PI / 2) * (x + K), 4))]);
  const baTable = rt.map((x) => [x, ...ks.map((K) => n((Math.PI / 2) * (x + K), 4))]);
  const angles = [15, 30, 45, 60, 90, 120, 135, 150];
  const setback = angles.map((a) => [`${a}°`, n(Math.tan((a * Math.PI) / 360), 5), n((a * Math.PI) / 180, 5)]);

  return {
    name: 'Sheet metal bend allowance calculator',
    title: 'Sheet Metal Bend Allowance and K-Factor Calculator: Flat Length',
    desc: 'Free sheet metal bend allowance, bend deduction, setback and flat length calculator, with K-factor from a test bend. Metric and inch, any bend angle, outside or inside dimensions.',
    h1: 'Bend <strong>Allowance</strong> and Flat Length',
    crumb: 'Bend allowance',
    lead: 'Bend allowance, bend deduction, setbacks and the flat length of a bent part, with the K-factor from a test bend.',
    intro: 'Enter the thickness, the inside bend radius, the bend angle and a K-factor, and the lengths of the two legs. The calculator returns the bend allowance, the bend deduction, the setbacks and the length of the flat blank. If you do not know the K-factor, bend a test strip, measure it and the calculator derives the K-factor of your own material and tooling. No table of K-factors is built in, because the right value depends on the material, the radius, the tooling and the process.',
    testFile: 'test/calc-tools3.test.mjs',
    script: 'sheet-page.js',
    rfq: 'Request a quote for this sheet metal part',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('T', 'Material thickness T', { value: '2' }), field('R', 'Inside bend radius R', { value: '2' }), field('unit', 'Units', { options: [['mm', 'Millimetres'], ['in', 'Inches']], value: 'mm' }))}
    ${grid(field('angle', 'Bend angle, °', { value: '90', hint: 'How far the sheet is turned: 90 for an L-bend.' }), field('K', 'K-factor', { value: '0.33', hint: 'Position of the neutral axis as a share of the thickness.' }), field('dims', 'Leg dimensions are', { options: [['outside', 'Outside (to the virtual sharp)'], ['inside', 'Inside (to the virtual sharp)']], value: 'outside' }))}
    ${grid(field('a', 'Leg a (optional)', { value: '50' }), field('b', 'Leg b (optional)', { value: '50' }))}
    <h3>Find the K-factor</h3>
    ${grid(field('kflat', 'Measured flat length of a test strip (optional)', { value: '', hint: 'Uses T, R, angle and the outside legs a and b above.' }), field('kba', 'Or: known bend allowance (optional)', { value: '' }))}
  </form>`,
    result: s.renderBend(r),
    sections: `
<h2>Formulas</h2>
<p>T thickness, R inside bend radius, θ bend angle (how far the sheet turns), K K-factor:</p>
<ul>
<li><strong>Bend allowance:</strong> BA = θ(rad) · (R + K · T). It is the length of the neutral axis inside the bend.</li>
<li><strong>Outside setback:</strong> OSSB = (R + T) · tan(θ ÷ 2). <strong>Inside setback:</strong> ISSB = R · tan(θ ÷ 2).</li>
<li><strong>Bend deduction:</strong> BD = 2 · OSSB − BA.</li>
<li><strong>Flat length</strong> from outside leg lengths a and b: a + b − BD. From inside leg lengths: a + b − 2 · ISSB + BA.</li>
<li><strong>K-factor</strong> from a bend allowance: K = (BA ÷ θ − R) ÷ T. From a test strip with outside legs a and b and a measured flat length: BD = a + b − flat, BA = 2 · OSSB − BD, then K as above.</li>
</ul>

<h2>Worked example</h2>
<p>Sheet 2 mm thick, inside radius 2 mm, 90° bend, K = 0.33, outside legs 50 and 50 mm. The neutral axis radius is 2 + 0.33 · 2 = 2.66 mm, so BA = (π ÷ 2) · 2.66 = <strong>${n(r.BA)} mm</strong>. The outside setback is (2 + 2) · tan 45° = <strong>${n(r.OSSB)} mm</strong>, the bend deduction 2 · 4 − ${n(r.BA)} = <strong>${n(r.BD)} mm</strong>, and the flat blank 50 + 50 − ${n(r.BD)} = <strong>${n(r.flat)} mm</strong>. Measured inside the part the same legs are 48 mm; the inside formula gives the same ${n(r.flat)} mm.</p>
<p>Finding K from a test strip: if a strip with outside legs of 50 and 50 mm needs a flat length of ${n(r.flat)} mm, the calculator returns K = <strong>${n(k.K, 3)}</strong>.</p>

<h2>Bend allowance for a 90° bend, in units of the thickness</h2>
<p>BA ÷ T = (π ÷ 2) · (R ÷ T + K). Rows are R ÷ T, columns K. The K values are axis values, not recommendations.</p>
${table(['R ÷ T', ...ks.map((x) => `K = ${x}`)], baTable)}

<h2>Bend deduction for a 90° bend, in units of the thickness</h2>
<p>BD ÷ T = 2 · (R ÷ T + 1) − (π ÷ 2) · (R ÷ T + K).</p>
${table(['R ÷ T', ...ks.map((x) => `K = ${x}`)], bdTable)}

<h2>Setback factor by bend angle</h2>
<p>Multiply (R + T) by the factor for the outside setback, R by it for the inside setback; the last column is the angle in radians used in BA.</p>
${table(['Bend angle', 'tan(θ ÷ 2)', 'θ in radians'], setback)}`,
    checks: [
      'The worked example is tested to the last digit: BA = π/2 · 2.66 = 4.17832, OSSB 4, BD 3.82168, flat length 96.17832 mm.',
      'Outside and inside dimensions give the same flat length (50 outside = 48 inside at 90° and 2 mm thickness).',
      'K-factor recovered from the bend allowance and from a computed test strip returns the K that was put in (0.33).',
      'Input checks: zero thickness, 180° and K above 1 are refused; a K above 0.5 and a leg shorter than the setback raise warnings.',
    ],
    limits: [
      'Geometry of the neutral axis only. Springback, tool radius, die width, grain direction and material thinning are not modelled. Use a test bend and the K-factor derived from it.',
      'The K-factor depends on the material, thickness, radius and process. A value measured on one setup does not transfer to another.',
      'One bend at a time. For several bends add the bend deductions of every bend.',
      'Minimum bend radius, flange length and hole-to-bend distance rules belong to the material and the tooling and are not given here.',
    ],
    faq: [
      ['How do I calculate the flat length of a bent part?', 'Add the outside leg lengths and subtract the bend deduction. The bend deduction is twice the outside setback minus the bend allowance. The calculator does it for you.'],
      ['What is the K-factor?', 'The position of the neutral axis, the layer that neither stretches nor shortens, as a share of the sheet thickness. It is below 0.5 in ordinary bending.'],
      ['What is the difference between bend allowance and bend deduction?', 'Bend allowance is the length of the neutral axis in the bend and is added to the flat legs measured to the start of the bend. Bend deduction is what you subtract from the sum of the outside legs.'],
      ['How do I find the K-factor of my material?', 'Bend a strip with the real tooling, measure the outside legs and the flat length of the strip, and enter them. The calculator returns the K-factor for that material, thickness and radius.'],
      ['Should I use the outside or the inside dimensions?', 'Use whichever your drawing dimensions. Both give the same flat length; outside dimensions to the virtual sharp are most common.'],
    ],
    related: 'See also the <a href="/tools/stock-weight-calculator/">stock weight calculator</a> for the weight of the sheet and the <a href="/tools/machining-cost-estimator/">machining cost estimator</a>.',
    hub: '<a href="/tools/sheet-metal-bend-allowance-calculator/"><strong>Sheet metal bend allowance calculator</strong></a>: bend allowance, bend deduction, setbacks, flat length, K-factor from a test bend.',
    teaser: { mark: '// Sheet', title: 'Bend allowance and K-factor', body: 'Flat length of a bent part, bend deduction and the K-factor from a test strip.', cta: 'Open calculator →' },
  };
};

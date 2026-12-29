module.exports = async ({ esc, field, grid, table }) => {
  const k = await import('../../tools/assets/taper.js');
  const t = k.taper({ D: 30, d: 20, L: 50 });
  const sb = k.sineBar({ length: 100, angleDeg: 30 });
  const n = (v, d = 4) => Number(v.toFixed(d)).toString();
  const ratios = [3, 5, 8, 10, 12, 16, 20, 30, 50, 100].map((x) => { const q = k.taper({ D: 1 + 1 / x, d: 1, L: 1 }); return [`1:${x}`, n(1 / x, 5), `${n(q.halfDeg, 4)}°`, `${n(q.includedDeg, 4)}°`, n(12 / x, 4)]; });
  const angles = [1, 2, 3, 5, 7, 10, 15, 20, 30, 45].map((a) => { const half = Math.tan((a * Math.PI) / 360); return [`${a}°`, `1:${n(1 / (2 * half), 3)}`, n(2 * half, 5), n(2 * half * 100, 3)]; });
  const heights = [5, 10, 15, 20, 30, 45].map((a) => [`${a}°`, n(k.sineBar({ length: 100, angleDeg: a }).height, 4), n(k.sineBar({ length: 200, angleDeg: a }).height, 4), n(k.sineBar({ length: 5 * 25.4, angleDeg: a }).height / 25.4, 5)]);

  return {
    name: 'Taper and sine bar calculator',
    title: 'Taper Calculator: Ratio, Angle and Sine Bar Height',
    desc: 'Free taper calculator for turning and grinding: taper ratio, half angle and included angle from two diameters and a length, taper per foot, and sine bar gauge block height for an angle.',
    h1: 'Taper and <strong>Sine Bar</strong> Calculator',
    crumb: 'Taper and sine bar',
    lead: 'Taper ratio, half angle and included angle from two diameters, and the gauge block stack for a sine bar.',
    intro: 'Enter the large diameter, the small diameter and the length of a taper. The calculator returns the taper ratio (1:x), the half angle (the angle to set on a compound slide or a taper attachment), the included angle and the taper per foot. Below, find the small diameter for a given angle and the gauge block stack that sets a sine bar to an angle, or the angle given by a stack.',
    testFile: 'test/calc-tools2.test.mjs',
    script: 'taper-page.js',
    rfq: 'Request a quote for this tapered part',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('D', 'Large diameter D', { value: '30' }), field('d', 'Small diameter d', { value: '20' }), field('L', 'Length of the taper L', { value: '50' }))}
    ${grid(field('unit', 'Units', { options: [['mm', 'Millimetres'], ['in', 'Inches']], value: 'mm' }), field('angle', 'Included angle, ° (optional)', { value: '', hint: 'Gives the small diameter for the D and L above.' }))}
    <h3>Sine bar</h3>
    ${grid(field('sbL', 'Sine bar length (centre distance of the rollers)', { value: '100' }), field('sbA', 'Angle to set, °', { value: '30' }), field('sbH', 'Or: gauge block stack height (optional)', { value: '' }))}
  </form>`,
    result: `<table class="calc-table"><tbody>
<tr><th scope="row">Taper ratio</th><td><strong>${n(t.ratio, 6)}</strong> (1:${n(t.oneIn)})</td></tr>
<tr><th scope="row">Half angle (angle to the axis)</th><td><strong>${n(t.halfDeg)}°</strong></td></tr>
<tr><th scope="row">Included angle</th><td>${n(t.includedDeg)}°</td></tr>
<tr><th scope="row">Taper per foot (when lengths are in inches)</th><td>${n(t.perFoot)} in/ft</td></tr>
<tr><th scope="row">Change in diameter per 100 mm of length</th><td>${n(t.ratio * 100)} mm</td></tr>
</tbody></table><p class="calc-note">Sine bar 100 mm set to 30°: gauge block stack <strong>${n(sb.height)} mm</strong>.</p>`,
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Taper ratio:</strong> (D − d) ÷ L. A 1:5 taper changes the diameter by 1 mm for every 5 mm of length.</li>
<li><strong>Half angle:</strong> α = arctan((D − d) ÷ (2 L)). The included angle is 2α. When you turn a taper with the compound slide, you set the half angle.</li>
<li><strong>Taper per foot:</strong> ratio × 12, the change in diameter in inches per foot of length.</li>
<li><strong>Small diameter</strong> from the large diameter, length and included angle: d = D − 2 · L · tan(included angle ÷ 2).</li>
<li><strong>Sine bar:</strong> stack height h = bar length × sin(angle). With a stack of known height the angle is arcsin(h ÷ bar length).</li>
</ul>

<h2>Worked example</h2>
<p>A taper from Ø30 to Ø20 over 50 mm: ratio (30 − 20) ÷ 50 = ${n(t.ratio)}, that is <strong>1:${n(t.oneIn)}</strong>. Half angle arctan(10 ÷ 100) = <strong>${n(t.halfDeg)}°</strong>, included angle ${n(t.includedDeg)}°, ${n(t.perFoot)} in per foot. To check the angle on a 100 mm sine bar at 30°, stack gauge blocks to 100 × sin 30° = <strong>${n(sb.height)} mm</strong> under one roller.</p>

<h2>Taper ratio to angle</h2>
${table(['Taper', 'Ratio', 'Half angle', 'Included angle', 'Taper per foot, in'], ratios)}

<h2>Included angle to taper ratio</h2>
${table(['Included angle', 'Taper ratio', 'Diameter change per unit of length', 'Diameter change per 100 mm'], angles)}

<h2>Sine bar stack heights</h2>
<p>Gauge block stack for a sine bar of 100 mm, 200 mm and 5 in (the last in inches).</p>
${table(['Angle', '100 mm bar, mm', '200 mm bar, mm', '5 in bar, in'], heights)}
<p class="calc-note">Sine bars are accurate up to about 45°; above that a small error in the stack makes a larger error in the angle. The angle a sine bar gives is measured from the surface plate, not from the part axis.</p>`,
    checks: [
      'D 30, d 20, L 50 gives exactly 1:5, a half angle of 5.7106° and an included angle of 11.4212° in the automated tests; the small diameter computed back from that angle is 20.',
      'A 100 mm sine bar at 30° gives 50 mm exactly, and the angle comes back as 30° from the stack height.',
      'The tables in this page are generated by the same functions and are covered by the same tests.',
    ],
    limits: [
      'Pure geometry. Standard taper series (Morse, Brown and Sharpe, ISO metric, 7:24) have their own tables in their standards and are not listed here.',
      'The taper per foot assumes lengths in inches. For metric work use the ratio or the change per 100 mm.',
      'A sine bar can be set up only with an angle below 90° and a stack shorter than the bar.',
    ],
    faq: [
      ['How do I calculate a taper?', 'Subtract the small diameter from the large one and divide by the length: that is the taper ratio. The half angle is the arc tangent of half of that ratio.'],
      ['Which angle do I set on the compound slide?', 'The half angle, measured from the axis of the workpiece. For Ø30 to Ø20 over 50 mm it is 5.7106°.'],
      ['What does 1:10 taper mean?', 'The diameter changes by 1 unit over every 10 units of length. The included angle is 5.7248° and the half angle 2.8624°.'],
      ['How do I set a sine bar?', 'Multiply the distance between the two rollers by the sine of the angle you want. Stack gauge blocks to that height under the lower roller.'],
    ],
    related: 'See also the <a href="/tools/turning-surface-finish-calculator/">turning surface finish calculator</a> and the <a href="/tools/cutting-speed-feed-calculator/">cutting speed and feed calculator</a>.',
    hub: '<a href="/tools/taper-and-sine-bar-calculator/"><strong>Taper and sine bar calculator</strong></a>: taper ratio, half and included angle, taper per foot, sine bar height.',
    teaser: { mark: '// Taper', title: 'Taper and sine bar', body: 'Taper ratio and angles from two diameters; gauge block stack for a sine bar.', cta: 'Open calculator →' },
  };
};

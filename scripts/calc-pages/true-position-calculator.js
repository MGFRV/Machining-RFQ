module.exports = async ({ esc, field, grid, table }) => {
  const t = await import('../../tools/assets/true-position.js');
  const base = { kind: 'hole', modifier: 'mmc', tolerance: 0.2, minSize: 10, maxSize: 10.2 };
  const ok = t.truePosition({ ...base, actualSize: 10.15, dx: 0.1, dy: 0.1 });
  const bad = t.truePosition({ ...base, actualSize: 10.15, dx: 0.2, dy: 0.1 });
  const pin = t.truePosition({ kind: 'pin', modifier: 'mmc', tolerance: 0.1, minSize: 9.9, maxSize: 10, actualSize: 9.95, dx: 0, dy: 0.04 });
  const sq = t.squareToDiameter(0.1);
  const sizes = [10, 10.05, 10.1, 10.15, 10.2].map((s) => { const x = t.truePosition({ ...base, actualSize: s }); return [s.toFixed(2), x.bonus.toFixed(2), x.allowed.toFixed(2)]; });
  const fx = [[6, 0.1], [8, 0.25], [10, 0.4], [12, 0.5]].map(([F, T]) => [F, T, t.fastenerHole(F, T, 'floating').hole.toFixed(2), t.fastenerHole(F, T, 'fixed').hole.toFixed(2)]);
  const sqTable = [0.025, 0.05, 0.1, 0.15, 0.25, 0.5].map((a) => { const x = t.squareToDiameter(a); return [`±${a}`, x.diameter.toFixed(4), `${x.areaGainPercent}`]; });

  return {
    name: 'True position and bonus tolerance calculator',
    title: 'True Position Calculator: Bonus Tolerance, MMC and Virtual Condition',
    desc: 'Free true position calculator for holes and pins: position deviation from X/Y, bonus tolerance at MMC and LMC, virtual condition, ± to diameter zone conversion and fastener clearance holes.',
    h1: 'True <strong>Position</strong> Calculator',
    crumb: 'True position',
    lead: 'Position deviation, bonus tolerance at MMC and LMC, virtual condition and fastener hole size.',
    intro: 'Enter the position tolerance, the size limits of the hole or pin and what you measured: the actual size and the X and Y offset of the centre from the true position. The calculator returns the position deviation, the bonus tolerance you get from the size, the virtual condition, and tells you whether the feature passes. It also converts a ± coordinate tolerance to a diameter zone and sizes a clearance hole for a fastener.',
    testFile: 'test/calc-tools.test.mjs',
    script: 'tp-page.js',
    rfq: 'Request a quote for these parts',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('kind', 'Feature', { options: [['hole', 'Hole (internal)'], ['pin', 'Pin or boss (external)']], value: 'hole' }), field('modifier', 'Material condition', { options: [['mmc', 'MMC (Ⓜ)'], ['lmc', 'LMC (Ⓛ)'], ['rfs', 'RFS (no modifier)']], value: 'mmc' }), field('unit', 'Units', { options: [['mm', 'Millimetres'], ['in', 'Inches']], value: 'mm' }))}
    ${grid(field('tol', 'Position tolerance (Ø zone), mm', { value: '0.2' }), field('minsize', 'Hole minimum size, mm', { value: '10' }), field('maxsize', 'Hole maximum size, mm', { value: '10.2' }))}
    ${grid(field('actual', 'Measured actual size', { value: '10.15' }), field('dx', 'Measured X offset from true position', { value: '0.1' }), field('dy', 'Measured Y offset from true position', { value: '0.1' }))}
    <h3>Converters</h3>
    ${grid(field('sq', '± coordinate tolerance (square zone)', { value: '0.1' }), field('fsize', 'Fastener maximum size', { value: '8' }), field('ftol', 'Position tolerance at MMC of each part', { value: '0.25' }))}
    ${grid(field('ftype', 'Fastener condition', { options: [['floating', 'Floating (clearance in both parts)'], ['fixed', 'Fixed (threaded or pressed in one part)']], value: 'floating' }))}
  </form>`,
    result: `${t.renderTP(ok)}<p class="calc-note">A ±0.1 mm square zone corresponds to a Ø${sq.diameter} mm circular zone, which has ${sq.areaGainPercent} % more area.</p><p class="calc-note">Floating fastener 8 mm, position tolerance 0.25 mm: clearance hole at least <strong>8.25 mm</strong>.</p>`,
    sections: `
<h2>How it works</h2>
<ol>
<li><strong>Position deviation.</strong> The measured centre is offset from the true position by dx and dy. The distance is √(dx² + dy²), and the position result is given as the <em>diameter</em> of the circle that just contains the centre: 2 · √(dx² + dy²).</li>
<li><strong>Material condition.</strong> MMC is the size at which the feature has the most material: the smallest hole or the largest pin. LMC is the opposite.</li>
<li><strong>Bonus tolerance.</strong> With the MMC modifier the position tolerance grows by the amount the actual size has departed from MMC: bonus = |actual size − MMC size|. With LMC it grows by the departure from LMC. With no modifier (RFS) there is no bonus.</li>
<li><strong>Verdict.</strong> The feature passes if the position deviation is not larger than the stated tolerance plus the bonus, and the size is within its limits.</li>
<li><strong>Virtual condition.</strong> For a hole it is the MMC size minus the position tolerance; for a pin the MMC size plus the tolerance. It is the size of the gauge pin or hole that a mating part sees in the worst case.</li>
</ol>

<h2>Worked example: hole Ø10.0 to Ø10.2, position Ø0.2 at MMC</h2>
<p>The hole measures Ø10.15. It is 0.15 larger than its MMC size (10.0), so the bonus is <strong>0.15</strong> and the allowed position tolerance is 0.2 + 0.15 = <strong>0.35</strong>. The centre is 0.1 off in X and 0.1 off in Y: deviation = 2 · √(0.1² + 0.1²) = <strong>${ok.deviation}</strong>, which passes. If the offset were 0.2 in X and 0.1 in Y the deviation would be <strong>${bad.deviation}</strong>, more than 0.35: rejected. The virtual condition of the hole is 10.0 − 0.2 = <strong>${ok.virtualCondition}</strong>.</p>
<p>For a pin Ø9.9 to Ø10.0 with position Ø0.1 at MMC, measured Ø9.95, the bonus is 0.05, the allowed tolerance 0.15 and the virtual condition 10.0 + 0.1 = ${pin.virtualCondition}.</p>

<h2>Bonus tolerance by size for the example hole</h2>
${table(['Measured size, mm', 'Bonus, mm', 'Allowed position tolerance, mm'], sizes)}

<h2>Square zone ± to diameter zone</h2>
<p>A ± coordinate tolerance makes a square zone with side 2a; a position tolerance makes a circle. The circle that contains the square has diameter 2 · √2 · a, which is why converting ± to a diameter zone gives about 57 % more area for the same tolerance value.</p>
${table(['± coordinate tolerance, mm', 'Diameter zone, mm', 'Larger area than the square, %'], sqTable)}

<h2>Fastener clearance holes</h2>
<p>For a <strong>floating</strong> fastener (clearance holes in both parts) the hole must be at least F + T. For a <strong>fixed</strong> fastener (threaded or pressed into one part) it must be at least F + 2T, because the position tolerances of both parts add up in the worst case. F is the maximum size of the fastener, T the position tolerance at MMC.</p>
${table(['Fastener F, mm', 'Position tolerance T, mm', 'Floating: hole ≥', 'Fixed: hole ≥'], fx)}`,
    checks: [
      'The worked examples are tested to the last digit: bonus 0.15, allowed 0.35, deviation 0.2828 (pass) and 0.4472 (fail), virtual condition 9.8 for the hole and 10.1 for the pin.',
      'LMC counts the bonus from the largest hole size; RFS gives no bonus; a measured size outside the limits fails regardless of position.',
      'A ±0.1 mm square zone gives Ø0.2828 mm and 57.1 % more area; the fastener formulas are tested for floating and fixed.',
      'The definitions of MMC, LMC, bonus tolerance and virtual condition follow common GD&T practice as described for ASME Y14.5 and ISO 2692. The text of those standards has not been compared line by line, and the tests check the arithmetic only.',
    ],
    limits: [
      'Only the position of a single hole or pin, a circular tolerance zone and a size known from measurement. Patterns with composite tolerances, datum shift, projected tolerance zones and slots are not covered.',
      'The bonus tolerance applies only if the drawing has the Ⓜ or Ⓛ modifier on the position tolerance. Without it the tolerance is regardless of feature size.',
      'The fastener formulas assume the same position tolerance on both parts and no other effects (perpendicularity, thread tilt).',
      'This is a calculator, not an inspection report. Always check against the drawing, which prevails.',
    ],
    faq: [
      ['What is bonus tolerance?', 'Extra position tolerance you get when a feature is made away from its maximum material size. At MMC a hole larger than its minimum size has room to move without hurting a mating pin, so the position tolerance grows by exactly that difference.'],
      ['How do I calculate true position from X and Y measurements?', 'Take the offsets dx and dy from the true position, compute 2 times the square root of dx squared plus dy squared. That diameter is compared with the position tolerance, plus the bonus if the drawing uses the MMC or LMC modifier.'],
      ['What is virtual condition?', 'The worst-case boundary created by the size and the geometric tolerance together. A hole with MMC size 10.0 and position Ø0.2 at MMC behaves like a Ø9.8 hole in the worst case, and a Ø9.8 gauge pin must be able to enter.'],
      ['Why is a diameter zone bigger than ± coordinates?', 'A ±0.1 tolerance in X and Y allows a centre anywhere in a 0.2 mm square. The farthest corner is 0.1414 mm from the centre, so the circle that contains the square has a diameter of 0.2828 mm. The circular zone is 57 % larger in area.'],
    ],
    related: 'See also the <a href="/tools/iso-2768-general-tolerances/">ISO 2768 general tolerances</a>, the <a href="/tools/bolt-circle-calculator/">bolt circle calculator</a> and the <a href="/tools/tolerance-stack-up-calculator/">tolerance stack-up calculator</a>.',
    hub: '<a href="/tools/true-position-calculator/"><strong>True position calculator</strong></a>: deviation from X/Y, bonus tolerance at MMC and LMC, virtual condition and fastener hole size.',
    teaser: { mark: '// GD&T', title: 'True position and bonus', body: 'Position deviation, bonus tolerance at MMC and LMC, virtual condition, fastener holes.', cta: 'Open calculator →' },
  };
};

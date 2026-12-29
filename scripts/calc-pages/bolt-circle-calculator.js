module.exports = async ({ esc, field, grid, table }) => {
  const b = await import('../../tools/assets/bolt-circle.js');
  const r = b.boltCircle({ holes: 6, pcd: 100 });
  const r5 = b.boltCircle({ holes: 5, pcd: 100, startAngle: 90 });
  const code = b.gcode(r, { unit: 'mm', depth: 12, retract: 2, feed: 120, cycle: 'G81' });
  const factors = [];
  for (let n = 3; n <= 24; n++) factors.push([n, `${+(360 / n).toFixed(4)}°`, Math.sin(Math.PI / n).toFixed(6), (Math.sin(Math.PI / n) * 100).toFixed(4)]);
  const hex = b.boltCircle({ holes: 8, pcd: 100 });

  return {
    name: 'Bolt circle calculator',
    title: 'Bolt Circle Calculator: Hole Coordinates and G-code',
    desc: 'Free bolt circle (pitch circle) calculator: X/Y coordinates of 2 to 360 equally spaced holes, chord spacing, start angle, centre offset, CSV and a G81/G83 drilling program to copy.',
    h1: 'Bolt <strong>Circle</strong> Calculator',
    crumb: 'Bolt circle',
    lead: 'X and Y of every hole on a bolt circle, the distance between holes and a G-code drilling block.',
    intro: 'Enter the number of holes and the diameter of the bolt circle (the pitch circle diameter). The calculator lists the X and Y coordinate and the angle of every hole, the distance between neighbouring holes, and a ready drilling program with G81 or G83 that you can copy. You can set the angle of the first hole and move the centre of the circle.',
    testFile: 'test/calc-tools.test.mjs',
    script: 'bolt-page.js',
    rfq: 'Request a quote for this pattern',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('holes', 'Number of holes', { value: '6', mode: 'numeric' }), field('pcd', 'Bolt circle diameter (PCD)', { value: '100' }), field('unit', 'Units', { options: [['mm', 'Millimetres'], ['in', 'Inches']], value: 'mm' }))}
    ${grid(field('start', 'Angle of the first hole, °', { value: '0', hint: 'Counter-clockwise from the +X axis.' }), field('cx', 'Centre X', { value: '0' }), field('cy', 'Centre Y', { value: '0' }))}
    ${grid(field('dir', 'Direction', { options: [['ccw', 'Counter-clockwise'], ['cw', 'Clockwise']], value: 'ccw' }), field('cycle', 'Drilling cycle', { options: [['G81', 'G81 drill'], ['G83', 'G83 peck drill']], value: 'G81' }), field('peck', 'Peck depth Q', { value: '3', hidden: true }))}
    ${grid(field('depth', 'Hole depth (Z, positive number)', { value: '12' }), field('retract', 'Retract plane R', { value: '2' }), field('feed', 'Feed F', { value: '120' }))}
  </form>`,
    result: `${b.renderBolt(r)}<h3>G-code (drilling cycle)</h3><pre class="code" id="gcode">${esc(code)}</pre><div class="calc-actions"><button type="button" data-copy="gcode">Copy G-code</button><button type="button" data-copy="csv">Copy coordinates (CSV)</button></div><p class="calc-note">Generic absolute-mode program. Controllers differ: add your tool call, work offset and spindle start, and prove it out in the simulator before cutting.</p>`,
    sections: `
<h2>Formulas</h2>
<p>For N holes on a circle of diameter D, centre (X₀, Y₀) and first hole at angle α:</p>
<ul>
<li>Hole i (i = 0 … N−1): x = X₀ + (D ÷ 2) · cos(α + 360° · i ÷ N), y = Y₀ + (D ÷ 2) · sin(α + 360° · i ÷ N).</li>
<li>Angle between holes: 360° ÷ N.</li>
<li>Distance between neighbouring holes (the chord): c = D · sin(180° ÷ N). Measure it with a caliper or a pin gauge to check a part.</li>
</ul>

<h2>Worked example: six holes on Ø100</h2>
<p>The holes are 60° apart. The first hole is at (50, 0); the next at (50 · cos 60°, 50 · sin 60°) = (25, 43.3013); then (−25, 43.3013), (−50, 0), (−25, −43.3013) and (25, −43.3013). The chord is 100 · sin 30° = <strong>50 mm</strong>, equal to the radius, which is the property that makes six holes easy to check. For five holes on the same circle starting at 90° the first hole is at (${r5.points[0].x}, ${r5.points[0].y}) and the chord is <strong>${r5.chord.toFixed(4)} mm</strong>.</p>

<h2>Chord factors, 3 to 24 holes</h2>
<p>Multiply the bolt circle diameter by the factor to get the distance between neighbouring holes. The last column is that distance for a Ø100 circle.</p>
${table(['Holes', 'Angle between holes', 'Chord factor sin(180°/N)', 'Chord on Ø100'], factors)}

<h2>Eight holes on Ø100</h2>
<p>For comparison, the coordinates when the first hole is on the X axis: ${hex.points.map((p) => `(${p.x}, ${p.y})`).join(', ')}.</p>

<h2>About the G-code</h2>
<ul>
<li>The program is in absolute mode (G90) with the units set by G21 (mm) or G20 (inch). The first hole line carries the cycle (G81 drill or G83 peck drill with the Q value), the following lines contain only the X and Y of the next hole, because the cycle is modal.</li>
<li>Z is the depth below the work zero as a negative number and R is the retract plane above the surface. Add the tool call, work offset, spindle start and coolant for your machine.</li>
<li>Cycle parameters and the meaning of R differ between controllers. Read the program and run it in the simulator first.</li>
</ul>`,
    checks: [
      'Every coordinate of the six-hole and five-hole examples is compared with the value computed by hand in the automated tests, including the exact quadrant points (no negative zero is printed).',
      'The chord of six holes equals the radius, and 2 · R · sin 36° = 58.7785 for five holes.',
      'Clockwise order, start angle 90° and an offset centre have their own tests.',
      'The G-code test checks the unit code, one cycle line, one X/Y line per further hole, and the cancel code G80.',
    ],
    limits: [
      'The G-code is a generic example for a canned drilling cycle. It does not know your controller, tool length offsets, coolant or safe-Z move. You are responsible for checking it before it runs on a machine.',
      'Holes are equally spaced. Unequal patterns, patterns on a part with two circles and slots need their own list of coordinates.',
      'Coordinates are rounded to 4 decimals (mm) or 5 decimals (inch). That is far finer than any position tolerance, but do not round them again by hand.',
    ],
    faq: [
      ['How do I calculate the hole positions on a bolt circle?', 'For each hole add the radius times the cosine of its angle to the X of the centre, and the radius times the sine of its angle to the Y. The angles go up by 360° divided by the number of holes. The table above does it for you.'],
      ['How do I measure a bolt circle diameter on a part?', 'With an odd number of holes you cannot measure across; measure the distance between neighbouring holes and divide by the chord factor for that number of holes (the table above), or use a coordinate measuring machine. With an even number of holes, measure between the outer edges of two opposite holes and subtract one hole diameter (or between their inner edges and add one hole diameter).'],
      ['What is the difference between PCD and bolt circle diameter?', 'Nothing: pitch circle diameter (PCD) and bolt circle diameter (BCD) both mean the diameter of the circle through the centres of the holes.'],
      ['Can I use it for a flange?', 'Yes for the coordinates of the holes. Check flange standards for the number of holes, the circle diameter and the hole size; this tool does not contain those tables.'],
    ],
    related: 'See also the <a href="/tools/true-position-calculator/">true position calculator</a> and the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> for the tapping drill size.',
    hub: '<a href="/tools/bolt-circle-calculator/"><strong>Bolt circle calculator</strong></a>: X/Y of every hole, chord spacing and a G81/G83 drilling program to copy.',
    teaser: { mark: '// Holes', title: 'Bolt circle with G-code', body: 'X/Y of every hole on a pitch circle, the distance between holes and a drilling program to copy.', cta: 'Open calculator →' },
  };
};

module.exports = async ({ esc, field, grid, table }) => {
  const d = await import('../../tools/assets/drill-depth.js');
  const n = (v, x = 4) => Number(v.toFixed(x)).toString();
  const r = d.drillPoint({ D: 10, point: 118, depth: 20 });
  const c = d.countersink({ D: 10, Dc: 16, angle: 90 }); // same inputs as the form defaults, so the static result equals what the script shows
  const c8 = d.countersink({ D: 8, Dc: 16, angle: 90 });
  const angles = [90, 100, 118, 120, 130, 135, 140];
  const dias = [3, 6, 10, 12, 16, 20];
  const pointTable = angles.map((a) => [`${a}°`, n(d.drillPoint({ D: 1, point: a }).pointLength, 4), ...dias.map((x) => n(d.drillPoint({ D: x, point: a }).pointLength, 3))]);
  const cangles = [60, 82, 90, 100, 120];
  const deltas = [2, 4, 6, 8, 10];
  const csTable = cangles.map((a) => [`${a}°`, ...deltas.map((x) => n(d.countersink({ D: 1, Dc: 1 + x, angle: a }).depth, 3))]);

  return {
    name: 'Drill point and hole depth calculator',
    title: 'Drill Point Length and Hole Depth Calculator (118°, 135°, Countersink Depth)',
    desc: 'Free drill point calculator: length of the drill point cone for any point angle, programmed depth for a full-diameter blind hole, hole volume, and countersink or chamfer depth.',
    h1: 'Drill <strong>Point</strong> and Hole Depth',
    crumb: 'Drill point and depth',
    lead: 'Length of the drill point, the depth to program for a full-diameter hole, and the depth of a countersink or chamfer.',
    intro: 'The point of a drill is a cone, so a hole drilled to a given depth is only full diameter above the cone. Enter the drill diameter, the point angle and the depth you need at full diameter to get the point length, the depth to program and the volume of the hole. A second block gives the depth of a countersink or chamfer from the diameter at the surface.',
    testFile: 'test/calc-tools3.test.mjs',
    script: 'drill-page.js',
    rfq: 'Request a quote for a part with these holes',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('D', 'Drill or hole diameter D', { value: '10' }), field('point', 'Point angle, °', { value: '118', hint: 'Included angle of the drill point.' }), field('depth', 'Depth at full diameter L (optional)', { value: '20' }))}
    <h3>Countersink or chamfer</h3>
    ${grid(field('Dc', 'Diameter at the surface Dc (optional)', { value: '16', hint: 'The hole diameter D above is used as the small diameter.' }), field('cangle', 'Included angle of the tool, °', { value: '90' }))}
    <p class="calc-hint">All lengths in the same unit, millimetres or inches.</p>
  </form>`,
    result: `<table class="calc-table"><tbody>
<tr><th scope="row">Point length</th><td><strong>${n(r.pointLength)}</strong> (${n(r.ratio, 4)} × diameter)</td></tr>
<tr><th scope="row">Programmed depth for the full diameter</th><td><strong>${n(r.programmedDepth)}</strong></td></tr>
<tr><th scope="row">Volume of the hole</th><td>${n(r.volume, 2)} (diameter unit³)</td></tr>
</tbody></table><p class="calc-note">Countersink or chamfer depth: <strong>${n(c.depth)}</strong></p>`,
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Point length:</strong> h = (D ÷ 2) ÷ tan(point angle ÷ 2). For 118° that is 0.3004 · D, for 135° it is 0.2071 · D.</li>
<li><strong>Programmed depth</strong> to have the full diameter down to depth L: L + h.</li>
<li><strong>Volume</strong> of a blind hole with a conical bottom: π ÷ 4 · D² · (L + h ÷ 3).</li>
<li><strong>Countersink or chamfer depth:</strong> ((Dc − D) ÷ 2) ÷ tan(tool angle ÷ 2), with Dc the diameter at the surface.</li>
</ul>

<h2>Worked example</h2>
<p>A Ø10 mm drill with a 118° point has a point length of 5 ÷ tan 59° = <strong>${n(r.pointLength)} mm</strong>. To have Ø10 down to 20 mm, program <strong>${n(r.programmedDepth)} mm</strong>. The hole removes π ÷ 4 · 10² · (20 + ${n(r.pointLength / 3)}) = ${n(r.volume, 1)} mm³. A 90° countersink that opens an Ø8 hole to Ø16 at the surface cuts <strong>${n(c8.depth)} mm</strong> deep; on the Ø10 hole of the calculator above it is ${n(c.depth)} mm.</p>

<h2>Point length by point angle, as a multiple of the diameter and in millimetres</h2>
${table(['Point angle', '× D', ...dias.map((x) => `Ø${x}`)], pointTable)}

<h2>Countersink and chamfer depth, mm</h2>
<p>For a hole of the same diameter, the depth depends only on how much larger the diameter at the surface is (Dc − D, columns) and on the tool angle (rows).</p>
${table(['Tool angle', ...deltas.map((x) => `Dc − D = ${x}`)], csTable)}`,
    checks: [
      'A Ø10 mm drill at 118° gives 3.004303 mm and at 135° 2.071068 mm in the automated tests, compared with an independent calculation.',
      'The programmed depth and the hole volume are tested against the formula; a Ø8 hole opened to Ø16 with a 90° tool gives 4 mm and with an 82° tool 4.6015 mm.',
      'Zero diameter, a point angle of 200° and a surface diameter not larger than the hole are refused.',
    ],
    limits: [
      'An ideal cone. Real drills have a web thinning, a chisel edge and a start-up wander, so the actual depth to the end of the cone varies a little.',
      'Through holes need the full cone to clear the other side: program the depth plus the point length plus an allowance for the burr.',
      'Peck depth, speed and feed are not part of this tool; see the cutting speed and feed calculator.',
    ],
    faq: [
      ['How long is the point of a 118° drill?', 'About 0.3 times the drill diameter: 5 ÷ tan 59° = 3.0043 mm for a Ø10 mm drill.'],
      ['How deep do I program a blind hole?', 'Add the point length to the depth you need at full diameter. Many CAM systems and controllers do this for you in a drilling cycle with the tool tip or the full diameter as the reference; check which one you use.'],
      ['How deep is a countersink?', 'Half of the diameter increase divided by the tangent of half the tool angle. A 90° countersink cuts as deep as the radius it adds.'],
      ['Is 135° better than 118°?', 'A 135° point is shorter and self-centres on hard material, a 118° point is common for general use. The geometry here is only the length of the cone; the choice belongs to the tool maker and the material.'],
    ],
    related: 'See also the <a href="/tools/cutting-speed-feed-calculator/">cutting speed and feed calculator</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> for the hole before tapping and the <a href="/tools/bolt-circle-calculator/">bolt circle calculator</a>.',
    hub: '<a href="/tools/drill-point-depth-calculator/"><strong>Drill point and hole depth calculator</strong></a>: point length for any angle, programmed depth, hole volume and countersink depth.',
    teaser: { mark: '// Holes', title: 'Drill point and hole depth', body: 'Point length for any angle, programmed depth, hole volume and countersink depth.', cta: 'Open calculator →' },
  };
};

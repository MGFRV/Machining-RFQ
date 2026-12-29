module.exports = async ({ esc, field, grid, table }) => {
  const c = await import('../../tools/assets/cutting.js');
  const mill = c.cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 4, feed: 0.05, ap: 10, ae: 5, kc: 2000, efficiency: 0.8 });
  const turn = c.cutting({ unit: 'metric', operation: 'turn', speed: 200, diameter: 50, feed: 0.2, ap: 2, kc: 2000, length: 100 });
  const drill = c.cutting({ unit: 'metric', operation: 'drill', speed: 30, diameter: 10, feed: 0.15 });
  const thin = c.cutting({ unit: 'metric', operation: 'mill', speed: 100, diameter: 10, teeth: 4, feed: 0.05, ae: 1 });
  const inch = c.cutting({ unit: 'inch', operation: 'mill', speed: 300, diameter: 0.5, teeth: 3, feed: 0.002 });
  const rpm = (vc, d) => Math.round((1000 * vc) / (Math.PI * d));
  const sfm = (s, d) => Math.round((12 * s) / (Math.PI * d));
  const dias = [3, 6, 8, 10, 12, 16, 20, 25, 32, 50, 80, 100];
  const vcs = [30, 60, 100, 150, 200, 300];
  const inDias = [0.125, 0.25, 0.375, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  const sfms = [100, 200, 300, 500, 800];
  const lr = [1, 2, 5, 10, 20, 30, 50, 100].map((ae) => { const t = c.chipThinning(10, ae); return [ae, `${t.engagement.toFixed(1)}°`, t.factor.toFixed(3), (1 / t.factor).toFixed(2)]; });

  return {
    name: 'Cutting speed, feed and RPM calculator',
    title: 'Cutting Speed, Feed and RPM Calculator: Milling, Turning, Drilling',
    desc: 'Free calculator for spindle speed (RPM), feed rate, material removal rate, cutting power and torque for milling, turning and drilling, in metric and inch units, with chip thinning correction.',
    h1: 'Cutting <strong>Speed</strong> and Feed',
    crumb: 'Speed and feed',
    lead: 'RPM, feed rate, removal rate, power and torque from the cutting speed and feed you choose.',
    intro: 'Enter the cutting speed and the feed from your tool maker\'s catalogue, and the diameter of the cutter, workpiece or drill. The calculator returns spindle speed, feed rate, material removal rate and, if you give a specific cutting force, the cutting power and torque. It also corrects for radial chip thinning in milling. It does not suggest speeds or feeds: those depend on the tool, the coating, the machine and the set-up, and the tool maker publishes them.',
    testFile: 'test/calc-tools.test.mjs',
    script: 'cutting-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    <p class="calc-warn">Values shown are an <strong>example</strong> of the arithmetic, not recommended cutting data. Take speed and feed from your tool maker.</p>
    ${grid(field('unit', 'Units', { options: [['metric', 'Metric (m/min, mm)'], ['inch', 'Inch (SFM, in)']], value: 'metric' }), field('op', 'Operation', { options: [['mill', 'Milling'], ['turn', 'Turning'], ['drill', 'Drilling']], value: 'mill' }), field('speed', 'Cutting speed Vc, m/min', { value: '100' }))}
    ${grid(field('diameter', 'Cutter diameter, mm', { value: '10' }), field('teeth', 'Number of teeth z', { value: '4', mode: 'numeric' }), field('feed', 'Feed per tooth fz, mm', { value: '0.05' }))}
    ${grid(field('ap', 'Depth of cut ap, mm', { value: '10' }), field('ae', 'Radial width ae, mm', { value: '5', hint: 'Leave empty to skip chip thinning.' }), field('length', 'Length of pass, mm (optional)', { value: '' }))}
    ${grid(field('kc', 'Specific cutting force kc, N/mm² (optional)', { value: '2000', hint: 'From the tool maker for your material. Gives power and torque.' }), field('eff', 'Machine efficiency, %', { value: '80' }))}
  </form>`,
    result: c.renderCutting(mill),
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Spindle speed:</strong> n = 1000 · Vc ÷ (π · D) rpm, with Vc in m/min and D in mm. In inch units n = 12 · SFM ÷ (π · D), D in inches.</li>
<li><strong>Feed rate:</strong> vf = fz · z · n for milling, vf = f · n for turning and drilling.</li>
<li><strong>Removal rate:</strong> milling Q = ae · ap · vf ÷ 1000 cm³/min; turning Q = Vc · f · ap cm³/min; drilling Q = π/4 · D² · vf ÷ 1000.</li>
<li><strong>Cutting power:</strong> Pc = kc · Q ÷ 60,000 kW (kc in N/mm², Q in cm³/min). Spindle power is Pc divided by the machine efficiency. In inch units hp = kc [psi] · Q [in³/min] ÷ 396,000.</li>
<li><strong>Torque:</strong> M = 9549 · Pc ÷ n N·m.</li>
<li><strong>Radial chip thinning:</strong> when ae is below half the cutter diameter the chip is thinner than fz by sin φ, where cos φ = 1 − 2 ae ÷ D. The feed per tooth that gives the same chip thickness is fz ÷ sin φ.</li>
</ul>

<h2>Worked examples</h2>
<ul>
<li><strong>Milling, Ø10 mm four-flute end mill</strong>, Vc 100 m/min, fz 0.05 mm, ae 5 mm, ap 10 mm: ${c.fmtCut(mill.rpm, 0)} rpm, feed ${c.fmtCut(mill.vf, 1)} mm/min, removal ${c.fmtCut(mill.Q, 2)} cm³/min. With kc 2000 N/mm² the cutting power is ${c.fmtCut(mill.kW, 2)} kW, at the spindle ${c.fmtCut(mill.kWSpindle, 2)} kW (80 % efficiency).</li>
<li><strong>Same cutter, light radial cut ae = 1 mm:</strong> the engagement is only ${c.fmtCut(thin.engagementDeg, 1)}°, the real chip is ${c.fmtCut(thin.chipFactor * 100, 0)} % of fz. To keep the chip as thick as at full width, feed ${c.fmtCut(thin.fzForSameChip, 3)} mm per tooth, ${c.fmtCut(thin.fzForSameChip * 4 * thin.rpm, 0)} mm/min.</li>
<li><strong>Turning Ø50 mm</strong>, Vc 200 m/min, f 0.2 mm/rev, ap 2 mm, 100 mm pass: ${c.fmtCut(turn.rpm, 0)} rpm, feed ${c.fmtCut(turn.vf, 1)} mm/min, removal ${c.fmtCut(turn.Q, 0)} cm³/min, ${c.fmtCut(turn.minutes, 2)} min for the pass.</li>
<li><strong>Drilling Ø10 mm</strong>, Vc 30 m/min, f 0.15 mm/rev: ${c.fmtCut(drill.rpm, 0)} rpm, feed ${c.fmtCut(drill.vf, 1)} mm/min.</li>
<li><strong>Inch, ½ in three-flute end mill</strong>, 300 SFM, 0.002 in per tooth: ${c.fmtCut(inch.rpm, 0)} rpm, ${c.fmtCut(inch.vf, 2)} in/min.</li>
</ul>

<h2>Spindle speed table (rpm), metric</h2>
<p>Computed with n = 1000 · Vc ÷ (π · D). The speeds in the header are only axis values, not recommendations.</p>
${table(['Diameter, mm', ...vcs.map((v) => `${v} m/min`)], dias.map((d) => [d, ...vcs.map((v) => rpm(v, d).toLocaleString('en-US'))]))}

<h2>Spindle speed table (rpm), inch</h2>
${table(['Diameter, in', ...sfms.map((s) => `${s} SFM`)], inDias.map((d) => [d, ...sfms.map((s) => sfm(s, d).toLocaleString('en-US'))]))}

<h2>Radial chip thinning for a Ø10 mm cutter</h2>
<p>The thinner the radial cut, the more the feed per tooth must rise to keep the chip thickness.</p>
${table(['ae, mm', 'Engagement angle', 'Chip thickness ÷ fz', 'Feed multiplier'], lr)}`,
    checks: [
      'RPM, feed, removal rate, power and torque are compared with hand calculations in the automated tests: Ø10 mm at 100 m/min is 3183.1 rpm, 0.05 mm per tooth on four teeth is 636.6 mm/min, ae 5 × ap 10 gives 31.83 cm³/min and 1.061 kW at kc 2000 N/mm².',
      'Chip thinning at ae = 1 mm on a Ø10 mm cutter gives exactly 0.6 (the engagement angle is 36.87°, sin φ = 0.6), and 1.0 from half the diameter up.',
      'Turning, drilling and the inch formulas have their own hand-checked tests, including 300 SFM on a ½ in cutter (2291.8 rpm).',
      'The formulas are kinematics and energy (power = force × speed). They need no table from a standard.',
    ],
    limits: [
      'The tool does not know your material. Cutting speed, feed and kc must come from the tool maker or from your own tested values.',
      'Power is the cutting power at the tool. Real spindle power also depends on machine efficiency, tool wear and cutter geometry. The 80 % default is a placeholder; change it for your machine.',
      'The chip thinning factor is the geometric one for a straight-flute cutter and a straight radial cut. It does not model corner radii, helical entry or trochoidal toolpaths.',
      'Milling power uses an average kc. For small chip thicknesses the real specific cutting force is higher than the catalogue value.',
    ],
    faq: [
      ['How do I calculate RPM for a milling cutter?', 'RPM = 1000 × cutting speed in m/min ÷ (π × cutter diameter in mm). A Ø10 mm cutter at 100 m/min runs at 3183 rpm. In inch units RPM = 12 × SFM ÷ (π × diameter in inches), or about 3.82 × SFM ÷ diameter.'],
      ['How do I calculate the feed rate?', 'For a milling cutter multiply the feed per tooth by the number of teeth and by the RPM. For turning and drilling multiply the feed per revolution by the RPM.'],
      ['What cutting speed and feed should I use?', 'They depend on the material, the tool and its coating, the machine rigidity and the coolant. Use the values from your tool maker\'s catalogue or the label of the insert box, then adjust from experience. This calculator deliberately does not publish a table of speeds.'],
      ['What is radial chip thinning?', 'When the cutter engages less than half its diameter, the chip is thinnest where the tooth enters and exits and never reaches the programmed feed per tooth. The tool then rubs instead of cutting, so the feed per tooth is increased by 1 ÷ sin φ to restore the intended chip thickness.'],
      ['How do I calculate the power needed to cut?', 'Multiply the removal rate in cm³/min by the specific cutting force kc in N/mm² and divide by 60,000 to get kilowatts. Divide by the machine efficiency to size the spindle.'],
    ],
    related: 'See also the <a href="/tools/turning-surface-finish-calculator/">turning surface finish calculator</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> and the <a href="/tools/machining-cost-estimator/">machining cost estimator</a>.',
    hub: '<a href="/tools/cutting-speed-feed-calculator/"><strong>Cutting speed and feed calculator</strong></a>: RPM, feed rate, removal rate, power and torque for milling, turning and drilling, with chip thinning.',
    teaser: { mark: '// Cutting', title: 'Speed, feed and RPM', body: 'Spindle speed, feed rate, removal rate, power and torque for milling, turning and drilling.', cta: 'Open calculator →' },
  };
};

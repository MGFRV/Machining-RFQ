const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const [ifm, ifr] = await Promise.all([
    import('../../tools/assets/interference.js'),
    import('../../tools/assets/interference-render.js'),
  ]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'iso286.json'), 'utf8'));
  const E = ifm.createInterference(data);
  const ex = { d: '50', hole: 'H7', shaft: 's6', Do: '100', di: '0', L: '40', mu: '0.12', Eh: '210', nuh: '0.3', Es: '210', nus: '0.3', Syh: '', Sys: '', flat: '', alpha: '', clearance: '' };
  const a = E.analyze(ex);
  const thin = E.analyze({ ...ex, Do: '60' });
  const hollow = E.analyze({ ...ex, di: '30' });
  const r6 = E.analyze({ ...ex, shaft: 'r6' });
  const shrink = E.analyze({ ...ex, alpha: '12', clearance: '20' });
  const f1 = (v) => v.toFixed(1);
  const range = (d, s) => { const f = E.iso.fit(d, 'H7', s); return f.error ? '\u2013' : f.type === 'interference' ? `${f.minInterference.toFixed(0)} to ${f.maxInterference.toFixed(0)}` : f.type === 'transition' ? `transition, up to ${f.maxInterference.toFixed(0)}` : 'clearance'; };
  const sizes = [10, 25, 50, 100, 200];
  const fitRows = sizes.map((d) => [`${d} mm`, ...['p6', 'r6', 's6', 'u6'].map((s) => range(d, s))]);

  return {
    name: 'Interference fit calculator',
    title: 'Interference Fit Calculator: Press Fit Pressure, Stress, Force',
    desc: 'Free interference fit calculator: ISO 286 limits of a hole and shaft class, contact pressure, hub and shaft stress, holding force and torque, press-in force and shrink temperature.',
    h1: 'Interference <strong>Fit</strong> Calculator',
    crumb: 'Interference fit calculator',
    lead: 'What an ISO 286 interference fit does: contact pressure, stresses, the force and torque it holds and the temperature that opens it, from the thick-walled cylinder of Lam\u00e9.',
    intro: `Enter the nominal diameter and the hole and shaft classes (<strong>50 mm, H7, s6</strong>), the outer diameter of the hub, the length of the fit, the friction coefficient and the moduli of the materials. The limits of size and the smallest and largest interference come from the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>; the pressure and stresses at both extremes follow from the elastic thick-walled cylinder. The strengths of the hub and the shaft are optional: with them the page gives safety factors. The friction coefficient and the material data are yours to enter; the page contains no table of them.`,
    testFile: 'test/interference.test.mjs',
    script: 'interference-page.js',
    rfq: 'Request a quote for pressed parts',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    <h3>Fit</h3>
    ${grid(
      field('d', 'Nominal diameter, mm', { value: ex.d }),
      field('hole', 'Hole class', { value: ex.hole, mode: 'text', hint: 'For example H7.' }),
      field('shaft', 'Shaft class', { value: ex.shaft, mode: 'text', hint: 'For example p6, r6, s6, u6.' }),
    )}
    <h3>Geometry</h3>
    ${grid(
      field('Do', 'Outer diameter of the hub, mm', { value: ex.Do }),
      field('di', 'Bore of a hollow shaft, mm', { value: ex.di, hint: '0 = solid shaft.' }),
      field('L', 'Length of the fit, mm', { value: ex.L }),
      field('mu', 'Friction coefficient', { value: ex.mu, hint: 'From tests of your surfaces and lubrication.' }),
    )}
    <h3>Materials</h3>
    ${grid(
      field('Eh', 'Hub: modulus of elasticity, GPa', { value: ex.Eh, hint: 'About 210 for steel; change for other materials.' }),
      field('nuh', 'Hub: Poisson\u2019s ratio', { value: ex.nuh }),
      field('Es', 'Shaft: modulus of elasticity, GPa', { value: ex.Es }),
      field('nus', 'Shaft: Poisson\u2019s ratio', { value: ex.nus }),
      field('Syh', 'Hub: yield strength, MPa (optional)', { value: '', hint: 'For a safety factor.' }),
      field('Sys', 'Shaft: yield strength, MPa (optional)', { value: '' }),
    )}
    <h3>Optional</h3>
    ${grid(
      field('flat', 'Interference lost to flattening of the roughness, \u00b5m', { value: '', hint: 'Empty = 0.' }),
      field('alpha', 'Hub: thermal expansion, 10\u207b\u2076 per K', { value: '', hint: 'For the shrink temperature.' }),
      field('clearance', 'Assembly clearance when shrinking, \u00b5m', { value: '', hint: 'Empty = 0.' }),
    )}
  </form>`,
    result: ifr.renderInterference(a),
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Limits.</strong> The interference is the difference between the shaft and the hole at their limits of size (ISO 286-1): the smallest interference is the smallest shaft minus the largest hole, the largest interference is the largest shaft minus the smallest hole. For H7/s6 at 50 mm: ${esc(String(a.fit.minInterference))} to ${esc(String(a.fit.maxInterference))} \u00b5m.</li>
<li><strong>Contact pressure.</strong> For a hub of outer diameter D<sub>o</sub> on a shaft of diameter d (bore d<sub>i</sub> for a hollow shaft): \u03b4 = p \u00b7 d \u00b7 (K<sub>h</sub> / E<sub>h</sub> + K<sub>s</sub> / E<sub>s</sub>), with K<sub>h</sub> = (1 + Q<sub>h</sub>\u00b2) / (1 \u2212 Q<sub>h</sub>\u00b2) + \u03bd<sub>h</sub>, Q<sub>h</sub> = d / D<sub>o</sub>, and K<sub>s</sub> = (1 + Q<sub>s</sub>\u00b2) / (1 \u2212 Q<sub>s</sub>\u00b2) \u2212 \u03bd<sub>s</sub>, Q<sub>s</sub> = d<sub>i</sub> / d (K<sub>s</sub> = 1 \u2212 \u03bd<sub>s</sub> for a solid shaft). Here \u03b4 is the effective interference.</li>
<li><strong>Stresses.</strong> At the bore of the hub the hoop stress is p (1 + Q<sub>h</sub>\u00b2) / (1 \u2212 Q<sub>h</sub>\u00b2) in tension and the radial stress is \u2212p; on the shaft the hoop stress is \u2212p (1 + Q<sub>s</sub>\u00b2) / (1 \u2212 Q<sub>s</sub>\u00b2). The equivalent stress is the von Mises value for plane stress.</li>
<li><strong>Holding force and torque.</strong> F = \u03bc p \u03c0 d L, T = F d / 2, at the smallest pressure for what the fit holds. The force to press the parts together is the same expression at the largest pressure.</li>
<li><strong>Shrink fitting.</strong> The hub is heated until its bore has grown by the largest interference plus the assembly clearance: \u0394T = (\u03b4<sub>max</sub> + clearance) / (\u03b1 d).</li>
</ul>

<h2>Worked examples (steel, E = 210 GPa, \u03bd = 0.3, \u03bc = 0.12, length 40 mm)</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">H7/s6 at 50 mm, hub 100 mm, solid shaft</th><td>pressure ${esc(f1(a.min.p))} to ${esc(f1(a.max.p))} MPa; holds ${esc(f1(a.min.F / 1000))} kN and ${esc(String(Math.round(a.min.T)))} N\u00b7m at the smallest interference</td></tr>
<tr><th scope="row">The same with a thin hub of 60 mm</th><td>pressure ${esc(f1(thin.min.p))} to ${esc(f1(thin.max.p))} MPa; hoop stress at the bore ${esc(f1(thin.max.hub.hoop))} MPa at the largest interference (${esc(f1(a.max.hub.hoop))} MPa with the 100 mm hub)</td></tr>
<tr><th scope="row">The same with a hollow shaft, bore 30 mm</th><td>pressure ${esc(f1(hollow.min.p))} to ${esc(f1(hollow.max.p))} MPa: a hollow shaft yields to the pressure, so the pressure falls</td></tr>
<tr><th scope="row">H7/r6 instead of s6</th><td>interference ${esc(String(r6.fit.minInterference))} to ${esc(String(r6.fit.maxInterference))} \u00b5m, pressure ${esc(f1(r6.min.p))} to ${esc(f1(r6.max.p))} MPa</td></tr>
<tr><th scope="row">Shrink fit, \u03b1 = 12 \u00d7 10<sup>\u22126</sup> per K, clearance 20 \u00b5m</th><td>heat the hub by ${esc(f1(shrink.shrink.dT))} K above the shaft</td></tr>
</tbody></table></div>

<h2>Interference of H7 with common shaft classes (ISO 286, micrometres)</h2>
<p>Smallest to largest interference of a hole H7 with the shaft classes most used for pressed fits, from the same engine as the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>.</p>
${table(['Nominal size', 'H7/p6', 'H7/r6', 'H7/s6', 'H7/u6'], fitRows)}`,
    checks: [
      'The limits of size and the interference come from the ISO 286 engine of the <a href="/tools/iso-286-fits-calculator/">fits calculator</a>, which is tested against the printed tables of ISO 286-2. The mechanics is the closed form of the thick-walled cylinder (Lam\u00e9).',
      'The tests derive the same pressure a second way: they solve the Lam\u00e9 constants of the hub and the shaft from the boundary conditions and add the radial displacements, and the result equals the closed form for solid and hollow shafts and for different materials. In the limit of an infinitely thick hub on a solid shaft of the same material the pressure becomes \u03b4 E / (2 d), the textbook result (<code>test/interference.test.mjs</code>).',
      'The holding torque is the holding force times d / 2, the pressure at equal interference falls when the hub gets thinner or the shaft hollow, the effective interference is never negative, and the transition and clearance fits are handled (no guaranteed holding force; no interference to calculate).',
    ],
    limits: [
      'Elastic calculation, plane stress, one material for each part, hub and shaft of the same length of fit. No stress concentration at the ends of the hub, no keyway, no centrifugal effect, no fatigue. Where the equivalent stress reaches the yield strength entered the page says the calculation no longer holds.',
      'The friction coefficient, the moduli, the strengths and the flattening of the roughness are inputs: the page lists no values for them. The static friction of a pressed pair depends on the surfaces and the way the parts are assembled; use a value measured for your parts.',
      'Pressure from temperature differences in service is not included; the shrink temperature is only the assembly temperature.',
      'Classes: the hole and shaft classes of ISO 286 supported by the fits calculator, nominal sizes up to 3150 mm.',
    ],
    faq: [
      ['How do I calculate the pressure of an interference fit?', `Divide the effective diametral interference by d \u00b7 (K<sub>h</sub> / E<sub>h</sub> + K<sub>s</sub> / E<sub>s</sub>) (formula above). For H7/s6 at 50 mm in a 100 mm steel hub the pressure is ${esc(f1(a.min.p))} MPa at the smallest and ${esc(f1(a.max.p))} MPa at the largest interference.`],
      ['How much torque does a press fit transmit?', `T = \u03bc p \u03c0 d\u00b2 L / 2 at the smallest pressure. The 50 mm H7/s6 example with a 40 mm length holds ${esc(String(Math.round(a.min.T)))} N\u00b7m at \u03bc = 0.12; the friction coefficient is yours to choose.`],
      ['What is the interference of H7/p6, H7/r6 and H7/s6?', `At 50 mm: H7/p6 ${esc(range(50, 'p6'))} \u00b5m, H7/r6 ${esc(range(50, 'r6'))} \u00b5m, H7/s6 ${esc(range(50, 's6'))} \u00b5m (smallest to largest interference). Other sizes are in the table above and in the fits calculator.`],
      ['How hot must the hub be for a shrink fit?', `\u0394T = (\u03b4<sub>max</sub> + clearance) / (\u03b1 d). With \u03b1 = 12 \u00d7 10<sup>\u22126</sup> per K and 20 \u00b5m of clearance the H7/s6 hub at 50 mm needs ${esc(f1(shrink.shrink.dT))} K above the shaft.`],
      ['Why does a thin hub give less pressure?', 'Because it stretches more under the same interference, so it carries less of it: the hub term K<sub>h</sub> grows as the outer diameter comes closer to the shaft diameter. The example above shows the effect for a 60 mm hub.'],
    ],
    related: 'See also the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>, the <a href="/tools/iso-tolerance-grades-it/">ISO tolerance grades</a>, the <a href="/tools/tolerance-stack-up-calculator/">tolerance stack-up calculator</a> and the <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a>.',
    hub: '<a href="/tools/interference-fit-calculator/"><strong>Interference fit calculator</strong></a>: ISO 286 limits, contact pressure, hub and shaft stress, holding force and torque, shrink temperature.',
    teaser: { mark: '// Press fits', title: 'Interference fit calculator', body: 'Pressure, stresses, holding torque and shrink temperature of an ISO 286 interference fit.', cta: 'Open calculator →' },
  };
};

module.exports = async ({ esc, field, grid, table }) => {
  const g = await import('../../tools/assets/gear.js');
  const n = (v, d = 4) => Number(v.toFixed(d)).toString();
  const r = g.spur({ m: 2, z: 20 });
  const p = g.pair({ m: 2, z1: 20, z2: 40 });
  const mods = [0.5, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const dpToM = [4, 5, 6, 8, 10, 12, 16, 20, 24, 32].map((P) => [P, n(g.moduleFromDP(P), 4), n(Math.PI / P, 4)]);
  const sizes = [12, 17, 20, 24, 30, 40, 60, 100].map((z) => { const x = g.spur({ m: 1, z }); return [z, n(x.d, 2), n(x.da, 2), n(x.df, 3)]; });
  const mTable = mods.map((m) => [m, n(g.dpFromModule(m), 3), n(Math.PI * m, 4), n(2.25 * m, 3)]);

  return {
    name: 'Spur gear calculator',
    title: 'Spur Gear Calculator: Module, Pitch and Outside Diameter',
    desc: 'Free spur gear calculator: pitch, outside and root diameter, tooth thickness and centre distance from module or diametral pitch, with undercut warning.',
    h1: 'Spur <strong>Gear</strong> Calculator',
    crumb: 'Spur gear',
    lead: 'Pitch, outside and root diameter, whole depth, circular pitch and centre distance of a spur gear.',
    intro: 'Enter the module (or the diametral pitch of an inch gear), the number of teeth and the pressure angle. The calculator returns the diameters you need to turn the blank and cut the teeth, the circular pitch and the tooth thickness. Add the teeth of a mating gear to get the centre distance and the ratio. It warns when the tooth count is so low that a standard cutter undercuts the root.',
    testFile: 'test/calc-tools4.test.mjs',
    script: 'gear-page.js',
    rfq: 'Request a quote for this gear',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('mode', 'Pitch system', { options: [['module', 'Module (metric)'], ['dp', 'Diametral pitch (inch)']], value: 'module' }), field('size', 'Module m, mm', { value: '2' }), field('z', 'Number of teeth z', { value: '20', mode: 'numeric' }))}
    ${grid(field('alpha', 'Pressure angle, °', { value: '20' }), field('z2', 'Teeth of the mating gear (optional)', { value: '40', mode: 'numeric' }))}
  </form>`,
    result: `${g.renderGear(r)}<h3>Pair with 40 teeth</h3><table class="calc-table"><tbody><tr><th scope="row">Centre distance</th><td><strong>${n(p.centre)} mm</strong></td></tr><tr><th scope="row">Ratio z2 ÷ z1</th><td>${n(p.ratio, 5)}</td></tr><tr><th scope="row">Pitch diameter of the second gear</th><td>${n(p.b.d)} mm</td></tr><tr><th scope="row">Outside diameter of the second gear</th><td>${n(p.b.da)} mm</td></tr></tbody></table>`,
    sections: `
<h2>Formulas (full-depth system, no profile shift)</h2>
<ul>
<li><strong>Pitch diameter:</strong> d = m · z.</li>
<li><strong>Outside diameter:</strong> da = m · (z + 2). The addendum is one module.</li>
<li><strong>Root diameter:</strong> df = m · (z − 2.5). The dedendum is 1.25 modules, so the whole depth is 2.25 · m.</li>
<li><strong>Circular pitch:</strong> p = π · m. The tooth thickness on the pitch circle is half of it, π · m ÷ 2, without backlash.</li>
<li><strong>Base diameter:</strong> db = d · cos(pressure angle).</li>
<li><strong>Centre distance of a pair:</strong> a = m · (z1 + z2) ÷ 2. The ratio is z2 ÷ z1.</li>
<li><strong>Diametral pitch</strong> P = z ÷ d with d in inches, so m = 25.4 ÷ P.</li>
<li><strong>Undercut:</strong> a standard rack cutter undercuts the root below z = 2 ÷ sin²(pressure angle), 17.1 teeth at 20°.</li>
</ul>

<h2>Worked example: module 2, 20 teeth</h2>
<p>d = 2 · 20 = <strong>${n(r.d)} mm</strong>, da = 2 · 22 = <strong>${n(r.da)} mm</strong> (the diameter to turn), df = 2 · 17.5 = <strong>${n(r.df)} mm</strong>, whole depth ${n(r.h)} mm, circular pitch ${n(r.p)} mm. Meshing with a 40-tooth gear of the same module gives a centre distance of 2 · 60 ÷ 2 = <strong>${n(p.centre)} mm</strong> and a ratio of 2.</p>

<h2>Tooth sizes for module 1</h2>
<p>Multiply by the module for any other value.</p>
${table(['Teeth z', 'Pitch diameter', 'Outside diameter', 'Root diameter'], sizes)}

<h2>Module, diametral pitch and circular pitch</h2>
${table(['Module, mm', 'Diametral pitch', 'Circular pitch, mm', 'Whole depth, mm'], mTable)}

<h2>Diametral pitch to module</h2>
${table(['Diametral pitch', 'Module, mm', 'Circular pitch, mm'], dpToM)}`,
    checks: [
      'Module 2 with 20 teeth is tested: d 40, da 44, df 35, whole depth 4.5, circular pitch 6.2832, base diameter 37.5877 mm; the 20 and 40 tooth pair gives a centre distance of 60 mm, which equals the mean of the pitch diameters.',
      'Diametral pitch conversions: module 2 is 12.7 teeth per inch and DP 8 is module 3.175 mm.',
      'The undercut limit 2 ÷ sin²(20°) = 17.097 is tested: 16 teeth warn, 17 do not.',
    ],
    limits: [
      'External spur gears with the common full-depth proportions (addendum 1 · m, dedendum 1.25 · m), no profile shift and no backlash allowance.',
      'Helical, bevel and worm gears, internal gears and gears with a profile shift follow other formulas and are not covered.',
      'Strength, quality class, tooth thickness over pins and span measurement are not calculated.',
      'The proportions are the widely used standard rack proportions; they were not compared against the standard text. The tests check the arithmetic only.',
    ],
    faq: [
      ['How do I calculate the outside diameter of a gear?', 'Multiply the module by the number of teeth plus two. For module 2 and 20 teeth that is 2 · 22 = 44 mm.'],
      ['How do I calculate the centre distance of two gears?', 'Add the numbers of teeth, multiply by the module and divide by two. Two gears of module 2 with 20 and 40 teeth have a centre distance of 60 mm.'],
      ['What is the difference between module and diametral pitch?', 'Module is millimetres of pitch diameter per tooth, diametral pitch is teeth per inch of pitch diameter. They are reciprocal: module = 25.4 ÷ diametral pitch.'],
      ['What is the smallest number of teeth?', 'About 17 for a 20° pressure angle with a standard cutter. Fewer teeth need a profile shift, otherwise the tooth root is undercut.'],
    ],
    related: 'See also the <a href="/tools/cutting-speed-feed-calculator/">cutting speed and feed calculator</a> and the <a href="/tools/tolerance-stack-up-calculator/">tolerance stack-up calculator</a>.',
    hub: '<a href="/tools/spur-gear-calculator/"><strong>Spur gear calculator</strong></a>: pitch, outside and root diameter, circular pitch, centre distance, module and diametral pitch.',
    teaser: { mark: '// Gears', title: 'Spur gear calculator', body: 'Diameters, circular pitch and centre distance from module or diametral pitch.', cta: 'Open calculator →' },
  };
};

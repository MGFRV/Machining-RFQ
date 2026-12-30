const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [th, it, bc, br] = await Promise.all([
    import('../../tools/assets/thread.js'),
    import('../../tools/assets/inch-threads.js'),
    import('../../tools/assets/bolt-class.js'),
    import('../../tools/assets/bolt-class-render.js'),
  ]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const data = rd('iso898-1-classes.json');
  const E = bc.createBoltClass({ TM: th.createThread(rd('thread-metric.json')), TI: it.createInchThreads(rd('inch-threads.json')), data });
  const a = E.analyze({ val: 'M10', cls: '8.8' });
  const b = E.analyze({ val: 'M12', cls: '10.9' });
  const fine = E.analyze({ val: 'M10x1.25', cls: '8.8' });
  const kN = (N) => (bc.sf3(N) / 1000).toFixed(bc.sf3(N) >= 100000 ? 0 : bc.sf3(N) >= 10000 ? 1 : 2);
  // loads of the coarse threads for every class, the shape of Tables 4 and 5 of the standard, computed
  const coarse = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M14', 'M16', 'M20', 'M24', 'M30', 'M36'].map((n) => E.analyze({ val: n }));
  const ids = E.ids;
  const tab = (kind) => `<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Thread</th><th scope="col">A<sub>s</sub>, mm\u00b2</th>${ids.map((i) => `<th scope="col">${i}</th>`).join('')}</tr></thead><tbody>${coarse.map((r) => `<tr><th scope="row">${esc(r.name)}</th><td>${r.As.toFixed(r.As < 100 ? 1 : 0)}</td>${ids.map((i) => { const x = r.all.find((q) => q.id === i); return `<td>${x ? kN(kind === 'F' ? x.Fm : x.Fp) : '\u2013'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const ratio = (id) => { const c = data.classes.find((q) => q.id === id); return c; };
  return {
    name: 'Bolt property class calculator (ISO 898-1)',
    title: 'Bolt Grade Chart and Proof Load Calculator: ISO 898-1 Property Classes 8.8 10.9 12.9',
    desc: 'Property classes of metric bolts from ISO 898-1: tensile and yield strength, hardness, elongation, and the minimum breaking load and proof load of any thread M1.6 to M39 in kN and lbf. Classes 4.6 to 12.9.',
    h1: 'Bolt <strong>Property Class</strong> Calculator',
    crumb: 'Bolt property class calculator',
    lead: 'Strength, hardness and elongation of the property classes of metric bolts, and the breaking load and proof load of a thread in every class, from ISO 898-1.',
    intro: `Enter a metric thread (<strong>M10</strong>, <strong>M12x1.25</strong>) and, if you like, a property class (<strong>8.8</strong>, <strong>10.9</strong>, <strong>12.9</strong>). You get the stress area, the minimum breaking load, the proof load and the strength, hardness and elongation of the class, and the loads of all classes for that thread. The classes and their properties are Table 3 of ISO 898-1:2013; the loads are computed as the standard defines them, from the stress area. Nothing is sent anywhere: the calculation runs in your browser.`,
    testFile: 'test/bolt-class.test.mjs',
    script: 'bolt-class-page.js',
    rfq: 'Need fasteners or machined parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(
      field('val', 'Metric thread', { value: 'M10', mode: 'text', hint: 'M1.6 to M39; fine pitch from M8\u00d71 to M39\u00d73, for example M12x1.25.' }),
      field('cls', 'Property class (optional)', { options: [['', 'All classes']].concat(E.ids.map((i) => [i, i])), value: '8.8' }),
    )}</form>`,
    result: br.renderBoltClass(a),
    sections: `
<h2>Property classes of ISO 898-1 (Table 3)</h2>
<p>The two numbers of a class: the first is one hundredth of the nominal tensile strength in MPa, the second ten times the ratio of the nominal yield strength to it. Class 8.8: 800 MPa nominal, 0.8 \u00d7 800 = 640 MPa nominal yield. Minimum values below; the yield column is the lower yield R<sub>eL</sub> for 4.6 and 5.6, the 0.2 % proof stress R<sub>p0.2</sub> for 8.8 and up, and R<sub>pf</sub> for 4.8, 5.8 and 6.8, where the standard gives a value for the proof load ratio only (it is not a test result). A is the elongation after fracture of a machined specimen, Z the reduction of area. Class 8.8 has two rows because its minimum values change above 16 mm; 9.8 is for threads up to M16 only.</p>
${br.renderClassTable(data.classes)}
<p class="calc-hint">4.8, 5.8 and 6.8 have no elongation A in the standard: their elongation is measured on the full-size fastener (A<sub>f</sub> 0.24, 0.22 and 0.20 minimum). The hardness of 4.6 to 5.8 is limited to 220 HV, 209 HBW and 95.0 HRB; measured on the end of the bolt, 250 HV, 238 HBW or 99.5 HRB must not be exceeded.</p>

<h2>How the loads are defined</h2>
<ul>
<li><strong>Minimum breaking load</strong> F<sub>m,min</sub> = A<sub>s</sub> \u00d7 R<sub>m,min</sub>. For M10 class 8.8: ${esc(a.As.toFixed(1))} mm\u00b2 \u00d7 800 MPa = ${esc(kN(a.sel.Fm))} kN.</li>
<li><strong>Proof load</strong> F<sub>p</sub> = A<sub>s</sub> \u00d7 S<sub>p</sub>: the test load of the proof load test of the standard (section 9.6). M10 class 8.8: ${esc(a.As.toFixed(1))} \u00d7 580 MPa = ${esc(kN(a.sel.Fp))} kN. The proof stress is 0.88 to 0.94 of the yield stress of the class.</li>
<li><strong>Stress area</strong> A<sub>s</sub> = \u03c0/4 ((d<sub>2</sub> + d<sub>3</sub>)/2)\u00b2, the area of a rod with the mean of the pitch and minor diameters: the same definition as the <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a>. The standard prints A<sub>s,nom</sub> in its tables of loads.</li>
<li><strong>Which strength for 8.8.</strong> From 16 mm up the minimum tensile strength of class 8.8 is 830 MPa and the proof stress 600 MPa; up to 16 mm it is 800 and 580 MPa. M16: ${esc(E.analyze({ val: 'M16', cls: '8.8' }).sel.rm)} MPa; M20: ${esc(E.analyze({ val: 'M20', cls: '8.8' }).sel.rm)} MPa.</li>
</ul>

<h2>Worked examples</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">M10, class 8.8</th><td>A<sub>s</sub> ${esc(a.As.toFixed(1))} mm\u00b2; breaking load ${esc(kN(a.sel.Fm))} kN; proof load ${esc(kN(a.sel.Fp))} kN</td></tr>
<tr><th scope="row">M12, class 10.9</th><td>A<sub>s</sub> ${esc(b.As.toFixed(1))} mm\u00b2; breaking load ${esc(kN(b.sel.Fm))} kN; proof load ${esc(kN(b.sel.Fp))} kN</td></tr>
<tr><th scope="row">M10\u00d71.25 (fine), class 8.8</th><td>A<sub>s</sub> ${esc(fine.As.toFixed(1))} mm\u00b2, ${esc(((fine.As / a.As - 1) * 100).toFixed(1))} % more than M10\u00d71.5: breaking load ${esc(kN(fine.sel.Fm))} kN</td></tr>
</tbody></table></div>

<h2>Minimum breaking loads, coarse threads (kN)</h2>
<p>Computed as above for the classes of the standard, in the form of Table 4 of ISO 898-1. A dash: the class is not defined for that thread.</p>
${tab('F')}
<h2>Proof loads, coarse threads (kN)</h2>
${tab('P')}`,
    checks: [
      'The properties are Table 3 of ISO 898-1:2013, class by class. The table checks itself: the nominal tensile strength of every class is 100 \u00d7 its first number and the nominal yield is the product of the two numbers (8.8: 640, 10.9: 900, 12.9: 1080); and the proof load ratio of the standard (0.94, 0.91, ... 0.88) is S<sub>p</sub> divided by the minimum yield, which the tests recompute for all ten columns (<code>test/bolt-class.test.mjs</code>).',
      'The loads were compared with Tables 4 to 7 of the standard: 61 printed rows of stress area and loads for coarse and fine threads. The computed loads agree with every printed value within 0.6 %, which is the rounding of three significant figures plus the slightly different A<sub>s</sub> rounding of the standard; the stress area of the thread engine reproduces the printed A<sub>s,nom</sub> to its three significant figures.',
      'Scope is checked: threads outside M1.6 to M39, inch threads and class 9.8 above M16 are rejected with a message.',
    ],
    limits: [
      'Property classes of bolts, screws and studs only. Nuts have their own classes in ISO 898-2, which this page does not give; a nut of a lower class than the bolt can strip first.',
      'The loads are for a bolt tested in tension in the standard\u2019s way. Bolts with a low or countersunk head, a waisted shank or reduced thread engagement can carry less (the standard says so in its section 8.2). Shear, fatigue and temperature are not covered: the standard applies from 10 to 35 \u00b0C.',
      'The proof load is a test load, not a design load; the share of it to use as preload is a design decision (see the bolt torque calculator).',
      'Only ISO metric threads. Inch bolts are graded by SAE and ASTM standards, not by ISO 898-1.',
    ],
    faq: [
      ['What does bolt class 8.8 mean?', `The tensile strength is at least 800 MPa and the yield strength is 0.8 of 800, 640 MPa (the minimum is ${esc(String(ratio('8.8').rp02_min))} MPa for threads up to 16 mm). For M10 that is a breaking load of ${esc(kN(a.sel.Fm))} kN and a proof load of ${esc(kN(a.sel.Fp))} kN.`],
      ['What is the difference between 8.8, 10.9 and 12.9?', 'The tensile strength: 800, 1000 and 1200 MPa nominal (minimum 800, 1040 and 1220 MPa), and the yield 640, 900 and 1080 MPa nominal. A higher class is stronger but less ductile: the minimum elongation falls from 12 % to 9 % to 8 %.'],
      ['What is proof load?', 'The test load of the proof load test of ISO 898-1: the stress under proof load S<sub>p</sub> of the class times the stress area. It is smaller than the load at which the bolt yields: S<sub>p</sub> is 0.88 to 0.94 of the yield stress of the class.'],
      ['What is the stress area of an M10 bolt?', `${esc(a.As.toFixed(1))} mm\u00b2 for the coarse thread (58.0 mm\u00b2 in the standard). It is larger than the area of the minor diameter and smaller than that of the pitch diameter.`],
      ['What is the hardness of a class 10.9 bolt?', `${esc(String(ratio('10.9').hv[0]))} to ${esc(String(ratio('10.9').hv[1]))} HV, ${esc(String(ratio('10.9').hbw[0]))} to ${esc(String(ratio('10.9').hbw[1]))} HBW and ${esc(String(ratio('10.9').hrc[0]))} to ${esc(String(ratio('10.9').hrc[1]))} HRC. The <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a> turns a strength into a tightening torque.`],
      ['Is class 12.9 stronger than 10.9 in every use?', 'In tension, yes. The standard warns that 12.9 is to be used with care: the maker\u2019s capability, the service conditions and the tightening method matter, and the environment can cause stress corrosion cracking of coated and uncoated fasteners.'],
    ],
    related: 'See also the <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a>, the <a href="/tools/hex-nut-dimensions/">hex nut dimensions</a> and the <a href="/tools/socket-head-cap-screw-dimensions/">socket head cap screw dimensions</a>.',
    hub: '<a href="/tools/bolt-property-class-calculator/"><strong>Bolt property class calculator</strong></a>: strength, hardness and elongation of ISO 898-1 classes 4.6 to 12.9, and the breaking and proof load of any thread M1.6 to M39.',
    teaser: { mark: '// Bolt grades', title: 'Bolt property class calculator', body: 'Classes 8.8, 10.9, 12.9: strength, proof load and breaking load by thread.', cta: 'Open calculator →' },
  };
};

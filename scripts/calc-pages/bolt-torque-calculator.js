const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const [th, it, bt, br, il] = await Promise.all([
    import('../../tools/assets/thread.js'),
    import('../../tools/assets/inch-threads.js'),
    import('../../tools/assets/bolt-torque.js'),
    import('../../tools/assets/bolt-torque-render.js'),
    import('../../tools/assets/inch-limits.js'),
  ]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const TM = th.createThread(rd('thread-metric.json'));
  const TI = it.createInchThreads(rd('inch-threads.json'));
  const E = bt.createTorque({ TM, TI });
  const ex = { val: 'M10', strength: '640', pct: '75', force: '', torque: '', mode: 'K', K: '0.2', muth: '', mub: '', db: '' };
  const a = E.analyze(ex);
  const fr = E.analyze({ val: 'M12', strength: '640', pct: '75', mode: 'friction', muth: '0.12', mub: '0.14' });
  const inch = E.analyze({ val: '1/2-13', strength: '92', pct: '75', K: '0.2' });
  const back = E.analyze({ val: 'M10', torque: '40', K: '0.2' });
  const f1 = (v) => v.toFixed(1);
  // stress areas of the coarse metric threads and of the UNC series: geometry only
  const mrows = TM.sizes.filter((s) => s.coarse && s.d >= 3 && s.d <= 36).map((s) => [`M${s.d}`, String(s.coarse), f1(bt.stressArea('metric', s.d, s.coarse))]);
  const irows = TI.bySeries('UNC').filter((r) => r.d >= 0.25 && r.d <= 1).map((r) => [esc(r.name), String(r.n), (bt.stressArea('inch', r.d * 25.4, 25.4 / r.n) / bt.MM2_PER_IN2).toFixed(4)]);
  const m10 = E.analyze({ val: 'M10', force: '1', K: '0.2' });

  return {
    name: 'Bolt tightening torque calculator',
    title: 'Bolt Torque Calculator: Preload, Nut Factor K and Friction',
    desc: 'Free bolt torque calculator: preload from the bolt strength, torque from the nut factor K or from thread and bearing friction, stress area, N·m, ft·lb, in·lb. Metric and inch.',
    h1: 'Bolt <strong>Torque</strong> Calculator',
    crumb: 'Bolt torque calculator',
    lead: 'Tightening torque for a wanted preload, or the preload a torque gives, from the stress area and the nut factor or the friction coefficients.',
    intro: `Enter the thread (<strong>M10</strong>, <strong>M12x1.25</strong>, <strong>1/2-13</strong>), the strength of the bolt and the share of it to use as preload (<strong>75 %</strong>), and the nut factor <strong>K</strong>. You get the preload, the tightening torque in N·m, ft·lb and in·lb, and a table of how much K changes the answer. Instead of the strength you can enter the preload or the torque. The friction form (thread and under-head friction coefficients) shows where the torque goes. The strength is an input: take it from the fastener standard or the certificate of your bolt, this page lists no property classes and no recommended torques.`,
    testFile: 'test/bolt-torque.test.mjs',
    script: 'bolt-torque-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(
      field('val', 'Thread', { value: ex.val, mode: 'text', hint: 'For example M10, M12x1.25, 1/2-13 or #10-32. Units follow the thread: metric = MPa, kN, N·m, mm; inch = ksi, lbf, ft·lb, in.' }),
      field('strength', 'Strength of the bolt (yield or proof)', { value: ex.strength, hint: 'MPa for a metric thread, ksi for an inch thread. From the standard or the certificate.' }),
      field('pct', 'Share of the strength used as preload, %', { value: ex.pct, hint: 'From 1 to 100.' }),
      field('mode', 'Torque from', { options: [['K', 'Nut factor K'], ['friction', 'Friction coefficients']], value: 'K' }),
      field('K', 'Nut factor K', { value: ex.K, hint: 'A starting value often quoted for plain dry steel; use the figure for your finish and lubricant.' }),
    )}
    <div id="friction-fields" hidden>${grid(
      field('muth', 'Friction coefficient in the thread', { value: '', hint: 'For example 0.12.' }),
      field('mub', 'Friction coefficient under the head or nut', { value: '', hint: 'For example 0.14.' }),
      field('db', 'Effective bearing diameter (optional)', { value: '', hint: 'mm (inch thread: in). Empty = 1.3 × d.' }),
    )}</div>
    ${grid(
      field('force', 'Preload instead of the strength (optional)', { value: '', hint: 'kN for a metric thread, lbf for an inch thread.' }),
      field('torque', 'Torque instead (optional): the preload it gives', { value: '', hint: 'N·m for a metric thread, ft·lb for an inch thread.' }),
    )}
  </form>`,
    result: br.renderTorque(a),
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Stress area.</strong> The tensile stress area A<sub>s</sub> is the area that carries the load in a threaded part. Metric: A<sub>s</sub> = \u03c0/4 \u00b7 ((d<sub>2</sub> + d<sub>3</sub>) / 2)\u00b2 with d<sub>2</sub> = d \u2212 0.649519 P and d<sub>3</sub> = d \u2212 1.226869 P. Inch (ASME B1.1): A<sub>s</sub> = 0.7854 (D \u2212 0.9743 P)\u00b2. For M10 it is ${esc(f1(a.As))} mm\u00b2.</li>
<li><strong>Preload from the strength.</strong> F = (share / 100) \u00d7 strength \u00d7 A<sub>s</sub>. With ${esc(ex.strength)} MPa and ${esc(ex.pct)} % for M10: F = ${esc(f1(a.F / 1000))} kN.</li>
<li><strong>Nut factor form.</strong> T = K \u00b7 d \u00b7 F. K gathers all the friction into one number that must come from tests or from the supplier of the bolt and the lubricant. For M10, 1 kN of preload takes ${esc(f1(m10.T))} N\u00b7m at K = 0.2.</li>
<li><strong>Friction form.</strong> T = F \u00b7 (P / 2\u03c0 + \u03bc<sub>th</sub> d<sub>2</sub> / (2 cos 30\u00b0) + \u03bc<sub>b</sub> D<sub>b</sub> / 2): lifting the load along the thread, friction on the 60\u00b0 flank, friction under the head or nut at the effective diameter D<sub>b</sub>. The calculator shows the three parts and the K that the result is equivalent to.</li>
<li><strong>Torque to preload.</strong> Both forms are linear, so a torque gives F = T / (K \u00b7 d) in the nut factor form. The table "How much the nut factor matters" shows the spread: at the same torque a K of 0.1 gives twice the preload of a K of 0.2.</li>
</ul>

<h2>Worked examples</h2>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">M10, 640 MPa, 75 %, K = 0.2</th><td>A<sub>s</sub> ${esc(f1(a.As))} mm\u00b2, F = ${esc(f1(a.F / 1000))} kN, T = ${esc(br.fmt(a.T))} N\u00b7m (${esc(br.fmt(a.T / bt.NM_PER_FTLB))} ft\u00b7lb)</td></tr>
<tr><th scope="row">M12, 640 MPa, 75 %, \u03bc<sub>th</sub> = 0.12, \u03bc<sub>b</sub> = 0.14</th><td>F = ${esc(f1(fr.F / 1000))} kN, T = ${esc(br.fmt(fr.T))} N\u00b7m: lifting ${esc((fr.parts.lift / (fr.parts.lift + fr.parts.thread + fr.parts.bearing) * 100).toFixed(0))} %, thread friction ${esc((fr.parts.thread / (fr.parts.lift + fr.parts.thread + fr.parts.bearing) * 100).toFixed(0))} %, bearing friction ${esc((fr.parts.bearing / (fr.parts.lift + fr.parts.thread + fr.parts.bearing) * 100).toFixed(0))} %; equivalent K = ${esc(fr.Keq.toFixed(3))}</td></tr>
<tr><th scope="row">1/2-13, 92 ksi, 75 %, K = 0.2</th><td>A<sub>s</sub> ${esc(inch.As.toFixed(1))} mm\u00b2 (${esc((inch.As / bt.MM2_PER_IN2).toFixed(4))} in\u00b2), F = ${esc(br.fmt(inch.F / bt.N_PER_LBF))} lbf, T = ${esc(br.fmt(inch.T / bt.NM_PER_FTLB))} ft\u00b7lb</td></tr>
<tr><th scope="row">M10 with 40 N\u00b7m, K = 0.2</th><td>F = ${esc(f1(back.F / 1000))} kN (the torque divided by K \u00b7 d)</td></tr>
</tbody></table></div>
<p class="calc-hint">The strengths in the examples are numbers chosen for the example, not values of a property class.</p>

<h2>Tensile stress area</h2>
<p>Computed from the formulas above, for the coarse metric threads and the UNC inch series.</p>
<h3>Metric coarse threads</h3>
${table(['Thread', 'Pitch, mm', 'A<sub>s</sub>, mm\u00b2'], mrows)}
<h3>Unified inch UNC threads</h3>
${table(['Thread', 'Threads per inch', 'A<sub>s</sub>, in\u00b2'], irows)}`,
    checks: [
      'Only geometry and the two relations above are used. The page contains no table of property classes, no table of nut factors and no table of recommended torques: the strength, K or the friction coefficients are yours to enter, from the standard, the certificate or a test of your own joint.',
      'The stress area of M10 (58.0 mm\u00b2) and of 1/2-13 (0.1419 in\u00b2) is reproduced by the formulas; the metric formula is the definition from the mean of the pitch and minor diameters, the inch formula is the one in ASME B1.1 already used by the <a href="/tools/unified-inch-thread-chart/">unified inch thread chart</a>.',
      'The tests check the relations: torque and preload are inverse; the friction form equals the nut factor form when K is set to its equivalent; the shares of the three friction parts add to 100 %; the units (kN, lbf, N·m, ft·lb, in·lb, MPa, ksi) against exact conversion factors (<code>test/bolt-torque.test.mjs</code>).',
    ],
    limits: [
      'A torque is not a preload. Friction scatters from joint to joint, so the same torque gives a range of preloads; the table of K shows how wide it can be for one joint.',
      'Not covered: torque-angle and yield-controlled tightening, prevailing-torque (locking) nuts, thread-forming screws, joints with gaskets or soft washers, embedding and relaxation, combined loading, and any check of the joint under service load.',
      'No recommended torque is given. The share of the strength to use as preload is a design decision for the joint; the calculator only turns it into a torque.',
      'The effective bearing diameter of the friction form is 1.3 \u00d7 d when none is entered, an assumption; enter the real value for the head or nut.',
    ],
    faq: [
      ['How do I calculate bolt torque?', `Find the preload you want, F, and multiply by the nut factor K and the diameter d: T = K \u00b7 d \u00b7 F. For M10 with ${esc(f1(a.F / 1000))} kN and K = 0.2 that is ${esc(br.fmt(a.T))} N\u00b7m.`],
      ['What is the nut factor K?', 'A single number that stands for all the friction of the thread and under the head or nut: T = K \u00b7 d \u00b7 F. It depends on the surface finish and the lubricant and is not a property of the bolt size; take it from tests or from the supplier. The friction form of the calculator shows the K that given friction coefficients are equivalent to.'],
      ['Which strength do I enter?', 'The yield or proof strength of your bolt, in MPa (metric) or ksi (inch), from the fastener standard of its class or from the certificate. This page does not list classes, so that no value is taken from memory.'],
      ['Does lubricating the thread change the torque?', 'Yes: the torque for a given preload is proportional to K in the nut factor form, so a lower K needs a lower torque, and at the same torque a lower K gives more preload. The table of K on the page shows the effect for your bolt.'],
      ['How do I convert N·m to ft·lb?', '1 ft\u00b7lb is 1.3558 N\u00b7m. The result is shown in N·m, ft·lb and in·lb; the <a href="/tools/nm-to-ft-lb-converter/">Nm to ft-lb converter</a> handles other values.'],
      ['Does the calculator give a recommended torque?', 'No. It turns a preload, which you choose from the strength and the design of the joint, into a torque, and a torque back into a preload.'],
    ],
    related: 'See also the <a href="/tools/nm-to-ft-lb-converter/">Nm to ft-lb converter</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>, the <a href="/tools/unified-inch-thread-chart/">unified inch thread chart</a> and the <a href="/tools/thread-percentage-calculator/">thread percentage calculator</a>.',
    hub: '<a href="/tools/bolt-torque-calculator/"><strong>Bolt torque calculator</strong></a>: preload from the bolt strength and the share used, torque from the nut factor K or from thread and bearing friction, in N·m, ft·lb and in·lb.',
    teaser: { mark: '// Torque', title: 'Bolt torque calculator', body: 'Preload and tightening torque from the stress area, the nut factor or the friction coefficients.', cta: 'Open calculator →' },
  };
};

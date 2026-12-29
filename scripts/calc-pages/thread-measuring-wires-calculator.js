const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const w = await import('../../tools/assets/thread-wire.js');
  const { createThread } = await import('../../tools/assets/thread.js');
  const T = createThread(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'thread-metric.json'), 'utf8')));
  const n = (v, d = 4) => Number(v.toFixed(d)).toString();
  const l = T.limits(10, 1.5, 'g', 'H');
  const lo = w.overWires({ E: l.external.pitch.min, P: 1.5 }), hi = w.overWires({ E: l.external.pitch.max, P: 1.5 });
  const ex = w.overWires({ E: 9.026, P: 1.5 });
  const c60 = w.constants(60), c55 = w.constants(55), c29 = w.constants(29);
  const pitches = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6];
  const best = pitches.map((P) => [P, n(w.bestWire({ P }).W, 5), n(P * (c60.wireFactor * c60.bestWire - c60.pitchFactor), 5)]);

  return {
    name: 'Three-wire thread measurement calculator',
    title: 'Three-Wire Thread Measurement Calculator: M Over Wires and Best Wire Size',
    desc: 'Free three-wire thread measurement calculator: dimension over the wires M from the pitch diameter and back, best wire size for 60°, 55° and 29° threads, with ISO metric 6g/6h limits.',
    h1: 'Three-Wire <strong>Thread</strong> Measurement',
    crumb: 'Three-wire measurement',
    lead: 'The micrometer reading over three wires for a given pitch diameter, the best wire size and the pitch diameter from a reading.',
    intro: 'The three-wire method measures the pitch diameter of an external thread with a micrometer and three wires of equal diameter. Enter the pitch and the pitch diameter to get the reading M you should see, or enter the reading you measured to get the pitch diameter. The best wire size is calculated for you. For ISO metric threads choose the size and the tolerance class and the page gives the range of M that a good part must show, using the same pitch diameter limits as the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>.',
    testFile: 'test/calc-tools3.test.mjs',
    script: 'wire-page.js',
    rfq: 'Request a quote for threaded parts',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('angle', 'Thread type', { options: [['60', 'ISO metric and unified, 60°']], value: '60' }), field('P', 'Pitch P, mm', { value: '1.5' }), field('E', 'Pitch diameter E, mm', { value: '9.026' }))}
    ${grid(field('W', 'Wire diameter W, mm (empty = best wire)', { value: '' }), field('M', 'Measured dimension over the wires M, mm (optional)', { value: '' }))}
    <h3>ISO metric thread limits</h3>
    ${grid(field('msize', 'Size', { options: [['10', 'M10']], value: '10' }), field('mpitch', 'Pitch', { options: [['1.5', '1.5 (coarse)']], value: '1.5' }), field('mext', 'External tolerance class', { options: [['g', '6g'], ['h', '6h']], value: 'g' }))}
  </form>`,
    result: `<table class="calc-table"><tbody><tr><th scope="row">Dimension over the wires M</th><td><strong>${n(ex.M)} mm</strong></td></tr><tr><th scope="row">Wire diameter used</th><td>${n(ex.W, 5)} mm (best wire)</td></tr></tbody></table>
<h3>ISO metric thread: limits from the pitch diameter tolerance</h3>
<table class="calc-table"><tbody><tr><th scope="row">M10×1.5 6g, pitch diameter</th><td>${n(l.external.pitch.min, 3)} to ${n(l.external.pitch.max, 3)} mm</td></tr><tr><th scope="row">Best wire</th><td>${n(lo.W, 5)} mm</td></tr><tr><th scope="row">Dimension over the wires M</th><td><strong>${n(lo.M, 3)} to ${n(hi.M, 3)} mm</strong></td></tr></tbody></table>`,
    sections: `
<h2>Formulas</h2>
<ul>
<li><strong>Dimension over the wires:</strong> M = E + W · (1 + 1 ÷ sin(α ÷ 2)) − (P ÷ 2) ÷ tan(α ÷ 2), where α is the thread flank angle and E the pitch diameter.</li>
<li><strong>60° threads (ISO metric, unified):</strong> M = E + 3 W − 0.866025 P.</li>
<li><strong>55° (Whitworth):</strong> M = E + ${n(c55.wireFactor, 4)} W − ${n(c55.pitchFactor, 4)} P. <strong>29° (Acme):</strong> M = E + ${n(c29.wireFactor, 4)} W − ${n(c29.pitchFactor, 4)} P.</li>
<li><strong>Best wire size:</strong> W = P ÷ (2 · cos(α ÷ 2)); the wire then touches the flanks at the pitch diameter. For 60° threads W = 0.57735 P, and with that wire M = E + 0.866025 P.</li>
<li><strong>Pitch diameter from a reading:</strong> E = M − W · (1 + 1 ÷ sin(α ÷ 2)) + (P ÷ 2) ÷ tan(α ÷ 2).</li>
</ul>

<h2>Worked example: M10×1.5 6g</h2>
<p>The basic pitch diameter is 9.026 mm. The best wire is 0.57735 · 1.5 = <strong>${n(ex.W, 5)} mm</strong>, and M = 9.026 + 3 · ${n(ex.W, 5)} − 0.866025 · 1.5 = <strong>${n(ex.M, 3)} mm</strong>. For the class 6g limits of the pitch diameter, ${n(l.external.pitch.min, 3)} to ${n(l.external.pitch.max, 3)} mm, the reading over the best wire must lie between <strong>${n(lo.M, 3)} and ${n(hi.M, 3)} mm</strong>. A reading below the lower limit means the thread is cut too deep.</p>

<h2>Best wire size and M − E for 60° threads</h2>
<p>With the best wire the micrometer reads (√3 ÷ 2) · P above the pitch diameter.</p>
${table(['Pitch P, mm', 'Best wire W, mm', 'M − E, mm'], best)}

<h2>Constants for other flank angles</h2>
${table(['Flank angle', 'Wire factor 1 + 1/sin(α/2)', 'Pitch factor 0.5/tan(α/2)', 'Best wire ÷ P'], [[60, n(c60.wireFactor, 5), n(c60.pitchFactor, 5), n(c60.bestWire, 5)], [55, n(c55.wireFactor, 5), n(c55.pitchFactor, 5), n(c55.bestWire, 5)], [29, n(c29.wireFactor, 5), n(c29.pitchFactor, 5), n(c29.bestWire, 5)]])}`,
    checks: [
      'With the best wire on M10×1.5 the formula gives M = 9.026 + (√3 ÷ 2) · 1.5 = 10.325 mm; the tests compare it to the full formula and to the reverse calculation (pitch diameter recovered exactly).',
      'The constants for 55° (3.1657 and 0.9605) and 29° (4.9939 and 1.9333), widely used in workshop practice, are reproduced by the general formula in the tests.',
      'The ISO metric limits come from the same engine as the metric thread calculator, and the tests confirm that M moves one for one with the pitch diameter.',
    ],
    limits: [
      'Ideal thread geometry: the helix angle and flank angle errors are ignored. For single-start threads of ordinary length that effect is below the measurement uncertainty.',
      'The range of wire sizes that the thread standards allow is not built in; the best wire is a calculation result. Check the standard if your inspection must follow it.',
      'The ISO metric block covers external threads 6g and 6h at normal engagement. Other classes and unified threads need a different pitch diameter tolerance.',
      'The measured-reading check assumes the best wire.',
    ],
    faq: [
      ['How does the three-wire method work?', 'Three wires of equal diameter sit in the grooves, one on one side and two on the other. A micrometer over them gives M, which depends on the pitch diameter, the pitch and the wire diameter in a known way.'],
      ['What size wire should I use?', 'The best wire touches the flanks at the pitch diameter: 0.57735 times the pitch for a 60° thread. Wires of other diameters work but the formula needs their exact size.'],
      ['How do I get the pitch diameter from my micrometer reading?', 'Subtract the wire term and add the pitch term: E = M − 3 W + 0.866025 P for a 60° thread. Enter the reading above and the calculator does it.'],
      ['Why is my M reading too small?', 'The pitch diameter is too small, which means the thread has been cut too deep, or the wires are smaller than you entered. Measure the wires.'],
    ],
    related: 'See also the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> and the <a href="/tools/drill-point-depth-calculator/">drill point and depth calculator</a> for the hole before tapping.',
    hub: '<a href="/tools/thread-measuring-wires-calculator/"><strong>Three-wire thread measurement calculator</strong></a>: M over the wires, best wire size and pitch diameter, with ISO metric 6g/6h limits.',
    teaser: { mark: '// Threads', title: 'Three-wire measurement', body: 'Micrometer reading over the wires for a pitch diameter, best wire size, ISO metric limits.', cta: 'Open calculator →' },
  };
};

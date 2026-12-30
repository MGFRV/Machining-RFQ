module.exports = async ({ esc, grid, field }) => {
  const [ro, rr] = await Promise.all([import('../../tools/assets/roughness.js'), import('../../tools/assets/roughness-render.js')]);
  // an example profile (micrometres, 0.5 um apart): three waves of different length, made here so that the page can show a result without JavaScript
  const pts = [];
  for (let i = 0; i < 160; i++) { const x = i * 0.5; pts.push(0.9 * Math.sin((2 * Math.PI * x) / 20) + 0.35 * Math.sin((2 * Math.PI * x) / 7.3 + 1) + 0.15 * Math.sin((2 * Math.PI * x) / 3.1 + 2)); }
  const rows = []; for (let i = 0; i < pts.length; i += 8) rows.push(pts.slice(i, i + 8).map((q) => q.toFixed(3)).join(' '));
  const sample = rows.join('\n');
  const ex = { data: sample, dx: '0.5', n: '1', mean: 'subtract', cut: '1' };
  const a = ro.analyze(ex);
  const sine = (A, lam, N, per) => { const L = []; for (let i = 0; i < N; i++) { const x = (per * lam * i) / (N - 1); L.push(`${x} ${A * Math.sin((2 * Math.PI * x) / lam)}`); } return L.join('\n'); };
  const s = ro.analyze({ data: sine(1, 10, 801, 8) });
  const tri = []; for (let k = 0; k <= 16; k++) tri.push(`${k} ${k % 2 ? 1 : -1}`);
  const t = ro.analyze({ data: tri.join('\n') });
  const g = rr.g;
  return {
    name: 'Surface roughness parameter calculator (ISO 4287)',
    title: 'Surface Roughness Calculator: Ra, Rq, Rz, Rsk, Rku, RSm from a Profile (ISO 4287)',
    desc: 'Compute the roughness parameters Ra, Rq, Rz, Rp, Rv, Rt, Rsk, Rku, RSm, R\u0394q and Rmr from a profile you paste in, using the definitions of ISO 4287. Exact integration, any number of sampling lengths.',
    h1: 'Surface Roughness <strong>Parameter</strong> Calculator',
    crumb: 'Surface roughness parameters',
    lead: 'Ra, Rq, Rz, Rp, Rv, Rt, skewness, kurtosis, mean width and slope of a measured roughness profile, from the definitions of ISO 4287.',
    intro: `Paste the heights of a roughness profile (one per line, or two columns <em>x z</em>), say how far apart the points are, and get the parameters of <strong>ISO 4287</strong>: <strong>Ra, Rq, Rz, Rp, Rv, Rt, Rsk, Rku, RSm, R\u0394q</strong> and the material ratio Rmr(c). The profile is treated as straight lines between your points, so the integrals of the definitions are exact. The profile must already be a roughness profile: this calculator does not filter. Nothing is sent anywhere: the calculation runs in your browser.`,
    testFile: 'test/roughness.test.mjs',
    script: 'roughness-page.js',
    rfq: 'Need a surface finish on a machined part? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-field" id="data-field"><label for="data" id="l-data">Profile heights (one per line, rows of numbers, or x and z)</label><textarea id="data" name="data" rows="8" spellcheck="false" autocomplete="off">${esc(sample)}</textarea><p class="calc-hint">The heights above are an example (a sum of three waves, \u00b5m). Paste your own. Decimal comma is accepted.</p></div>
    ${grid(
      field('dx', 'Spacing of the points', { value: ex.dx, hint: 'Only when there is one column. In the unit of the heights, for example 0.5 for 0.5 \u00b5m.' }),
      field('n', 'Sampling lengths', { value: ex.n, hint: 'The profile is cut into this many equal parts; the parameter shown is their mean (Rt is over all). The usual number is 5; 1 for a short profile.' }),
      field('mean', 'Mean line', { options: [['subtract', 'Subtract the mean of each sampling length'], ['asis', 'My data are already about the mean line']], value: 'subtract' }),
      field('cut', 'Level c for Rmr (optional)', { value: ex.cut, hint: 'Depth below the highest peak, in the unit of the heights.' }),
      field('unit', 'Unit of the heights (label only)', { value: '\u00b5m', mode: 'text' }),
    )}
  </form>`,
    result: rr.renderRoughness(a, '\u00b5m'),
    sections: `
<h2>The parameters of ISO 4287</h2>
<ul>
<li><strong>Ra</strong>, arithmetical mean deviation: the mean of |Z(x)| over the sampling length. <strong>Rq</strong>, root mean square deviation: the square root of the mean of Z\u00b2.</li>
<li><strong>Rp, Rv, Rz</strong>: the highest peak, the deepest valley and their sum within a sampling length. <strong>Rt</strong> is the same sum over the whole evaluation length. In ISO 4287:1997 Rz is the maximum height of the profile; the older Rz of ISO 4287-1 was a ten-point height, and instruments that still measure it give different numbers.</li>
<li><strong>Rsk</strong>, skewness: the mean of Z\u00b3 divided by Rq\u00b3. Zero for a symmetric profile, negative for a profile with plateaus and deep valleys, positive for one with isolated peaks. <strong>Rku</strong>, kurtosis: the mean of Z\u2074 divided by Rq\u2074: 3 for a normal distribution of heights.</li>
<li><strong>RSm</strong>, mean width of the profile elements (a peak and the neighbouring valley), with the standard\u2019s default discrimination: peaks and valleys lower than 10 % of Rz or narrower than 1 % of the sampling length do not count.</li>
<li><strong>R\u0394q</strong>, root mean square slope, from the local slope of 3.2.9: (Z<sub>i+3</sub> \u2212 9Z<sub>i+2</sub> + 45Z<sub>i+1</sub> \u2212 45Z<sub>i\u22121</sub> + 9Z<sub>i\u22122</sub> \u2212 Z<sub>i\u22123</sub>) / (60 \u0394X). It depends on the spacing \u0394X of your points, and needs them equally spaced. <strong>Rmr(c)</strong>, the material ratio: the share of the length where the profile is above the level c.</li>
</ul>

<h2>Checks on known profiles</h2>
<p>For a sine wave of amplitude A the parameters have closed forms, and the calculator reproduces them:</p>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Profile</th><th scope="col">Parameter</th><th scope="col">Exact</th><th scope="col">Calculator</th></tr></thead><tbody>
<tr><th scope="row" rowspan="5">Sine, A = 1, 8 periods of 10</th><td>Ra</td><td>2A/\u03c0 = ${esc(g(2 / Math.PI, 4))}</td><td>${esc(g(s.Ra, 4))}</td></tr>
<tr><td>Rq</td><td>A/\u221a2 = ${esc(g(1 / Math.SQRT2, 4))}</td><td>${esc(g(s.Rq, 4))}</td></tr>
<tr><td>Rz</td><td>2A = 2</td><td>${esc(g(s.Rz, 4))}</td></tr>
<tr><td>Rku</td><td>1.5</td><td>${esc(g(s.Rku, 4))}</td></tr>
<tr><td>RSm</td><td>wavelength = 10</td><td>${esc(g(s.RSm, 4))}</td></tr>
<tr><th scope="row" rowspan="3">Triangle wave, A = 1</th><td>Ra</td><td>A/2 = 0.5</td><td>${esc(g(t.Ra, 4))}</td></tr>
<tr><td>Rq</td><td>A/\u221a3 = ${esc(g(1 / Math.sqrt(3), 4))}</td><td>${esc(g(t.Rq, 4))}</td></tr>
<tr><td>Rku</td><td>1.8</td><td>${esc(g(t.Rku, 4))}</td></tr>
</tbody></table></div>`,
    checks: [
      'The definitions of ISO 4287:1997, clause 4, are implemented as written: the integrals of |Z|, Z\u00b2, Z\u00b3 and Z\u2074 are evaluated exactly on the straight-line profile, not as sums of ordinates. The tests compare the result with closed forms: sine wave (Ra = 2A/\u03c0, Rq = A/\u221a2, Rz = 2A, Rsk = 0, Rku = 1.5, RSm = the wavelength, R\u0394q = 2\u03c0A/(\u03bb\u221a2)), triangle wave (Ra = A/2, Rq = A/\u221a3, Rku = 1.8) and square wave (Ra = Rq = A, Rku = 1) (<code>test/roughness.test.mjs</code>).',
      'Properties that must hold: scaling the heights by k scales Ra, Rq, Rz, Rp and Rv by k and leaves Rsk and Rku unchanged; reversing the sign swaps Rp with Rv and changes the sign of Rsk; adding a constant changes nothing when the mean is subtracted; Rz is never below Ra.',
    ],
    limits: [
      'The calculator does not filter. ISO 4287 defines the parameters on the roughness profile, the primary profile after the profile filters; a raw profile with form and waviness in it gives parameters that are too large. Filter the data in your instrument software first.',
      'The choice of the cut-off wavelength and of the evaluation length for a given Ra or Rz belongs to ISO 4288, which this page does not reproduce. Use the sampling length your drawing or the instrument\u2019s method calls for, and enter the number of sampling lengths here.',
      'Ordinates are joined by straight lines, as in the definitions; a coarse spacing of the points understates the peaks.',
      'R\u0394q depends on the spacing of the points and is not available for unevenly spaced x. The mean line is the mean of each sampling length, not the output of the standard\u2019s phase-correct filter.',
    ],
    faq: [
      ['How do I calculate Ra from a profile?', 'Subtract the mean line from the heights, take the absolute values and average them along the length: Ra = (1/l) \u222b |Z(x)| dx. For a sine wave of amplitude A that is 2A/\u03c0 = 0.637 A. Paste the heights above and the calculator does it, exactly for straight lines between the points.'],
      ['What is the difference between Ra and Rz?', 'Ra is an average of the deviations and hides single scratches or peaks; Rz is the highest peak plus the deepest valley in a sampling length and shows them. Two surfaces with the same Ra can have very different Rz.'],
      ['What do Rsk and Rku tell me?', 'Rsk is the skewness: negative for a surface with plateaus and valleys, positive for one with peaks. Rku is the kurtosis: above 3 for a surface with sharp peaks or deep valleys, below 3 for a flat-topped height distribution.'],
      ['Why does Rz on my instrument differ from this page?', 'ISO 4287:1997 defines Rz as the maximum height of the profile (peak plus valley) within a sampling length; older instruments and standards used a ten-point height under the same name. The instrument also filters the profile, which this page does not.'],
      ['How many sampling lengths do I use?', 'Use the number your drawing or instrument method specifies; many methods take five. Enter it above: the parameters are then the means of the sampling lengths, and Rt is over the whole length.'],
    ],
    related: 'See also the <a href="/tools/turning-surface-finish-calculator/">turning surface finish calculator</a> (the theoretical Ra of a feed and a nose radius), the <a href="/tools/iso-tolerance-grades-it/">ISO tolerance grades</a> and the <a href="/tools/iso-2768-general-tolerances/">ISO 2768 general tolerances</a>.',
    hub: '<a href="/tools/surface-roughness-parameter-calculator/"><strong>Surface roughness parameter calculator</strong></a>: Ra, Rq, Rz, Rsk, Rku, RSm, R\u0394q and Rmr of a pasted profile, from the definitions of ISO 4287.',
    teaser: { mark: '// Roughness', title: 'Surface roughness calculator', body: 'Ra, Rq, Rz, Rsk, Rku and more from a pasted profile, per ISO 4287.', cta: 'Open calculator →' },
  };
};

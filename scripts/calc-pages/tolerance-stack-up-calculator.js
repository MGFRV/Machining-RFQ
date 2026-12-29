module.exports = async ({ esc, field, grid, table }) => {
  const s = await import('../../tools/assets/stack-up.js');
  const r = s.stackUp(s.EXAMPLE);
  const rows3 = s.stackUp([{ nominal: 10, plus: 0.1, minus: 0.1, dir: 1 }, { nominal: 5, plus: 0.1, minus: 0.1, dir: -1 }]);
  // how worst case and RSS diverge as the number of identical dimensions grows
  const many = [2, 3, 4, 5, 6, 8, 10].map((n) => {
    const dims = Array.from({ length: n }, () => ({ nominal: 10, plus: 0.1, minus: 0.1, dir: 1 }));
    const x = s.stackUp(dims);
    return [n, `±${x.worst.half.toFixed(3)}`, `±${x.rss.half.toFixed(3)}`, `${((1 - x.rss.half / x.worst.half) * 100).toFixed(0)} %`];
  });

  return {
    name: 'Tolerance stack-up calculator',
    title: 'Tolerance Stack-Up Calculator: Worst Case and RSS',
    desc: 'Free 1D tolerance stack-up calculator: add dimensions with plus and minus tolerances, get the gap range by worst case and RSS (statistical) methods and see which dimension contributes most.',
    h1: 'Tolerance <strong>Stack-Up</strong> Calculator',
    crumb: 'Tolerance stack-up',
    lead: 'Worst-case and RSS gap of a chain of dimensions, with the contribution of each one.',
    intro: 'List the dimensions that make up a gap or a fit, with their nominal, plus and minus tolerance, and say whether each one adds to or subtracts from the gap. The calculator returns the smallest and largest possible gap by the worst-case method and by the statistical RSS method, and shows which dimension uses up most of the tolerance budget. Asymmetric tolerances are supported.',
    testFile: 'test/calc-tools2.test.mjs',
    script: 'stack-page.js',
    rfq: 'Request a quote for these parts',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('unit', 'Units', { options: [['mm', 'Millimetres'], ['in', 'Inches']], value: 'mm' }))}
    <div class="tbl-wrap"><table class="calc-table su-table"><thead><tr><th scope="col">Name</th><th scope="col">Direction</th><th scope="col">Nominal</th><th scope="col">+ tolerance</th><th scope="col">− tolerance</th><th scope="col"><span class="sr-only">Remove</span></th></tr></thead><tbody id="rows">${s.EXAMPLE.map(s.rowHtml).join('')}</tbody></table></div>
    <div class="calc-actions"><button type="button" id="add-row">Add a dimension</button><button type="button" id="reset">Reset to the example</button></div>
  </form>`,
    result: s.renderStack(r, 'mm'),
    sections: `
<h2>How the stack is calculated</h2>
<ol>
<li><strong>Direction.</strong> Each dimension either adds to the gap (+) or subtracts from it (−). A closed chain starts at one face of the gap and goes around to the other face; going against the direction of travel makes a dimension negative.</li>
<li><strong>Mean and half-range.</strong> An asymmetric tolerance such as 29.5 +0.2/−0 is converted to a mean of 29.6 and a half-range of 0.1. The mean gap is the sum of signed means.</li>
<li><strong>Worst case.</strong> The half-ranges add: gap = mean ± Σ half-range. This is the range if every part is at its limit in the worst direction.</li>
<li><strong>RSS.</strong> The half-ranges add in quadrature: gap = mean ± √Σ half-range². This assumes independent, centred, normally distributed dimensions with the tolerance equal to ±3σ, so about 99.7 % of assemblies fall inside.</li>
</ol>

<h2>Worked example</h2>
<p>A bearing sits in a housing bore 50 ±0.1 deep, behind it a 20 ±0.05 bearing and a spacer 29.5 +0.2/−0. The nominal gap is 50 − 20 − 29.5 = 0.5. The spacer's mean is 29.6, so the mean gap is <strong>${r.mean.toFixed(2)}</strong>. Half-ranges are 0.1, 0.05 and 0.1, their sum 0.25: the <strong>worst-case gap is ${r.worst.min.toFixed(2)} to ${r.worst.max.toFixed(2)}</strong>. The RSS half-range is √(0.01 + 0.0025 + 0.01) = ${r.rss.half.toFixed(2)}, so the statistical gap is <strong>${r.rss.min.toFixed(2)} to ${r.rss.max.toFixed(2)}</strong>. If the gap must never close, the worst-case minimum of ${r.worst.min.toFixed(2)} is the number to design to.</p>

<h2>Worst case versus RSS as the chain gets longer</h2>
<p>Ten identical dimensions of 10 ±0.1 mm, all adding to the gap. RSS rewards long chains and does nothing for a chain of two.</p>
${table(['Dimensions in the chain', 'Worst case, mm', 'RSS, mm', 'RSS tighter by'], many)}

<h2>Which method should I use?</h2>
<ul>
<li><strong>Worst case</strong> when a failure is unacceptable (safety, small batches, assemblies that cannot be adjusted) or the parts come from different processes with unknown distributions.</li>
<li><strong>RSS</strong> for large batches from processes in statistical control, where an occasional out-of-range assembly is acceptable or can be adjusted. It lets the parts have wider tolerances, which are cheaper to make.</li>
<li>Reduce the stack first by moving a dimension to the same datum, or by adding an adjustment (shim, slot). That is cheaper than tightening tolerances.</li>
</ul>`,
    checks: [
      'The worked example is tested: nominal gap 0.5, mean 0.4, worst case 0.15 to 0.65, RSS 0.25 to 0.55, and the shares of each dimension (40 %, 20 %, 40 %).',
      'RSS is always checked to be no larger than the worst-case range.',
      'Inputs with fewer than two dimensions or a negative tolerance are refused.',
    ],
    limits: [
      'One-dimensional chains only. Angles, tilts, and chains in two or three directions need a geometric analysis.',
      'RSS assumes independent, centred and normally distributed dimensions. Parts from the same machine and set-up are correlated and often off-centre, and then RSS is optimistic.',
      'Tolerances are taken as stated. The tool does not add thermal expansion, wear, deflection or measurement uncertainty.',
    ],
    faq: [
      ['What is tolerance stack-up?', 'The accumulation of the tolerances of several dimensions in a chain, which decides how much a gap, a fit or an overall length can vary in an assembly.'],
      ['What is the difference between worst case and RSS?', 'Worst case adds the tolerances arithmetically and guarantees the result. RSS adds them as the square root of the sum of squares, which is smaller and predicts what happens to most assemblies, but it is not a guarantee.'],
      ['How do I handle an asymmetric tolerance like +0.2/−0?', 'Turn it into a mean and a symmetric half-range: the mean is the nominal plus half the difference of the tolerances, the half-range is half the sum. This is what the calculator does.'],
      ['How many dimensions can I add?', 'Up to 30 dimensions. A chain of two to ten is typical.'],
    ],
    related: 'See also the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>, which gives the limits of a single fit, and the <a href="/tools/true-position-calculator/">true position calculator</a>.',
    hub: '<a href="/tools/tolerance-stack-up-calculator/"><strong>Tolerance stack-up calculator</strong></a>: worst-case and RSS gap of a chain of dimensions, asymmetric tolerances, contribution of each.',
    teaser: { mark: '// Stack-up', title: 'Tolerance stack-up', body: 'Worst-case and RSS gap of a chain of dimensions, and which dimension uses the budget.', cta: 'Open calculator →' },
  };
};

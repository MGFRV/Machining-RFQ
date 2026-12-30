module.exports = async ({ esc, field, grid, table }) => {
  const wage = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'tools', 'data', 'bls-machinist-wage.json'), 'utf8'));
  const wh = wage.hourly;
  const money = (x) => '$' + x.toFixed(2);
  const cost = await import('../../tools/assets/cost.js');
  const page = await import('../../tools/assets/cost-page.js');
  const v = { qty: '10', cur: '$', blank: '100', part: '40', density: '7.85', price: '2', scrap: '0', mrr: '10', farea: '200', frate: '20', handling: '2', inspect: '3', setup: '2', prog: '1', rate: '60', outside: '5', margin: '20' };
  const i = page.costInput(v);
  const r = cost.estimate(i);
  const f = cost.fmtMoney;
  const p = r.perPart;

  return {
    name: 'Machining cost estimator',
    title: 'Machining Cost Estimator: Price per Part from Your Own Rates',
    desc: 'Free machined part cost estimator: material, machine time, set-up, inspection and margin from your own rates, with a price table by quantity.',
    h1: 'Machining <strong>Cost</strong> Estimator',
    crumb: 'Cost estimator',
    lead: 'A transparent price-per-part estimate built from your own rates, with the effect of quantity.',
    intro: 'Enter the blank and part volume, the material price, how fast your process removes material, the shop rate and the one-off set-up time. The estimator shows what each part costs, where the money goes, and how the price per part falls as the batch grows. It contains no built-in prices or rates (the wage next to the rate field is a reference only): every number comes from you, which is why you can trust the arithmetic and should not mistake the result for a quotation.',
    testFile: 'test/calc-tools2.test.mjs',
    script: 'cost-page.js',
    rfq: 'Compare with a real price: request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    <p class="calc-warn">The numbers below are an <strong>example</strong> to show how the tool works. Replace every value with your own.</p>
    ${grid(field('qty', 'Quantity', { value: v.qty, mode: 'numeric' }), field('cur', 'Currency', { options: [['$', 'US dollar $'], ['€', 'Euro €'], ['£', 'Pound £']], value: v.cur }), field('rate', 'Shop rate per hour', { value: v.rate, hint: 'Machine plus operator, as you cost it.' }))}
    <p class="rate-ref" id="rate-ref"><strong>For scale, not a rate:</strong> US machinists (SOC ${esc(wage.occupation.split(' ')[0])}) earned a mean of <strong>${money(wh.mean)} per hour</strong> in May 2025: median ${money(wh.median)}, 10th to 90th percentile ${money(wh.p10)} to ${money(wh.p90)} (<a href="${esc(wage.url)}" rel="noopener">${esc(wage.source)}</a>, ${esc(wage.survey)}). That is the wage the worker is paid. A shop rate also has to cover the machine, tooling, overhead and profit, so it is higher. Enter your own rate above; the field is not filled from this figure.</p>
    ${grid(field('blank', 'Blank volume, cm³', { value: v.blank, hint: 'From the stock weight calculator or your CAD model.' }), field('part', 'Finished part volume, cm³', { value: v.part, hint: 'From the STL tool or CAD mass properties.' }), field('density', 'Density, g/cm³', { value: v.density }))}
    ${grid(field('price', 'Material price per kg', { value: v.price, hint: '0 if the customer supplies the material.' }), field('scrap', 'Scrap and kerf allowance, %', { value: v.scrap }), field('mrr', 'Average removal rate, cm³/min', { value: v.mrr, hint: 'Your real average including light cuts, not the tool maker maximum.' }))}
    ${grid(field('farea', 'Finishing area, cm² (optional)', { value: v.farea }), field('frate', 'Finishing rate, cm²/min', { value: v.frate }), field('handling', 'Load, unload and tool changes, min/part', { value: v.handling }))}
    ${grid(field('inspect', 'Inspection, min/part', { value: v.inspect }), field('setup', 'Set-up, hours per batch', { value: v.setup }), field('prog', 'Programming, hours per batch', { value: v.prog }))}
    ${grid(field('outside', 'Outside processes per part', { value: v.outside, hint: 'Plating, anodizing, heat treatment.' }), field('margin', 'Margin, %', { value: v.margin }))}
  </form>`,
    result: `${cost.renderEstimate(r)}${page.breaksHtml(i, '$')}`,
    sections: `
<h2>How the price is built</h2>
<ol>
<li><strong>Material.</strong> Blank volume × density ÷ 1000 gives kilograms; add the scrap allowance and multiply by the price per kg.</li>
<li><strong>Machining time.</strong> Material to remove (blank minus finished part) ÷ removal rate, plus finishing area ÷ finishing rate, plus the time to load, unload and change tools. Multiply by the shop rate.</li>
<li><strong>Inspection.</strong> Minutes per part × the same rate.</li>
<li><strong>Set-up and programming.</strong> This is paid once per batch, so each part carries its share: hours × rate ÷ quantity. It is why a single prototype costs many times more than a part in a batch of one hundred.</li>
<li><strong>Outside processes</strong> are added as they are, <strong>margin</strong> on top of the sum.</li>
</ol>

<h2>Worked example</h2>
<p>Blank 100 cm³ of steel (${esc(v.density)} g/cm³) at ${esc(v.price)} per kg, finished part 40 cm³, so 60 cm³ is removed. At an average removal rate of 10 cm³/min roughing takes 6 minutes, finishing 200 cm² at 20 cm²/min takes 10 minutes and handling 2 minutes: 18 minutes, which at 60 per hour is <strong>${f(p.machining)}</strong>. Material is <strong>${f(p.material)}</strong>, inspection <strong>${f(p.inspection)}</strong>, set-up and programming (3 hours × 60 ÷ 10 parts) <strong>${f(p.oneOff)}</strong>, outside processes <strong>${f(p.outside)}</strong>. The sum is ${f(p.subtotal)}; with a 20 % margin the price is <strong>${f(p.price)} per part</strong>, ${f(r.total)} for the batch.</p>

<h2>What usually moves the price most</h2>
<ul>
<li><strong>Quantity.</strong> Look at the table above: one-off cost is divided by the quantity, everything else stays per part.</li>
<li><strong>Material removed.</strong> A block that is 60 % chips costs machine time in proportion. Near-net-shape stock or a smaller blank cuts both time and material.</li>
<li><strong>Tolerance and finish.</strong> Tight tolerances and fine finishes slow the finishing cuts and add inspection time. Check what your drawing needs with the <a href="/tools/iso-2768-general-tolerances/">general tolerances</a> and <a href="/tools/iso-tolerance-grades-it/">IT grades</a> tools before specifying more than the function requires.</li>
<li><strong>Set-ups.</strong> Every extra clamping adds set-up time and a chance of error. Features that can be machined in one set-up are cheaper.</li>
</ul>`,
    checks: [
      'Every line of the worked example is recomputed by hand in the automated tests: material 1.57, machining 18.00, inspection 3.00, set-up 18.00, price 54.684 for 10 parts.',
      'The quantity table is tested: at quantity 1 the price is 249.084 and only the one-off share changes between quantities.',
      'Input checks refuse a part larger than the blank, a zero removal rate, a zero quantity and negative values.',
    ],
    limits: [
      'It is an estimate built from your numbers. It does not know your machine, tooling, fixtures or the real removal rate of your material, so the result is only as good as the inputs.',
      'Removal rate is one average number. Deep pockets, thin walls, long tool reach and difficult materials make the real rate much lower than a tool maker maximum.',
      'No tax, shipping, packaging, certificates or tooling wear are included unless you put them into the outside-process line.',
    ],
    faq: [
      ['How do I estimate the cost of a CNC machined part?', 'Split it into material, machine time, one-off set-up and programming, inspection and outside processes. Material and machine time scale with the quantity, set-up is shared by the batch. The estimator above does exactly this with your own rates.'],
      ['What shop rate should I use?', 'Use what the machine and operator really cost you per hour, including overhead. Rates differ widely between countries, machine types and 3-axis versus 5-axis work, which is why the tool does not fill one in. The BLS machinist wage shown next to the field is only a scale for the labour part.'],
      ['Why is one prototype so much more expensive than a batch?', 'Set-up, programming and first-article inspection take about the same time for one part as for one hundred. Dividing that time over a bigger batch is what lowers the price per part.'],
      ['Can I trust the result as a quote?', 'No. It is an estimate to compare options and to sanity-check a quote you received. A real quotation depends on the shop, the machine, the tooling and the market. Use the RFQ button to get real prices.'],
    ],
    related: 'Get the numbers it needs from the <a href="/tools/stock-weight-calculator/">stock weight calculator</a> and the <a href="/tools/stl-volume-calculator/">STL volume tool</a>; see the <a href="/tools/cutting-speed-feed-calculator/">cutting speed and feed calculator</a> for removal rates.',
    hub: '<a href="/tools/machining-cost-estimator/"><strong>Machining cost estimator</strong></a>: price per part from your own rates, with the effect of quantity.',
    teaser: { mark: '// Cost', title: 'Machining cost estimator', body: 'Material, machine time, set-up and margin from your own rates, with a price table by quantity.', cta: 'Open tool →' },
  };
};

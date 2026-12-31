const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [mm, mr] = await Promise.all([import('../../tools/assets/metals.js'), import('../../tools/assets/metals-render.js')]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'metals-monthly.json'), 'utf8'));
  const E = mm.createMetals(data);
  const v = { metal: 'copper', unit: 'tonne', years: '10' };
  const r = E.analyze(v);
  const last = mm.monthLabel(E.latestMonth());
  const wb = data.sources.worldBank, bls = data.sources.bls;
  const metalOpts = E.ids.map((id) => [id, E.series(id).name]);

  return {
    name: 'Metal prices',
    title: 'Metal Prices: Copper, Aluminium, Nickel, Zinc, Tin and Steel, Latest and Charts',
    desc: `Monthly metal prices that move machining material costs: copper, aluminium, nickel, zinc and tin (London Metal Exchange, World Bank data) and the US steel price index, with the latest value, change and a chart since 2000. Updated automatically. Latest: ${last}.`,
    h1: 'Metal <strong>Prices</strong>',
    crumb: 'Metal prices',
    lead: 'The monthly price of the metals behind machined parts, with the latest value, the change and a chart since 2000. Refreshed automatically from the original sources.',
    intro: `Pick a metal to see its latest monthly price, how it moved against last month and last year, and a chart for the period you choose. Copper, aluminium, nickel, zinc and tin are monthly averages of London Metal Exchange prices published by the World Bank; steel is the US producer price index of iron and steel from the Bureau of Labor Statistics. The latest month shown here is <strong>${esc(last)}</strong>. These are raw-metal benchmarks: use them to see the direction of material cost, not as the price of the bar or plate you buy.`,
    testFile: 'test/metals.test.mjs',
    script: 'metals-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('metal', 'Metal', { options: metalOpts, value: v.metal }), field('unit', 'Unit', { options: [['tonne', 'US$ per tonne'], ['kg', 'US$ per kg'], ['lb', 'US$ per lb']], value: v.unit }), field('years', 'Period', { options: mm.PERIODS, value: v.years }))}
  </form>`,
    result: mr.renderMetal(r),
    sections: `
<h2>All metals, latest month</h2>
<div id="metals-overview">${mr.renderOverview(E.overview())}</div>
<p>Prices are monthly averages in nominal US dollars. Steel is an index, so it has no price per ton here.</p>

<h2>Metals and the materials they move</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Series</th><th scope="col">Where it matters in machined parts</th></tr></thead><tbody>
<tr><th scope="row">Copper</th><td>Copper and its alloys: brass (copper with zinc) and bronze (copper with tin) bar and tube.</td></tr>
<tr><th scope="row">Zinc</th><td>The second component of brass; also galvanizing and zinc die casting.</td></tr>
<tr><th scope="row">Tin</th><td>Bronze and solder.</td></tr>
<tr><th scope="row">Aluminium</th><td>Aluminium alloys such as 6061 and 7075. The bar or plate price is the metal plus the alloying and mill premium.</td></tr>
<tr><th scope="row">Nickel</th><td>Nickel alloys, and stainless steels such as 304 and 316, which contain nickel; mills pass nickel moves on to stainless bar through alloy surcharges.</td></tr>
<tr><th scope="row">Steel index</th><td>The general direction of US steel prices, relevant to carbon and alloy steel bar and plate.</td></tr>
<tr><th scope="row">Titanium</th><td>Not shown: there is no free, reliable public price series for titanium. Ask suppliers for current prices.</td></tr>
</tbody></table></div>

<h2>What these prices are and are not</h2>
<ul>
<li><strong>Monthly averages, not live quotes.</strong> Exchange prices in real time are sold under licence by the exchanges. The World Bank publishes the monthly average of the London Metal Exchange settlement prices, free to reuse, in the first days of the following month. This page therefore always shows the last full month.</li>
<li><strong>Raw metal, not stock.</strong> Bar, plate and tube cost the metal price plus alloying, mill conversion, cutting and the supplier's margin, and these differ by supplier, size and country. The estimator link above fills the raw-metal price into the cost estimator so that you can add the premium you are quoted.</li>
<li><strong>US dollars, world benchmarks.</strong> The London Metal Exchange prices are quoted in US dollars and set the reference for most of the world; local prices add freight, duties and local premiums. The steel series is the one US-specific series.</li>
<li><strong>Preliminary steel values.</strong> The Bureau of Labor Statistics revises the latest months of the producer price index for up to four months after publication.</li>
</ul>

<h2>How the data stays current</h2>
<p>A small service on our infrastructure checks the original sources every six hours: the World Bank Commodity Price Data (the &ldquo;Pink Sheet&rdquo;) and the Bureau of Labor Statistics public data API. It accepts a download only if it passes checks (same units, months in order, no series shorter than before, nothing older than the data already stored), stores the whole history so that the charts need no further requests, and keeps the last good data when a source is down. When you open this page it asks that service for the latest data; if the service cannot be reached, the values from the last build of the page are shown instead.</p>
<p>Sources: ${esc(wb.name)} (${esc(wb.license)}, <a href="${esc(wb.url)}" rel="noopener">${esc(wb.url)}</a>); ${esc(bls.name)} (<a href="${esc(bls.url)}" rel="noopener">${esc(bls.url)}</a>).</p>`,
    checks: [
      'All 1,615 monthly values of the five metals (323 months each, January 2000 to the latest month) were read a second time from the same World Bank file with independent code: no differences.',
      'The same series from another publisher (the IMF, through FRED) agree with the World Bank values within 2.3 % in every month; the differences come from each publisher\'s own averaging. The steel index taken from the BLS data service equals the FRED copy of the same series in all 323 months.',
      'The unit of each column is read from the file and the page refuses a column that is not US dollars per metric ton; months must be unique and in order, positive, and complete from January 2000 (323 months per series).',
      'The conversions to kg and lb use 1 lb = 0.45359237 kg exactly; the change figures are computed from the stored values, not copied.',
      'The refresh service is tested with a synthetic spreadsheet: missing months, wrong units, shorter or older data, failing sources and the stored data surviving a failed run.',
    ],
    limits: [
      'Monthly averages only: no daily or live prices, no forward prices, no premiums, no stock prices.',
      'Nominal US dollars; no inflation adjustment and no currency conversion.',
      'Titanium, stainless steel grades and tool steels have no free public price series and are not shown; nickel and the steel index are only indirect guides to them.',
      'The steel series is an index of US producer prices (1982 = 100), not a price in dollars per ton, and its latest months are preliminary.',
    ],
    faq: [
      ['Where do these metal prices come from?', `Copper, aluminium, nickel, zinc and tin come from the World Bank Commodity Price Data (the Pink Sheet), which publishes monthly averages of London Metal Exchange settlement prices under a CC BY 4.0 licence. Steel is the US producer price index for iron and steel from the Bureau of Labor Statistics.`],
      ['Can I see the price right now?', 'Not for free and not legally on a public page: live and daily exchange prices are licensed data sold by the exchanges. The most recent free figure is the average of the last full month, which is what this page shows and refreshes automatically when a new month is published.'],
      ['Is this the price I will pay for bar or plate?', 'No. It is the price of the raw metal. Stock from a distributor includes alloying, mill conversion, cutting to length and margin, and varies by country and supplier. Use the page to see whether material cost is rising or falling, and ask your supplier for the real price.'],
      ['Are prices different in each country?', 'The exchange benchmark is in US dollars and is the same everywhere; what differs is freight, duties, taxes and local premiums, which are not free public data. The steel index on this page is specific to the United States.'],
      ['Why is there no titanium or stainless steel price?', 'There is no free, reliable public series for them. Stainless steel prices follow nickel to a large degree through alloy surcharges, so the nickel chart is the closest free guide.'],
    ],
    related: 'Use the raw-metal price in the <a href="/tools/machining-cost-estimator/">machining cost estimator</a> and get the weight of the stock from the <a href="/tools/stock-weight-calculator/">stock weight calculator</a>.',
    hub: '<a href="/tools/metal-prices/"><strong>Metal prices</strong></a>: monthly copper, aluminium, nickel, zinc, tin and steel index with a chart since 2000, refreshed automatically.',
    teaser: { mark: '// Metals', title: 'Metal prices', body: 'Monthly copper, aluminium, nickel, zinc, tin and the steel index, with a chart since 2000. Refreshes by itself.', cta: 'Open tool →' },
  };
};

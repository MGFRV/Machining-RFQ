#!/usr/bin/env node
/*
 * Builds the free engineering tools section: /tools/ (hub) and /tools/iso-286-fits-calculator/.
 * The calculator result tables are rendered here with the same engine the browser uses, so the static HTML
 * already contains correct numbers (worked examples, preferred fits) and the page works without JavaScript for reading.
 * Run: node scripts/build-tools.js   (also called from build-blog.js via package.json "build")
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE_URL = 'https://precisionmachining.co';
const TEMPLATE = fs.readFileSync(path.join(ROOT, 'scripts', 'templates', 'article.html'), 'utf8');
const DATE = '2026-12-29';
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const jsonLd = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const TOOL_CSS = `
    .article-content { min-width: 0; }
    .tool-card { border: 1px solid var(--c200); background: var(--white); padding: 24px; margin: 0 0 32px; }
    .calc-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 16px; }
    .calc-field label { display: block; font-size: 0.65rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: var(--c500); margin-bottom: 6px; }
    .calc-field input, .calc-field select { width: 100%; font-family: var(--mono); font-size: 0.95rem; padding: 10px 12px; border: 1px solid var(--c200); background: var(--c50); color: var(--c900); }
    .calc-field input:focus, .calc-field select:focus { outline: 2px solid var(--accent); outline-offset: 0; }
    .calc-hint { font-size: 0.7rem; color: var(--c500); margin: 4px 0 0; line-height: 1.5; }
    .calc-quick { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 16px; }
    .calc-actions a { font-family: var(--mono); font-size: 0.68rem; letter-spacing: 0.08em; border: 1px solid var(--accent); color: var(--accent); padding: 7px 12px; text-decoration: none; }
    .calc-field[hidden] { display: none; }
    .calc-quick button, .calc-actions button { font-family: var(--mono); font-size: 0.68rem; letter-spacing: 0.08em; border: 1px solid var(--c200); background: transparent; color: var(--c600); padding: 7px 12px; cursor: pointer; }
    .calc-quick button:hover, .calc-actions button:hover { border-color: var(--accent); color: var(--accent); }
    .calc-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
    .calc-fit { font-size: 1.05rem !important; text-transform: none !important; letter-spacing: 0 !important; margin: 4px 0 12px !important; }
    .tbl-wrap { overflow-x: auto; margin-bottom: 12px; position: relative; }
    .calc-table th, .calc-table td { white-space: nowrap; padding: 8px 10px; }
    .calc-table thead th { text-transform: none; letter-spacing: 0.02em; font-size: 0.68rem; white-space: normal; }
    .tool-card .calc-note { margin-top: 14px; }
    .calc-table tbody th { background: var(--c100); text-transform: none; letter-spacing: 0; font-size: 0.78rem; color: var(--c900); }
    .calc-error { color: #8a1c1c; font-size: 0.85rem; border-left: 3px solid #8a1c1c; padding: 8px 12px; background: #fbeeee; }
    .calc-warn { color: #7a5a00; font-size: 0.78rem; border-left: 3px solid #c9a227; padding: 8px 12px; background: #fdf7e3; margin: 8px 0; }
    .calc-note { font-size: 0.72rem; color: var(--c500); }
    #result { min-width: 0; overflow-x: auto; }
    #result > table.calc-table th, #result > table.calc-table td { white-space: normal; overflow-wrap: anywhere; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .code { background: var(--c900); color: #e8e8e8; padding: 14px 16px; font-family: var(--mono); font-size: 0.78rem; line-height: 1.55; overflow-x: auto; white-space: pre; margin: 0 0 12px; }
    .dropzone { border: 2px dashed var(--c300, #b9b9b9); background: var(--c50); padding: 24px; text-align: center; margin-bottom: 16px; }
    .dropzone.over { border-color: var(--accent); background: #eef3fa; }
    .dropzone label { display: block; font-size: 0.9rem; margin-bottom: 10px; }
    .su-table input, .su-table select { width: 100%; min-width: 90px; font-family: var(--mono); font-size: 0.85rem; padding: 6px 8px; border: 1px solid var(--c200); background: var(--c50); }
    .su-table .su-name { min-width: 170px; }
    .su-del { border: 1px solid var(--c200); background: transparent; cursor: pointer; padding: 4px 9px; font-size: 1rem; line-height: 1; color: var(--c600); }
    .calc-form h3 { margin: 18px 0 8px; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--c500); }
    .pref td.c { background: #eef3fa; } .pref td.t { background: #f3f1e6; } .pref td.i { background: #f6ebe7; }
    .pref b { color: var(--accent); }
    .std-list li { font-size: 0.8rem; }
    @media (max-width: 640px) { .calc-grid { grid-template-columns: 1fr; } }
    @media print { nav, footer, .article-sidebar, .calc-actions, .calc-quick { display: none !important; } .article-wrap { display: block; } }
`;

function page({ title, description, canonical, h1, lead, crumb, body, ld, category }) {
  let html = TEMPLATE;
  const sub = {
    '{{TITLE}}': esc(title), '{{DESCRIPTION}}': esc(description), '{{CANONICAL}}': esc(canonical), '{{JSONLD}}': ld,
    '{{CATEGORY}}': esc(category), '{{DATE_LABEL}}': 'Updated Dec 29, 2026', '{{H1}}': h1, '{{PREVIEW}}': esc(lead), '{{BODY}}': body,
  };
  html = html.replace(/<div class="breadcrumb">[\s\S]*?<\/div>/, `<div class="breadcrumb"><a href="/">Home</a><span>/</span><a href="/tools/">Tools</a><span>/</span><span>${esc(crumb)}</span></div>`);
  html = html.replace('<a href="/blog/" class="back-link">← Back to Blog</a>', '<a href="/tools/" class="back-link">← All tools</a>');
  html = html.replace('content="article"', 'content="website"');
  for (const [k, v] of Object.entries(sub)) html = html.split(k).join(v);
  html = html.replace('</style>', `${TOOL_CSS}  </style>`);
  html = html.replace(/<div class="sidebar-block">\s*<div class="sidebar-block-head">Related<\/div>[\s\S]*?<\/div>\s*<\/aside>/, `<div class="sidebar-block">
        <div class="sidebar-block-head">Related</div>
        <a href="/blog/cmm-inspection-explained-what-procurement-teams-need-to-know/" class="rel">CMM inspection explained</a>
        <a href="/blog/cnc-machining-for-aerospace-materials-tolerances-and-as9100-explained/" class="rel">Aerospace tolerances and AS9100</a>
        <a href="/blog/" class="rel">← All articles</a>
      </div>
    </aside>`);
  html = html.replace('</style>', '    .rel { font-size: 0.75rem; color: var(--c500); display: block; text-decoration: none; padding: 6px 0; } .rel:hover { color: var(--accent); }\n  </style>');
  return html;
}

// Commonly used fits (hole basis): the selection and the framed first choices follow Figure 12 of ISO 286-1:2010 (clause 5.3.4),
// compared against the page image on 29.12. Numbers in every cell are computed by the engine.
// k: c clearance group, t transition group, i interference group (the columns of the figure); p = framed (first choice)
const HOLE_BASIS = [
  ['H6', [['g5', 'c'], ['h5', 'c'], ['js5', 't'], ['k5', 't'], ['m5', 't'], ['n5', 'i'], ['p5', 'i']]],
  ['H7', [['f6', 'c'], ['g6', 'c', 1], ['h6', 'c', 1], ['js6', 't', 1], ['k6', 't', 1], ['m6', 't'], ['n6', 't', 1], ['p6', 'i', 1], ['r6', 'i', 1], ['s6', 'i', 1], ['t6', 'i'], ['u6', 'i'], ['x6', 'i']]],
  ['H8', [['e7', 'c'], ['f7', 'c', 1], ['h7', 'c', 1], ['js7', 't'], ['k7', 't'], ['m7', 't'], ['s7', 'i'], ['u7', 'i']]],
  ['H8', [['d8', 'c'], ['e8', 'c', 1], ['f8', 'c'], ['h8', 'c']]],
  ['H9', [['d8', 'c'], ['e8', 'c', 1], ['f8', 'c'], ['h8', 'c']]],
  ['H10', [['b9', 'c'], ['c9', 'c'], ['d9', 'c', 1], ['e9', 'c'], ['h9', 'c', 1]]],
  ['H11', [['b11', 'c', 1], ['c11', 'c', 1], ['d10', 'c'], ['h10', 'c']]],
];
// Shaft basis: Figure 13 of ISO 286-1:2010 (clause 5.3.4), same status as above.
const SHAFT_BASIS = [
  ['h5', [['G6', 'c'], ['H6', 'c'], ['JS6', 't'], ['K6', 't'], ['M6', 't'], ['N6', 'i'], ['P6', 'i']]],
  ['h6', [['F7', 'c'], ['G7', 'c', 1], ['H7', 'c', 1], ['JS7', 't', 1], ['K7', 't', 1], ['M7', 't'], ['N7', 't', 1], ['P7', 'i', 1], ['R7', 'i', 1], ['S7', 'i', 1], ['T7', 'i'], ['U7', 'i'], ['X7', 'i']]],
  ['h7', [['E8', 'c'], ['F8', 'c', 1], ['H8', 'c', 1]]],
  ['h8', [['D9', 'c'], ['E9', 'c'], ['F9', 'c'], ['H9', 'c']]],
  ['h9', [['E8', 'c'], ['F8', 'c', 1], ['H8', 'c', 1]]],
  ['h9', [['D9', 'c'], ['E9', 'c', 1], ['F9', 'c'], ['H9', 'c', 1]]],
  ['h9', [['B11', 'c', 1], ['C10', 'c'], ['D10', 'c', 1], ['H10', 'c']]],
];

async function main() {
  const { createIso286 } = await import('../tools/assets/iso286.js');
  const ui = await import('../tools/assets/iso286-ui.js');
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'iso286.json'), 'utf8'));
  const iso = createIso286(data);
  const sizeLimits = iso.sizeLimits;

  const exampleFit = (d, h, s) => ui.renderFit(iso.fit(d, h, s), sizeLimits);
  const typeOf = (d, h, s) => iso.fit(d, h, s);

  const fitRow = (basisHole, cell, nominal, hole) => {
    const [code, kind, framed] = cell;
    const h = hole ? code : basisHole; // hole=true: the listed codes are hole classes
    const s = hole ? basisHole : code;
    const f = typeOf(nominal, h, s);
    if (f.error) return `<td class="${kind}">${esc(h)}/${esc(s)}<br><span class="calc-note">n/a</span></td>`;
    const range = f.type === 'clearance' ? `${f.minClearance}…${f.maxClearance}` : f.type === 'interference' ? `${f.minInterference}…${f.maxInterference}` : `+${f.maxClearance} / −${f.maxInterference}`;
    const label = `${esc(h)}/${esc(s)}`;
    return `<td class="${kind}">${framed ? `<b>${label}</b>` : label}<br><span class="calc-note">${range}</span></td>`;
  };
  const prefTable = (rows, hole, nominal) => rows.map(([base, cells]) => `<tr><th scope="row">${esc(base)}</th>${cells.map((c) => fitRow(base, c, nominal, hole)).join('')}</tr>`).join('');

  const ex1 = exampleFit(36, 'H8', 'f7');
  const ex2 = exampleFit(36, 'H7', 'n6');
  const ex3 = exampleFit(36, 'H7', 's6');

  const typos = data.print_typos.map((t) => `<li>${esc(t.cls)} over ${t.from} to ${t.to} mm (Table ${t.table}): printed ES/es ${esc(t.printed_es)}, EI/ei ${esc(t.printed_ei)} µm</li>`).join('');

  const faq = [
    ['What does H7/g6 mean?', 'The capital letter H is the fundamental deviation of the hole and the number 7 is its tolerance grade IT7. The lower-case letter g and the number 6 describe the shaft. Both parts share one nominal size. H7/g6 is a hole-basis clearance fit: the hole has a lower deviation of zero and the shaft always ends below the nominal size.'],
    ['How do I know whether a fit has clearance, interference or is a transition fit?', 'Compare the limits of size. If the smallest hole is not smaller than the largest shaft the fit always has clearance. If the largest hole is not larger than the smallest shaft the fit always has interference. In every other case both are possible and the fit is a transition fit (ISO 286-1:2010, 3.3.3).'],
    ['What is the difference between the hole-basis and the shaft-basis system?', 'In the hole-basis system the hole has a lower deviation of zero (class H) and the fit is set by choosing the shaft class. In the shaft-basis system the shaft has an upper deviation of zero (class h) and the fit is set by choosing the hole class. The standard says to choose the hole-basis system for general use because it avoids an unnecessary multiplicity of tools such as reamers and of gauges, and to use the shaft-basis system only where it brings an unquestionable economic advantage (ISO 286-1:2010, 5.3.3).'],
    ['Up to which size does the calculator work?', 'From over 0 up to 3150 mm, the full range of Table 1 of ISO 286-1 (clause 4.1.2.3). Not every class exists in every size range: the calculator accepts the classes that ISO 286-2 tabulates for the size you enter and tells you when a class is not tabulated.'],
    ['Can I rely on these numbers for a drawing?', 'The values reproduce the printed tables of ISO 286-2:2010, but this page is a reference tool and not a substitute for the standard. For a drawing or a contract, check the class against the current edition of the standard and your own quality system.'],
  ];

  const body = `
<p>Enter a nominal size and a hole class, a shaft class, or both. The calculator returns the limit deviations, the limits of size and, for a fit, the minimum and maximum clearance or interference, using the ISO 286 system of limits and fits (tolerance grades IT1 to IT18, fundamental deviations A–ZC and a–zc, sizes up to 3150 mm).</p>

<div class="tool-card" id="calculator">
  <form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-grid">
      <div class="calc-field"><label for="d">Nominal size, mm</label><input id="d" name="d" inputmode="decimal" value="25" aria-describedby="d-hint" /><p class="calc-hint" id="d-hint">Over 0 up to 3150 mm</p></div>
      <div class="calc-field"><label for="hole">Hole class</label><input id="hole" name="hole" value="H7" list="hole-list" autocapitalize="off" spellcheck="false" /><p class="calc-hint">Capital letters, e.g. H7, F8, P7</p><datalist id="hole-list"></datalist></div>
      <div class="calc-field"><label for="shaft">Shaft class</label><input id="shaft" name="shaft" value="g6" list="shaft-list" autocapitalize="off" spellcheck="false" /><p class="calc-hint">Lower-case letters, e.g. g6, h6, p6</p><datalist id="shaft-list"></datalist></div>
    </div>
    <div class="calc-quick" role="group" aria-label="Common fits"></div>
  </form>
  <div id="result" aria-live="polite">${ui.renderFit(iso.fit(25, 'H7', 'g6'), sizeLimits)}</div>
  <div class="calc-actions"><button type="button" id="copy-link">Copy link to this result</button><button type="button" id="print">Print</button></div>
  <p class="calc-note">Sizes and deviations: µm = 0.001 mm. Clearance is positive, interference is shown as a positive magnitude. Leave one class empty to see a single class.</p>
  <noscript><p class="calc-warn">The calculator needs JavaScript. The example above and the tables below are plain HTML.</p></noscript>
</div>

<p class="calc-note">Ready-made tables by size for common fits: ${JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'fits.json'), 'utf8')).map(([a, b]) => `<a class="inline" href="/tools/fits/${a.toLowerCase()}-${b.toLowerCase()}/">${a}/${b}</a>`).join(', ')}.</p>

<h2>How the numbers are calculated</h2>
<ol>
<li><strong>Tolerance IT.</strong> The grade number in the class (7 in H7) and the nominal size select the standard tolerance from Table 1 of ISO 286-1:2010, clause 4.1.2.3 (repeated as Table 1 of ISO 286-2:2010). Size ranges are "over lower, up to and including upper".</li>
<li><strong>Fundamental deviation.</strong> The letter gives the deviation closest to the nominal size: EI for holes A–H, ES for holes J–ZC, es for shafts a–h and ei for shafts j–zc (ISO 286-1:2010, 4.1.2.5 and Tables 2 to 5; the resulting limit deviations are printed in ISO 286-2:2010, Tables 2 to 32). JS and js are placed symmetrically, ±IT/2.</li>
<li><strong>Other deviation.</strong> It follows from the first two: ES = EI + IT for holes, ei = es − IT for shafts (ISO 286-1:2010, 4.3.2.4, Figures 8 and 9).</li>
<li><strong>Delta correction.</strong> For holes K, M, N up to IT8 and P to ZC up to IT7 the tabulated value is increased by Δ = IT<sub>n</sub> − IT<sub>n−1</sub> between 3 and 500 mm (ISO 286-1:2010, 4.3.2.5 and Table 3). One special case is built in: M6 over 250 to 315 mm uses ES = −9 µm instead of the computed −11 µm (ISO 286-1:2010, Table 2, note b; it is also the value printed in the class-M table of ISO 286-2:2010).</li>
<li><strong>Fit.</strong> Minimum clearance = lower limit of the hole − upper limit of the shaft; maximum clearance = upper limit of the hole − lower limit of the shaft. A negative result is interference. The span of a fit is the sum of the two tolerances (ISO 286-1:2010, 3.3.1 to 3.3.4).</li>
</ol>

<h2>Worked examples</h2>
<p>Three fits at a nominal size of 36 mm: a clearance fit, a transition fit and an interference fit, calculated with the same engine as the calculator above.</p>
${ex1}${ex2}${ex3}

<h2>Preferred fits</h2>
<p>Commonly used fits, recomputed at Ø25 mm. The selection and the bold first-choice marking are those of Figures 12 and 13 of ISO 286-1:2010 (clause 5.3.4), compared with the printed figures. The numbers in every cell are computed by the calculator. Values in µm: clearance range, interference range, or maximum clearance / maximum interference for transition fits. Colours: blue clearance group, yellow transition group, red interference group.</p>
<h3>Hole-basis fits at Ø25 mm</h3>
<div class="tbl-wrap"><table class="calc-table pref"><tbody>${prefTable(HOLE_BASIS, false, 25)}</tbody></table></div>
<h3>Shaft-basis fits at Ø25 mm</h3>
<div class="tbl-wrap"><table class="calc-table pref"><tbody>${prefTable(SHAFT_BASIS, true, 25)}</tbody></table></div>

<h2>How this calculator was checked</h2>
<ul>
<li>The 6,896 limit-deviation pairs printed in ISO 286-2:2010 Tables 2 to 32 were extracted by the author from a licensed copy of the standard (every numeric cell). The engine reproduces 6,884 of them exactly. An independent review of 46 sampled pairs and all 404 values of Table 1 found no mismatch. The automated test in the repository covers Table 1 and a sample of 639 values; the full comparison needs the licensed PDF and cannot be re-run by readers. The other twelve contradict their own table's tolerance (upper minus lower deviation does not equal IT); the engine follows the rule of the standard there (listed below).</li>
<li>ISO 286-1:2010 was compared as well: all 404 values of Table 1 (21 size rows, grades IT01 to IT18) equal the values in the engine's data, the six worked examples of clause 4.3 (90 F7, 90 f7, 28 P9, 20 K7, 40 U6, 60 M6) are reproduced, the Δ values follow IT<sub>n</sub> − IT<sub>n−1</sub> in the rows checked, and the preferred-fit selection of Figures 12 and 13 matches. The comparison of Table 1 with the ISO 286-1 PDF was run once by script and the figures were compared by eye; the test suite in the repository repeats Table 1 and the worked examples and cannot re-run the PDF comparison.</li>
<li>Example 3 of clause 4.3.2 is printed with 28 mm in one place and 29 mm in another, and with IT7 where IT9 is meant; the engine and the tests use 28 mm and IT9, which give the printed deviations −22 and −74 µm.</li>
<li>The automated test suite and the generator scripts are in the site's repository (<code>tools/</code> and <code>test/iso286.test.mjs</code>). The ISO 286-2 tables themselves are not republished here.</li>
</ul>
<h3>Printed values that disagree with the standard's own rule</h3>
<ul>${typos}</ul>
<h3>Limits</h3>
<ul>
<li>Only classes that ISO 286-2 tabulates for the entered size are offered. Other combinations could be computed from ISO 286-1, but they are left out on purpose.</li>
<li>Over 500 mm the standard gives no delta correction and fewer letters; the calculator follows the tables.</li>
<li>Millimetres only. The calculator does not cover limits for angular sizes, general tolerances (ISO 2768), or the thermal and elastic effects that decide a real press fit.</li>
<li>ISO 286-2 Table 6 prints +25 µm for H1 over 2500 to 3150 mm while Table 1 gives IT1 = 26 µm for that range; the calculator uses Table 1.</li>
</ul>

<h2>Frequently asked questions</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}

<h2>Standards used</h2>
<ul class="std-list">
<li>ISO 286-1:2010, Geometrical product specifications (GPS) — ISO code system for tolerances on linear sizes — Part 1: Basis of tolerances, deviations and fits.</li>
<li>ISO 286-2:2010, … Part 2: Tables of standard tolerance classes and limit deviations for holes and shafts.</li>
</ul>
<p class="calc-note">The numerical values are facts taken from these standards; the standards remain © ISO. Buy the current edition for contractual use.</p>

<p>Need parts made to a fit class? <a href="/#rfq">Submit an RFQ</a> with the drawing and the fit callouts, and read how inspection is handled in <a href="/blog/cmm-inspection-explained-what-procurement-teams-need-to-know/">CMM inspection explained</a>.</p>

<script type="module" src="/tools/assets/iso286-page.js"></script>`;

  const url = `${SITE_URL}/tools/iso-286-fits-calculator/`;
  const title = 'ISO 286 Fits Calculator (H7/g6, up to 3150 mm)';
  const description = 'Free ISO 286 calculator: limit deviations, limits of size and clearance or interference for hole and shaft classes such as H7/g6, up to 3150 mm.';
  const ld = jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebApplication', name: 'ISO 286 Fits Calculator', url, description, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL }, dateModified: DATE },
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
        { '@type': 'ListItem', position: 3, name: 'ISO 286 Fits Calculator', item: url },
      ] },
    ],
  });

  const outDir = path.join(ROOT, 'tools', 'iso-286-fits-calculator');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), page({
    title, description, canonical: url, h1: 'ISO 286 <strong>Fits</strong> Calculator', crumb: 'ISO 286 fits calculator', category: 'free tools',
    lead: 'Hole and shaft tolerance classes, limit deviations and fits from ISO 286-1 and ISO 286-2, up to 3150 mm. Every step names the standard it comes from.',
    body, ld,
  }));

  // ---- IT grades lookup page --------------------------------------------------------------------------------
  {
    const itUrl = `${SITE_URL}/tools/iso-tolerance-grades-it/`;
    const it25 = iso.it(25, 7);
    const faqIt = [
      ['What is the IT7 tolerance for a 25 mm diameter?', `${it25} µm (${it25 / 1000} mm). The value is the same for a hole and a shaft: it is the width of the tolerance interval, not its position. The position comes from the letter of the class (H7, g7, …).`],
      ['What does a higher IT number mean?', 'A larger tolerance: the part may deviate more. IT1 is the tightest grade in the table above 500 mm, IT01 the tightest up to 500 mm, IT18 the coarsest. For one grade the tolerance also grows with the nominal size range.'],
      ['Is the IT grade the same as the class H7 or g6?', 'No. The class combines a letter (position of the interval relative to the nominal size) and the IT grade (its width). H7 is an interval of width IT7 starting at the nominal size; g6 is an interval of width IT6 lying just below it. The fits calculator turns classes into limit deviations.'],
      ['Which IT grade can a machine or process hold?', 'ISO 286 does not say. It defines the grades, not process capability. Capability depends on machine, tooling, material, part size and inspection method, so ask the shop for its capability data rather than relying on a general chart.'],
      ['Which sizes and grades are covered?', 'Nominal sizes over 0 up to 3150 mm. IT01 and IT0 exist only up to 500 mm; above 500 mm the table starts at IT1. For sizes up to and including 1 mm the notes to the ISO 286-2 tables exclude some high grades (IT14 to IT18 for class H, IT14 to IT16 for JS, h and js).'],
    ];
    const itBody = `
<p>Enter a nominal size to see the standard tolerance of every grade IT01 to IT18 for that size range, or type one grade to see only that value. The numbers are the standard tolerances of ISO 286-1:2010 (Table 1, repeated as Table 1 of ISO 286-2:2010).</p>
<div class="tool-card" id="calculator">
  <form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-grid">
      <div class="calc-field"><label for="d">Nominal size, mm</label><input id="d" name="d" inputmode="decimal" value="25" /><p class="calc-hint">Over 0 up to 3150 mm</p></div>
      <div class="calc-field"><label for="grade">Grade (optional)</label><input id="grade" name="grade" value="" placeholder="7 or IT7" autocapitalize="off" spellcheck="false" /><p class="calc-hint">Leave empty to list all grades</p></div>
    </div>
  </form>
  <div id="result" aria-live="polite">${ui.renderItTable(25, iso.it)}</div>
  <div class="calc-actions"><button type="button" id="copy-link">Copy link to this result</button></div>
  <noscript><p class="calc-warn">The lookup needs JavaScript. The example above is plain HTML.</p></noscript>
</div>

<h2>How to read a standard tolerance</h2>
<ol>
<li><strong>Find the size range.</strong> Ranges are "over lower, up to and including upper": 30 mm belongs to the range over 18 up to 30, 30.1 mm to over 30 up to 50. The tolerance is the same for every size inside one range.</li>
<li><strong>Pick the grade.</strong> The number after IT. A larger number is a larger, cheaper tolerance. Inside Table 1, IT12 to IT18 are exactly ten times IT7 to IT13 for every size range.</li>
<li><strong>Use it as a width.</strong> IT is the difference between the upper and the lower limit of size. Where the interval sits relative to the nominal size is decided by the fundamental deviation, the letter in the class designation (ISO 286-1:2010). To get limit deviations and fits, use the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>.</li>
</ol>

<h2>What this page does not claim</h2>
<ul>
<li>It does not say which IT grade a given machine or process achieves; ISO 286 defines grades, not process capability.</li>
<li>It is not a copy of Table 1: it returns the row for the size you enter, with the same values as the standard.</li>
<li>Millimetres only; no general tolerances (ISO 2768), no angular sizes.</li>
</ul>

<h2>How this lookup was checked</h2>
<ul>
<li>All 21 size rows of Table 1 were extracted from ISO 286-2:2010 and checked: for every row IT12 to IT18 equal ten times IT7 to IT13 (automated test).</li>
<li>The same values reproduce the tolerance widths of all 6,896 limit-deviation pairs printed in ISO 286-2 Tables 2 to 32 (upper minus lower deviation equals IT), except twelve printed values listed on the <a href="/tools/iso-286-fits-calculator/">fits calculator page</a>.</li>
<li>One printed inconsistency: ISO 286-2 Table 6 shows +25 µm for H1 over 2500 to 3150 mm while Table 1 gives IT1 = 26 µm; this page uses Table 1.</li>
</ul>

<h2>Frequently asked questions</h2>
${faqIt.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}

<h2>Standards used</h2>
<ul class="std-list">
<li>ISO 286-1:2010, Geometrical product specifications (GPS) — ISO code system for tolerances on linear sizes — Part 1: Basis of tolerances, deviations and fits.</li>
<li>ISO 286-2:2010, … Part 2: Tables of standard tolerance classes and limit deviations for holes and shafts.</li>
</ul>
<p class="calc-note">The numerical values are facts taken from these standards; the standards remain © ISO. Buy the current edition for contractual use.</p>
<p>Need parts to a specific grade? <a href="/#rfq">Submit an RFQ</a> with the drawing and tolerance callouts.</p>
<script type="module" src="/tools/assets/iso286-it-page.js"></script>`;
    const itTitle = 'ISO Tolerance Grades IT01–IT18 by Nominal Size';
    const itDesc = 'Look up the ISO 286 standard tolerance (IT grade) for any nominal size up to 3150 mm: IT7 for 25 mm, IT6, IT8 and every other grade.';
    const itLd = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebApplication', name: 'ISO tolerance grades (IT) lookup', url: itUrl, description: itDesc, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL }, dateModified: DATE },
        { '@type': 'FAQPage', mainEntity: faqIt.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: 'ISO tolerance grades', item: itUrl },
        ] },
      ],
    });
    const itDir = path.join(ROOT, 'tools', 'iso-tolerance-grades-it');
    fs.mkdirSync(itDir, { recursive: true });
    fs.writeFileSync(path.join(itDir, 'index.html'), page({
      title: itTitle, description: itDesc, canonical: itUrl, h1: 'ISO Tolerance <strong>Grades</strong> (IT)', crumb: 'ISO tolerance grades', category: 'free tools',
      lead: 'Standard tolerance of every grade IT01 to IT18 for any nominal size up to 3150 mm, straight from ISO 286.', body: itBody, ld: itLd,
    }));
  }

  // stock weight calculator
  {
    const stock = await import('../tools/assets/stock.js');
    const wUrl = `${SITE_URL}/tools/stock-weight-calculator/`;
    const ex = (shape, dims, length, unit, mat) => stock.stockWeight({ shape, dims, length, unit, density: stock.MATERIALS.find((m) => m.id === mat).density });
    const e1 = ex('round', [50], 100, 'mm', 'al6061');
    const e2 = ex('round', [2], 12, 'in', 'ss316');
    const e3 = ex('tube', [60, 5], 1000, 'mm', 'steel');
    const faqW = [
      ['How do you calculate the weight of a round bar?', 'Multiply the cross-section area (π × diameter² ÷ 4) by the length to get the volume, then by the density. For a 50 mm diameter 6061 aluminium bar 100 mm long: 1963.5 mm² × 100 mm = 196,350 mm³ = 196.35 cm³, times 2.70 g/cm³ = 530 g.'],
      ['Which density should I use for steel and stainless steel?', 'Carbon and alloy steels are close to 7.85 g/cm³. Austenitic stainless steels are slightly heavier: 7.93 g/cm³ for 304 and 7.98 g/cm³ for 316. These are typical values; a given heat can differ by 1 to 2 percent.'],
      ['Is the result the weight I will be charged for?', 'No. It is the theoretical weight of the dimensions you enter. Real bar is sold with mill tolerances, saw kerf and an allowance for facing and machining, and the finished part weighs less than the blank. Use the result to estimate material and shipping, and ask the shop for the exact blank size.'],
      ['Does the calculator work in inches and pounds?', 'Yes. Choose inches and enter sizes in inches; the answer is shown in both kilograms and pounds, and the optional price is per pound.'],
    ];
    const wBody = `
<p>Enter the shape, size, length and material of a blank. The calculator returns the theoretical weight of one piece and of the whole quantity, in kilograms and pounds, and an optional material cost. Every result has a button that opens an RFQ email with your blank already described.</p>

<div class="tool-card" id="calculator">
  <form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-grid">
      <div class="calc-field"><label for="shape">Shape</label><select id="shape" name="shape"><option value="round">Round bar</option></select></div>
      <div class="calc-field"><label for="material">Material</label><select id="material" name="material"><option value="steel">Carbon and alloy steel</option></select></div>
      <div class="calc-field"><label for="unit">Units</label><select id="unit" name="unit"><option value="mm">Millimetres</option><option value="in">Inches</option></select></div>
    </div>
    <div class="calc-grid">
      <div class="calc-field"><label for="dim1" id="dim1-label">Diameter, mm</label><input id="dim1" name="a" inputmode="decimal" value="50" /></div>
      <div class="calc-field" id="dim2-field" hidden><label for="dim2" id="dim2-label">Width, mm</label><input id="dim2" name="b" inputmode="decimal" value="" /></div>
      <div class="calc-field"><label for="length" id="len-label">Length, mm</label><input id="length" name="l" inputmode="decimal" value="100" /></div>
    </div>
    <div class="calc-grid">
      <div class="calc-field"><label for="qty">Quantity</label><input id="qty" name="q" inputmode="numeric" value="1" /></div>
      <div class="calc-field"><label for="price" id="price-label">Material price per kg (optional)</label><input id="price" name="p" inputmode="decimal" value="" /></div>
    </div>
  </form>
  <div id="result" aria-live="polite">${stock.renderStock(e1, 'mm')}<p class="calc-note">Example: Ø50 × 100 mm 6061 aluminium round bar. Density used: 2.7 g/cm³ (typical value, ±1–2 % by alloy).</p></div>
  <div class="calc-actions"><a class="inline" id="rfq-link" href="/#rfq">Request a quote for this blank</a><a class="inline" id="cost-link" href="/tools/machining-cost-estimator/">Estimate machining cost from this blank</a><button type="button" id="copy-link">Copy link to this result</button></div>
  <noscript><p class="calc-warn">The calculator needs JavaScript. The worked examples below are plain HTML.</p></noscript>
</div>

<h2>How the weight is calculated</h2>
<ol>
<li><strong>Cross-section area.</strong> Round bar: π d² ÷ 4. Square bar: a². Hex bar: (√3 ÷ 2) × s², s being the distance across flats. Flat bar and plate: thickness × width. Tube: π ÷ 4 × (D² − (D − 2t)²).</li>
<li><strong>Volume.</strong> Area × length.</li>
<li><strong>Weight.</strong> Volume × density. With area in mm², length in mm and density in g/cm³: kg = area × length × density ÷ 1,000,000.</li>
</ol>

<h2>Worked examples</h2>
<ul>
<li>Ø50 × 100 mm round bar, 6061 aluminium: <strong>${stock.fmtWeight(e1.kg)} kg</strong> (${stock.fmtWeight(e1.lb)} lb).</li>
<li>Ø2 in × 12 in round bar, 316 stainless steel: <strong>${stock.fmtWeight(e2.lb)} lb</strong> (${stock.fmtWeight(e2.kg)} kg).</li>
<li>Tube 60 × 5 mm, carbon steel, 1 m: <strong>${stock.fmtWeight(e3.kg)} kg</strong>.</li>
</ul>

<h2>Densities used</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Material</th><th scope="col">Density, g/cm³</th></tr></thead><tbody>${stock.MATERIALS.map((m) => `<tr><th scope="row">${esc(m.name)}</th><td>${m.density}</td></tr>`).join('')}</tbody></table></div>
<p class="calc-note">Densities are typical nominal values from common alloy datasheets. They are not taken from a standard and not guaranteed for a given heat; the mill certificate decides.</p>

<h2>How this calculator was checked</h2>
<ul>
<li>The formulas are plain geometry. The automated tests compare the engine with hand calculations: a Ø100 mm steel bar weighs 61.65 kg per metre, a 30 mm across-flats hex bar 6.12 kg per metre, a 50 × 5 mm steel tube 5.55 kg per metre.</li>
<li>Inch input is tested against the same part in millimetres, and pounds against kilograms (1 kg = 2.20462 lb).</li>
<li>The tests are in the site's repository (<code>test/stock.test.mjs</code>).</li>
</ul>
<h3>Limits</h3>
<ul>
<li>Theoretical weight of the entered size. It ignores mill tolerances, saw kerf, machining allowance and hollow or cored sections.</li>
<li>Standard stock sizes and the weight of finished parts with pockets and holes need a CAD model; this tool weighs blanks.</li>
</ul>

<h2>Frequently asked questions</h2>
${faqW.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}

<p>Have a drawing? <a href="/#rfq">Submit an RFQ</a> and we will find shops that can quote the part. See also the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a> and the <a href="/tools/iso-tolerance-grades-it/">tolerance grades lookup</a>.</p>
<script type="module" src="/tools/assets/stock-page.js"></script>`;
    const wTitle = 'Stock Weight Calculator: Bar, Plate, Tube (kg and lb)';
    const wDesc = 'Free weight calculator for round, square, hex and flat bar and tube in steel, stainless, aluminium, titanium, brass and plastics. mm or inch, kg or lb.';
    const wLd = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebApplication', name: 'Stock weight calculator', url: wUrl, description: wDesc, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL }, dateModified: DATE },
        { '@type': 'FAQPage', mainEntity: faqW.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: 'Stock weight calculator', item: wUrl },
        ] },
      ],
    });
    const wDir = path.join(ROOT, 'tools', 'stock-weight-calculator');
    fs.mkdirSync(wDir, { recursive: true });
    fs.writeFileSync(path.join(wDir, 'index.html'), page({
      title: wTitle, description: wDesc, canonical: wUrl, h1: 'Stock <strong>Weight</strong> Calculator', crumb: 'Stock weight', category: 'free tools',
      lead: 'Weight of a bar, plate or tube blank in kilograms and pounds, with an RFQ button.', body: wBody, ld: wLd,
    }));
  }

  // one page per common fit, numbers from the engine for every size range up to 500 mm
  const FITS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'fits.json'), 'utf8'));
  const fitSlug = (h, sh) => `${h.toLowerCase()}-${sh.toLowerCase()}`;
  const FIT_RANGES = Object.keys(data.it).map((k) => k.split('-').map(Number)).filter(([, to]) => to <= 500);
  const TYPE_NAME = { clearance: 'clearance', transition: 'transition', interference: 'interference' };
  for (const [h, sh] of FITS) {
    const rows = FIT_RANGES.map(([from, to]) => ({ from, to, f: iso.fit(to, h, sh) }));
    const ok = rows.filter((r) => !r.f.error);
    if (!ok.length) continue;
    const dev = (c) => `${ui.fmtDev(c.es)} / ${ui.fmtDev(c.ei)}`;
    const span = (f) => (f.type === 'clearance' ? `${f.minClearance} … ${f.maxClearance}` : f.type === 'interference' ? `${f.minInterference} … ${f.maxInterference}` : `+${f.maxClearance} / −${f.maxInterference}`);
    const tbl = rows.map((r) => (r.f.error
      ? `<tr><th scope="row">${r.from === 0 ? 'up to 3' : `over ${r.from} to ${r.to}`}</th><td colspan="4" class="calc-note">not tabulated in ISO 286-2</td></tr>`
      : `<tr><th scope="row">${r.from === 0 ? 'up to 3' : `over ${r.from} to ${r.to}`}</th><td>${dev(r.f.hole)}</td><td>${dev(r.f.shaft)}</td><td>${TYPE_NAME[r.f.type]}</td><td>${span(r.f)}</td></tr>`)).join('');
    // character of the fit across sizes, from the engine
    const groups = [];
    for (const r of ok) { const last = groups[groups.length - 1]; if (last && last.type === r.f.type) last.to = r.to; else groups.push({ type: r.f.type, from: r.from, to: r.to }); }
    const character = groups.length === 1
      ? `${h}/${sh} is a ${groups[0].type} fit in every size range up to ${ok[ok.length - 1].to} mm.`
      : `${h}/${sh} changes character with size: ${groups.map((g) => `${g.type} (${g.from === 0 ? 'up to' : `over ${g.from} to`} ${g.to} mm)`).join(', ')}.`;
    const f25 = iso.fit(25, h, sh);
    const name = `${h}/${sh}`;
    const faqF = [
      [`What does ${name} mean?`, `${h} is the hole tolerance class (fundamental deviation ${h.replace(/\d+/, '')}, tolerance grade IT${h.replace(/\D+/, '')}) and ${sh} is the shaft class (fundamental deviation ${sh.replace(/\d+/, '')}, grade IT${sh.replace(/\D+/, '')}). Both parts share one nominal size.`],
      !f25.error && [`What are the limits of ${name} at 25 mm?`, `Hole ${h}: ${ui.fmtDev(f25.hole.es)} / ${ui.fmtDev(f25.hole.ei)} µm, so ${ui.fmtMm(sizeLimits(25, f25.hole).min)} to ${ui.fmtMm(sizeLimits(25, f25.hole).max)} mm. Shaft ${sh}: ${ui.fmtDev(f25.shaft.es)} / ${ui.fmtDev(f25.shaft.ei)} µm, so ${ui.fmtMm(sizeLimits(25, f25.shaft).min)} to ${ui.fmtMm(sizeLimits(25, f25.shaft).max)} mm. ${f25.type === 'clearance' ? `Clearance ${f25.minClearance} to ${f25.maxClearance} µm.` : f25.type === 'interference' ? `Interference ${f25.minInterference} to ${f25.maxInterference} µm.` : `Transition: up to ${f25.maxClearance} µm clearance or ${f25.maxInterference} µm interference.`}`],
      [`Is ${name} a clearance, transition or interference fit?`, character],
    ].filter(Boolean);
    const others = FITS.filter(([a, b]) => !(a === h && b === sh)).slice(0, 12);
    const fBody = `
<p>${esc(character)} The table gives the limit deviations of the hole and the shaft in µm and the resulting clearance or interference for every size range up to 500 mm, calculated with the same engine as the <a href="/tools/iso-286-fits-calculator/?d=25&hole=${h}&shaft=${sh}">ISO 286 fits calculator</a> and based on ISO 286-2:2010.</p>
${f25.error ? '' : `<h2>Worked example: ${esc(name)} at Ø25 mm</h2>${ui.renderFit(f25, sizeLimits)}`}
<h2>${esc(name)} by size range</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Nominal size, mm</th><th scope="col">Hole ${esc(h)}: ES / EI, µm</th><th scope="col">Shaft ${esc(sh)}: es / ei, µm</th><th scope="col">Fit</th><th scope="col">Clearance or interference, µm</th></tr></thead><tbody>${tbl}</tbody></table></div>
<p class="calc-note">Clearance is shown as minimum … maximum, interference as minimum … maximum magnitude; for a transition fit the maximum clearance and maximum interference are shown. Deviations are in µm (0.001 mm).</p>
<p><a href="/tools/iso-286-fits-calculator/?d=25&hole=${h}&shaft=${sh}">Calculate ${esc(name)} for your own size →</a></p>
<h2>Frequently asked questions</h2>
${faqF.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
<h2>Other common fits</h2>
<ul>${others.map(([a, b]) => `<li><a href="/tools/fits/${fitSlug(a, b)}/">${esc(a)}/${esc(b)}</a></li>`).join('')}</ul>
<p>Drawing calls for ${esc(name)}? <a href="/#rfq">Submit an RFQ</a> with the drawing and we will find shops that hold this fit. For the tolerance of a single grade see the <a href="/tools/iso-tolerance-grades-it/">IT grades lookup</a>.</p>
<h2>Standard used</h2>
<ul class="std-list"><li>ISO 286-2:2010, Geometrical product specifications (GPS) — ISO code system for tolerances on linear sizes — Part 2: Tables of standard tolerance classes and limit deviations for holes and shafts.</li></ul>
<p class="calc-note">The values are facts taken from the standard, which remains © ISO. Buy the current edition for contractual use. Whether a fit suits an application depends on the design; this page gives the numbers only.</p>`;
    const fUrl = `${SITE_URL}/tools/fits/${fitSlug(h, sh)}/`;
    const fTitle = `${name} Fit: Tolerances and Clearance by Size (ISO 286)`;
    const fDesc = `${name} fit table to ISO 286: hole and shaft limit deviations and clearance or interference for every size range up to 500 mm, with a worked example at 25 mm.`;
    const fLd = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Article', headline: fTitle, description: fDesc, url: fUrl, dateModified: DATE, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL } },
        { '@type': 'FAQPage', mainEntity: faqF.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: `${name} fit`, item: fUrl },
        ] },
      ],
    });
    const fDir = path.join(ROOT, 'tools', 'fits', fitSlug(h, sh));
    fs.mkdirSync(fDir, { recursive: true });
    fs.writeFileSync(path.join(fDir, 'index.html'), page({
      title: fTitle, description: fDesc, canonical: fUrl, h1: `${esc(name)} <strong>Fit</strong>`, crumb: `${name} fit`, category: 'free tools',
      lead: `Limit deviations and clearance of ${name} for every size up to 500 mm, from ISO 286-2.`, body: fBody, ld: fLd,
    }));
  }

  // general tolerances ISO 2768
  {
    const gt = await import('../tools/assets/general-tol.js');
    const gUrl = `${SITE_URL}/tools/iso-2768-general-tolerances/`;
    const th = (arr) => arr.map((r) => `<th scope="col">${gt.fmtRange(r)}</th>`).join('');
    const rowsLin = ['f', 'm', 'c', 'v'].map((c) => `<tr><th scope="row">${c} (${gt.CLASSES_1[c]})</th>${gt.LINEAR[c].map((v) => `<td>${gt.fmtTol(v)}</td>`).join('')}</tr>`).join('');
    const rowsEdge = ['f', 'm', 'c', 'v'].map((c) => `<tr><th scope="row">${c}</th>${gt.EDGE[c].map((v) => `<td>±${v}</td>`).join('')}</tr>`).join('');
    const rowsAng = ['f', 'm', 'c', 'v'].map((c) => `<tr><th scope="row">${c}</th>${gt.ANGLE[c].map((a) => `<td>±${gt.fmtAngle({ degrees: a[0], minutes: a[1] })}</td>`).join('')}</tr>`).join('');
    const rowsForm = gt.CLASSES_2.map((c) => `<tr><th scope="row">${c}</th>${gt.STRAIGHTNESS[c].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('');
    const rowsPerp = gt.CLASSES_2.map((c) => `<tr><th scope="row">${c}</th>${gt.PERPENDICULARITY[c].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('');
    const rowsSym = gt.CLASSES_2.map((c) => `<tr><th scope="row">${c}</th>${gt.SYMMETRY[c].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('');
    const faqG = [
      ['What does ISO 2768-mK mean?', 'The note on a drawing refers to two parts of the standard. The letter m is the class of general tolerance for linear and angular dimensions (medium, part 1). The capital K is the class for form and position (part 2). Dimensions and features without their own tolerance are then held to those classes.'],
      ['What is the ISO 2768-m tolerance for a 50 mm dimension?', 'For a nominal size over 30 up to 120 mm, class m gives ±0.3 mm. Class f gives ±0.15 mm, class c ±0.8 mm and class v ±1.5 mm.'],
      ['Which class should a drawing use?', 'Part 1 asks you to choose the class from the ordinary accuracy of the workshop that will make the part. Medium (m) is the most common note on machined parts. A tolerance that matters for function should be written next to the dimension instead of left to the general note.'],
      ['Do general tolerances apply below 0.5 mm?', 'No. For nominal sizes below 0.5 mm the limit deviations have to be written next to the dimension.'],
      ['Where do the general tolerances not apply?', 'They do not apply to dimensions that have their own tolerance, to auxiliary (reference) dimensions, or to theoretically exact dimensions in a frame, and they apply only when the drawing refers to the standard.'],
    ];
    const gBody = `
<p>Pick the class from your drawing note (for example <strong>ISO 2768-mK</strong>) and enter the size. The calculator returns the general tolerance for linear dimensions, broken edges and angles (part 1) and for straightness, flatness, perpendicularity, symmetry and run-out (part 2).</p>

<div class="tool-card" id="calculator">
  <form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-grid">
      <div class="calc-field"><label for="cls1">Class, part 1 (size)</label><select id="cls1" name="c1"><option value="f">f, fine</option><option value="m" selected>m, medium</option><option value="c">c, coarse</option><option value="v">v, very coarse</option></select></div>
      <div class="calc-field"><label for="cls2">Class, part 2 (form, position)</label><select id="cls2" name="c2"><option value="H">H</option><option value="K" selected>K</option><option value="L">L</option></select></div>
      <div class="calc-field"><label for="size">Nominal size, mm</label><input id="size" name="size" inputmode="decimal" value="50" /></div>
    </div>
    <div class="calc-grid">
      <div class="calc-field"><label for="side">Shorter side of the angle, mm</label><input id="side" name="side" inputmode="decimal" value="30" /></div>
      <div class="calc-field"><label for="len">Length of the feature, mm</label><input id="len" name="len" inputmode="decimal" value="80" /></div>
    </div>
  </form>
  <div id="result" aria-live="polite"><p class="calc-note">Example: ISO 2768-mK, size 50 mm: linear ±0.3 mm.</p></div>
  <div class="calc-actions"><a class="inline" href="/#rfq">Request a quote for this drawing</a><button type="button" id="copy-link">Copy link to this result</button></div>
  <noscript><p class="calc-warn">The calculator needs JavaScript. The tables below are plain HTML.</p></noscript>
</div>

<h2>Part 1: linear and angular dimensions</h2>
<h3>Limit deviations for linear dimensions, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th>${th(gt.LINEAR_RANGES)}</tr></thead><tbody>${rowsLin}</tbody></table></div>
<p class="calc-note">Intervals: over the lower value, up to and including the upper value; the first interval includes 0.5 mm. Below 0.5 mm the deviations are written next to the dimension. A dash means there is no general tolerance in that cell.</p>
<h3>External radii and chamfer heights (broken edges), mm</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th>${th(gt.EDGE_RANGES)}</tr></thead><tbody>${rowsEdge}</tbody></table></div>
<h3>Angular dimensions, by length of the shorter side of the angle, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th>${th(gt.ANGLE_RANGES)}</tr></thead><tbody>${rowsAng}</tbody></table></div>
<p class="calc-note">Classes f and m share one row of the angle table.</p>

<h2>Part 2: form and position</h2>
<h3>Straightness and flatness, mm, by nominal length</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th>${th(gt.FORM_RANGES)}</tr></thead><tbody>${rowsForm}</tbody></table></div>
<p class="calc-note">Straightness is chosen from the length of the feature, flatness from the longer side of the surface or from its diameter.</p>
<h3>Perpendicularity, mm, by length of the shorter side of the angle</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th>${th(gt.POS_RANGES)}</tr></thead><tbody>${rowsPerp}</tbody></table></div>
<h3>Symmetry, mm (diametral), by length of the shorter side</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class</th>${th(gt.POS_RANGES)}</tr></thead><tbody>${rowsSym}</tbody></table></div>
<h3>Circular run-out, mm</h3>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Class H</th><th scope="col">Class K</th><th scope="col">Class L</th></tr></thead><tbody><tr><td>${gt.RUNOUT.H}</td><td>${gt.RUNOUT.K}</td><td>${gt.RUNOUT.L}</td></tr></tbody></table></div>
<p class="calc-note">Parallelism equals the size tolerance between the two features, and roundness equals the diameter tolerance but not more than the run-out tolerance. Cylindricity, profile, angularity, position, total run-out and similar tolerances have no general tolerance in part 2.</p>

<h2>How to write it on a drawing</h2>
<ul>
<li>Part 1 only: <code>ISO 2768-m</code>.</li>
<li>Parts 1 and 2: <code>ISO 2768-mK</code>, the part 1 letter first, then the part 2 letter.</li>
<li>Where a casting or forging meets a machined surface, the larger of the two general tolerances applies.</li>
</ul>

<h2>How this page was checked</h2>
<ul>
<li>Every number was transcribed by the author from a licensed copy of the standard text (part 1) and of a national edition harmonized with ISO 2768-2 (part 2) and compared cell by cell with the page images, not with extracted text. The automated tests (<code>test/general-tol.test.mjs</code>) repeat each cell and check that tolerances never shrink with size or with a coarser class.</li>
<li>Part 1 intervals above 4000 mm that appear in some national editions are not reproduced here because they are not part of the ISO table.</li>
</ul>
<h3>Limits</h3>
<ul>
<li>The tolerances apply only if the drawing refers to the standard. Standards are revised and replaced; check the current status with your standards body before citing it in a contract.</li>
<li>General tolerances are an ordinary workshop accuracy, not a promise for every process. For a tight feature, write the tolerance next to the dimension.</li>
</ul>

<h2>Frequently asked questions</h2>
${faqG.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}

<h2>Standards used</h2>
<ul class="std-list">
<li>ISO 2768-1:1989, General tolerances — Part 1: Tolerances for linear and angular dimensions without individual tolerance indications.</li>
<li>ISO 2768-2:1989, General tolerances — Part 2: Geometrical tolerances for features without individual tolerance indications.</li>
</ul>
<p class="calc-note">The numerical values are facts taken from these standards; the standards remain © ISO. Buy the current edition for contractual use.</p>
<p>Drawing with ISO 2768 on it? <a href="/#rfq">Submit an RFQ</a>. See also the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a> and the <a href="/tools/stock-weight-calculator/">stock weight calculator</a>.</p>
<script type="module" src="/tools/assets/general-tol-page.js"></script>`;
    const gTitle = 'ISO 2768 General Tolerances Table and Calculator (m, K)';
    const gDesc = 'ISO 2768-1 and -2 tables and a free calculator: general tolerances for linear and angular dimensions (f, m, c, v) and form and position (H, K, L).';
    const gLd = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebApplication', name: 'ISO 2768 general tolerances calculator', url: gUrl, description: gDesc, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL }, dateModified: DATE },
        { '@type': 'FAQPage', mainEntity: faqG.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: 'ISO 2768 general tolerances', item: gUrl },
        ] },
      ],
    });
    const gDir = path.join(ROOT, 'tools', 'iso-2768-general-tolerances');
    fs.mkdirSync(gDir, { recursive: true });
    fs.writeFileSync(path.join(gDir, 'index.html'), page({
      title: gTitle, description: gDesc, canonical: gUrl, h1: 'ISO 2768 <strong>General Tolerances</strong>', crumb: 'ISO 2768', category: 'free tools',
      lead: 'Tolerances for dimensions without their own tolerance: classes f, m, c, v and H, K, L.', body: gBody, ld: gLd,
    }));
  }

  // metric threads: calculator page and one page per ISO 262 size
  const thr = await import('../tools/assets/thread.js');
  const THREAD_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'thread-metric.json'), 'utf8'));
  const TH = thr.createThread(THREAD_DATA);
  const f3 = (v) => v.toFixed(3);
  const tSlug = (d) => `m${String(d).replace('.', '-')}`;
  const tStd = [
    'ISO 262:2023, ISO general purpose metric screw threads — Selected sizes for bolts, screws, studs and nuts.',
    'ISO 965-1, ISO general purpose metric screw threads — Tolerances — Part 1: Principles and basic data.',
    'ISO 68-1, ISO general purpose screw threads — Basic and design profiles — Part 1: Metric screw threads.',
  ];
  const tStdHtml = `<h2>Standards used</h2><ul class="std-list">${tStd.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<p class="calc-note">The numerical values are facts taken from these standards; the standards remain © ISO. Buy the current edition for contractual use. Limits are for tolerance grade 6 and the normal length of engagement.</p>`;
  const tChecked = `<h2>How this was checked</h2>
<ul>
<li>Sizes and pitches were compared with the page images of ISO 262:2023 Table 1. Tolerances and fundamental deviations (grade 6, positions g, h, G, H, all of which exist in ISO 965-1) were transcribed by the author from a licensed copy of a national edition based on ISO 965-1 and checked for consistency: each tolerance follows the grade ratios and the printed formulas to rounding, and the fundamental deviations were compared with the page image.</li>
<li>The basic-profile formulas (ISO 68-1) reproduce 35 printed limits of internal threads to 0.001 mm; the automated tests (<code>test/thread.test.mjs</code>) repeat 30 of them, M10 6g/6H and M8 6g.</li>
</ul>
<h3>Limits</h3>
<ul>
<li>Only the medium tolerance classes 6g, 6h (external) and 6H, 6G (internal) are calculated, for the normal length of engagement. Other classes, short and long engagement, and coated threads are not covered.</li>
<li>Only the sizes of ISO 262:2023 Table 1 are offered. Limits before coating apply unless the drawing says otherwise.</li>
</ul>`;

  // main page
  {
    const tUrl = `${SITE_URL}/tools/metric-thread-calculator/`;
    const faqT = [
      ['What is the pitch of an M10 thread?', 'The coarse pitch of M10 is 1.5 mm. ISO 262 also lists the fine pitches 1.25 mm and 1 mm. If the drawing says only M10, the coarse pitch is meant.'],
      ['What do 6g and 6H mean?', 'The number is the tolerance grade (6, the medium class) and the letter is the position of the tolerance interval: lower-case for external threads (g leaves a small allowance below the nominal size, h has none) and capital for internal threads (H starts at the nominal size, G adds an allowance). 6H/6g is the common medium fit of a nut and a bolt.'],
      ['What is the pitch diameter?', 'The diameter of an imaginary cylinder that cuts the thread so that the width of the groove equals the width of the ridge. It decides how tight the thread fits. For an M10 thread with a 1.5 mm pitch the basic pitch diameter is 9.026 mm.'],
      ['What hole size do I drill before tapping?', 'The hole is the minor diameter of the internal thread, so it must lie between the minimum and maximum minor diameter D1 of the tolerance class. The calculator gives that range for 6H; for M10 it is 8.376 to 8.676 mm.'],
    ];
    const rows = TH.sizes.filter((x) => x.coarse).map((x) => { const r = TH.limits(x.d, x.coarse, 'g', 'H'); return `<tr><th scope="row"><a href="/tools/threads/${tSlug(x.d)}/">M${x.d}</a></th><td>${x.coarse}</td><td>${f3(r.basic.D2)}</td><td>${f3(r.basic.D1)}</td><td>${f3(r.external.major.max)} / ${f3(r.external.major.min)}</td><td>${f3(r.internal.minor.min)} / ${f3(r.internal.minor.max)}</td></tr>`; }).join('');
    const body = `
<p>Choose a thread size from ISO 262, the pitch, and the tolerance classes. The calculator returns the basic dimensions and the limits of size of the external thread (class 6g or 6h) and of the internal thread (class 6H or 6G), including the hole size before tapping.</p>
<div class="tool-card" id="calculator">
  <form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-grid">
      <div class="calc-field"><label for="size">Thread size</label><select id="size" name="d"><option value="10">M10</option></select></div>
      <div class="calc-field"><label for="pitch">Pitch, mm</label><select id="pitch" name="p"><option value="1.5">1.5 (coarse)</option></select></div>
      <div class="calc-field"><label for="ext">External class (bolt)</label><select id="ext" name="ext"><option value="g">6g</option><option value="h">6h</option></select></div>
    </div>
    <div class="calc-grid">
      <div class="calc-field"><label for="int">Internal class (nut, tapped hole)</label><select id="int" name="int"><option value="H">6H</option><option value="G">6G</option></select></div>
    </div>
  </form>
  <div id="result" aria-live="polite">${(() => { const r = TH.limits(10, 1.5, 'g', 'H'); return `<p class="calc-note">Example: M10×1.5, 6g / 6H. Pitch diameter ${f3(r.basic.D2)} mm basic; external major diameter ${f3(r.external.major.max)} to ${f3(r.external.major.min)} mm; hole before tapping ${f3(r.internal.minor.min)} to ${f3(r.internal.minor.max)} mm.</p>`; })()}</div>
  <div class="calc-actions"><a class="inline" id="rfq-link" href="/#rfq">Request a quote for this thread</a><button type="button" id="copy-link">Copy link to this result</button></div>
  <noscript><p class="calc-warn">The calculator needs JavaScript. The table below is plain HTML.</p></noscript>
</div>
<h2>Coarse-pitch sizes, 6g / 6H</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Size</th><th scope="col">Pitch</th><th scope="col">Pitch diameter</th><th scope="col">Minor diameter D1</th><th scope="col">Major diameter 6g, max / min</th><th scope="col">Hole before tapping 6H, min / max</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="calc-note">All values in mm. Click a size for the fine pitches and the full table.</p>
<h2>How the numbers are calculated</h2>
<ol>
<li><strong>Basic profile.</strong> Pitch diameter = d − 0.649519 P; minor diameter of the internal thread D1 = d − 1.082532 P (ISO 68-1).</li>
<li><strong>Tolerance and position.</strong> The tolerance grade 6 gives the width of the tolerance interval for the major diameter (external), the pitch diameter and the minor diameter (internal); the letter gives its position (ISO 965-1).</li>
<li><strong>Limits.</strong> External: maximum = basic + es, minimum = maximum − tolerance. Internal: minimum = basic + EI, maximum = minimum + tolerance.</li>
</ol>
${tChecked}
<h2>Frequently asked questions</h2>
${faqT.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
${tStdHtml}
<p>Need threaded parts? <a href="/#rfq">Submit an RFQ</a>. See also the <a href="/tools/iso-2768-general-tolerances/">ISO 2768 general tolerances</a> and the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>.</p>
<script type="module" src="/tools/assets/thread-page.js"></script>`;
    const title = 'Metric Thread Calculator: Pitch, 6g/6H Limits, Hole Size';
    const desc = 'Free ISO metric thread calculator: pitch diameter and limits for 6g, 6h, 6H and 6G, and the hole size before tapping, for every size M1 to M100.';
    const ld = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebApplication', name: 'Metric thread calculator', url: tUrl, description: desc, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL }, dateModified: DATE },
        { '@type': 'FAQPage', mainEntity: faqT.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: 'Metric thread calculator', item: tUrl },
        ] },
      ],
    });
    const dir = path.join(ROOT, 'tools', 'metric-thread-calculator');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({ title, description: desc, canonical: tUrl, h1: 'Metric Thread <strong>Calculator</strong>', crumb: 'Metric threads', category: 'free tools', lead: 'ISO metric threads M1 to M100: basic dimensions, 6g/6H limits and the hole size before tapping.', body, ld }));
  }

  // one page per size
  for (const sz of TH.sizes) {
    const ps = TH.pitches(sz);
    const name = `M${sz.d}`;
    const url = `${SITE_URL}/tools/threads/${tSlug(sz.d)}/`;
    const blocks = ps.map((P) => {
      const r = TH.limits(sz.d, P, 'g', 'H'); const rh = TH.limits(sz.d, P, 'h', 'G');
      const kind = P === sz.coarse ? 'coarse pitch' : 'fine pitch';
      return `<h2>${esc(name)}×${P} (${kind})</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Basic dimension</th><th scope="col">mm</th></tr></thead><tbody>
<tr><th scope="row">Major diameter d, D</th><td>${sz.d}</td></tr>
<tr><th scope="row">Pitch diameter d2, D2</th><td>${f3(r.basic.D2)}</td></tr>
<tr><th scope="row">Minor diameter D1 (internal)</th><td>${f3(r.basic.D1)}</td></tr>
<tr><th scope="row">Thread depth, external h3 / internal H1</th><td>${f3(r.basic.h3)} / ${f3(r.basic.H1)}</td></tr></tbody></table></div>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Limits of size, mm</th><th scope="col">Max</th><th scope="col">Min</th></tr></thead><tbody>
<tr><th scope="row">External 6g: major diameter</th><td>${f3(r.external.major.max)}</td><td>${f3(r.external.major.min)}</td></tr>
<tr><th scope="row">External 6g: pitch diameter</th><td>${f3(r.external.pitch.max)}</td><td>${f3(r.external.pitch.min)}</td></tr>
<tr><th scope="row">External 6h: major diameter</th><td>${f3(rh.external.major.max)}</td><td>${f3(rh.external.major.min)}</td></tr>
<tr><th scope="row">External 6h: pitch diameter</th><td>${f3(rh.external.pitch.max)}</td><td>${f3(rh.external.pitch.min)}</td></tr>
<tr><th scope="row">Internal 6H: pitch diameter</th><td>${f3(r.internal.pitch.max)}</td><td>${f3(r.internal.pitch.min)}</td></tr>
<tr><th scope="row">Internal 6H: minor diameter (hole before tapping)</th><td>${f3(r.internal.minor.max)}</td><td>${f3(r.internal.minor.min)}</td></tr>
<tr><th scope="row">Internal 6G: pitch diameter</th><td>${f3(rh.internal.pitch.max)}</td><td>${f3(rh.internal.pitch.min)}</td></tr>
<tr><th scope="row">Internal 6G: minor diameter</th><td>${f3(rh.internal.minor.max)}</td><td>${f3(rh.internal.minor.min)}</td></tr></tbody></table></div>
<p><a href="/tools/metric-thread-calculator/?d=${sz.d}&p=${P}">Open ${esc(name)}×${P} in the calculator →</a></p>`;
    }).join('\n');
    const first = ps[0];
    const rr = TH.limits(sz.d, first, 'g', 'H');
    const faq = [
      [`What is the pitch of ${name}?`, sz.coarse ? `The coarse pitch of ${name} is ${sz.coarse} mm.${sz.fine.length ? ` ISO 262 also lists the fine pitch${sz.fine.length > 1 ? 'es' : ''} ${sz.fine.join(' mm and ')} mm.` : ' ISO 262 lists no fine pitch for this size.'}` : `${name} has no coarse pitch in ISO 262; the listed pitches are ${sz.fine.join(' mm and ')} mm.`],
      [`What is the pitch diameter of ${name}×${first}?`, `The basic pitch diameter is ${f3(rr.basic.D2)} mm. For the external thread 6g it lies between ${f3(rr.external.pitch.min)} and ${f3(rr.external.pitch.max)} mm; for the internal thread 6H between ${f3(rr.internal.pitch.min)} and ${f3(rr.internal.pitch.max)} mm.`],
      [`What hole is drilled before tapping ${name}×${first}?`, `The minor diameter of the internal thread 6H must be between ${f3(rr.internal.minor.min)} and ${f3(rr.internal.minor.max)} mm, so the hole is drilled within that range.`],
      [`Is ${name} a first-choice size?`, `${name} is a ${sz.choice === 1 ? 'first' : 'second'}-choice diameter in ISO 262:2023, Table 1.`],
    ];
    const body = `
<p>${name} in ISO 262:2023: ${sz.choice === 1 ? 'first-choice' : 'second-choice'} nominal diameter ${sz.d} mm, ${ps.length === 1 ? `pitch ${ps[0]} mm` : `pitches ${ps.join(', ')} mm`}. The tables give the basic dimensions and the limits of size for the medium tolerance classes of external (6g, 6h) and internal (6H, 6G) threads at normal length of engagement, computed with the same engine as the <a href="/tools/metric-thread-calculator/?d=${sz.d}&p=${first}">metric thread calculator</a>.</p>
${blocks}
${tChecked}
<h2>Frequently asked questions</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
${tStdHtml}
<p>Parts with ${esc(name)} threads? <a href="/#rfq">Submit an RFQ</a>. Other sizes: ${TH.sizes.filter((x) => x.d !== sz.d && x.choice === 1).slice(0, 14).map((x) => `<a href="/tools/threads/${tSlug(x.d)}/">M${x.d}</a>`).join(', ')}.</p>`;
    const title = `${name} Thread: Pitch, Pitch Diameter and Tolerances (6g/6H)`;
    const desc = `${name} metric thread data to ISO 262 and ISO 965-1: ${ps.length === 1 ? `pitch ${ps[0]} mm` : `pitches ${ps.join(', ')} mm`}, pitch diameter, 6g/6H limits of size and the hole size before tapping.`;
    const ld = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Article', headline: title, description: desc, url, dateModified: DATE, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL } },
        { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: `${name} thread`, item: url },
        ] },
      ],
    });
    const dir = path.join(ROOT, 'tools', 'threads', tSlug(sz.d));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({ title, description: desc, canonical: url, h1: `${esc(name)} <strong>Thread</strong>`, crumb: `${name} thread`, category: 'free tools', lead: `Pitch, pitch diameter and 6g/6H limits of ${name} from ISO 262 and ISO 965-1.`, body, ld }));
  }

  // calculators without a standard behind them: description files in scripts/calc-pages/
  const calcSpecs = await require('./tools-calc.js').buildAll({ page, esc, jsonLd, SITE_URL, ROOT, DATE });

  // hub
  const hubUrl = `${SITE_URL}/tools/`;
  const hubBody = `<p>Free reference tools for people who draw, buy and inspect machined parts. Each tool says where its numbers come from, a standard or plain geometry, and ships with automated tests.</p>
<h2>Available now</h2>
<ul>
<li><a href="/tools/iso-286-fits-calculator/"><strong>ISO 286 fits calculator</strong></a>: hole and shaft tolerance classes, limit deviations, clearance and interference fits up to 3150 mm.</li>
<li><a href="/tools/iso-tolerance-grades-it/"><strong>ISO tolerance grades (IT) lookup</strong></a>: the standard tolerance of every grade IT01 to IT18 for any size up to 3150 mm.</li>
<li><a href="/tools/stock-weight-calculator/"><strong>Stock weight calculator</strong></a>: weight of round, square, hex and flat bar and tube in kg and lb, with an RFQ button.</li>
<li><a href="/tools/iso-2768-general-tolerances/"><strong>ISO 2768 general tolerances</strong></a>: tables and calculator for classes f, m, c, v and H, K, L (for example ISO 2768-mK).</li>
<li><a href="/tools/metric-thread-calculator/"><strong>Metric thread calculator</strong></a>: pitch, pitch diameter, 6g/6H limits and the hole size before tapping for every ISO 262 size M1 to M100, with a page per size.</li>
</ul>
<h2>Calculators for the shop floor and the buyer</h2>
<p>Arithmetic and geometry that need no standard: you enter the numbers, the tool does the maths and shows its formulas.</p>
<ul>
${calcSpecs.filter((s) => !s.slug.endsWith('-converter')).map((s) => `<li>${s.hub}</li>`).join('\n')}
</ul>
<h2>Unit converters</h2>
<p>Exact conversions from the definitions of the units, with tables of common values:</p>
<ul>
${calcSpecs.filter((s) => s.slug.endsWith('-converter')).map((s) => `<li>${s.hub}</li>`).join('\n')}
</ul>
<h2>Common fits</h2>
<p>Limit deviations and clearance of the most used hole and shaft combinations, for every size up to 500 mm:</p>
<ul>${FITS.map(([a, b]) => `<li><a href="/tools/fits/${fitSlug(a, b)}/">${esc(a)}/${esc(b)}</a></li>`).join('')}</ul>`;
  fs.writeFileSync(path.join(ROOT, 'tools', 'index.html'), page({
    title: 'Free Machining Tools and Calculators', description: 'Free machining tools: ISO 286 fits, ISO 2768, metric threads, weight, STL volume, cost, speeds and feeds, bolt circle, true position and more.', canonical: hubUrl,
    h1: 'Free <strong>Tools</strong>', crumb: 'Tools', category: 'free tools', lead: 'Calculators that show where every number comes from.', body: hubBody,
    ld: jsonLd({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Free machining tools', url: hubUrl }),
  }));
  console.log('Built tools hub, ISO 286 fits calculator and IT grades pages.');
}

main().catch((e) => { console.error(`Tools build failed: ${e.stack || e.message}`); process.exit(1); });

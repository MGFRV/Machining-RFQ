/*
 * Builds the calculator pages described in scripts/calc-pages/*.js. Called from build-tools.js.
 * Each description file exports `async (ctx) => spec`; this module turns a spec into a full page with the same
 * structure on every tool: intro, calculator card (static result computed by the engine), method, worked examples,
 * "how this was checked", limits, FAQ, related links, JSON-LD.
 */
const fs = require('fs');
const path = require('path');
const { relatedBlock } = require('./tools-related.js');

const ORDER = [
  'stl-volume-calculator', 'machining-cost-estimator', 'cutting-speed-feed-calculator', 'bolt-circle-calculator', 'true-position-calculator',
  'tolerance-stack-up-calculator', 'taper-and-sine-bar-calculator', 'turning-surface-finish-calculator', 'inch-fraction-to-mm-chart',
  'sheet-metal-bend-allowance-calculator', 'thread-measuring-wires-calculator', 'drill-point-depth-calculator',
  'spur-gear-calculator', 'drill-size-chart', 'unified-inch-thread-chart', 'tap-drill-size-chart', 'metric-tap-drill-chart', 'thread-percentage-calculator', 'bolt-torque-calculator', 'interference-fit-calculator', 'pipe-weight-calculator', 'pipe-schedule-chart', 'hex-nut-dimensions', 'flat-washer-dimensions', 'socket-head-cap-screw-dimensions', 'bolt-property-class-calculator', 'surface-roughness-parameter-calculator', 'hex-bolt-dimensions', 'clearance-hole-size-chart', 'counterbore-size-calculator', 'nm-to-ft-lb-converter', 'kw-to-hp-converter', 'psi-to-bar-converter', 'sfm-to-m-min-converter', 'ipm-to-mm-min-converter', 'lb-to-kg-converter', 'thou-to-mm-converter', 'metal-prices', 'steel-hardness-conversion',
];

function helpers(esc) {
  const field = (id, label, o = {}) => {
    const wrap = `<div class="calc-field"${o.hidden ? ' hidden' : ''} id="${id}-field">`;
    const lab = `<label for="${id}" id="l-${id}">${esc(label)}</label>`;
    let ctl;
    if (o.options) ctl = `<select id="${id}" name="${id}">${o.options.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(o.value) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    else ctl = `<input id="${id}" name="${id}" inputmode="${o.mode || 'decimal'}" value="${esc(o.value ?? '')}"${o.placeholder ? ` placeholder="${esc(o.placeholder)}"` : ''} autocomplete="off" />`;
    return `${wrap}${lab}${ctl}${o.hint ? `<p class="calc-hint">${esc(o.hint)}</p>` : ''}</div>`;
  };
  const grid = (...fields) => `<div class="calc-grid">${fields.join('')}</div>`;
  const table = (head, rows, cls = 'calc-table') => `<div class="tbl-wrap"><table class="${cls}"><thead><tr>${head.map((h, i) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  return { field, grid, table };
}

async function buildAll(ctx) {
  const { page, esc, jsonLd, SITE_URL, ROOT, DATE } = ctx;
  const h = helpers(esc);
  const full = { ...ctx, ...h };
  const specs = [];
  for (const slug of ORDER) {
    const file = path.join(__dirname, 'calc-pages', `${slug}.js`);
    const spec = await require(file)(full);
    spec.slug = slug;
    const url = `${SITE_URL}/tools/${slug}/`;
    const rfq = spec.rfq === false ? '' : `<a class="inline" id="rfq-link" href="/rfq/">${esc(spec.rfq || 'Request a quote for this part')}</a>`;
    const body = `
<p>${spec.intro}</p>

<div class="tool-card" id="calculator">
  ${spec.form}
  <div id="result" aria-live="polite">${spec.result}</div>
  <div class="calc-actions">${rfq}${spec.extraActions || ''}${spec.noCopy ? '' : '<button type="button" id="copy-link">Copy link to this result</button>'}</div>
  <noscript><p class="calc-warn">The calculator needs JavaScript. The worked examples below are plain HTML.</p></noscript>
</div>

${spec.sections}

<h2>How this calculator was checked</h2>
<ul>${spec.checks.map((c) => `<li>${c}</li>`).join('\n')}<li>The tests are in the site's repository (<code>${esc(spec.testFile)}</code>).</li></ul>
<h3>Limits</h3>
<ul>${spec.limits.map((c) => `<li>${c}</li>`).join('\n')}</ul>

<h2>Frequently asked questions</h2>
${spec.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${a}</p>`).join('\n')}

${relatedBlock(slug)}

<p>${spec.related} Have a drawing? <a href="/rfq/">Submit an RFQ</a> and we will find shops that can quote the part.</p>
<script type="module" src="/tools/assets/${spec.script}"></script>`;
    const plain = (s) => String(s).replace(/<[^>]+>/g, '');
    const ld = jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebApplication', name: spec.name, url, description: spec.desc, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL }, dateModified: DATE },
        { '@type': 'FAQPage', mainEntity: spec.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
        { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
          { '@type': 'ListItem', position: 3, name: spec.name, item: url },
        ] },
      ],
    });
    const dir = path.join(ROOT, 'tools', slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({ title: spec.title, description: spec.desc, canonical: url, h1: spec.h1, crumb: spec.crumb, category: 'free tools', lead: spec.lead, body, ld }));
    if (spec.afterWrite) await spec.afterWrite({ ROOT });
    specs.push(spec);
  }
  return specs;
}

module.exports = { buildAll, ORDER };

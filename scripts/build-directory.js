#!/usr/bin/env node
// Builds the static shop directory from directory/data/shops.json.
//   /directory/                      hub: country list, search + filters (client side, reads data/index.json)
//   /directory/<cc>/                 country page
//   /directory/<cc>/<slug>/          shop profile with "Send an RFQ" form and claim/remove link
//   /directory/claim/                claim / correct / remove form (noindex)
//   /directory/data/index.json       compact search index
//   /directory/data/urls.json        URLs for sitemap.xml (read by build-blog.js)
// shops.json holds only publishable facts (no website, phone, email, street, registry id). See docs/DIRECTORY.md.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'directory');
const SITE = 'https://precisionmachining.co';
const API = 'https://pm-intake.pmrfq.workers.dev';
const NAME = 'Precision Machining Co.';

const PROC = { machining: 'Machining', cnc_machining: 'CNC machining', milling: 'Milling', turning: 'Turning', cnc_milling: 'CNC milling', cnc_turning: 'CNC turning', swiss: 'Swiss-type turning', '5axis': '5-axis machining', grinding: 'Grinding', edm: 'EDM', sheet_metal: 'Sheet metal', welding: 'Welding', prototyping: 'Prototyping', cmm_inspection: 'Inspection / CMM', cmm: 'CMM measuring', inspection: 'Inspection / quality control' };
const MAT = { aluminium: 'Aluminium', stainless: 'Stainless steel', steel: 'Steel', titanium: 'Titanium', brass: 'Brass / copper alloys', plastics: 'Plastics', inconel: 'Nickel alloys' };
const IND = { aerospace: 'Aerospace', medical: 'Medical', automotive: 'Automotive', defence: 'Defence', energy: 'Energy / oil and gas', marine: 'Marine', robotics: 'Robotics', semiconductor: 'Semiconductor', rail: 'Rail', food: 'Food industry', mining: 'Mining' };
const CERT = { iso9001: 'ISO 9001', as9100: 'AS9100 / EN 9100', iso13485: 'ISO 13485', iatf16949: 'IATF 16949', iso14001: 'ISO 14001', iso45001: 'ISO 45001', nadcap: 'Nadcap', iso3834: 'ISO 3834 (welding)', en1090: 'EN 1090', iso17025: 'ISO/IEC 17025', iso50001: 'ISO 50001', iso27001: 'ISO/IEC 27001', itar: 'ITAR mentioned on website' };

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const labels = (keys, table) => (keys || []).map((k) => table[k]).filter(Boolean);
const list = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const ccLower = (cc) => cc.toLowerCase();

const CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--c50:#F5F4F0;--c100:#ECEAE6;--c200:#D5D1CB;--c400:#9E978D;--c500:#857F77;--c600:#665F57;--c900:#1C1917;--white:#FFF;--accent:#0A1930;--mono:'IBM Plex Mono',monospace}
body{font-family:var(--mono);background:var(--c50);color:var(--c900);line-height:1.7}
.container{max-width:1000px;margin:0 auto;padding:0 48px}
nav{position:fixed;inset:0 0 auto 0;height:64px;z-index:10;background:rgba(245,244,240,.96);border-bottom:1px solid var(--c200)}
.nav-inner{max-width:1200px;margin:0 auto;padding:0 48px;height:100%;display:flex;align-items:center;justify-content:space-between}
.logo{font-size:.82rem;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--c900);text-decoration:none}
.nav-back{font-size:.68rem;text-transform:uppercase;letter-spacing:.14em;color:var(--c600);text-decoration:none}
.page{padding:104px 0 80px}
.crumbs{font-size:.68rem;color:var(--c500);margin-bottom:20px}.crumbs a{color:var(--c600);text-decoration:none}
.label{font-size:.68rem;text-transform:uppercase;letter-spacing:.18em;color:var(--accent);border-bottom:1px solid var(--accent);display:inline-flex;margin-bottom:20px}
h1{font-size:clamp(1.7rem,3.2vw,2.6rem);font-weight:300;margin-bottom:20px;line-height:1.25}
h2{font-size:1rem;margin:0 0 12px}
p{font-size:.84rem;color:var(--c600);margin-bottom:12px}
a.inline,.card a{color:var(--accent);text-decoration:none}
.section{border-top:1px solid var(--c200);padding:32px 0}
.kicker{color:var(--c500);text-transform:uppercase;letter-spacing:.14em;font-size:.65rem;margin-bottom:8px}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px}
.tag{font-size:.68rem;border:1px solid var(--c200);background:var(--white);padding:2px 8px;color:var(--c600)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px;margin:12px 0}
.card{border:1px solid var(--c200);background:var(--white);padding:14px 16px;font-size:.78rem;color:var(--c600)}
.card b{display:block;color:var(--c900);font-weight:500;font-size:.84rem}
.card a{display:block;text-decoration:none}
.card a:hover b{color:var(--accent)}
.stats{display:flex;flex-wrap:wrap;gap:28px;margin:18px 0}.stats div{font-size:.7rem;color:var(--c500);text-transform:uppercase;letter-spacing:.1em}.stats b{display:block;font-size:1.5rem;font-weight:300;color:var(--c900)}
.filters{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:10px;margin:14px 0}
input[type=text],input[type=email],input[type=url],select,textarea{display:block;width:100%;padding:10px 12px;font:inherit;font-size:.8rem;border:1px solid var(--c200);background:var(--white);color:var(--c900)}
input:focus,select:focus,textarea:focus{outline:2px solid var(--accent)}
label.field{display:block;font-size:.72rem;color:var(--c600);margin-bottom:14px}label.field span{display:block;margin-bottom:4px}
.req::after{content:" *";color:var(--accent)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}
.err{color:#9b1c1c;font-size:.7rem;min-height:0}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
button.cta,a.cta{font:inherit;font-size:.72rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;background:var(--accent);color:var(--white);border:1px solid var(--accent);padding:13px 26px;cursor:pointer;text-decoration:none;display:inline-block}
button.cta[disabled]{opacity:.5;cursor:default}
.notice{border:1px solid var(--c200);background:var(--white);padding:14px 18px;font-size:.74rem;color:var(--c600);margin:16px 0}
.status{margin-top:14px;font-size:.8rem}.status.ok{color:#14532d}.status.bad{color:#9b1c1c}
.rfq-box{border:1px solid var(--c200);background:var(--white);padding:22px 24px;margin-top:10px}
.small{font-size:.7rem;color:var(--c500)}
.facts{width:100%;border-collapse:collapse;margin:0 0 12px}.facts th,.facts td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--c200);font-size:.8rem}.facts th{width:30%;font-weight:500;color:var(--c600)}.facts td.small{width:28%}
footer{background:var(--c900);padding:30px 0}
.footer-bottom{max-width:1200px;margin:0 auto;padding:0 48px;display:flex;justify-content:space-between;color:var(--c600);font-size:.65rem;flex-wrap:wrap;gap:8px}
.footer-bottom a{color:var(--c600);text-decoration:none}
@media(max-width:960px){.container,.nav-inner,.footer-bottom{padding:0 24px}.filters{grid-template-columns:1fr 1fr}.grid2{grid-template-columns:1fr}}
`;

const META = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'directory', 'data', 'meta.json'), 'utf8')); } catch { return { min_facts: 4, fact_types: 6 }; } })();
const WEBSRC = "Company's own website (automatic read)";
const FOOT = `<footer><div class="footer-bottom"><span>© <span class="copyright-year"></span> Advanced Tech Solutions LLC. All rights reserved.</span><span><a href="/directory/">Shop directory</a> · <a href="/privacy/">Privacy Policy</a> · <a href="/terms/">Terms of Service</a></span></div></footer>
<script>document.querySelectorAll('.copyright-year').forEach(function(e){e.textContent=new Date().getFullYear()});</script>`;

// 28.12 (owner decision): the directory is NOT indexable until the quality gate and an independent review pass.
// Flip to true only together with a reviewed data refresh; sitemap.xml follows this flag.
const INDEXABLE = false;

function head({ title, desc, canonical, robots, jsonld }) {
  if (!INDEXABLE) robots = 'noindex,follow';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
${robots ? `<meta name="robots" content="${robots}" />\n` : ''}<link rel="canonical" href="${canonical}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${canonical}" />
<meta property="og:site_name" content="${NAME}" />
${(jsonld || []).map((j) => `<script type="application/ld+json">${ld(j)}</script>`).join('\n')}
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
<style>${CSS}</style>
<link rel="stylesheet" href="/assets/site.css" />
<script src="/assets/site.js" defer></script>
</head>
<body>
<nav><div class="nav-inner"><a href="/" class="logo">${NAME}</a><a class="nav-back" href="/directory/">Shop directory</a></div></nav>
<div class="page"><div class="container">
`;
}
const tail = `</div></div>\n${FOOT}\n</body>\n</html>\n`;

const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: SITE + it[1] })) });

const EXPORT_NOTICE = `<div class="notice"><b>Export-controlled work (ITAR / EAR).</b> Do not put ITAR- or EAR-controlled technical data into a request form. Say so in the export-control field and we will reply with a compliant way to proceed. Many shops outside the United States cannot accept controlled work at all.</div>`;

// Shared form wiring: JSON POST, per-field errors, honeypot included.
const FORM_JS = `
function pmForm(form, path, extra, okMsg) {
  var status = form.querySelector('.status'), btn = form.querySelector('button.cta');
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    form.querySelectorAll('[data-err]').forEach(function (e) { e.textContent = ''; });
    var p = { hp: form.elements.hp.value };
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.name === 'hp') return;
      p[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    Object.assign(p, extra());
    btn.disabled = true; status.textContent = 'Sending…'; status.className = 'status';
    fetch('${API}' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, b: j }; }); })
      .then(function (res) {
        if (res.b.ok) { form.reset(); status.textContent = okMsg + (res.b.ref ? ' Reference: ' + res.b.ref + '.' : ''); status.className = 'status ok'; return; }
        if (res.s === 422 && res.b.errors) {
          Object.keys(res.b.errors).forEach(function (k) { var el = form.querySelector('[data-err="' + k + '"]'); if (el) el.textContent = res.b.errors[k]; });
          status.textContent = 'Please fix the highlighted fields.'; status.className = 'status bad'; return;
        }
        status.textContent = res.s === 429 ? 'Too many attempts. Please try again later or email rfq@precisionmachining.co.' : 'Something went wrong. Please email rfq@precisionmachining.co.';
        status.className = 'status bad';
      })
      .catch(function () { status.textContent = 'Network error. Please try again or email rfq@precisionmachining.co.'; status.className = 'status bad'; })
      .then(function () { btn.disabled = false; });
  });
}`;

const sel = (name, opts, label, req) => `<label class="field"><span${req ? ' class="req"' : ''}>${label}</span><select name="${name}"><option value="">Select…</option>${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select><div class="err" data-err="${name}"></div></label>`;
const MATOPTS = [['aluminum', 'Aluminium'], ['stainless', 'Stainless steel'], ['carbon_alloy_steel', 'Carbon / alloy steel'], ['tool_steel', 'Tool steel'], ['titanium', 'Titanium'], ['brass_copper', 'Brass / copper'], ['nickel_alloys', 'Nickel alloys'], ['plastics', 'Plastics'], ['other', 'Other'], ['unsure', 'Not sure']];

function rfqForm(s) {
  return `<div class="rfq-box" id="rfq"><div class="kicker">Request a quote</div>
<p>Describe your part. Your request comes to us and we distribute it to suitable shops ourselves. Shop contact details are not published; we reply to you by email.</p>
${EXPORT_NOTICE}
<form id="rfq-form" novalidate>
<div class="grid2">
<label class="field"><span class="req">Your name</span><input type="text" name="name" maxlength="100" autocomplete="name" /><div class="err" data-err="name"></div></label>
<label class="field"><span class="req">Email</span><input type="email" name="email" maxlength="160" autocomplete="email" /><div class="err" data-err="email"></div></label>
<label class="field"><span>Company</span><input type="text" name="company" maxlength="120" autocomplete="organization" /></label>
<label class="field"><span>Your country</span><input type="text" name="country" maxlength="60" autocomplete="country-name" /></label>
${sel('material', MATOPTS, 'Material', true)}
${sel('quantity', [['1_10', '1-10 pcs'], ['11_100', '11-100 pcs'], ['101_1000', '101-1,000 pcs'], ['1000_plus', '1,000+ pcs']], 'Quantity', true)}
</div>
<label class="field"><span class="req">Part description (process, tolerances, finish, delivery)</span><textarea name="description" rows="5" maxlength="2000"></textarea><div class="err" data-err="description"></div></label>
<label class="field"><span>Link to drawings / CAD (optional, no controlled data)</span><input type="url" name="drawing_url" maxlength="300" placeholder="https://" /><div class="err" data-err="drawing_url"></div></label>
${sel('export_control', [['no', 'No, not export-controlled'], ['itar_ear', 'Yes, ITAR / EAR'], ['unsure', 'Not sure']], 'Is the part export-controlled?', true)}
<div class="hp" aria-hidden="true"><label>Leave empty<input type="text" name="hp" tabindex="-1" autocomplete="off" /></label></div>
<label class="field" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" name="consent" style="width:auto;margin-top:4px" /><span>I agree that Precision Machining Co. may forward this request to machine shops and contact me about it. See the <a class="inline" href="/privacy/">Privacy Policy</a>.</span></label>
<div class="err" data-err="consent"></div>
<button class="cta" type="submit">Send RFQ</button><div class="status" role="status" aria-live="polite"></div>
</form></div>
<script>${FORM_JS}
pmForm(document.getElementById('rfq-form'), '/api/rfq', function () { return { shop_id: ${JSON.stringify(s.id)}, shop_name: ${JSON.stringify(s.name)} }; }, 'Thank you. Your request is with us and we will email you.');
</script>`;
}

function shopPage(s, peers) {
  const url = `${SITE}/directory/${ccLower(s.cc)}/${s.slug}/`;
  const p = labels(s.processes, PROC);
  const title = `${s.name}, ${s.city ? s.city + ', ' : ''}${s.country} | Machine shop`;
  const desc = `${s.name}${s.city ? ' in ' + s.city : ''}, ${s.country}: ${p.slice(0, 4).join(', ') || 'machining'}. Request a quote through Precision Machining Co.`;
  const tags = (arr) => `<div class="tags">${arr.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>`;
  return head({
    title, desc, canonical: url,
    jsonld: [crumbsLd([['Shop directory', '/directory/'], [s.country, `/directory/${ccLower(s.cc)}/`], [s.name, `/directory/${ccLower(s.cc)}/${s.slug}/`]]),
      { '@context': 'https://schema.org', '@type': 'Organization', name: s.name, address: { '@type': 'PostalAddress', addressLocality: s.city || undefined, addressCountry: s.cc }, ...(s.founded ? { foundingDate: String(s.founded) } : {}) }]
  }) + `<div class="crumbs"><a href="/directory/">Shop directory</a> / <a href="/directory/${ccLower(s.cc)}/">${esc(s.country)}</a> / ${esc(s.name)}</div>
<div class="label">Machine shop profile</div>
<h1>${esc(s.name)}</h1>
<div class="section"><table class="facts"><tbody>
${[
  s.city ? ['Location', esc(s.city + ', ' + s.country), s.source] : null,
  s.founded ? ['Registered', esc(String(s.founded)), s.source] : null,
  s.employees ? ['Employees', esc(s.employees), s.source] : null,
  p.length ? ['Processes', tags(p), WEBSRC] : null,
  s.materials.length ? ['Materials', tags(labels(s.materials, MAT)), WEBSRC] : null,
  s.certs.length ? ['Certifications and standards mentioned', tags(labels(s.certs, CERT)), WEBSRC] : null,
  (s.industries || []).length ? ['Industries mentioned', tags(labels(s.industries, IND)), WEBSRC] : null,
  (s.makers || []).length ? ['Machine and inspection equipment makers named', tags(s.makers), WEBSRC] : null,
].filter(Boolean).map(([k, v, src]) => `<tr><th scope="row">${k}</th><td>${v}</td><td class="small">${esc(src)}</td></tr>`).join('\n')}
</tbody></table>
<p class="small">Each fact names where it comes from. Processes, materials and certifications are read automatically from the shop's own website and are not verified by us. Contact details are not published here.</p></div>
<div class="section">${rfqForm(s)}</div>
<div class="section"><h2>Is this your company?</h2><p>You can <a class="inline" href="/directory/claim/?shop=${s.id}&kind=claim">claim this listing</a>, <a class="inline" href="/directory/claim/?shop=${s.id}&kind=correct">correct it</a> or <a class="inline" href="/directory/claim/?shop=${s.id}&kind=remove">ask us to remove it</a>. Removal requests are honoured.</p></div>
${peers.length ? `<div class="section"><div class="kicker">Other shops in ${esc(s.country)}</div><div class="grid">${peers.map((x) => `<div class="card"><a href="/directory/${ccLower(x.cc)}/${x.slug}/"><b>${esc(x.name)}</b>${esc(x.city)}</a></div>`).join('')}</div></div>` : ''}
` + tail;
}

function countryPage(cc, name, shops) {
  const url = `${SITE}/directory/${ccLower(cc)}/`;
  const count = {}; shops.forEach((s) => s.processes.forEach((p) => { count[p] = (count[p] || 0) + 1; }));
  const top = Object.entries(count).filter(([k]) => PROC[k]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const title = `Machine shops in ${name} | Shop directory`;
  const desc = `${shops.length} machine shop${shops.length === 1 ? '' : 's'} in ${name} whose own websites show machining capability. Request a quote without exposing your drawings publicly.`;
  return head({ title, desc, canonical: url, jsonld: [crumbsLd([['Shop directory', '/directory/'], [name, `/directory/${ccLower(cc)}/`]])] }) +
    `<div class="crumbs"><a href="/directory/">Shop directory</a> / ${esc(name)}</div>
<div class="label">Country</div><h1>Machine shops in ${esc(name)}</h1>
<p>${shops.length} shop${shops.length === 1 ? '' : 's'} whose own websites show machining capability.${top.length ? ` Most mentioned: ${esc(top.map(([k, n]) => `${PROC[k].toLowerCase().replace('cnc', 'CNC').replace('edm', 'EDM').replace('cmm', 'CMM')} (${n})`).join(', '))}.` : ''} Contact details are not published; send an RFQ from any profile.</p>
<div class="section"><div class="grid">${shops.map((s) => `<div class="card"><a href="/directory/${ccLower(cc)}/${s.slug}/"><b>${esc(s.name)}</b>${esc(s.city)}${s.processes.length ? '<br>' + esc(labels(s.processes, PROC).slice(0, 3).join(' · ')) : ''}</a></div>`).join('')}</div></div>
` + tail;
}

function hubPage(shops, countries) {
  const title = 'Machine shop directory by country | Precision Machining Co.';
  const desc = `Browse ${shops.length} machine shops in ${countries.length} countries. Filter by process, material and certification and send an RFQ without publishing your drawings.`;
  const used = (key) => new Set(shops.flatMap((s) => s[key] || []));
  const opt = (o, key) => Object.entries(o).filter(([k]) => used(key).has(k)).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  return head({ title, desc, canonical: `${SITE}/directory/`, jsonld: [crumbsLd([['Shop directory', '/directory/']])] }) + `
<div class="label">Directory</div><h1>Machine shop directory</h1>
<p>Machine shops in ${esc(list(countries.slice().sort((a, b) => b.n - a.n).slice(0, 3).map((c) => c.name)))}${countries.length > 3 ? ' and a few other countries' : ''}, found in public company registers and on their own websites. Company contact details are not published: describe your part and the request comes to us; we distribute it to suitable shops ourselves.</p>
<div class="stats"><div><b>${shops.length}</b>shops</div><div><b>${countries.length}</b>countries</div></div>
<div class="section"><div class="kicker">Search</div>
<div class="filters">
<input type="text" id="q" placeholder="Shop name or city" aria-label="Search by name or city" />
<select id="f-cc" aria-label="Country"><option value="">All countries</option>${countries.map((c) => `<option value="${c.cc}">${esc(c.name)} (${c.n})</option>`).join('')}</select>
<select id="f-p" aria-label="Process"><option value="">Any process</option>${opt(PROC, 'processes')}</select>
<select id="f-m" aria-label="Material"><option value="">Any material</option>${opt(MAT, 'materials')}</select>
<select id="f-c" aria-label="Certification"><option value="">Any certification</option>${opt(CERT, 'certs')}</select>
</div>
<p class="small" id="count"></p><div class="grid" id="results"></div><p><button class="cta" id="more" style="display:none">Show more</button></p>
<noscript><p>JavaScript is needed for search. Browse by country below.</p></noscript></div>
<div class="section"><div class="kicker">Countries</div><div class="grid">${countries.map((c) => `<div class="card"><a href="/directory/${ccLower(c.cc)}/"><b>${esc(c.name)}</b>${c.n} shop${c.n === 1 ? '' : 's'}</a></div>`).join('')}</div></div>
<div class="section"><h2>How this directory works</h2>
<p>Each profile comes from a public company register or OpenStreetMap, combined with what the shop's own website says it does. A shop is listed only if its website shows machining and at least ${META.min_facts} of these ${META.fact_types} facts are known: city, year of registration, employee band, processes, materials, certifications, industries mentioned, machine or inspection equipment makers named. Registry facts come from the register named on the profile; processes, materials and certifications are read automatically from the shop's own website and are not verified by us. Shops that do not reach ${META.min_facts} facts are not listed.</p>
<p>These profiles are part of our sourcing service: you send one request to us and we choose the shops best suited to quote it. Each fact is labelled with its source (public company registers, OpenStreetMap, the shop's own website). No phone numbers, emails or websites are shown. Shops can <a class="inline" href="/directory/claim/">claim, correct or remove</a> their listing at any time.</p>
${EXPORT_NOTICE}
<p class="small">Data sources: Brønnøysund Register Centre (NLOD 2.0), Finnish Patent and Registration Office (CC BY 4.0), © OpenStreetMap contributors (ODbL). Only legal entities are listed.</p>
<p><a class="cta" href="/#rfq">Send a general RFQ</a></p></div>
<script>
(function () {
  var all = [], shown = 0, PAGE = 60, cur = [];
  var q = document.getElementById('q'), fc = document.getElementById('f-cc'), fp = document.getElementById('f-p'), fm = document.getElementById('f-m'), fe = document.getElementById('f-c');
  var out = document.getElementById('results'), cnt = document.getElementById('count'), more = document.getElementById('more');
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function render(reset) {
    if (reset) { out.innerHTML = ''; shown = 0; }
    var next = cur.slice(shown, shown + PAGE);
    out.insertAdjacentHTML('beforeend', next.map(function (s) {
      return '<div class="card"><a href="/directory/' + s.c.toLowerCase() + '/' + s.s + '/"><b>' + esc(s.n) + '</b>' + esc(s.t) + ', ' + esc(s.k) + '</a></div>';
    }).join(''));
    shown += next.length; more.style.display = shown < cur.length ? '' : 'none';
    cnt.textContent = cur.length + ' shop' + (cur.length === 1 ? '' : 's') + ' match';
  }
  function apply() {
    var t = q.value.trim().toLowerCase();
    cur = all.filter(function (s) {
      return (!t || (s.n + ' ' + s.t).toLowerCase().indexOf(t) !== -1) && (!fc.value || s.c === fc.value) && (!fp.value || s.p.indexOf(fp.value) !== -1) && (!fm.value || s.m.indexOf(fm.value) !== -1) && (!fe.value || s.e.indexOf(fe.value) !== -1);
    });
    render(true);
  }
  [q, fc, fp, fm, fe].forEach(function (el) { el.addEventListener(el === q ? 'input' : 'change', apply); });
  more.addEventListener('click', function () { render(false); });
  fetch('/directory/data/index.json').then(function (r) { return r.json(); }).then(function (d) { all = d; apply(); }).catch(function () { cnt.textContent = 'Search is unavailable right now. Browse by country below.'; });
})();
</script>
` + tail;
}

function claimPage() {
  const canonical = `${SITE}/directory/claim/`;
  return head({ title: 'Claim, correct or remove a listing | Shop directory', desc: 'Claim, correct or remove a machine shop listing in the Precision Machining Co. directory.', canonical, robots: 'noindex' }) + `
<div class="label">Shop owners</div><h1>Claim, correct or remove a listing</h1>
<p id="which">Tell us which listing and what you need. We reply by email. Removal requests are honoured.</p>
<div class="rfq-box"><form id="claim-form" novalidate>
<label class="field"><span class="req">What do you need?</span><select name="kind"><option value="">Select…</option><option value="claim">Claim this listing</option><option value="correct">Correct the information</option><option value="remove">Remove the listing</option></select><div class="err" data-err="kind"></div></label>
<div class="grid2">
<label class="field"><span class="req">Your name</span><input type="text" name="name" maxlength="100" /><div class="err" data-err="name"></div></label>
<label class="field"><span class="req">Company email</span><input type="email" name="email" maxlength="160" /><div class="err" data-err="email"></div></label>
<label class="field"><span>Your role</span><input type="text" name="role" maxlength="100" /></label>
</div>
<label class="field"><span>Message</span><textarea name="message" rows="4" maxlength="1000"></textarea><div class="err" data-err="message"></div></label>
<div class="err" data-err="shop_id"></div>
<div class="hp" aria-hidden="true"><label>Leave empty<input type="text" name="hp" tabindex="-1" autocomplete="off" /></label></div>
<button class="cta" type="submit">Send request</button><div class="status" role="status" aria-live="polite"></div>
</form></div>
<script>${FORM_JS}
(function () {
  var qs = new URLSearchParams(location.search), shop = (qs.get('shop') || '').toLowerCase(), kind = qs.get('kind') || '', name = '';
  var form = document.getElementById('claim-form');
  if (['claim', 'correct', 'remove'].indexOf(kind) !== -1) form.elements.kind.value = kind;
  if (shop) fetch('/directory/data/index.json').then(function (r) { return r.json(); }).then(function (d) {
    var s = d.filter(function (x) { return x.i === shop; })[0];
    if (s) { name = s.n; document.getElementById('which').textContent = 'Listing: ' + s.n + ', ' + s.t + ', ' + s.k + '. Tell us what you need. We reply by email.'; }
  });
  pmForm(form, '/api/claim', function () { return { shop_id: shop, shop_name: name }; }, 'Thank you. We will reply by email.');
})();
</script>
` + tail;
}

function main() {
  const shops = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'shops.json'), 'utf8'));
  const byCc = new Map();
  for (const s of shops) { if (!byCc.has(s.cc)) byCc.set(s.cc, []); byCc.get(s.cc).push(s); }
  const countries = [...byCc.entries()].map(([cc, arr]) => ({ cc, name: arr[0].country, n: arr.length })).sort((a, b) => a.name.localeCompare(b.name));

  // clean generated subdirs (keep data/shops.json)
  for (const e of fs.readdirSync(DIR, { withFileTypes: true })) {
    if (e.isDirectory() && e.name !== 'data') fs.rmSync(path.join(DIR, e.name), { recursive: true, force: true });
  }
  const write = (rel, content) => { const f = path.join(DIR, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };

  const urls = ['/directory/'];
  write('index.html', hubPage(shops, countries));
  for (const c of countries) {
    const arr = byCc.get(c.cc);
    write(`${ccLower(c.cc)}/index.html`, countryPage(c.cc, c.name, arr));
    urls.push(`/directory/${ccLower(c.cc)}/`);
    arr.forEach((s, i) => {
      const peers = [1, 2, 3, 4, 5, 6].map((k) => arr[(i + k) % arr.length]).filter((x, j, a) => x !== s && a.indexOf(x) === j);
      write(`${ccLower(c.cc)}/${s.slug}/index.html`, shopPage(s, peers));
      urls.push(`/directory/${ccLower(c.cc)}/${s.slug}/`);
    });
  }
  write('claim/index.html', claimPage());
  const index = shops.map((s) => ({ i: s.id, s: s.slug, c: s.cc, k: s.country, n: s.name, t: s.city, p: s.processes, m: s.materials, e: s.certs }));
  fs.writeFileSync(path.join(DIR, 'data', 'index.json'), JSON.stringify(index));
  fs.writeFileSync(path.join(DIR, 'data', 'urls.json'), JSON.stringify(INDEXABLE ? urls : []));
  console.log(`directory: ${shops.length} shops, ${countries.length} countries, ${urls.length} URLs`);
}

main();

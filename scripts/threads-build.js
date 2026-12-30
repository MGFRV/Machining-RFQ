/*
 * Builds /tools/metric-thread-calculator/ and one page per ISO 262 size (/tools/threads/mNN/).
 * Numbers come from tools/assets/thread.js (ISO 965-1:2013 data in tools/data/thread-metric.json); the result markup comes from
 * tools/assets/thread-render.js, the same module the browser uses, so the static HTML equals what the script shows.
 * Called from build-tools.js.
 */
const fs = require('fs');
const path = require('path');
const { relatedBlock } = require('./tools-related.js');

module.exports = async function buildThreads({ page, esc, jsonLd, SITE_URL, ROOT, DATE }) {
  const thr = await import('../tools/assets/thread.js');
  const rend = await import('../tools/assets/thread-render.js');
  const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'thread-metric.json'), 'utf8'));
  const TH = thr.createThread(DATA);
  const f3 = (v) => v.toFixed(3);
  const tSlug = (d) => `m${String(d).replace('.', '-')}`;
  const ld = (name, url, desc, faq, extra) => jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      extra,
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
        { '@type': 'ListItem', position: 3, name, item: url },
      ] },
    ],
  });
  const org = { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL };

  const tStd = [
    'ISO 262:2023, ISO general purpose metric screw threads — Selected sizes for bolts, screws, studs and nuts.',
    'ISO 965-1:2013, ISO general purpose metric screw threads — Tolerances — Part 1: Principles and basic data (fourth edition).',
    'ISO 68-1, ISO general purpose screw threads — Basic and design profiles — Part 1: Metric screw threads.',
  ];
  const tStdHtml = `<h2>Standards used</h2><ul class="std-list">${tStd.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<p class="calc-note">The numerical values are facts taken from these standards; the standards remain © ISO. Buy the current edition for contractual use. Limits are those of the thread before any coating, unless the drawing says otherwise.</p>`;
  const tChecked = `<h2>How this was checked</h2>
<ul>
<li>Sizes and pitches were compared with the page images of ISO 262:2023 Table 1.</li>
<li>All tolerance tables of ISO 965-1:2013 (Tables 1 to 6: fundamental deviations, T<sub>D1</sub>, T<sub>d</sub>, T<sub>D2</sub>, T<sub>d2</sub> and the length groups) were read from the page images of a licensed copy, then read a second time by machine from the same images; the two readings agree except where the machine misread a digit, which the images settled.</li>
<li>The rules printed in the standard itself are tested on the data: every value is a number of the R40 series, tolerances grow with the grade, the grade factors of Tables 10 to 13 hold, and the formulas for T<sub>d2</sub>(6) and the fundamental deviations agree within the rounding the standard describes (<code>test/thread.test.mjs</code>).</li>
<li>The basic profile follows ISO 68-1:1998. Its Table 1 (33 pitches from 0.075 to 8 mm: H, 5/8 H, 3/8 H, H/4, H/8) was compared with formulas (1) to (5) and with the pitch and minor diameters the engine computes; the test repeats the whole table (<code>test/thread.test.mjs</code>).</li>
<li>The basic-profile formulas (ISO 68-1) reproduce 35 printed limits of internal threads to 0.001 mm; the tests repeat 30 of them. Limits for M10 6g/6H, M8 6g, M6 6H and the other classes of M10×1.5 are computed by hand in the tests.</li>
</ul>
<h3>Limits</h3>
<ul>
<li>Every class of Tables 7 and 8 is available, and any other combination the standard's grades allow (for example 7h6h). Positions a to d, multiple-start threads and coated threads are not covered.</li>
<li>Where the standard prints a dash, the page says so instead of inventing a value. For example ISO 965-1:2013 has no grade 6 internal thread (6H, 6G) for pitches of 0.25 mm and finer; for M1.4 and smaller it asks for classes such as 5H/6h or finer.</li>
<li>Only the sizes of ISO 262:2023 Table 1 up to M100 are offered.</li>
</ul>`;

  const hole = (d, P) => {
    for (const c of ['6H', '5H', '4H']) { const i = TH.limits(d, P, '6g', c).internal; if (!i.error) return { cls: c, i }; }
    return null;
  };
  const range = (a, b) => `${f3(a)} to ${f3(b)}`;

  // ---------------- main page ----------------
  {
    const tUrl = `${SITE_URL}/tools/metric-thread-calculator/`;
    const faqT = [
      ['What is the pitch of an M10 thread?', 'The coarse pitch of M10 is 1.5 mm. ISO 262 also lists the fine pitches 1.25 mm and 1 mm. If the drawing says only M10, the coarse pitch is meant.'],
      ['What do 6g and 6H mean?', 'The number is the tolerance grade (6, the medium class) and the letter is the position of the tolerance interval: lower-case for external threads (g leaves a small allowance below the nominal size, h has none) and capital for internal threads (H starts at the nominal size, G adds an allowance).'],
      ['What do 4h, 5g6g and 7H mean?', 'A class gives the grade and the position of the pitch diameter first and, if it differs, of the crest diameter second: 5g6g is grade 5 on the pitch diameter and grade 6 on the major diameter, both in position g. With one grade only, both diameters use it, so 6g is 6g6g. For internal threads the pitch diameter comes first and the minor diameter second: 5H6H. A smaller grade number is a tighter tolerance.'],
      ['What are the length groups S, N and L?', 'The length of engagement is classed as short (S), normal (N) or long (L) according to the size and pitch (ISO 965-1:2013, Table 6). The tolerance classes are chosen for the group: a normal length of M10 with 1.5 mm pitch is over 5 mm up to 15 mm, and the medium class for it is 6g for a bolt and 6H for a nut. If the length is unknown, the standard recommends group N.'],
      ['What is the pitch diameter?', 'The diameter of an imaginary cylinder that cuts the thread so that the width of the groove equals the width of the ridge. It decides how tight the thread fits. For an M10 thread with a 1.5 mm pitch the basic pitch diameter is 9.026 mm.'],
      ['What hole size do I drill before tapping?', 'The hole is the minor diameter of the internal thread, so it must lie between the minimum and maximum minor diameter D1 of the tolerance class. The calculator gives that range; for M10 and class 6H it is 8.376 to 8.676 mm.'],
      ['Why is there no 6H for M1?', 'ISO 965-1:2013 prints no tolerance of grade 6 for the minor and pitch diameter of internal threads at pitches of 0.25 mm and finer, because the thread overlap is too small. For sizes up to M1.4 the standard asks for finer classes such as 5H.'],
    ];
    const rows = TH.sizes.filter((x) => x.coarse).map((x) => {
      const r = TH.limits(x.d, x.coarse, '6g', '6H');
      const inner = r.internal.error ? '–' : `${f3(r.internal.minor.min)} / ${f3(r.internal.minor.max)}`;
      return `<tr><th scope="row"><a href="/tools/threads/${tSlug(x.d)}/">M${x.d}</a></th><td>${x.coarse}</td><td>${f3(r.basic.D2)}</td><td>${f3(r.basic.D1)}</td><td>${f3(r.external.major.max)} / ${f3(r.external.major.min)}</td><td>${inner}</td></tr>`;
    }).join('');
    const body = `
<p>Choose a thread size from ISO 262, the pitch, and the tolerance classes. The calculator returns the basic dimensions and the limits of size of the external thread and of the internal thread for any class of ISO 965-1:2013 (for example 6g, 4h, 5g6g, 6H, 7H), including the hole size before tapping, and the length-of-engagement group with the recommended classes.</p>
<div class="tool-card" id="calculator">
  <form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div class="calc-grid">
      <div class="calc-field"><label for="size">Thread size</label><select id="size" name="d"><option value="10">M10</option></select></div>
      <div class="calc-field"><label for="pitch">Pitch, mm</label><select id="pitch" name="p"><option value="1.5">1.5 (coarse)</option></select></div>
      <div class="calc-field"><label for="length">Length of engagement, mm (optional)</label><input id="length" name="l" inputmode="decimal" value="10" /></div>
    </div>
    <div class="calc-grid">
      <div class="calc-field"><label for="ext">External class (bolt)</label><input id="ext" name="ext" list="ext-list" value="6g" autocomplete="off" /><datalist id="ext-list"></datalist><p class="calc-hint">For example 6g, 6h, 4h, 5g6g.</p></div>
      <div class="calc-field"><label for="int">Internal class (nut, tapped hole)</label><input id="int" name="int" list="int-list" value="6H" autocomplete="off" /><datalist id="int-list"></datalist><p class="calc-hint">For example 6H, 5H, 7H, 6G.</p></div>
    </div>
  </form>
  <div id="result" aria-live="polite">${rend.renderThread(TH, { d: 10, P: 1.5, ext: '6g', int: '6H', length: 10 })}</div>
  <div class="calc-actions"><a class="inline" id="rfq-link" href="/#rfq">Request a quote for this thread</a><button type="button" id="copy-link">Copy link to this result</button></div>
  <noscript><p class="calc-warn">The calculator needs JavaScript. The table below is plain HTML.</p></noscript>
</div>
<h2>Coarse-pitch sizes, 6g / 6H</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Size</th><th scope="col">Pitch</th><th scope="col">Pitch diameter</th><th scope="col">Minor diameter D1</th><th scope="col">Major diameter 6g, max / min</th><th scope="col">Hole before tapping 6H, min / max</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="calc-note">All values in mm. A dash: ISO 965-1:2013 prints no 6H for this pitch. Click a size for the fine pitches and the other classes.</p>
<h2>How the numbers are calculated</h2>
<ol>
<li><strong>Basic profile.</strong> Pitch diameter = d − 0.649519 P; minor diameter of the internal thread D1 = d − 1.082532 P (ISO 68-1).</li>
<li><strong>Tolerance and position.</strong> The grade gives the width of the tolerance interval for the major diameter (external), the pitch diameter and the minor diameter (internal); the letter gives its position (ISO 965-1:2013, Tables 1 to 5).</li>
<li><strong>Limits.</strong> External: maximum = basic + es, minimum = maximum − tolerance. Internal: minimum = basic + EI, maximum = minimum + tolerance.</li>
<li><strong>Length of engagement.</strong> The group S, N or L comes from Table 6; Tables 7 and 8 name the recommended classes for it.</li>
</ol>
${tChecked}
<h2>Frequently asked questions</h2>
${faqT.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
${tStdHtml}
${relatedBlock('metric-thread-calculator')}

<p>Need threaded parts? <a href="/#rfq">Submit an RFQ</a>. See also the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a>, the <a href="/tools/thread-measuring-wires-calculator/">three-wire measurement calculator</a>, the <a href="/tools/iso-2768-general-tolerances/">ISO 2768 general tolerances</a> and the <a href="/tools/iso-286-fits-calculator/">ISO 286 fits calculator</a>.</p>
<script type="module" src="/tools/assets/thread-page.js"></script>`;
    const title = 'Metric Thread Calculator: Pitch, Classes, Hole Size';
    const desc = 'Free ISO metric thread calculator: limits for any class of ISO 965-1:2013 (6g, 4h, 5g6g, 6H, 7H), length groups and hole before tapping, M1 to M100.';
    const dir = path.join(ROOT, 'tools', 'metric-thread-calculator');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({
      title, description: desc, canonical: tUrl, h1: 'Metric Thread <strong>Calculator</strong>', crumb: 'Metric threads', category: 'free tools',
      lead: 'ISO metric threads M1 to M100: basic dimensions, limits for any class of ISO 965-1:2013 and the hole size before tapping.', body,
      ld: ld('Metric thread calculator', tUrl, desc, faqT, { '@type': 'WebApplication', name: 'Metric thread calculator', url: tUrl, description: desc, applicationCategory: 'EngineeringApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: org, dateModified: DATE }),
    }));
  }

  // ---------------- one page per size ----------------
  for (const sz of TH.sizes) {
    const ps = TH.pitches(sz);
    const name = `M${sz.d}`;
    const url = `${SITE_URL}/tools/threads/${tSlug(sz.d)}/`;
    const blocks = ps.map((P) => {
      const r = TH.limits(sz.d, P, '6g', '6H'), rh = TH.limits(sz.d, P, '6h', '6G');
      const kind = P === sz.coarse ? 'coarse pitch' : 'fine pitch';
      const ex = (e, what, row) => (e.error ? `<tr><th scope="row">${row}</th><td>–</td><td>–</td></tr>` : `<tr><th scope="row">${row}</th><td>${f3(e[what].max)}</td><td>${f3(e[what].min)}</td></tr>`);
      const inn = (i, what, row) => (i.error ? `<tr><th scope="row">${row}</th><td>–</td><td>–</td></tr>` : `<tr><th scope="row">${row}</th><td>${f3(i[what].max)}</td><td>${f3(i[what].min)}</td></tr>`);
      const missing = r.internal.error ? `<p class="calc-note">No internal 6H or 6G for pitch ${P} mm: ISO 965-1:2013 prints no grade 6 tolerance here. ${(() => { const h = hole(sz.d, P); return h ? `For ${name}×${P} use ${h.cls}: hole before tapping ${range(h.i.minor.min, h.i.minor.max)} mm.` : ''; })()}</p>` : '';
      return `<h2>${esc(name)}×${P} (${kind})</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Basic dimension</th><th scope="col">mm</th></tr></thead><tbody>
<tr><th scope="row">Major diameter d, D</th><td>${sz.d}</td></tr>
<tr><th scope="row">Pitch diameter d2, D2</th><td>${f3(r.basic.D2)}</td></tr>
<tr><th scope="row">Minor diameter D1 (internal)</th><td>${f3(r.basic.D1)}</td></tr>
<tr><th scope="row">Thread depth, external h3 / internal H1</th><td>${f3(r.basic.h3)} / ${f3(r.basic.H1)}</td></tr></tbody></table></div>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Limits of size, mm</th><th scope="col">Max</th><th scope="col">Min</th></tr></thead><tbody>
${ex(r.external, 'major', 'External 6g: major diameter')}${ex(r.external, 'pitch', 'External 6g: pitch diameter')}${ex(rh.external, 'major', 'External 6h: major diameter')}${ex(rh.external, 'pitch', 'External 6h: pitch diameter')}${inn(r.internal, 'pitch', 'Internal 6H: pitch diameter')}${inn(r.internal, 'minor', 'Internal 6H: minor diameter (hole before tapping)')}${inn(rh.internal, 'pitch', 'Internal 6G: pitch diameter')}${inn(rh.internal, 'minor', 'Internal 6G: minor diameter')}</tbody></table></div>${missing}
<p class="calc-note">${esc(rend.groupsText(TH, sz.d, P))}</p>
<h3>Other classes of ${esc(name)}×${P}</h3>
${rend.classTableHtml(TH, sz.d, P)}
<p><a href="/tools/metric-thread-calculator/?d=${sz.d}&p=${P}">Open ${esc(name)}×${P} in the calculator →</a> · <a href="/tools/metric-tap-drill-chart/?val=M${sz.d}x${P}">Tap drills for ${esc(name)}×${P} →</a></p>`;
    }).join('\n');
    const first = ps[0];
    const rr = TH.limits(sz.d, first, '6g', '6H');
    const h = hole(sz.d, first);
    const faq = [
      [`What is the pitch of ${name}?`, sz.coarse ? `The coarse pitch of ${name} is ${sz.coarse} mm.${sz.fine.length ? ` ISO 262 also lists the fine pitch${sz.fine.length > 1 ? 'es' : ''} ${sz.fine.join(' mm and ')} mm.` : ' ISO 262 lists no fine pitch for this size.'}` : `${name} has no coarse pitch in ISO 262; the listed pitches are ${sz.fine.join(' mm and ')} mm.`],
      [`What is the pitch diameter of ${name}×${first}?`, `The basic pitch diameter is ${f3(rr.basic.D2)} mm. For the external thread 6g it lies between ${f3(rr.external.pitch.min)} and ${f3(rr.external.pitch.max)} mm${rr.internal.error ? '.' : `; for the internal thread 6H between ${f3(rr.internal.pitch.min)} and ${f3(rr.internal.pitch.max)} mm.`}`],
      [`What hole is drilled before tapping ${name}×${first}?`, h ? `The minor diameter of the internal thread ${h.cls} must be between ${f3(h.i.minor.min)} and ${f3(h.i.minor.max)} mm, so the hole is drilled within that range.${h.cls === '6H' ? '' : ` ISO 965-1:2013 prints no 6H for this pitch, so the finer class ${h.cls} is used.`}` : 'ISO 965-1:2013 prints no internal tolerance class for this pitch.'],
      [`How long is a normal length of engagement for ${name}×${first}?`, (() => { const g = TH.lengthGroups(sz.d, first); return g ? `ISO 965-1:2013, Table 6 gives a normal (N) length of engagement of over ${g.N.min} mm up to ${g.N.max} mm; up to ${g.S.max} mm is short (S) and over ${g.L.min} mm is long (L).` : 'Table 6 of ISO 965-1:2013 gives no length groups for this pitch.'; })()],
      [`Is ${name} a first-choice size?`, `${name} is a ${sz.choice === 1 ? 'first' : 'second'}-choice diameter in ISO 262:2023, Table 1.`],
    ];
    const body = `
<p>${name} in ISO 262:2023: ${sz.choice === 1 ? 'first-choice' : 'second-choice'} nominal diameter ${sz.d} mm, ${ps.length === 1 ? `pitch ${ps[0]} mm` : `pitches ${ps.join(', ')} mm`}. The tables give the basic dimensions, the limits of size for the medium classes 6g, 6h (external) and 6H, 6G (internal), and for the other classes of the normal length group of ISO 965-1:2013, computed with the same engine as the <a href="/tools/metric-thread-calculator/?d=${sz.d}&p=${first}">metric thread calculator</a>.</p>
${blocks}
${tChecked}
<h2>Frequently asked questions</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
${tStdHtml}
${relatedBlock('metric-thread-calculator', 4)}
<p>Parts with ${esc(name)} threads? <a href="/#rfq">Submit an RFQ</a>. Other sizes: ${TH.sizes.filter((x) => x.d !== sz.d && x.choice === 1).slice(0, 14).map((x) => `<a href="/tools/threads/${tSlug(x.d)}/">M${x.d}</a>`).join(', ')}.</p>`;
    const title = `${name} Thread: Pitch, Pitch Diameter and Tolerances`;
    const desc = `${name} metric thread: ${ps.length === 1 ? `pitch ${ps[0]} mm` : `pitches ${ps.join(', ')} mm`}, pitch diameter, limits for 6g/6h/6H/6G and other classes of ISO 965-1:2013, hole before tapping.`;
    const dir = path.join(ROOT, 'tools', 'threads', tSlug(sz.d));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({
      title, description: desc, canonical: url, h1: `${esc(name)} <strong>Thread</strong>`, crumb: `${name} thread`, category: 'free tools',
      lead: `Pitch, pitch diameter and tolerance classes of ${name} from ISO 262 and ISO 965-1:2013.`, body,
      ld: ld(`${name} thread`, url, desc, faq, { '@type': 'Article', headline: title, description: desc, url, dateModified: DATE, publisher: org }),
    }));
  }
};

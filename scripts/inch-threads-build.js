/*
 * Builds one page per standard unified inch thread size: /tools/inch-threads/<slug>/ (71 sizes, #0 to 6 in).
 * Everything on a page comes from the same engines as the charts: basic dimensions (inch-threads.js, formulas of ASME B1.1),
 * the printed limits of size of classes 1A to 3B (inch-limits.js, Table 3A) and the drills inside the minor-diameter limits
 * (tap-drill.js, drills.js). Called from build-tools.js.
 */
const fs = require('fs');
const path = require('path');
const { inchName, inchSlug } = require('./inch-slug.js');

module.exports = async function buildInchThreads({ page, esc, jsonLd, SITE_URL, ROOT, DATE }) {
  const [it, il, dr, td] = await Promise.all([
    import('../tools/assets/inch-threads.js'),
    import('../tools/assets/inch-limits.js'),
    import('../tools/assets/drills.js'),
    import('../tools/assets/tap-drill.js'),
  ]);
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const Tdata = rd('inch-threads.json');
  const Ldata = rd('inch-thread-limits.json');
  const T = it.createInchThreads(Tdata);
  const L = il.createInchLimits(Ldata);
  const Dr = dr.createDrills(rd('drill-sizes.json'));
  const sizes = T.sizes();
  const f4 = (v) => v.toFixed(4);
  const f3 = (v) => v.toFixed(3);
  const dname = (g) => g.names.map(dr.label).join(' = ');
  const org = { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL };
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
  /** "1/4-20 UNC": the series name a shop uses (UNC, UNF, UNEF), else n-UN */
  const label = (r) => `${it.sizeName(r.d)}-${it.tpiText(r.n)} ${['UNC', 'UNF', 'UNEF'].find((s) => r.series.includes(s)) || 'UN'}`;
  const typos = Ldata.print_typos || [];

  sizes.forEach((D, idx) => {
    const name = inchName(D);
    const slug = inchSlug(D);
    const display = name.startsWith('#') ? `${name}` : `${name} in`;
    const rows = T.find(T.parse(name)).sort((a, b) => a.n - b.n);
    const url = `${SITE_URL}/tools/inch-threads/${slug}/`;
    const labels = rows.map(label);
    const first = rows.find((r) => r.series.includes('UNC')) || rows[0];
    const noLimits = rows.filter((r) => !L.get(r.d, r.n));

    // ---- FAQ, every figure from the engines
    const faq = [];
    faq.push([`What threads per inch are standard for ${display}?`, `${display} (${f4(D)} in, ${f3(D * 25.4)} mm) has ${rows.length} standard pitch${rows.length > 1 ? 'es' : ''} in the unified inch series: ${labels.join(', ')}.`]);
    faq.push([`What is the major, pitch and minor diameter of ${label(first)}?`, `Major diameter ${f4(first.D)} in, basic pitch diameter ${f4(first.d2)} in, minor diameter of the internal thread ${f4(first.D1)} in, pitch ${f4(1 / first.n)} in (${it.tpiText(first.n)} threads per inch).`]);
    const tfirst = L.get(first.d, first.n) ? il.tapDrills(L, Dr, first.d, first.n) : null;
    if (tfirst) {
      const lst = tfirst.list.map((x) => `${dname(x.g)} (${f4(x.g.in)} in)`).join(', ');
      faq.push([`What is the tap drill size for ${label(first)}?`, `The minor diameter of a class 2B tapped hole must lie between ${il.fMinor(tfirst.range.minmin, '2B')} and ${il.fMinor(tfirst.range.minmax, '2B')} in. ${tfirst.list.length ? `The drills of the table inside these limits are ${lst}.` : 'No drill of the table lies inside these limits.'}`]);
      const e = L.ext(L.get(first.d, first.n), '2A'), i = L.int(L.get(first.d, first.n), '2B');
      if (e && i) faq.push([`What are the class 2A and 2B pitch diameter limits of ${label(first)}?`, `Class 2A (external): ${f4(e.pmin)} to ${f4(e.pmax)} in, allowance ${f4(e.allow)} in. Class 2B (internal): ${f4(i.pmin)} to ${f4(i.pmax)} in.`]);
    }
    const kind = (r) => (r.series.includes('UNC') ? 'coarse series (UNC)' : r.series.includes('UNF') ? 'fine series (UNF)' : r.series.includes('UNEF') ? 'extra-fine series (UNEF)' : `constant-pitch series (${r.n}-UN)`);
    if (rows.length > 1) faq.push([`Which ${display} thread is coarse and which is fine?`, rows.map((r) => `${label(r)}: ${kind(r)}`).join('; ') + '.']);

    const typoNote = typos.filter((t) => Math.abs(t.d - D) < 1e-9).map((t) => `<p class="calc-note">One printed value of the standard is not copied: ${esc(it.sizeName(t.d))}-${t.n} class ${esc(t.class)}, ${esc(t.field)}, is printed as ${t.printed.toFixed(3)}; ${esc(t.why)}. The value used here is ${t.used.toFixed(3)} in.</p>`).join('');
    const missing = noLimits.length ? `<p class="calc-note">Table 3A of ASME B1.1 gives no limits of size for ${noLimits.map((r) => esc(label(r))).join(', ')}; only the basic dimensions are listed for it.</p>` : '';

    const prev = sizes[idx - 1], next = sizes[idx + 1];
    const near = sizes.slice(Math.max(0, idx - 4), Math.max(0, idx - 1)).concat(sizes.slice(idx + 2, idx + 5));
    const link = (d) => `<a href="/tools/inch-threads/${inchSlug(d)}/">${esc(inchName(d).startsWith('#') ? inchName(d) : `${inchName(d)} in`)}</a>`;

    const body = `
<p>${esc(display)} in the unified inch series of ASME B1.1-1989: nominal diameter ${f4(D)} in (${f3(D * 25.4)} mm), ${rows.length} standard pitch${rows.length > 1 ? 'es' : ''}: ${esc(labels.join(', '))}. The tables give the basic dimensions, the drills that lie inside the minor-diameter limits of the tapped hole, and the printed limits of size of the classes 1A, 2A, 3A (external) and 1B, 2B, 3B (internal).</p>

<h2>Basic dimensions of ${esc(display)} threads</h2>
${it.renderInch(T, name)}

<h2>Tap drills and limits of size</h2>
${td.renderTap(T, L, Dr, name)}
${typoNote}${missing}
<h2>Where the numbers come from</h2>
<ul>
<li>The basic dimensions follow from the formulas of ASME B1.1-1989 and agree with its Tables 8 to 18; the <a href="/tools/unified-inch-thread-chart/">unified inch thread chart</a> says how they were compared.</li>
<li>The limits of size are the values printed in Table 3A, not recalculated; the <a href="/tools/tap-drill-size-chart/">tap drill chart</a> explains how the table was read and tested.</li>
<li>The drills are those of ASME B94.11M. The percentages of full thread are shown on two conventions (1.0825 P and the older 1.299 P); the <a href="/tools/thread-percentage-calculator/">thread percentage calculator</a> works out any other drill.</li>
</ul>

<h2>Frequently asked questions</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}

<h2>Standards used</h2>
<ul class="std-list"><li>ASME B1.1-1989, Unified Inch Screw Threads (UN and UNR Thread Form): Tables 3A and 8 to 18.</li>
<li>ASME B94.11M-1993, Twist Drills.</li></ul>
<p class="calc-note">The numerical values are facts taken from these standards; the standards remain &copy; ASME. Buy the current edition for contractual use.</p>
<p>Parts with ${esc(display)} threads? <a href="/rfq/">Submit an RFQ</a>. ${prev !== undefined ? `Previous size: ${link(prev)}. ` : ''}${next !== undefined ? `Next size: ${link(next)}. ` : ''}Nearby sizes: ${near.map(link).join(', ')}. All sizes are listed on the <a href="/tools/unified-inch-thread-chart/#sizes">unified inch thread chart</a>. Metric threads: <a href="/tools/metric-thread-calculator/">metric thread calculator</a> and <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a>.</p>`;

    const rank = (r) => ['UNC', 'UNF', 'UNEF'].findIndex((x) => r.series.includes(x));
    const lead2 = rows.slice().sort((x, y) => (rank(x) < 0 ? 9 : rank(x)) - (rank(y) < 0 ? 9 : rank(y)) || x.n - y.n).slice(0, 2).map(label);
    const title = `${lead2.join(', ')} Thread: Tap Drill and Class Limits`;
    const desc = `${display} unified inch thread: ${rows.length} standard pitch${rows.length > 1 ? 'es' : ''} (${labels.slice(0, 4).join(', ')}${rows.length > 4 ? ', ...' : ''}), basic dimensions, tap drills inside the minor-diameter limits and the 1A to 3B limits of size from ASME B1.1.`;
    const dir = path.join(ROOT, 'tools', 'inch-threads', slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({
      title, description: desc, canonical: url, h1: `${esc(display)} <strong>Thread</strong>`, crumb: `${display} thread`, category: 'free tools',
      lead: `Standard pitches, basic dimensions, tap drills and class limits of ${display} unified inch threads, from ASME B1.1.`, body,
      ld: ld(`${display} thread`, url, desc, faq, { '@type': 'Article', headline: title, description: desc, url, dateModified: DATE, publisher: org }),
    }));
  });
  return sizes.length;
};

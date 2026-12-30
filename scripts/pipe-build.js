/*
 * Builds the steel pipe pages that are not calculators: one page per nominal pipe size, /tools/pipe-sizes/nps-<size>/ (44 sizes),
 * and one page per wall designation, /tools/pipe-schedules/<slug>/ (Schedule 5 to 160, STD, XS, XXS). Every figure comes from
 * the table of ASME B36.10M-2022 in tools/data/pipe-b3610.json through the same engine as the calculator (tools/assets/pipe.js).
 * The calculator and the chart are described in scripts/calc-pages/. Called from build-tools.js.
 */
const fs = require('fs');
const path = require('path');
const { npsSlug, DESIGNATIONS } = require('./pipe-slug.js');
const { relatedBlock } = require('./tools-related.js');

module.exports = async function buildPipes({ page, esc, jsonLd, SITE_URL, ROOT, DATE }) {
  const [pp, pr] = await Promise.all([import('../tools/assets/pipe.js'), import('../tools/assets/pipe-render.js')]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'pipe-b3610.json'), 'utf8'));
  const E = pp.createPipe(data);
  const { f2, f3, wallLabel, odMmText } = pr;
  const org = { '@type': 'Organization', name: 'Precision Machining Co.', url: SITE_URL };
  const odText = (z) => (z.odIn >= 32 ? z.odIn.toFixed(1) : z.odIn >= 10 ? z.odIn.toFixed(2) : z.odIn.toFixed(3));
  const ld = (name, url, desc, faq, extra) => jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      extra,
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: String(a).replace(/<[^>]+>/g, '') } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_URL}/tools/` },
        { '@type': 'ListItem', position: 3, name: 'Pipe schedule chart', item: `${SITE_URL}/tools/pipe-schedule-chart/` },
        { '@type': 'ListItem', position: 4, name, item: url },
      ] },
    ],
  });
  const sizes = E.sizes;
  const noteBlock = (rows, onSizePage) => {
    const items = [];
    for (const n of E.notes) {
      if (!rows.some((r) => r.dn === n.dn && Math.abs(r.tIn - n.t_in) < 1e-9)) continue;
      const who = onSizePage ? '' : `<strong>NPS ${esc(E.sizes.find((z) => z.dn === n.dn).nps)}</strong>, `;
      if (n.kind === 'misprint') items.push(`<li>${who}wall ${n.t_in.toFixed(3)} in: the standard prints ${esc(n.printed)} for the ${n.cell === 't_mm' ? 'wall in mm' : 'mass in kg/m'}. The other columns of the row and the equation of section 6 give ${esc(String(n.value))}; this page shows ${esc(String(n.value))}.</li>`);
      else items.push(`<li>${who}wall ${n.t_in.toFixed(3)} in: the equation gives ${esc(String(n.equation))} kg/m, a value at a rounding edge (372.905); the standard prints ${esc(n.printed)}, which is shown.</li>`);
    }
    return items.length ? `<h3>Printed values that differ from the equation</h3><ul>${items.join('')}</ul>` : '';
  };
  const prevNext = (i) => {
    const a = sizes[i - 1], b = sizes[i + 1];
    return `<p class="calc-hint">${a ? `Previous size: <a href="/tools/pipe-sizes/${npsSlug(a.nps)}/">NPS ${esc(a.nps)}</a>. ` : ''}${b ? `Next size: <a href="/tools/pipe-sizes/${npsSlug(b.nps)}/">NPS ${esc(b.nps)}</a>.` : ''}</p>`;
  };

  // ---------- one page per size
  sizes.forEach((z, i) => {
    const slug = npsSlug(z.nps);
    const url = `${SITE_URL}/tools/pipe-sizes/${slug}/`;
    const tagged = z.rows.filter((r) => r.ident || r.sched);
    const sch = (t) => z.rows.find((r) => E.tags(r).includes(t));
    const s40 = sch('40'), s80 = sch('80'), std = sch('STD'), xs = sch('XS'), xxs = sch('XXS');
    const heavy = z.rows[z.rows.length - 1], light = z.rows[0];
    const name = `NPS ${z.nps} (DN ${z.dn})`;
    const title = `NPS ${z.nps} Pipe Dimensions: OD ${odText(z)} in, Wall Thickness and Weight`;
    const desc = `${name} steel pipe to ASME B36.10M: outside diameter ${odText(z)} in (${odMmText(z)} mm), ${z.rows.length} wall thicknesses from ${f3(light.tIn)} to ${f3(heavy.tIn)} in${tagged.length ? ` (${tagged.map((r) => wallLabel(r)).slice(0, 5).join(', ')}...)` : ''}, inside diameter and weight in lb/ft and kg/m.`;
    const faq = [];
    faq.push([`What is the outside diameter of NPS ${z.nps} pipe?`, `${odText(z)} in (${odMmText(z)} mm). ${z.npsValue >= 14 ? 'From NPS 14 the outside diameter equals the nominal size.' : 'NPS 12 and smaller have an outside diameter larger than the nominal size: the nominal size is a designator, not a dimension.'} The size is also written DN ${z.dn} in the metric designation.`]);
    if (s40) faq.push([`What is the wall thickness of NPS ${z.nps} schedule 40 pipe?`, `${f3(s40.tIn)} in (${f2(s40.tMm)} mm). The inside diameter is ${f3((z.odMm - 2 * s40.tMm) / 25.4)} in (${f2(z.odMm - 2 * s40.tMm)} mm) and the plain end weight is ${f2(s40.lbFt)} lb/ft (${f2(s40.kgM)} kg/m).${std && std !== s40 ? ` Standard weight (STD) is ${f3(std.tIn)} in.` : ''}`]);
    if (s80) faq.push([`What is the wall thickness of NPS ${z.nps} schedule 80 pipe?`, `${f3(s80.tIn)} in (${f2(s80.tMm)} mm), ${f2(s80.lbFt)} lb/ft (${f2(s80.kgM)} kg/m), inside diameter ${f2(z.odMm - 2 * s80.tMm)} mm.${xs ? ` Extra-strong (XS) is ${f3(xs.tIn)} in${xs === s80 ? ', the same wall as schedule 80' : ''}.` : ''}`]);
    if (xxs) faq.push([`What is the wall of NPS ${z.nps} double extra-strong (XXS) pipe?`, `${f3(xxs.tIn)} in (${f2(xxs.tMm)} mm), weighing ${f2(xxs.lbFt)} lb/ft (${f2(xxs.kgM)} kg/m).`]);
    faq.push([`How much does NPS ${z.nps} pipe weigh?`, `It depends on the wall: from ${f2(light.lbFt)} lb/ft (${f2(light.kgM)} kg/m) at ${f3(light.tIn)} in to ${f2(heavy.lbFt)} lb/ft (${f2(heavy.kgM)} kg/m) at ${f3(heavy.tIn)} in. The weight of a length of any wall is in the <a href="/tools/pipe-weight-calculator/?val=${encodeURIComponent(z.nps)}">pipe weight calculator</a>.`]);
    const designations = DESIGNATIONS.filter((d) => E.pickWall(z, d.token));
    const body = `
<p>${esc(name)} is a size of welded and seamless wrought steel pipe in ASME B36.10M. The outside diameter is <strong>${odText(z)} in (${odMmText(z)} mm)</strong>. The standard lists <strong>${z.rows.length}</strong> wall thicknesses for this size, from ${f3(light.tIn)} in (${f2(light.tMm)} mm) to ${f3(heavy.tIn)} in (${f2(heavy.tMm)} mm)${tagged.length ? `; ${tagged.length} of them carry a designation (${esc(tagged.map(wallLabel).join('; '))})` : ''}.</p>

<h2>Wall thickness, inside diameter and weight</h2>
${pr.renderSizeTable(z)}
<p class="calc-hint">Outside diameter, wall and weight are the values of Table 2-1. The inside diameter is computed (OD minus twice the wall); the standard does not print it. Weights are plain end: the pipe body without threads, coupling or coating. A blank designation means the wall is listed without a schedule number or STD / XS / XXS.</p>
${noteBlock(z.rows, true)}

<h2>Designations of this size</h2>
<ul>
${designations.map((d) => { const r = E.pickWall(z, d.token); return `<li><a href="/tools/pipe-schedules/${d.slug}/">${esc(d.name)}</a>: wall ${f3(r.tIn)} in (${f2(r.tMm)} mm), ${f2(r.lbFt)} lb/ft.</li>`; }).join('\n') || '<li>This size has no schedule number or STD / XS / XXS designation in the table.</li>'}
</ul>
${prevNext(i)}

<h2>Frequently asked questions</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${a}</p>`).join('\n')}

<h2>Where these numbers come from</h2>
<p>Table 2-1 of ASME B36.10M-2022, read from a scan and checked cell by cell against the equations of section 6 (W = 10.69 (D \u2212 t) t in lb/ft and W = 0.0246615 (D \u2212 t) t in kg/m): every weight reproduces. The method and the three cells where the printed table disagrees with its own equation are described on the <a href="/tools/pipe-weight-calculator/">pipe weight calculator</a> page. The standard gives dimensions, not a pressure rating: the wall for a given pressure is chosen under the piping code that governs the job.</p>
<p>All sizes and schedules in one table: <a href="/tools/pipe-schedule-chart/">pipe schedule chart</a>.</p>

${relatedBlock('pipe-weight-calculator', 4)}
<p>Need pipe fittings, flanges or machined parts made to a drawing? <a href="/rfq/">Submit an RFQ</a> and we will find shops that can quote the part.</p>`;
    const dir = path.join(ROOT, 'tools', 'pipe-sizes', slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({
      title, description: desc, canonical: url, h1: `NPS ${esc(z.nps)} <strong>Pipe</strong>`, crumb: `NPS ${z.nps} pipe`, category: 'free tools',
      lead: `Outside diameter, wall thickness by schedule, inside diameter and weight of NPS ${z.nps} (DN ${z.dn}) steel pipe, from ASME B36.10M.`, body,
      ld: ld(`NPS ${z.nps} pipe`, url, desc, faq, { '@type': 'Article', headline: title, description: desc, url, dateModified: DATE, publisher: org }),
    }));
  });

  // ---------- one page per designation
  for (const d of DESIGNATIONS) {
    const list = sizes.map((z) => ({ z, r: E.pickWall(z, d.token) })).filter((x) => x.r);
    if (!list.length) continue;
    const url = `${SITE_URL}/tools/pipe-schedules/${d.slug}/`;
    const first = list[0], last = list[list.length - 1];
    const isSched = /^\d+$/.test(d.token);
    const title = isSched ? `${d.name} Pipe Dimensions and Weight Chart (NPS ${first.z.nps} to ${last.z.nps})` : `${d.name} Steel Pipe: Wall Thickness and Weight by Size (NPS ${first.z.nps} to ${last.z.nps})`;
    const desc = `${d.name} steel pipe to ASME B36.10M: outside diameter, wall thickness, inside diameter and weight in lb/ft and kg/m for ${list.length} sizes from NPS ${first.z.nps} to NPS ${last.z.nps}.`;
    const two = list.find((x) => x.z.nps === '2') || list[Math.floor(list.length / 2)];
    const four = list.find((x) => x.z.nps === '4');
    const faq = [];
    faq.push([`What is the wall thickness of ${d.name.toLowerCase().startsWith('schedule') ? d.name.toLowerCase() : d.name} pipe?`, `It depends on the size. For NPS ${two.z.nps} it is ${f3(two.r.tIn)} in (${f2(two.r.tMm)} mm)${four ? `, for NPS 4 it is ${f3(four.r.tIn)} in (${f2(four.r.tMm)} mm)` : ''}. The table lists all ${list.length} sizes that have it.`]);
    faq.push([`How much does NPS ${two.z.nps} ${d.short} pipe weigh?`, `${f2(two.r.lbFt)} lb/ft (${f2(two.r.kgM)} kg/m), plain end.`]);
    if (isSched) faq.push([`Does every size have a ${d.name.toLowerCase()}?`, `No. In ASME B36.10M this designation appears for ${list.length} of the ${sizes.length} sizes, from NPS ${first.z.nps} to NPS ${last.z.nps}. The wall thickness of a given schedule grows with the size.`]);
    else faq.push([`How does ${d.short} relate to the schedule numbers?`, `${d.short} is one of the three older wall designations of the standard (STD, XS, XXS). In several sizes the wall is the same as a schedule number; the table shows that in the designation column.`]);
    const rows = list.map(({ z, r }) => `<tr><th scope="row"><a href="/tools/pipe-sizes/${npsSlug(z.nps)}/">NPS ${esc(z.nps)}</a> (DN ${z.dn})</th><td>${odText(z)}</td><td>${odMmText(z)}</td><td>${f3(r.tIn)}</td><td>${f2(r.tMm)}</td><td>${f2(z.odMm - 2 * r.tMm)}</td><td>${f2(r.lbFt)}</td><td>${f2(r.kgM)}</td>${isSched ? '' : `<td>${esc(wallLabel(r))}</td>`}</tr>`).join('');
    const body = `
<p>${esc(d.name)} is a wall designation of ASME B36.10M welded and seamless wrought steel pipe. This table gives, for every size that has it, the outside diameter, the wall thickness, the computed inside diameter and the plain end weight.</p>
<h2>${esc(d.name)} pipe: dimensions and weight</h2>
<div class="tbl-wrap"><table class="calc-table"><thead><tr><th scope="col">Size</th><th scope="col">OD, in</th><th scope="col">OD, mm</th><th scope="col">Wall, in</th><th scope="col">Wall, mm</th><th scope="col">Inside dia., mm</th><th scope="col">Weight, lb/ft</th><th scope="col">Mass, kg/m</th>${isSched ? '' : '<th scope="col">Also</th>'}</tr></thead><tbody>${rows}</tbody></table></div>
<p class="calc-hint">Outside diameter, wall and weight are the values of Table 2-1; the inside diameter is computed. Plain end weights, nominal. Click a size for every wall of that size.</p>
${noteBlock(list.map((x) => x.r), false)}

<h2>Frequently asked questions</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${a}</p>`).join('\n')}

<h2>Where these numbers come from</h2>
<p>Table 2-1 of ASME B36.10M-2022, checked cell by cell against the equations of section 6 of the standard; see the <a href="/tools/pipe-weight-calculator/">pipe weight calculator</a> for the method. Dimensions only: the standard does not give a pressure rating. All sizes and schedules: <a href="/tools/pipe-schedule-chart/">pipe schedule chart</a>.</p>

${relatedBlock('pipe-weight-calculator', 4)}
<p>Need pipe fittings, flanges or machined parts made to a drawing? <a href="/rfq/">Submit an RFQ</a> and we will find shops that can quote the part.</p>`;
    const dir = path.join(ROOT, 'tools', 'pipe-schedules', d.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page({
      title, description: desc, canonical: url, h1: `${esc(d.name)} <strong>Pipe</strong>`, crumb: d.name, category: 'free tools',
      lead: `Wall thickness, inside diameter and weight of ${d.name} steel pipe for every size, from ASME B36.10M.`, body,
      ld: ld(d.name, url, desc, faq, { '@type': 'Article', headline: title, description: desc, url, dateModified: DATE, publisher: org }),
    }));
  }
  return sizes.length + DESIGNATIONS.length;
};

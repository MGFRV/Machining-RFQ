const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table, ROOT }) => {
  const d = await import('../../tools/assets/drills.js');
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'drill-sizes.json'), 'utf8'));
  const D = d.createDrills(data);
  const tab = (t, key) => D.rows(t).map((s) => [esc(key(s)), d.fmtIn(s.in), d.fmtMm(s.mm)]);
  const nums = tab('n', (s) => `#${s.name}`);
  const lets = tab('l', (s) => `Letter ${s.name}`);
  const fracs = tab('f', (s) => `${s.name} in`);
  const mets = tab('m', (s) => `${s.name} mm`);
  const at = (t, n) => D.find(t, n);
  const n7 = at('n', '7'), n80 = at('n', '80'), a = at('l', 'A'), z = at('l', 'Z');
  const quarter = at('f', '1/4');
  const same = D.groups.filter((g) => g.names.some((s) => s.t === 'm') && g.names.some((s) => s.t === 'n' || s.t === 'l' || s.t === 'f'));
  const sameText = same.slice(0, 4).map((g) => g.names.map(d.label).join(' = ') + ` (${d.fmtIn(g.in)} in)`).join('; ');

  return {
    name: 'Drill size chart and finder',
    title: 'Drill Size Chart: Number, Letter, Fraction, mm to Inch',
    desc: 'Free drill size chart: number, letter, fractional and metric twist drills in decimal inches and mm, with a finder for the nearest standard drill.',
    h1: 'Drill Size <strong>Chart</strong>',
    crumb: 'Drill size chart',
    lead: 'Number, letter, fractional and metric twist drills with decimal inch and millimetre sizes, and a finder for the nearest standard drill.',
    intro: `Type a drill (<strong>#7</strong>, <strong>N</strong>, <strong>7/16</strong>), a decimal inch (<strong>0.257 in</strong>) or a hole diameter in millimetres (<strong>6.5 mm</strong>). The finder shows whether it is a standard drill, the closest drill, the largest drill that is not over the size and the smallest drill that is not under it. The full tables below list every size: ${D.rows('n').length} number drills, ${D.rows('l').length} letter drills, ${D.rows('f').length} fractional drills from 1/64 to 1 inch and ${D.rows('m').length} metric drills. The sizes are the diameters of ASME B94.11M-1993.`,
    testFile: 'test/drills.test.mjs',
    script: 'drills-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('val', 'Drill or size', { value: '6.5', mode: 'text', hint: 'For example #7, N, 7/16, 6.5 mm or 0.257 in.' }), field('unit', 'Unit when none is typed', { options: [['mm', 'Millimetres'], ['in', 'Inches']], value: 'mm' }))}
  </form>`,
    result: d.renderDrills(D, '6.5', 'mm'),
    sections: `
<h2>How drill sizes are named</h2>
<ul>
<li><strong>Number drills</strong> run from #1 (${d.fmtIn(at('n', '1').in)} in, ${d.fmtMm(at('n', '1').mm)} mm) down to #97 (${d.fmtIn(at('n', '97').in)} in, ${d.fmtMm(at('n', '97').mm)} mm). A bigger number is a smaller drill: #7 is ${d.fmtIn(n7.in)} in = ${d.fmtMm(n7.mm)} mm and #80 is ${d.fmtIn(n80.in)} in = ${d.fmtMm(n80.mm)} mm.</li>
<li><strong>Letter drills</strong> run from A (${d.fmtIn(a.in)} in, ${d.fmtMm(a.mm)} mm) up to Z (${d.fmtIn(z.in)} in, ${d.fmtMm(z.mm)} mm). A bigger letter is a bigger drill.</li>
<li><strong>Fractional drills</strong> are whole 64ths of an inch: 1/64 in = 0.015625 in = 0.396875 mm. For example 1/4 in is ${d.fmtIn(quarter.in)} in = ${d.fmtMm(quarter.mm)} mm.</li>
<li><strong>Metric drills</strong> are named by their diameter in millimetres. Some metric drills are the same size as an inch drill: ${esc(sameText)}.</li>
</ul>

<h2>Fractional drills, 1/64 to 1 inch</h2>
${table(['Drill', 'Decimal inch', 'Millimetres'], fracs)}

<h2>Number drills, #97 to #1</h2>
${table(['Drill', 'Decimal inch', 'Millimetres'], nums)}

<h2>Letter drills, A to Z</h2>
${table(['Drill', 'Decimal inch', 'Millimetres'], lets)}

<h2>Metric drills, ${d.fmtMm(D.rows('m')[0].mm)} to ${d.fmtMm(D.rows('m')[D.rows('m').length - 1].mm)} mm</h2>
${table(['Drill', 'Decimal inch', 'Millimetres'], mets)}`,
    checks: [
      `All ${D.sizes.length} sizes were read from the printed table of ASME B94.11M-1993 (the diameter columns of the table of straight shank twist drills, as reproduced in a reference handbook, not from the standard itself) and checked by machine: the list has every number drill from #1 to #97, every letter from A to Z and every 64th of an inch from 1/64 to 1, and the printed millimetre value of each row agrees with the decimal inch times 25.4 within the rounding of the table. A sample of rows was also compared with the page image.`,
      'A second, independent printed chart was compared drill by drill: all number and letter drills agree to four decimals. Two misprints in the first source (2.46 mm for the 2.45 mm drill, 0.7879 in for the 20 mm drill, which is 0.7874 in) were found by the checks and were not copied.',
      'The millimetres on this page are calculated from the inch size: number and letter drills as the decimal inch times 25.4, fractional drills as exactly n/64 inch times 25.4, both rounded to 0.001 mm. Metric drills are shown as named. The printed table rounds the millimetres of fractional drills from the four-decimal inch value, so a few printed values differ from these by up to 0.002 mm (3/32 in is 2.381 mm here and 2.383 mm in the printed table).',
      'The finder is tested for exact sizes, designations (#7, N, 7/16), unit suffixes, sizes between two drills, the limits of the table, and the largest-not-over and smallest-not-under drills (<code>test/drills.test.mjs</code>).',
    ],
    limits: [
      'Nominal drill diameters only. The tables do not give lengths, point angles, shank sizes or the diameter of the hole the drill really cuts, which depends on the material, the machine and the drill.',
      'Only the sizes of Table 7 are listed. Other metric steps are made but are not in this table.',
      'The finder covers 0.15 mm (#97) to 25.4 mm (1 in).',
    ],
    faq: [
      ['What is a number drill?', `A twist drill named by a number from #1 (the largest, ${d.fmtIn(at('n', '1').in)} in) to #97 (the smallest, ${d.fmtIn(at('n', '97').in)} in). The decimal inch of each number is in the table above.`],
      ['What is a letter drill?', `A twist drill named A to Z, from ${d.fmtIn(a.in)} in (A) to ${d.fmtIn(z.in)} in (Z). Letter drills start just above the largest number drill.`],
      ['What is the decimal size of a #7 drill?', `${d.fmtIn(n7.in)} in, which is ${d.fmtMm(n7.mm)} mm.`],
      ['How many mm is a 1/4 inch drill?', `${d.fmtMm(quarter.mm)} mm (${d.fmtIn(quarter.in)} in). Letter E is the same size.`],
      ['How do I find the drill nearest to a given hole size?', 'Type the size in the finder. It lists the closest drill, the largest drill that is not over the size and the smallest drill that is not under it, with the difference in millimetres.'],
    ],
    related: 'See also the <a href="/tools/inch-fraction-to-mm-chart/">fraction to decimal to mm chart</a>, the <a href="/tools/metric-thread-calculator/">metric thread calculator</a> (hole size before tapping) and the <a href="/tools/drill-point-depth-calculator/">drill point and hole depth calculator</a>.',
    hub: '<a href="/tools/drill-size-chart/"><strong>Drill size chart</strong></a>: number, letter, fractional and metric drills in decimal inches and mm, with a finder for the nearest standard drill.',
    teaser: { mark: '// Drills', title: 'Drill size chart', body: 'Number, letter, fractional and metric drills in inches and mm, with a nearest-drill finder.', cta: 'Open chart →' },
  };
};

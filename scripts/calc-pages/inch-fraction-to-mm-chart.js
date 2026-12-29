module.exports = async ({ esc, field, grid, table }) => {
  const f = await import('../../tools/assets/fractions.js');
  const t = (v, d) => Number(v.toFixed(d)).toString();
  const rows64 = f.table(64, 1).map((r) => [r.text, t(r.inch, 6), t(r.mm, 4)]);
  const rows16 = f.table(16, 4).filter((r) => r.k > 16).map((r) => [r.text, t(r.inch, 4), t(r.mm, 3)]);
  const whole = Array.from({ length: 12 }, (_, i) => [i + 1, t((i + 1) * 25.4, 1)]);
  const conv = f.parseInput('7/16');

  return {
    name: 'Inch fraction to decimal to mm converter',
    title: 'Fraction to Decimal to mm Chart and Converter (1/64 inch)',
    desc: 'Free inch fraction chart and converter: every 1/64 inch as a decimal and in millimetres, a converter for fractions, decimals and mm with the nearest fraction, and tables to 4 inches.',
    h1: 'Fraction to Decimal to <strong>mm</strong>',
    crumb: 'Fraction to decimal to mm',
    lead: 'Every 1/64 inch as a decimal and in millimetres, with a converter that finds the nearest fraction.',
    intro: 'Type a fraction (7/16), a mixed number (1 3/16), a decimal inch (0.4375) or millimetres (11.1125 mm). The converter shows the value in decimal inches and millimetres, the nearest fraction with the denominator you choose, and how far that fraction is from your value. The tables below list every 1/64 inch to 1 inch and every 1/16 inch up to 4 inches. The inch is defined as exactly 25.4 mm, so every number is exact arithmetic.',
    testFile: 'test/calc-tools.test.mjs',
    script: 'fractions-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('val', 'Value', { value: '7/16', mode: 'text', hint: 'For example 7/16, 1 3/16, 0.4375 or 11.1125 mm.' }), field('unit', 'Unit when none is typed', { options: [['in', 'Inches'], ['mm', 'Millimetres']], value: 'in' }), field('den', 'Nearest fraction of', { options: [[8, '1/8'], [16, '1/16'], [32, '1/32'], [64, '1/64'], [128, '1/128']], value: '64' }))}
  </form>`,
    result: f.renderConvert(conv.inch, 64),
    sections: `
<h2>How to convert</h2>
<ul>
<li><strong>Fraction to decimal:</strong> divide the top by the bottom. 7 ÷ 16 = 0.4375 in.</li>
<li><strong>Inches to millimetres:</strong> multiply by 25.4. 0.4375 × 25.4 = <strong>11.1125 mm</strong>.</li>
<li><strong>Millimetres to inches:</strong> divide by 25.4.</li>
<li><strong>Decimal to the nearest fraction:</strong> multiply by the denominator (64), round to a whole number, put it over the denominator and reduce. 0.254 in × 64 = 16.256, rounds to 16, so 16/64 = 1/4 in, which is 0.004 in (0.1016 mm) below the original value.</li>
</ul>

<h2>Every 1/64 inch to 1 inch</h2>
${table(['Fraction', 'Decimal inch', 'Millimetres'], rows64)}

<h2>1 to 4 inches in 1/16 steps</h2>
${table(['Fraction', 'Decimal inch', 'Millimetres'], rows16)}

<h2>Whole inches in millimetres</h2>
${table(['Inches', 'Millimetres'], whole)}`,
    checks: [
      'The inch is 25.4 mm by definition (the international yard and pound agreement of 1959), so the conversion is exact; the tests check 7/16 = 0.4375 in = 11.1125 mm, 3/8 = 9.525 mm, 1/64 = 0.396875 mm and 1 in = 25.4 mm.',
      'Mixed numbers, fractions, decimals with a comma or a point, and values in millimetres are parsed in the tests; empty text, letters and a zero denominator are refused.',
      'The nearest fraction and its error are tested at 0.5 in (exact 1/2) and 0.254 in (1/4, error −0.1016 mm).',
    ],
    limits: [
      'Converts lengths only. Drill sizes (numbered, lettered) and thread sizes are separate tables in their own standards and are not listed here.',
      'Decimals are shown to 6 decimal places for inches and 4 for millimetres; round them to the tolerance of your drawing.',
    ],
    faq: [
      ['What is 1/64 inch in mm?', '0.396875 mm. Every 1/64 inch adds that amount: 1/32 is 0.79375 mm, 1/16 is 1.5875 mm, 1/8 is 3.175 mm.'],
      ['How many mm is 1/4, 3/8 and 1/2 inch?', '6.35 mm, 9.525 mm and 12.7 mm.'],
      ['How do I convert a decimal inch such as 0.375 to a fraction?', 'Multiply by 64 (24), put that over 64 (24/64) and reduce: 3/8.'],
      ['Is the inch exactly 25.4 mm?', 'Yes. Since the international yard and pound agreement of 1959 the inch is defined as exactly 25.4 millimetres, so the conversion has no rounding error.'],
    ],
    related: 'See also the <a href="/tools/stock-weight-calculator/">stock weight calculator</a>, which works in inches and pounds, and the <a href="/tools/metric-thread-calculator/">metric thread calculator</a>.',
    hub: '<a href="/tools/inch-fraction-to-mm-chart/"><strong>Fraction to decimal to mm chart</strong></a>: every 1/64 inch in decimals and millimetres, with a converter that finds the nearest fraction.',
    teaser: { mark: '// Inch ↔ mm', title: 'Fraction to decimal to mm', body: 'Every 1/64 inch in decimals and millimetres; converter with the nearest fraction.', cta: 'Open chart →' },
  };
};

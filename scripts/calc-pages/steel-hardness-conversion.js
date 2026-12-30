module.exports = async ({ esc, field, grid }) => {
  const [hd, hr] = await Promise.all([import('../../tools/assets/hardness.js'), import('../../tools/assets/hardness-render.js')]);
  const v = { scale: 'HV', value: '350' };
  const r = hd.convert(v.scale, Number(v.value));
  const opts = Object.keys(hd.SCALES).map((k) => [k, hd.SCALES[k].label]);
  const C = hd.HUB_RANGE.C, B = hd.HUB_RANGE.B, L = hd.LEEB_RANGE;

  return {
    name: 'Steel hardness conversion',
    title: 'Hardness Conversion for Steel: HRC, HRB, HV, Brinell, Knoop and Leeb (ASTM E140)',
    desc: 'Convert hardness of steel between Rockwell C, B, A, D, F and superficial scales, Vickers, Brinell, Knoop, scleroscope and Leeb D. Calculated from the conversion equations of ASTM E140, with the ranges where each scale is valid.',
    h1: 'Steel <strong>Hardness</strong> Conversion',
    crumb: 'Steel hardness conversion',
    lead: 'HRC, HRB, HV, Brinell, Knoop and Leeb for non-austenitic steels, calculated from the equations of ASTM E140.',
    intro: `Choose the scale you measured, enter the number, and read the equivalent in the other scales. The values are <strong>calculated</strong> from the conversion equations in Annexes A1, A2 and A10 of ASTM E140-12b, not looked up in a table, so any number inside the ranges works. They apply to non-austenitic steels (carbon, alloy and tool steels, as forged, annealed, normalized, quenched and tempered) and are approximate.`,
    testFile: 'test/hardness.test.mjs',
    script: 'hardness-page.js',
    rfq: false,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    ${grid(field('scale', 'Scale you measured', { options: opts, value: v.scale }), field('value', 'Hardness number', { value: v.value, mode: 'decimal', hint: 'For example 350 for HV, 58 for HRC, 92 for HRB.' }))}
  </form>`,
    result: hr.renderHardness(r, v.scale, Number(v.value)),
    sections: `
<h2>Where the conversion is valid</h2>
<ul>
<li><strong>Rockwell C range:</strong> HRC ${C[0]} to ${C[1]}. Vickers, Knoop, Rockwell A and D, the superficial N scales and the scleroscope cover this whole range. Brinell with the steel ball is covered up to HRC 52 and with the carbide ball up to HRC 59.</li>
<li><strong>Rockwell B range:</strong> HRB ${B[0]} to ${B[1]}. Vickers and Brinell are covered from HRB 55, the F scale up to HRB 75, Knoop, Rockwell A and the superficial T scales over the whole range.</li>
<li><strong>Leeb D:</strong> HLD ${L[0]} to ${L[1]}, converted to HRC, Vickers and Brinell.</li>
<li>A value near the edge of two ranges, for example 240 HV, is valid in both the Rockwell C and the Rockwell B range and both results are shown.</li>
</ul>

<h2>How the conversion works</h2>
<p>Each equation of the standard converts one scale into Rockwell C (Annex A1) or Rockwell B (Annex A2). The page first converts your value into HRC or HRB, then solves the same equations in the other direction for every other scale that is defined at that hardness. Leeb D has its own three equations (Annex A10) to HRC, Vickers and Brinell. The results are rounded to whole numbers, as the standard instructs.</p>
<p>The standard warns that an equation must not be used outside the hardness range of the table it was fitted to. That is why a scale is left out of the result when it has no value at that hardness. For example, a steel-ball Brinell number is not given for HRC 55: the steel ball is not used for steels that hard. For the same reason carbide-ball Brinell stops at HRC 59: the standard prints numbers above that only in parentheses, and the equation departs from them there.</p>

<h2>What this tool does not cover</h2>
<p>The same standard has separate conversions for austenitic stainless steel, nickel and high-nickel alloys, cartridge brass, copper and wrought aluminium. They are different from steel and are not in this tool. Do not use steel conversions for them.</p>`,
    checks: [
      'The 21 equations (10 of Annex A1, 8 of A2, 3 of A10) were read from the scan of the standard and each one was compared with the numbers printed in the table it was fitted to: Table 1 for A1, Table 2 for A2 and, for A10, eight rows of Table 10. The median difference between equation and printed value was between 0.03 and 0.4 hardness numbers for every equation; the few larger differences were digits misread by the scan reader, not differences of the equations.',
      'The coefficients are locked by a checksum in the tests, so a typing error later cannot pass unnoticed, and every equation is tested to rise steadily over the range in which it is solved.',
      'Each result is converted back with the same equation and returns the starting hardness; ranges of every scale are taken from the rows in which the standard\'s table has a value.',
      'The page contains no table from the standard: every number on it is computed.',
    ],
    limits: [
      'Non-austenitic steels only. Conversions between hardness scales are approximate and depend on the material; the standard allows them when the material cannot be tested in the scale that is needed. Test in the specified scale whenever you can.',
      'Differences of a few hardness numbers from a printed table are normal: the standard\'s equations were fitted to its tables.',
      'The standard marks Brinell numbers above 450 (steel ball) and above 650 (carbide ball) as outside the range recommended for Brinell testing; the page shows them in parentheses.',
      'Leeb results use only the three equations of Annex A10 and are not chained to other scales.',
    ],
    faq: [
      ['How do I convert HRC to HV or Brinell?', 'Choose Rockwell C as the scale, enter the HRC number (20 to 68) and read the Vickers and Brinell values in the result. Brinell with the steel ball appears only up to HRC 52.'],
      ['Is hardness conversion exact?', 'No. All conversions between scales are approximate because the scales measure the material in different ways. ASTM E140 says to use them only when testing in the needed scale is impossible, and to round to whole numbers.'],
      ['Why is there no Brinell value for a very hard steel?', 'The Brinell test is not used for steel that hard, and the standard gives no value there. Numbers above 450 for the steel ball and above 650 for the carbide ball are shown in parentheses as outside the recommended range.'],
      ['Can I use this for stainless steel or aluminium?', 'Not for austenitic stainless steel, aluminium, copper, brass or nickel alloys: ASTM E140 has separate conversions for them, which this tool does not implement.'],
      ['Where do the equations come from?', 'From ASTM E140-12b, Annex A1 (to Rockwell C), Annex A2 (to Rockwell B) and Annex A10 (Leeb D). The page does not reproduce the standard\'s tables.'],
    ],
    related: 'Strength classes of bolts are in the <a href="/tools/bolt-property-class-calculator/">bolt property class calculator</a>; surface finish and weight are in the <a href="/tools/turning-surface-finish-calculator/">turning finish</a> and <a href="/tools/stock-weight-calculator/">stock weight</a> tools.',
    hub: '<a href="/tools/steel-hardness-conversion/"><strong>Steel hardness conversion</strong></a>: HRC, HRB, HV, Brinell, Knoop and Leeb from the equations of ASTM E140, with the valid range of each scale.',
    teaser: { mark: '// Hardness', title: 'Steel hardness conversion', body: 'HRC, HRB, HV, Brinell, Knoop and Leeb, calculated from ASTM E140 equations.', cta: 'Open tool →' },
  };
};

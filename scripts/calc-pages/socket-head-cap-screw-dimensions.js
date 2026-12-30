const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, ROOT }) => {
  const [fa, fr] = await Promise.all([import('../../tools/assets/fasteners.js'), import('../../tools/assets/fasteners-render.js')]);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', 'iso4762-shcs.json'), 'utf8'));
  const F = fa.createFamily(data, 'shcs');
  const r8 = F.find('M8').row, r5 = F.find('M5').row, r10 = F.find('M10').row;
  const lg = (r, l) => l - r.b, ls = (r, l) => l - r.b - 5 * r.P;
  return {
    name: 'Socket head cap screw dimensions (ISO 4762)',
    title: 'Socket Head Cap Screw Dimensions: ISO 4762 Head, Hex Key and Thread Length',
    desc: 'Metric socket head cap screw dimensions from ISO 4762, M1.6 to M64: head diameter and height, hex socket size and depth, shank, thread length b and the formulas for grip and shank length.',
    h1: 'Socket Head Cap Screw <strong>Dimensions</strong>',
    crumb: 'Socket head cap screw dimensions',
    lead: 'Head diameter and height, hex key size and depth, shank diameter and thread length of metric socket head cap screws from ISO 4762.',
    intro: `Enter a thread (<strong>M5</strong>, <strong>M8</strong>, <strong>10</strong>) for the dimensions of the screw: head, hexagon socket, shank and thread length. ISO 4762 covers coarse threads <strong>M1.6 to M64</strong>, product grade A. Nothing is sent anywhere: the look-up runs in your browser.`,
    testFile: 'test/fasteners.test.mjs',
    script: 'shcs-page.js',
    rfq: 'Need screws or machined parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(field('val', 'Thread', { value: 'M8', mode: 'text', hint: 'M1.6 to M64, for example M8 or 8.' }))}</form>`,
    result: fr.renderLookup(F.find('M8'), 'Socket head cap screw ISO 4762'),
    sections: `
<h2>Chart of all sizes (ISO 4762)</h2>
<p>Millimetres. dk is the head diameter (max for a smooth head, min), k the head height, s the nominal hex key size, e the socket across corners, t the socket depth, ds the shank diameter, b the reference thread length. M14 is marked * because the standard puts it in brackets: its use is not recommended.</p>
${fr.renderChart('shcs', data.rows)}

<h2>Grip length and shank length</h2>
<p>For screws long enough to have a shank, the standard gives the maximum grip length (the length of the shank that can be clamped) and the minimum shank length by two formulas: <strong>l<sub>g,max</sub> = l<sub>nom</sub> \u2212 b</strong> and <strong>l<sub>s,min</sub> = l<sub>g,max</sub> \u2212 5 P</strong>. They apply to the standard lengths below the shaded area of Table 1 of the standard; in the shaded area the screw is threaded to within 3 P of the head.</p>
<div class="tbl-wrap"><table class="calc-table"><tbody>
<tr><th scope="row">M8 \u00d7 40 (b = ${esc(String(r8.b))}, P = ${esc(String(r8.P))})</th><td>l<sub>g,max</sub> = 40 \u2212 ${esc(String(r8.b))} = ${esc(String(lg(r8, 40)))} mm; l<sub>s,min</sub> = ${esc(String(lg(r8, 40)))} \u2212 5 \u00d7 ${esc(String(r8.P))} = ${esc(String(ls(r8, 40)))} mm</td></tr>
<tr><th scope="row">M5 \u00d7 40 (b = ${esc(String(r5.b))}, P = ${esc(String(r5.P))})</th><td>l<sub>g,max</sub> = ${esc(String(lg(r5, 40)))} mm; l<sub>s,min</sub> = ${esc(String(ls(r5, 40)))} mm</td></tr>
<tr><th scope="row">M10 \u00d7 60 (b = ${esc(String(r10.b))}, P = ${esc(String(r10.P))})</th><td>l<sub>g,max</sub> = ${esc(String(lg(r10, 60)))} mm; l<sub>s,min</sub> = ${esc(String(ls(r10, 60)))} mm</td></tr>
</tbody></table></div>
<h2>Relations in the table</h2>
<ul>
<li><strong>Head height.</strong> The maximum head height k equals the nominal diameter d, and so does the maximum shank diameter: M8, k max = ${esc(r8.k_max.toFixed(2))} mm.</li>
<li><strong>Socket across corners.</strong> e<sub>min</sub> = 1.14 s<sub>min</sub>: M8, ${esc(r8.s_min.toFixed(3))} \u00d7 1.14 = ${esc((r8.s_min * 1.14).toFixed(3))} mm against ${esc(r8.e_min.toFixed(3))} mm in the table.</li>
<li><strong>Which key.</strong> The nominal socket size s is the hex key: ${esc(r8.s_nom.toFixed(0))} mm for M8, ${esc(r10.s_nom.toFixed(0))} mm for M10, ${esc(r5.s_nom.toFixed(0))} mm for M5.</li>
</ul>`,
    checks: [
      'The numbers are Table 1 of ISO 4762:2004 (20 sizes). The relations of the table are tested for every size: e<sub>min</sub> = 1.14 s<sub>min</sub> (footnote e of the standard; it reproduces the printed value of every size), k<sub>max</sub> = d and d<sub>s,max</sub> = d, every minimum below its maximum, the knurled head wider than the smooth head, and the pitch equal to the ISO 262 coarse pitch of the thread engine of this site (<code>test/fasteners.test.mjs</code>).',
      'The two length formulas reproduce the printed grip and shank lengths in the cases checked against the table of the standard: M8 \u00d7 40 (12 and 5.75 mm), M5 \u00d7 40 (18 and 14 mm), M6 \u00d7 60 (36 and 31 mm) and M10 \u00d7 60 (28 and 20.5 mm).',
    ],
    limits: [
      'Dimensions only, for the standard heads of product grade A. The property classes of ISO 898-1 (8.8, 10.9, 12.9) and the loads are in the <a href="/tools/bolt-property-class-calculator/">property class calculator</a>; for steel the standard lists the classes 8.8, 10.9 and 12.9 (M3 to M39) and for stainless steel A2-70, A3-70, A4-70 and A5-70 (up to M24), with the thread tolerance 6g (5g6g for class 12.9).',
      'The table of standard lengths with their limits (the nominal length l and its minimum and maximum) is not reproduced: only the grip and shank formulas are.',
      'Low head, button head, countersunk and flange screws are other standards.',
    ],
    faq: [
      ['What hex key fits an M8 socket head cap screw?', `${esc(r8.s_nom.toFixed(0))} mm. The socket of an M8 screw (ISO 4762) is ${esc(r8.s_min.toFixed(3))} to ${esc(r8.s_max.toFixed(3))} mm across flats and at least ${esc(r8.t_min.toFixed(0))} mm deep.`],
      ['What is the head diameter and height of an M8 cap screw?', `The head is ${esc(r8.dk_min.toFixed(2))} to ${esc(r8.dk_smooth.toFixed(2))} mm in diameter (smooth head) and ${esc(r8.k_min.toFixed(2))} to ${esc(r8.k_max.toFixed(2))} mm high.`],
      ['How long is the thread on a socket head cap screw?', `The reference thread length b is ${esc(String(r8.b))} mm for M8, ${esc(String(r10.b))} mm for M10 and ${esc(String(r5.b))} mm for M5. Shorter screws are threaded nearly to the head.`],
      ['How big a counterbore does a socket head cap screw need?', `The standard gives the head, not the counterbore: the hole must be larger than the maximum head diameter d<sub>k</sub> (${esc(r8.dk_smooth.toFixed(2))} mm for M8 with a smooth head) and deeper than the maximum head height k (${esc(r8.k_max.toFixed(2))} mm), by the clearance your design needs.`],
      ['Is M14 a standard size?', 'It is in the table, but in brackets: ISO 4762 does not recommend it.'],
    ],
    related: 'See also the <a href="/tools/hex-nut-dimensions/">hex nut dimensions</a>, the <a href="/tools/flat-washer-dimensions/">flat washer dimensions</a> and the <a href="/tools/bolt-torque-calculator/">bolt torque calculator</a>.',
    hub: '<a href="/tools/socket-head-cap-screw-dimensions/"><strong>Socket head cap screw dimensions</strong></a>: head, hex key, shank and thread length of ISO 4762 screws M1.6 to M64.',
    teaser: { mark: '// Screws', title: 'Socket head cap screw dimensions', body: 'ISO 4762 head, hex key and thread length by size.', cta: 'Open the chart →' },
  };
};

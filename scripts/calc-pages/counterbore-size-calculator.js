module.exports = async ({ esc, field, grid, ROOT }) => {
  const fs = require('fs');
  const path = require('path');
  const cb = await import('../../tools/assets/counterbore.js');
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data', f), 'utf8'));
  const C = cb.createCounterbore(rd('iso4762-shcs.json'), rd('iso273-clearance-holes.json'));
  const m6 = C.find('M6'), m8 = C.find('M8'), m10 = C.find('M10'), m8b = C.find('M8', { below: 1, plate: '16' });
  const n = (v, k = 1) => esc(Number(v).toFixed(k));
  return {
    name: 'Counterbore size calculator for socket head cap screws',
    title: 'Counterbore Size Calculator for Socket Head Cap Screws (M1.6 to M64)',
    desc: 'The diameter and depth of the counterbore for a hexagon socket head cap screw (ISO 4762), from the real head size and the room you choose, with the ISO 273 through hole under it and the material left in the plate.',
    h1: 'Counterbore <strong>Size</strong> Calculator',
    crumb: 'Counterbore size calculator',
    lead: 'How big and how deep to cut the recess for the head of a socket head cap screw: from the head sizes of ISO 4762, the room you leave round it and the depth you want the head below the surface.',
    intro: `Enter the thread of the screw (<strong>M8</strong>, <strong>10</strong>, <strong>M12</strong>). The counterbore diameter is the largest head the standard allows plus the room you choose, rounded up to 0.1 mm; the depth is the head height plus the distance you want the head to sit <em>below</em> the surface. For an M8 screw with 1 mm of room and the head flush, that is \u2300 ${n(m8.D)} mm and ${n(m8.t, 2)} mm deep, over the ${esc(String(m8.H))} mm through hole of ISO 273. Give the plate thickness to see how much material is left under the counterbore. For the through hole alone, use the <a href="/tools/clearance-hole-size-chart/">clearance hole size chart</a>. Nothing is sent anywhere: the look-up runs in your browser.`,
    testFile: 'test/counterbore.test.mjs',
    script: 'counterbore-page.js',
    rfq: 'Need counterbored or drilled parts? Request a quote',
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>${grid(
      field('val', 'Thread of the screw', { value: 'M8', mode: 'text', hint: 'M1.6 to M64, for example M8 or 8.' }),
      field('room', 'Room round the head, on the diameter', { value: '1', options: [['0.5', '0.5 mm (close)'], ['1', '1 mm (normal)'], ['2', '2 mm (loose)']] }),
      field('below', 'Head sits below the surface by', { value: '0', options: [['0', '0 (flush)'], ['0.5', '0.5 mm'], ['1', '1 mm'], ['2', '2 mm']] }),
      field('series', 'Through hole (ISO 273)', { value: 'medium', options: [['fine', 'Fine'], ['medium', 'Medium'], ['coarse', 'Coarse']] }),
      field('plate', 'Plate thickness, mm (optional)', { value: '', hint: 'Leave empty if you only need the counterbore.' }),
    )}</form>`,
    result: cb.renderCounterbore(m8),
    sections: `
<h2>Chart of all sizes</h2>
<p>The head is the largest the standard allows for the screw (the knurled head, a little larger than the smooth one), so one counterbore takes both. The three counterbore columns add 0.5, 1 and 2 mm to that diameter and round up to 0.1 mm. The depth with the head flush is the head height, which for these screws is equal to the thread diameter.</p>
${cb.renderCounterboreChart(C)}

<h2>How the numbers are made</h2>
<ul>
<li><strong>Diameter:</strong> D = head diameter (largest, knurled) + room, rounded up to 0.1 mm. For M8 the head is 13.27 mm, so with 1 mm of room D = ${n(m8.D)} mm.</li>
<li><strong>Depth:</strong> t = head height + the distance the head sits below the surface. The head height of a socket head cap screw is its thread diameter, so for M8 flush t = ${n(m8.t, 2)} mm, and with the head 1 mm below the surface t = ${n(m8b.t, 2)} mm.</li>
<li><strong>Bearing ring:</strong> the head rests on the floor of the counterbore round the through hole. Its width is (bearing face diameter \u2212 through hole)/2; for M8 with the medium hole it is ${n(m8.ring, 2)} mm. If the hole is wider than the bearing face the head sits on its edge only, which is the case to avoid with the coarse series on small screws.</li>
<li><strong>Material left:</strong> plate thickness \u2212 depth. For M8 with the head 1 mm below the surface in a 16 mm plate, ${n(m8b.floor, 0)} mm are left for the through hole.</li>
</ul>

<h2>How much room round the head</h2>
<p>No standard fixes the room, and the choice is the shop's. <strong>0.5 mm</strong> keeps the head centred and looks tidy, and suits a counterbore cut on the same set-up as the hole; a hole position error eats into it at once. <strong>1 mm</strong> is the usual choice. <strong>2 mm</strong> suits parts that are drilled apart or holes whose position varies, such as welded or flame-cut work. The position error of the through hole and of the counterbore adds up, so the room must cover both: see the <a href="/tools/true-position-calculator/">true position calculator</a>.</p>

<h2>Depth: flush or below the surface</h2>
<p>With the head flush its top is level with the surface; with a drill or end mill that cuts a little deep, or a surface that is not flat, the head can end up proud and catch. Sinking it 0.5 to 1 mm leaves a safe margin and lets the screw be tightened without the head standing out. Keep in mind the key: the hex socket of an M8 screw is at least 4 mm deep (t in ISO 4762), and the key has to reach it. For a head that sits below the surface the counterbore must also be wide enough for the key to be turned and for a socket driver, not only for the head.</p>

<h2>Examples</h2>
<ul>
<li><strong>M6</strong>, normal room, head flush: counterbore \u2300 ${n(m6.D)} mm \u00d7 ${n(m6.t, 1)} mm deep, over a ${esc(String(m6.H))} mm through hole.</li>
<li><strong>M8</strong>, normal room, head flush: \u2300 ${n(m8.D)} mm \u00d7 ${n(m8.t, 1)} mm, over ${esc(String(m8.H))} mm.</li>
<li><strong>M10</strong>, normal room, head flush: \u2300 ${n(m10.D)} mm \u00d7 ${n(m10.t, 1)} mm, over ${esc(String(m10.H))} mm.</li>
</ul>`,
    checks: [
      'The head diameters, head heights and bearing face sizes are the ISO 4762 values already on the socket head cap screw page of this site; the through holes are the ISO 273 values of the clearance hole chart.',
      'Every size of the screw table has a clearance hole in the ISO 273 table, and every counterbore is larger than the largest head and deeper than the head height; the tests check both for all 20 sizes.',
      'M8, 1 mm room, head flush: 13.27 + 1 = 14.27, rounded up to 14.3 mm; depth 8 mm; bearing ring (12.33 \u2212 9)/2 = 1.665 mm. These were worked out by hand and are in the tests.',
    ],
    limits: [
      'The allowance round the head and the depth below the surface are choices, not values of a standard: this page does not claim that its diameters are the numbers of a national or catalogue counterbore table. Such tables print their own round figures; if a drawing calls one, use that.',
      'Only the hexagon socket head cap screw of ISO 4762 is covered. Countersunk, button, low head, hex head and cheese head screws have other heads and other recesses.',
      'The counterbore is taken as flat-bottomed with a sharp corner. The fillet under the head of the screw (r in ISO 4762) is small, but a counterbore with a large corner radius will lift the head: the radius of the cutter must stay below it.',
      'Rounding is up to 0.1 mm of diameter and nothing is said about the tolerance of the counterbore; give one on the drawing if the head must be located.',
    ],
    faq: [
      ['What size counterbore for an M6 socket head cap screw?', `\u2300 ${n(m6.D)} mm with the usual 1 mm of room (the head is 10.22 mm at most), ${n(m6.t, 1)} mm deep for the head flush. The through hole under it is ${esc(String(m6.H))} mm (ISO 273, medium).`],
      ['What size counterbore for an M8 screw?', `\u2300 ${n(m8.D)} mm and ${n(m8.t, 1)} mm deep with normal room and the head flush; the through hole is ${esc(String(m8.H))} mm.`],
      ['How deep should a counterbore be?', 'As deep as the head is high (for a socket head cap screw that is the thread diameter) for the head flush, plus 0.5 to 1 mm if you want it below the surface.'],
      ['Is the counterbore size in ISO 4762?', 'The standard gives the screw and its head. The counterbore round it is shop practice or a separate table, so the room here is yours to choose.'],
      ['What is the difference between a counterbore and a countersink?', 'A counterbore is a flat-bottomed cylindrical recess for a screw with a cylindrical head. A countersink is a cone for a screw with a conical head.'],
    ],
    related: 'See also the <a href="/tools/clearance-hole-size-chart/">clearance hole size chart</a>, the <a href="/tools/socket-head-cap-screw-dimensions/">socket head cap screw dimensions</a>, the <a href="/tools/metric-tap-drill-chart/">metric tap drill chart</a> and the <a href="/tools/drill-point-depth-calculator/">drill point and hole depth</a>.',
    hub: '<a href="/tools/counterbore-size-calculator/"><strong>Counterbore size calculator</strong></a>: diameter and depth of the recess for a socket head cap screw, with the ISO 273 hole under it.',
    teaser: { mark: '// Holes', title: 'Counterbore size calculator', body: 'Diameter and depth of the recess for a socket head cap screw, the through hole and the plate left.', cta: 'Open the calculator →' },
  };
};

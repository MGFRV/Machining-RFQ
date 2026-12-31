const fs = require('fs');
const path = require('path');

module.exports = async ({ esc, field, grid, table }) => {
  const stl = await import('../../tools/assets/stl.js');
  const stock = await import('../../tools/assets/stock.js');
  const tris = stl.boxMesh(40, 25, 10);
  const m = stl.measureMesh(tris);
  m.closed = stl.checkClosed(tris);
  const steel = stock.MATERIALS.find((x) => x.id === 'steel');
  const al = stock.MATERIALS.find((x) => x.id === 'al6061');
  const wSteel = stl.weightOf(m.volume, steel.density), wAl = stl.weightOf(m.volume, al.density);
  const polyRatio = (n) => (n * Math.sin((2 * Math.PI) / n)) / (2 * Math.PI);
  const mats = stock.MATERIALS;

  return {
    name: 'STL volume and weight calculator',
    title: 'STL and STEP Volume and Weight Calculator (in Your Browser)',
    desc: 'Free STL and STEP volume and weight calculator: drop an STL or a STEP file, pick the material, read the weight. The file never leaves your browser.',
    h1: 'STL <strong>Volume</strong> and Weight',
    crumb: 'STL volume and weight',
    lead: 'Volume, surface area and weight of a part from its STL or STEP file. Runs in your browser; the file is not uploaded.',
    intro: 'Drop an STL or a STEP file, choose the material (and for an STL the units of the model), and read the volume, surface area, bounding box, centre of mass and the weight of the part. The file is read by your browser and is not uploaded anywhere: you can check this in the network tab of your browser tools. The result has a button that opens an RFQ email with the numbers already filled in.',
    testFile: 'test/stl.test.mjs',
    script: 'stl-page.js',
    rfq: 'Request a quote for this part',
    extraActions: '<a class="inline" id="cost-link" href="/tools/machining-cost-estimator/" hidden>Estimate the cost of this part</a>',
    noCopy: true,
    form: `<form id="calc" class="calc-form" autocomplete="off" novalidate>
    <div id="drop" class="dropzone"><label for="file" id="l-file"><strong>Choose an STL or STEP file</strong> or drop it here</label><input id="file" type="file" accept=".stl,.stp,.step,model/stl,application/sla" /><p class="calc-hint">Binary and ASCII STL, or STEP (.stp, .step), up to 400 MB. <a href="/tools/assets/sample-box-40x25x10.stl" download>Download a sample file</a> (a 40 × 25 × 10 mm block) to try it.</p></div>
    ${grid(field('material', 'Material', { options: mats.map((x) => [x.id, `${x.name} (${x.density} g/cm³)`]), value: 'steel' }), field('unit', 'Units of the STL model', { options: [['mm', 'Millimetres'], ['in', 'Inches'], ['cm', 'Centimetres'], ['m', 'Metres']], value: 'mm', hint: 'An STL file does not store its units. Most CAD systems export millimetres. A STEP file states its own units.' }))}
  </form>`,
    result: `<p class="calc-note">Example result: the sample file, 40 × 25 × 10 mm block in carbon steel (${steel.density} g/cm³). Choose your own file above.</p>${stl.renderStl(m, steel.density, steel.name)}`,
    sections: `
<h2>How the volume is calculated</h2>
<ol>
<li><strong>Triangles.</strong> An STL file describes the surface of the part as a list of triangles, three corner points each.</li>
<li><strong>Signed tetrahedra.</strong> Each triangle and the origin form a tetrahedron. Its signed volume is v0 · (v1 × v2) ÷ 6. Triangles facing outwards add volume, triangles on the far side subtract it.</li>
<li><strong>Sum.</strong> For a closed surface the sum of all tetrahedra is exactly the volume of the solid, wherever the model sits relative to the origin. This is the divergence theorem applied to a triangle mesh.</li>
<li><strong>Weight.</strong> Volume in cm³ times the density in g/cm³ gives grams.</li>
</ol>
<p>Surface area is the sum of the areas of the triangles (half the length of each cross product). The centre of mass uses the same tetrahedra, each weighted by its volume.</p>

<h2>Worked example</h2>
<p>The sample file is a 40 × 25 × 10 mm block made of 12 triangles. Its volume is 40 × 25 × 10 = 10,000 mm³ = <strong>${stl.fmtNum(m.volume / 1000, 3)} cm³</strong>. In carbon steel that is ${stl.fmtNum(m.volume / 1000, 0)} × ${steel.density} = <strong>${stl.fmtNum(wSteel.g, 1)} g</strong>, in 6061 aluminium <strong>${stl.fmtNum(wAl.g, 1)} g</strong>. The surface area is 2 × (40·25 + 40·10 + 25·10) = ${stl.fmtNum(m.area, 0)} mm² and the centre of mass is at the middle of the block (20, 12.5, 5).</p>

<h2>Why the volume can differ from your CAD system</h2>
<p>An STL file replaces curved faces with flat triangles, so a hole or a cylinder is slightly smaller or larger than the true shape. For a cylinder approximated by an inscribed polygon the cross-section keeps this share of the true area:</p>
${table(['Segments around the circle', 'Share of the true area'], [16, 32, 64, 128, 256, 512].map((n) => [n, `${(polyRatio(n) * 100).toFixed(3)} %`]))}
<p>A coarse export therefore under-reports the volume of rounded parts by a fraction of a percent. If you need the exact value, use the mass properties of your CAD system; use this tool when you only have the mesh.</p>

<h2>STEP files</h2>
<p>A STEP file stores the exact solid (planes, cylinders, spheres, spline surfaces), not triangles. When you choose a STEP file the page loads a geometry kernel (OpenCascade compiled to WebAssembly, about 7.6 MB, from our own host, only the first time and only for STEP), builds the solid in your browser and cuts it into fine triangles, then measures them exactly like an STL. The units are read from the file and converted to millimetres. All bodies of an assembly are added together.</p>
<p>The only approximation is the triangulation: triangles lie inside curved faces, so the volume comes out slightly low. The triangles are fine enough that cylinders and tubes of known size come out 0.01 to 0.02 % low (tested), well below the accuracy of any density figure. A STEP volume is therefore much closer to the CAD value than an STL of the same part exported with a coarse tolerance.</p>
<p>The kernel is free software (LGPL 2.1) and is served unmodified with its licence from <a href="/tools/vendor/occt-import-js/README.md">/tools/vendor/occt-import-js/</a>. The file never leaves your computer.</p>

<h2>Densities used</h2>
<p>The same typical densities as the <a href="/tools/stock-weight-calculator/">stock weight calculator</a>:</p>
${table(['Material', 'Density, g/cm³', 'Weight of 100 cm³'], mats.map((x) => [esc(x.name), x.density, `${stl.fmtNum(x.density * 100, 0)} g`]))}
<p class="calc-note">Densities are typical nominal values from common alloy datasheets, not values from a standard. The mill certificate decides.</p>`,
    checks: [
      'The volume of a 40 × 25 × 10 mm block, a regular octahedron (4/3 a³) and a corner tetrahedron (1/6) is compared with the exact value, in binary and ASCII form.',
      'The same block placed 1000 mm away from the origin gives the same volume and the centre of mass moves by exactly that offset.',
      'Inch and centimetre input scale the volume by the cube of the factor (25.4³ and 10³).',
      'A mesh with one triangle removed is reported with 3 open edges; a mesh with reversed winding is flagged.',
      'STEP: a box, a cylinder and a tube written as exact STEP solids (millimetres and inches) are read back; the box volume is exact, the cylinder and tube are 0.01 to 0.02 % low because of the triangulation; the meshes are watertight and a file that is not STEP, or has no solid, gives a message.',
    ],
    limits: [
      'The volume of a mesh that is not watertight is not defined. The tool counts open edges and tells you when the result is only an estimate. For a model with more than 400,000 triangles (a scan, for instance) this check is skipped to keep the page fast, and the tool says so.',
      'STEP solids (boundary representations) are read; IGES and native CAD files are not. Export STEP or STL from your CAD system, or attach the file to an RFQ.',
      'A STEP file that holds only surfaces, not a closed solid, has no volume; the tool says so instead of guessing.',
      'Edges are matched by the exact coordinates stored in the file. A mesh whose vertices were rounded differently on neighbouring triangles may be reported as open although it is closed.',
      'Weight uses a single density for the whole model; assemblies of different materials need to be split.',
    ],
    faq: [
      ['Is my STL file uploaded?', 'No. The page reads the file with your browser and does all the calculation in JavaScript on your computer. Nothing is sent to our servers. The only way the numbers leave your browser is if you press the RFQ button, which opens an email with the numbers (not the file) for you to send.'],
      ['How do I get the weight of a machined part from a 3D model?', 'Export the model as STL from your CAD system, drop it here, choose the material and read the weight. The tool computes the volume of the finished part; the weight of the blank you start from is a different number, see the stock weight calculator.'],
      ['What units does an STL file use?', 'None: the file stores bare numbers. Choose the units your CAD system exported. If the volume looks 1000 times too large or too small, the units are wrong (millimetres versus metres, or inches versus millimetres).'],
      ['Why does the tool say my mesh is not watertight?', 'Some triangles are missing or do not meet their neighbours, usually because of a failed export, a surface model instead of a solid, or a mesh repaired badly. Export again from CAD with a solid body selected.'],
      ['Can I use a STEP file?', 'Yes. Choose a .stp or .step file instead of an STL. The page loads a 7.6 MB geometry kernel once, builds the exact solid in your browser and measures it. The units come from the file, the file is not uploaded, and the volume is within 0.02 % of the exact value on the shapes we tested.'],
      ['Can I get a quote from the same file?', 'Yes. Press the RFQ button to open an email with the volume, weight and bounding box filled in, then attach the drawing or STEP file to the email.'],
    ],
    related: 'See also the <a href="/tools/stock-weight-calculator/">stock weight calculator</a> for the blank, and the <a href="/tools/machining-cost-estimator/">machining cost estimator</a>.',
    hub: '<a href="/tools/stl-volume-calculator/"><strong>STL and STEP volume and weight calculator</strong></a>: volume, surface area and weight of a part from an STL or STEP file. The file stays in your browser.',
    teaser: { mark: '// STL / STEP', title: 'STL and STEP volume and weight', body: 'Drop an STL or STEP file, pick the material, read the weight. Nothing is uploaded.', cta: 'Open tool →' },
    afterWrite: async ({ ROOT }) => {
      const stlBytes = stl.toBinarySTL(tris, 'precisionmachining.co sample block 40 x 25 x 10 mm');
      fs.writeFileSync(path.join(ROOT, 'tools', 'assets', 'sample-box-40x25x10.stl'), stlBytes);
    },
  };
};

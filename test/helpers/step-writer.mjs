/*
 * Writes small STEP (ISO 10303-21, AP214 boundary representation) files of solids whose volume is known exactly, for the tests of the
 * STEP reader: a box, a cylinder and a tube. Units are millimetres, or inches when `unit: 'in'` is given.
 */
export function stepSolid(kind, dims, { unit = 'mm' } = {}) {
  const lines = [];
  const add = (s) => { lines.push(`#${lines.length + 1}=${s};`); return `#${lines.length}`; };
  const n = (v) => { const s = String(Number(v)); return /[.eE]/.test(s) ? s : s + '.'; };
  const pt = (x, y, z) => add(`CARTESIAN_POINT('',(${n(x)},${n(y)},${n(z)}))`);
  const dir = (x, y, z) => add(`DIRECTION('',(${n(x)},${n(y)},${n(z)}))`);
  const axis = (o, z, x) => add(`AXIS2_PLACEMENT_3D('',${pt(...o)},${dir(...z)},${dir(...x)})`);
  const vertex = (p) => add(`VERTEX_POINT('',${pt(...p)})`);
  const lineCurve = (p, d) => add(`LINE('',${pt(...p)},${add(`VECTOR('',${dir(...d)},1.)`)})`);
  const circle = (o, r) => add(`CIRCLE('',${axis(o, [0, 0, 1], [1, 0, 0])},${n(r)})`);
  const edge = (a, b, c) => add(`EDGE_CURVE('',${a},${b},${c},.T.)`);
  const oriented = (e, same) => add(`ORIENTED_EDGE('',*,*,${e},${same ? '.T.' : '.F.'})`);
  const loop = (items) => add(`EDGE_LOOP('',(${items.join(',')}))`);
  const outer = (l) => add(`FACE_OUTER_BOUND('',${l},.T.)`);
  const inner = (l) => add(`FACE_BOUND('',${l},.T.)`);
  const face = (bounds, surf, same = true) => add(`ADVANCED_FACE('',(${bounds.join(',')}),${surf},${same ? '.T.' : '.F.'})`);

  // header block
  const app = add("APPLICATION_CONTEXT('automotive design')");
  add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);
  const pctx = add(`PRODUCT_CONTEXT('',${app},'mechanical')`);
  const prod = add(`PRODUCT('p','p','',(${pctx}))`);
  const pdf = add(`PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE('','',${prod},.NOT_KNOWN.)`);
  const pdc = add(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
  const pd = add(`PRODUCT_DEFINITION('','',${pdf},${pdc})`);
  const pds = add(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);
  const lenUnit = unit === 'in'
    ? add("(CONVERSION_BASED_UNIT('INCH',#__MEASURE__) LENGTH_UNIT() NAMED_UNIT(#__DIM__))")
    : add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))');
  const ang = add('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))');
  const sa = add('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())');
  const unc = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),${lenUnit},'distance_accuracy_value','')`);
  const ctx = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${unc})) GLOBAL_UNIT_ASSIGNED_CONTEXT((${lenUnit},${ang},${sa})) REPRESENTATION_CONTEXT('',''))`);
  if (unit === 'in') { // the inch is defined as 25.4 mm through a conversion-based unit
    const dim = add('DIMENSIONAL_EXPONENTS(1.,0.,0.,0.,0.,0.,0.)');
    const mm = add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))');
    const meas = add(`LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(25.4),${mm})`);
    lines[lenUnit.slice(1) - 1] = lines[lenUnit.slice(1) - 1].replace('#__MEASURE__', meas).replace('#__DIM__', dim);
  }

  const faces = [];
  if (kind === 'box') {
    const [X, Y, Z] = dims;
    const V = [[0, 0, 0], [X, 0, 0], [X, Y, 0], [0, Y, 0], [0, 0, Z], [X, 0, Z], [X, Y, Z], [0, Y, Z]].map((p) => ({ p, id: vertex(p) }));
    const edges = new Map();
    const edgeOf = (a, b) => {
      const k = a < b ? `${a},${b}` : `${b},${a}`;
      if (!edges.has(k)) {
        const lo = Math.min(a, b), hi = Math.max(a, b), p = V[lo].p, q = V[hi].p;
        const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; const L = Math.hypot(...d);
        edges.set(k, edge(V[lo].id, V[hi].id, lineCurve(p, d.map((c) => c / L))));
      }
      return oriented(edges.get(k), a < b);
    };
    // each face: vertex indices counter-clockwise seen from outside, outward normal, x direction
    const F = [[[0, 3, 2, 1], [0, 0, -1], [1, 0, 0], [0, 0, 0]], [[4, 5, 6, 7], [0, 0, 1], [1, 0, 0], [0, 0, Z]], [[0, 1, 5, 4], [0, -1, 0], [1, 0, 0], [0, 0, 0]],
      [[3, 7, 6, 2], [0, 1, 0], [1, 0, 0], [0, Y, 0]], [[0, 4, 7, 3], [-1, 0, 0], [0, 1, 0], [0, 0, 0]], [[1, 2, 6, 5], [1, 0, 0], [0, 1, 0], [X, 0, 0]]];
    for (const [vs, nrm, xd, org] of F) {
      const items = vs.map((v, i) => edgeOf(v, vs[(i + 1) % 4]));
      faces.push(face([outer(loop(items))], add(`PLANE('',${axis(org, nrm, xd)})`)));
    }
  } else {
    const ro = kind === 'tube' ? dims[0] : dims[0], h = dims[kind === 'tube' ? 2 : 1], ri = kind === 'tube' ? dims[1] : 0;
    const ring = (r) => {
      const vb = vertex([r, 0, 0]), vt = vertex([r, 0, h]);
      return { cb: edge(vb, vb, circle([0, 0, 0], r)), ct: edge(vt, vt, circle([0, 0, h], r)), seam: edge(vb, vt, lineCurve([r, 0, 0], [0, 0, 1])), r };
    };
    const O = ring(ro);
    const I = kind === 'tube' ? ring(ri) : null;
    const bottomBounds = [outer(loop([oriented(O.cb, false)]))], topBounds = [outer(loop([oriented(O.ct, true)]))];
    if (I) { bottomBounds.push(inner(loop([oriented(I.cb, true)]))); topBounds.push(inner(loop([oriented(I.ct, false)]))); }
    faces.push(face(bottomBounds, add(`PLANE('',${axis([0, 0, 0], [0, 0, -1], [1, 0, 0])})`)));
    faces.push(face(topBounds, add(`PLANE('',${axis([0, 0, h], [0, 0, 1], [1, 0, 0])})`)));
    faces.push(face([outer(loop([oriented(O.cb, true), oriented(O.seam, true), oriented(O.ct, false), oriented(O.seam, false)]))], add(`CYLINDRICAL_SURFACE('',${axis([0, 0, 0], [0, 0, 1], [1, 0, 0])},${n(ro)})`)));
    if (I) faces.push(face([outer(loop([oriented(I.cb, true), oriented(I.seam, true), oriented(I.ct, false), oriented(I.seam, false)]))], add(`CYLINDRICAL_SURFACE('',${axis([0, 0, 0], [0, 0, 1], [1, 0, 0])},${n(ri)})`), false));
  }
  const shell = add(`CLOSED_SHELL('',(${faces.join(',')}))`);
  const solid = add(`MANIFOLD_SOLID_BREP('${kind}',${shell})`);
  const rep = add(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(${solid}),${ctx})`);
  add(`SHAPE_DEFINITION_REPRESENTATION(${pds},${rep})`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('test solid'),'2;1');\nFILE_NAME('${kind}.stp','2026-12-31T00:00:00',(''),(''),'','','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${lines.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}

export const exactVolume = {
  box: ([x, y, z]) => x * y * z,
  cylinder: ([r, h]) => Math.PI * r * r * h,
  tube: ([ro, ri, h]) => Math.PI * (ro * ro - ri * ri) * h,
};

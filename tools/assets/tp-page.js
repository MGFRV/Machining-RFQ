import { mount, guard, num } from './calc-ui.js';
import { truePosition, squareToDiameter, fastenerHole, renderTP } from './true-position.js';

guard(() => {
  const $ = (id) => document.getElementById(id);
  const opt = (v) => (String(v).trim() === '' ? NaN : num(v));
  mount({
    ids: ['kind', 'modifier', 'tol', 'minsize', 'maxsize', 'actual', 'dx', 'dy', 'unit', 'sq', 'fsize', 'ftol', 'ftype'],
    onUpdate: (v) => {
      $('actual-field').hidden = v.modifier === 'rfs';
      $('l-minsize').textContent = `${v.kind === 'hole' ? 'Hole' : 'Pin'} minimum size, ${v.unit}`;
      $('l-maxsize').textContent = `${v.kind === 'hole' ? 'Hole' : 'Pin'} maximum size, ${v.unit}`;
      $('l-tol').textContent = `Position tolerance (Ø zone), ${v.unit}`;
    },
    compute: (v) => ({
      tp: truePosition({ kind: v.kind, modifier: v.modifier, tolerance: num(v.tol), minSize: num(v.minsize), maxSize: num(v.maxsize), actualSize: opt(v.actual), dx: opt(v.dx), dy: opt(v.dy) }),
      sq: String(v.sq).trim() === '' ? null : squareToDiameter(num(v.sq)),
      fh: String(v.fsize).trim() === '' ? null : fastenerHole(num(v.fsize), num(v.ftol), v.ftype),
    }),
    render: (r, v) => `${renderTP(r.tp, v.unit)}
${r.sq ? (r.sq.error ? `<p class="calc-error">${r.sq.error}</p>` : `<p class="calc-note">A ±${v.sq} ${v.unit} square zone corresponds to a Ø${r.sq.diameter} ${v.unit} circular zone, which has ${r.sq.areaGainPercent} % more area.</p>`) : ''}
${r.fh ? (r.fh.error ? `<p class="calc-error">${r.fh.error}</p>` : `<p class="calc-note">${r.fh.kind === 'fixed' ? 'Fixed' : 'Floating'} fastener ${v.fsize} ${v.unit}, position tolerance ${v.ftol} ${v.unit}: clearance hole at least <strong>${r.fh.hole} ${v.unit}</strong>.</p>`) : ''}`,
    rfq: (r, v) => (r.tp.error ? null : { subject: 'RFQ — parts with a true position tolerance', lines: ['Part description:', `Position tolerance Ø${v.tol} ${v.unit} at ${v.modifier.toUpperCase()}, ${v.kind} Ø${v.minsize}–${v.maxsize} ${v.unit}`, 'Material:', 'Quantity:'] }),
  });
});

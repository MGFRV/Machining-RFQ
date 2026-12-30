/*
 * Reads one worksheet of an .xlsx file with no dependencies (zip central directory + zlib + a small XML scan).
 * Enough for flat data sheets such as the World Bank Pink Sheet. Returns rows as arrays of strings (empty string = no cell).
 */
const zlib = require('zlib');

function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    const ds = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    const raw = buf.subarray(ds, ds + csize);
    files[name] = method === 0 ? raw : zlib.inflateRawSync(raw);
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const colIndex = (ref) => { let n = 0; for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

function readSheet(buf, sheetName) {
  const files = unzip(buf);
  const text = (n) => files[n].toString('utf8');
  const shared = [];
  if (files['xl/sharedStrings.xml']) {
    for (const si of text('xl/sharedStrings.xml').match(/<si>[\s\S]*?<\/si>/g) || []) {
      shared.push(unxml([...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join('')));
    }
  }
  const wb = text('xl/workbook.xml');
  const sh = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => m[0]).find((t) => unxml((t.match(/name="([^"]*)"/) || [])[1] || '') === sheetName);
  if (!sh) throw new Error(`sheet "${sheetName}" not found`);
  const rid = sh.match(/r:id="([^"]+)"/)[1];
  const rel = [...text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`Id="${rid}"`));
  let target = rel.match(/Target="([^"]+)"/)[1].replace(/^\//, '');
  if (!target.startsWith('xl/')) target = `xl/${target}`;
  const xml = text(target);
  const rows = [];
  for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], inner = cm[2] || '';
      const ref = (attrs.match(/\br="([A-Z]+\d+)"/) || [])[1];
      if (!ref) continue;
      const t = (attrs.match(/\bt="([^"]+)"/) || [])[1];
      let val = '';
      if (t === 'inlineStr') val = unxml([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
      else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/);
        if (!v) continue;
        val = t === 's' ? shared[Number(v[1])] : v[1];
      }
      cells[colIndex(ref)] = val;
    }
    if (cells.length) rows.push(Array.from(cells, (c) => c ?? ''));
  }
  return rows;
}

module.exports = { readSheet, unzip };

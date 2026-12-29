/*
 * The committed tools pages must equal what the generators produce, and the generators must run.
 * Why: after a merge of two pull requests that touched the same block of scripts/build-tools.js, the build
 * failed on main while every unit test stayed green, and the thread calculator page kept a stale title.
 * The test copies the repository to a temporary directory, runs scripts/build-tools.js there and compares
 * every file with the committed one.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules']);

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else if (e.isFile()) out.push(path.relative(base, p));
  }
  return out;
}

test('npm run build for the tools section runs and leaves the committed pages unchanged', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'build-fresh-'));
  try {
    fs.cpSync(ROOT, tmp, { recursive: true, filter: (src) => !SKIP.has(path.basename(src)) });
    // build-tools.js needs only the standard library; the other scripts use node_modules
    try { fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules')); } catch { /* none installed */ }
    execFileSync(process.execPath, ['scripts/build-tools.js'], { cwd: tmp, stdio: 'pipe' });
    const stale = [];
    for (const f of walk(tmp)) {
      const orig = path.join(ROOT, f);
      if (!fs.existsSync(orig)) { stale.push(`${f} (new)`); continue; }
      if (!fs.readFileSync(path.join(tmp, f)).equals(fs.readFileSync(orig))) stale.push(f);
    }
    assert.deepEqual(stale, [], `run "node scripts/build-tools.js" and commit: ${stale.join(', ')}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('build-tools.js calls the thread builder once and has no second thread generator', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'build-tools.js'), 'utf8');
  assert.equal(src.split("require('./threads-build.js')").length - 1, 1);
  assert.ok(!src.includes('createThread('), 'thread pages are built in scripts/threads-build.js only');
});

'use strict';
/* Runs the three database validators from the v6 package against this repository:
 *   professions/validate-professions-courses.cjs, maagarim-v6/validate-v6.cjs, maagarim-v6/validate-new-catalogs.cjs
 * The new-catalog validator reads the registry ids from maagarim/benefits-registry.js (the package layout); here the
 * registry records live in data/benefits.v6.js, so a temporary copy is placed there for the run and removed after.
 *   node scripts/validate-maagarim-v6.cjs */
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const tmpDir = path.join(ROOT, 'maagarim');
const tmp = path.join(tmpDir, 'benefits-registry.js');
const made = !fs.existsSync(tmpDir);
let failed = 0;
const run = (cwd, args) => {
  try { const out = execFileSync(process.execPath, args, {cwd, encoding: 'utf8'}); console.log(out.trim().split('\n').slice(-3).join('\n')); }
  catch (e) { failed++; console.log((e.stdout || '') + (e.stderr || '')); }
};
try {
  if (made) fs.mkdirSync(tmpDir);
  // one record per line, so the validator's id pattern sees every registry id
  const ctx = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'data/benefits.v6.js'), 'utf8'))(ctx);
  fs.writeFileSync(tmp, ctx.TC_V6_BENEFITS.items.map(x => "{ id: '" + x.id + "' }").join(',\n') + '\n');
  console.log('== professions & courses'); run(path.join(ROOT, 'professions'), ['validate-professions-courses.cjs', '.']);
  console.log('== existing databases'); run(path.join(ROOT, 'maagarim-v6'), ['validate-v6.cjs']);
  console.log('== new catalogs'); run(path.join(ROOT, 'maagarim-v6'), ['validate-new-catalogs.cjs']);
} finally {
  try { fs.unlinkSync(tmp); } catch (_) {}
  if (made) try { fs.rmdirSync(tmpDir); } catch (_) {}
}
if (failed) { console.log(failed + ' validator(s) failed'); process.exit(1); }
console.log('All three validators passed.');

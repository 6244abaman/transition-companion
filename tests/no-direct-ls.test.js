'use strict';
// One store (declutter brief §4.4): no shipped file writes a data key straight to the browser's storage.
// Everything a person fills in goes through TCStore (app-store.js). Consent, stats, the splash, the language,
// the vault state and the chat keep their own keys. vault-client.js restores raw backup keys on purpose.
const {test} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const DATA_KEYS = ['tc-store-v3', 'tc-legacy-backup-v1', 'tc-profile-v2', 'tc-profile', 'momentum-companion-plus-v1', 'momentum-profile-v1', 'momentum-soldier-journey-v1',
  'momentum-soldier-journey', 'momentum-business-skills-v1', 'tc-path-v1', 'tc-benefits-preparation-v1', 'momentum-fieldquiz-v1', 'momentum-reminder-settings-v1'];
const ALLOWED = ['app-store.js', 'vault-client.js'];

function shippedFiles() {
  const src = fs.readFileSync(path.join(root, 'scripts', 'build-review.cjs'), 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/'([A-Za-z0-9_.\-\/]+\.(?:js|html))'/g)) names.add(m[1]);
  return [...names].filter(f => fs.existsSync(path.join(root, f)));
}

test('no shipped file writes a data key directly to localStorage', () => {
  const files = shippedFiles();
  assert.ok(files.includes('companion-plus.js') && files.includes('indexH.html'), 'the build list was read');
  const bad = [];
  for (const f of files) {
    if (ALLOWED.includes(path.basename(f))) continue;
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    for (const m of text.matchAll(/localStorage\s*\.\s*(setItem|removeItem)\s*\(\s*([^,)]+)/g)) {
      let arg = m[2].trim(), key = null;
      const lit = /^['"`]([^'"`]+)['"`]$/.exec(arg);
      if (lit) key = lit[1];
      else if (/^[A-Za-z_$][\w$]*$/.test(arg)) { const d = new RegExp('(?:const|let|var)\\s+' + arg + '\\s*=\\s*[\'"]([^\'"]+)[\'"]').exec(text); key = d ? d[1] : null; }
      if (key && DATA_KEYS.includes(key)) bad.push(f + ': ' + m[0]);
    }
  }
  assert.deepEqual(bad, [], 'write these through TCStore.ls instead');
});

test('the store and its helpers are shipped and loaded before the app', () => {
  const files = shippedFiles();
  for (const f of ['app-store.js', 'task-canon.js', 'routes.js', 'prefs-apply.js']) assert.ok(files.includes(f), f + ' is in the build list');
  for (const page of ['indexH.html', 'index.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    const at = n => html.indexOf('src="./' + n + '"');
    assert.ok(at('app-store.js') > 0 && at('app-store.js') < at('journey-store.js') && at('app-store.js') < at('profile-store.js'), page + ': the store loads first');
    assert.ok(at('prefs-apply.js') > 0, page + ': display choices apply early');
  }
  for (const page of ['my-journey.html', 'skills-business.html', 'legal.html']) assert.ok(fs.readFileSync(path.join(root, page), 'utf8').includes('prefs-apply.js'), page + ' applies the same display choices');
});

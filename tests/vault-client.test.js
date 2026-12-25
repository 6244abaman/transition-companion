'use strict';
/* The phone side, end to end against the real vault service: two simulated phones with
   their own browser storage. Passkeys need a real authenticator, so they are covered by
   the crypto/service tests (PRF wrap) rather than here. */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-vault-client-'));
process.env.VAULT_DATA_DIR = dir;
process.env.ALLOWED_ORIGINS = 'https://app.example';
const {server} = require('../vault-service/server.js');
globalThis.TCVaultCrypto = require('../vault-crypto.js');

function storage() { const s = {}; return {getItem: k => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; }, dump: () => s}; }
function phone(url) {
  // a fresh "browser": its own storage and a fresh copy of the module
  globalThis.localStorage = storage();
  globalThis.CONFIG = {VAULT_URL: url};
  delete require.cache[require.resolve('../vault-client.js')];
  delete globalThis.TCVault;
  require('../vault-client.js');
  return {V: globalThis.TCVault, ls: globalThis.localStorage};
}
const use = p => { globalThis.localStorage = p.ls; globalThis.TCVault = p.V; return p.V; };

let base;
const realFetch = globalThis.fetch;
test.before(() => new Promise(r => server.listen(0, '127.0.0.1', () => {
  base = 'http://127.0.0.1:' + server.address().port;
  globalThis.fetch = (u, o) => realFetch(u, Object.assign({}, o, {headers: Object.assign({origin: 'https://app.example'}, (o && o.headers) || {})}));
  r();
})));
test.after(() => { globalThis.fetch = realFetch; server.close(); fs.rmSync(dir, {recursive: true, force: true}); });

const PROFILE = JSON.stringify({me: {name: 'דני'}, goals: {selected: ['study', 'big_trip'], fields: ['business']}});

test('phone A backs up; a new phone B restores everything; consent is not carried over', async () => {
  const A = phone(base);
  A.ls.setItem('tc-profile-v2', PROFILE);
  A.ls.setItem('momentum-companion-plus-v1', JSON.stringify({budgetPlan: {rent: 2500}, bnDone: ['personal_deposit']}));
  A.ls.setItem('momentum-ai-consent-v2', JSON.stringify({granted: true}));
  A.ls.setItem('momentum-stats-state-v1', '{"n":3}');
  await assert.rejects(A.V.create({password: 'short', name: 'dani1998'}), /PASSWORD_SHORT/);
  const made = await A.V.create({password: 'Tiyul-Lahodu2027', name: 'dani1998'});
  assert.equal(made.mode, 'server');
  assert.ok(globalThis.TCVaultCrypto.validCode(made.code));
  assert.equal(A.V.status().on, true);

  // B: empty phone, restore by nickname + password
  const B = phone(base);
  await assert.rejects(B.V.restoreByName('dani1998', 'wrong-password-1'), /WRONG_SECRET/);
  const r = await B.V.restoreByName(' Dani1998', 'Tiyul-Lahodu2027');
  assert.equal(r.keys, 2);
  assert.equal(B.ls.getItem('tc-profile-v2'), PROFILE);
  assert.deepEqual(JSON.parse(B.ls.getItem('momentum-companion-plus-v1')).bnDone, ['personal_deposit']);
  assert.equal(B.ls.getItem('momentum-ai-consent-v2'), null, 'AI consent is given again on each device');
  assert.equal(B.ls.getItem('momentum-stats-state-v1'), null, 'usage stats are not backed up');

  // B keeps backing up (it recovered the write token from the encrypted meta)
  B.ls.setItem('tc-path-v1', '{"paths":[{"id":"p1","type":"degree"}]}');
  const up = await use(B).backupNow(false);
  assert.equal(up.ok, true);
  assert.deepEqual(await use(B).backupNow(false), {skipped: true, same: true}, 'nothing changed → nothing sent');

  // old phone A is now behind: it gets a conflict, never a silent overwrite
  A.ls.setItem('tc-profile-v2', JSON.stringify({goals: {selected: ['job']}}));
  await assert.rejects(use(A).backupNow(false), /CONFLICT/);
  assert.equal(use(A).status().conflict, true);

  // C: restore with the recovery code (password forgotten) — gets B's newer copy
  const C = phone(base);
  await assert.rejects(C.V.restoreByCode('not-a-code'), /CODE_INVALID/);
  await C.V.restoreByCode(made.code.toLowerCase());
  assert.equal(C.ls.getItem('tc-path-v1'), '{"paths":[{"id":"p1","type":"degree"}]}');

  // A chooses to keep its own copy
  const ow = await use(A).overwriteRemote();
  assert.equal(ow.ok, true);
});

test('file mode works with no server, and later moves to the server with the same code', async () => {
  const F = phone('');
  F.ls.setItem('tc-profile-v2', PROFILE);
  const made = await F.V.create({password: 'Kayitz-Bamidbar9'});
  assert.equal(made.mode, 'file');
  const file = await F.V.exportFile();
  assert.ok(!/דני|study|Kayitz/.test(file), 'the file is unreadable');

  const G = phone('');
  await assert.rejects(G.V.restoreFromFile(file, 'pw', 'Kayitz-Bamidbar8'), /WRONG_SECRET/);
  await G.V.restoreFromFile(file, 'rc', made.code);
  assert.equal(G.ls.getItem('tc-profile-v2'), PROFILE);

  // the service goes live → move the file backup to it (nickname needed for password restore)
  globalThis.CONFIG = {VAULT_URL: base};
  use(F);
  await assert.rejects(F.V.moveToServer('ab'), /NAME_INVALID/);
  await F.V.moveToServer('noa-2001');
  assert.equal(F.V.status().mode, 'server');
  const H = phone(base);
  await H.V.restoreByCode(made.code);
  assert.equal(H.ls.getItem('tc-profile-v2'), PROFILE);
});

test('snapshot stays under the size cap by trimming old chat messages', () => {
  const P = phone('');
  P.ls.setItem('tc-profile-v2', PROFILE);
  P.ls.setItem('gtc_H_state', JSON.stringify({messages: Array.from({length: 3000}, (_, i) => ({role: 'user', text: 'הודעה ארוכה מספר ' + i + ' '.repeat(300)}))}));
  const s = P.V.snapshot();
  assert.ok(JSON.stringify(s).length <= 700000);
  assert.equal(s.keys['tc-profile-v2'], PROFILE, 'the profile is never dropped');
  const chat = s.keys.gtc_H_state ? JSON.parse(s.keys.gtc_H_state) : null;
  assert.ok(!chat || chat.messages.length <= 120);
});

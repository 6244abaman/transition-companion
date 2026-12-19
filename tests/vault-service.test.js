'use strict';
/* vault-service end to end with real encryption: a phone backs up, a "new phone"
   restores three ways, updates, conflicts and deletion — and what must be refused. */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-vault-'));
process.env.VAULT_DATA_DIR = dir;
process.env.ALLOWED_ORIGINS = 'https://app.example';
const {server} = require('../vault-service/server.js');
const V = require('../vault-crypto.js');

let base;
test.before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { base = 'http://127.0.0.1:' + server.address().port; r(); })));
test.after(() => { server.close(); fs.rmSync(dir, {recursive: true, force: true}); });

const call = (method, p, body, token, origin = 'https://app.example') => fetch(base + p, {method,
  headers: Object.assign({'content-type': 'application/json', origin}, token ? {authorization: 'Bearer ' + token} : {}),
  body: body ? JSON.stringify(body) : undefined}).then(async r => ({status: r.status, json: r.status === 204 ? null : await r.json().catch(() => null), headers: r.headers}));

async function makeBackup(name, pw, snapshot) {
  const dek = V.newDekBytes(), code = V.newRecoveryCode(), prf = V.rand(32);
  const vaultId = V.b64u(V.rand(16)), writeToken = V.b64u(V.rand(32));
  const meta = await V.encryptSnapshot(dek, {writeToken});
  const blob = {v: 1, wraps: {pw: await V.wrapWithPassword(dek, pw), rc: await V.wrapWithRecovery(dek, code), pk: await V.wrapWithPrf(dek, prf)}, data: await V.encryptSnapshot(dek, snapshot), meta};
  return {dek, code, prf, vaultId, writeToken, blob, nameKey: await V.nameKey(name), recoveryKey: await V.recoveryKey(code)};
}

test('back up, then restore on a new phone by nickname+password, recovery code and passkey', async () => {
  const snap = {v: 1, keys: {'momentum-companion-plus-v1': '{"name":"דני"}', 'tc-profile-v1': '{"goals":["study","big_trip"]}'}};
  const b = await makeBackup('dani1998', 'Tiyul-Lahodu2027', snap);
  const c = await call('POST', '/v1/vaults', {vaultId: b.vaultId, writeToken: b.writeToken, nameKey: b.nameKey, recoveryKey: b.recoveryKey, blob: b.blob});
  assert.equal(c.status, 201);
  assert.equal(c.headers.get('access-control-allow-origin'), 'https://app.example');

  // 1) nickname + password
  const byName = await call('GET', '/v1/vaults/by-name/' + await V.nameKey(' Dani1998 '));
  assert.equal(byName.status, 200);
  const dek1 = await V.unwrap('pw', byName.json.blob.wraps.pw, 'Tiyul-Lahodu2027');
  assert.deepEqual(await V.decryptSnapshot(dek1, byName.json.blob.data), snap);
  // 2) recovery code (password forgotten)
  const byCode = await call('GET', '/v1/vaults/by-recovery/' + await V.recoveryKey(b.code.toLowerCase()));
  const dek2 = await V.unwrap('rc', byCode.json.blob.wraps.rc, b.code);
  assert.deepEqual(await V.decryptSnapshot(dek2, byCode.json.blob.data), snap);
  // the restored phone can keep backing up: the write token is inside the encrypted meta
  assert.equal((await V.decryptSnapshot(dek2, byCode.json.blob.meta)).writeToken, b.writeToken);
  // 3) passkey: the authenticator returns the vault id (userHandle) + PRF output
  const byId = await call('GET', '/v1/vaults/' + b.vaultId);
  const dek3 = await V.unwrap('pk', byId.json.blob.wraps.pk, b.prf);
  assert.deepEqual(await V.decryptSnapshot(dek3, byId.json.blob.data), snap);

  // what is on the server's disk is unreadable and identity-free
  const disk = fs.readdirSync(path.join(dir, 'vaults')).map(f => fs.readFileSync(path.join(dir, 'vaults', f), 'utf8')).join('');
  assert.ok(!/דני|dani1998|study|big_trip|Tiyul|momentum/.test(disk));
  assert.ok(!disk.includes(b.writeToken), 'only a hash of the write token is kept');
});

test('updates need the write token and the current revision; delete removes everything', async () => {
  const b = await makeBackup('noa-2001', 'Kayitz-Bamidbar9', {v: 1, keys: {}});
  await call('POST', '/v1/vaults', {vaultId: b.vaultId, writeToken: b.writeToken, nameKey: b.nameKey, recoveryKey: b.recoveryKey, blob: b.blob});
  const next = Object.assign({}, b.blob, {data: await V.encryptSnapshot(b.dek, {v: 1, keys: {a: '1'}})});
  assert.equal((await call('PUT', '/v1/vaults/' + b.vaultId, {baseRev: 1, blob: next})).status, 404, 'no token → refused');
  assert.equal((await call('PUT', '/v1/vaults/' + b.vaultId, {baseRev: 1, blob: next}, V.b64u(V.rand(32)))).status, 404, 'wrong token → same answer');
  const ok = await call('PUT', '/v1/vaults/' + b.vaultId, {baseRev: 1, blob: next}, b.writeToken);
  assert.deepEqual([ok.status, ok.json.rev], [200, 2]);
  const stale = await call('PUT', '/v1/vaults/' + b.vaultId, {baseRev: 1, blob: next}, b.writeToken);
  assert.deepEqual([stale.status, stale.json.error, stale.json.rev], [409, 'CONFLICT', 2], 'an older phone cannot silently overwrite');
  assert.equal((await call('DELETE', '/v1/vaults/' + b.vaultId, null, b.writeToken)).status, 204);
  assert.equal((await call('GET', '/v1/vaults/by-name/' + b.nameKey)).status, 404);
  assert.equal((await call('GET', '/v1/vaults/by-recovery/' + b.recoveryKey)).status, 404);
});

test('refuses: taken nickname, foreign origin, malformed blobs, weak KDF settings, oversize', async () => {
  const a = await makeBackup('same-name', 'Kayitz-Bamidbar9', {v: 1, keys: {}});
  await call('POST', '/v1/vaults', {vaultId: a.vaultId, writeToken: a.writeToken, nameKey: a.nameKey, recoveryKey: a.recoveryKey, blob: a.blob});
  const b = await makeBackup('same-name', 'Other-Password-77', {v: 1, keys: {}});
  const taken = await call('POST', '/v1/vaults', {vaultId: b.vaultId, writeToken: b.writeToken, nameKey: b.nameKey, recoveryKey: b.recoveryKey, blob: b.blob});
  assert.deepEqual([taken.status, taken.json.error], [409, 'NAME_TAKEN']);
  assert.equal((await call('GET', '/healthz', null, null, 'https://evil.example')).status, 403);
  const bad = JSON.parse(JSON.stringify(b.blob)); bad.wraps.pw.iter = 1000;
  assert.equal((await call('POST', '/v1/vaults', {vaultId: V.b64u(V.rand(16)), writeToken: b.writeToken, recoveryKey: await V.recoveryKey(V.newRecoveryCode()), blob: bad})).status, 400);
  const noRc = JSON.parse(JSON.stringify(b.blob)); delete noRc.wraps.rc;
  assert.equal((await call('POST', '/v1/vaults', {vaultId: V.b64u(V.rand(16)), writeToken: b.writeToken, recoveryKey: await V.recoveryKey(V.newRecoveryCode()), blob: noRc})).status, 400, 'a backup without a recovery route is refused');
  const plain = JSON.parse(JSON.stringify(b.blob)); plain.data = {iv: plain.data.iv, ct: 'not base64url! {"name":"x"}'};
  assert.equal((await call('POST', '/v1/vaults', {vaultId: V.b64u(V.rand(16)), writeToken: b.writeToken, recoveryKey: await V.recoveryKey(V.newRecoveryCode()), blob: plain})).status, 400);
  const huge = JSON.parse(JSON.stringify(b.blob)); huge.data.ct = 'A'.repeat(1100000);
  assert.ok([400, 413].includes((await call('POST', '/v1/vaults', {vaultId: V.b64u(V.rand(16)), writeToken: b.writeToken, recoveryKey: await V.recoveryKey(V.newRecoveryCode()), blob: huge})).status));
});

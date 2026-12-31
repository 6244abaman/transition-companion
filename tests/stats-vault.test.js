'use strict';
/* The encrypted backup mounted inside the stats service (/vault): one service, one disk.
   A phone backs up through /vault, a "new phone" restores by recovery code, other sites are
   refused, and the stats endpoints keep working next to it. Invented data only. */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../stats-service/server.js');
const V = require('../vault-crypto.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-stats-vault-'));
const app = createApp({ dbPath: ':memory:', env: { ALLOWED_ORIGINS: 'https://app.example', VAULT_DATA_DIR: dir, ADMIN_PASSWORD_HASH: '' } });
let base;
test.before(() => new Promise(r => app.server.listen(0, '127.0.0.1', () => { base = 'http://127.0.0.1:' + app.server.address().port; r(); })));
test.after(() => { app.server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const call = (method, p, body, origin = 'https://app.example', token) => fetch(base + p, { method,
  headers: Object.assign({ 'content-type': 'application/json', origin }, token ? { authorization: 'Bearer ' + token } : {}),
  body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: r.status === 204 ? null : await r.json().catch(() => null), headers: r.headers }));

test('health of both services on one address', async () => {
  assert.deepEqual((await call('GET', '/health')).json, { ok: true });
  const h = await call('GET', '/vault/healthz');
  assert.equal(h.status, 200); assert.equal(h.json.service, 'tc-vault');
});

test('back up through /vault and restore with the recovery code', async () => {
  const dek = V.newDekBytes(), code = V.newRecoveryCode();
  const vaultId = V.b64u(V.rand(16)), writeToken = V.b64u(V.rand(32));
  const snapshot = { v: 1, keys: { 'tc-profile-v2': '{"me":{"name":"Invented"}}' } };
  const blob = { v: 1, wraps: { pw: await V.wrapWithPassword(dek, 'a long invented password'), rc: await V.wrapWithRecovery(dek, code) }, data: await V.encryptSnapshot(dek, snapshot), meta: await V.encryptSnapshot(dek, { writeToken }) };
  const recoveryKey = await V.recoveryKey(code), nameKey = await V.nameKey('invented-name');
  const made = await call('POST', '/vault/v1/vaults', { vaultId, writeToken, nameKey, recoveryKey, blob });
  assert.equal(made.status, 201);
  assert.ok(fs.existsSync(path.join(dir, 'vaults', vaultId + '.json')), 'stored on the stats disk, in its own folder');
  assert.ok(!fs.readFileSync(path.join(dir, 'vaults', vaultId + '.json'), 'utf8').includes('Invented'), 'only ciphertext is stored');
  const back = await call('GET', '/vault/v1/vaults/by-recovery/' + recoveryKey);
  assert.equal(back.status, 200); assert.equal(back.json.vaultId, vaultId);
  const dek2 = await V.unwrap('rc', back.json.blob.wraps.rc, code);
  assert.deepEqual(await V.decryptSnapshot(dek2, back.json.blob.data), snapshot);
  // the local Windows app may use it too; other sites may not
  assert.equal((await call('GET', '/vault/v1/vaults/by-recovery/' + recoveryKey, null, 'http://127.0.0.1:43127')).status, 200);
  assert.equal((await call('GET', '/vault/v1/vaults/by-recovery/' + recoveryKey, null, 'https://evil.example')).status, 403);
  // delete needs the write token
  assert.equal((await call('DELETE', '/vault/v1/vaults/' + vaultId, null, 'https://app.example', V.b64u(V.rand(32)))).status, 404);
  assert.equal((await call('DELETE', '/vault/v1/vaults/' + vaultId, null, 'https://app.example', writeToken)).status, 204);
});

test('stats keep working next to the vault', async () => {
  const r = await call('POST', '/v1/events', { v: 1, lang: 'he', device: 'mobile', events: [['install', '-', 1]] });
  assert.equal(r.status, 204);
  assert.equal((await call('GET', '/vault/nothing-here')).status, 404);
});

test('no vault when the stats file is in memory and no folder is given', () => {
  const plain = createApp({ dbPath: ':memory:', env: { VAULT_DATA_DIR: '' } });
  return new Promise(r => plain.server.listen(0, '127.0.0.1', async () => {
    const res = await fetch('http://127.0.0.1:' + plain.server.address().port + '/vault/healthz');
    assert.equal(res.status, 404);
    plain.server.close(); r();
  }));
});

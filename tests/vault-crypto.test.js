'use strict';
/* End-to-end encryption for the backup: round-trips and the failures that must fail. */
const assert = require('node:assert/strict');
const test = require('node:test');
const V = require('../vault-crypto.js');

test('recovery code: format, validity, uniqueness', () => {
  const a = V.newRecoveryCode(), b = V.newRecoveryCode();
  assert.match(a, /^[A-Z2-9]{6}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.ok(!/[01OIL]/.test(a), 'no ambiguous characters');
  assert.notEqual(a, b);
  assert.ok(V.validCode(a));
  assert.ok(V.validCode(a.toLowerCase().replace(/-/g, ' ')), 'typed lower-case with spaces still valid');
  assert.ok(!V.validCode(a.slice(0, -1)));
  assert.ok(!V.validCode('O' + a.slice(1)), 'letter outside the alphabet rejected');
});

test('password checks', () => {
  assert.equal(V.passwordIssue('short'), 'SHORT');
  assert.equal(V.passwordIssue('1234567890'), 'WEAK');
  assert.equal(V.passwordIssue('aaaaaaaaaaaa'), 'WEAK');
  assert.equal(V.passwordIssue('onlylowercase'), 'WEAK');
  assert.equal(V.passwordIssue('Tiyul-Lahodu2027'), '');
  assert.equal(V.passwordIssue('a long passphrase of words'), '');
});

test('lookup keys are stable, normalised and domain-separated', async () => {
  assert.equal(await V.nameKey('  Dani1998 '), await V.nameKey('dani1998'));
  assert.notEqual(await V.nameKey('dani1998'), await V.nameKey('dani1999'));
  const code = V.newRecoveryCode();
  assert.equal(await V.recoveryKey(code), await V.recoveryKey(code.toLowerCase()));
  assert.notEqual(await V.recoveryKey(code), await V.nameKey(code), 'name and recovery lookups never collide');
});

test('all three ways back in open the same data', async () => {
  const dek = V.newDekBytes();
  const snap = {v: 1, keys: {'momentum-companion-plus-v1': '{"name":"דני","goals":["study"]}'}};
  const data = await V.encryptSnapshot(dek, snap);
  const code = V.newRecoveryCode();
  const prf = V.rand(32);
  const wraps = {pw: await V.wrapWithPassword(dek, 'Tiyul-Lahodu2027'), rc: await V.wrapWithRecovery(dek, code), pk: await V.wrapWithPrf(dek, prf)};
  for (const [kind, secret] of [['pw', 'Tiyul-Lahodu2027'], ['rc', code.toLowerCase()], ['pk', prf]]) {
    const raw = await V.unwrap(kind, wraps[kind], secret);
    assert.deepEqual(await V.decryptSnapshot(raw, data), snap, kind + ' restores the snapshot');
  }
  // nothing readable on the wire
  const wire = JSON.stringify({wraps, data});
  assert.ok(!/דני|study|momentum|Tiyul/.test(wire), 'no plaintext, names or password in what the server stores');
});

test('wrong secrets and tampering fail', async () => {
  const dek = V.newDekBytes();
  const data = await V.encryptSnapshot(dek, {x: 1});
  const pw = await V.wrapWithPassword(dek, 'Tiyul-Lahodu2027');
  await assert.rejects(V.unwrap('pw', pw, 'tiyul-lahodu2027'), /WRONG_SECRET/);
  await assert.rejects(V.unwrap('rc', pw, V.newRecoveryCode()), /WRONG_SECRET/, 'a wrap cannot be opened through another route');
  const tampered = Object.assign({}, data, {ct: data.ct.slice(0, -2) + (data.ct.slice(-2) === 'AA' ? 'AB' : 'AA')});
  await assert.rejects(V.decryptSnapshot(dek, tampered));
  await assert.rejects(V.unwrap('pw', Object.assign({}, pw, {iter: 10}), 'Tiyul-Lahodu2027'), /BAD_ITER/, 'a server cannot downgrade the KDF');
});

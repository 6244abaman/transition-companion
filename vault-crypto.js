/* vault-crypto.js — end-to-end encryption for the soldier's backup (window.TCVaultCrypto).
 *
 * Model (zero-knowledge):
 *   - One random 256-bit data key (DEK) encrypts the whole snapshot with AES-GCM.
 *   - The DEK is wrapped separately for each way back in:
 *       pw : key from the person's password (PBKDF2-SHA-256, 600,000 iterations, random salt)
 *       rc : key from the recovery code (128 random bits → HKDF)
 *       pk : key from a passkey's WebAuthn PRF output (fingerprint / face) → HKDF
 *   - The server only ever sees: random ids, hashes used as lookup keys, salts, IVs and
 *     ciphertext. No name, phone, email, password, code or key. Without one of the three
 *     secrets nobody — including us — can open it.
 * Only Web Crypto (browser) / node:crypto webcrypto (tests). No dependencies, no network.
 * UMD so the Node tests can require it. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TCVaultCrypto = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var FORMAT = 'tc-vault-v1';
  var PBKDF2_ITERATIONS = 600000;      // OWASP 2023+ guidance for PBKDF2-HMAC-SHA256
  var MIN_PASSWORD = 10;
  var B32 = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 chars, no 0/O/1/I/L confusion

  function C() {
    var c = root.crypto || (typeof require === 'function' ? require('node:crypto').webcrypto : null);
    if (!c || !c.subtle || !c.getRandomValues) throw new Error('NO_CRYPTO');
    return c;
  }
  var enc = new TextEncoder(), dec = new TextDecoder();

  // ---- bytes <-> base64url ----
  function b64u(bytes) {
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var s = '';
    for (var i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    var b = typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(str) {
    if (typeof str !== 'string' || str.length > 4000000 || /[^A-Za-z0-9_-]/.test(str)) throw new Error('BAD_ENCODING');
    var b = str.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var bin = typeof atob === 'function' ? atob(b) : Buffer.from(b, 'base64').toString('binary');
    var out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function rand(n) { var a = new Uint8Array(n); C().getRandomValues(a); return a; }
  async function sha256(bytes) { return new Uint8Array(await C().subtle.digest('SHA-256', bytes)); }

  // ---- recovery code: 26 base-31 symbols ≈ 128.8 bits, shown as 6-5-5-5-5 groups ----
  function newRecoveryCode() {
    var out = '', r = rand(40), i = 0;
    while (out.length < 26) { if (i >= r.length) { r = rand(40); i = 0; } var v = r[i++]; if (v < 248) out += B32[v % 31]; } // rejection sampling → uniform
    return formatCode(out);
  }
  function normalizeCode(code) {
    return String(code || '').toUpperCase().replace(/[\s-]/g, ''); // the alphabet has no 0/O/1/I/L, so nothing to remap
  }
  function formatCode(raw) { var s = normalizeCode(raw); return [s.slice(0, 6), s.slice(6, 11), s.slice(11, 16), s.slice(16, 21), s.slice(21, 26)].filter(Boolean).join('-'); }
  function validCode(code) { var s = normalizeCode(code); if (s.length !== 26) return false; for (var i = 0; i < s.length; i++) if (B32.indexOf(s[i]) < 0) return false; return true; }

  // ---- nickname (the only thing that finds a password backup) ----
  function normalizeName(name) { return String(name || '').trim().toLowerCase().normalize('NFKC').replace(/\s+/g, ' '); }
  function validName(name) { var n = normalizeName(name); return n.length >= 4 && n.length <= 40; }

  // ---- password strength (local, honest, no external lists) ----
  function passwordIssue(pw) {
    var p = String(pw || '');
    if (p.length < MIN_PASSWORD) return 'SHORT';
    if (/^(.)\1+$/.test(p) || /^(0123456789|1234567890|123456789|qwertyuiop|asdfghjkl)/i.test(p)) return 'WEAK';
    var kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/, /[֐-׿]/].filter(function (re) { return re.test(p); }).length;
    if (p.length < 14 && kinds < 2) return 'WEAK';
    return '';
  }

  // ---- lookup keys the server indexes by (one-way, domain-separated) ----
  async function nameKey(name) { return b64u(await sha256(enc.encode('tc-vault/name/v1|' + normalizeName(name)))); }
  async function recoveryKey(code) { return b64u(await sha256(enc.encode('tc-vault/recovery-lookup/v1|' + normalizeCode(code)))); }

  // ---- key derivation ----
  async function kekFromPassword(pw, salt, iterations) {
    var base = await C().subtle.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveKey']);
    return C().subtle.deriveKey({name: 'PBKDF2', salt: salt, iterations: iterations || PBKDF2_ITERATIONS, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  }
  async function kekFromSecret(secretBytes, salt, info) { // high-entropy secrets: HKDF is enough
    var base = await C().subtle.importKey('raw', secretBytes, 'HKDF', false, ['deriveKey']);
    return C().subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: salt, info: enc.encode(info)}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  }

  // ---- AES-GCM with associated data binding the ciphertext to its role ----
  async function seal(key, bytes, aad) {
    var iv = rand(12);
    var ct = await C().subtle.encrypt({name: 'AES-GCM', iv: iv, additionalData: enc.encode(aad)}, key, bytes);
    return {iv: b64u(iv), ct: b64u(new Uint8Array(ct))};
  }
  async function open(key, box, aad) {
    var pt = await C().subtle.decrypt({name: 'AES-GCM', iv: unb64u(box.iv), additionalData: enc.encode(aad)}, key, unb64u(box.ct));
    return new Uint8Array(pt);
  }

  // ---- DEK ----
  function newDekBytes() { return rand(32); }
  async function dekKey(raw) { return C().subtle.importKey('raw', raw, {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']); }

  // wraps: each returns {salt, iv, ct[, iter]}
  async function wrapWithPassword(dekRaw, pw) {
    var salt = rand(16), k = await kekFromPassword(pw, salt, PBKDF2_ITERATIONS);
    return Object.assign({kdf: 'PBKDF2-SHA256', iter: PBKDF2_ITERATIONS, salt: b64u(salt)}, await seal(k, dekRaw, FORMAT + '|wrap|pw'));
  }
  async function wrapWithRecovery(dekRaw, code) {
    var salt = rand(16), k = await kekFromSecret(enc.encode(normalizeCode(code)), salt, FORMAT + '|kek|rc');
    return Object.assign({kdf: 'HKDF-SHA256', salt: b64u(salt)}, await seal(k, dekRaw, FORMAT + '|wrap|rc'));
  }
  async function wrapWithPrf(dekRaw, prfBytes) {
    var salt = rand(16), k = await kekFromSecret(prfBytes, salt, FORMAT + '|kek|pk');
    return Object.assign({kdf: 'HKDF-SHA256', salt: b64u(salt)}, await seal(k, dekRaw, FORMAT + '|wrap|pk'));
  }
  async function unwrap(kind, wrap, secret) {
    if (!wrap) throw new Error('NO_WRAP');
    var salt = unb64u(wrap.salt), k;
    if (kind === 'pw') {
      var iter = Number(wrap.iter) || PBKDF2_ITERATIONS;
      if (iter < 100000 || iter > 5000000) throw new Error('BAD_ITER');
      k = await kekFromPassword(secret, salt, iter);
    } else if (kind === 'rc') k = await kekFromSecret(enc.encode(normalizeCode(secret)), salt, FORMAT + '|kek|rc');
    else if (kind === 'pk') k = await kekFromSecret(secret, salt, FORMAT + '|kek|pk');
    else throw new Error('BAD_KIND');
    try { return await open(k, wrap, FORMAT + '|wrap|' + kind); } catch (e) { throw new Error('WRONG_SECRET'); }
  }

  // ---- the snapshot itself ----
  async function encryptSnapshot(dekRaw, obj) {
    return seal(await dekKey(dekRaw), enc.encode(JSON.stringify(obj)), FORMAT + '|data');
  }
  async function decryptSnapshot(dekRaw, box) {
    var bytes = await open(await dekKey(dekRaw), box, FORMAT + '|data');
    return JSON.parse(dec.decode(bytes));
  }

  // a fixed, public PRF salt per format — the PRF output is still unique per passkey
  function prfSalt() { return enc.encode(FORMAT + '|prf-salt'); }

  return {
    FORMAT: FORMAT, PBKDF2_ITERATIONS: PBKDF2_ITERATIONS, MIN_PASSWORD: MIN_PASSWORD,
    b64u: b64u, unb64u: unb64u, rand: rand, sha256: sha256,
    newRecoveryCode: newRecoveryCode, normalizeCode: normalizeCode, formatCode: formatCode, validCode: validCode,
    normalizeName: normalizeName, validName: validName, passwordIssue: passwordIssue,
    nameKey: nameKey, recoveryKey: recoveryKey,
    newDekBytes: newDekBytes, wrapWithPassword: wrapWithPassword, wrapWithRecovery: wrapWithRecovery, wrapWithPrf: wrapWithPrf, unwrap: unwrap,
    encryptSnapshot: encryptSnapshot, decryptSnapshot: decryptSnapshot, prfSalt: prfSalt
  };
});

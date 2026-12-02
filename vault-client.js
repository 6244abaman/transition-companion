/* vault-client.js — the soldier's encrypted backup on the phone (window.TCVault).
 *
 * Everything the person fills in stays in this browser (localStorage). This module only
 * makes an encrypted copy so a deleted browser or a new phone doesn't lose it:
 *   - "server" mode: the copy goes to the vault service (CONFIG.VAULT_URL) — ciphertext only.
 *   - "file" mode (no service configured, or by choice): an encrypted file the person keeps.
 * Ways back in: nickname + password, recovery code, or a passkey (fingerprint / face).
 * AI consent and usage statistics are deliberately NOT backed up: consent is given again on
 * each device. After a restore the page reloads so every module reads the restored data. */
(function (root) {
  'use strict';
  var V = root.TCVaultCrypto;
  if (!V) return;
  var STATE_KEY = 'tc-vault-v1';
  // explicit allow-list of what the person filled in (no consent, no stats, no caches)
  // one store holds everything the person filled in (declutter brief §4.10); the chat stays in its own keys
  var BACKUP_KEYS = ['tc-store-v3', 'tc-legacy-backup-v1', 'gtc_H_state', 'gtc_v2_state'];
  // a backup made before the one store still restores: its keys are absorbed into the store on the next load
  var OLD_KEYS = [
    'tc-profile-v2', 'tc-profile', 'momentum-companion-plus-v1', 'momentum-profile-v1',
    'momentum-soldier-journey-v1', 'momentum-soldier-journey', 'momentum-business-skills-v1',
    'tc-path-v1', 'tc-benefits-preparation-v1', 'momentum-reminder-settings-v1', 'momentum-fieldquiz-v1'
  ];
  var CHAT_KEYS = ['gtc_H_state', 'gtc_v2_state'];
  var MAX_SNAPSHOT = 700000; // characters of JSON before encryption (server caps at 1 MB of ciphertext)

  function ls() { try { return root.localStorage; } catch (e) { return null; } }
  function readState() { try { return JSON.parse(ls().getItem(STATE_KEY) || 'null') || {}; } catch (e) { return {}; } }
  function writeState(s) { try { ls().setItem(STATE_KEY, JSON.stringify(s)); } catch (e) {} }
  function serverUrl() {
    try { var u = (typeof CONFIG !== 'undefined' && CONFIG && CONFIG.VAULT_URL) || root.TC_VAULT_URL || ''; return /^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(u) ? u.replace(/\/+$/, '') : ''; } catch (e) { return ''; }
  }

  // ---------- snapshot ----------
  function snapshot() {
    var keys = {}, L = ls();
    // the one store, and (on a phone not migrated yet) the older keys, so nothing is ever left out
    BACKUP_KEYS.concat(OLD_KEYS).forEach(function (k) { var v = L && L.getItem(k); if (v != null) keys[k] = v; });
    var out = {v: 1, at: new Date().toISOString(), keys: keys};
    // keep it under the cap: shorten long chat histories first (oldest messages go)
    var json = JSON.stringify(out);
    CHAT_KEYS.forEach(function (ck) {
      if (json.length <= MAX_SNAPSHOT || !keys[ck]) return;
      try { var st = JSON.parse(keys[ck]); if (st && Array.isArray(st.messages)) { st.messages = st.messages.slice(-120); keys[ck] = JSON.stringify(st); json = JSON.stringify(out); } } catch (e) {}
    });
    if (json.length > MAX_SNAPSHOT) CHAT_KEYS.forEach(function (ck) { delete keys[ck]; });
    return out;
  }
  function applySnapshot(snap) {
    if (!snap || snap.v !== 1 || !snap.keys || typeof snap.keys !== 'object') throw new Error('BAD_SNAPSHOT');
    var L = ls(), old = !snap.keys['tc-store-v3'] && Object.keys(snap.keys).some(function (k) { return OLD_KEYS.indexOf(k) >= 0; });
    // an older backup replaces what is here: the store is rebuilt from it by the same migration on reload
    if (old) { try { L.removeItem('tc-store-v3'); } catch (e) {} }
    Object.keys(snap.keys).forEach(function (k) { if ((BACKUP_KEYS.indexOf(k) >= 0 || OLD_KEYS.indexOf(k) >= 0) && typeof snap.keys[k] === 'string') L.setItem(k, snap.keys[k]); });
    try { if (root.TCStore && root.TCStore.absorb) root.TCStore.absorb(); } catch (e) {}
  }
  async function snapHash(snap) { var s = JSON.stringify(snap.keys); return V.b64u(await V.sha256(new TextEncoder().encode(s))); }

  // ---------- server calls ----------
  async function api(method, path, body, token) {
    var u = serverUrl(); if (!u) throw new Error('NO_SERVER');
    var r;
    try {
      r = await fetch(u + path, {method: method, headers: Object.assign({'content-type': 'application/json'}, token ? {authorization: 'Bearer ' + token} : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'omit'});
    } catch (e) { throw new Error('OFFLINE'); }
    var j = null; try { j = r.status === 204 ? null : await r.json(); } catch (e) {}
    if (!r.ok) { var err = new Error((j && j.error) || ('HTTP_' + r.status)); err.status = r.status; err.rev = j && j.rev; throw err; }
    return j;
  }

  // ---------- passkey (WebAuthn PRF) ----------
  function passkeySupported() {
    try { return !!(root.PublicKeyCredential && root.navigator && root.navigator.credentials && root.isSecureContext); } catch (e) { return false; }
  }
  function prfOut(cred) {
    try { var r = cred.getClientExtensionResults(); return r && r.prf && r.prf.results && r.prf.results.first ? new Uint8Array(r.prf.results.first) : null; } catch (e) { return null; }
  }
  async function passkeyGet(allowId) {
    var opts = {publicKey: {challenge: V.rand(32), userVerification: 'required', timeout: 60000, extensions: {prf: {eval: {first: V.prfSalt()}}}}};
    if (allowId) opts.publicKey.allowCredentials = [{type: 'public-key', id: allowId}];
    var cred = await root.navigator.credentials.get(opts);
    if (!cred) throw new Error('CANCELLED');
    var prf = prfOut(cred); if (!prf) throw new Error('PRF_UNSUPPORTED');
    var uh = cred.response && cred.response.userHandle ? new Uint8Array(cred.response.userHandle) : null;
    return {prf: prf, vaultId: uh ? V.b64u(uh) : null};
  }
  async function passkeyCreate(vaultId) {
    var cred = await root.navigator.credentials.create({publicKey: {
      rp: {name: 'Momentum — גיבוי מוצפן'},
      user: {id: V.unb64u(vaultId), name: 'momentum-backup', displayName: 'גיבוי Momentum'},
      challenge: V.rand(32),
      pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
      authenticatorSelection: {residentKey: 'required', requireResidentKey: true, userVerification: 'required'},
      timeout: 60000,
      extensions: {prf: {eval: {first: V.prfSalt()}}}
    }});
    if (!cred) throw new Error('CANCELLED');
    var ext = {}; try { ext = cred.getClientExtensionResults() || {}; } catch (e) {}
    if (ext.prf && ext.prf.enabled === false) throw new Error('PRF_UNSUPPORTED');
    // some platforms only return the PRF value on get(): ask once more for this credential
    var prf = prfOut(cred);
    if (!prf) prf = (await passkeyGet(new Uint8Array(cred.rawId))).prf;
    return prf;
  }

  // ---------- build the blob ----------
  async function buildBlob(st, dekRaw, wraps) {
    return {v: 1, wraps: wraps, data: await V.encryptSnapshot(dekRaw, snapshot()), meta: await V.encryptSnapshot(dekRaw, {writeToken: st.writeToken, vaultId: st.vaultId})};
  }
  function dekOf(st) { if (!st.dek) throw new Error('NO_KEY'); return V.unb64u(st.dek); }

  // ---------- create ----------
  // opts: {password, name?, mode: 'server'|'file'}
  async function create(opts) {
    var issue = V.passwordIssue(opts.password); if (issue) throw new Error('PASSWORD_' + issue);
    var mode = opts.mode === 'file' || !serverUrl() ? 'file' : 'server';
    if (mode === 'server' && !V.validName(opts.name)) throw new Error('NAME_INVALID');
    var dek = V.newDekBytes(), code = V.newRecoveryCode();
    var st = {on: true, mode: mode, vaultId: V.b64u(V.rand(16)), writeToken: V.b64u(V.rand(32)), rev: 0, dek: V.b64u(dek), pk: false, hasName: mode === 'server', createdAt: new Date().toISOString()};
    var wraps = {pw: await V.wrapWithPassword(dek, opts.password), rc: await V.wrapWithRecovery(dek, code)};
    st.wraps = wraps; st.recoveryKey = await V.recoveryKey(code); // one-way lookup hash: lets a file backup move to the server later
    var blob = await buildBlob(st, dek, wraps);
    if (mode === 'server') {
      var r = await api('POST', '/v1/vaults', {vaultId: st.vaultId, writeToken: st.writeToken, nameKey: await V.nameKey(opts.name), recoveryKey: await V.recoveryKey(code), blob: blob});
      st.rev = r.rev;
    }
    if (mode === 'server') { st.lastHash = await snapHash(snapshot()); st.lastBackupAt = new Date().toISOString(); } // a file only counts once it's downloaded
    writeState(st);
    return {code: code, mode: mode, blob: blob};
  }

  // add a passkey to an existing backup (fingerprint / face next time)
  async function addPasskey() {
    var st = readState(); if (!st.on) throw new Error('NOT_ON');
    var prf = await passkeyCreate(st.vaultId);
    st.wraps = Object.assign({}, st.wraps, {pk: await V.wrapWithPrf(dekOf(st), prf)});
    st.pk = true; writeState(st);
    await backupNow(true);
    return true;
  }

  // ---------- back up now (server) / file export ----------
  var busy = false;
  async function backupNow(force) {
    var st = readState(); if (!st.on || busy) return {skipped: true};
    if (st.mode !== 'server') return {skipped: true, file: true};
    busy = true;
    try {
      var snap = snapshot(), hash = await snapHash(snap);
      if (!force && hash === st.lastHash) return {skipped: true, same: true};
      var blob = await buildBlob(st, dekOf(st), st.wraps);
      try {
        var r = await api('PUT', '/v1/vaults/' + st.vaultId, {baseRev: st.rev, blob: blob}, st.writeToken);
        st.rev = r.rev;
      } catch (e) {
        if (e.status === 409) { st.conflict = {rev: e.rev, at: new Date().toISOString()}; writeState(st); throw new Error('CONFLICT'); }
        throw e;
      }
      st.lastHash = hash; st.lastBackupAt = new Date().toISOString(); delete st.conflict; writeState(st);
      return {ok: true, rev: st.rev};
    } finally { busy = false; }
  }
  // keep the phone's copy as the truth after a conflict (the person chose it)
  async function overwriteRemote() { var st = readState(); if (!st.conflict) return backupNow(true); st.rev = st.conflict.rev; delete st.conflict; writeState(st); return backupNow(true); }

  async function exportFile() {
    var st = readState(); if (!st.on) throw new Error('NOT_ON');
    var blob = await buildBlob(st, dekOf(st), st.wraps);
    st.lastFileAt = new Date().toISOString(); st.lastHash = await snapHash(snapshot()); writeState(st);
    return JSON.stringify({format: 'tc-vault-file-v1', vaultId: st.vaultId, blob: blob});
  }

  // ---------- restore ----------
  async function finishRestore(found, dekRaw, how) {
    var snap = await V.decryptSnapshot(dekRaw, found.blob.data);
    var meta = await V.decryptSnapshot(dekRaw, found.blob.meta);
    applySnapshot(snap);
    writeState({on: true, mode: found.mode, vaultId: found.vaultId || meta.vaultId, writeToken: meta.writeToken, rev: found.rev || 0, dek: V.b64u(dekRaw),
      wraps: found.blob.wraps, pk: !!found.blob.wraps.pk, hasName: !!found.blob.wraps.pw && found.mode === 'server', lastHash: await snapHash(snap), lastBackupAt: new Date().toISOString(), restoredAt: new Date().toISOString(), restoredHow: how});
    return {keys: Object.keys(snap.keys).length, at: snap.at};
  }
  async function restoreByName(name, password) {
    var r = await api('GET', '/v1/vaults/by-name/' + await V.nameKey(name));
    var dek = await V.unwrap('pw', r.blob.wraps.pw, password);
    return finishRestore({blob: r.blob, vaultId: r.vaultId, rev: r.rev, mode: 'server'}, dek, 'password');
  }
  async function restoreByCode(code) {
    if (!V.validCode(code)) throw new Error('CODE_INVALID');
    var rk = await V.recoveryKey(code);
    var r = await api('GET', '/v1/vaults/by-recovery/' + rk);
    var dek = await V.unwrap('rc', r.blob.wraps.rc, code);
    var out = await finishRestore({blob: r.blob, vaultId: r.vaultId, rev: r.rev, mode: 'server'}, dek, 'code');
    var st = readState(); st.recoveryKey = rk; writeState(st);
    return out;
  }
  async function restoreByPasskey() {
    var got = await passkeyGet(null);
    if (!got.vaultId) throw new Error('NOT_FOUND');
    var r = await api('GET', '/v1/vaults/' + got.vaultId);
    if (!r.blob.wraps.pk) throw new Error('NOT_FOUND');
    var dek = await V.unwrap('pk', r.blob.wraps.pk, got.prf);
    return finishRestore({blob: r.blob, vaultId: r.vaultId, rev: r.rev, mode: 'server'}, dek, 'passkey');
  }
  // file: kind = 'pw' (password) | 'rc' (recovery code) | 'pk' (passkey)
  async function restoreFromFile(text, kind, secret) {
    var f; try { f = JSON.parse(text); } catch (e) { throw new Error('BAD_FILE'); }
    if (!f || f.format !== 'tc-vault-file-v1' || !f.blob || !f.blob.wraps) throw new Error('BAD_FILE');
    var dek;
    if (kind === 'pk') { var got = await passkeyGet(null); if (got.vaultId && got.vaultId !== f.vaultId) throw new Error('WRONG_SECRET'); dek = await V.unwrap('pk', f.blob.wraps.pk, got.prf); }
    else dek = await V.unwrap(kind, f.blob.wraps[kind], secret);
    return finishRestore({blob: f.blob, vaultId: f.vaultId, rev: 0, mode: 'file'}, dek, 'file-' + kind);
  }

  // a file backup moves to the server once one is available (same keys, same recovery code)
  async function moveToServer(name) {
    var st = readState(); if (!st.on || st.mode === 'server') throw new Error('NOT_FILE');
    if (!V.validName(name)) throw new Error('NAME_INVALID');
    if (!st.recoveryKey || !st.wraps || !st.wraps.pw) throw new Error('CANNOT_MOVE');
    var blob = await buildBlob(st, dekOf(st), st.wraps);
    var r = await api('POST', '/v1/vaults', {vaultId: st.vaultId, writeToken: st.writeToken, nameKey: await V.nameKey(name), recoveryKey: st.recoveryKey, blob: blob});
    st.mode = 'server'; st.rev = r.rev; st.hasName = true; st.lastBackupAt = new Date().toISOString(); st.lastHash = await snapHash(snapshot()); writeState(st);
    return true;
  }

  // ---------- turn off / delete ----------
  async function deleteRemote() {
    var st = readState();
    if (st.mode === 'server' && st.vaultId && st.writeToken) await api('DELETE', '/v1/vaults/' + st.vaultId, null, st.writeToken);
    try { ls().removeItem(STATE_KEY); } catch (e) {}
    return true;
  }

  // ---------- automatic backup: when something changed, quietly, never more than once a minute ----------
  var timer = null, lastRun = 0;
  function schedule() {
    var st = readState(); if (!st.on || st.mode !== 'server' || st.conflict) return;
    if (timer) return;
    var wait = Math.max(5000, 60000 - (Date.now() - lastRun));
    timer = setTimeout(function () { timer = null; lastRun = Date.now(); backupNow(false).catch(function () {}); }, wait);
  }
  if (root.addEventListener) {
    root.addEventListener('visibilitychange', function () { try { if (root.document && root.document.visibilityState === 'hidden') { lastRun = 0; backupNow(false).catch(function () {}); } } catch (e) {} });
    setInterval(function () { if (!(root.document && root.document.hidden)) schedule(); }, 60000);
    setTimeout(schedule, 8000);
  }

  function status() {
    var st = readState();
    return {on: !!st.on, mode: st.mode || '', server: !!serverUrl(), passkey: !!st.pk, passkeySupported: passkeySupported(), hasName: !!st.hasName,
      lastBackupAt: st.lastBackupAt || '', lastFileAt: st.lastFileAt || '', conflict: !!st.conflict, restoredAt: st.restoredAt || ''};
  }

  root.TCVault = {
    BACKUP_KEYS: BACKUP_KEYS, status: status, serverUrl: serverUrl, passkeySupported: passkeySupported,
    snapshot: snapshot, create: create, addPasskey: addPasskey, backupNow: backupNow, overwriteRemote: overwriteRemote, exportFile: exportFile,
    restoreByName: restoreByName, restoreByCode: restoreByCode, restoreByPasskey: restoreByPasskey, restoreFromFile: restoreFromFile,
    moveToServer: moveToServer, deleteRemote: deleteRemote
  };
})(typeof window !== 'undefined' ? window : globalThis);

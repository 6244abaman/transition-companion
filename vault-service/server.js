'use strict';
/* vault-service — a zero-knowledge store for the soldier's encrypted backup.
 *
 * What it keeps per backup: a random id, a hash of the random write token, opaque
 * ciphertext (AES-GCM, made on the phone), and two one-way lookup hashes (nickname,
 * recovery code). No name, phone, email, password, code or key ever reaches it, and
 * nothing it stores can be decrypted here. It never logs bodies, ids or headers.
 *
 * Node 22+/24, no dependencies. Storage: one JSON file per backup under VAULT_DATA_DIR
 * (put it on a persistent disk).
 *
 * Runs on its own (`node vault-service/server.js`) or inside the stats service, which
 * mounts it under /vault on the disk it already has (createVault). */
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const VERSION = '1.0.0';
const MAX_BODY = 1024 * 1024;                       // 1 MB of ciphertext is far beyond a profile
const MAX_IDLE_MS = 2 * 365 * 24 * 3600 * 1000;     // untouched for 2 years → deleted
const DEFAULT_ORIGINS = 'https://transition-companion-review.onrender.com,http://127.0.0.1:43127,http://localhost:43127';

// ---------- validation ----------
const ID = /^[A-Za-z0-9_-]{22}$/;        // 16 random bytes, base64url
const KEY = /^[A-Za-z0-9_-]{43}$/;       // 32 bytes (SHA-256 / token), base64url
const B64U = /^[A-Za-z0-9_-]+$/;
function box(b, maxCt) { return b && typeof b === 'object' && typeof b.iv === 'string' && b.iv.length === 16 && B64U.test(b.iv) && typeof b.ct === 'string' && b.ct.length > 0 && b.ct.length <= maxCt && B64U.test(b.ct); }
function wrap(w) { return box(w, 200) && typeof w.salt === 'string' && w.salt.length === 22 && B64U.test(w.salt) && (w.iter === undefined || (Number.isInteger(w.iter) && w.iter >= 100000 && w.iter <= 5000000)); }
function validBlob(b) {
  if (!b || typeof b !== 'object' || b.v !== 1 || !b.wraps || typeof b.wraps !== 'object') return false;
  if (!wrap(b.wraps.rc)) return false;                      // a recovery wrap is mandatory
  if (b.wraps.pw !== undefined && !wrap(b.wraps.pw)) return false;
  if (b.wraps.pk !== undefined && !wrap(b.wraps.pk)) return false;
  if (Object.keys(b.wraps).some(k => ['pw', 'rc', 'pk'].indexOf(k) < 0)) return false;
  return box(b.data, MAX_BODY) && box(b.meta, 400);
}
const tokenHash = t => crypto.createHash('sha256').update('tc-vault/write/v1|' + t).digest('base64url');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

const bearer = req => { const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || ''); return m ? m[1] : ''; };

// opts: {dataDir, origins: [..], ipOf(req)} — each call is an independent store (own folder, limits, timers)
function createVault(opts = {}) {
const DATA = path.resolve(opts.dataDir || process.env.VAULT_DATA_DIR || path.join(__dirname, 'data'));
const ORIGINS = new Set((opts.origins ? [].concat(opts.origins) : String(process.env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(','))
  .map(s => String(s).trim()).filter(Boolean));
const ipOf = opts.ipOf || (req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim());
for (const d of ['vaults', 'name', 'recovery']) fs.mkdirSync(path.join(DATA, d), {recursive: true});

// ---------- storage (atomic writes) ----------
const fileOf = (dir, k) => path.join(DATA, dir, k + '.json');
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; } }
function writeJson(file, obj) { const tmp = file + '.' + crypto.randomBytes(6).toString('hex') + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(obj), {mode: 0o600}); fs.renameSync(tmp, file); }
function rm(file) { try { fs.unlinkSync(file); } catch (_) {} }
function purgeIdle() {
  const now = Date.now();
  for (const f of fs.readdirSync(path.join(DATA, 'vaults'))) {
    if (!f.endsWith('.json')) continue;
    const v = readJson(path.join(DATA, 'vaults', f));
    if (v && now - Date.parse(v.updatedAt || 0) > MAX_IDLE_MS) removeVault(f.slice(0, -5), v);
  }
}
function removeVault(id, v) {
  if (v && v.nameKey) rm(fileOf('name', v.nameKey));
  if (v && v.recoveryKey) rm(fileOf('recovery', v.recoveryKey));
  rm(fileOf('vaults', id));
}

// ---------- abuse limits (in memory, per IP) ----------
const buckets = new Map();
function limited(ip, kind, max, windowMs) {
  const k = kind + '|' + ip, now = Date.now();
  let b = buckets.get(k); if (!b || now > b.reset) { b = {n: 0, reset: now + windowMs}; buckets.set(k, b); }
  b.n++; return b.n > max;
}
const timers = [setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k); }, 60000),
  setInterval(purgeIdle, 24 * 3600 * 1000)];
timers.forEach(t => t.unref());

// ---------- http ----------
function send(res, code, obj, origin) {
  const h = {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'};
  if (origin) { h['access-control-allow-origin'] = origin; h['vary'] = 'Origin'; }
  res.writeHead(code, h); res.end(obj === undefined ? '' : JSON.stringify(obj));
}
function body(req) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > MAX_BODY + 4096) { req.resume(); return reject(new Error('TOO_BIG')); }
    let n = 0, over = false; const chunks = [];
    // past the limit we keep draining (so the client gets a clean 413) but stop keeping bytes
    req.on('data', c => { n += c.length; if (n > MAX_BODY + 4096) over = true; else chunks.push(c); });
    req.on('end', () => { if (over) return reject(new Error('TOO_BIG')); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (_) { reject(new Error('BAD_JSON')); } });
    req.on('error', reject);
  });
}
// pathname: the path inside the vault (the stats service passes it without its /vault prefix)
async function handle(req, res, pathname) {
  const origin = req.headers.origin;
  const okOrigin = origin && ORIGINS.has(origin) ? origin : '';
  if (origin && !okOrigin) return send(res, 403, {error: 'ORIGIN'});
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {'access-control-allow-origin': okOrigin || '', 'access-control-allow-methods': 'GET,POST,PUT,DELETE', 'access-control-allow-headers': 'content-type,authorization', 'access-control-max-age': '600', 'vary': 'Origin'});
    return res.end();
  }
  const ip = ipOf(req);
  const url = new URL(req.url, 'http://x'), p = pathname || url.pathname, parts = p.split('/').filter(Boolean);
  if (req.method === 'GET' && p === '/healthz') return send(res, 200, {service: 'tc-vault', version: VERSION}, okOrigin);
  if (parts[0] !== 'v1' || parts[1] !== 'vaults') return send(res, 404, {error: 'NOT_FOUND'}, okOrigin);
  if (req.method !== 'GET' && req.headers['content-type'] && !/^application\/json/.test(req.headers['content-type'])) return send(res, 415, {error: 'TYPE'}, okOrigin);

  // create: POST /v1/vaults  {vaultId, writeToken, nameKey?, recoveryKey, blob}
  if (req.method === 'POST' && parts.length === 2) {
    if (limited(ip, 'create', 10, 3600e3)) return send(res, 429, {error: 'RATE'}, okOrigin);
    const b = await body(req);
    if (!ID.test(b.vaultId || '') || !KEY.test(b.writeToken || '') || !KEY.test(b.recoveryKey || '') || (b.nameKey !== undefined && !KEY.test(b.nameKey)) || !validBlob(b.blob)) return send(res, 400, {error: 'INVALID'}, okOrigin);
    if (b.nameKey && !b.blob.wraps.pw) return send(res, 400, {error: 'INVALID'}, okOrigin);
    if (fs.existsSync(fileOf('vaults', b.vaultId)) || fs.existsSync(fileOf('recovery', b.recoveryKey))) return send(res, 409, {error: 'EXISTS'}, okOrigin);
    if (b.nameKey && fs.existsSync(fileOf('name', b.nameKey))) return send(res, 409, {error: 'NAME_TAKEN'}, okOrigin);
    const now = new Date().toISOString();
    writeJson(fileOf('vaults', b.vaultId), {rev: 1, tokenHash: tokenHash(b.writeToken), nameKey: b.nameKey || null, recoveryKey: b.recoveryKey, blob: b.blob, createdAt: now, updatedAt: now});
    if (b.nameKey) writeJson(fileOf('name', b.nameKey), {vaultId: b.vaultId});
    writeJson(fileOf('recovery', b.recoveryKey), {vaultId: b.vaultId});
    return send(res, 201, {rev: 1}, okOrigin);
  }

  // lookups: GET /v1/vaults/by-name/:key | by-recovery/:key | /:vaultId
  if (req.method === 'GET') {
    if (limited(ip, 'read', 60, 15 * 60e3)) return send(res, 429, {error: 'RATE'}, okOrigin);
    let id = null;
    if (parts.length === 4 && (parts[2] === 'by-name' || parts[2] === 'by-recovery') && KEY.test(parts[3])) {
      const idx = readJson(fileOf(parts[2] === 'by-name' ? 'name' : 'recovery', parts[3])); id = idx && idx.vaultId;
    } else if (parts.length === 3 && ID.test(parts[2])) id = parts[2];
    const v = id && readJson(fileOf('vaults', id));
    if (!v) return send(res, 404, {error: 'NOT_FOUND'}, okOrigin);
    return send(res, 200, {vaultId: id, rev: v.rev, blob: v.blob}, okOrigin);
  }

  // update / delete: need the write token (kept on the phone and inside the encrypted meta)
  if ((req.method === 'PUT' || req.method === 'DELETE') && parts.length === 3 && ID.test(parts[2])) {
    if (limited(ip, 'write', 240, 3600e3)) return send(res, 429, {error: 'RATE'}, okOrigin);
    const v = readJson(fileOf('vaults', parts[2]));
    const tok = bearer(req);
    if (!v || !tok || !safeEq(v.tokenHash, tokenHash(tok))) return send(res, 404, {error: 'NOT_FOUND'}, okOrigin); // same answer: no oracle
    if (req.method === 'DELETE') { removeVault(parts[2], v); return send(res, 204, undefined, okOrigin); }
    const b = await body(req);
    if (!validBlob(b.blob) || !Number.isInteger(b.baseRev)) return send(res, 400, {error: 'INVALID'}, okOrigin);
    if (b.baseRev !== v.rev) return send(res, 409, {error: 'CONFLICT', rev: v.rev}, okOrigin);
    if (v.nameKey && !b.blob.wraps.pw) return send(res, 400, {error: 'INVALID'}, okOrigin);
    v.rev += 1; v.blob = b.blob; v.updatedAt = new Date().toISOString();
    writeJson(fileOf('vaults', parts[2]), v);
    return send(res, 200, {rev: v.rev}, okOrigin);
  }
  return send(res, 405, {error: 'METHOD'}, okOrigin);
}
// errors from a request become a clean JSON answer (never a stack or a body)
function serve(req, res, pathname) {
  return handle(req, res, pathname).catch(e => { const m = e && e.message; if (res.headersSent) return res.end(); send(res, m === 'TOO_BIG' ? 413 : m === 'BAD_JSON' ? 400 : 500, {error: m === 'TOO_BIG' || m === 'BAD_JSON' ? m : 'SERVER'}); });
}
try { purgeIdle(); } catch (_) {}
return {serve, dataDir: DATA, close: () => timers.forEach(clearInterval)};
}

// the stand-alone service (created on first use, so mounting it elsewhere starts nothing here)
let standalone = null;
function standaloneServer() {
  if (standalone) return standalone;
  const v = createVault();
  standalone = http.createServer((req, res) => { v.serve(req, res); });
  standalone.headersTimeout = 15000; standalone.requestTimeout = 20000;
  standalone.on('close', v.close);
  return standalone;
}
if (require.main === module) {
  const server = standaloneServer();
  server.listen(Number(process.env.PORT) || 3000, () => console.log('tc-vault ' + VERSION + ' listening'));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
}
module.exports = {createVault, validBlob, tokenHash, VERSION, get server() { return standaloneServer(); }};

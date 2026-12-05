'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createApp, hashPassword, checkPassword, validKey} = require('../stats-service/server.js');

const ORIGIN = 'https://transition-companion-review.onrender.com';
async function start(extra = {}) {
  const app = createApp({dbPath: ':memory:', env: {ALLOWED_ORIGINS: ORIGIN, ADMIN_PASSWORD_HASH: hashPassword('correct horse battery'), INSECURE_COOKIE: '1', TRUST_PROXY: '0', ...extra}});
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + app.server.address().port;
  return {app, base, close: () => new Promise(r => app.server.close(r))};
}
const post = (base, body, origin = ORIGIN) => fetch(base + '/v1/events', {method: 'POST', headers: {'Content-Type': 'text/plain', ...(origin ? {Origin: origin} : {})}, body: typeof body === 'string' ? body : JSON.stringify(body)});
const admin = (base, path, opts = {}) => fetch(base + '/admin/api/' + path, {method: opts.method || 'GET', headers: {'X-Requested-With': 'momentum-admin', 'Content-Type': 'application/json', ...(opts.cookie ? {Cookie: opts.cookie} : {})}, body: opts.body ? JSON.stringify(opts.body) : undefined});

test('password hashing and checking', () => {
  const h = hashPassword('a long password here');
  assert.match(h, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
  assert.equal(checkPassword('a long password here', h), true);
  assert.equal(checkPassword('wrong', h), false);
  assert.equal(checkPassword('', h), false);
  assert.equal(checkPassword('x', 'not-a-hash'), false);
});

test('only allow-listed events and keys are accepted', () => {
  assert.equal(validKey('page', 'rights'), true);
  assert.equal(validKey('page', '<script>'), false);
  assert.equal(validKey('chat', 'money'), true);
  assert.equal(validKey('chat', 'my name is Dana'), false);
  assert.equal(validKey('call', '*5266'), true);
  assert.equal(validKey('call', '050-1234567890123'), false);
  assert.equal(validKey('link', 'btl.gov.il'), true);
  assert.equal(validKey('link', 'https://evil.example/?q=x'), false);
  assert.equal(validKey('sch', 'ממדים ללימודים'), true);
  assert.equal(validKey('error', 'companion-plus.js:120'), true);
  assert.equal(validKey('unknown', 'x'), false);
});

test('ingest stores only daily totals and rejects other origins', async () => {
  const s = await start();
  try {
    let r = await post(s.base, {v: 1, lang: 'he', device: 'mobile', events: [['page', 'rights', 2], ['chat', 'money', 1], ['page', 'rights', 1], ['bad', 'x', 1], ['chat', 'free text from a user', 1], ['page', 'rights', 999]]});
    assert.equal(r.status, 204);
    assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
    r = await post(s.base, {v: 1, events: [['page', 'rights', 1]]}, 'https://evil.example');
    assert.equal(r.status, 403);
    r = await post(s.base, {v: 1, events: [['page', 'rights', 1]]}, null);
    assert.equal(r.status, 403, 'no Origin header: not a browser from the app');
    r = await post(s.base, 'x'.repeat(9000));
    assert.equal(r.status, 413);
    r = await post(s.base, 'not json');
    assert.equal(r.status, 400);
    const rows = s.app.db.prepare('SELECT * FROM counts ORDER BY event').all();
    assert.deepEqual(rows.map(x => [x.event, x.key, x.lang, x.device, x.n]), [['chat', 'money', 'he', 'mobile', 1], ['page', 'rights', 'he', 'mobile', 53]]);
    assert.deepEqual(Object.keys(rows[0]).sort(), ['day', 'device', 'event', 'key', 'lang', 'n'], 'no identifiers or addresses are stored');
  } finally { await s.close(); }
});

test('distinct keys per event and day are capped', async () => {
  const s = await start();
  try {
    for (let batch = 0; batch < 4; batch++) {
      const events = Array.from({length: 80}, (_, i) => ['link', `site${batch * 80 + i}.example.org`, 1]);
      s.app.ingest({v: 1, events});
    }
    const k = s.app.db.prepare("SELECT COUNT(DISTINCT key) AS k FROM counts WHERE event='link'").get().k;
    assert.equal(k, 200);
  } finally { await s.close(); }
});

test('the event endpoint is rate limited per address', async () => {
  const s = await start();
  try {
    let last;
    for (let i = 0; i < 42; i++) last = await post(s.base, {v: 1, events: [['page', 'help', 1]]});
    assert.equal(last.status, 429);
  } finally { await s.close(); }
});

test('admin login, session, stats and logout', async () => {
  const s = await start();
  try {
    s.app.ingest({v: 1, lang: 'en', device: 'desktop', events: [['active_day', 'new', 1], ['right', 'discharge_grant', 3]]});
    let r = await admin(s.base, 'stats?days=7');
    assert.equal(r.status, 401);
    r = await fetch(s.base + '/admin/api/stats?days=7', {headers: {}});
    assert.equal(r.status, 403, 'custom header required');
    r = await admin(s.base, 'login', {method: 'POST', body: {password: 'nope'}});
    assert.equal(r.status, 401);
    r = await admin(s.base, 'login', {method: 'POST', body: {password: 'correct horse battery'}});
    assert.equal(r.status, 200);
    const setCookie = r.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/); assert.match(setCookie, /SameSite=Strict/); assert.match(setCookie, /Path=\/admin/);
    const cookie = setCookie.split(';')[0];
    r = await admin(s.base, 'stats?days=7', {cookie});
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.days, 7);
    assert.ok(data.rows.some(x => x[1] === 'right' && x[2] === 'discharge_grant' && x[3] === 3));
    assert.deepEqual(data.split, [['en', 'desktop', 1]]);
    r = await admin(s.base, 'me', {cookie: cookie.replace(/.$/, c => c === 'A' ? 'B' : 'A')});
    assert.equal(r.status, 401, 'tampered cookie is rejected');
    r = await admin(s.base, 'logout', {method: 'POST', cookie});
    assert.match(r.headers.get('set-cookie'), /Max-Age=0/);
  } finally { await s.close(); }
});

test('login attempts are limited and an unset password disables login', async () => {
  let s = await start();
  try {
    let r;
    for (let i = 0; i < 6; i++) r = await admin(s.base, 'login', {method: 'POST', body: {password: 'wrong' + i}});
    assert.equal(r.status, 429);
  } finally { await s.close(); }
  s = await start({ADMIN_PASSWORD_HASH: ''});
  try {
    const r = await admin(s.base, 'login', {method: 'POST', body: {password: 'anything at all'}});
    assert.equal(r.status, 503);
  } finally { await s.close(); }
});

test('dashboard page is locked down with a strict policy', async () => {
  const s = await start();
  try {
    const r = await fetch(s.base + '/admin');
    assert.equal(r.status, 200);
    const csp = r.headers.get('content-security-policy');
    assert.match(csp, /script-src 'nonce-[A-Za-z0-9+/=]+'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /connect-src 'self'/);
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
    const html = await r.text();
    assert.ok(!html.includes('__NONCE__'));
    assert.ok(html.includes('dir="rtl"'));
    assert.equal((await fetch(s.base + '/admin/font-regular.ttf')).status, 200);
    assert.equal((await fetch(s.base + '/health')).status, 200);
    assert.equal((await fetch(s.base + '/stats.sqlite')).status, 404);
  } finally { await s.close(); }
});

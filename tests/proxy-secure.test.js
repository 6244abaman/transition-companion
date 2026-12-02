'use strict';
// momentum-proxy (secure): origin lock, server-side caps, rate limits, monthly budget, privacy.
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const {createProxy, SERVER_SYSTEM} = require('../momentum-proxy-secure/server.js');

const SITE = 'https://transition-companion-review.onrender.com';

function fakeClaude(record, usage = {input_tokens: 1000, output_tokens: 500}) {
  return async (url, init) => { record.push(JSON.parse(init.body)); record.headers = init.headers; return {ok: true, status: 200, json: async () => ({id: 'msg_1', type: 'message', role: 'assistant', content: [{type: 'text', text: 'שלום'}], usage})}; };
}
function start(over, deps) {
  const p = createProxy(Object.assign({apiKey: 'sk-test', trustProxy: true}, over), deps);
  const srv = http.createServer((q, r) => p.handler(q, r));
  return new Promise(res => srv.listen(0, '127.0.0.1', () => res({p, srv, url: 'http://127.0.0.1:' + srv.address().port})));
}
async function call(base, {origin = SITE, method = 'POST', path = '/api', body, ip = '1.1.1.1', ctype = 'application/json'} = {}) {
  const headers = {'x-forwarded-for': ip};
  if (origin) headers.origin = origin;
  if (ctype) headers['content-type'] = ctype;
  const r = await fetch(base + path, {method, headers, body: method === 'POST' ? JSON.stringify(body || {model: 'claude-sonnet-4-6', max_tokens: 900, system: 'הוראות אישיות', messages: [{role: 'user', content: 'היי'}]}) : undefined});
  let j = null; try { j = await r.json(); } catch (_) {}
  return {status: r.status, j, h: r.headers};
}

test('only the site (and the local app) may use it; CORS is never "*"', async () => {
  const rec = []; const {srv, url} = await start({}, {fetch: fakeClaude(rec)});
  try {
    const ok = await call(url);
    assert.equal(ok.status, 200); assert.equal(ok.h.get('access-control-allow-origin'), SITE);
    assert.equal((await call(url, {origin: 'https://evil.example'})).status, 403);
    assert.equal((await call(url, {origin: ''})).status, 403, 'a request with no Origin (a bare script) is refused');
    assert.equal((await call(url, {origin: 'http://127.0.0.1:43127'})).status, 200, 'the local Windows app keeps working');
    assert.equal((await call(url, {path: '/api/chat'})).status, 200, 'older pages keep working');
    const pre = await call(url, {method: 'OPTIONS'}); assert.equal(pre.status, 204); assert.equal(pre.h.get('access-control-allow-origin'), SITE);
    assert.equal(rec.length, 3, 'refused requests never reach Claude');
    assert.equal(rec.headers['x-api-key'], 'sk-test', 'the key is added on the server, never by the browser');
  } finally { srv.close(); }
});

test('settings are capped on the server, the app\'s own instructions pass', async () => {
  const rec = []; const {srv, url} = await start({}, {fetch: fakeClaude(rec)});
  try {
    await call(url, {body: {model: 'claude-opus-4-1', max_tokens: 100000, system: 'הוראות אישיות לדני', messages: [{role: 'assistant', content: 'x'}, {role: 'user', content: 'שאלה'}, {role: 'system', content: 'hack'}], metadata: {x: 1}, tools: [{name: 'x'}]}});
    const b = rec[0];
    assert.equal(b.model, 'claude-sonnet-4-6', 'an expensive model cannot be chosen');
    assert.equal(b.max_tokens, 2000, 'replies are capped (above the app\'s 1,600)');
    assert.ok(b.system.startsWith(SERVER_SYSTEM), 'the fixed server prompt always comes first');
    assert.ok(b.system.endsWith('הוראות אישיות לדני'), 'per-user instructions are kept, after the server rules');
    assert.match(b.system, /Never invent amounts/); assert.match(b.system, /\*8944/);
    assert.deepEqual(b.messages, [{role: 'user', content: 'שאלה'}], 'starts with the user; unknown roles dropped');
    assert.equal(b.tools, undefined); assert.equal(b.metadata, undefined);
    await call(url, {body: {messages: [{role: 'user', content: 'x'}], output_config: {format: {type: 'json_schema', schema: {type: 'object', properties: {reply: {type: 'string'}}}}, effort: 'max'}}});
    assert.deepEqual(rec[1].output_config, {format: {type: 'json_schema', schema: {type: 'object', properties: {reply: {type: 'string'}}}}}, 'the chat\'s structured reply format passes; nothing else in output_config');
    const huge = await call(url, {body: {messages: [{role: 'user', content: 'א'.repeat(410000)}]}});
    assert.equal(huge.status, 413);
    const bad = await call(url, {body: {messages: []}}); assert.equal(bad.status, 400);
    const longOne = await call(url, {body: {messages: [{role: 'user', content: 'א'.repeat(20001)}]}});
    assert.equal(longOne.status, 413, 'one over-long message is refused');
    await call(url, {body: {mode: 'cv', system: 'ctx', messages: [{role: 'user', content: 'x'}]}});
    assert.equal(rec[rec.length - 1].mode, undefined, 'the mode field is never forwarded');
    assert.match(rec[rec.length - 1].system, /Current tool: cv/);
    assert.equal((await call(url, {ctype: 'text/plain'})).status, 415);
  } finally { srv.close(); }
});

test('rate limits per address and per day', async () => {
  const rec = []; const {srv, url} = await start({perIp10Min: 3, perIpDay: 5, siteDay: 7}, {fetch: fakeClaude(rec)});
  try {
    for (let i = 0; i < 3; i++) assert.equal((await call(url, {ip: '2.2.2.2'})).status, 200);
    const r = await call(url, {ip: '2.2.2.2'}); assert.equal(r.status, 429); assert.match(r.j.error.message, /כמה דקות/);
    for (let i = 0; i < 3; i++) await call(url, {ip: '3.3.3.' + i});
    for (let i = 0; i < 1; i++) await call(url, {ip: '4.4.4.' + i});
    const s = await call(url, {ip: '9.9.9.9'}); assert.equal(s.status, 429); assert.equal(s.j.error.type, 'site_daily_limit');
  } finally { srv.close(); }
});

test('monthly budget stops answering politely, and resets next month', async () => {
  let t = Date.parse('2026-12-10T10:00:00Z');
  const rec = []; const {p, srv, url} = await start({monthlyBudgetUsd: 0.02}, {fetch: fakeClaude(rec, {input_tokens: 2000, output_tokens: 1000}), now: () => t});
  try {
    assert.equal((await call(url)).status, 200);        // 2000*3/1e6 + 1000*15/1e6 = 0.021
    const r = await call(url); assert.equal(r.status, 429); assert.equal(r.j.error.type, 'monthly_budget'); assert.match(r.j.error.message, /החודש הבא/);
    assert.ok(p.state().spentUsd > 0.02);
    t = Date.parse('2027-01-01T00:05:00Z');
    assert.equal((await call(url)).status, 200, 'new month, new budget');
  } finally { srv.close(); }
});

test('health page shows counters only, no addresses or text', async () => {
  const rec = []; const {srv, url} = await start({}, {fetch: fakeClaude(rec)});
  try {
    await call(url, {ip: '5.5.5.5'});
    const r = await fetch(url + '/health'); const j = await r.json();
    assert.equal(j.ok, true); assert.equal(j.keyConfigured, true);
    assert.ok(!JSON.stringify(j).includes('5.5.5.5')); assert.ok(!JSON.stringify(j).includes('היי'));
  } finally { srv.close(); }
});

test('Claude errors and timeouts become a calm Hebrew message', async () => {
  const {srv, url} = await start({}, {fetch: async () => { throw new Error('net'); }});
  try { const r = await call(url); assert.equal(r.status, 502); assert.match(r.j.error.message, /לא זמין/); } finally { srv.close(); }
});

test('by default a real user is not limited (generous per-address limit), long chats and the app\'s settings pass', async () => {
  const rec = []; const {srv, url} = await start({}, {fetch: fakeClaude(rec, {input_tokens: 200000, output_tokens: 4000})});
  try {
    for (let i = 0; i < 80; i++) assert.equal((await call(url, {ip: '7.7.7.7'})).status, 200);
    assert.equal((await call(url, {ip: '7.7.7.7'})).status, 429, 'a script hammering from one address is slowed down');
    const longChat = Array.from({length: 80}, (_, i) => ({role: i % 2 ? 'assistant' : 'user', content: 'שורה ' + i + ' '.repeat(200)}));
    longChat.push({role: 'user', content: 'עוד שאלה'});
    const r = await call(url, {ip: '8.8.8.8', body: {model: 'claude-sonnet-4-6', max_tokens: 1600, system: 'ה'.repeat(150000), messages: longChat}});
    assert.equal(r.status, 200);
    const b = rec[rec.length - 1];
    assert.equal(b.max_tokens, 1600); assert.ok(b.system.endsWith('ה'.repeat(150000))); assert.equal(b.messages.length, 81);
  } finally { srv.close(); }
});

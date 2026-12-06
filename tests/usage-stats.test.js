'use strict';
// usage-stats.js in a minimal fake browser (no jsdom), to check the privacy rules.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'usage-stats.js'), 'utf8');

function browser({url = 'https://stats.example/', gpc = false, consent = null} = {}) {
  const store = new Map();
  if (consent) store.set('momentum-stats-consent-v1', JSON.stringify({status: consent}));
  const sent = [];
  const win = {
    localStorage: {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    navigator: {globalPrivacyControl: gpc, doNotTrack: null},
    screen: {width: 390, height: 844}, innerWidth: 390, innerHeight: 844,
    matchMedia: q => ({matches: /coarse/.test(q)}),
    location: {href: 'https://app.example/app/indexH.html', host: 'app.example'},
    addEventListener() {}, setInterval() {}, setTimeout() {},
    fetch: (u, o) => { sent.push({u, body: JSON.parse(o.body), o}); return Promise.resolve({ok: true, status: 204}); },
    URL, Blob, JSON, Map, Set, Date, Math, String, Number, Array, Object, RegExp
  };
  win.document = {
    documentElement: {lang: 'he', classList: {contains: () => false}},
    querySelector: s => s === 'meta[name="momentum-stats"]' ? {content: url} : null,
    getElementById: () => null, addEventListener() {}, head: {append() {}}, body: {append() {}}
  };
  win.window = win;
  vm.runInNewContext(source, win);
  return {win, store, sent, S: win.MomentumStats};
}

test('disabled without a server address: nothing is stored or sent', () => {
  const b = browser({url: '', consent: 'granted'});
  assert.equal(b.S.enabled(), false);
  b.S.track('page', 'rights'); b.S.flush();
  assert.equal(b.sent.length, 0);
  assert.equal(b.store.has('momentum-stats-state-v1'), false);
});

test('plain http (other than localhost) is refused', () => {
  assert.equal(browser({url: 'http://stats.example/', consent: 'granted'}).S.enabled(), false);
});

test('Global Privacy Control turns counting off', () => {
  const b = browser({gpc: true, consent: 'granted'});
  assert.equal(b.S.enabled(), false);
  b.S.track('page', 'rights'); b.S.flush();
  assert.equal(b.sent.length, 0);
});

test('before consent nothing is counted', () => {
  const b = browser();
  assert.equal(b.S.enabled(), true);
  b.S.track('page', 'rights'); b.S.flush();
  assert.equal(b.sent.length, 0);
  assert.equal(b.store.has('momentum-stats-state-v1'), false);
});

test('after consent only [event, key, count], language and device are sent', () => {
  const b = browser({consent: 'granted'});
  b.S.track('page', 'rights'); b.S.track('page', 'rights'); b.S.track('chat', b.S.topicOf('כמה מגיע לי מענק?'));
  b.S.track('onb', 'step1', {once: true}); b.S.track('onb', 'step1', {once: true});
  b.S.flush();
  assert.equal(b.sent.length, 1);
  const {u, body, o} = b.sent[0];
  assert.equal(u, 'https://stats.example/v1/events');
  assert.equal(o.credentials, 'omit');
  assert.deepEqual(Object.keys(body).sort(), ['device', 'events', 'lang', 'v']);
  assert.equal(body.lang, 'he'); assert.equal(body.device, 'mobile');
  const ev = Object.fromEntries(body.events.map(([e, k, n]) => [e + ':' + k, n]));
  assert.equal(ev['page:rights'], 2);
  assert.equal(ev['chat:money'], 1);
  assert.equal(ev['onb:step1'], 1);
  assert.equal(ev['active_day:new'], 1, 'first visit counted as new, without any identifier');
  assert.ok(body.events.every(x => x.length === 3 && typeof x[2] === 'number'));
});

test('chat topics are classified on the device', () => {
  const {S} = browser();
  assert.equal(S.topicOf('I feel stressed and cannot sleep'), 'mind');
  assert.equal(S.topicOf('איך נרשמים לממדים ללימודים'), 'studies');
  assert.equal(S.topicOf('how do I write a CV'), 'work');
  assert.equal(S.topicOf('מה עם ארנונה'), 'rights');
  assert.equal(S.topicOf('שלום'), 'other');
});

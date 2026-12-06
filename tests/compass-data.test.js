// The study & career compass data (6 Dec 2026): every interest profile points at a real profession or programme field,
// has six O*NET OI values on the 1–7 scale, and the compass screen is wired to it.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.window = {};
require(path.join(root, 'data/compass.v1.js'));
const C = window.TCCompass;
const profs = JSON.parse(fs.readFileSync(path.join(root, 'data/professions.v6.json'), 'utf8')).professions.map(p => p.id);
const progFields = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/programs.v6.json'), 'utf8')).programs.flatMap(p => p.f || []));
const okOI = v => Array.isArray(v) && v.length === 6 && v.every(x => typeof x === 'number' && x >= 1 && x <= 7);
test('every profession profile is a known profession with a valid O*NET code and six values', () => {
  for (const [id, row] of Object.entries(C.prof)) {
    assert.ok(profs.includes(id), 'unknown profession ' + id);
    assert.match(row[0], /^\d\d-\d{4}\.\d\d$/, 'bad SOC for ' + id);
    assert.ok(okOI(row.slice(1)), 'bad values for ' + id);
  }
  assert.ok(Object.keys(C.prof).length >= 110);
});
test('every degree field links to a programme field and known professions', () => {
  for (const d of C.degrees) {
    assert.ok(d.he && d.en, 'names ' + d.id); assert.ok(progFields.has(d.field), 'field ' + d.field);
    assert.ok(okOI(d.oi), 'values ' + d.id); d.rel.forEach(r => assert.ok(profs.includes(r), 'rel ' + r));
  }
});
test('the compass is wired: script tags, asset lists and the page', () => {
  for (const f of ['index.html', 'indexH.html']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes('data/compass.v1.js'), f);
  for (const f of ['scripts/build-review.cjs', 'windows/server.cjs', 'service-worker.js']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes('data/compass.v1.js'), f);
  const tp = fs.readFileSync(path.join(root, 'tools-plus.js'), 'utf8');
  assert.ok(/function fieldQuiz\(\)/.test(tp) && /window\.TCCompass/.test(tp) && /CMP_ITEMS/.test(tp));
  assert.ok(/W\.__mpOpenProf = /.test(fs.readFileSync(path.join(root, 'catalogs-v6.js'), 'utf8')));
});
test('the chat saves stated facts and offers the next screen (chat-sync)', () => {
  global.window = {}; require(path.join(root, 'response-schema.js'));
  const props = window.MomentumResponseFormat.schema.properties;
  assert.ok(props.facts && props.actions, 'schema has facts and actions');
  assert.ok(JSON.stringify(window.MomentumResponseFormat).length <= 20000, 'the proxy passes schemas up to 20000 chars');
  for (const f of ['index.html', 'indexH.html']) {
    const s = fs.readFileSync(path.join(root, f), 'utf8'), a = s.slice(s.indexOf('function applyReply(out){'));
    assert.ok(s.includes('./chat-sync.js'), f + ' loads chat-sync');
    assert.ok(a.slice(0, a.indexOf('\n}\n')).includes('MomentumChatSync.after(out)'), f + ' applyReply calls the sync');
  }
  for (const f of ['scripts/build-review.cjs', 'windows/server.cjs', 'service-worker.js']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes('chat-sync.js'), f);
  global.window = {TCProfile: null}; delete require.cache[require.resolve(path.join(root, 'chat-sync.js'))];
  global.document = {documentElement: {lang: 'he'}}; require(path.join(root, 'chat-sync.js'));
  const C = window.MomentumChatSync;
  assert.deepStrictEqual(C.clean({bagrut: 'full', religion: 'x', bagrutAvg: 300, goals: ['study', 'hack'], dischargeMonth: '2026-13'}), {bagrut: 'full', goals: ['study']});
  assert.deepStrictEqual(C.cleanActions([{go: 'fieldquiz', label: 'ok'}, {go: 'evil'}, {go: 'fieldquiz'}, {go: 'cv'}, {go: 'matches'}]).map(x => x.go), ['fieldquiz', 'cv']);
});

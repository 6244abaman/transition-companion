'use strict';
// The one store (declutter brief §4): eleven invented people with data in the older keys are migrated
// into tc-store-v3 without losing their name, money figures, goals, CV or anything they marked done.
// A second load changes nothing, and a copy of the older keys is kept.
const {test} = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const STORE = path.join(__dirname, '..', 'app-store.js'), CANON = path.join(__dirname, '..', 'task-canon.js');

function fakeStorage() {
  let m = {};
  return {getItem: k => (Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; },
    key: i => Object.keys(m)[i], get length() { return Object.keys(m).length; }, clear: () => { m = {}; }, _keys: () => Object.keys(m).sort()};
}
function boot(storage) {
  global.localStorage = storage;
  delete require.cache[require.resolve(STORE)]; delete require.cache[require.resolve(CANON)];
  delete globalThis.TCStore; delete globalThis.TCTaskCanon;
  return require(STORE);
}
const prof = (name, address, service, extra) => Object.assign({me: {name, address}, service: Object.assign({status: 'discharged', type: 'combat', enlistDate: '2023-08-01', dischargeDate: '2025-09-01', monthsServed: null}, service),
  groups: {}, reserve: {status: 'no'}, home: {priorityArea: false}, education: {}, goals: {selected: []}, needs: {selected: []}, onboarding: {status: 'done'}, calc: {}}, extra || {});
const PEOPLE = {
  'noa-noncombat': {p: prof('נועה', 'f', {type: 'support'}, {goals: {selected: ['study', 'job']}}), plus: {afterChecks: ['bank', 'tax'], bnDone: ['arnona'], cv: {first: 'נועה', bullets: ['ניהול לוגיסטיקה']}}},
  'fighter': {p: prof('יוסי', 'm', {type: 'combat'}, {goals: {selected: ['big_trip']}}), plus: {guideChecks: ['w1a', 'w2b'], dlDone: ['grant'], moods: [{d: '2026-11-30', v: 4}]}},
  'neutral': {p: prof('אריאל', 'n', {type: 'support'}, {calc: {genderForCalc: 'm'}, goals: {selected: ['unsure']}}), plus: {afterChecks: ['health']}},
  'hesder': {p: prof('אליה', 'm', {type: 'combat', track: 'hesder'}, {goals: {selected: ['study']}}), plus: {schSaved: ['מלגת דוגמה']}},
  'lone': {p: prof('דני', 'm', {type: 'combat'}, {groups: {lone: true}, goals: {selected: ['own_place']}}), plus: {afterChecks: ['bank', 'bank5y', 'deposit'], planTasks: [{key: 'k1', title: 'לבדוק דירות', done: false}]}},
  'reservist': {p: prof('מאיה', 'f', {type: 'combat'}, {reserve: {status: 'yes_combat'}, goals: {selected: ['job']}}), plus: {afterChecks: ['reserves'], guideChecks: ['y1d']}},
  'national-service': {p: prof('שירה', 'f', {status: 'national_done', type: 'national'}, {goals: {selected: ['study']}}), plus: {bnDone: ['discharge_grant'], cv: {first: 'שירה', bullets: []}}},
  'pre-discharge': {p: prof('עומר', 'm', {status: 'serving', expectedDischarge: '2027-03-01', dischargeDate: ''}, {goals: {selected: ['study']}}), plus: {theme: 'dark'}},
  'five-years-after': {p: prof('רון', 'm', {type: 'combat', dischargeDate: '2021-08-01', enlistDate: '2018-08-01'}, {goals: {selected: ['money_order']}}), plus: {afterChecks: ['bank5y'], bnDone: ['deposit_after_5y']}},
  'keva': {p: prof('טל', 'f', {status: 'keva_serving', type: 'support'}, {goals: {selected: ['job']}}), plus: {textSize: 'large', highContrast: true}},
  'empty': {p: null, plus: null}
};
const canonCount = plus => {
  const C = require(CANON), seen = new Set();
  [['after', 'afterChecks'], ['guide', 'guideChecks'], ['bn', 'bnDone'], ['dl', 'dlDone']].forEach(([ns, f]) => ((plus || {})[f] || []).forEach(id => seen.add(C.canon(ns, id))));
  return seen.size;
};

for (const [who, x] of Object.entries(PEOPLE)) {
  test('migration keeps everything for ' + who, () => {
    const ls = fakeStorage();
    if (x.p) ls.setItem('tc-profile-v2', JSON.stringify(x.p));
    if (x.plus) ls.setItem('momentum-companion-plus-v1', JSON.stringify(Object.assign({name: 'old copy', service: 'other', monthsServed: 30}, x.plus)));
    if (x.p) ls.setItem('momentum-soldier-journey-v1', JSON.stringify({schema: 'momentum-soldier-journey', version: 1, goals: (x.p.goals.selected || []).map(g => ({id: 'signup-goal-' + g, key: g, title: g})), actions: [], education: [], cvs: [], skills: [], lifeSkills: [], manualSkills: [], links: [], privacy: {shareWithAI: false}, meta: {}}));
    const before = {};
    ls._keys().forEach(k => { before[k] = ls.getItem(k); });
    const S = boot(ls);
    if (!x.p && !x.plus) { assert.equal(ls.getItem('tc-store-v3'), null, 'nothing to migrate: nothing written'); return; }
    // the older keys are gone, the store and a 60-day copy are there
    assert.ok(ls.getItem('tc-store-v3'));
    const backup = JSON.parse(ls.getItem('tc-legacy-backup-v1'));
    Object.keys(before).forEach(k => assert.equal(backup.keys[k], before[k], 'the copy keeps ' + k));
    assert.equal(ls.getItem('momentum-companion-plus-v1'), null);
    // the same person
    const P = JSON.parse(S.ls.getItem('momentum-companion-plus-v1'));
    const profile = JSON.parse(S.ls.getItem('tc-profile-v2'));
    assert.equal(profile.me.name, x.p.me.name);
    assert.equal(P.name, x.p.me.name, 'the Home copy follows the profile, not the stale older copy');
    assert.equal(P.service, x.p.service.type || '');
    assert.deepEqual(profile.goals.selected, x.p.goals.selected);
    const J = JSON.parse(S.ls.getItem('momentum-soldier-journey-v1'));
    assert.deepEqual(J.goals.map(g => g.key), x.p.goals.selected);
    if (x.plus && x.plus.cv) assert.deepEqual(P.cv, x.plus.cv);
    if (x.plus && x.plus.schSaved) assert.deepEqual(P.schSaved, x.plus.schSaved);
    if (x.plus && x.plus.planTasks) assert.deepEqual(P.planTasks, x.plus.planTasks);
    if (x.plus && x.plus.theme) assert.equal(P.theme, x.plus.theme);
    // nothing marked done is lost (the same task in two lists counts once)
    assert.ok(S.select.taskStats().done >= canonCount(x.plus), 'done tasks kept');
    // a second load changes nothing
    const after1 = ls.getItem('tc-store-v3');
    const S2 = boot(ls);
    assert.equal(S2.migration().keys.length, 0);
    assert.equal(ls.getItem('tc-store-v3'), after1);
  });
}

test('a task marked in one list is marked in every list, and undone everywhere', () => {
  const ls = fakeStorage(); ls.setItem('tc-profile-v2', JSON.stringify(prof('נועה', 'f', {})));
  const S = boot(ls);
  const P = JSON.parse(S.ls.getItem('momentum-companion-plus-v1'));
  P.bnDone = ['arnona']; S.ls.setItem('momentum-companion-plus-v1', JSON.stringify(P));
  let Q = JSON.parse(S.ls.getItem('momentum-companion-plus-v1'));
  assert.ok(Q.afterChecks.includes('arnona') && Q.guideChecks.includes('w3b') && Q.dlDone.includes('arnona'));
  Q.afterChecks = Q.afterChecks.filter(x => x !== 'arnona'); S.ls.setItem('momentum-companion-plus-v1', JSON.stringify(Q));
  Q = JSON.parse(S.ls.getItem('momentum-companion-plus-v1'));
  assert.ok(!Q.bnDone.includes('arnona') && !Q.guideChecks.includes('w3b'));
});

test('two pages writing at once keep both changes (bug P2)', () => {
  const ls = fakeStorage(); ls.setItem('tc-profile-v2', JSON.stringify(prof('נועה', 'f', {})));
  const A = boot(ls);
  const pa = JSON.parse(A.ls.getItem('momentum-companion-plus-v1'));
  const B = boot(ls);                       // a second tab: its own copy of the store module
  const pb = JSON.parse(B.ls.getItem('momentum-companion-plus-v1'));
  pb.cv = {bullets: ['from the skills page']}; B.ls.setItem('momentum-companion-plus-v1', JSON.stringify(pb));
  pa.moods = [{d: '2026-12-02', v: 5}]; A.ls.setItem('momentum-companion-plus-v1', JSON.stringify(pa));
  const C = boot(ls), pc = JSON.parse(C.ls.getItem('momentum-companion-plus-v1'));
  assert.deepEqual(pc.cv, {bullets: ['from the skills page']});
  assert.equal(pc.moods.length, 1);
});

test('months typed into the money calculator survive a later profile write (bug P1)', () => {
  const ls = fakeStorage(); ls.setItem('tc-profile-v2', JSON.stringify(prof('נועה', 'f', {monthsServed: 30})));
  const S = boot(ls);
  const P = JSON.parse(S.ls.getItem('momentum-companion-plus-v1')), pr = JSON.parse(S.ls.getItem('tc-profile-v2'));
  P.monthsServed = 20; P.service = 'support'; S.ls.setItem('momentum-companion-plus-v1', JSON.stringify(P));
  pr.me.name = 'נועה כהן'; S.ls.setItem('tc-profile-v2', JSON.stringify(pr));
  const Q = JSON.parse(S.ls.getItem('momentum-companion-plus-v1'));
  assert.equal(Q.monthsServed, 20); assert.equal(Q.service, 'support'); assert.equal(Q.name, 'נועה כהן');
});

test('an older backup restored later is absorbed into the store', () => {
  const ls = fakeStorage(); ls.setItem('tc-profile-v2', JSON.stringify(prof('נועה', 'f', {})));
  boot(ls);
  ls.setItem('momentum-companion-plus-v1', JSON.stringify({afterChecks: ['docs'], name: 'נועה'}));
  const S = boot(ls);
  assert.equal(ls.getItem('momentum-companion-plus-v1'), null);
  assert.ok(JSON.parse(S.ls.getItem('momentum-companion-plus-v1')).afterChecks.includes('docs'));
});

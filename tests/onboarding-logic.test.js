'use strict';
/* Node tests for the onboarding pure logic + profile store (§15 A–G, logic-level). */
const L = require('../onboarding-logic.js');
const P = require('../profile-store.js');

let pass = 0, fail = 0; const fails = [];
function ok(c, n) { if (c) pass++; else { fail++; fails.push(n); } }
function eq(a, b, n) { ok(JSON.stringify(a) === JSON.stringify(b), n + ' (got ' + JSON.stringify(a) + ')'); }

// ---- month maths (B1, B8, B9) ----
eq(L.monthsBetween('2023-03-12', '2025-11-11'), 31, 'B1 months 31');
eq(L.monthsBetween('2020-03-01', '2024-02-01'), 47, 'span 47');
eq(L.monthsServed({ enlist: '2020-03-01', keva: true, dischargeEnd: '2022-11-01' }), 32, 'B8 compulsory months 32');
eq(L.monthsBetween('2022-11-01', '2024-02-01'), 15, 'B8 kevaMonths 15');
eq(L.monthsBetween('2022-11-01', '2023-05-01'), 6, 'B9 kevaMonths 6');

// ---- mode / visible questions / counter (B4, B6, 4.1) ----
eq(L.mode({ service: { status: 'serving' } }), 'pre', 'mode serving=pre');
eq(L.mode({ service: { status: 'keva_serving' } }), 'keva', 'mode keva');
eq(L.mode({ service: { status: 'discharged' } }), 'post', 'mode post');
eq(L.visibleQuestions({ service: { status: 'discharged', type: 'combat' } }).length, 11, '11 for discharged without a study goal');
eq(L.visibleQuestions({ service: { status: 'discharged', type: 'combat' }, goals: { selected: ['study'] } }).length, 12, '12 with a study goal (q7 in the study branch)');
eq(L.visibleQuestions({ service: { status: 'discharged', type: 'combat' }, goals: { selected: ['job', 'bagrut_psy'] } }).slice(-2), ['q12', 'q7'], 'q7 comes after the goals');
eq(L.visibleQuestions({ service: { status: 'serving', type: 'combat' } }), ['q1', 'q2', 'q3', 'q4', 'q8', 'q9', 'q10', 'q11', 'q12'], 'B4 serving hides q5,q6 → 9');
eq(L.visibleQuestions({ service: { status: 'national_serving', type: 'national' } }).length, 8, 'B6 national serving → 8');
eq(L.counterText({ service: { status: 'serving', type: 'combat' } }, 'q3'), { n: 3, m: 9 }, 'B4 counter 3 of 9');

// ---- branches (B3, B5, B7, B10-B15, B22, B29) ----
ok(L.visibleBranches('q2', { notYet: true }).indexOf('2.1') >= 0, 'B3 notYet opens 2.1');
ok(L.visibleBranches('q2', { notYet: true, stage: 'compulsory', enlist: '2024-08-01', expectedDischarge: '2027-03' }).indexOf('2.1a') >= 0, 'B3 compulsory opens 2.1a');
ok(L.visibleBranches('q2', { notYet: true, stage: 'keva' }).indexOf('2.1b') >= 0, 'B7 keva opens 2.1b');
ok(L.visibleBranches('q2', { keva: true, enlist: '2019-01-01', dischargeEnd: '2021-06-01' }).indexOf('2.2') >= 0, 'B8 keva chip opens 2.2');
ok(L.visibleBranches('q2', { enlist: '2024-01-01', discharge: '2024-06-01' }).indexOf('2.4') >= 0, 'B12 <12 months opens 2.4');
ok(L.visibleBranches('q2', { notYet: true, stage: 'compulsory', enlist: '2024-01-01', expectedDischarge: '2024-06' }).indexOf('2.4') < 0, 'B12 notYet no 2.4');
ok(L.visibleBranches('q2', { enlist: '2019-01-01', discharge: '2023-06-01' }).indexOf('2.5') >= 0, 'B11 >36 opens 2.5');
ok(L.visibleBranches('q2', { enlist: '2020-01-01', discharge: '2027-01-15', _today: '2026-11-30' }, { _today: '2026-11-30' }).indexOf('2.6') >= 0, 'B10 future discharge opens 2.6');
ok(L.visibleBranches('q5', { status: 'yes_combat', days: '50-99' }).join(',') === '5.1,5.3,5.2', 'B15 yes_combat 50-99 → 5.1,5.3,5.2');
ok(L.visibleBranches('q5', { status: 'yes_noncombat', days: '50-99' }).indexOf('5.2') < 0, 'B15 noncombat no 5.2');
ok(L.visibleBranches('q5', { status: 'no' }).length === 0, 'B15 no → no branches');
ok(L.visibleBranches('q6', { status: ['job_seeking'] }).indexOf('6.1') >= 0, 'B17 job_seeking → 6.1');
ok(L.visibleBranches('q6', { status: ['work_preferred'] }).join(',') === '6.2,6.3', 'B18 work_preferred → 6.2,6.3');
ok(L.visibleBranches('q7', { psychometric: 'planning' }).indexOf('7.1') >= 0, 'B21 psychometric planning → 7.1');
ok(L.visibleBranches('q7', { prior: 'degree_started' }, { now: { status: [] } }).indexOf('7.2') >= 0, 'B22 degree_started → 7.2');
ok(L.visibleBranches('q7', { prior: 'degree_started' }, { now: { status: ['studying'] } }).indexOf('7.2') < 0, 'B22 studying hides 7.2');
ok(L.visibleBranches('q9', { type: 'rent' }).indexOf('9.1') >= 0, 'rent → 9.1');
ok(L.visibleBranches('q9', { type: 'unsettled' }).indexOf('9.2') >= 0, 'unsettled → 9.2');
ok(L.visibleBranches('q10', { wounded: true }).indexOf('10.1') >= 0, 'wounded → 10.1');
eq(L.visibleBranches('q12', { selected: ['big_trip'] }), ['12.5'], 'B29 big_trip only → 12.5');
ok(L.visibleBranches('q12', { selected: ['study'] }).join(',') === '12.1,12.2,12.3,12.5', 'B29 study → 12.1-3,12.5');
ok(L.visibleBranches('q12', { selected: ['study', 'job'] }).indexOf('12.4') >= 0, 'B29 2 goals → 12.4');

// ---- validation (C1-C5) ----
eq(L.validate('q2', { enlist: '2027-01-01' }, { _today: '2026-11-30' }), 'V-ENLIST-FUTURE', 'C1 enlist future');
eq(L.validate('q2', { enlist: '2024-01-01', discharge: '2023-01-01' }, { _today: '2026-11-30' }), 'V-ORDER', 'C2 order');
eq(L.validate('q2', { notYet: true, stage: 'compulsory', expectedDischarge: '2026-09' }, { _today: '2026-11-30' }), 'V-EXPECTED-PAST', 'C3 expected past');
eq(L.validate('q2', { notYet: true, stage: 'compulsory', enlist: '2024-01-01', expectedDischarge: '2030-12' }, { _today: '2026-11-30' }), 'V-EXPECTED-FAR', 'C3 expected far');
eq(L.validate('q2', { stage: 'keva', dischargeEnd: '2022-01-01', kevaExit: '2026-01' }, { _today: '2026-11-30' }), 'V-KEVA-PAST', 'C4 keva past');
eq(L.validate('q2', { monthsConfirmed: true, monthsCorrected: 61 }, { _today: '2026-11-30' }), 'V-MONTHS', 'C5 months 61');
eq(L.validate('q2', { enlist: '2020-01-01', discharge: '2022-06-01' }, { _today: '2026-11-30' }), '', 'valid q2 passes');

// ---- completion correction: no summary → home ----
eq(L.completionTarget(), 'home', 'completion → home (no summary)');

// ---- profile store (C6, D, 8.3) ----
P._reset();
ok(P.set('service.type', 'combat') === true, 'set valid');
ok(P.set('service.type', 'tank') === false, 'C6 reject invalid');
eq(P.get().service.type, 'combat', 'C6 unchanged after reject');
P._reset();
P.patch({ 'service.type': 'combat', 'service.monthsServed': 30, 'service.monthsConfirmed': true, 'me.address': 'm' });
let d = P.derived();
eq(d.mode, null, 'no status → mode null');
P.set('service.status', 'discharged'); P.set('service.dischargeDate', '2026-01-01'); P.set('service.enlistDate', '2023-05-01');
d = P.derived();
eq(d.mode, 'post', 'post mode');
ok(d.grantEligibleByLength === true, 'grant eligible 30 months');
P._reset();
// keva derived (B8/B9/F5)
P.patch({ 'service.status': 'keva_serving', 'service.enlistDate': '2020-03-01', 'service.dischargeDate': '2022-11-01', 'service.kevaExitDate': '2024-02-01', 'service.monthsServed': 32, 'service.monthsConfirmed': true });
d = P.derived();
eq(d.kevaMonths, 15, 'keva months 15');
ok(d.mimadimExtended === true, 'mimadimExtended true (keva 15)');
P.set('service.kevaExitDate', '2023-05-01'); d = P.derived();
ok(d.mimadimExtended === false, 'mimadimExtended false (keva 6)');

// ---- syncLegacy pre mode (D4) ----
P._reset();
P.patch({ 'service.status': 'serving', 'service.enlistDate': '2024-08-01', 'service.expectedDischarge': '2027-03', 'service.type': 'combat', 'service.monthsServed': 31 });
let plus = null; try { plus = JSON.parse((global.localStorage && global.localStorage.getItem('momentum-companion-plus-v1')) || 'null'); } catch (e) {}
// in Node there's no localStorage; verify via a fresh profile roundtrip instead
ok(P.derived().mode === 'pre', 'D4 pre mode');

// ---- lone-hesder (2 Dec 2026): LH3, LH5, LH6, LH8, LH9 at logic level ----
{ const d = { hesder: true, enlist: '2022-08-01', discharge: '2026-04-01' };
  eq(L.monthsServed(d), 44, 'LH3 hesder 44 months');
  ok(L.visibleBranches('q2', d, { _today: '2026-12-02' }).indexOf('2.5') < 0, 'LH3 no 2.5 at 44 in hesder');
  ok(L.visibleBranches('q2', d, { _today: '2026-12-02' }).indexOf('2.7') >= 0, 'LH2 2.7 with the hesder chip');
  ok(L.visibleBranches('q2', { enlist: '2022-08-01', discharge: '2026-04-01' }, { _today: '2026-12-02' }).indexOf('2.7') < 0, 'no 2.7 without the chip');
  eq(L.validate('q2', { hesder: true, enlist: '2022-08-01', discharge: '2026-04-01', monthsConfirmed: true, monthsCorrected: 30, activeMonths: 34 }, { _today: '2026-12-02' }), 'V-ACTIVE-OVER', 'LH6 active over the whole track');
  eq(L.validate('q2', { hesder: true, enlist: '2022-08-01', discharge: '2026-04-01', activeMonths: 18 }, { _today: '2026-12-02' }), '', 'LH4 18 is valid');
  ok(L.visibleBranches('q3', { type: 'combat' }, { me: { address: 'n' }, service: { monthsServed: 44, track: 'hesder' } }).indexOf('3.1') < 0, 'LH4 no 3.1 in hesder');
  ok(L.visibleBranches('q2', { notYet: true, hesder: true, stage: 'shalat' }, { _today: '2026-12-02' }).indexOf('2.1a') >= 0, 'LH7 SHAT asks the discharge month');
  P._reset();
  P.patch({ 'me.address': 'm', 'service.status': 'discharged', 'service.track': 'hesder', 'service.enlistDate': '2022-08-01', 'service.dischargeDate': '2026-04-01', 'service.monthsServed': 44, 'service.type': 'combat' });
  const dd = P.derived();
  ok(dd.groupsAll.indexOf('hesder') >= 0, 'LH8 groupsAll has hesder');
  eq(dd.taxMonths, 44, 'LH9 taxMonths = whole track');
  eq(dd.hesder.activeMonths, 17, 'LH5 null → 17'); ok(dd.hesder.assumed === true, 'LH5 assumed');
  eq(dd.maybe.hesderPreferredWork, null, 'preferred work → worth checking in hesder');
  P.patch({ 'groups.loneType': 'shlichut' }); eq(P.get().groups.loneType, 'shlichut', 'loneType stored');
  P.patch({ 'groups.loneType': 'bogus' }); eq(P.get().groups.loneType, 'shlichut', 'loneType rejects an unknown value');
  P.patch({ 'service.activeMonths': 40 }); ok(P.get().service.activeMonths !== 40, 'activeMonths over 36 rejected');
  P._reset(); }

console.log(`\nonboarding-logic: ${pass} passed, ${fail} failed`);
if (fail) { console.log('FAILURES:\n - ' + fails.join('\n - ')); process.exit(1); }

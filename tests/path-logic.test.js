'use strict';
const assert = require('node:assert');
const { test } = require('node:test');
const L = require('../path-logic.js');
const copy = require('../path-copy.he.js');

const TODAY = '2026-01-01';

test('branch flags read the situation answers', () => {
  assert.deepEqual(L.flags('degree', { bagrut: 'no', psychometric: 'no' }), { noBagrut: true, noPsycho: true, needTraining: false, hasDebt: false });
  assert.deepEqual(L.flags('degree', { bagrut: 'yes', psychometric: 'yes' }), { noBagrut: false, noPsycho: false, needTraining: false, hasDebt: false });
  assert.equal(L.flags('degree', { bagrut: 'partial' }).noBagrut, true);
  assert.equal(L.flags('job', { training: 'yes' }).needTraining, true);
  assert.equal(L.flags('money', { debt: 'yes' }).hasDebt, true);
});

test('degree without psychometric/bagrut adds those steps; with them, it omits them', () => {
  const without = L.visibleSteps('degree', { bagrut: 'no', psychometric: 'no' }, copy).map(s => s.key);
  assert.ok(without.includes('psychoReg') && without.includes('psychoExam') && without.includes('bagrut'));
  const withBoth = L.visibleSteps('degree', { bagrut: 'yes', psychometric: 'yes' }, copy).map(s => s.key);
  assert.ok(!withBoth.includes('psychoReg') && !withBoth.includes('psychoExam') && !withBoth.includes('bagrut'));
});

test('milestones are dated within [today, target] and sorted ascending', () => {
  const target = '2026-10-01';
  const ms = L.buildMilestones('degree', { bagrut: 'yes', psychometric: 'no' }, TODAY, target, copy);
  assert.ok(ms.length > 0);
  for (const m of ms) { assert.ok(m.date >= TODAY && m.date <= target, m.key + ' in range'); }
  for (let i = 1; i < ms.length; i++) { assert.ok(ms[i].date >= ms[i - 1].date, 'sorted'); }
  // the goal step sits on the target date
  assert.equal(ms[ms.length - 1].date, target);
  assert.equal(ms[ms.length - 1].key, 'start');
});

test('backward planning scales to the available time', () => {
  const near = L.buildMilestones('travel', {}, TODAY, '2026-03-01', copy);
  const far = L.buildMilestones('travel', {}, TODAY, '2027-01-01', copy);
  const nearBooking = near.find(m => m.key === 'booking').date;
  const farBooking = far.find(m => m.key === 'booking').date;
  assert.ok(farBooking > nearBooking, 'same step lands later when there is more time');
  // both keep booking before departure
  assert.ok(nearBooking <= near.find(m => m.key === 'depart').date);
});

test('placeDate clamps the fraction', () => {
  assert.equal(L.placeDate('2026-01-01', '2026-01-11', 0), '2026-01-01');
  assert.equal(L.placeDate('2026-01-01', '2026-01-11', 1), '2026-01-11');
  assert.equal(L.placeDate('2026-01-01', '2026-01-11', 0.5), '2026-01-06');
});

test('buildPath warns when the timeframe is shorter than recommended', () => {
  const tight = L.buildPath({ type: 'degree', today: TODAY, targetDate: '2026-03-01', answers: {}, obstacle: 'money' }, copy);
  assert.equal(tight.warning, 'short');
  assert.ok(tight.planLine.length > 0, 'if-then plan line from the obstacle');
  const roomy = L.buildPath({ type: 'degree', today: TODAY, targetDate: '2027-01-01', answers: {}, obstacle: 'time' }, copy);
  assert.equal(roomy.warning, '');
});

test('progress and nextMilestone', () => {
  const p = L.buildPath({ type: 'money', today: TODAY, targetDate: '2026-07-01', answers: { debt: 'no' }, obstacle: 'know' }, copy);
  assert.equal(L.progress(p).done, 0);
  p.milestones[0].done = true;
  assert.equal(L.progress(p).done, 1);
  assert.equal(L.nextMilestone(p).key, p.milestones[1].key);
});

test('monthsBetween', () => {
  assert.equal(L.monthsBetween('2026-01-01', '2026-07-01'), 6);
  assert.equal(L.monthsBetween('2026-01-15', '2026-02-10'), 0);
  assert.equal(L.monthsBetween('2026-01-01', '2027-01-01'), 12);
});

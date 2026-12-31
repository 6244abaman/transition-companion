'use strict';
const assert = require('node:assert');
const { test } = require('node:test');
const L = require('../path-logic.js');
const copy = require('../path-copy.he.js');

const TODAY = '2026-01-01';

test('branch flags read the situation answers', () => {
  assert.deepEqual(L.flags('degree', { bagrut: 'no', psychometric: 'no' }), { noBagrut: true, noPsycho: true, needTraining: false, hasDebt: false });
  assert.equal(L.flags('degree', { bagrut: 'partial' }).noBagrut, true);
  assert.equal(L.flags('job', { training: 'yes' }).needTraining, true);
  assert.equal(L.flags('money', { debt: 'yes' }).hasDebt, true);
});

test('branches change the number of steps and the base weeks', () => {
  const ready = L.baseWeeks('degree', { bagrut: 'yes', psychometric: 'yes' }, copy);
  const notReady = L.baseWeeks('degree', { bagrut: 'no', psychometric: 'no' }, copy);
  assert.ok(notReady > ready, 'more prep work = longer route');
  const steps = L.visibleSteps('degree', { bagrut: 'no', psychometric: 'no' }, copy).map(s => s.key);
  assert.ok(steps.includes('psychoExam') && steps.includes('bagrut'));
});

test('the app recommends a longer time for a relaxed pace than a focused one', () => {
  const relaxed = L.recommendWeeks('job', {}, 'relaxed', copy);
  const normal = L.recommendWeeks('job', {}, 'normal', copy);
  const focused = L.recommendWeeks('job', {}, 'focused', copy);
  assert.ok(relaxed > normal && normal > focused, 'pace scales the estimate');
});

test('milestones are laid end to end, dated after today and ascending', () => {
  const p = L.buildPath({ type: 'degree', today: TODAY, answers: { bagrut: 'yes', psychometric: 'no' }, pace: 'normal', obstacle: 'time' }, copy);
  assert.ok(p.milestones.length > 0);
  for (const m of p.milestones) assert.ok(m.date > TODAY, m.key + ' after today');
  for (let i = 1; i < p.milestones.length; i++) assert.ok(p.milestones[i].date >= p.milestones[i - 1].date, 'sorted');
  // target equals the last milestone (the goal)
  assert.equal(p.targetDate, p.milestones[p.milestones.length - 1].date);
  assert.equal(p.milestones[p.milestones.length - 1].key, 'start');
});

test('no deadline → the engine proposes the target date itself', () => {
  const p = L.buildPath({ type: 'money', today: TODAY, answers: { debt: 'no' }, pace: 'normal', obstacle: 'know' }, copy);
  assert.ok(L.weeksBetween(TODAY, p.targetDate) > 4, 'a real span is proposed');
  assert.ok(p.totalWeeks >= 1 && p.recommendedWeeks >= 1);
});

test('a tight deadline compresses the plan and warns', () => {
  const base = L.baseWeeks('degree', { bagrut: 'no', psychometric: 'no' }, copy); // long
  const soon = L.addWeeks(TODAY, Math.round(base * 0.3)); // far less time than needed
  const p = L.buildPath({ type: 'degree', today: TODAY, answers: { bagrut: 'no', psychometric: 'no' }, pace: 'normal', obstacle: 'time', deadline: soon }, copy);
  assert.equal(p.warning, 'tight');
  for (const m of p.milestones) assert.ok(m.date <= soon || m.key === 'start', 'steps fit before the deadline-ish');
});

test('milestones carry the in-app action and official link', () => {
  const p = L.buildPath({ type: 'job', today: TODAY, answers: {}, pace: 'normal', obstacle: 'know' }, copy);
  const cv = p.milestones.find(m => m.key === 'cv');
  assert.equal(cv.go, 'cv', 'cv step opens the CV builder');
  const pref = p.milestones.find(m => m.key === 'preferred');
  assert.ok(pref.url && pref.url.length, 'preferred-work step has an official link');
});

test('combineJourney weaves degree + trip: psychometric before the trip, studies snap to October', () => {
  const degree = L.buildPath({ type: 'degree', today: TODAY, answers: { bagrut: 'yes', psychometric: 'no' }, pace: 'normal', obstacle: 'time' }, copy);
  degree.id = 'p-degree';
  const travel = L.buildPath({ type: 'travel', today: TODAY, answers: {}, pace: 'normal', obstacle: 'money' }, copy);
  travel.id = 'p-travel';
  const cj = L.combineJourney([degree, travel], TODAY, copy);
  assert.ok(cj && cj.milestones.length, 'combined journey built');
  // every milestone tagged with its goal + source path
  for (const m of cj.milestones) { assert.ok(m.goalType && m.pathId, 'tagged'); }
  const psychoExam = cj.milestones.find(m => m.key === 'psychoExam');
  const depart = cj.milestones.find(m => m.key === 'depart');
  const start = cj.milestones.find(m => m.key === 'start' && m.goalType === 'degree');
  assert.ok(psychoExam && depart && start);
  assert.ok(psychoExam.date < depart.date, 'psychometric exam comes before the trip departs');
  assert.ok(depart.date < start.date, 'the trip ends before studies start');
  assert.ok(start.date.slice(5, 7) === '10', 'studies start snaps to October: ' + start.date);
  // sorted ascending
  for (let i = 1; i < cj.milestones.length; i++) assert.ok(cj.milestones[i].date >= cj.milestones[i - 1].date);
  assert.ok(cj.insights.length >= 1, 'insights produced');
});

test('combineJourney needs at least two goals', () => {
  const one = L.buildPath({ type: 'job', today: TODAY, answers: {}, pace: 'normal', obstacle: 'know' }, copy); one.id = 'x';
  assert.equal(L.combineJourney([one], TODAY, copy), null);
});

test('progress and nextMilestone', () => {
  const p = L.buildPath({ type: 'travel', today: TODAY, answers: {}, pace: 'normal', obstacle: 'money' }, copy);
  assert.equal(L.progress(p).done, 0);
  p.milestones[0].done = true;
  assert.equal(L.progress(p).done, 1);
  assert.equal(L.nextMilestone(p).key, p.milestones[1].key);
  assert.ok(p.planLine.length > 0);
});

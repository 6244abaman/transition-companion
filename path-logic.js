/* path-logic.js — pure engine for "המסלול שלי". No DOM, Node-testable.
 * Backward planning: each milestone sits at a fraction `at` (0..1) of the time
 * between today and the target date, so the same template scales to whatever
 * timeframe the soldier has. Branches add steps only when the answers call for
 * them (e.g. no psychometric yet). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TCPathLogic = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function toDate(s) { var p = String(s).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12, 0, 0)); }
  function toISO(d) { return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setUTCDate(x.getUTCDate() + n); return x; }
  function dayDiff(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }
  function monthsBetween(aISO, bISO) { if (!isDate(aISO) || !isDate(bISO)) return 0; var a = toDate(aISO), b = toDate(bISO); return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + (b.getUTCDate() >= a.getUTCDate() ? 0 : -1); }

  // which optional branches apply, from the situation answers
  function flags(type, answers) {
    var a = answers || {};
    return {
      noBagrut: type === 'degree' && (a.bagrut === 'no' || a.bagrut === 'partial'),
      noPsycho: type === 'degree' && a.psychometric === 'no',
      needTraining: type === 'job' && a.training === 'yes',
      hasDebt: type === 'money' && a.debt === 'yes'
    };
  }

  function template(type, copy) { return (copy && copy.templates && copy.templates[type]) || []; }

  // steps after branch filtering, in template order
  function visibleSteps(type, answers, copy) {
    var f = flags(type, answers);
    return template(type, copy).filter(function (m) { return !m.branch || f[m.branch]; });
  }

  // place one milestone's date from its fraction of the available span
  function placeDate(startISO, targetISO, at) {
    var start = toDate(startISO), target = toDate(targetISO);
    var span = dayDiff(start, target); if (span < 1) span = 1;
    var d = addDays(start, Math.round(Math.max(0, Math.min(1, at)) * span));
    if (d < start) d = start; if (d > target) d = target;
    return toISO(d);
  }

  var RECOMMENDED_MONTHS = { degree: 6, business: 4, marriage: 4, travel: 3, job: 3, money: 3 };

  // the full ordered milestone list with real dates
  function buildMilestones(type, answers, startISO, targetISO, copy) {
    if (!isDate(startISO) || !isDate(targetISO)) return [];
    return visibleSteps(type, answers, copy).map(function (m) {
      return { key: m.key, title: m.title, detail: m.detail, domain: m.domain || 'life',
        url: m.url || '', at: m.at, date: placeDate(startISO, targetISO, m.at), done: false };
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at - b.at); });
  }

  function planLine(obstacleId, copy) {
    var list = (copy && copy.obstacles) || [];
    var o = list.filter(function (x) { return x.id === obstacleId; })[0] || list[list.length - 1];
    return o ? o.ifThen : '';
  }

  function typeMeta(type, copy) { return ((copy && copy.types) || []).filter(function (t) { return t.id === type; })[0] || null; }

  // assemble a path; `today` and `targetISO` are yyyy-mm-dd
  function buildPath(opts, copy) {
    opts = opts || {};
    var type = opts.type, today = opts.today, target = opts.targetDate;
    var milestones = buildMilestones(type, opts.answers, today, target, copy);
    var span = monthsBetween(today, target);
    var warning = (isDate(today) && isDate(target) && span < (RECOMMENDED_MONTHS[type] || 3)) ? 'short' : '';
    return {
      type: type,
      targetDate: target,
      outcome: opts.outcome || '',
      obstacle: opts.obstacle || '',
      answers: opts.answers || {},
      planLine: planLine(opts.obstacle, copy),
      milestones: milestones,
      warning: warning
    };
  }

  // progress helpers used by the UI
  function progress(path) {
    var m = (path && path.milestones) || [];
    var done = m.filter(function (x) { return x.done; }).length;
    return { done: done, total: m.length, pct: m.length ? Math.round(done / m.length * 100) : 0 };
  }
  function nextMilestone(path) {
    var m = (path && path.milestones) || [];
    return m.filter(function (x) { return !x.done; })[0] || null;
  }

  return { flags: flags, visibleSteps: visibleSteps, placeDate: placeDate, buildMilestones: buildMilestones,
    buildPath: buildPath, planLine: planLine, typeMeta: typeMeta, monthsBetween: monthsBetween,
    progress: progress, nextMilestone: nextMilestone, RECOMMENDED_MONTHS: RECOMMENDED_MONTHS };
});

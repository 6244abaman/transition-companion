/* path-logic.js — pure engine for "המסלול שלי". No DOM, Node-testable.
 * Duration scheduling: every step has a realistic length in weeks; the engine
 * lays the steps end to end from today, so the APP proposes the total time and
 * a target date — the soldier never divides an arbitrary date. Pace scales all
 * lengths; an optional hard deadline compresses the plan to fit (and warns). */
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
  function addWeeks(iso, w) { return toISO(addDays(toDate(iso), Math.round(w * 7))); }
  function weeksBetween(aISO, bISO) { if (!isDate(aISO) || !isDate(bISO)) return 0; return (toDate(bISO).getTime() - toDate(aISO).getTime()) / (86400000 * 7); }
  function monthsBetween(aISO, bISO) { if (!isDate(aISO) || !isDate(bISO)) return 0; var a = toDate(aISO), b = toDate(bISO); return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + (b.getUTCDate() >= a.getUTCDate() ? 0 : -1); }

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
  function visibleSteps(type, answers, copy) {
    var f = flags(type, answers);
    return template(type, copy).filter(function (m) { return !m.branch || f[m.branch]; });
  }

  function paceFactor(pace, copy) {
    var list = (copy && copy.paces) || [];
    var p = list.filter(function (x) { return x.id === pace; })[0];
    return p ? p.factor : 1;
  }

  // base weeks (normal pace) = sum of the visible steps' lengths
  function baseWeeks(type, answers, copy) {
    return visibleSteps(type, answers, copy).reduce(function (s, m) { return s + (m.weeks || 0); }, 0);
  }
  // what the app recommends, at the chosen pace
  function recommendWeeks(type, answers, pace, copy) {
    return Math.max(1, Math.round(baseWeeks(type, answers, copy) * paceFactor(pace, copy)));
  }

  // lay the steps end to end; `scale` multiplies every length (pace or deadline fit)
  function schedule(type, answers, startISO, scale, copy) {
    var steps = visibleSteps(type, answers, copy), cum = 0, out = [];
    steps.forEach(function (m) {
      cum += (m.weeks || 0) * scale;
      out.push({ key: m.key, title: m.title, detail: m.detail, domain: m.domain || 'life',
        go: m.go || '', actionLabel: m.actionLabel || '', url: m.url || '',
        weeks: m.weeks || 0, date: addWeeks(startISO, cum), done: false });
    });
    return out;
  }

  function planLine(obstacleId, copy) {
    var list = (copy && copy.obstacles) || [];
    var o = list.filter(function (x) { return x.id === obstacleId; })[0] || list[list.length - 1];
    return o ? o.ifThen : '';
  }
  function typeMeta(type, copy) { return ((copy && copy.types) || []).filter(function (t) { return t.id === type; })[0] || null; }

  /* Build a path.
   * opts: { type, answers, obstacle, outcome, today, pace, deadline? }
   * - no deadline: target date = today + recommended time (at pace).
   * - deadline given: scale the plan to fit; if it has to compress a lot, warn. */
  function buildPath(opts, copy) {
    opts = opts || {};
    var type = opts.type, today = opts.today, pace = opts.pace || 'normal';
    var base = baseWeeks(type, opts.answers, copy);
    var scale = paceFactor(pace, copy), warning = '', target;

    if (isDate(opts.deadline) && isDate(today) && opts.deadline > today) {
      var avail = weeksBetween(today, opts.deadline);
      var fit = base > 0 ? avail / base : 1;
      if (fit < scale * 0.55) { warning = 'tight'; scale = Math.max(fit, base > 0 ? avail / base * 1 : 1); }
      else { scale = fit; }
      target = opts.deadline;
    } else {
      target = addWeeks(today, base * scale);
    }

    var milestones = schedule(type, opts.answers, today, scale, copy);
    if (milestones.length) target = milestones[milestones.length - 1].date;

    return {
      type: type, pace: pace, targetDate: target,
      recommendedWeeks: recommendWeeks(type, opts.answers, pace, copy),
      totalWeeks: Math.max(1, Math.round(base * scale)),
      outcome: opts.outcome || '', obstacle: opts.obstacle || '', answers: opts.answers || {},
      planLine: planLine(opts.obstacle, copy), milestones: milestones, warning: warning
    };
  }

  /* ---- integrated journey: weave several goals into one smart sequence ----
   * Grounded in how discharged soldiers actually sequence the post-army track:
   * sort money/work first, then the trip, then studies; studies anchor to the
   * October academic year; and when a degree and a trip are combined, the
   * psychometric prep is pulled BEFORE the trip so registration happens calmly
   * on return. */
  var PHASE = { rest: -1, money: 0, job: 1, license: 2, travel: 3, home: 3.2, business: 3.5, degree: 4, marriage: 4.5 };
  var DEGREE_PREP = ['explore', 'bagrut', 'psychoReg', 'psychoExam'];
  function nextOctober(iso) {
    if (!isDate(iso)) return iso;
    var d = toDate(iso), y = d.getUTCFullYear();
    var oct = Date.UTC(y, 9, 1, 12);
    if (d.getTime() > oct) oct = Date.UTC(y + 1, 9, 1, 12);
    return toISO(new Date(oct));
  }
  function combineJourney(paths, today, copy) {
    paths = (paths || []).filter(function (p) { return p && p.milestones && p.milestones.length; });
    if (paths.length < 2) return null;
    var hasDeg = paths.some(function (p) { return p.type === 'degree'; });
    var hasTrip = paths.some(function (p) { return p.type === 'travel'; });
    var segs = [];
    paths.forEach(function (p) {
      var label = (typeMeta(p.type, copy) || {}).label || p.type;
      if (p.type === 'degree' && hasTrip) {
        segs.push({ p: p, type: 'degree', label: label, phase: 1.5, keys: DEGREE_PREP, octSnap: false });
        segs.push({ p: p, type: 'degree', label: label, phase: 4, keys: null, excl: DEGREE_PREP, octSnap: true });
      } else {
        segs.push({ p: p, type: p.type, label: label, phase: (PHASE[p.type] != null ? PHASE[p.type] : 3), keys: null, octSnap: p.type === 'degree' });
      }
    });
    segs.sort(function (a, b) { return a.phase - b.phase; });
    var out = [], cursor = 0;
    segs.forEach(function (seg) {
      var ms = seg.p.milestones.filter(function (m) {
        if (seg.keys) return seg.keys.indexOf(m.key) >= 0;
        if (seg.excl) return seg.excl.indexOf(m.key) < 0;
        return true;
      });
      if (!ms.length) return;
      var sched = ms.map(function (m) { return { m: m, w: Math.max(0, weeksBetween(today, m.date)) }; });
      var minW = Math.min.apply(null, sched.map(function (s) { return s.w; }));
      sched.forEach(function (s) { s.abs = cursor + (s.w - minW); });
      if (seg.octSnap) {
        var last = sched[sched.length - 1];
        var shift = weeksBetween(addWeeks(today, last.abs), nextOctober(addWeeks(today, last.abs)));
        sched.forEach(function (s) { s.abs += shift; });
      }
      sched.forEach(function (s) {
        out.push({ key: s.m.key, title: s.m.title, detail: s.m.detail, domain: s.m.domain, go: s.m.go, actionLabel: s.m.actionLabel,
          url: s.m.url, done: s.m.done, date: addWeeks(today, s.abs), goalType: seg.type, goalLabel: seg.label, pathId: seg.p.id });
      });
      var span = Math.max.apply(null, sched.map(function (s) { return s.abs; })) - cursor;
      cursor = cursor + Math.max(2, span * 0.7);
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var ins = [], U = (copy && copy.ui) || {};
    if (hasDeg && hasTrip && U.insDegTrip) ins.push(U.insDegTrip);
    if (paths.some(function (p) { return p.type === 'money' || p.type === 'job'; }) &&
        paths.some(function (p) { return ['travel', 'marriage', 'business', 'degree'].indexOf(p.type) >= 0; }) && U.insMoneyFirst) ins.push(U.insMoneyFirst);
    if (U.insSequence) ins.push(U.insSequence);
    var target = out.length ? out[out.length - 1].date : today;
    return { milestones: out, insights: ins, targetDate: target, totalWeeks: Math.round(weeksBetween(today, target)) };
  }

  function progress(path) {
    var m = (path && path.milestones) || [];
    var done = m.filter(function (x) { return x.done; }).length;
    return { done: done, total: m.length, pct: m.length ? Math.round(done / m.length * 100) : 0 };
  }
  function nextMilestone(path) {
    var m = (path && path.milestones) || [];
    return m.filter(function (x) { return !x.done; })[0] || null;
  }

  return { flags: flags, visibleSteps: visibleSteps, baseWeeks: baseWeeks, recommendWeeks: recommendWeeks,
    paceFactor: paceFactor, schedule: schedule, buildPath: buildPath, planLine: planLine, typeMeta: typeMeta,
    monthsBetween: monthsBetween, weeksBetween: weeksBetween, addWeeks: addWeeks, progress: progress, nextMilestone: nextMilestone,
    combineJourney: combineJourney, nextOctober: nextOctober };
});

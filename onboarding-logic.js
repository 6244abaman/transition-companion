/*
 * onboarding-logic.js — window.TCOnboardingLogic: PURE functions, no DOM
 * (build-spec §6, §7, §10, §11). Branching, validation, month maths, visible
 * questions and the progress counter. Node-testable (module.exports).
 *
 * Lavi's correction (30.11.2026): there is NO summary screen after the last
 * question. completionTarget() returns 'home' — when the questionnaire ends,
 * the normal Home screen opens, already filled in and adapted to the person.
 */
(function (root) {
  'use strict';

  // owner (2 Dec 2026): the education question (bagrut, psychometric) is asked only in the study branch — after the goals, for whoever wants to study
  var ALL = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q8', 'q9', 'q10', 'q11', 'q12', 'q7'];
  var STUDY_GOALS = ['study', 'bagrut_psy'];
  var NATIONAL = ['national', 'civ_mid', 'civ_split'];
  var STILL_SERVING = ['serving', 'national_serving', 'keva_serving'];
  var SHORT_TITLES = { q1: 'שם', q2: 'תאריכי שירות', q3: 'סוג שירות', q4: 'תעודת שחרור', q5: 'מילואים', q6: 'מה עכשיו', q7: 'לימודים', q8: 'כתובת', q9: 'מגורים', q10: 'מצבים מיוחדים', q11: 'מה קשה', q12: 'מטרות' };

  function mode(p) {
    var s = p && p.service && p.service.status;
    if (s === 'serving' || s === 'national_serving') return 'pre';
    if (s === 'keva_serving') return 'keva';
    if (s === 'discharged' || s === 'national_done') return 'post';
    return null;
  }

  function visibleQuestions(p) {
    var hide = {};
    var type = p && p.service && p.service.type, status = p && p.service && p.service.status;
    if (NATIONAL.indexOf(type) >= 0 || status === 'national_serving') { hide.q4 = 1; hide.q5 = 1; } // no discharge-certificate colour and no reserve duty in national service (brief P1-20)
    if (STILL_SERVING.indexOf(status) >= 0) { hide.q5 = 1; hide.q6 = 1; }
    var goals = (p && p.goals && p.goals.selected) || [];
    if (!goals.some(function (g) { return STUDY_GOALS.indexOf(g) >= 0; })) hide.q7 = 1;
    return ALL.filter(function (id) { return !hide[id]; });
  }
  function counterText(p, id) { var v = visibleQuestions(p); return { n: v.indexOf(id) + 1, m: v.length }; }
  function shortTitle(id) { return SHORT_TITLES[id] || ''; }

  // ---- month maths (§7.2) ----
  function parseDate(s) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return null; return { y: +m[1], m: +m[2], d: m[3] ? +m[3] : null }; }
  function monthsBetween(a, b) {
    var pa = parseDate(a), pb = parseDate(b); if (!pa || !pb) return null;
    var n = (pb.y - pa.y) * 12 + (pb.m - pa.m);
    if (pa.d != null && pb.d != null && pb.d < pa.d) n -= 1;
    return n;
  }
  // months for a draft of q2 (d holds the screen's working values)
  function monthsServed(d) {
    if (d == null) return null;
    if (d.monthsConfirmed && d.monthsCorrected != null) return d.monthsCorrected;
    var start = d.enlist;
    var end = d.notYet ? d.expectedDischarge : (d.keva || d.stage === 'keva') ? d.dischargeEnd : d.discharge;
    return monthsBetween(start, end);
  }

  // ---- visible branches (§6.2) ----
  function isFuture(s, today) { var t = (today || todayISO()); return s && (s.length === 7 ? s + '-01' : s) > t; }
  function visibleBranches(id, d, p) {
    d = d || {}; p = p || {};
    var b = [];
    switch (id) {
      case 'q2': {
        if (d.notYet) {
          b.push('2.1');
          if (d.stage === 'compulsory' || d.stage === 'national' || d.stage === 'shalat') b.push('2.1a'); // lone-hesder: SHAT asks the same date
          if (d.stage === 'keva') b.push('2.1b');
        } else if (d.keva) b.push('2.2');
        var N = monthsServed(d);
        if (N != null) b.push('2.3');
        if (!d.notYet && N != null && N < 12) b.push('2.4');
        if (!d.notYet && !d.keva && N != null && N > (d.hesder ? 56 : 36)) b.push('2.5'); // lone-hesder: the track runs 44 or 56 months
        if (d.hesder) b.push('2.7'); // lone-hesder: active months in uniform
        if (!d.notYet && isFuture(d.discharge, p._today)) b.push('2.6');
        break;
      }
      case 'q3': if (p.me && p.me.address === 'n' && !(p.service && p.service.track === 'hesder') && (p.service && p.service.monthsServed || 0) > 22 && d.type) b.push('3.1'); break; // lone-hesder: hesder is calculated as a soldier
      case 'q4': if (p.service && p.service.status === 'serving') b.push('4.1'); break;
      case 'q5': if (/^yes_/.test(d.status || '')) { b.push('5.1', '5.3'); if (d.status === 'yes_combat' && ['30-49', '50-99', '100plus'].indexOf(d.days) >= 0) b.push('5.2'); } break;
      case 'q6': {
        var s = d.status || [];
        if (s.indexOf('job_seeking') >= 0) b.push('6.1');
        if (s.indexOf('work_preferred') >= 0) b.push('6.2');
        if (s.some(function (x) { return ['work_full', 'work_part', 'work_preferred'].indexOf(x) >= 0; })) b.push('6.3');
        if (s.indexOf('studying') >= 0) b.push('6.4');
        break;
      }
      case 'q7':
        if (d.psychometric === 'planning') b.push('7.1');
        if (d.prior === 'degree_started' && !((p.now && p.now.status || []).indexOf('studying') >= 0)) b.push('7.2');
        break;
      case 'q8':
        if (d.locality && d.localityMatch && d.localityMatch.priority) b.push('8.1');
        if (d.livesElsewhere) b.push('8.2');
        if (d.locality && !d.localityMatch) b.push('8.3');
        break;
      case 'q9': if (d.type === 'rent') b.push('9.1'); if (d.type === 'unsettled') b.push('9.2'); break;
      case 'q10': if (d.wounded) b.push('10.1'); break;
      case 'q12': {
        var g = d.selected || [];
        if (g.some(function (x) { return ['study', 'job', 'business'].indexOf(x) >= 0; })) b.push('12.1');
        if (g.indexOf('study') >= 0) b.push('12.2', '12.3');
        if (g.length >= 2) b.push('12.4');
        b.push('12.5');
        break;
      }
    }
    return b;
  }

  // ---- validation (§7.1, §5.15). Returns an error code or '' when valid. ----
  function validate(id, d, p) {
    d = d || {}; p = p || {}; var today = p._today || todayISO();
    if (id === 'q2') {
      if (d.enlist && after(d.enlist, today)) return 'V-ENLIST-FUTURE';
      if (d.enlist && before(d.enlist, '1980-01')) return 'V-ENLIST-OLD';
      if (!d.notYet && d.discharge && !after(d.discharge, d.enlist)) return 'V-ORDER';
      // a discharge date more than a month ahead belongs to "not discharged yet" (brief P1-7)
      if (!d.notYet && d.discharge && monthsBetween(today, d.discharge) > 1) return 'V-DISCHARGE-FUTURE';
      // over 5 years between enlistment and discharge is almost always a typo (career service has its own chip)
      if (!d.notYet && !d.keva && d.enlist && d.discharge && monthsBetween(d.enlist, d.discharge) > 60) return 'V-LONG';
      // lone-hesder: active months 1–36, and never more than the whole track
      if (d.hesder && d.activeMonths != null && d.activeMonths !== '') {
        if (!(d.activeMonths >= 1 && d.activeMonths <= 36)) return 'V-ACTIVE-RANGE';
        var Nall = monthsServed(d); if (Nall != null && d.activeMonths > Nall) return 'V-ACTIVE-OVER';
      }
      if (d.notYet && (d.stage === 'compulsory' || d.stage === 'national' || d.stage === 'shalat') && d.expectedDischarge) {
        if (before(d.expectedDischarge, monthFloor(today))) return 'V-EXPECTED-PAST';
        if (monthsBetween(today, d.expectedDischarge) > 40) return 'V-EXPECTED-FAR';
        if (d.enlist && !after(d.expectedDischarge, d.enlist)) return 'V-ORDER';
      }
      if ((d.keva || d.stage === 'keva') && d.dischargeEnd && d.enlist && !after(d.dischargeEnd, d.enlist)) return 'V-ORDER';
      if (d.keva && d.kevaExit && d.dischargeEnd && !after(d.kevaExit, d.dischargeEnd)) return 'V-KEVA-ORDER';
      if (d.stage === 'keva' && d.kevaExit) { if (before(d.kevaExit, monthFloor(today))) return 'V-KEVA-PAST'; if (d.dischargeEnd && !after(d.kevaExit, d.dischargeEnd)) return 'V-KEVA-ORDER'; }
      if (d.monthsConfirmed && d.monthsCorrected != null && (d.monthsCorrected < 1 || d.monthsCorrected > 60)) return 'V-MONTHS';
      // "next" with no dates at all says why the date matters; "skip" stays available (brief P1-7)
      if (!d.notYet && !d.enlist && !d.discharge && d.stage !== 'keva' && !d.monthsConfirmed) return 'V-DATE-NEEDED';
    }
    if (id === 'q6' && d.preferredStart && after(d.preferredStart, monthFloor(today))) return 'V-PREFERRED-START';
    if (id === 'q11' && (d.selected || []).length > 3) return 'V-MAX3';
    if (id === 'q12' && (d.fields || []).length > 3) return 'V-MAX3';
    return '';
  }

  // ---- the correction: no summary screen. When q12 is done, go Home. ----
  function completionTarget() { return 'home'; }

  // ---- small date helpers ----
  function todayISO() { try { return localYMD(); } catch (e) { return ''; } }
  function monthFloor(s) { return (s || '').slice(0, 7); }
  function after(a, b) { return norm(a) > norm(b); }
  function before(a, b) { return norm(a) < norm(b); }
  function norm(s) { s = String(s || ''); return s.length === 7 ? s + '-01' : s; }

  var API = {
    NATIONAL: NATIONAL, STILL_SERVING: STILL_SERVING,
    mode: mode, visibleQuestions: visibleQuestions, counterText: counterText, shortTitle: shortTitle,
    monthsBetween: monthsBetween, monthsServed: monthsServed,
    visibleBranches: visibleBranches, validate: validate, completionTarget: completionTarget
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.TCOnboardingLogic = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

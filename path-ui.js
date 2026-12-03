/* path-ui.js — "המסלול שלי". Factory registered in companion-plus.
 * pick a goal → short WOOP questionnaire → the app PROPOSES a duration and a
 * target date (pace-adjustable) → a dated roadmap where every step is a button
 * that opens the real tool it needs (CV builder, deposit planner, strengths
 * questionnaire, budget…). Multiple goals run side by side. Device-only. */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  /* One set of goals everywhere (owner, 2 Dec 2026: "the goals from the sign-up should be in My Path, all synced").
   * goals.selected in the profile is the one list: the sign-up (q12), the guidance tree and My Path all read and write it.
   * - every goal has its path in My Path, built at once from what the sign-up already knows (bagrut, psychometric,
   *   fields, what worries the person) — no second questionnaire needed; the questions in My Path only refine it;
   * - a path removed in My Path removes its goal; a path added there adds the goal;
   * - a goal removed anywhere removes its path, unless the person already started it (a step marked done):
   *   then the path stays and keeps its goal;
   * - "My journey" keeps one goal record per goal (added and removed the same way, while still untouched).
   * Everything stays on this phone. */
  var REVERSE = { degree: 'study', job: 'job', travel: 'big_trip', business: 'business', marriage: 'marriage', money: 'money_order', license: 'driving', home: 'own_place', rest: 'rest' };
  function goalCopy() { var en = false; try { en = document.documentElement.lang === 'en'; } catch (e) {} return (en && window.TCPathCopyEn) ? window.TCPathCopyEn : window.TCPathCopy; }
  function syncToday() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // what the guidance tree learned (kept with the app's display settings on this phone)
  function treeAnswers() { try { var P0 = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}'); return (P0.guided && P0.guided.answers) || {}; } catch (e) { return {}; } }
  function pathAnswers(type, p) {
    var a = {}; if (!p) return a;
    var t = treeAnswers();
    var e = p.education || {}, g = p.goals || {}, fields = (g.fields || []).filter(function (f) { return f && f !== 'unsure'; });
    if (type === 'degree') {
      if (e.bagrut === 'full') a.bagrut = 'yes'; else if (e.bagrut === 'partial') a.bagrut = 'partial'; else if (e.bagrut === 'none' || e.bagrut === 'no12') a.bagrut = 'no';
      if (e.psychometric === 'done') a.psychometric = 'yes'; else if (e.psychometric === 'planning' || e.psychometric === 'no') a.psychometric = 'no';
      if (g.studyField || fields.length || (t['study.field'] && t['study.field'] !== 'unsure')) a.direction = 'some';
      if (t['study.sure'] === 'sure') a.direction = 'yes';
    }
    if (type === 'job') {
      if (fields.length) a.direction = 'some';
      if (t['job.dir'] === 'yes' || t['job.dir'] === 'some') a.direction = t['job.dir'];
      if (((p.now && p.now.status) || []).indexOf('training') >= 0) a.training = 'yes';
    }
    return a;
  }
  function pathObstacle(p) {
    var n = (p && p.needs && p.needs.selected) || [];
    if (n.indexOf('money') >= 0) return 'money';
    if (n.indexOf('direction') >= 0 || n.indexOf('rights') >= 0 || n.indexOf('job') >= 0) return 'know';
    if (n.indexOf('mood') >= 0 || n.indexOf('lonely') >= 0) return 'motiv';
    return 'other';
  }
  function wantedTypes(goals, C) {
    var map = (C && C.onboardingGoalMap) || {}, known = ((C && C.types) || []).map(function (t) { return t.id; }), out = [];
    (goals || []).forEach(function (g) { var t = map[g]; if (t && known.indexOf(t) >= 0 && out.indexOf(t) < 0) out.push(t); });
    return out;
  }
  function startedPath(x) { return (x.milestones || []).some(function (m) { return m.done || (m.note && String(m.note).trim()); }); }   // a note counts as work started: it is never rebuilt away
  var syncing = false, lastSig = '';
  function sigOf(p) { return (p.goals.selected || []).join() + '|' + JSON.stringify(pathAnswers('degree', p)) + JSON.stringify(pathAnswers('job', p)) + '|' + ((p.needs || {}).selected || []).join(); }
  function syncGoals(force, fromQuestionnaire) {
    var Prof = window.TCProfile, Store = window.TCPath, L = window.TCPathLogic, C = goalCopy();
    if (syncing || !Prof || !Store || !L || !C) return;
    var p; try { p = Prof.get(); } catch (e) { return; }
    // nothing is built in the middle of the sign-up; a finished fit questionnaire builds the path even if the sign-up
    // was left for later (owner, 3 Dec 2026: "I filled the fit questionnaire and it created nothing")
    if (!p || !p.onboarding || (p.onboarding.status !== 'done' && !fromQuestionnaire)) return;
    var goals = (p.goals.selected || []).slice();
    var sig = sigOf(p);
    if (!force && sig === lastSig) return;
    syncing = true;
    try {
      var want = wantedTypes(goals, C), paths = Store.list(), today = syncToday(), addGoals = [];
      // each goal has its path; a path the sync built and nobody touched follows the latest answers
      want.forEach(function (t) {
        var have = paths.filter(function (x) { return x.type === t; })[0], answers = pathAnswers(t, p);
        if (!have) {
          var built = L.buildPath({ type: t, today: today, answers: answers, obstacle: pathObstacle(p), pace: 'normal' }, C);
          Store.create(Object.assign(built, { source: 'goals' }));
        } else if (have.source === 'goals' && !startedPath(have) && JSON.stringify(have.answers || {}) !== JSON.stringify(answers)) {
          var re = L.buildPath({ type: t, today: today, answers: answers, obstacle: have.obstacle || pathObstacle(p), pace: have.pace || 'normal' }, C);
          Store.update(have.id, { answers: re.answers, milestones: re.milestones, targetDate: re.targetDate, totalWeeks: re.totalWeeks, recommendedWeeks: re.recommendedWeeks, warning: re.warning });
        }
      });
      // a goal that was removed: its untouched path goes too; a path someone is working on keeps (and restores) its goal
      paths.forEach(function (x) {
        if (want.indexOf(x.type) >= 0) return;
        if (!startedPath(x)) Store.remove(x.id);
        else if (REVERSE[x.type]) addGoals.push(REVERSE[x.type]);
      });
      if (addGoals.length) { goals = goals.filter(function (g) { return g !== 'unsure'; }).concat(addGoals.filter(function (g) { return goals.indexOf(g) < 0; })); Prof.set('goals.selected', goals); }
      syncJourney(goals);
      try { p = Prof.get(); } catch (e) {}
      lastSig = sigOf(p);
    } catch (e) {} finally { syncing = false; }
  }
  // "My journey" has one record per goal, with the sign-up's words
  function syncJourney(goals) {
    var J = window.MomentumJourney; if (!J || !J.read || !J.upsert) return;
    try {
      var en = document.documentElement.lang === 'en', OC = (en && window.TCOnboardingCopyEn) || window.TCOnboardingCopy;
      var q12 = ((OC && OC.questions) || []).filter(function (q) { return q.id === 'q12'; })[0], opts = (q12 && q12.options) || [];
      var label = function (g) { for (var i = 0; i < opts.length; i++) if (opts[i][0] === g) return opts[i][1]; var t = ((goalCopy().types) || []).filter(function (x) { return REVERSE[x.id] === g; })[0]; return t ? t.label : g; };
      var CAT = { study: 'education', bagrut_psy: 'education', job: 'work', fast_money: 'work', business: 'business' };
      var rec = (J.read().goals || []), live = goals.filter(function (g) { return g !== 'unsure'; });
      live.forEach(function (g) { if (!rec.some(function (x) { return x.id === 'signup-goal-' + g; })) J.upsert('goals', { id: 'signup-goal-' + g, key: g, title: label(g), status: 'exploring', category: CAT[g] || 'life' }); });
      rec.forEach(function (x) { var k = /^signup-goal-(.+)$/.exec(String(x.id || '')); if (k && live.indexOf(k[1]) < 0 && (x.status || 'exploring') === 'exploring' && J.remove) J.remove('goals', x.id); });
    } catch (e) {}
  }
  // a path added or removed in My Path changes the goal list the same way
  function goalForType(type, on) {
    var Prof = window.TCProfile; if (!Prof || !REVERSE[type]) return;
    try {
      var p = Prof.get(), goals = (p.goals.selected || []).slice(), map = (goalCopy().onboardingGoalMap) || {};
      if (on) { if (!goals.some(function (g) { return map[g] === type; })) goals = goals.filter(function (g) { return g !== 'unsure'; }).concat([REVERSE[type]]); }
      else goals = goals.filter(function (g) { return map[g] !== type; });
      Prof.set('goals.selected', goals);
    } catch (e) {}
  }
  window.MomentumGoalSync = { sync: syncGoals, goalForType: goalForType };
  try { window.addEventListener('tc-profile-changed', function () { setTimeout(function () { syncGoals(false); }, 0); }); } catch (e) {}

  window.MomentumPath = function (ctx) {
    var h = ctx.h, btn = ctx.btn, icon = ctx.icon, illu = ctx.illu, toast = ctx.toast, showPage = ctx.showPage;
    var L = window.TCPathLogic, Store = window.TCPath;
    // the same path in both languages — Hebrew is the source, English mirrors it
    function isHe() { try { return ctx.he ? !!ctx.he() : document.documentElement.lang !== 'en'; } catch (e) { return true; } }
    var Copy = window.TCPathCopy, U = (Copy && Copy.ui) || {};
    function pickCopy() { Copy = (!isHe() && window.TCPathCopyEn) ? window.TCPathCopyEn : window.TCPathCopy; U = (Copy && Copy.ui) || {}; }
    var LOC = function () { return isHe() ? 'he-IL' : 'en-GB'; };
    // a saved path keeps the words it was built with; show each step in the current language (by its key)
    function locStep(type, m) {
      try { var t = ((Copy.templates || {})[type] || []).filter(function (x) { return x.key === m.key; })[0]; if (t) return Object.assign({}, m, { title: t.title, detail: t.detail, actionLabel: t.actionLabel || m.actionLabel }); } catch (e) {}
      return m;
    }
    function locPath(p) { if (!p) return p; try { return Object.assign({}, p, { milestones: (p.milestones || []).map(function (m) { return locStep(p.type, m); }), planLine: locPlan(p) }); } catch (e) { return p; } }
    function locPlan(p) { try { return (p.obstacle && L.planLine(p.obstacle, Copy)) || p.planLine; } catch (e) { return p.planLine; } }

    var root = null, view = 'home', openId = null, draft = null, picked = [], pickFootRef = null;
    var money = ctx.money || function (n) { return '~' + Math.round(n).toLocaleString('he-IL') + ' ₪'; };

    function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function fmtMonth(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString(LOC(), { month: 'long', year: 'numeric' }); } catch (e) { return iso; } }
    function fmtDay(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; } }
    function timeLabel(weeks) {
      var m = Math.max(1, Math.round(weeks / 4.345));
      if (weeks < 4) return U.aboutTime + ' ' + Math.max(1, Math.round(weeks)) + ' ' + U.weeks;
      return U.aboutTime + ' ' + m + ' ' + (m === 1 ? U.month : U.months);
    }
    function typeMeta(t) { return L.typeMeta(t, Copy); }
    function profile() { try { return window.TCProfile ? window.TCProfile.get() : null; } catch (e) { return null; } }
    function firstName() { var n = ''; try { var p = profile(); n = (p && p.me && p.me.name) || (ctx.P && ctx.P.name) || ''; } catch (e) {} return String(n || '').trim().split(/\s+/)[0] || ''; }
    function greet(txt) { var n = firstName(); if (!n) return txt; if (!isHe() && txt) txt = txt.charAt(0).toLowerCase() + txt.slice(1); return n + ', ' + txt; }
    // goals the soldier already picked at sign-up, mapped to path types
    function recommendedTypes() {
      var out = [], map = Copy.onboardingGoalMap || {};
      try {
        var p = profile(), sel = (p && p.goals && p.goals.selected) || [];
        sel.forEach(function (g) { var t = map[g]; if (t && out.indexOf(t) < 0) out.push(t); });
      } catch (e) {}
      return out;
    }
    function prefillAnswers(type) { return pathAnswers(type, profile()); }
    function openTool(go) { if (!go) return; try { showPage(go); } catch (e) {} }
    function isOverdue(m) { return !m.done && m.date && m.date < todayISO(); }
    // adaptive re-planning: if the user fell behind, slide the remaining steps so
    // the next one starts today, keeping what's already done.
    function catchUp(p) {
      var ms = p.milestones || [], first = null;
      for (var i = 0; i < ms.length; i++) { if (!ms[i].done) { first = ms[i]; break; } }
      if (!first || first.date >= todayISO()) return false;
      var shift = L.weeksBetween(first.date, todayISO());
      var next = ms.map(function (m) { return m.done ? m : Object.assign({}, m, { date: L.addWeeks(m.date, shift) }); });
      Store.update(p.id, { milestones: next, targetDate: next[next.length - 1].date });
      if (toast) toast(U.datesUpdated);
      return true;
    }

    // ---------- calendar ----------
    function icsFor(items) {
      var ymd = function (d) { return d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); };
      var esc = function (s) { return String(s).replace(/[\\,;]/g, function (m) { return '\\' + m; }).replace(/\n/g, '\\n'); };
      var stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
      var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Momentum Path//HE', 'CALSCALE:GREGORIAN'];
      items.forEach(function (m, i) {
        var d = new Date(m.date + 'T12:00:00Z'), end = new Date(d.getTime()); end.setUTCDate(end.getUTCDate() + 1);
        lines.push('BEGIN:VEVENT', 'UID:mpath-' + ymd(d) + '-' + i + '-' + (m.key || '') + '@companion', 'DTSTAMP:' + stamp,
          'DTSTART;VALUE=DATE:' + ymd(d), 'DTEND;VALUE=DATE:' + ymd(end), 'SUMMARY:' + esc(m.title),
          'DESCRIPTION:' + esc((m.detail || '') + (m.url ? '\n' + m.url : '')),
          'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(m.title), 'END:VALARM', 'END:VEVENT');
      });
      lines.push('END:VCALENDAR');
      return lines.join('\r\n');
    }
    function downloadICS(name, items) {
      try {
        var blob = new Blob([icsFor(items)], { type: 'text/calendar' });
        var a = h('a', { href: URL.createObjectURL(blob), download: name });
        document.body.append(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        if (toast) toast(U.calAdded);
      } catch (e) { if (toast) toast(U.calFailed); }
    }

    // ---------- paint ----------
    function render() {
      pickCopy();
      root = h('div', { class: 'tcp-root', dir: isHe() ? 'rtl' : 'ltr', lang: isHe() ? 'he' : 'en' });
      view = 'home'; openId = null; draft = null; picked = [];
      syncGoals(true); // the goals from the sign-up and the guidance are already here as paths
      try { var want = window.__tcpOpen; window.__tcpOpen = ''; if (want && Store.get(want)) { openId = want; view = 'road'; } } catch (e) {}
      // the back arrow inside a goal (or the combined view, or adding a goal) returns to My Path, not Home
      try { window.__mpBackHooks = window.__mpBackHooks || {}; window.__mpBackHooks.path = function () { if (view && view !== 'home') { view = 'home'; openId = null; draft = null; paint(); return true; } return false; }; } catch (e) {}
      paint();
      return root;
    }
    var lastPathView = '', keepPathY = 0;
    function paint() {
      if (!root) return;
      var pathSc = (function () { var pg = document.getElementById('plusPage'); return pg && pg.scrollHeight > pg.clientHeight + 2 ? pg : (document.scrollingElement || document.documentElement); })();
      try { keepPathY = pathSc.scrollTop; } catch (e) { keepPathY = 0; }
      root.replaceChildren();
      if (view === 'pick') root.append(pickScreen());
      else if (view === 'multi') root.append(multiScreen());
      else if (view === 'quiz') root.append(quizScreen());
      else if (view === 'suggest') root.append(suggestScreen());
      else if (view === 'road') root.append(roadScreen(openId));
      else if (view === 'combined') root.append(combinedScreen());
      else if (view === 'goals') root.append(homeScreen(true));
      else root.append(journeyScreen());
      try { var t = root.querySelector('.tcp-title'); if (t && t.focus) t.focus({ preventScroll: true }); } catch (e) {}
      // back to the top only when the screen changes — opening a step or picking an option keeps its place
      try { pathSc.scrollTop = view !== lastPathView ? 0 : keepPathY; } catch (e) {}
      lastPathView = view;
    }
    function topbar(title, onBack) {
      return h('div', { class: 'tcp-bar' },
        onBack ? h('button', { type: 'button', class: 'tcp-nav tcp-back', 'aria-label': U.back, onclick: onBack }, icon('back')) : h('span', {}),
        h('span', { class: 'tcp-bar-t' }, title), h('span', {}));
    }

    // ---------- marks ----------
    function routeMark() {
      var w = h('div', { class: 'tcp-mark', 'aria-hidden': 'true' });
      w.innerHTML = '<svg viewBox="0 0 132 96" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="paFlag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC36B"/><stop offset="1" stop-color="#FF7A4D"/></linearGradient>' +
        '<radialGradient id="paGlow"><stop offset="0" stop-color="#FFC36B" stop-opacity=".45"/><stop offset="1" stop-color="#FFC36B" stop-opacity="0"/></radialGradient></defs>' +
        '<circle class="tcp-m-glow" cx="104" cy="26" r="26" fill="url(#paGlow)"/>' +
        '<path class="tcp-m-route" d="M14 86 C 34 70 18 52 44 46 C 70 40 56 24 96 22" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="3 9"/>' +
        '<circle class="tcp-m-dot" cx="14" cy="86" r="5" fill="currentColor"/>' +
        '<g class="tcp-m-flag"><path d="M100 22 V6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M100 7 L120 12 L100 18 Z" fill="url(#paFlag)"/></g></svg>';
      return w;
    }
    function ring(pct) {
      var w = h('div', { class: 'tcp-ring', role: 'img', 'aria-label': pct + '%' });
      var r = 26, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
      w.innerHTML = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="' + r + '" class="tcp-ring-bg"/>' +
        '<circle cx="32" cy="32" r="' + r + '" class="tcp-ring-fg" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg><b>' + pct + '%</b>';
      return w;
    }

    // smooth path through points (Catmull-Rom → cubic bezier)
    function smoothPath(pts) {
      if (!pts || pts.length < 2) return pts && pts.length ? 'M' + pts[0].x + ' ' + pts[0].y : '';
      var d = 'M' + pts[0].x + ' ' + pts[0].y;
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        var c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
        var c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
        d += 'C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
      }
      return d;
    }

    // the "מסלול החיים" made visual: an illustrated climbing trail from today
    // (bottom-right, RTL start) to the goal summit (top), your position marked.
    function trailMap(p) {
      var ms = (p && p.milestones) || [], n = ms.length;
      if (n < 2) return null;
      var nextIdx = -1; for (var k = 0; k < n; k++) { if (!ms[k].done) { nextIdx = k; break; } }
      var allDone = nextIdx < 0; if (allDone) nextIdx = n - 1;
      var W = 320, mx = 36, yT = 42, yB = 150, pts = [];
      for (var i = 0; i < n; i++) {
        var f = i / (n - 1);
        var x = (W - mx) - f * (W - 2 * mx);
        var y = yB - f * (yB - yT) + 9 * Math.sin(f * Math.PI * 2.4);
        pts.push({ x: +x.toFixed(1), y: +y.toFixed(1) });
      }
      var base = smoothPath(pts);
      var prog = smoothPath(pts.slice(0, allDone ? n : nextIdx + 1));
      var g = pts[n - 1], dots = '';
      for (var j = 0; j < n; j++) {
        var P = pts[j], cls = ms[j].done ? 't-done' : (j === nextIdx && !allDone ? 't-next' : 't-future');
        if (j === n - 1) {
          dots += '<circle class="t-sun" cx="' + g.x + '" cy="' + (g.y - 14) + '" r="24"/>' +
            '<path class="t-pole" d="M' + g.x + ' ' + (g.y - 8) + ' V' + (g.y - 27) + '"/>' +
            '<path class="t-flag" d="M' + g.x + ' ' + (g.y - 27) + ' l15 4.5 -15 5 z"/>' +
            '<circle class="t-dot ' + cls + ' t-goal" cx="' + g.x + '" cy="' + g.y + '" r="9"/>';
        } else {
          if (j === nextIdx && !allDone) dots += '<circle class="t-pulse" cx="' + P.x + '" cy="' + P.y + '" r="8"/>';
          dots += '<circle class="t-dot ' + cls + '" cx="' + P.x + '" cy="' + P.y + '" r="' + (j === nextIdx && !allDone ? 8 : 6.5) + '" style="--d:' + j + '"/>';
          if (ms[j].done) dots += '<text class="t-check" x="' + P.x + '" y="' + (P.y + 3.6) + '">✓</text>';
        }
      }
      var cur = pts[nextIdx];
      var here = !allDone ? '<g class="t-here" transform="translate(' + cur.x + ' ' + (cur.y - 19) + ')"><rect x="-26" y="-13" width="52" height="17" rx="8.5"/><text x="0" y="-0.5">' + (U.youAreHere || '') + '</text></g>' : '';
      var start = '<text class="t-start" x="' + pts[0].x + '" y="' + (pts[0].y + 20) + '">' + U.start + '</text>';
      // the trail draws itself only when it's new to this person or when progress changed (a step done) —
      // otherwise it is simply there; it's opened often and a 1s drawing every time would read as delay
      var doneNow = 0; for (var q = 0; q < n; q++) if (ms[q].done) doneNow++;
      var fresh = false;
      try { var seenMap = JSON.parse(localStorage.getItem('tcp-trail-seen') || '{}'), key = (p && p.id) || 'x'; fresh = seenMap[key] !== doneNow; if (fresh) { seenMap[key] = doneNow; localStorage.setItem('tcp-trail-seen', JSON.stringify(seenMap)); } } catch (e) {}
      var wrap = h('div', { class: 'tcp-trail' + (fresh ? ' tcp-trail-fresh' : ''), 'aria-hidden': 'true' });
      wrap.innerHTML = '<svg viewBox="0 0 320 182" xmlns="http://www.w3.org/2000/svg">' +
        '<path class="t-base" d="' + base + '" pathLength="1"/>' +
        '<path class="t-prog" d="' + prog + '" pathLength="1"/>' +
        dots + start + here + '</svg>';
      return wrap;
    }

    // ---------- home ----------
    function guidedIsDone() {
      try { if (typeof window.__mpGuidanceDone === 'function') return !!window.__mpGuidanceDone(); var P1 = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}'); return !!(P1.guidedDone || (P1.guided && (P1.guided.skipToPlan || Object.keys(P1.guided.answers || {}).length >= 8))); } catch (e) { return false; }
    }
    function emptyScreen() {
      // My Path is built from the fit questionnaire (owner, 3 Dec 2026): no answers, nothing to build — so it says so
      // plainly and the questionnaire is the one big button; picking a goal by hand stays as a quiet second way
      var he = isHe(), done = guidedIsDone();
      return h('div', { class: 'tcp-screen tcp-empty' },
        routeMark(),
        h('h1', { class: 'tcp-title', tabindex: '-1' }, greet(done ? U.emptyTitle : (he ? 'המסלול שלך מתחיל בשאלון' : 'Your path starts with the questionnaire'))),
        h('p', { class: 'tcp-lead' }, done
          ? (he ? 'בשאלון עוד לא נבחרה מטרה שאפשר לבנות לה מסלול. בוחרים מטרה, ומקבלים צעדים ותאריכים.' : 'The questionnaire did not settle on a goal to build a path for yet. Pick one and get steps and dates.')
          : (he ? 'המסלול האישי נבנה מהתשובות שלך בשאלון ההתאמה. כמה דקות של שאלות, ואז כל מטרה שלך מקבלת צעדים ותאריכים, והמסלול נפתח כאן.' : 'Your personal path is built from your answers to the fit questionnaire. A few minutes of questions, then each goal gets steps and dates, and the path opens here.')),
        h('div', { class: 'tcp-cta' }, done ? btn(U.emptyCta, startPick, 'plus-btn primary tcp-primary')
          : btn(he ? 'למלא את שאלון ההתאמה' : 'Fill in the fit questionnaire', function () { openTool('guided'); }, 'plus-btn primary tcp-primary tcp-to-guided')),
        done ? null : h('button', { type: 'button', class: 'tcp-pick-self', onclick: startPick }, he ? 'או לבחור מטרה בעצמי' : 'Or pick a goal myself'),
        h('p', { class: 'tcp-small' }, U.savedLocal),
        moneyCard());
    }
    function homeScreen(listMode) {
      var paths = Store.list().map(locPath);
      if (!paths.length) return emptyScreen();
      var wrap = h('div', { class: 'tcp-screen' },
        listMode ? topbar(isHe() ? 'המטרות שלי' : 'My goals', function () { view = 'home'; paint(); }) : null,
        h('div', { class: 'tcp-home-head' }, h('h1', { class: 'tcp-title', tabindex: '-1' }, U.navTitle),
          btn('+ ' + U.addCta, startPick, 'plus-btn tcp-add')));
      // momentum across all goals — a visual progress card, not just a line
      var tot = 0, dn = 0; paths.forEach(function (p) { var pr = L.progress(p); tot += pr.total; dn += pr.done; });
      if (tot) {
        var pct = Math.round(dn / tot * 100), allDone = dn >= tot;
        wrap.append(h('div', { class: 'tcp-momentum-card' + (allDone ? ' tcp-all' : '') },
          ring(pct),
          h('div', { class: 'tcp-momentum-txt' },
            h('b', {}, allDone ? U.momentumDone : U.momentum.replace('{d}', dn).replace('{t}', tot)),
            h('span', {}, allDone ? greet(U.wellDone) : (paths.length + (paths.length === 1 ? U.goalsActive1 : U.goalsActiveN))))));
      }
      // the single most urgent next step across every goal
      var urgent = null;
      paths.forEach(function (p) { var n = L.nextMilestone(p); if (n && (!urgent || n.date < urgent.m.date)) urgent = { p: p, m: n }; });
      if (urgent) wrap.append(nextActionCard(urgent.p, urgent.m, U.overviewNext));
      if (paths.length >= 2) wrap.append(h('button', { type: 'button', class: 'tcp-combined-cta', onclick: function () { view = 'combined'; paint(); } },
        h('span', { class: 'tcp-combined-ico' }, illu ? illu('map', 24) : ''),
        h('span', {}, h('b', {}, U.combinedCta), h('small', {}, U.combinedSub)), h('span', { class: 'tcp-combined-arr' }, isHe() ? '‹' : '›')));
      paths.forEach(function (p) { wrap.append(pathCard(p)); });
      // the plan from the personal guidance stays one tap away from the goals it was built for (it doesn't vanish after the questions)
      var guidedDone = false; try { if (typeof window.__mpGuidanceDone === 'function') guidedDone = !!window.__mpGuidanceDone(); else { var P1 = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}'); guidedDone = !!(P1.guidedDone || (P1.guided && (P1.guided.skipToPlan || Object.keys(P1.guided.answers || {}).length >= 8))); } } catch (e) {}
      wrap.append(h('div', { class: 'tcp-road-actions' }, btn(guidedDone ? (isHe() ? 'התוכנית מההכוונה האישית' : 'My plan from the personal guidance') : (isHe() ? 'להשלים את ההתאמה האישית (כ-2 דקות)' : 'Finish fitting the app to you (about 2 min)'), function () { openTool('guided'); }, 'plus-btn tcp-mini')));
      // every step of every goal (and the personal dates) into the phone calendar, in one file
      if (window.MomentumCalendarAll) wrap.append(h('div', { class: 'tcp-road-actions' }, btn(isHe() ? 'הכול ליומן בטלפון' : 'Everything to my phone calendar', function () { try { window.MomentumCalendarAll(); } catch (e) {} }, 'plus-btn tcp-cal-all')));
      wrap.append(moneyCard());
      return wrap;
    }
    /* ---------- the journey (owner, 3 Dec 2026): My Path opens on the path itself — every goal on one road, the next
       step large with "done", which hands you to the following one. Everything else (add a goal, the goals list, the
       calendar, the money split, the questionnaire's plan) sits behind one quiet menu, so nothing is lost. ---------- */
    var jr = { menu: false, past: false, open: '', pct: null, seen: false, enter: false };
    function journeyOf(paths) {
      var cj = null; try { cj = L.combineJourney(paths, todayISO(), Copy); } catch (e) {}
      if (cj && (cj.milestones || []).length) return cj;
      // one goal: its own steps, in the same shape as the combined road
      var p = paths.filter(function (x) { return (x.milestones || []).length; })[0]; if (!p) return null;
      return { milestones: p.milestones.map(function (m) { return Object.assign({}, m, { pathId: p.id, goalType: p.type }); }), targetDate: p.targetDate };
    }
    function reduceMotion() { try { return document.documentElement.getAttribute('data-motion') === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
    function completeStep(m, card) {
      try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {}
      var finish = function () {
        Store.setMilestoneDone(m.pathId, m.key, true);
        jr.enter = true; jr.open = ''; paint();
        if (toast) toast(isHe() ? 'כל הכבוד! עברת לצעד הבא' : 'Well done! On to the next step', { undo: function () { Store.setMilestoneDone(m.pathId, m.key, false); jr.enter = true; paint(); } });
      };
      if (!card || reduceMotion()) return finish();
      card.classList.add('is-completing');
      setTimeout(finish, 560);
    }
    var ELLIPSIS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r=".6"/><circle cx="12" cy="12" r=".6"/><circle cx="19" cy="12" r=".6"/></svg>';
    function journeyScreen() {
      var paths = Store.list().map(locPath);
      if (!paths.length) return emptyScreen();
      var cj = journeyOf(paths); if (!cj) return homeScreen(true);
      var he = isHe(), ms = cj.milestones.slice(), pr = L.progress(cj), next = L.nextMilestone(cj);
      var first = !jr.seen; jr.seen = true;
      var wrap = h('div', { class: 'tcp-screen tcp-jr' + (first && !reduceMotion() ? ' tcp-jr-first' : '') });
      // head: the title and one menu
      var menuBtn = h('button', { type: 'button', class: 'tcp-jr-menu-btn', 'aria-expanded': String(jr.menu), 'aria-label': he ? 'עוד אפשרויות' : 'More options', onclick: function () { jr.menu = !jr.menu; paint(); } });
      menuBtn.innerHTML = ELLIPSIS;
      wrap.append(h('h1', { class: 'tcp-title tcp-jr-h1', tabindex: '-1' }, U.navTitle));
      if (jr.menu) {
        var item = function (label, fn) { return h('button', { type: 'button', class: 'tcp-jr-menu-item', onclick: function () { jr.menu = false; fn(); } }, label); };
        wrap.append(h('div', { class: 'tcp-jr-menu', role: 'menu' },
          item('+ ' + U.addCta, startPick),
          item(he ? 'המטרות שלי, אחת אחת' : 'My goals, one by one', function () { view = 'goals'; paint(); }),
          window.MomentumCalendarAll ? item(he ? 'הכול ליומן בטלפון' : 'Everything to my phone calendar', function () { try { window.MomentumCalendarAll(); } catch (e) {} paint(); }) : null,
          item(Copy.money.navTitle, function () { openTool('moneysplit'); }),
          item(guidedIsDone() ? (he ? 'התוכנית מההכוונה האישית' : 'My plan from the personal guidance') : (he ? 'שאלון ההתאמה' : 'The fit questionnaire'), function () { openTool('guided'); })));
      }
      // progress: how far along the whole road, filling up to where it is now
      var to = pr.pct, from = first ? 0 : (jr.pct == null ? to : jr.pct); jr.pct = to;
      var bar = h('i', { style: 'transform:scaleX(' + (from / 100).toFixed(3) + ')' });
      if (from !== to) requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.transform = 'scaleX(' + (to / 100).toFixed(3) + ')'; }); });
      var progBox = h('div', { class: 'tcp-jr-prog' },
        h('div', { class: 'tcp-jr-prog-row' },
          h('span', { class: 'tcp-jr-count' }, h('b', {}, String(pr.done)), h('span', {}, (he ? ' מתוך ' : ' of ') + pr.total + (he ? ' צעדים' : ' steps'))),
          menuBtn),
        h('div', { class: 'tcp-jr-track', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(to) }, bar),
        h('p', { class: 'tcp-jr-target' }, (pr.done >= pr.total ? (he ? 'כל הצעדים הושלמו' : 'Every step is done') : (he ? 'הדרך שלך' : 'Your road')) + (cj.targetDate ? (he ? ' · היעד: ' : ' · target: ') + fmtMonth(cj.targetDate) : '')));
      wrap.insertBefore(progBox, wrap.querySelector('.tcp-jr-menu'));
      // the whole road at a glance (owner, 3 Dec 2026: "see the whole path, then focus on the coming week")
      try { var tm = trailMap({ id: 'journey', milestones: ms }); if (tm) wrap.append(h('div', { class: 'tcp-jr-map' }, tm)); } catch (e) {}
      // this week, large
      if (next) wrap.append(jrNext(next));
      else wrap.append(h('section', { class: 'tcp-jr-next tcp-jr-all' }, h('h2', { class: 'tcp-jr-next-t' }, greet(U.wellDone || (he ? 'עשית את כל הדרך' : 'You walked the whole way'))), h('p', { class: 'tcp-jr-next-d' }, he ? 'אפשר להוסיף מטרה חדשה מהתפריט למעלה.' : 'Add a new goal from the menu above.')));
      // the road: what is behind you folded into one line, then month by month
      var done = ms.filter(function (m) { return m.done; }), todo = ms.filter(function (m) { return !m.done; });
      var road = h('ol', { class: 'tcp-jr-road', 'aria-label': he ? 'כל הדרך' : 'The whole road' });
      if (done.length) {
        road.append(h('li', { class: 'tcp-jr-past' }, h('button', { type: 'button', class: 'tcp-jr-past-btn', 'aria-expanded': String(jr.past), onclick: function () { jr.past = !jr.past; paint(); } },
          h('span', { class: 'tcp-jr-dot is-done' }, '✓'), h('span', { class: 'tcp-jr-past-t' }, he ? (done.length === 1 ? 'צעד אחד שעשית' : done.length + ' צעדים שעשית') : (done.length + (done.length === 1 ? ' step done' : ' steps done'))),
          h('span', { class: 'tcp-jr-past-chev', 'aria-hidden': 'true' }, jr.past ? '−' : '+'))));
        if (jr.past) done.forEach(function (m) { road.append(jrStep(m, 'done', 0)); });
      }
      var lastLabel = '', n = 0;
      todo.forEach(function (m) {
        var lab = m === next ? (he ? 'עכשיו · עד ' + dm(new Date(m.date + 'T12:00:00')) : 'Now · by ' + dm(new Date(m.date + 'T12:00:00'))) : weekLabel(m);
        if (lab !== lastLabel) { road.append(h('li', { class: 'tcp-jr-month' + (/^(השבוע|This week|באיחור|Late|עכשיו|Now)/.test(lab) ? ' is-now' : ''), 'aria-hidden': 'true', style: '--i:' + Math.min(n, 14) }, lab)); lastLabel = lab; }
        road.append(jrStep(m, m === next ? 'now' : 'later', n++));
      });
      wrap.append(h('h2', { class: 'tcp-jr-road-h' }, he ? 'שבוע אחרי שבוע' : 'Week by week'), road);
      jr.enter = false;
      return wrap;
    }
    // weeks run Sunday to Saturday; the road names the near weeks and, further out, the month
    function weekStart(iso) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - d.getDay()); return d; }
    function dm(d) { return d.getDate() + '.' + (d.getMonth() + 1); }
    function weekLabel(m) {
      var he = isHe();
      if (isOverdue(m)) return he ? 'באיחור — כדאי להשלים' : 'Late — worth catching up';
      var w = Math.round((weekStart(m.date) - weekStart(todayISO())) / (7 * 864e5));
      if (w <= 0) return he ? 'השבוע' : 'This week';
      if (w === 1) return he ? 'שבוע הבא' : 'Next week';
      if (w <= 8) { var ws = weekStart(m.date); return he ? 'בעוד ' + w + ' שבועות · מ-' + dm(ws) : 'In ' + w + ' weeks · from ' + dm(ws); }
      return fmtMonth(m.date);
    }
    // this week's list: the step's own "how to" points, ticked off here (kept on this phone)
    function weekTicks() { try { return JSON.parse(localStorage.getItem('tcp-week-ticks') || '{}'); } catch (e) { return {}; } }
    function setTick(k, i, on) { var t = weekTicks(), a = t[k] || []; a = a.filter(function (x) { return x !== i; }); if (on) a.push(i); t[k] = a; try { localStorage.setItem('tcp-week-ticks', JSON.stringify(t)); } catch (e) {} }
    function jrNext(m) {
      var he = isHe(), meta = typeMeta(m.goalType) || {}, over = isOverdue(m);
      var ws = weekStart(todayISO()), we = new Date(ws.getTime()); we.setDate(we.getDate() + 6);
      var H = window.TCPathHow && window.TCPathHow.get(m.goalType, m.key), todo = H ? ((he ? H.he : H.en) || []).slice(0, 5) : [];
      var tk = m.pathId + ':' + m.key, ticks = weekTicks()[tk] || [];
      var list = todo.length ? h('ul', { class: 'tcp-jr-week' }, todo.map(function (t, i) {
        var on = ticks.indexOf(i) >= 0;
        return h('li', {}, h('label', { class: 'tcp-jr-tick' + (on ? ' is-on' : '') },
          h('input', { type: 'checkbox', checked: on || undefined, onchange: function (e) { setTick(tk, i, e.target.checked); e.target.closest('label').classList.toggle('is-on', e.target.checked);
            var all = e.target.closest('.tcp-jr-week').querySelectorAll('input:checked').length === todo.length, hint = e.target.closest('.tcp-jr-next').querySelector('.tcp-jr-allset'); if (hint) hint.hidden = !all; } }),
          h('span', {}, t)));
      })) : null;
      var allSet = todo.length && ticks.length >= todo.length;
      var more = h('div', { class: 'tcp-jr-more', hidden: true }, stepHow(m.goalType, m, m.pathId, true));
      var card = h('section', { class: 'tcp-jr-next domain-' + (m.domain || 'life') + (jr.enter && !reduceMotion() ? ' tcp-jr-enter' : ''), 'aria-label': he ? 'הצעד הבא שלך' : 'Your next step' });
      card.append(
        h('div', { class: 'tcp-jr-next-top' }, h('span', { class: 'tcp-jr-eyebrow' }, (he ? 'השבוע שלך · ' + dm(ws) + ' עד ' + dm(we) : 'Your week · ' + dm(ws) + ' to ' + dm(we))), h('span', { class: 'tcp-tag ' + goalTag(m.goalType) }, meta.label || '')),
        h('h2', { class: 'tcp-jr-next-t' }, m.title),
        m.detail ? h('p', { class: 'tcp-jr-next-d' }, m.detail) : null,
        h('p', { class: 'tcp-jr-when' + (over ? ' is-late' : '') }, over ? U.late : (he ? 'הצעד כולו עד ' : 'The whole step by ') + fmtMonth(m.date)),
        list ? h('p', { class: 'tcp-jr-week-h' }, he ? 'מה עושים השבוע' : 'This week') : null, list,
        list ? h('p', { class: 'tcp-jr-allset', hidden: !allSet }, he ? 'סימנת הכול לשבוע. אם הצעד גמור, "בוצע" מעביר לבא.' : 'All ticked for the week. If the step is finished, "Done" moves you on.') : null,
        list ? null : stepHow(m.goalType, m, m.pathId, false),
        list ? h('button', { type: 'button', class: 'tcp-jr-moreb', 'aria-expanded': 'false', onclick: function (e) { more.hidden = !more.hidden; e.currentTarget.setAttribute('aria-expanded', String(!more.hidden)); } }, he ? 'הערות ושאלה למלווה' : 'Notes and asking the Companion') : null,
        list ? more : null,
        h('div', { class: 'tcp-jr-acts' },
          btn(he ? 'בוצע' : 'Done', function () { completeStep(m, card); }, 'plus-btn primary tcp-jr-done'),
          m.go ? btn(m.actionLabel || U.openTool, function () { openTool(m.go); }, 'plus-btn tcp-jr-go') : null,
          m.url ? h('a', { class: 'plus-btn tcp-jr-go', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official) : null),
        h('span', { class: 'tcp-jr-check', 'aria-hidden': 'true' }));
      return card;
    }
    function jrStep(m, state, i) {
      var he = isHe(), meta = typeMeta(m.goalType) || {}, k = m.pathId + ':' + m.key, open = jr.open === k, over = !m.done && isOverdue(m);
      var li = h('li', { class: 'tcp-jr-step is-' + state + (open ? ' is-open' : '') + (over ? ' is-late' : ''), style: '--i:' + Math.min(i, 14) });
      li.append(h('button', { type: 'button', class: 'tcp-jr-step-head', 'aria-expanded': String(open), onclick: function () { jr.open = open ? '' : k; paint(); } },
        h('span', { class: 'tcp-jr-dot ' + goalTag(m.goalType) + (m.done ? ' is-done' : '') }, m.done ? '✓' : ''),
        h('span', { class: 'tcp-jr-step-txt' }, h('b', {}, m.title),
          h('small', {}, (state === 'now' ? (he ? 'עכשיו · ' : 'Now · ') : '') + (meta.label || '') + (over ? ' · ' + U.late : '')))));
      if (open) li.append(h('div', { class: 'tcp-jr-step-body' },
        m.detail ? h('p', {}, m.detail) : null,
        stepHow(m.goalType, m, m.pathId, false),
        h('div', { class: 'tcp-jr-acts' },
          m.done ? btn(he ? 'להחזיר לפתוח' : 'Mark as not done', function () { Store.setMilestoneDone(m.pathId, m.key, false); paint(); }, 'plus-btn tcp-jr-go')
            : btn(he ? 'בוצע' : 'Done', function () { completeStep(m, null); }, 'plus-btn primary tcp-jr-done tcp-jr-done-sm'),
          m.go ? btn(m.actionLabel || U.openTool, function () { openTool(m.go); }, 'plus-btn tcp-jr-go') : null)));
      return li;
    }
    function moneyCard() {
      return h('button', { type: 'button', class: 'tcp-combined-cta tcp-money-card', onclick: function () { openTool('moneysplit'); } },
        h('span', { class: 'tcp-combined-ico' }, illu ? illu('wallet', 24) : '₪'),
        h('span', {}, h('b', {}, Copy.money.navTitle), h('small', {}, U.moneySub)),
        h('span', { class: 'tcp-combined-arr' }, isHe() ? '‹' : '›'));
    }
    function nextActionCard(p, m, label) {
      var meta = typeMeta(p.type) || {};
      var openRoad = function () { openId = p.id; view = 'road'; paint(); };
      // step position within the goal, for a quiet "step n of t" line
      var pos = '';
      try { var ms = p.milestones || [], idx = ms.findIndex(function (x) { return x.key === m.key; }); if (idx >= 0) pos = (U.stepOf || 'Step {n} of {t}').replace('{n}', idx + 1).replace('{t}', ms.length); } catch (e) {}
      var actions = h('div', { class: 'tcp-hero-row' });
      if (m.go) {
        actions.append(btn((m.actionLabel || U.openTool), function () { openTool(m.go); }, 'plus-btn primary tcp-hero-go'));
        actions.append(h('button', { type: 'button', class: 'tcp-hero-see', onclick: openRoad }, U.seeFullPath + (isHe() ? ' ‹' : ' ›')));
      } else {
        actions.append(btn(U.openNext, openRoad, 'plus-btn primary tcp-hero-go'));
      }
      return h('div', { class: 'tcp-hero domain-' + (m.domain || 'life') },
        h('div', { class: 'tcp-hero-eyebrow-row' },
          h('span', { class: 'tcp-hero-eyebrow' }, label),
          h('span', { class: 'tcp-hero-chip' }, (meta.label || ''))),
        h('b', { class: 'tcp-hero-t' }, m.title),
        m.detail ? h('p', { class: 'tcp-hero-d' }, m.detail) : null,
        h('span', { class: 'tcp-hero-meta' }, (pos ? pos + ' · ' : '') + fmtDay(m.date)),
        actions);
    }
    function pathCard(p) {
      var meta = typeMeta(p.type) || {}, pr = L.progress(p), next = L.nextMilestone(p);
      return h('button', { type: 'button', class: 'tcp-card', onclick: function () { openId = p.id; view = 'road'; paint(); } },
        h('span', { class: 'tcp-card-ill domain-' + (meta.category || 'life') }, illu ? illu(meta.icon, 28) : null),
        h('span', { class: 'tcp-card-body' },
          h('b', { class: 'tcp-card-t' }, meta.label || p.type),
          next ? h('small', { class: 'tcp-card-next' }, next.title + ' · ' + fmtMonth(next.date)) : h('small', { class: 'tcp-card-next' }, U.allDone),
          h('span', { class: 'tcp-bar-track' }, h('i', { style: 'transform:scaleX(' + (pr.pct / 100).toFixed(3) + ')' }))),
        ring(pr.pct));
    }

    // ---------- pick (multi-select) ----------
    function startPick() {
      view = 'pick'; draft = null;
      // pre-select the goals they picked at sign-up that they haven't started yet
      var started = Store.list().map(function (p) { return p.type; });
      picked = recommendedTypes().filter(function (t) { return started.indexOf(t) < 0; });
      paint();
    }
    function pickScreen() {
      var rec = recommendedTypes();
      var grid = h('div', { class: 'tcp-types' });
      (Copy.types || []).forEach(function (t) {
        var sel = picked.indexOf(t.id) >= 0, isRec = rec.indexOf(t.id) >= 0;
        var b = h('button', { type: 'button', class: 'tcp-type domain-' + t.category + (sel ? ' tcp-on' : '') + (isRec ? ' tcp-rec' : ''), 'aria-pressed': String(sel), onclick: function () {
          var i = picked.indexOf(t.id); if (i >= 0) picked.splice(i, 1); else picked.push(t.id);
          b.classList.toggle('tcp-on'); b.setAttribute('aria-pressed', String(picked.indexOf(t.id) >= 0)); updatePickFoot();
        } }, h('span', { class: 'tcp-type-check' }), isRec ? h('span', { class: 'tcp-type-rec' }, U.recommended) : null,
          h('span', { class: 'tcp-type-ill' }, illu ? illu(t.icon, 32) : null), h('b', {}, t.label), h('small', {}, t.desc));
        grid.append(b);
      });
      pickFootRef = h('div', { class: 'tcp-foot', hidden: picked.length === 0 }, btn(U.pickContinue + ' (' + picked.length + ')', continuePick, 'plus-btn primary tcp-primary'));
      var body = h('div', { class: 'tcp-body' }, h('h1', { class: 'tcp-title', tabindex: '-1' }, greet(U.pickTitle)), h('p', { class: 'tcp-sub' }, U.pickLead));
      if (picked.length && rec.length) body.append(h('p', { class: 'tcp-signup-note' }, '✓ ' + U.fromSignup));
      body.append(grid);
      return h('div', { class: 'tcp-screen' }, topbar(U.pickTitle, function () { picked = []; view = 'home'; paint(); }), body, pickFootRef);
    }
    function updatePickFoot() {
      if (!pickFootRef) return;
      pickFootRef.hidden = picked.length === 0;
      var b = pickFootRef.querySelector('.tcp-primary'); if (b) b.textContent = U.pickContinue + ' (' + picked.length + ')';
    }
    function continuePick() {
      if (picked.length <= 1) { chooseType(picked[0] || (Copy.types[0] && Copy.types[0].id)); picked = []; return; }
      draft = { types: picked.slice(), answers: {}, obstacle: '', pace: 'normal' }; view = 'multi'; paint();
    }
    function chooseType(type) { draft = { type: type, answers: prefillAnswers(type), obstacle: '', outcome: '', pace: 'normal', deadline: '' }; view = 'quiz'; paint(); }

    // shared setup when several goals are picked at once
    function multiScreen() {
      var body = h('div', { class: 'tcp-body' });
      body.append(h('h1', { class: 'tcp-title', tabindex: '-1' }, U.multiTitle), h('p', { class: 'tcp-sub' }, U.multiLead));
      var chips = h('div', { class: 'tcp-chosen' });
      draft.types.forEach(function (t) { var m = typeMeta(t) || {}; chips.append(h('span', { class: 'tcp-chosen-chip domain-' + (m.category || 'life') }, (illu ? illu(m.icon, 18) : null), (m.label || t))); });
      body.append(chips);
      body.append(fieldFromQ({ q: U.obstacleLabel, options: (Copy.obstacles || []).map(function (o) { return { v: o.id, label: o.label }; }) }, draft.obstacle, function (v) { draft.obstacle = v; }));
      body.append(paceField());
      var err = h('p', { class: 'tcp-err', hidden: true });
      return h('div', { class: 'tcp-screen' }, topbar(U.multiTitle, function () { view = 'pick'; paint(); }), body, err,
        h('div', { class: 'tcp-foot' }, btn(U.multiBuild, function () { if (!draft.obstacle) return showErr(err, U.obstacleLabel); buildMany(); }, 'plus-btn primary tcp-primary')));
    }
    function buildMany() {
      var today = todayISO(), made = 0;
      draft.types.forEach(function (t) {
        var p = L.buildPath({ type: t, today: today, answers: prefillAnswers(t), obstacle: draft.obstacle, pace: draft.pace }, Copy);
        Store.create(p); made++; goalForType(t, true);
      });
      if (toast) toast(made + U.pathsReady);
      try { window.MomentumStats && window.MomentumStats.track('path', 'create_multi_' + made); } catch (e) {}
      picked = []; view = 'home'; openId = null; paint();
    }
    function paceField() {
      var paceRow = h('div', { class: 'tcp-pace' });
      (Copy.paces || []).forEach(function (pc) {
        paceRow.append(h('button', { type: 'button', class: 'tcp-pace-opt' + (draft.pace === pc.id ? ' tcp-on' : ''), onclick: function () { draft.pace = pc.id; paint(); } }, h('b', {}, pc.label), h('small', {}, pc.note)));
      });
      return h('div', { class: 'tcp-field' }, h('label', { class: 'tcp-label' }, U.paceLabel), paceRow);
    }

    // ---------- quiz ----------
    // a single-choice field that, when an option is flagged help:true, reveals
    // the app's own tools so an unsure soldier can go find the answer first.
    function fieldFromQ(q, current, onpick) {
      var group = h('div', { class: 'tcp-cards' });
      var helpBox = h('div', { class: 'tcp-help', hidden: true });
      function renderHelp(show) {
        helpBox.replaceChildren();
        if (show && q.helpTools) {
          helpBox.hidden = false;
          helpBox.append(h('b', { class: 'tcp-help-t' }, U.helpTitle), h('p', { class: 'tcp-help-l' }, U.helpLead));
          var row = h('div', { class: 'tcp-help-row' });
          q.helpTools.forEach(function (t) { row.append(btn(t.label + (isHe() ? ' ‹' : ' ›'), function () { openTool(t.go); }, 'plus-btn tcp-help-go')); });
          helpBox.append(row);
        } else { helpBox.hidden = true; }
      }
      (q.options || []).forEach(function (o) {
        var b = h('button', { type: 'button', class: 'tcp-opt' + (current === o.v ? ' tcp-on' : ''), onclick: function () {
          onpick(o.v); Array.prototype.forEach.call(group.children, function (x) { x.classList.remove('tcp-on'); }); b.classList.add('tcp-on'); clearErr(); renderHelp(!!o.help);
        } }, h('span', { class: 'tcp-opt-check' }), h('span', {}, o.label));
        group.append(b);
      });
      var cur = (q.options || []).filter(function (o) { return o.v === current; })[0];
      renderHelp(cur && cur.help);
      return h('div', { class: 'tcp-field' }, h('label', { class: 'tcp-label' }, q.q), q.why ? h('p', { class: 'tcp-hint' }, q.why) : null, group, helpBox);
    }
    // real profile data, surfaced inside the questionnaire
    function connectedBlock(type) {
      var d = null; try { d = window.TCProfile && window.TCProfile.derived ? window.TCProfile.derived() : null; } catch (e) {}
      if (!d || !d.estimate) return null;
      var est = d.estimate, rows = [];
      if (Copy.depositGoals[type] && est.deposit) rows.push({ k: U.depositEst, v: money(est.deposit), go: 'deposit', g: U.seeDeposit });
      if (type === 'money' && est.grant) rows.push({ k: U.grantEst, v: money(est.grant), go: 'total', g: U.seeRights });
      if (!rows.length) return null;
      var box = h('div', { class: 'tcp-connected' }, h('span', { class: 'tcp-connected-t' }, '◆ ' + U.connectedTitle));
      rows.forEach(function (r) { box.append(h('div', { class: 'tcp-connected-row' }, h('span', { class: 'tcp-connected-k' }, r.k), h('b', { class: 'tcp-connected-v' }, r.v), btn(r.g + ' ‹', function () { openTool(r.go); }, 'plus-btn tcp-connected-go'))); });
      return box;
    }
    function quizScreen() {
      var meta = typeMeta(draft.type) || {};
      var body = h('div', { class: 'tcp-body' });
      body.append(h('h1', { class: 'tcp-title', tabindex: '-1' }, meta.label || ''));
      body.append(h('p', { class: 'tcp-sub' }, U.situationTitle));
      (Copy.questions[draft.type] || []).forEach(function (q) {
        body.append(fieldFromQ(q, draft.answers[q.id], function (v) { draft.answers[q.id] = v; }));
      });
      var cb = connectedBlock(draft.type); if (cb) body.append(cb);
      var ta = h('textarea', { class: 'tcp-textarea', rows: '2', placeholder: U.outcomePlaceholder, maxlength: '280' }, draft.outcome || '');
      ta.addEventListener('input', function () { draft.outcome = ta.value; });
      body.append(h('div', { class: 'tcp-field' }, h('label', { class: 'tcp-label' }, U.outcomeLabel), ta));
      body.append(fieldFromQ({ q: U.obstacleLabel, options: (Copy.obstacles || []).map(function (o) { return { v: o.id, label: o.label }; }) }, draft.obstacle, function (v) { draft.obstacle = v; }));
      var err = h('p', { class: 'tcp-err', hidden: true });
      return h('div', { class: 'tcp-screen' }, topbar(meta.label || '', function () { view = 'pick'; paint(); }),
        body, err, h('div', { class: 'tcp-foot' }, btn(U.next, function () {
          if (!draft.obstacle) { return showErr(err, U.obstacleLabel); }
          view = 'suggest'; paint();
        }, 'plus-btn primary tcp-primary')));
    }
    function clearErr() { var e = root && root.querySelector('.tcp-err'); if (e) e.hidden = true; }
    function showErr(err, msg) { if (err) { err.textContent = msg; err.hidden = false; try { err.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} } }

    // ---------- suggestion (app proposes the time) ----------
    function preview() { return L.buildPath({ type: draft.type, today: todayISO(), answers: draft.answers, obstacle: draft.obstacle, outcome: draft.outcome, pace: draft.pace, deadline: draft.deadline || '' }, Copy); }
    function suggestScreen() {
      var meta = typeMeta(draft.type) || {};
      var pv = preview();
      var body = h('div', { class: 'tcp-body' });
      body.append(h('h1', { class: 'tcp-title', tabindex: '-1' }, greet(U.suggestTitle)));
      body.append(h('p', { class: 'tcp-sub' }, U.suggestLead));

      // the proposal card
      body.append(h('div', { class: 'tcp-propose' },
        h('span', { class: 'tcp-propose-ill' }, illu ? illu(meta.icon, 30) : null),
        h('div', { class: 'tcp-propose-body' },
          h('b', { class: 'tcp-propose-time' }, timeLabel(pv.totalWeeks)),
          h('span', { class: 'tcp-propose-sub' }, U.targetApprox + ': ' + fmtMonth(pv.targetDate) + ' · ' + pv.milestones.length + ' ' + U.stepsCount))));
      if (pv.warning === 'tight') body.append(h('div', { class: 'tcp-warn' }, U.warnTight));

      // pace selector (live)
      var paceRow = h('div', { class: 'tcp-pace' });
      (Copy.paces || []).forEach(function (pc) {
        paceRow.append(h('button', { type: 'button', class: 'tcp-pace-opt' + (draft.pace === pc.id ? ' tcp-on' : ''), onclick: function () { draft.pace = pc.id; paint(); } },
          h('b', {}, pc.label), h('small', {}, pc.note)));
      });
      body.append(h('div', { class: 'tcp-field' }, h('label', { class: 'tcp-label' }, U.paceLabel), paceRow, h('p', { class: 'tcp-hint' }, U.retune)));

      // optional exact deadline
      var hasD = !!draft.deadline;
      var toggle = h('button', { type: 'button', class: 'tcp-deadline-toggle' + (hasD ? ' tcp-on' : ''), onclick: function () { if (draft.deadline) { draft.deadline = ''; } else { draft.deadline = pv.targetDate; } paint(); } }, (hasD ? '✓ ' : '+ ') + U.haveDeadline);
      body.append(h('div', { class: 'tcp-field' }, toggle));
      if (hasD) {
        var di = h('input', { type: 'date', class: 'tcp-input tcp-date', min: todayISO(), value: draft.deadline });
        di.addEventListener('change', function () { if (di.value && di.value >= todayISO()) { draft.deadline = di.value; paint(); } });
        body.append(h('div', { class: 'tcp-field' }, h('label', { class: 'tcp-label' }, U.deadlineLabel), di));
      }

      return h('div', { class: 'tcp-screen' }, topbar(meta.label || '', function () { view = 'quiz'; paint(); }),
        body, h('div', { class: 'tcp-foot' }, btn(U.buildNow, buildIt, 'plus-btn primary tcp-primary')));
    }
    function buildIt() {
      var path = preview();
      var rec = Store.create(path); goalForType(path.type, true);
      if (toast) toast(U.created);
      try { window.MomentumStats && window.MomentumStats.track('path', 'create_' + draft.type); } catch (e) {}
      openId = rec.id; view = 'road'; paint();
    }

    // ---------- roadmap ----------
    function roadScreen(id) {
      var p = locPath(Store.get(id));
      if (!p) { view = 'home'; return homeScreen(); }
      var meta = typeMeta(p.type) || {}, pr = L.progress(p), next = L.nextMilestone(p);
      var body = h('div', { class: 'tcp-body' });

      body.append(h('div', { class: 'tcp-road-head' },
        h('div', { class: 'tcp-road-head-txt' }, h('h1', { class: 'tcp-title', tabindex: '-1' }, meta.label || p.type),
          h('p', { class: 'tcp-road-meta' }, timeLabel(p.totalWeeks || 1) + ' · ' + U.targetApprox + ' ' + fmtMonth(p.targetDate))),
        ring(pr.pct)));
      var tm = trailMap(p); if (tm) body.append(tm);
      if (p.outcome) body.append(h('p', { class: 'tcp-outcome' }, '״' + p.outcome + '״'));
      if (next) body.append(nextActionCard(p, next, U.nextAction));
      else body.append(h('div', { class: 'tcp-hero tcp-hero-done' }, h('b', { class: 'tcp-hero-t' }, U.allDone)));

      if (p.planLine) body.append(h('div', { class: 'tcp-plan' }, h('b', {}, U.planLine + ' '), h('span', {}, p.planLine)));

      if ((p.milestones || []).some(isOverdue)) body.append(h('div', { class: 'tcp-catchup' },
        h('span', { class: 'tcp-catchup-t' }, U.behind),
        btn(U.catchUp, function () { catchUp(p); paint(); }, 'plus-btn tcp-catchup-btn')));

      body.append(h('div', { class: 'tcp-road-actions' },
        btn('' + U.allToCal, function () { downloadICS('my-path.ics', p.milestones); }, 'plus-btn tcp-cal-all'),
        btn(U.editTarget, function () { retune(p); }, 'plus-btn tcp-mini'),
        btn(U.deletePath, function () { if (confirm(U.deleteConfirm)) { Store.remove(p.id); if (!Store.list().some(function (x) { return x.type === p.type; })) goalForType(p.type, false); view = 'home'; openId = null; paint(); } }, 'plus-btn tcp-mini tcp-danger')));

      var tl = h('ol', { class: 'tcp-tl' });
      p.milestones.forEach(function (m, i) { tl.append(milestoneItem(p, m, i, next && m.key === next.key)); });
      body.append(tl);
      body.append(h('p', { class: 'tcp-hint tcp-cal-note' }, U.calNote));

      return h('div', { class: 'tcp-screen tcp-road' }, topbar(meta.label || '', function () { view = 'home'; openId = null; paint(); }), body);
    }
    // owner, 3 Dec 2026: "the steps are shallow" — each step says how to do it, opens the Companion on it, and keeps what you decided
    // one personal line inside a step, only from what the app already knows (owner, 3 Dec 2026: "the steps should be personal")
    function forYou(type, key) {
      var p = null, d = null, P1 = {}; try { p = window.TCProfile.get(); d = window.TCProfile.derived(); } catch (e) {}
      try { P1 = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}'); } catch (e) {}
      if (!p) return '';
      var he = isHe(), e = p.education || {}, est = d && d.estimate, nis = function (n) { return Math.round(n).toLocaleString(he ? 'he-IL' : 'en-US') + ' ₪'; };
      var DEP = { degree: ['psychoReg', 'funding'], job: ['training'], business: ['funding'], marriage: ['deposit'], license: ['fund'], home: ['deposit'] };
      if (est && est.deposit && (DEP[type] || []).indexOf(key) >= 0) return he ? 'הפיקדון שלך לפי ההערכה באפליקציה: כ-' + nis(est.deposit) + '. הסכום המדויק מופיע באזור האישי.' : 'Your deposit by the app\'s estimate: about ' + nis(est.deposit) + '. The exact amount is in the personal area.';
      if (type === 'travel' && key === 'budget' && est && est.grant) return he ? 'המענק שלך לפי ההערכה: כ-' + nis(est.grant) + '. את המענק אפשר להוציא על מה שרוצים, גם על הטיול.' : 'Your grant by the estimate: about ' + nis(est.grant) + '. The grant can be spent on anything, the trip included.';
      if (type === 'degree' && key === 'bagrut') {
        if (e.bagrut === 'full') return he ? 'סימנת שיש לך בגרות מלאה, אז כנראה אפשר לדלג על השלב הזה. כדאי רק לוודא שהיחידות מתאימות לחוג.' : 'You marked a full bagrut, so you can probably skip this step. Just check the units fit the programme.';
        if (e.bagrut === 'partial') return he ? 'סימנת בגרות חלקית: כאן משלימים בדיוק את מה שחסר לחוג שבחרת.' : 'You marked a partial bagrut: here you complete exactly what the programme needs.';
        if (e.bagrut === 'none' || e.bagrut === 'no12') return he ? 'סימנת שאין לך בגרות: מכינה קדם-אקדמית או השלמת בגרות פותחות את הדרך לתואר.' : 'You marked no bagrut: a pre-academic mechina or completing bagrut opens the way to a degree.';
      }
      if (type === 'degree' && key === 'psychoExam' && e.psychometric === 'done') return he ? 'סימנת שכבר עשית פסיכומטרי. אם הציון מספיק לחוג, אפשר לסמן את השלב כבוצע.' : 'You marked the psychometric as done. If the score is enough for the programme, mark this step done.';
      if (key === 'preferred' && d && d.mode !== 'pre' && d.monthsSinceDischarge != null) {
        var left = 24 - d.monthsSinceDischarge;
        if (left <= 0) return he ? 'חלון 24 החודשים לעבודה מועדפת עבר (ימי מילואים יכולים להאריך אותו, כדאי לבדוק מול ביטוח לאומי).' : 'Your 24-month preferred-work window has passed (reserve days can extend it, check with National Insurance).';
        if (left < 6) return he ? 'נשארו רק כ-' + left + ' חודשים בחלון, ונדרשים 6 חודשי עבודה מלאים. כדאי לבדוק מול ביטוח לאומי לפני שמתחילים.' : 'Only about ' + left + ' months are left in the window, and 6 full months are needed. Check with National Insurance first.';
        return he ? 'נשארו לך כ-' + left + ' חודשים בחלון של 24 החודשים, ונדרשים 6 חודשי עבודה מלאים.' : 'About ' + left + ' months are left in your 24-month window, and 6 full months of work are needed.';
      }
      if (type === 'job' && key === 'cv') { var cvh = P1.cv && P1.cv.headline, jt = P1.guided && P1.guided.jobTarget;
        if (cvh) return he ? 'כבר התחלת קורות חיים לתפקיד: ' + cvh + '. נשאר לחדד ולשלוח.' : 'You already started a CV for: ' + cvh + '. What is left is sharpening and sending it.';
        if (jt) return he ? 'לפי שאלון ההתאמה, כדאי לכוון את קורות החיים לתחום: ' + jt + '.' : 'From the fit questionnaire, aim the CV at: ' + jt + '.'; }
      if (type === 'job' && key === 'interview' && P1.simTarget) return he ? 'אפשר לתרגל ראיון לתפקיד שכבר כתבת: ' + P1.simTarget + '.' : 'You can practise an interview for the job you wrote: ' + P1.simTarget + '.';
      if (key === 'rights') { try { var T = window.TCBenefits && window.TCBenefits.tiers ? window.TCBenefits.tiers() : null; if (T && T.top.length) return he ? 'יש ' + T.top.length + ' הטבות שמתאימות לך במיוחד. הן מחכות במסך "מה מתאים לי".' : T.top.length + ' benefits fit you most. They are on the "What fits me" screen.'; } catch (e2) {} }
      return '';
    }
    function stepHow(type, m, pathId, open) {
      var H = window.TCPathHow && window.TCPathHow.get(type, m.key); if (!H) return null;
      var he = isHe(), list = (he ? H.he : H.en) || [];
      // what the fit questionnaire already knows about this step: shown here, and its "which field" quiz is not offered again (owner, 3 Dec 2026)
      var known = '', G0 = {}; try { G0 = (JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}').guided) || {}; } catch (e) {}
      if (type === 'degree' && m.key === 'explore' && G0.studyTarget) known = G0.studyTarget;
      if (type === 'job' && m.key === 'target' && G0.jobTarget) known = G0.jobTarget;
      var body = h('div', { class: 'tcp-how-body' },
        known ? h('p', { class: 'tcp-known' }, (he ? 'כבר ענית בשאלון ההתאמה: ' : 'You already answered in the fit questionnaire: ') + known + (he ? '. עכשיו נשאר לבדוק את הפרטים.' : '. What is left is checking the details.')) : null,
        (function () { var fy = forYou(type, m.key); return fy ? h('p', { class: 'tcp-known tcp-foryou' }, fy) : null; })(),
        h('ul', { class: 'tcp-how-list' }, list.map(function (x) { return h('li', {}, x); })));
      var acts = h('div', { class: 'tcp-how-acts' });
      if (H.ask && ctx.openTopic) acts.append(btn(he ? 'לפרק את זה עם המלווה ‹' : 'Work it out with the Companion ›', function () {
        try { sessionStorage.setItem('mp-from-path', JSON.stringify({ pathId: pathId, key: m.key, title: m.title })); } catch (e) {}
        ctx.openTopic('', H.ask[he ? 0 : 1]);
      }, 'plus-btn tcp-ask'));
      if (H.go && H.go !== m.go) acts.append(btn((he ? 'לפתוח את הכלי' : 'Open the tool') + (he ? ' ‹' : ' ›'), function () { openTool(H.go); }, 'plus-btn tcp-how-go'));
      var note = h('textarea', { class: 'tcp-note', rows: '2', maxlength: '600', placeholder: he ? 'מה החלטתי או עשיתי (נשמר כאן)' : 'What I decided or did (kept here)', 'aria-label': he ? 'הערה לצעד: ' + m.title : 'Note for this step: ' + m.title });
      note.value = m.note || '';
      var tmr = 0;
      note.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(function () { try { var pp = Store.get(pathId); if (!pp) return; Store.update(pathId, { milestones: pp.milestones.map(function (x) { return x.key === m.key ? Object.assign({}, x, { note: note.value.slice(0, 600) }) : x; }) }); } catch (e) {} }, 300); });
      body.append(acts, note);
      var d = h('details', { class: 'tcp-how', open: open || !!m.note || undefined }, h('summary', {}, he ? 'איך עושים את זה' : 'How to do it'), body);
      return d;
    }
    function milestoneItem(p, m, i, isNext) {
      var over = isOverdue(m);
      var li = h('li', { class: 'tcp-step domain-' + (m.domain || 'life') + (m.done ? ' tcp-done' : '') + (isNext ? ' tcp-next' : '') + (over ? ' tcp-overdue' : '') + (i === p.milestones.length - 1 ? ' tcp-goal' : '') });
      var node = h('button', { type: 'button', class: 'tcp-node', 'aria-pressed': String(!!m.done), 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { if (!m.done) { try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {} } Store.setMilestoneDone(p.id, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'tcp-step-row' });
      if (m.go) row.append(btn((m.actionLabel || U.openTool) + (isHe() ? ' ‹' : ' ›'), function () { openTool(m.go); }, 'plus-btn tcp-step-go'));
      if (m.url) row.append(h('a', { class: 'plus-btn tcp-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      row.append(btn(U.toCal, function () { downloadICS('step-' + m.key + '.ics', [m]); }, 'plus-btn tcp-step-cal'));
      row.append(btn(m.done ? U.done + ' ✓' : U.markDone, function () { if (!m.done) { try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {} } Store.setMilestoneDone(p.id, m.key, !m.done); paint(); }, 'plus-btn tcp-step-do' + (m.done ? ' tcp-on' : '')));
      var card = h('div', { class: 'tcp-step-card' },
        h('div', { class: 'tcp-step-top' }, h('span', { class: 'tcp-step-date' }, fmtMonth(m.date)),
          over ? h('span', { class: 'tcp-step-late' }, U.late) : (isNext ? h('span', { class: 'tcp-step-badge' }, U.nextAction) : null)),
        h('b', { class: 'tcp-step-t' }, m.title), h('p', { class: 'tcp-step-d' }, m.detail), stepHow(p.type, m, p.id, isNext), row);
      li.append(node, card);
      return li;
    }
    function retune(p) {
      // cycle pace relaxed→normal→focused, re-date, keep done flags
      var order = (Copy.paces || []).map(function (x) { return x.id; });
      var idx = order.indexOf(p.pace); var nextPace = order[(idx + 1) % order.length] || 'normal';
      var rebuilt = L.buildPath({ type: p.type, today: todayISO(), answers: p.answers, obstacle: p.obstacle, outcome: p.outcome, pace: nextPace }, Copy);
      var done = {}; (p.milestones || []).forEach(function (m) { if (m.done) done[m.key] = true; });
      rebuilt.milestones.forEach(function (m) { if (done[m.key]) m.done = true; });
      Store.update(p.id, { pace: nextPace, targetDate: rebuilt.targetDate, totalWeeks: rebuilt.totalWeeks, milestones: rebuilt.milestones, warning: rebuilt.warning });
      if (toast) toast(U.pacePrefix + ((Copy.paces.filter(function (x) { return x.id === nextPace; })[0] || {}).label || ''));
      paint();
    }

    // ---------- integrated journey ----------
    function goalTag(type) { return 'g-' + type; }
    function combinedScreen() {
      var paths = Store.list().map(locPath);
      var cj = L.combineJourney(paths, todayISO(), Copy);
      if (!cj) { view = 'home'; return homeScreen(); }
      var pr = L.progress(cj), next = L.nextMilestone(cj);
      var body = h('div', { class: 'tcp-body' });
      body.append(h('div', { class: 'tcp-road-head' },
        h('div', { class: 'tcp-road-head-txt' }, h('h1', { class: 'tcp-title', tabindex: '-1' }, greet(U.combinedTitle)),
          h('p', { class: 'tcp-road-meta' }, timeLabel(cj.totalWeeks || 1) + ' · ' + U.targetApprox + ' ' + fmtMonth(cj.targetDate))),
        ring(pr.pct)));
      body.append(h('p', { class: 'tcp-sub' }, U.combinedLead));
      var tm = trailMap({ milestones: cj.milestones }); if (tm) body.append(tm);
      var legend = h('div', { class: 'tcp-legend' });
      paths.forEach(function (p) { var m = typeMeta(p.type) || {}; legend.append(h('span', { class: 'tcp-tag ' + goalTag(p.type) }, m.label || p.type)); });
      body.append(legend);
      if (cj.insights && cj.insights.length) {
        var ins = h('div', { class: 'tcp-insights' }, h('b', { class: 'tcp-insights-t' }, '◆ ' + U.combinedWhy));
        cj.insights.forEach(function (t) { ins.append(h('p', { class: 'tcp-insight' }, t)); });
        body.append(ins);
      }
      body.append(h('div', { class: 'tcp-road-actions' },
        btn('' + U.allToCal, function () { downloadICS('my-journey.ics', cj.milestones); }, 'plus-btn tcp-cal-all')));
      var tl = h('ol', { class: 'tcp-tl' });
      cj.milestones.forEach(function (m, i) { tl.append(combinedItem(cj, m, i, m === next)); });
      body.append(tl);
      return h('div', { class: 'tcp-screen tcp-road' }, topbar(U.combinedTitle, function () { view = 'home'; paint(); }), body);
    }
    function combinedItem(cj, m, i, isNext) {
      var meta = typeMeta(m.goalType) || {}, over = isOverdue(m);
      var li = h('li', { class: 'tcp-step domain-' + (m.domain || 'life') + (m.done ? ' tcp-done' : '') + (isNext ? ' tcp-next' : '') + (over ? ' tcp-overdue' : '') });
      var node = h('button', { type: 'button', class: 'tcp-node', 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { if (!m.done) { try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {} } Store.setMilestoneDone(m.pathId, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'tcp-step-row' });
      if (m.go) row.append(btn((m.actionLabel || U.openTool) + (isHe() ? ' ‹' : ' ›'), function () { openTool(m.go); }, 'plus-btn tcp-step-go'));
      if (m.url) row.append(h('a', { class: 'plus-btn tcp-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      row.append(btn(m.done ? U.done + ' ✓' : U.markDone, function () { if (!m.done) { try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {} } Store.setMilestoneDone(m.pathId, m.key, !m.done); paint(); }, 'plus-btn tcp-step-do' + (m.done ? ' tcp-on' : '')));
      var card = h('div', { class: 'tcp-step-card' },
        h('div', { class: 'tcp-step-top' }, h('span', { class: 'tcp-tag ' + goalTag(m.goalType) }, meta.label || m.goalType),
          over ? h('span', { class: 'tcp-step-late' }, U.late) : h('span', { class: 'tcp-step-date' }, fmtMonth(m.date))),
        h('b', { class: 'tcp-step-t' }, m.title), h('p', { class: 'tcp-step-d' }, m.detail), stepHow(m.goalType, m, m.pathId, isNext), row);
      li.append(node, card);
      return li;
    }

    // ---------- standalone money-split helper ----------
    function moneyEstimate() { try { var d = window.TCProfile && window.TCProfile.derived ? window.TCProfile.derived() : null; return (d && d.estimate) || null; } catch (e) { return null; } }
    function depositGoalLabel() {
      var map = U.goalWordMap || {};
      var types = Store.list().map(function (p) { return p.type; });
      for (var kk in map) { if (types.indexOf(kk) >= 0) return map[kk]; }
      try { var sel = (profile() && profile().goals && profile().goals.selected) || [], gm = Copy.onboardingGoalMap || {};
        for (var i = 0; i < sel.length; i++) { var t = gm[sel[i]]; if (map[t]) return map[t]; } } catch (e) {}
      return '';
    }
    function potCard(kind, title, tag, amount, desc, estLabel) {
      return h('div', { class: 'tcp-pot pot-' + kind },
        h('div', { class: 'tcp-pot-top' }, h('b', { class: 'tcp-pot-t' }, title), h('span', { class: 'tcp-pot-tag' }, tag)),
        h('div', { class: 'tcp-pot-amt' + (amount ? '' : ' tcp-pot-na') }, amount ? money(amount) : '—',
          amount ? h('span', { class: 'tcp-pot-est' }, estLabel) : null),
        h('p', { class: 'tcp-pot-d' }, desc));
    }
    function splitRow(kind, label, amount, why, from) {
      return h('div', { class: 'tcp-splitrow split-' + kind },
        h('div', { class: 'tcp-split-main' }, h('b', { class: 'tcp-split-l' }, label), h('span', { class: 'tcp-split-amt' }, amount)),
        h('div', { class: 'tcp-split-sub' }, h('span', { class: 'tcp-split-from' }, from), why ? h('span', { class: 'tcp-split-why' }, ' · ' + why) : null));
    }
    function renderMoneySplit() {
      pickCopy();
      try { window.MomentumStats && window.MomentumStats.track('path', 'moneysplit', { once: true }); } catch (e) {} 
      var MC = Copy.money, est = moneyEstimate();
      var grant = est && est.grant ? est.grant : null, deposit = est && est.deposit ? est.deposit : null;
      var body = h('div', { class: 'tcp-body' });
      body.append(h('h1', { class: 'tcp-title', tabindex: '-1' }, greet(MC.title)), h('p', { class: 'tcp-sub' }, MC.lead));
      var pots = h('div', { class: 'tcp-pots' },
        potCard('grant', MC.grantTitle, MC.grantTag, grant, MC.grantDesc, MC.estimateLabel),
        potCard('dep', MC.depositTitle, MC.depositTag, deposit, MC.depositDesc, MC.estimateLabel));
      body.append(pots);
      if (est) body.append(h('p', { class: 'tcp-hint tcp-est-note' }, MC.estimateNote));
      else body.append(h('p', { class: 'tcp-hint' }, MC.noData));
      var ap = h('div', { class: 'tcp-approved' }, h('b', { class: 'tcp-approved-t' }, MC.approvedTitle));
      var al = h('div', { class: 'tcp-approved-list' }); MC.approved.forEach(function (a) { al.append(h('span', { class: 'tcp-approved-chip' }, a)); }); ap.append(al);
      body.append(ap);
      body.append(h('h2', { class: 'tcp-plan-h' }, MC.planTitle));
      body.append(h('p', { class: 'tcp-hint' }, MC.planNote));
      var plan = h('div', { class: 'tcp-splitplan' }), goalLabel = depositGoalLabel();
      if (grant) {
        var emerg = Math.min(Math.round(grant * 0.6 / 100) * 100, 9000), flex = Math.max(0, grant - emerg);
        plan.append(splitRow('grant', MC.emergency, money(emerg), MC.emergencyWhy, MC.fromGrant));
        plan.append(splitRow('grant', MC.flexible, money(flex), MC.flexibleWhy, MC.fromGrant));
      }
      if (deposit) plan.append(splitRow('dep', goalLabel || MC.approved[0], money(deposit), goalLabel ? MC.toGoalWhy : '', MC.fromDeposit));
      if (!grant && !deposit) plan.append(h('p', { class: 'tcp-hint' }, MC.noData));
      body.append(plan);
      if (goalLabel && deposit) body.append(h('p', { class: 'tcp-signup-note' }, '✓ ' + MC.fromSignupMoney));
      var tips = h('div', { class: 'tcp-insights' }, h('b', { class: 'tcp-insights-t' }, '◆ ' + MC.tipsTitle));
      MC.tips.forEach(function (t) { tips.append(h('p', { class: 'tcp-insight' }, t)); });
      body.append(tips);
      body.append(h('div', { class: 'tcp-road-actions' },
        btn(MC.openDeposit, function () { openTool('deposit'); }, 'plus-btn tcp-cal-all'),
        btn(MC.openBudget, function () { openTool('budgetplan'); }, 'plus-btn tcp-mini'),
        btn(MC.openRights, function () { openTool('total'); }, 'plus-btn tcp-mini')));
      return h('div', { class: 'tcp-root', dir: isHe() ? 'rtl' : 'ltr', lang: isHe() ? 'he' : 'en' }, h('div', { class: 'tcp-screen tcp-road' }, body));
    }

    return { pages: { path: render, moneysplit: renderMoneySplit },
      heads: { path: { icon: 'map', title: ['My Path', 'המסלול שלי'] }, moneysplit: { icon: 'wallet', title: ['Splitting your money', 'חלוקת הכסף'] } } };
  };
})();

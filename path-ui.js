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
  function startedPath(x) { return (x.milestones || []).some(function (m) { return m.done || (m.note && String(m.note).trim()) || (m.work && (((m.work.ideas || []).length) || ((m.work.talk || []).length))); }); }   // a note, an idea or a talk with the Companion counts as work started: it is never rebuilt away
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
    /* A step the app can help with offers its tool, and the tool offers the way back (owner, 3 Dec 2026:
     * "every task the site can help with should offer to open the tool, and then a back button to My Path").
     * ref = { pathId, key, title }: the step the tool was opened from. Kept for this visit only (sessionStorage). */
    function openTool(go, ref) {
      if (!go) return;
      if (ref && ref.pathId && ref.key) rememberReturn(go, ref);
      try { showPage(go); } catch (e) {}
    }
    // a link inside a step (a screen named in its text) opens the tool with the same way back as the step's own button
    try { window.__tcpOpenFromStep = function (go, el) { var c = el && el.closest && el.closest('[data-k]'), k = c && c.getAttribute('data-k'), i = k ? k.indexOf(':') : -1; if (i < 0) return false;
      var pid = k.slice(0, i), key = k.slice(i + 1), pp = Store.get(pid), m = pp && (pp.milestones || []).filter(function (x) { return x.key === key; })[0]; if (!m) return false;
      openTool(go, { pathId: pid, key: key, title: m.title }); return true; }; } catch (e) {}
    // a tool that belongs to a step of the person's path: the first open step it serves (for the "part of My Path" line on the tool)
    try { window.__tcpStepForTool = function (go) { var out = null; try { Store.list().some(function (p) { return (p.milestones || []).some(function (m) {
        if (m.done) return false; var mm = Object.assign({ pathId: p.id, goalType: p.type }, m); if (stepTools(p.type, mm).some(function (t) { return t.go === go; })) { out = { pathId: p.id, key: m.key, title: m.title, goal: (typeMeta(p.type) || {}).label || '' }; return true; } return false; }); }); } catch (e) {} return out; };
      // going to that step from the tool: My Path opens on it, and asks whether it is done
      window.__tcpGoStep = function (go, ref) { try { rememberReturn(go, ref); } catch (e) {} try { showPage('path'); } catch (e) {} }; } catch (e) {}
    // the next open step across the person's paths (the nearest date first), for Home, the chat and the day's step
    try { window.__tcpNextStep = function () { var best = null; try { Store.list().forEach(function (p) { var m = (p.milestones || []).filter(function (x) { return !x.done; })[0]; if (!m) return; var c = { pathId: p.id, key: m.key, title: m.title, date: m.date || '', goal: (typeMeta(p.type) || {}).label || '', type: p.type };
          if (!best || (c.date && (!best.date || c.date < best.date))) best = c; }); } catch (e) {} return best; }; } catch (e) {}
    function hasPage(id) { try { return id !== 'path' && !!(ctx.PAGES && ctx.PAGES[id]); } catch (e) { return false; } }
    function toolName(go) { var t = ''; try { t = ctx.pageTitle ? ctx.pageTitle(go) : ''; } catch (e) {} return String(t || go).replace(/[?？]\s*$/, ''); }
    // the tools for one step: the step's own tool first, then the one its "how to" points to
    function stepTools(type, m) {
      var out = [], add = function (go) { if (go && hasPage(go) && !out.some(function (x) { return x.go === go; })) out.push({ go: go, name: toolName(go) }); };
      var tplOf = function (C) { return (((C && C.templates) || {})[type] || []).filter(function (x) { return x.key === m.key; })[0] || {}; };
      add(m.go || tplOf(Copy).go || tplOf(window.TCPathCopy).go);
      var H = window.TCPathHow && window.TCPathHow.get(type, m.key); if (H) add(H.go);
      return out;
    }
    var TOOL_WHAT = {
      profile: ['כמה חלקים קצרים על השירות, התיכון וסגנון העבודה שלך. מה שממלאים נשמר, ומכוון את ההמלצות, קורות החיים והראיון.', 'A few short parts about your service, school and work style. What you fill in is kept and shapes the suggestions, your CV and interview practice.'],
      professions: ['מקצועות עם שכר, דרישות ודרך כניסה. אפשר לשמור עד ארבעה ולהשוות ביניהם.', 'Professions with pay, requirements and the way in. Save up to four and compare them.'],
      fieldquiz: ['שאלון קצר שמציע תחומים שמתאימים לך. התוצאה נשמרת ומופיעה גם כאן.', 'A short quiz that suggests fields that fit you. The result is kept and shows here too.'],
      studypaths: ['משווים מסלולי לימוד והשלמה לפי המצב שלך היום: מה פתוח בפניך ומה צריך קודם.', 'Compare study and completion paths by where you stand today: what is open to you and what comes first.'],
      degrees: ['תארים ומוסדות: תנאי קבלה, משך ועלות, כדי לבחור לאן להגיש.', 'Degrees and institutions: entry terms, length and cost, to choose where to apply.'],
      scholarships: ['המלגות שמתאימות לפרטים שלך ומתי כל אחת נסגרת. מסמנים בכוכב, והרשימה שלך נשמרת.', 'The scholarships that fit your details and when each closes. Star them and your list is kept.'],
      psychometric: ['בוחרים מועד מבחן ומקבלים תוכנית לימוד לאחור ממנו. ציוני התרגול נשמרים על גרף.', 'Pick a test date and get a study plan built back from it. Practice scores are kept on a chart.'],
      cv: ['בונים קורות חיים שלב אחרי שלב, והשירות מתורגם לשפה אזרחית. הכול נשמר, ואפשר להוריד PDF.', 'Build a CV step by step, with your service in civilian words. Everything is kept and you can download a PDF.'],
      interviewsim: ['מתרגלים ראיון על השאלות הנפוצות ומקבלים משוב. התרגולים נשמרים.', 'Practise the common interview questions and get feedback. Your practice is kept.'],
      interviewprep: ['שאלות ראיון נפוצות ואיך לענות עליהן בשפה אזרחית.', 'Common interview questions and how to answer them in civilian words.'],
      courses: ['קורסים והכשרות, כולל כאלה שממומנים למשוחררים.', 'Courses and training, including ones funded for discharged soldiers.'],
      prefwork: ['איפה יש עבודה מועדפת ומה צריך לבדוק לפני שמתחילים.', 'Where preferred work is and what to check before you start.'],
      employers: ['מעסיקים לפי אזור, ו"ההגשות שלי": כל מקום שהגשת אליו ובאיזה שלב הוא. נשמר בטלפון.', 'Employers by area, and "My applications": every place you applied to and where it stands. Kept on this phone.'],
      payslip: ['בודקים את התלוש: מה כל שורה אומרת ואם נקודות הזיכוי נכנסו.', 'Check your payslip: what each line means and whether your tax points are in.'],
      bigtrip: ['רשימת הכנות לטיול: כסף, מסמכים, בריאות ובטיחות. מה שמסמנים נשמר.', 'A trip checklist: money, documents, health and safety. What you tick is kept.'],
      budgetplan: ['כותבים הכנסות והוצאות ורואים כמה נשאר בחודש. הכול נשמר בטלפון.', 'Write income and costs and see what is left each month. All kept on this phone.'],
      grantplan: ['מחלקים את מענק השחרור לפי מה שחשוב לך, ורואים כמה נשאר לכל דבר.', 'Split the discharge grant by what matters to you and see what is left for each part.'],
      deposit: ['כמה יש לך בפיקדון, למה מותר להשתמש בו ואיך מגישים בקשה.', 'How much your deposit holds, what it can pay for and how to apply.'],
      deadlines: ['המועדים האישיים שלך לפי תאריך השחרור, ומה עוד פתוח.', 'Your own dates from your discharge date, and what is still open.'],
      insurance: ['אילו ביטוחים צריך ומה לבדוק בכל אחד.', 'Which insurance you need and what to check in each.'],
      entrepreneurship: ['מסלולי מימון, ליווי ורישום לפתיחת עסק.', 'Funding, mentoring and registration for starting a business.'],
      mentoring: ['ליווי אישי ומנטורים בחינם למשוחררים.', 'Free personal mentoring for discharged soldiers.'],
      apartment: ['כמה שכירות מתאימה לך, וכמה עולה המעבר ביום הכניסה.', 'How much rent fits you and what moving in costs on the day.'],
      costliving: ['השכירות שלך מול הממוצע בעיר, ושתי ערים זו מול זו.', 'Your rent against the city average, and two cities side by side.'],
      matches: ['ההטבות שמתאימות לפרטים שלך, מסודרות לפי מה שהכי חשוב.', 'The benefits that fit your details, most important first.'],
      total: ['כל מה שאולי מגיע לך אחרי השחרור, במקום אחד.', 'Everything you may get after discharge, in one place.'],
      feel: ['בדיקה קצרה של מצב הרוח, ומה יכול לעזור עכשיו.', 'A short mood check, and what can help right now.'],
      guided: ['כמה שאלות קצרות שנותנות כיוון ראשון ותוכנית.', 'A few short questions that give a first direction and a plan.'],
      workerrights: ['הזכויות שלך בעבודה: שכר, שעות ותלוש.', 'Your rights at work: pay, hours and payslip.']
    };
    function toolWhat(go) { var t = TOOL_WHAT[go]; return t ? t[isHe() ? 0 : 1] : ''; }
    function toolOffer(type, m, pathId) {
      var tools = stepTools(type, m); if (!tools.length) return null;
      var he = isHe(), main = tools[0], ref = { pathId: pathId, key: m.key, title: m.title };
      var box = h('div', { class: 'tcp-tool-offer' + (m.done ? ' is-done' : '') },
        h('span', { class: 'tcp-to-eyebrow' }, he ? 'יש לזה כלי באפליקציה' : 'There is a tool for this in the app'),
        toolWhat(main.go) ? h('p', { class: 'tcp-to-what' }, toolWhat(main.go)) : null,
        h('button', { type: 'button', class: 'tcp-to-main', onclick: function () { openTool(main.go, ref); } },
          h('span', { class: 'tcp-to-txt' }, h('b', {}, (he ? 'לפתוח את ' : 'Open ') + '"' + main.name + '"'),
            h('small', {}, he ? 'בסיום יש כפתור שמחזיר לכאן' : 'A button brings you back here when you are done')),
          h('span', { class: 'tcp-to-arr', 'aria-hidden': 'true' }, he ? '‹' : '›')));
      if (tools.length > 1) box.append(h('div', { class: 'tcp-to-more' }, h('span', {}, he ? 'עוד כלי שעוזר:' : 'Also helps:'),
        tools.slice(1).map(function (t) { return h('button', { type: 'button', class: 'tcp-to-alt', onclick: function () { openTool(t.go, ref); } }, t.name); })));
      return box;
    }
    // ---------- the way back: a "Back to My Path" ticket on the tool's screen ----------
    var backBar = null, backObs = null, RETURN_KEY = 'tcp-return';
    function readReturn() {
      var r = null; try { r = JSON.parse(sessionStorage.getItem(RETURN_KEY) || 'null'); } catch (e) {}
      return r && r.pathId && r.key && Date.now() - (r.t || 0) < 6 * 36e5 ? r : null;
    }
    function rememberReturn(go, ref) {
      var r = { pathId: ref.pathId, key: ref.key, title: ref.title || '', tool: go, toolName: toolName(go), view: view, openId: openId, t: Date.now() };
      try { sessionStorage.setItem(RETURN_KEY, JSON.stringify(r)); } catch (e) {}
      try { var pp = Store.get(ref.pathId); if (pp) Store.update(pp.id, { milestones: pp.milestones.map(function (y) {
        if (y.key !== ref.key) return y; var v = (y.visits || []).filter(function (x) { return x.go !== go; }); v.push({ go: go, at: new Date().toISOString() }); return Object.assign({}, y, { visits: v.slice(-8) }); }) }); } catch (e) {}
      watchPage();
    }
    function forgetReturn() { try { sessionStorage.removeItem(RETURN_KEY); } catch (e) {} hideBackBar(); }
    function hideBackBar() { try { document.documentElement.classList.remove('tcp-has-back'); } catch (e) {} if (!backBar) return; backBar.classList.remove('is-in'); backBar.hidden = true; }
    function showBackBar(r) {
      var he = isHe();
      if (!backBar) { backBar = h('div', { class: 'tcp-backbar', hidden: true }); document.body.append(backBar); }
      backBar.dir = he ? 'rtl' : 'ltr'; backBar.lang = he ? 'he' : 'en';
      // the tool's work is done (the quiz taken, the CV filled, a date chosen...): the bar says so and leads back to tick the step
      var done = false; try { var pg0 = document.getElementById('plusPage'); done = !!(window.__mpToolDone && pg0 && window.__mpToolDone(pg0.dataset.page || r.tool)); } catch (e) {}
      backBar.classList.toggle('is-done', done);
      backBar.replaceChildren(
        h('button', { type: 'button', class: 'tcp-backbar-go', onclick: function () { try { showPage('path'); } catch (e) {} } },
          icon ? icon(done ? 'check' : 'back', 'tcp-backbar-ico') : h('span', { 'aria-hidden': 'true' }, he ? '›' : '‹'),
          h('span', { class: 'tcp-backbar-txt' }, h('b', {}, done ? (he ? 'סיימת כאן ✓ חזרה למסלול' : 'Done here ✓ Back to My Path') : (he ? 'חזרה למסלול שלי' : 'Back to My Path')),
            r.title ? h('small', {}, (done ? (he ? 'לסמן את הצעד: ' : 'Tick the step: ') : (he ? 'לצעד: ' : 'Step: ')) + r.title) : null)),
        h('button', { type: 'button', class: 'tcp-backbar-x', 'aria-label': he ? 'להסתיר את הכפתור' : 'Hide this button', onclick: forgetReturn }, '×'));
      try { document.documentElement.classList.add('tcp-has-back'); } catch (e) {}
      if (!backBar.hidden) return;
      backBar.hidden = false;
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (backBar && !backBar.hidden) backBar.classList.add('is-in'); }); });
    }
    function syncBackBar() {
      var pg = document.getElementById('plusPage'), r = readReturn();
      if (!pg || !r) { hideBackBar(); return; }
      if (pg.hidden) { forgetReturn(); return; }                          // home or the chat: the trip to the tool is over
      if (pg.dataset.page === 'path' || pg.dataset.page === 'onboarding') { hideBackBar(); return; }
      showBackBar(r);                                                     // any tool, also a second tool opened from the first
    }
    try { ['change', 'click'].forEach(function (ev) { document.addEventListener(ev, function () { if (!backBar || backBar.hidden) return; setTimeout(function () { var r = readReturn(); if (r && backBar && !backBar.hidden) showBackBar(r); }, 350); }, true); }); } catch (e) {}
    function watchPage() {
      var pg = document.getElementById('plusPage');
      if (pg && !backObs) { try { backObs = new MutationObserver(syncBackBar); backObs.observe(pg, { attributes: true, attributeFilter: ['hidden', 'data-page'] }); } catch (e) {} }
      setTimeout(syncBackBar, 0);
    }
    try { if (readReturn()) setTimeout(watchPage, 0); } catch (e) {}
    try { document.documentElement && new MutationObserver(function () { if (backBar && !backBar.hidden) { var r = readReturn(); if (r) { backBar.hidden = true; showBackBar(r); } } }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
    // back on My Path: the same screen and the same step, open, with "done?" on it
    function stepEl(k) { try { return root && root.querySelector('[data-k="' + String(k).replace(/"/g, '') + '"]'); } catch (e) { return null; } }
    function welcomeBack(r) {
      var k = r.pathId + ':' + r.key;
      setTimeout(function () {
        var el = stepEl(k); if (!el) return;
        var p = Store.get(r.pathId), m = p && (p.milestones || []).filter(function (x) { return x.key === r.key; })[0];
        var he = isHe(), target = el;
        if (m && !m.done) {
          var offer = el.querySelector('.tcp-tool-offer'), host = el.querySelector('.tcp-step-card, .tcp-jr-step-body') || el;
          var note = h('div', { class: 'tcp-cameback', role: 'status' },
            h('span', { class: 'tcp-cameback-t' }, he ? 'חזרת מ"' + (r.toolName || '') + '". הצעד הזה כבר מאחוריך?' : 'Back from "' + (r.toolName || '') + '". Is this step behind you?'),
            h('span', { class: 'tcp-cameback-acts' },
              btn(he ? 'כן, לסמן כבוצע' : 'Yes, mark it done', function () {
                try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {}
                Store.setMilestoneDone(r.pathId, r.key, true); jr.just = k; jr.enter = true; jr.open = ''; jr.tab = ''; paint();
                if (toast) toast(he ? 'סומן כבוצע ✓' : 'Marked done ✓');
              }, 'plus-btn tcp-cameback-yes'),
              btn(he ? 'עוד לא' : 'Not yet', function () { note.remove(); }, 'plus-btn tcp-cameback-no')));
          // right where the tool was offered, so the question is the first thing in view
          if (offer && offer.parentNode) offer.parentNode.insertBefore(note, offer); else host.insertBefore(note, host.firstChild);
          target = note;
        }
        el.classList.add('tcp-flash');
        setTimeout(function () { el.classList.remove('tcp-flash'); }, 1600);
        try { target.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' }); } catch (e) { try { target.scrollIntoView(); } catch (e2) {} }
      }, 90);
    }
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
      // a step named elsewhere (Home, the chat): My Path opens on it
      try { var ws = window.__tcpOpenStep; window.__tcpOpenStep = ''; if (ws && ws.indexOf(':') > 0) { jr.open = ws; jr.tab = ws; jr.goal = ''; view = 'home'; } } catch (e) {}
      var back = readReturn();
      if (back) {
        forgetReturn();
        if (back.view === 'road' && back.openId && Store.get(back.openId)) { view = 'road'; openId = back.openId; }
        else if (back.view === 'combined' || back.view === 'goals' || back.view === 'record') view = back.view;
        var bk = back.pathId + ':' + back.key, bp = Store.get(back.pathId), bm = bp && (bp.milestones || []).filter(function (x) { return x.key === back.key; })[0];
        jr.open = bk; jr.tab = bk; jr.goal = ''; if (bm && bm.done) jr.past = true;
        if (!bm) back = null;
      }
      // the back arrow inside a goal (or the combined view, or adding a goal) returns to My Path, not Home
      try { window.__mpBackHooks = window.__mpBackHooks || {}; window.__mpBackHooks.path = function () { if (view && view !== 'home') { view = 'home'; openId = null; draft = null; paint(); return true; } return false; }; } catch (e) {}
      paint();
      if (back) welcomeBack(back);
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
      else if (view === 'record') root.append(recordScreen());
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
      // plainly and the questionnaire is the one big button; picking a goal by hand stays as a quiet second way.
      // Drawn as the same night map as the full path, still without lines.
      var he = isHe(), done = guidedIsDone();
      var art = h('div', { class: 'tcp-lm-ghost', 'aria-hidden': 'true' });
      art.innerHTML = '<svg viewBox="0 0 340 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' +
        '<path class="lm-ghost-l" d="M-10 34 H120 L150 18 H360"/><path class="lm-ghost-l" d="M-10 64 H360"/><path class="lm-ghost-l" d="M-10 94 H150 L180 108 H360"/>' +
        '<line class="lm-ghost-today" x1="' + (he ? 286 : 54) + '" y1="4" x2="' + (he ? 286 : 54) + '" y2="118"/>' +
        [70, 150, 230, 300].map(function (x, i) { return '<circle class="lm-ghost-st" cx="' + x + '" cy="' + [34, 64, 94, 64][i] + '" r="6"/>'; }).join('') + '</svg>';
      return h('div', { class: 'tcp-screen tcp-empty tcp-lm-emptyscreen' },
        h('section', { class: 'tcp-lm-hero tcp-lm-empty' },
          art,
          h('h1', { class: 'tcp-title tcp-lm-empty-t', tabindex: '-1' }, greet(done ? U.emptyTitle : (he ? 'המסלול שלך מתחיל בשאלון' : 'Your path starts with the questionnaire'))),
          h('p', { class: 'tcp-lm-empty-d' }, done
            ? (he ? 'בשאלון עוד לא נבחרה מטרה שאפשר לבנות לה מסלול. בוחרים מטרה, ומקבלים צעדים ותאריכים.' : 'The questionnaire did not settle on a goal to build a path for yet. Pick one and get steps and dates.')
            : (he ? 'המסלול נבנה מהתשובות שלך בשאלון ההתאמה. כמה דקות של שאלות, ואז כל מטרה שלך הופכת לקו עם תחנות ותאריכים, ורואים כאן את כל הדרך ואת מה שעושים השבוע.' : 'Your path is built from your answers to the fit questionnaire. A few minutes of questions, then each goal becomes a line with stops and dates, and you see the whole road here, and what to do this week.')),
          h('div', { class: 'tcp-cta' }, done ? btn(U.emptyCta, startPick, 'plus-btn primary tcp-primary')
            : btn(he ? 'למלא את שאלון ההתאמה' : 'Fill in the fit questionnaire', function () { openTool('guided'); }, 'plus-btn primary tcp-primary tcp-to-guided')),
          done ? null : h('button', { type: 'button', class: 'tcp-pick-self', onclick: startPick }, he ? 'או לבחור מטרה בעצמי' : 'Or pick a goal myself')),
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
    /* ---------- My Path as a line map (owner, 3 Dec 2026: "a revolution in the design, several levels up") ----------
       Every goal is a line in its own colour and every step a station on it; a "today" line crosses them all.
       Under the map: this week — the step due now from every goal that is running — with its checklist and "done",
       which hands you to the next station; then the road, week by week. Everything else (add a goal, the goals one
       by one, the calendar, the money split, the questionnaire's plan) sits behind one quiet menu, so nothing is lost. */
    var jr = { menu: false, past: false, open: '', pct: null, seen: false, enter: false, goal: '', tab: '', just: '', celebrate: '' };
    function journeyOf(paths) {
      var cj = null; try { cj = L.combineJourney(paths, todayISO(), Copy); } catch (e) {}
      if (cj && (cj.milestones || []).length) return cj;
      // one goal: its own steps, in the same shape as the combined road
      var p = paths.filter(function (x) { return (x.milestones || []).length; })[0]; if (!p) return null;
      var label = (typeMeta(p.type) || {}).label || p.type;
      return { milestones: p.milestones.map(function (m) { return Object.assign({}, m, { pathId: p.id, goalType: p.type, goalLabel: label }); }), targetDate: p.targetDate };
    }
    function reduceMotion() { try { return document.documentElement.getAttribute('data-motion') === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
    function stepKey(m) { return m.pathId + ':' + m.key; }
    function completeStep(m, card) {
      try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {}
      var finish = function () {
        Store.setMilestoneDone(m.pathId, m.key, true);
        var p = Store.get(m.pathId), all = p && (p.milestones || []).every(function (x) { return x.done; });
        jr.enter = true; jr.open = ''; jr.just = stepKey(m); jr.tab = '';
        if (all) jr.celebrate = m.goalLabel || ((typeMeta(m.goalType) || {}).label) || '';
        paint();
        // the next stop comes into view from its title, not from the middle of the old checklist
        try { var nx = root.querySelector(all ? '.tcp-lm-cele' : '.tcp-jr-next'); if (nx && card && nx.getBoundingClientRect().top < 60) nx.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); } catch (_) {}
        if (toast) toast(all ? (isHe() ? 'השלמת מטרה שלמה!' : 'A whole goal, done!') : (isHe() ? 'כל הכבוד! עברת לתחנה הבאה' : 'Well done! On to the next stop'),
          { undo: function () { Store.setMilestoneDone(m.pathId, m.key, false); jr.enter = true; jr.just = ''; jr.celebrate = ''; paint(); } });
      };
      if (!card || reduceMotion()) return finish();
      card.classList.add('is-completing');
      setTimeout(finish, 620);
    }
    var ELLIPSIS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r=".6"/><circle cx="12" cy="12" r=".6"/><circle cx="19" cy="12" r=".6"/></svg>';
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
    function shortMonth(iso, withYear) {
      try { var d = new Date(iso + 'T12:00:00'); var m = d.toLocaleDateString(LOC(), { month: 'short' }).replace('.', ''); return withYear ? m + ' ' + String(d.getFullYear()).slice(2) : m; } catch (e) { return iso; }
    }
    function goalLanes(ms) { var out = []; ms.forEach(function (m) { if (out.indexOf(m.goalType) < 0) out.push(m.goalType); }); return out; }
    function laneLabel(ms, t) { var m = ms.filter(function (x) { return x.goalType === t; })[0]; return (m && m.goalLabel) || ((typeMeta(t) || {}).label) || t; }
    function weekEndISO() { var d = weekStart(todayISO()); d.setDate(d.getDate() + 6); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    // this week: the overall next step, and the next step of every other goal that is already running (due within two weeks)
    function focusSteps(ms, next) {
      if (jr.goal) { var g = ms.filter(function (m) { return !m.done && m.goalType === jr.goal; })[0]; return g ? [g] : []; }
      var soon = L.addWeeks(todayISO(), 2), out = next ? [next] : [];
      goalLanes(ms).forEach(function (t) {
        if (out.length >= 3 || out.some(function (o) { return o.goalType === t; })) return;
        var n = ms.filter(function (m) { return !m.done && m.goalType === t; })[0];
        if (n && n.date <= soon) out.push(n);
      });
      return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    }

    // the map itself: one lane per goal, time running from today toward the goals (right to left in Hebrew)
    function lineMap(ms, focus) {
      var he = isHe(), lanes = goalLanes(ms), today = todayISO();
      if (!lanes.length) return null;
      var doneBy = {}; ms.forEach(function (m) { if (m.done) doneBy[m.goalType] = (doneBy[m.goalType] || 0) + 1; });
      var maxDone = 0; Object.keys(doneBy).forEach(function (k) { maxDone = Math.max(maxDone, doneBy[k]); });
      // steps still ahead sit at their planned week; steps already done sit, in order, on the stretch already travelled
      var seenDone = {}, st = ms.map(function (m) {
        if (!m.done) return { m: m, d: m.date };
        seenDone[m.goalType] = (seenDone[m.goalType] || 0) + 1;
        return { m: m, d: L.addWeeks(today, -1.4 * (doneBy[m.goalType] - seenDone[m.goalType] + 1)) };
      });
      var start = L.addWeeks(today, -Math.max(2.2, 1.4 * maxDone + 1.6));
      var last = st.reduce(function (a, s) { return s.d > a ? s.d : a; }, today), end = L.addWeeks(last, 9);
      var weeks = Math.max(8, L.weeksBetween(start, end)), ppw = Math.max(19, 330 / weeks), PAD = 14;
      var W = Math.round(weeks * ppw + PAD * 2), AX = 36, LH = 58, H = AX + lanes.length * LH + 6;
      var X = function (iso) { var x = PAD + L.weeksBetween(start, iso) * ppw; return +(he ? W - x : x).toFixed(1); };
      var Y = function (i) { return AX + i * LH + LH / 2; };
      var fwd = he ? -1 : 1, anchorFwd = he ? 'end' : 'start', anchorBack = he ? 'start' : 'end';
      var tx = X(today), focusKeys = (focus || []).map(stepKey), first = !jr.seen && !reduceMotion();
      var s = '';
      // months: a hairline at each month start, its name on top (and the year on January and on the first one)
      var d0 = new Date(start + 'T12:00:00'), mcur = new Date(d0.getFullYear(), d0.getMonth() + 1, 1, 12), firstLab = true;
      while (true) {
        var iso = mcur.getFullYear() + '-' + String(mcur.getMonth() + 1).padStart(2, '0') + '-01'; if (iso > end) break;
        var mx = X(iso);
        s += '<line class="lm-grid" x1="' + mx + '" y1="' + (AX - 6) + '" x2="' + mx + '" y2="' + H + '"/>';
        if (Math.abs(mx - tx) > 34) { s += '<text class="lm-month" x="' + (mx + 5 * fwd) + '" y="20" text-anchor="' + anchorFwd + '">' + esc(shortMonth(iso, firstLab || mcur.getMonth() === 0)) + '</text>'; firstLab = false; }
        mcur = new Date(mcur.getFullYear(), mcur.getMonth() + 1, 1, 12);
      }
      // today
      s += '<line class="lm-today" x1="' + tx + '" y1="' + (AX - 6) + '" x2="' + tx + '" y2="' + H + '"/>' +
        '<g class="lm-today-pill" transform="translate(' + tx + ' 15)"><rect x="-24" y="-11" width="48" height="22" rx="11"/><text x="0" y="4.5" text-anchor="middle">' + (he ? 'היום' : 'Today') + '</text></g>';
      lanes.forEach(function (t, li) {
        var y = Y(li), mine = st.filter(function (x) { return x.m.goalType === t; });
        var xs = mine.map(function (x) { return X(x.d); }), cur = mine.filter(function (x) { return !x.m.done; })[0];
        var x0 = xs[0], x1 = xs[xs.length - 1], xc = cur ? X(cur.d) : x1, dim = jr.goal && jr.goal !== t;
        s += '<g class="lm-lane g-' + t + (dim ? ' is-dim' : '') + '" style="--l:' + li + '">';
        // a goal that starts later waits on a dotted lead-in from today, its name and start month beside today
        var waits = !mine[0].m.done && (he ? x0 < tx - 60 : x0 > tx + 60);
        if (waits) s += '<line class="lm-wait" x1="' + tx + '" y1="' + y + '" x2="' + x0 + '" y2="' + y + '"/>';
        s += '<line class="lm-line lm-ahead" x1="' + x0 + '" y1="' + y + '" x2="' + x1 + '" y2="' + y + '" pathLength="1"/>';
        if (xc !== x0) s += '<line class="lm-line lm-done-line" x1="' + x0 + '" y1="' + y + '" x2="' + xc + '" y2="' + y + '" pathLength="1"/>';
        s += waits
          ? '<text class="lm-lane-t" x="' + (tx + 8 * fwd) + '" y="' + (y - 9) + '" text-anchor="' + anchorFwd + '">' + esc(clip(laneLabel(ms, t), 20)) + '<tspan class="lm-lane-when"> · ' + (he ? 'מ' : 'from ') + esc(shortMonth(mine[0].d, true)) + '</tspan></text>'
          : '<text class="lm-lane-t" x="' + (x0 - 2 * fwd) + '" y="' + (y - 15) + '" text-anchor="' + anchorFwd + '">' + esc(clip(laneLabel(ms, t), 22)) + '</text>';
        mine.forEach(function (x, i) {
          var m = x.m, k = stepKey(m), px = xs[i], isLast = i === mine.length - 1, isCur = cur && m === cur.m, isFocus = focusKeys.indexOf(k) >= 0;
          var lab = m.title + ' · ' + (m.done ? (he ? 'בוצע' : 'done') : fmtMonth(m.date));
          s += '<g class="lm-st' + (m.done ? ' is-done' : '') + (isCur ? ' is-cur' : '') + (isFocus ? ' is-focus' : '') + (isLast ? ' is-end' : '') + (jr.just === k ? ' is-just' : '') +
            '" data-k="' + esc(k) + '" role="button" tabindex="0" aria-label="' + esc(lab) + '" style="--i:' + i + '">' +
            '<circle class="lm-hit" cx="' + px + '" cy="' + y + '" r="17"/>';
          if (isFocus) s += '<circle class="lm-pulse" cx="' + px + '" cy="' + y + '" r="10"/>';
          if (isLast) s += '<rect class="lm-end" x="' + (px - 5) + '" y="' + (y - 13) + '" width="10" height="26" rx="5"/>';
          else s += '<circle class="lm-dot" cx="' + px + '" cy="' + y + '" r="' + (isCur ? 8.5 : 6.5) + '"/>';
          if (m.done && !isLast) s += '<path class="lm-tick" d="M' + (px - 3.2) + ' ' + y + ' l2.2 2.3 l4.2 -4.6"/>';
          s += '</g>';
          if (isCur && !isLast) s += '<text class="lm-cur-t" x="' + px + '" y="' + (y + 24) + '" text-anchor="middle">' + esc(clip(m.title, 20)) + '</text>';
        });
        var endM = mine[mine.length - 1].m;
        s += '<text class="lm-end-t" x="' + (x1 + 13 * fwd) + '" y="' + (y + 4) + '" text-anchor="' + anchorFwd + '">' + esc(shortMonth(endM.date, true)) + '</text>';
        s += '</g>';
      });
      var svgW = W;
      var box = h('div', { class: 'tcp-lm-scroll', dir: 'ltr', tabindex: '0', role: 'group', 'aria-label': he ? 'מפת המסלול: כל מטרה קו, כל צעד תחנה. גוללים הצידה כדי לראות את כל הדרך.' : 'The path map: each goal a line, each step a stop. Scroll sideways to see the whole road.' });
      var wrap = h('div', { class: 'tcp-lm-map' + (first ? ' is-first' : '') });
      wrap.innerHTML = '<svg width="' + svgW + '" height="' + H + '" viewBox="0 0 ' + svgW + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>';
      box.append(wrap);
      var pick = function (e) {
        var g = e.target && e.target.closest && e.target.closest('.lm-st'); if (!g) return;
        if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        jr.open = g.getAttribute('data-k'); jr.past = jr.past || g.classList.contains('is-done'); paint();
        setTimeout(function () { try { var row = root.querySelector('.tcp-jr-step[data-k="' + jr.open.replace(/"/g, '') + '"]'); if (row) row.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (_) {} }, 40);
      };
      box.addEventListener('click', pick); box.addEventListener('keydown', pick);
      // open on today: in Hebrew the road starts on the right
      var place = function () { try { box.scrollLeft = he ? Math.max(0, tx - box.clientWidth + 70) : Math.max(0, tx - 70); } catch (_) {} };
      requestAnimationFrame(function () { place(); requestAnimationFrame(place); });
      return box;
    }
    /* ---------- the whole road as a transit diagram (owner, 3 Dec 2026: "Your road" looked bad) ----------
       Harry Beck's rule for the London Underground map: the rider needs order, not distance. So every goal is one
       straight line, its stops evenly spaced and always fitting the screen (no sideways scrolling), the stops
       behind you filled, the next one large, and its name written under it. */
    var LANE_C = { degree: '#5CC29A', job: '#55B8C9', travel: '#F2B33D', money: '#FFB25E', license: '#9CCBFF', home: '#F2A7A3', business: '#C9A6FF', marriage: '#FFA3A6', rest: '#93E2B6' };
    function metroMap(ms) {
      var lanes = goalLanes(ms); if (!lanes.length) return null;
      var he = isHe(), W = 320, LH = 74, top = 30, H = top + lanes.length * LH - 6, pad = 22, o = [];
      lanes.forEach(function (t, li) {
        var st = ms.filter(function (m) { return m.goalType === t; }), n = st.length, y = top + li * LH, c = LANE_C[t] || '#FFC53D';
        var gap = n > 1 ? (W - pad * 2) / (n - 1) : 0, X = function (j) { return he ? W - pad - j * gap : pad + j * gap; };
        var nextJ = -1; st.forEach(function (m, j) { if (nextJ < 0 && !m.done) nextJ = j; });
        var lastDone = -1; st.forEach(function (m, j) { if (m.done) lastDone = j; });
        o.push('<text x="' + X(0) + '" y="' + (y - 14) + '" text-anchor="start" class="mm-lane" fill="' + c + '">' + esc(clip(laneLabel(ms, t), 22)) + ' · ' + st.filter(function (m) { return m.done; }).length + '/' + n + '</text>');
        o.push('<line x1="' + X(0) + '" y1="' + y + '" x2="' + X(n - 1) + '" y2="' + y + '" stroke="' + c + '" stroke-opacity=".28" stroke-width="7" stroke-linecap="round"/>');
        var reach = nextJ < 0 ? n - 1 : nextJ;
        if (reach > 0) o.push('<line class="mm-run" x1="' + X(0) + '" y1="' + y + '" x2="' + X(reach) + '" y2="' + y + '" stroke="' + c + '" stroke-width="7" stroke-linecap="round" pathLength="1"/>');
        st.forEach(function (m, j) {
          var x = X(j);
          if (j === nextJ) {
            o.push('<circle class="mm-ping" cx="' + x + '" cy="' + y + '" r="11" fill="none" stroke="' + c + '" stroke-width="3"/>');
            o.push('<circle cx="' + x + '" cy="' + y + '" r="10" fill="#FFFFFF" stroke="' + c + '" stroke-width="5"/>');
            var lab = clip(m.title, 20), anchor = j === 0 ? 'start' : j === n - 1 ? 'end' : 'middle', lx = j === 0 ? x + (he ? 10 : -10) : j === n - 1 ? x + (he ? -10 : 10) : x;
            o.push('<text x="' + lx + '" y="' + (y + 30) + '" text-anchor="' + anchor + '" class="mm-next">' + esc(lab) + '</text>');
          } else if (m.done) {
            o.push('<circle cx="' + x + '" cy="' + y + '" r="7" fill="' + c + '"/><path d="M' + (x - 3.2) + ' ' + y + 'l2.2 2.3 4.4-4.6" fill="none" stroke="#0B2419" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
          } else {
            o.push('<circle cx="' + x + '" cy="' + y + '" r="6" fill="#0B2419" stroke="' + c + '" stroke-width="3"/>');
          }
        });
      });
      var box = h('div', { class: 'tcp-mm', role: 'img', 'aria-label': (he ? 'מפת הדרך: ' : 'Road map: ') + lanes.map(function (t) { var st = ms.filter(function (m) { return m.goalType === t; }); return laneLabel(ms, t) + ' ' + st.filter(function (m) { return m.done; }).length + '/' + st.length; }).join(', ') });
      box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" direction="' + (he ? 'rtl' : 'ltr') + '" aria-hidden="true">' + o.join('') + '</svg>';
      return box;
    }
    /* ---------- "The march" (owner, 3 Dec 2026: remove "Your road", make something huge and new) ----------
       Every soldier knows the night march to the summit with checkpoints on the way. The whole plan is drawn as
       that march: a winding trail up a mountain under the stars, each step a checkpoint, the goal a flag on the
       summit. The summit is always in view because effort grows as the finish gets closer (goal gradient,
       Kivetz, Urminsky & Zheng 2006). On arrival the trail draws itself and a walker with a head torch climbs to
       where you are now. */
    var TRAIL = 'M298 452 C 230 446 112 452 86 410 S 214 352 262 318 S 126 274 98 236 S 210 186 246 150 S 150 106 176 64';
    function seeded(n) { var x = Math.sin(n * 99.17) * 10000; return x - Math.floor(x); }
    function marchHero(all, pr, targetISO, menuBtn, chips) {
      var he = isHe(), ms = all, n = ms.length, nextI = -1;
      ms.forEach(function (m, i) { if (nextI < 0 && !m.done) nextI = i; });
      var stars = ''; for (var i = 0; i < 46; i++) { var sx = Math.round(seeded(i + 1) * 360), sy = Math.round(seeded(i + 50) * 230), sr = (seeded(i + 99) * 1.3 + .4).toFixed(2); stars += '<circle class="mh-star" style="--d:' + (seeded(i + 7) * 2.4).toFixed(2) + 's" cx="' + sx + '" cy="' + sy + '" r="' + sr + '"/>'; }
      var goals = goalLanes(ms).map(function (t) { return laneLabel(ms, t); });
      var svg = '<svg class="mh-svg" viewBox="0 0 360 470" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<defs><linearGradient id="mhSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06140E"/><stop offset=".55" stop-color="#0E2B20"/><stop offset="1" stop-color="#1B4634"/></linearGradient>' +
        '<radialGradient id="mhMoon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6D8"/><stop offset=".6" stop-color="#FFE7A3"/><stop offset="1" stop-color="#FFE7A3" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="mhTorch" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE9A6" stop-opacity=".95"/><stop offset="1" stop-color="#FFC53D" stop-opacity="0"/></radialGradient></defs>' +
        '<rect width="360" height="470" fill="url(#mhSky)"/>' + stars +
        '<circle cx="' + (he ? 62 : 298) + '" cy="70" r="40" fill="url(#mhMoon)" opacity=".55"/><circle cx="' + (he ? 62 : 298) + '" cy="70" r="15" fill="#FFF3CF"/>' +
        '<path class="mh-far" d="M0 300 L48 248 L92 270 L140 196 L176 40 L214 170 L262 212 L306 160 L360 230 L360 470 L0 470 Z" fill="#163A2B"/>' +
        '<path d="M176 40 L194 120 L176 108 L160 128 Z" fill="#F3F7F4" opacity=".18"/>' +
        '<path class="mh-near" d="M0 380 L58 334 L120 356 L178 300 L250 346 L312 316 L360 340 L360 470 L0 470 Z" fill="#0F2C20"/>' +
        '<path class="mh-trail-bg" d="' + TRAIL + '" fill="none" stroke="#F3F7F4" stroke-opacity=".16" stroke-width="9" stroke-linecap="round"/>' +
        '<path class="mh-trail" d="' + TRAIL + '" fill="none" stroke="#F3F7F4" stroke-opacity=".55" stroke-width="2.6" stroke-dasharray="2 9" stroke-linecap="round"/>' +
        '<path class="mh-done" d="' + TRAIL + '" fill="none" stroke="#FFC53D" stroke-width="4.5" stroke-linecap="round"/>' +
        '<g class="mh-stops"></g>' +
        '<g class="mh-flag" transform="translate(176 64)"><line x1="0" y1="0" x2="0" y2="-40" stroke="#F3F7F4" stroke-width="2.4"/><path class="mh-cloth" d="M0 -40 L30 -33 L0 -24 Z" fill="#E5484D"/></g>' +
        '<g class="mh-walker"><circle r="22" fill="url(#mhTorch)"/><circle r="7.5" fill="#FFC53D" stroke="#0B2419" stroke-width="2.5"/></g>' +
        '</svg>';
      var stage = h('div', { class: 'mh-stage' }); stage.innerHTML = svg;
      var nm = nextI >= 0 ? ms[nextI] : null;
      var hero = h('section', { class: 'tcp-mh', 'aria-label': he ? 'המסע שלך' : 'Your march' },
        stage,
        h('div', { class: 'mh-top' },
          h('div', {},
            h('p', { class: 'mh-kicker' }, he ? 'המסע שלך' : 'Your march'),
            h('h2', { class: 'mh-title' }, goals.length ? clip(goals.join(' · '), 44) : (he ? 'הפסגה שלך' : 'Your summit')),
            h('p', { class: 'mh-meta' }, h('b', {}, pr.done + (he ? ' מתוך ' : ' of ') + pr.total), he ? ' נקודות ציון' : ' checkpoints', targetISO ? (he ? ' · בפסגה ב' : ' · at the summit in ') + fmtMonth(targetISO) : '')),
          menuBtn),
        nm ? h('div', { class: 'mh-now' }, h('span', {}, he ? 'נקודת הציון הבאה' : 'Next checkpoint'), h('b', {}, nm.title), h('small', {}, (nm.goalLabel || '') + (he ? ' · עד ' : ' · by ') + fmtDay(nm.date)))
          : h('div', { class: 'mh-now is-top' }, h('b', {}, he ? 'הגעת לפסגה' : 'You reached the summit')),
        chips || h('span', { hidden: true }));
      // checkpoints sit at equal distances along the trail; the walker climbs to the next one
      requestAnimationFrame(function () {
        try {
          var path = stage.querySelector('.mh-trail'), L0 = path.getTotalLength(), g = stage.querySelector('.mh-stops'), NS = 'http://www.w3.org/2000/svg';
          var at = function (k) { return path.getPointAtLength(L0 * (n > 1 ? 0.1 + 0.8 * k / (n - 1) : 0.5)); };
          var frac = function (k) { return n > 1 ? 0.1 + 0.8 * k / (n - 1) : 0.5; };
          ms.forEach(function (m, k) {
            var p = at(k), c = document.createElementNS(NS, 'circle'), col = LANE_C[m.goalType] || '#FFC53D';
            c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1));
            c.setAttribute('r', k === nextI ? '9' : '6.5');
            c.setAttribute('class', 'mh-stop ' + (m.done ? 'is-done' : k === nextI ? 'is-next' : 'is-ahead'));
            c.setAttribute('fill', m.done ? col : '#0B2419'); c.setAttribute('stroke', m.done ? '#0B2419' : col); c.setAttribute('stroke-width', m.done ? '2' : '3');
            c.style.setProperty('--k', k);
            g.appendChild(c);
          });
          var target = nextI < 0 ? 1 : frac(nextI), done = stage.querySelector('.mh-done'), walker = stage.querySelector('.mh-walker');
          done.style.strokeDasharray = L0; 
          var put = function (f) { var p = path.getPointAtLength(L0 * f); walker.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')'); done.style.strokeDashoffset = (L0 * (1 - f)).toFixed(1); };
          if (reduceMotion() || jr.seenMarch) { put(target); }
          else {
            put(0); var t0 = performance.now() + 500, dur = 1500 + target * 900;
            var step = function (now) { if (!walker.isConnected) return; var q = Math.min(1, Math.max(0, (now - t0) / dur)), e = 1 - Math.pow(1 - q, 3); put(target * e); if (q < 1) requestAnimationFrame(step); };
            requestAnimationFrame(step);
          }
          jr.seenMarch = true;
        } catch (e) {}
      });
      return hero;
    }
    function goalChips(ms) {
      var lanes = goalLanes(ms); if (lanes.length < 2) return null;
      var he = isHe();
      return h('div', { class: 'tcp-lm-chips', role: 'group', 'aria-label': he ? 'לראות מטרה אחת' : 'Show one goal' }, lanes.map(function (t) {
        var mine = ms.filter(function (m) { return m.goalType === t; }), dn = mine.filter(function (m) { return m.done; }).length, on = jr.goal === t;
        return h('button', { type: 'button', class: 'tcp-lm-chip g-' + t, 'aria-pressed': String(on), onclick: function () { jr.goal = on ? '' : t; jr.tab = ''; jr.open = ''; paint(); } },
          h('i', { 'aria-hidden': 'true' }), h('span', {}, clip(laneLabel(ms, t), 18)), h('b', {}, dn + '/' + mine.length));
      }));
    }
    function journeyScreen() {
      var paths = Store.list().map(locPath);
      if (!paths.length) return emptyScreen();
      var cj = journeyOf(paths); if (!cj) return homeScreen(true);
      var he = isHe(), all = cj.milestones.slice();
      if (jr.goal && !all.some(function (m) { return m.goalType === jr.goal; })) jr.goal = '';
      var ms = jr.goal ? all.filter(function (m) { return m.goalType === jr.goal; }) : all;
      var pr = L.progress({ milestones: ms }), next = L.nextMilestone({ milestones: all.filter(function (m) { return !jr.goal || m.goalType === jr.goal; }) });
      var focus = focusSteps(all, next), first = !jr.seen;
      var wrap = h('div', { class: 'tcp-screen tcp-jr tcp-lm' + (first && !reduceMotion() ? ' tcp-jr-first' : '') });
      wrap.append(h('h1', { class: 'tcp-title tcp-jr-h1', tabindex: '-1' }, U.navTitle));
      // the hero: the night map of every goal
      var menuBtn = h('button', { type: 'button', class: 'tcp-jr-menu-btn', 'aria-expanded': String(jr.menu), 'aria-haspopup': 'menu', 'aria-label': he ? 'עוד אפשרויות' : 'More options', onclick: function () { jr.menu = !jr.menu; paint(); } });
      menuBtn.innerHTML = ELLIPSIS;
      var to = pr.pct, from = first ? 0 : (jr.pct == null ? to : jr.pct); jr.pct = to;
      var bar = h('i', { style: 'transform:scaleX(' + (from / 100).toFixed(3) + ')' });
      if (from !== to) requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.transform = 'scaleX(' + (to / 100).toFixed(3) + ')'; }); });
      var targetISO = jr.goal ? (ms.length ? ms[ms.length - 1].date : cj.targetDate) : cj.targetDate;
      var hero = marchHero(jr.goal ? ms : all, pr, targetISO, menuBtn, goalChips(all));
      if (jr.menu) {
        var item = function (label, fn) { return h('button', { type: 'button', role: 'menuitem', class: 'tcp-jr-menu-item', onclick: function () { jr.menu = false; fn(); } }, label); };
        hero.append(h('button', { type: 'button', class: 'tcp-lm-scrim', 'aria-label': he ? 'סגירת התפריט' : 'Close the menu', onclick: function () { jr.menu = false; paint(); } }),
          h('div', { class: 'tcp-jr-menu', role: 'menu', onkeydown: function (e) { if (e.key === 'Escape') { jr.menu = false; paint(); } } },
            item('+ ' + U.addCta, startPick),
            item(he ? 'מה עשיתי עד עכשיו' : 'What I did so far', function () { view = 'record'; paint(); }),
            item(he ? 'המטרות שלי, אחת אחת' : 'My goals, one by one', function () { view = 'goals'; paint(); }),
            window.MomentumCalendarAll ? item(he ? 'הכול ליומן בטלפון' : 'Everything to my phone calendar', function () { try { window.MomentumCalendarAll(); } catch (e) {} paint(); }) : null,
            item(Copy.money.navTitle, function () { openTool('moneysplit'); }),
            item(guidedIsDone() ? (he ? 'התוכנית מההכוונה האישית' : 'My plan from the personal guidance') : (he ? 'שאלון ההתאמה' : 'The fit questionnaire'), function () { openTool('guided'); })));
      }
      wrap.append(hero);
      // a whole goal finished: one moment for it
      if (jr.celebrate) {
        wrap.append(h('section', { class: 'tcp-lm-cele', role: 'status' },
          h('span', { class: 'tcp-lm-cele-burst', 'aria-hidden': 'true' }),
          h('b', {}, (he ? 'השלמת את המטרה: ' : 'Goal complete: ') + jr.celebrate),
          h('span', {}, he ? 'כל הצעדים שלה מאחוריך. אפשר להוסיף מטרה חדשה מהתפריט.' : 'Every step of it is behind you. Add a new goal from the menu.')));
        jr.celebrate = '';
      }
      // this week
      if (focus.length) wrap.append(weekCard(focus, all));
      else wrap.append(h('section', { class: 'tcp-jr-next tcp-jr-all' }, h('h2', { class: 'tcp-jr-next-t' }, greet(U.wellDone || (he ? 'עשית את כל הדרך' : 'You walked the whole way'))), h('p', { class: 'tcp-jr-next-d' }, he ? 'אפשר להוסיף מטרה חדשה מהתפריט למעלה.' : 'Add a new goal from the menu above.')));
      wrap.append(recordCard(all));
      // the road, week by week
      var done = ms.filter(function (m) { return m.done; }), todo = ms.filter(function (m) { return !m.done; });
      var road = h('ol', { class: 'tcp-jr-road', 'aria-label': he ? 'שבוע אחרי שבוע' : 'Week by week' });
      if (done.length) {
        road.append(h('li', { class: 'tcp-jr-past' }, h('button', { type: 'button', class: 'tcp-jr-past-btn', 'aria-expanded': String(jr.past), onclick: function () { jr.past = !jr.past; paint(); } },
          h('span', { class: 'tcp-jr-past-ico', 'aria-hidden': 'true' }, '✓'), h('span', { class: 'tcp-jr-past-t' }, he ? (done.length === 1 ? 'צעד אחד שעשית' : done.length + ' צעדים שעשית') : (done.length + (done.length === 1 ? ' step done' : ' steps done'))),
          h('span', { class: 'tcp-jr-past-chev', 'aria-hidden': 'true' }, jr.past ? '−' : '+'))));
        if (jr.past) done.forEach(function (m) { road.append(jrStep(m, 'done', 0)); });
      }
      var lastLabel = '', n = 0, fk = focus.map(stepKey);
      todo.forEach(function (m) {
        var lab = weekLabel(m);
        if (lab !== lastLabel) { road.append(h('li', { class: 'tcp-jr-month' + (/^(השבוע|This week|באיחור|Late)/.test(lab) ? ' is-now' : ''), 'aria-hidden': 'true', style: '--i:' + Math.min(n, 14) }, lab)); lastLabel = lab; }
        road.append(jrStep(m, fk.indexOf(stepKey(m)) >= 0 ? 'now' : 'later', n++));
      });
      wrap.append(h('div', { class: 'tcp-lm-road-head' }, h('h2', { class: 'tcp-jr-road-h' }, he ? 'שבוע אחרי שבוע' : 'Week by week'),
        h('span', {}, todo.length ? (he ? todo.length + ' צעדים לפניך' : todo.length + ' steps ahead') : '')), road);
      jr.enter = false; jr.just = ''; jr.seen = true;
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
    /* ---------- the step workshop (owner, 3 Dec 2026: "the tasks ask me to write and to think — let me talk them
       through with the Companion, keep everything, and let it give tips on each of my ideas, personal, not general") ----
       Each step keeps its own ideas and its own talk with the Companion, saved with the step on this phone.
       The AI sees the step, the person's own ideas and what was said before, and answers about those, nothing generic.
       It goes through the app's AI consent (aiText), and military details are redacted on the phone first, like the CV. */
    var wsBusy = {}, wsErr = {}, wsFocus = '';
    function stepWork(m) {
      var p = Store.get(m.pathId), x = p && (p.milestones || []).filter(function (y) { return y.key === m.key; })[0];
      var w = (x && x.work) || {}; return { ideas: (w.ideas || []).slice(), talk: (w.talk || []).slice() };
    }
    function saveWork(m, w) {
      var p = Store.get(m.pathId); if (!p) return;
      Store.update(p.id, { milestones: p.milestones.map(function (y) { return y.key === m.key ? Object.assign({}, y, { work: { ideas: w.ideas.slice(0, 20), talk: w.talk.slice(-30) } }) : y; }) });
    }
    function canAI() { try { return typeof ctx.aiText === 'function' && !(ctx.P && ctx.P.infoOnly); } catch (e) { return false; } }
    function redact(s) { try { return (window.MomentumMil && window.MomentumMilUI && window.MomentumMilUI.available()) ? (window.MomentumMil.redact(String(s == null ? '' : s)).text || '') : String(s == null ? '' : s); } catch (e) { return String(s == null ? '' : s); } }
    function howOf(m) { var H = window.TCPathHow && window.TCPathHow.get(m.goalType, m.key); return { H: H, list: H ? ((isHe() ? H.he : H.en) || []) : [] }; }
    function stepBrief(m) {
      var t = howOf(m).list, p = '';
      try { p = (window.MomentumProfile && window.MomentumProfile.aiSummary && window.MomentumProfile.aiSummary()) || ''; } catch (e) {}
      return ['Their goal: ' + (m.goalLabel || (typeMeta(m.goalType) || {}).label || ''), 'The step they are on: ' + m.title, 'What the step means: ' + (m.detail || ''),
        t.length ? 'What the step asks this week: ' + t.join(' | ') : '', 'Planned to finish by: ' + fmtMonth(m.date), p ? 'About them (from the app): ' + redact(p) : '',
        (function () { try { var tl = stepTools(m.goalType, m).map(function (x) { return x.name; }); return tl.length ? 'The app\'s own tools for this step (name them exactly like this when they help; the person gets a button to open them): ' + tl.join(', ') : ''; } catch (e) { return ''; } })()].filter(Boolean).join('\n');
    }
    // after the Companion answers about a step: the step's own tools, and any tool the answer named, one tap away;
    // a tool opened from here offers the way back to this step (owner, 5 Dec 2026: "the chat sends him there and back")
    function talkTools(m, w) {
      var last = (w.talk || []).slice(-1)[0]; if (!last || last.role !== 'ai') return null;
      var out = stepTools(m.goalType, m).slice(0, 3), seen = out.map(function (x) { return x.go; });
      try { Object.keys(ctx.PAGES || {}).forEach(function (id) { if (out.length >= 4 || seen.indexOf(id) >= 0 || !hasPage(id)) return; var nm = toolName(id); if (nm && nm.length > 4 && last.text.indexOf(nm) >= 0) { out.push({ go: id, name: nm }); seen.push(id); } }); } catch (e) {}
      if (!out.length) return null;
      var he = isHe();
      return h('div', { class: 'tcp-ws-tools', role: 'group', 'aria-label': he ? 'לפתוח באפליקציה' : 'Open in the app' },
        out.map(function (t) { return h('button', { type: 'button', class: 'plus-chip tcp-ws-tool', onclick: function () { openTool(t.go, { pathId: m.pathId, key: m.key, title: m.title }); } }, (he ? 'לפתוח: ' : 'Open: ') + t.name); }));
    }
    function coachRules(he) {
      return ['You are "the Companion" (המלווה), a warm and sharp career and life coach for Israeli discharged IDF soldiers. The person is working on ONE step of their personal plan in the app, and you help with exactly that step.',
        'Be specific to what they wrote: quote or name their own ideas. No generic advice, no lists of platitudes, no motivational filler.',
        'Never invent facts: no salaries, dates, deadlines, eligibility, prices, phone numbers, or names of programmes, courses or companies you are not sure exist. To point somewhere, use the app\'s own tools by name (מקצועות, איזה תחום מתאים לי, השוואת מסלולי לימוד, מלגות, מעסיקים, בניית קורות חיים, סימולטור ראיון, לתכנן את הכסף) or say "the official site" in general.',
        'Never ask for unit names, classified, medical or mental-health details. If something was removed as [הוסר], do not guess it.',
        he ? 'Write in natural, everyday Hebrew, short sentences, addressing them directly.' : 'Write in plain, everyday English, short sentences, addressing them directly.'].join('\n');
    }
    function talkText(w) { return w.talk.slice(-8).map(function (t) { return (t.role === 'me' ? 'Them: ' : 'You (the Companion): ') + redact(t.text); }).join('\n'); }
    function aiFail(k, e) { var he = isHe(); wsBusy[k] = ''; wsErr[k] = e && e.canceled ? (he ? 'לא נשלח כלום, ביטלת.' : 'Nothing was sent, you canceled.') : ((he ? 'לא הצלחתי להגיע למלווה. ' : 'Could not reach the Companion. ') + ((e && e.message) || '')); paint(); }
    function getTips(m) {
      var k = stepKey(m), he = isHe(), w = stepWork(m);
      if (wsBusy[k] || !w.ideas.length || !canAI()) return;
      wsBusy[k] = 'tips'; wsErr[k] = ''; paint();
      var sys = coachRules(he) + '\nFor EACH idea, one tip of at most two sentences: what is strong in it, and one concrete way to check or sharpen it this week.' +
        '\nThen one concrete next action for this week that builds on their ideas, and one short question back that would help them choose.' +
        '\nReturn ONLY valid JSON: {"tips":[{"i":0,"tip":"..."}],"next":"...","question":"..."}';
      var prompt = stepBrief(m) + '\n\nTheir ideas for this step:\n' + w.ideas.map(function (x, i) { return i + '. ' + redact(x.text); }).join('\n') + (w.talk.length ? '\n\nWhat was said about this step before:\n' + talkText(w) : '');
      ctx.aiText(sys, prompt, 1100).then(function (raw) {
        var mm = String(raw || '').match(/\{[\s\S]*\}/); if (!mm) throw new Error(he ? 'התשובה לא הגיעה בפורמט הצפוי.' : 'The reply was not in the expected format.');
        var j = JSON.parse(mm[0]), w2 = stepWork(m);
        (Array.isArray(j.tips) ? j.tips : []).forEach(function (t) { var i = Number(t && t.i); if (w2.ideas[i] && t.tip) w2.ideas[i] = Object.assign({}, w2.ideas[i], { tip: String(t.tip).trim().slice(0, 600) }); });
        var say = [j.next ? (he ? 'הצעד הבא השבוע: ' : 'Next, this week: ') + String(j.next).trim() : '', j.question ? String(j.question).trim() : ''].filter(Boolean).join('\n');
        if (say) w2.talk.push({ role: 'ai', text: say.slice(0, 900), at: Date.now() });
        saveWork(m, w2); wsBusy[k] = ''; paint();
      }).catch(function (e) { aiFail(k, e); });
    }
    function askStep(m, q) {
      var k = stepKey(m), he = isHe(), w = stepWork(m);
      if (wsBusy[k] || !q || !canAI()) return;
      w.talk.push({ role: 'me', text: q.slice(0, 600), at: Date.now() }); saveWork(m, w);
      wsBusy[k] = 'ask'; wsErr[k] = ''; paint();
      var sys = coachRules(he) + '\nAnswer their message about this step in at most five short sentences. Build on their ideas and on what was said before. End with one small thing to do next, when it helps. Plain text, no headings, no markdown.';
      var prompt = stepBrief(m) + (w.ideas.length ? '\n\nTheir ideas for this step:\n' + w.ideas.map(function (x, i) { return (i + 1) + '. ' + redact(x.text) + (x.tip ? ' (your earlier tip: ' + x.tip + ')' : ''); }).join('\n') : '') +
        '\n\nThe talk so far:\n' + talkText(w);
      ctx.aiText(sys, prompt, 700).then(function (raw) {
        var t = String(raw || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim(); if (!t) throw new Error(he ? 'לא התקבלה תשובה.' : 'No reply.');
        var w2 = stepWork(m); w2.talk.push({ role: 'ai', text: t.slice(0, 1500), at: Date.now() }); saveWork(m, w2); wsBusy[k] = ''; paint();
      }).catch(function (e) { aiFail(k, e); });
    }
    var SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.94 14.06 12 21l2.06-6.94L21 12l-6.94-2.06L12 3l-2.06 6.94L3 12z"/></svg>';
    function workshop(m) {
      var he = isHe(), k = stepKey(m), w = stepWork(m), busy = wsBusy[k], ai = canAI();
      var how = howOf(m).list, ask0 = how.filter(function (t) { return /^(לכתוב|לרשום|לנסח|לבחור|לסמן|להכין|Write|List|Draft|Pick|Mark|Prepare)/i.test(t); })[0] || '';
      var box = h('section', { class: 'tcp-ws', 'data-k': k, 'aria-label': he ? 'הרעיונות שלי לצעד, עם המלווה' : 'My ideas for this step, with the Companion' });
      var ico = h('span', { class: 'tcp-ws-ico', 'aria-hidden': 'true' }); ico.innerHTML = SPARK;
      box.append(h('div', { class: 'tcp-ws-head' }, ico, h('div', {},
        h('h4', {}, he ? 'הרעיונות שלי, עם המלווה' : 'My ideas, with the Companion'),
        h('p', {}, ask0 ? (he ? 'הצעד מבקש: ' : 'The step asks: ') + ask0 : (he ? 'כותבים כאן מחשבות ורעיונות, והמלווה עונה על כל אחד.' : 'Write your thoughts and ideas here; the Companion answers each one.')))));
      if (w.ideas.length) box.append(h('ol', { class: 'tcp-ws-ideas' }, w.ideas.map(function (it, i) {
        return h('li', { class: 'tcp-ws-idea' + (it.tip ? ' has-tip' : '') },
          h('div', { class: 'tcp-ws-idea-row' }, h('span', { class: 'tcp-ws-n', 'aria-hidden': 'true' }, String(i + 1)), h('p', {}, it.text),
            h('button', { type: 'button', class: 'tcp-ws-del', 'aria-label': (he ? 'למחוק את הרעיון: ' : 'Delete the idea: ') + it.text, onclick: function () { var w2 = stepWork(m); w2.ideas.splice(i, 1); saveWork(m, w2); paint(); } }, '×')),
          it.tip ? h('p', { class: 'tcp-ws-tip' }, h('b', {}, he ? 'המלווה: ' : 'Companion: '), it.tip) : null);
      })));
      var ta = h('textarea', { class: 'tcp-ws-input', rows: '2', maxlength: '400', 'aria-label': he ? 'רעיון חדש לצעד' : 'A new idea for this step',
        placeholder: w.ideas.length ? (he ? 'עוד רעיון? (Enter מוסיף)' : 'Another idea? (Enter adds it)') : (he ? 'רעיון אחד בכל שורה. Enter מוסיף' : 'One idea per line. Enter adds it') });
      var add = function () {
        var v = ta.value.trim(); if (!v) return;
        var w2 = stepWork(m); v.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8).forEach(function (s) { w2.ideas.push({ text: s.slice(0, 400), at: Date.now() }); });
        saveWork(m, w2);
        // writing the ideas the step asked for ticks that line of this week's list
        var ix = ask0 ? how.indexOf(ask0) : -1; if (ix >= 0 && ix < 5 && w2.ideas.length >= 2) setTick(k, ix, true);
        wsFocus = k; paint();
      };
      ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); add(); } });
      if (wsFocus === k) { wsFocus = ''; requestAnimationFrame(function () { try { ta.focus({ preventScroll: true }); } catch (e) {} }); }
      box.append(h('div', { class: 'tcp-ws-add' }, ta, btn(he ? 'להוסיף' : 'Add', add, 'plus-btn tcp-ws-addb')));
      if (ai && w.ideas.length) {
        var has = w.ideas.some(function (x) { return x.tip; }), tb = btn(busy === 'tips' ? (he ? 'המלווה קורא את הרעיונות…' : 'The Companion is reading your ideas…') : has ? (he ? 'טיפים מעודכנים על הרעיונות' : 'Updated tips on my ideas') : (he ? 'לקבל טיפ מהמלווה על כל רעיון' : 'Get a tip on each idea'), function () { getTips(m); }, 'plus-btn primary tcp-ws-tips' + (busy === 'tips' ? ' is-busy' : ''));
        if (busy) tb.setAttribute('aria-busy', 'true');
        box.append(tb);
      }
      if (w.talk.length || busy === 'ask') box.append(h('div', { class: 'tcp-ws-talk', 'aria-live': 'polite' },
        w.talk.slice(-8).map(function (t) { return h('p', { class: 'tcp-ws-msg is-' + t.role }, t.text); }),
        busy === 'ask' ? h('p', { class: 'tcp-ws-msg is-ai is-typing', 'aria-label': he ? 'המלווה כותב' : 'The Companion is writing' }, h('i', {}), h('i', {}), h('i', {})) : null,
        talkTools(m, w)));
      if (ai) {
        var q = h('input', { type: 'text', class: 'tcp-ws-q', maxlength: '300', enterkeyhint: 'send', placeholder: he ? 'לשאול את המלווה על הצעד הזה' : 'Ask the Companion about this step', 'aria-label': he ? 'שאלה למלווה על הצעד' : 'A question to the Companion about this step' });
        var send = function () { var v = q.value.trim(); if (v) askStep(m, v); };
        q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
        var sb = h('button', { type: 'button', class: 'tcp-ws-send', 'aria-label': he ? 'לשלוח למלווה' : 'Send to the Companion', disabled: !!busy || undefined, onclick: send });
        sb.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';
        box.append(h('div', { class: 'tcp-ws-askrow' }, q, sb));
      }
      if (wsErr[k]) box.append(h('p', { class: 'tcp-ws-err', role: 'alert' }, wsErr[k]));
      box.append(h('p', { class: 'tcp-ws-priv' }, ai ? (he ? 'נשמר רק בטלפון הזה, יחד עם הצעד. למלווה נשלח רק מה שכתבת כאן, אחרי אישור.' : 'Saved only on this phone, with the step. Only what you wrote here goes to the Companion, after you agree.')
        : (he ? 'נשמר רק בטלפון הזה, יחד עם הצעד.' : 'Saved only on this phone, with the step.')));
      return box;
    }
    var CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>';
    function weekCard(focus, all) {
      var he = isHe(), ws = weekStart(todayISO()), today = todayISO();
      var act = focus.filter(function (m) { return stepKey(m) === jr.tab; })[0] || focus[0];
      var card = h('section', { class: 'tcp-jr-next tcp-wk', 'aria-label': he ? 'השבוע שלך' : 'Your week' });
      // the seven days, today lit, the days something is due marked
      var letters = he ? ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      var days = h('ol', { class: 'tcp-wk-days', 'aria-label': he ? 'ימי השבוע' : 'Days of the week' });
      for (var i = 0; i < 7; i++) {
        var d = new Date(ws.getTime()); d.setDate(d.getDate() + i);
        var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        var due = focus.some(function (m) { return m.date === iso; });
        days.append(h('li', { class: (iso === today ? 'is-today' : '') + (iso < today ? ' is-past' : '') + (due ? ' has-due' : ''), 'aria-current': iso === today ? 'date' : null },
          h('span', {}, letters[i]), h('b', {}, String(d.getDate()))));
      }
      var we = new Date(ws.getTime()); we.setDate(we.getDate() + 6);
      card.append(h('div', { class: 'tcp-wk-head' },
        h('h2', { class: 'tcp-wk-title' }, he ? 'השבוע שלך' : 'Your week'),
        h('span', { class: 'tcp-wk-range' }, dm(ws) + '–' + dm(we))), days);
      // several goals running: one tab per goal's step
      if (focus.length > 1) {
        card.append(h('div', { class: 'tcp-wk-tabs', role: 'tablist', 'aria-label': he ? 'הצעדים של השבוע' : 'This week\'s steps' }, focus.map(function (m) {
          var on = m === act;
          return h('button', { type: 'button', role: 'tab', class: 'tcp-wk-tab g-' + m.goalType, 'aria-selected': String(on), tabindex: on ? '0' : '-1',
            onclick: function () { jr.tab = stepKey(m); jr.enter = true; paint(); } }, h('i', { 'aria-hidden': 'true' }), h('span', {}, clip(m.goalLabel || (typeMeta(m.goalType) || {}).label || '', 16)));
        })));
      }
      card.append(stepPanel(act, all, card), h('span', { class: 'tcp-jr-check', 'aria-hidden': 'true' }));
      return card;
    }
    /* ---------- what this step means for YOU (owner, 3 Dec 2026: "not general paths, step by step, tailored") ----------
       Exact facts from the person's own details and the official rates, attached to the step they matter for. */
    function personalFacts(m) {
      var he = isHe(), out = [], P = ctx.P || {}, KB = window.MomentumKB, e = null;
      try { if (KB && KB.estimate && P.service && P.gender) e = KB.estimate(P.service, P.monthsServed || '', P.gender); } catch (x) {}
      var dep = e && e.deposit, grant = e && e.grant, dis = P.dischargeDate && /^\d{4}-\d{2}-\d{2}$/.test(P.dischargeDate) ? P.dischargeDate : '';
      var k = m.key, t = m.goalType;
      if (dep && (['funding', 'deposit', 'fund'].indexOf(k) >= 0 || (t === 'degree' && k === 'psychoReg') || (t === 'job' && k === 'training')))
        out.push(he ? 'בפיקדון שלך יש ' + money(dep) + ', לפי חודשי השירות שלך והתעריף הרשמי. אפשר להשתמש בו לזה.' : 'Your deposit holds ' + money(dep) + ', by your months of service at the official rate. It can pay for this.');
      if (grant && ((t === 'money' && k === 'rights') || (t === 'travel' && k === 'budget') || (t === 'money' && k === 'emergency')))
        out.push(t === 'travel' ? (he ? 'הפיקדון לא מממן טיול, אבל מענק השחרור שלך (' + money(grant) + ') הוא כסף חופשי לכל מטרה.' : 'The deposit can\'t pay for a trip, but your discharge grant (' + money(grant) + ') is free money for any purpose.')
          : (he ? 'מענק השחרור שלך: ' + money(grant) + '. הוא נכנס לחשבון הבנק בלי תנאים.' : 'Your discharge grant: ' + money(grant) + '. It goes to your bank account with no conditions.'));
      if (dis && k === 'preferred') {
        var end = L.addWeeks(dis, 104.3), left = Math.max(0, Math.round(L.monthsBetween(todayISO(), end)));
        out.push(he ? 'החלון שלך לעבודה מועדפת נסגר ב' + fmtMonth(end) + ': נשארו ' + left + ' חודשים להשלים בו 6 חודשי עבודה.' : 'Your preferred-work window closes in ' + fmtMonth(end) + ': ' + left + ' months left to complete 6 months of work.');
      }
      if (t === 'degree' && (k === 'apply' || k === 'accept' || k === 'start')) {
        var oct = L.nextOctober(m.date || todayISO());
        out.push(he ? 'שנת הלימודים שאליה הצעד מכוון מתחילה ב' + fmtMonth(oct) + '.' : 'The academic year this step aims at starts in ' + fmtMonth(oct) + '.');
      }
      if (dis && (k === 'arnona' || (t === 'rest' && k === 'dates'))) {
        var days = Math.round(L.weeksBetween(dis, todayISO()) * 7);
        if (days >= 0) out.push(he ? 'עברו ' + days + ' ימים מהשחרור שלך. במסך "המועדים שלי" רואים בדיוק מה עוד פתוח.' : days + ' days have passed since your discharge. "My dates" shows exactly what is still open.');
      }
      // the app's own tools, as far as the person has got in them
      if ((t === 'job' && k === 'target') || (t === 'degree' && k === 'explore') || (t === 'rest' && k === 'direction')) {
        try { var c = window.MomentumProfile && window.MomentumProfile.completion && window.MomentumProfile.completion();
          if (c && c.of) out.push(c.done ? (he ? 'בפרופיל החוזקות השלמת ' + c.done + ' מתוך ' + c.of + ' חלקים. מה שמילאת כבר מכוון את ההמלצות.' : 'You completed ' + c.done + ' of ' + c.of + ' parts of your strengths profile; it already shapes the suggestions.')
            : (he ? 'פרופיל החוזקות עוד ריק. חמש דקות בו נותנות לצעד הזה נקודת פתיחה אישית.' : 'Your strengths profile is still empty. Five minutes there give this step a personal starting point.')); } catch (x) {}
      }
      if (t === 'job' && k === 'cv') {
        var cv = P.cv || null, fields = cv ? ['first', 'last', 'phone', 'email', 'headline', 'summary'].filter(function (f) { return String(cv[f] || '').trim(); }).length + ((cv.bullets || []).filter(function (b) { return String(b || '').trim(); }).length ? 1 : 0) : 0;
        out.push(fields ? (he ? 'בקורות החיים שלך מולאו ' + fields + ' מתוך 7 חלקים. ממשיכים מאותה נקודה.' : fields + ' of 7 parts of your CV are filled. Pick up from there.') : (he ? 'עוד לא התחלת קורות חיים באפליקציה. הכלי מתרגם את השירות לשפה אזרחית.' : 'You have not started a CV in the app yet. The tool turns your service into civilian wording.'));
      }
      if (t === 'degree' && (k === 'psychoReg' || k === 'psychoExam')) {
        if (P.psyDate && /^\d{4}-\d{2}-\d{2}$/.test(P.psyDate)) { var wk = Math.max(0, Math.round(L.weeksBetween(todayISO(), P.psyDate)));
          out.push(he ? 'המבחן שלך ב' + fmtDay(P.psyDate) + ', בעוד ' + wk + ' שבועות.' : 'Your test is on ' + fmtDay(P.psyDate) + ', in ' + wk + ' weeks.'); }
        else out.push(he ? 'עוד לא בחרת מועד מבחן. בוחרים אותו במתכנן הפסיכומטרי, והתוכנית נבנית ממנו לאחור.' : 'No test date yet. Pick one in the psychometric planner and the plan is built back from it.');
      }
      // what the person already did in the other tools, named in the step it belongs to (owner, 5 Dec 2026: "connect everything")
      try {
        var names = (P.profSaved || []).map(function (id) { var n = (P.profNames || {})[id]; return n ? (he ? n.he : n.en) || n.he : ''; }).filter(Boolean);
        if (t === 'job' && k === 'target' && names.length) out.push(he ? 'שמרת במקצועות: ' + names.join(', ') + '. בהשוואה ביניהם רואים שכר ודרך כניסה זה לצד זה.' : 'You saved in Professions: ' + names.join(', ') + '. Comparing them shows pay and the way in side by side.');
        var apps = (P.apps || []).filter(function (a) { return a && a.name; });
        if (t === 'job' && (k === 'search' || k === 'apply') && apps.length) { var sent = apps.filter(function (a) { return a.st === 'sent' || a.st === 'interview' || a.st === 'offer'; }).length;
          out.push(he ? 'ב"המועמדויות שלי" יש ' + apps.length + ' מקומות, ' + sent + ' מהם כבר נשלחו.' : 'My applications has ' + apps.length + ' places, ' + sent + ' of them already sent.'); }
        var iv = apps.filter(function (a) { return a.st === 'interview'; });
        if (t === 'job' && k === 'interview' && iv.length) out.push(he ? 'יש לך ראיון ב: ' + iv.map(function (a) { return a.name; }).join(', ') + '. בסימולטור הראיון אפשר לתרגל בדיוק לתפקיד הזה.' : 'You have an interview at: ' + iv.map(function (a) { return a.name; }).join(', ') + '. The interview simulator can practise for exactly that role.');
        var sch = Array.isArray(P.schSaved) ? Array.from(new Set(P.schSaved)) : [];
        if (t === 'degree' && (k === 'funding' || k === 'money' || k === 'fund') && sch.length) out.push(he ? 'סימנת ' + sch.length + ' מלגות: ' + sch.slice(0, 3).join(', ') + (sch.length > 3 ? '…' : '') + '. מועדי הסגירה שלהן מופיעים ב"המועדים שלי".' : 'You starred ' + sch.length + ' scholarships: ' + sch.slice(0, 3).join(', ') + (sch.length > 3 ? '…' : '') + '. Their closing dates are in "My dates".');
      } catch (x) {}
      if (t === 'job' && k === 'interview') {
        try { var sims = (P.interviewSims || P.simHistory || []).length; if (sims) out.push(he ? 'תרגלת כבר ' + sims + ' ראיונות בסימולטור.' : 'You already practised ' + sims + ' interviews in the simulator.'); } catch (x) {}
      }
      return out;
    }
    function youBox(m) {
      var f = personalFacts(m); if (!f.length) return null; var he = isHe();
      return h('div', { class: 'tcp-you', role: 'note' }, h('b', { class: 'tcp-you-h' }, he ? 'מה זה אומר בשבילך' : 'What this means for you'), f.map(function (x) { return h('p', {}, x); }));
    }
    /* ---------- "What I did": everything the person did on the path, kept in one place (owner, 3 Dec 2026:
       "all the information should be saved somewhere he can see what he did" — the ideas he wrote, what he ticked,
       the tools he opened, the steps he finished). Read from what is already stored on this phone; nothing new is sent. */
    function stepRecord(m) {
      var he = isHe(), k = stepKey(m), w = stepWork(m), how = howOf(m).list, ticks = (weekTicks()[k] || []).filter(function (i) { return how[i]; });
      var pp = Store.get(m.pathId), raw = (pp && (pp.milestones || []).filter(function (y) { return y.key === m.key; })[0]) || m;   // the combined road copies only some fields
      var visits = (raw.visits || []).filter(function (v) { return v && v.go && hasPage(v.go); });
      var note = String(raw.note || '').trim();
      return { k: k, done: !!raw.done, doneAt: raw.doneAt || '', ticks: ticks.map(function (i) { return how[i]; }), ideas: w.ideas, talk: w.talk, note: note, visits: visits,
        any: !!(m.done || ticks.length || w.ideas.length || w.talk.length || note || visits.length) };
    }
    function recordCounts(all) {
      var c = { steps: 0, ideas: 0, tools: 0, notes: 0 };
      all.forEach(function (m) { var r = stepRecord(m); if (r.done) c.steps++; c.ideas += r.ideas.length; c.tools += r.visits.length; if (r.note || r.talk.length) c.notes++; });
      return c;
    }
    function recordCard(all) {
      var he = isHe(), c = recordCounts(all), bits = [];
      if (c.steps) bits.push(he ? c.steps + ' צעדים שסיימת' : c.steps + ' steps done');
      if (c.ideas) bits.push(he ? c.ideas + ' רעיונות' : c.ideas + ' ideas');
      if (c.tools) bits.push(he ? c.tools + ' כלים שפתחת' : c.tools + ' tools opened');
      if (c.notes) bits.push(he ? c.notes + ' הערות ושיחות' : c.notes + ' notes and talks');
      return h('button', { type: 'button', class: 'tcp-rec-cta', onclick: function () { view = 'record'; paint(); } },
        h('span', { class: 'tcp-rec-ico', 'aria-hidden': 'true' }, '✎'),
        h('span', { class: 'tcp-rec-cta-txt' }, h('b', {}, he ? 'מה עשיתי עד עכשיו' : 'What I did so far'),
          h('small', {}, bits.length ? bits.join(' · ') : (he ? 'כל מה שתכתוב, תסמן ותסיים במסלול נשמר כאן' : 'Everything you write, tick and finish on the path is kept here'))),
        h('span', { class: 'tcp-rec-arr', 'aria-hidden': 'true' }, he ? '‹' : '›'));
    }
    function dayOf(iso) { try { return new Date(iso).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
    function recordScreen() {
      var he = isHe(), paths = Store.list().map(locPath), cj = paths.length ? journeyOf(paths) : null, all = cj ? cj.milestones.slice() : [];
      var body = h('div', { class: 'tcp-body tcp-rec' });
      body.append(h('h1', { class: 'tcp-title', tabindex: '-1' }, he ? 'מה עשיתי עד עכשיו' : 'What I did so far'),
        h('p', { class: 'tcp-rec-lead' }, he ? 'כל מה שעשית במסלול נשמר כאן, צעד אחרי צעד: הצעדים שסיימת, מה שסימנת בכל שבוע, הרעיונות שכתבת ומה המלווה ענה, ההערות שלך והכלים שפתחת. הכול שמור רק בטלפון הזה, ואפשר לחזור לכל צעד ולהמשיך.'
          : 'Everything you did on the path is kept here, step by step: the steps you finished, what you ticked each week, the ideas you wrote and the Companion\'s answers, your notes and the tools you opened. It is kept only on this phone, and you can go back to any step and continue.'));
      var c = recordCounts(all);
      body.append(h('div', { class: 'tcp-rec-stats' },
        [[c.steps, he ? 'צעדים שסיימת' : 'steps done'], [c.ideas, he ? 'רעיונות' : 'ideas'], [c.tools, he ? 'כלים שפתחת' : 'tools opened'], [c.notes, he ? 'הערות ושיחות' : 'notes and talks']]
          .map(function (x) { return h('div', { class: 'tcp-rec-stat' }, h('b', {}, String(x[0])), h('span', {}, x[1])); })));
      var groups = {}, order = [];
      all.forEach(function (m) { var r = stepRecord(m); if (!r.any) return; if (!groups[m.goalType]) { groups[m.goalType] = []; order.push(m.goalType); } groups[m.goalType].push({ m: m, r: r }); });
      if (!order.length) body.append(h('div', { class: 'tcp-rec-empty' },
        h('b', {}, he ? 'עוד אין כאן כלום, וזה בסדר' : 'Nothing here yet, and that is fine'),
        h('p', {}, he ? 'ברגע שתסמן משהו ב"מה עושים השבוע", תכתוב רעיון לצעד, תפתח כלי מתוך צעד או תסיים צעד, זה יופיע כאן.' : 'As soon as you tick something in "This week", write an idea for a step, open a tool from a step or finish a step, it shows up here.'),
        btn(he ? 'חזרה למסלול' : 'Back to the path', function () { view = 'home'; paint(); }, 'plus-btn primary')));
      order.forEach(function (t) {
        var meta = typeMeta(t) || {}, sec = h('section', { class: 'tcp-rec-goal g-' + t });
        sec.append(h('h2', { class: 'tcp-rec-goal-t' }, h('span', { class: 'tcp-tag ' + goalTag(t) }, meta.label || t)));
        groups[t].forEach(function (x) { sec.append(recordStep(x.m, x.r)); });
        body.append(sec);
      });
      return h('div', { class: 'tcp-screen tcp-road' }, topbar(he ? 'מה עשיתי' : 'What I did', function () { view = 'home'; paint(); }), body);
    }
    function recordStep(m, r) {
      var he = isHe(), ref = { pathId: m.pathId, key: m.key, title: m.title };
      var card = h('article', { class: 'tcp-rec-step' + (r.done ? ' is-done' : '') },
        h('div', { class: 'tcp-rec-step-top' }, h('b', { class: 'tcp-rec-step-t' }, m.title),
          h('span', { class: 'tcp-rec-badge' + (r.done ? ' is-done' : '') }, r.done ? (he ? '✓ הושלם' : '✓ Done') + (r.doneAt ? ' · ' + dayOf(r.doneAt) : '') : (he ? 'בתהליך' : 'In progress'))));
      var part = function (title, kids) { card.append(h('div', { class: 'tcp-rec-part' }, h('span', { class: 'tcp-rec-part-t' }, title), kids)); };
      if (r.ticks.length) part(he ? 'מה סימנת' : 'What you ticked', h('ul', { class: 'tcp-rec-list' }, r.ticks.map(function (t) { return h('li', { class: 'is-tick' }, t); })));
      if (r.ideas.length) part(he ? 'הרעיונות שלך' : 'Your ideas', h('ol', { class: 'tcp-rec-ideas' }, r.ideas.map(function (it) {
        return h('li', {}, h('p', {}, it.text), it.tip ? h('p', { class: 'tcp-rec-tip' }, h('b', {}, he ? 'המלווה: ' : 'Companion: '), it.tip) : null);
      })));
      if (r.note) part(he ? 'ההערה שלך' : 'Your note', h('p', { class: 'tcp-rec-note' }, r.note));
      if (r.talk.length) part(he ? 'מהשיחה עם המלווה' : 'From your talk with the Companion', h('div', { class: 'tcp-rec-talk' }, r.talk.slice(-4).map(function (t) { return h('p', { class: 'tcp-ws-msg is-' + t.role }, t.text); })));
      if (r.visits.length) {
        var facts = personalFacts(m);
        part(he ? 'כלים שפתחת מהצעד' : 'Tools you opened from this step', h('div', { class: 'tcp-rec-tools' },
          facts.length ? h('div', { class: 'tcp-rec-facts' }, facts.map(function (f) { return h('p', {}, f); })) : null,
          r.visits.slice().reverse().map(function (v) {
            return h('button', { type: 'button', class: 'tcp-rec-tool', onclick: function () { openTool(v.go, ref); } },
              h('span', {}, h('b', {}, toolName(v.go)), h('small', {}, (he ? 'נפתח ב-' : 'Opened ') + dayOf(v.at) + (he ? ' · מה ששמרת שם נשמר בכלי' : ' · what you saved there stays in the tool'))),
              h('span', { 'aria-hidden': 'true' }, he ? '‹' : '›'));
          })));
      }
      card.append(h('div', { class: 'tcp-rec-acts' }, btn(he ? 'לצעד במסלול' : 'Go to the step', function () { jr.open = r.k; jr.tab = r.k; jr.goal = ''; if (r.done) jr.past = true; view = 'home'; paint(); setTimeout(function () { var el = stepEl(r.k); if (el) try { el.scrollIntoView({ block: 'center' }); } catch (e) {} }, 60); }, 'plus-btn tcp-rec-go')));
      return card;
    }
    // "I finished this step": the one action every step ends with, green and always in reach (owner, 3 Dec 2026)
    function finishBar(m, card, after) {
      var he = isHe(), ck = h('span', { class: 'tcp-fin-ck', 'aria-hidden': 'true' }); ck.innerHTML = CHECK_SVG;
      return h('div', { class: 'tcp-fin' },
        h('button', { type: 'button', class: 'tcp-fin-btn', onclick: function () { completeStep(m, card); } }, ck,
          h('span', { class: 'tcp-fin-txt' }, h('b', {}, he ? 'סיימתי את הצעד' : 'I finished this step'),
            h('small', {}, after ? (he ? 'ממשיכים ל: ' : 'Next: ') + after.title : (he ? 'הכול נשמר ב"מה עשיתי"' : 'Everything is kept in "What I did"')))));
    }
    function stationOf(m, all) { var i = all.indexOf(m); return i < 0 ? null : { n: i + 1, of: all.length }; }
    function stepPanel(m, all, card) {
      var he = isHe(), over = isOverdue(m);
      var H = window.TCPathHow && window.TCPathHow.get(m.goalType, m.key), todo = H ? ((he ? H.he : H.en) || []).slice(0, 5) : [];
      var tk = stepKey(m), ticks = weekTicks()[tk] || [];
      var meter = h('span', { class: 'tcp-wk-meter' }), fill = h('i', {});
      var setMeter = function (n) { meter.textContent = n + '/' + todo.length; fill.style.transform = 'scaleX(' + (todo.length ? n / todo.length : 0).toFixed(3) + ')'; };
      var hint = h('p', { class: 'tcp-jr-allset', hidden: ticks.length < todo.length || !todo.length }, he ? 'סימנת הכול לשבוע. אם הצעד גמור, "סיימתי" מעביר לתחנה הבאה.' : 'All ticked for the week. If the step is finished, "Done" moves you to the next stop.');
      var list = todo.length ? h('ul', { class: 'tcp-jr-week' }, todo.map(function (t, i) {
        var on = ticks.indexOf(i) >= 0, box = h('span', { class: 'tcp-wk-box', 'aria-hidden': 'true' }); box.innerHTML = CHECK_SVG;
        return h('li', {}, h('label', { class: 'tcp-jr-tick' + (on ? ' is-on' : '') },
          h('input', { type: 'checkbox', checked: on || undefined, onchange: function (e) {
            setTick(tk, i, e.target.checked); e.target.closest('label').classList.toggle('is-on', e.target.checked);
            var n = e.target.closest('.tcp-jr-week').querySelectorAll('input:checked').length; setMeter(n); hint.hidden = n < todo.length;
          } }), box, h('span', {}, t)));
      })) : null;
      setMeter(Math.min(ticks.length, todo.length));
      // what "done" leads to
      var after = all.filter(function (x) { return x.goalType === m.goalType && !x.done && x !== m; })[0];
      var more = h('div', { class: 'tcp-jr-more', hidden: true }, stepHow(m.goalType, m, m.pathId, true));
      var panel = h('div', { class: 'tcp-wk-step g-' + m.goalType + (jr.enter && !reduceMotion() ? ' tcp-jr-enter' : ''), 'data-k': stepKey(m) },
        h('div', { class: 'tcp-st-top' },
          h('span', { class: 'tcp-tag ' + goalTag(m.goalType) }, m.goalLabel || (typeMeta(m.goalType) || {}).label || ''),
          (function () { var st = stationOf(m, all); return st ? h('span', { class: 'tcp-st-n' }, (he ? 'תחנה ' : 'Stop ') + st.n + (he ? ' מתוך ' : ' of ') + st.of) : null; })()),
        h('h3', { class: 'tcp-jr-next-t' }, m.title),
        m.detail ? h('p', { class: 'tcp-jr-next-d' }, m.detail) : null,
        youBox(m),
        toolOffer(m.goalType, m, m.pathId),
        h('p', { class: 'tcp-jr-when' + (over ? ' is-late' : '') }, over ? U.late : (he ? 'הצעד כולו עד ' : 'The whole step by ') + fmtMonth(m.date)),
        list ? h('div', { class: 'tcp-wk-list-h' }, h('span', {}, he ? 'מה עושים השבוע' : 'This week'), h('span', { class: 'tcp-wk-meterbox' }, h('span', { class: 'tcp-wk-bar', 'aria-hidden': 'true' }, fill), meter)) : null,
        list, list ? hint : null,
        list ? null : stepHow(m.goalType, m, m.pathId, false),
        workshop(m),
        m.url ? h('div', { class: 'tcp-jr-acts' }, h('a', { class: 'plus-btn tcp-jr-go', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official)) : null,
        finishBar(m, card, after),
        h('div', { class: 'tcp-wk-links' },
          H && H.ask && ctx.openTopic && canAI() ? h('button', { type: 'button', class: 'tcp-wk-ask', onclick: function () {
            try { sessionStorage.setItem('mp-from-path', JSON.stringify({ pathId: m.pathId, key: m.key, title: m.title })); } catch (e) {}
            var w0 = stepWork(m), mine = w0.ideas.map(function (x) { return x.text; }).join('; ');
            ctx.openTopic('', H.ask[he ? 0 : 1] + (mine ? (he ? ' הרעיונות שלי עד עכשיו: ' : ' My ideas so far: ') + mine : ''));
          } }, he ? 'לשיחה מלאה עם המלווה' : 'A full chat with the Companion') : null,
          list ? h('button', { type: 'button', class: 'tcp-jr-moreb', 'aria-expanded': 'false', onclick: function (e) { more.hidden = !more.hidden; e.currentTarget.setAttribute('aria-expanded', String(!more.hidden)); } }, he ? 'הערות לצעד' : 'Notes for this step') : null),
        list ? more : null);
      return panel;
    }
    function jrStep(m, state, i) {
      var he = isHe(), meta = typeMeta(m.goalType) || {}, k = stepKey(m), open = jr.open === k, over = !m.done && isOverdue(m);
      var li = h('li', { class: 'tcp-jr-step g-' + m.goalType + ' is-' + state + (open ? ' is-open' : '') + (over ? ' is-late' : ''), 'data-k': k, style: '--i:' + Math.min(i, 14) });
      var d = new Date(m.date + 'T12:00:00');
      li.append(h('button', { type: 'button', class: 'tcp-jr-step-head', 'aria-expanded': String(open), onclick: function () { jr.open = open ? '' : k; paint(); } },
        h('span', { class: 'tcp-jr-date', 'aria-hidden': 'true' }, m.done ? h('b', { class: 'tcp-jr-date-ok' }, '✓') : h('b', {}, String(d.getDate())), m.done ? null : h('small', {}, shortMonth(m.date, false))),
        h('span', { class: 'tcp-jr-step-txt' }, h('b', {}, m.title),
          h('small', {}, (state === 'now' ? (he ? 'השבוע · ' : 'This week · ') : '') + (m.goalLabel || meta.label || '') + (over ? ' · ' + U.late : '') + (m.done ? '' : (he ? ' · עד ' : ' · by ') + fmtDay(m.date)))),
        h('span', { class: 'tcp-jr-step-chev', 'aria-hidden': 'true' })));
      if (open) li.append(h('div', { class: 'tcp-jr-step-body' },
        m.detail ? h('p', {}, m.detail) : null,
        youBox(m),
        toolOffer(m.goalType, m, m.pathId),
        stepHow(m.goalType, m, m.pathId, false),
        workshop(m),
        h('div', { class: 'tcp-jr-acts' },
          m.done ? btn(he ? 'להחזיר לפתוח' : 'Mark as not done', function () { Store.setMilestoneDone(m.pathId, m.key, false); paint(); }, 'plus-btn tcp-jr-go') : null),
        m.done ? null : finishBar(m, null, null)));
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
      var heroTool = stepTools(p.type, m)[0];
      if (heroTool) {
        actions.append(btn((isHe() ? 'לפתוח את ' : 'Open ') + heroTool.name, function () { openTool(heroTool.go, { pathId: p.id, key: m.key, title: m.title }); }, 'plus-btn primary tcp-hero-go'));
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
      var li = h('li', { class: 'tcp-step domain-' + (m.domain || 'life') + (m.done ? ' tcp-done' : '') + (isNext ? ' tcp-next' : '') + (over ? ' tcp-overdue' : '') + (i === p.milestones.length - 1 ? ' tcp-goal' : ''), 'data-k': p.id + ':' + m.key });
      var node = h('button', { type: 'button', class: 'tcp-node', 'aria-pressed': String(!!m.done), 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { if (!m.done) { try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {} } Store.setMilestoneDone(p.id, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'tcp-step-row' });
      if (m.url) row.append(h('a', { class: 'plus-btn tcp-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      row.append(btn(U.toCal, function () { downloadICS('step-' + m.key + '.ics', [m]); }, 'plus-btn tcp-step-cal'));
      if (m.done) row.append(btn(U.done + ' ✓', function () { Store.setMilestoneDone(p.id, m.key, false); paint(); }, 'plus-btn tcp-step-do tcp-on'));
      var card = h('div', { class: 'tcp-step-card' },
        h('div', { class: 'tcp-step-top' }, h('span', { class: 'tcp-step-date' }, fmtMonth(m.date)),
          over ? h('span', { class: 'tcp-step-late' }, U.late) : (isNext ? h('span', { class: 'tcp-step-badge' }, U.nextAction) : null)),
        h('b', { class: 'tcp-step-t' }, m.title), h('p', { class: 'tcp-step-d' }, m.detail), toolOffer(p.type, m, p.id), stepHow(p.type, m, p.id, isNext), row,
        m.done ? null : finishBar(Object.assign({}, m, { pathId: p.id, goalType: p.type }), null, null));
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
      var li = h('li', { class: 'tcp-step domain-' + (m.domain || 'life') + (m.done ? ' tcp-done' : '') + (isNext ? ' tcp-next' : '') + (over ? ' tcp-overdue' : ''), 'data-k': m.pathId + ':' + m.key });
      var node = h('button', { type: 'button', class: 'tcp-node', 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { if (!m.done) { try { window.MomentumStats && window.MomentumStats.track('path', 'step_done'); } catch (e) {} } Store.setMilestoneDone(m.pathId, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'tcp-step-row' });
      if (m.url) row.append(h('a', { class: 'plus-btn tcp-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      if (m.done) row.append(btn(U.done + ' ✓', function () { Store.setMilestoneDone(m.pathId, m.key, false); paint(); }, 'plus-btn tcp-step-do tcp-on'));
      var card = h('div', { class: 'tcp-step-card' },
        h('div', { class: 'tcp-step-top' }, h('span', { class: 'tcp-tag ' + goalTag(m.goalType) }, meta.label || m.goalType),
          over ? h('span', { class: 'tcp-step-late' }, U.late) : h('span', { class: 'tcp-step-date' }, fmtMonth(m.date))),
        h('b', { class: 'tcp-step-t' }, m.title), h('p', { class: 'tcp-step-d' }, m.detail), toolOffer(m.goalType, m, m.pathId), stepHow(m.goalType, m, m.pathId, isNext), row,
        m.done ? null : finishBar(m, null, null));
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
          amount && estLabel ? h('span', { class: 'tcp-pot-est' }, estLabel) : null),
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
      var emerg = grant ? Math.min(Math.round(grant * 0.6 / 100) * 100, 9000) : 0, flex = grant ? Math.max(0, grant - emerg) : 0;
      // the whole sum as one ring (owner, 6 Dec 2026: "make it beautiful, not blocks of data"): the same three parts as the plan below
      if (grant || deposit) {
        var segs = [], tot = 0, acc = 0;
        if (grant) { segs.push([MC.emergency, emerg, '#2F8A62']); segs.push([MC.flexible, flex, '#E0A21B']); }
        if (deposit) segs.push([goalLabel || MC.approved[0], deposit, '#3D7BE0']);
        segs.forEach(function (x) { tot += x[1]; });
        var stops = segs.map(function (x) { var a0 = acc / tot * 100; acc += x[1]; return x[2] + ' ' + a0.toFixed(2) + '% ' + (acc / tot * 100).toFixed(2) + '%'; }).join(', ');
        body.append(h('div', { class: 'tcp-ring-wrap' },
          h('div', { class: 'tcp-ring', style: 'background:conic-gradient(' + stops + ')', role: 'img', 'aria-label': segs.map(function (x) { return x[0] + ' ' + money(x[1]); }).join(', ') },
            h('div', { class: 'tcp-ring-c' }, h('small', {}, isHe() ? 'סה״כ' : 'Total'), h('b', {}, money(tot)))),
          h('ul', { class: 'tcp-ring-legend' }, segs.map(function (x) { return h('li', {}, h('i', { style: 'background:' + x[2] }), h('span', {}, x[0]), h('b', {}, money(x[1])), h('small', {}, Math.round(x[1] / tot * 100) + '%')); }))));
      }
      if (grant) {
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

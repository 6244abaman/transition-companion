/* Momentum — where every screen lives (declutter brief, 2 Dec 2026, §2).
 * Five areas in the bottom bar (Home, What I get, My plan, Work & study, Life & help), "Me" in the header,
 * the chat as a floating button. Every older screen id keeps working: it opens inside its area and tab.
 * Pure data + lookups, no DOM. */
(function (root) {
  'use strict';
  // [id, English, Hebrew, pages in this tab (the first one opens the tab), optional condition]
  var AREAS = [
    {id: 'home', icon: 'home', en: 'Home', he: 'בית', short: ['Home', 'בית'], tabs: []},
    {id: 'owed', icon: 'wallet', en: 'What I get', he: 'מגיע לי', short: ['What I get', 'מגיע לי'],
      why: ['Your money, the benefits and scholarships that fit you, and planning the money.', 'הכסף שלך, ההטבות והמלגות שמתאימות לך, ותכנון הכסף.'],
      tabs: [
        {id: 'mymoney', en: 'My money', he: 'הכסף שלי', pages: ['money', 'rights', 'total']},
        {id: 'benefits', en: 'Benefits & scholarships', he: 'הטבות ומלגות', pages: ['matches', 'scholarships']},
        {id: 'planmoney', en: 'Plan the money', he: 'לתכנן כסף', pages: ['grantplan', 'deposit', 'budgetplan', 'moneysplit']},
        {id: 'paytax', en: 'Payslip & tax', he: 'תלוש ומס', pages: ['payslip', 'taxcalc']}
      ]},
    {id: 'plan', icon: 'map', en: 'My plan', he: 'התוכנית שלי', short: ['Plan', 'תוכנית'],
      why: ['Your tasks, your dates and your goals, in one plan.', 'המשימות, המועדים והמטרות שלך, בתוכנית אחת.'],
      tabs: [
        {id: 'tasks', en: 'Tasks', he: 'משימות', pages: ['mytasks', 'guide', 'afterlist']},
        {id: 'dates', en: 'Dates', he: 'מועדים', pages: ['deadlines', 'calendar', 'summary']},
        {id: 'goals', en: 'Goals & path', he: 'מטרות ומסלול', pages: ['path', 'guided', 'journeyview']},
        {id: 'pre', en: 'Before discharge', he: 'לפני השחרור', pages: ['predischarge'], when: 'pre'}
      ]},
    {id: 'workstudy', icon: 'briefcase', en: 'Work & study', he: 'עבודה ולימודים', short: ['Work & study', 'עבודה ולימודים'],
      why: ['Finding work, choosing what to study, and the strengths you bring from service.', 'למצוא עבודה, לבחור מה ללמוד, והחוזקות שהבאת מהשירות.'],
      tabs: [
        {id: 'work', en: 'Work', he: 'עבודה', pages: ['work', 'cv', 'interviewsim', 'interviewprep', 'interview', 'professions', 'employers', 'prefwork', 'workerrights', 'milrecog', 'letters', 'entrepreneurship']},
        {id: 'study', en: 'Study', he: 'לימודים', pages: ['studies', 'fieldquiz', 'lost', 'studypaths', 'degrees', 'courses', 'psychometric']},
        {id: 'strengths', en: 'My strengths', he: 'החוזקות שלי', pages: ['profile', 'skillsview']}
      ]},
    {id: 'life', icon: 'lifebuoy', en: 'Life & help', he: 'חיים ועזרה', short: ['Help', 'עזרה'],
      why: ['Support when it is hard, home and daily life, and the paperwork.', 'תמיכה כשקשה, בית וחיים, והבירוקרטיה.'],
      tabs: [
        {id: 'support', en: 'Support', he: 'תמיכה', pages: ['feel', 'distress', 'family', 'mentoring', 'volunteering', 'mygroup']},
        {id: 'living', en: 'Home & life', he: 'בית וחיים', pages: ['apartment', 'costliving', 'insurance', 'travel', 'bigtrip']},
        {id: 'bureau', en: 'Paperwork', he: 'בירוקרטיה', pages: ['contacts', 'links', 'explain', 'glossary']}
      ]}
  ];
  // "Me" (the header): details, what the app knows, display, privacy, backup, the app on the phone, all tools A–Z
  var ME_PAGES = ['me', 'onboarding', 'aboutme', 'help', 'backup', 'restore', 'install', 'tools'];
  // older ids that are now another screen (links, AI deep links and bookmarks keep working)
  var ALIAS = {study: 'studies', education: 'studies', support: 'distress', emotional: 'distress', apply: 'work', benefits: 'matches', updates: 'rights',
    skills: 'profile', tasks: 'mytasks', practical: 'workstudy', journey: 'plan', myjourney: 'journeyview', settings: 'me', details: 'onboarding', strengths: 'profile',
    money_plan: 'grantplan', dates: 'deadlines', checklist: 'guide', 'my-plan': 'plan', owed: 'owed', home: 'home'};
  function areaOf(page) {
    for (var i = 0; i < AREAS.length; i++) { if (AREAS[i].id === page) return {area: AREAS[i], tab: null};
      for (var j = 0; j < AREAS[i].tabs.length; j++) if (AREAS[i].tabs[j].pages.indexOf(page) >= 0) return {area: AREAS[i], tab: AREAS[i].tabs[j]}; }
    if (ME_PAGES.indexOf(page) >= 0) return {area: {id: 'me'}, tab: null};
    return null;
  }
  function resolve(id) { id = String(id || ''); return ALIAS[id] || ALIAS[id.toLowerCase()] || id; }
  var api = {AREAS: AREAS, ME_PAGES: ME_PAGES, ALIAS: ALIAS, areaOf: areaOf, resolve: resolve,
    area: function (id) { return AREAS.filter(function (a) { return a.id === id; })[0] || null; },
    allPages: function () { var out = []; AREAS.forEach(function (a) { a.tabs.forEach(function (t) { t.pages.forEach(function (p) { if (out.indexOf(p) < 0) out.push(p); }); }); }); return out.concat(ME_PAGES); }};
  root.MomentumRoutes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

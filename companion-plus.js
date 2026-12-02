/* Momentum Companion — home, navigation, onboarding, knowledge pages and personal tools.
 * Loaded after companion-home.js in index.html and indexH.html.
 * Everything here stays in this browser (localStorage key below). No network calls.
 * It reuses the existing app functions (S, save, pushMsg, prepareTopic, sendUser,
 * TRANSITION_TOPICS, MomentumJourney) and never changes the AI consent flow. */
(function () {
  'use strict';
  if (typeof S === 'undefined' || !document.getElementById('companionHomeHub')) return;
  const $ = id => document.getElementById(id);
  const KB = window.MomentumKB || null;
  const Journey = () => window.MomentumJourney || null;
  const PKEY = 'momentum-companion-plus-v1';
  // every data key goes through the one store (declutter brief §4); the raw browser storage only for UI state
  const DS = window.TCStore ? window.TCStore.ls : localStorage;
  const VERSION = '2026.11.26-full-brief';
  // Remember which discharge-guide steps are open, so checking a task does not collapse the week.
  const guideOpenSteps = new Set();
  const he = () => S.lang === 'he';
  const tr = (en, hb) => he() ? hb : en;
  // Gendered Hebrew: pick masculine / feminine by the known gender, else a neutral slash form.
  // Usage: tr('English', gword('זכר', 'נקבה', 'ניטרלי')). When no neutral is given, falls back to the slash of both or masculine.
  const gword = (m, f, neutral) => (P && P.gender === 'f') ? f : (P && P.gender === 'm') ? m : (neutral !== undefined ? neutral : m);
  // one estimate for every tool: the questionnaire profile first, the older Home fields as fallback (brief P1-19)
  const profileEstimate = () => { try { const dv = window.TCProfile && window.TCProfile.derived(); if (dv && dv.estimate && (dv.estimate.grant || dv.estimate.deposit || dv.estimate.grantRate)) return dv.estimate; } catch (_) {} return P.service && P.monthsServed && KB ? KB.estimate(P.service, P.monthsServed, P.gender) : null; };
  const edition = () => (typeof KEY !== 'undefined' && KEY === 'gtc_H_state') ? 'he' : 'en';

  /* ---------------- preferences (local only) ---------------- */
  const DEFAULTS = {v: 1, name: '', onboarded: false, dischargeMonth: '', notDischarged: false, service: '', lone: false,
    reservist: false, monthsServed: '', pressing: '', hidden: [], theme: 'light', textSize: 'normal', reduceMotion: false,
    infoOnly: false, moods: [], days: [], backupRemindedAt: '', seenVersion: '', todayStep: null, chatMode: '', guideChecks: [], tourShown: false};
  function load() {
    try { const v = JSON.parse(DS.getItem(PKEY) || 'null'); return v && typeof v === 'object' ? {...DEFAULTS, ...v} : {...DEFAULTS}; }
    catch (_) { return {...DEFAULTS}; }
  }
  // was this browser used before this page load? (read before anything here writes) — for the one-time policy notice
  const HAD_DATA = (() => { try { return ['tc-store-v3', 'momentum-ai-consent-v2', 'momentum-stats-consent-v1', 'tc-vault-v1'] /* not the journey store: it writes itself on every first load */.some(k => localStorage.getItem(k) !== null); } catch (_) { return false; } })();
  let P = load();
  function store() { try { DS.setItem(PKEY, JSON.stringify(P)); return true; } catch (_) { return false; } }
  const todayStr = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  /* ---------------- tiny DOM helper ---------------- */
  function h(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return n;
  }
  // append() that skips null/false pieces (optional sections)
  const put = (parent, ...kids) => { kids.flat().forEach(k => { if (k !== null && k !== undefined && k !== false) parent.append(k); }); return parent; };
  const btn = (text, onclick, cls) => h('button', {type: 'button', class: cls || 'plus-btn', onclick}, text);

  // one clear confirmation for every action (brief P2-7): ~4 s, announced, with an optional "Undo"
  function toast(msg, opts) {
    let t = $('plusToast');
    if (!t) { t = h('div', {id: 'plusToast', role: 'status', 'aria-live': 'polite'}); document.body.append(t); }
    t.replaceChildren(h('span', {}, String(msg)));
    // a message about where you are (e.g. "page not found") must not stay on top of the next page
    if (opts && opts.clearOnNav) t.dataset.nav = '1'; else delete t.dataset.nav;
    if (opts && opts.link && opts.link.href) t.append(h('a', {class: 'plus-toast-undo plus-toast-link', href: opts.link.href}, opts.link.label || ''));
    if (opts && typeof opts.undo === 'function') {
      t.append(h('button', {type: 'button', class: 'plus-toast-undo', onclick: () => { try { opts.undo(); } catch (_) {} t.classList.remove('show'); }}, tr('Undo', 'ביטול')));
    }
    t.classList.add('show');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), opts && (opts.undo || opts.link) ? 5000 : 3800);
  }
  // the button that was just pressed (Safari does not focus buttons on tap, so track it ourselves)
  let lastPressed = null;
  document.addEventListener('click', e => { try { lastPressed = e.target && e.target.closest ? e.target.closest('button') : null; } catch (_) { lastPressed = null; } }, true);
  // the button that was just pressed shows "Saved ✓" instead of staying the same (brief P2-7)
  function markSaved(el, label) {
    try {
      if (!el || el.tagName !== 'BUTTON' || el.closest('#plusToast')) return;
      el.dataset.savedFrom = el.dataset.savedFrom || el.textContent;
      el.textContent = label || tr('Saved ✓', 'נשמר ✓');
      el.classList.add('is-saved'); el.setAttribute('aria-disabled', 'true');
    } catch (_) {}
  }

  /* ---------------- display preferences ---------------- */
  function applyDisplay() {
    const root = document.documentElement;
    // Light unless the soldier explicitly picks dark (following the phone's night mode mixed the palettes).
    const dark = P.theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.text = P.textSize;
    root.dataset.motion = P.reduceMotion ? 'reduce' : 'full';
    root.dataset.infoOnly = P.infoOnly ? 'true' : 'false';
    // built-in accessibility instead of a third-party widget (brief P1-18)
    root.dataset.contrast = P.highContrast ? 'high' : 'normal';
    root.dataset.links = P.underlineLinks ? 'underline' : 'normal';
    // the phone's status bar takes the colour of the top of the screen
    try { let tc = document.querySelector('meta[name="theme-color"]'); if (!tc) { tc = document.createElement('meta'); tc.name = 'theme-color'; document.head.appendChild(tc); } tc.content = dark ? '#131915' : '#F3ECE0'; } catch (_) {}
  }

  /* ---------------- visits, streak, discharge timing ---------------- */
  function recordVisit() {
    const t = todayStr();
    const first = !P.days.includes(t);
    if (first) { P.days = [...P.days, t].slice(-120); store(); }
    return first;
  }
  function streak() {
    const set = new Set(P.days); let n = 0; const d = new Date();
    while (set.has(todayStr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  // bug #19: one wording for a closing date, everywhere — today / tomorrow / in N days
  function closesIn(days, verbHe) { const v = verbHe || 'נסגרת'; return days <= 0 ? tr('closes today', v + ' היום') : days === 1 ? tr('closes tomorrow', v + ' מחר') : tr('closes in ' + days + ' days', v + ' בעוד ' + days + ' ימים'); }
  // bug #17 (2 Dec 2026): one count everywhere (Settings, Home, the AI, the guide) — the profile's own, in whole months by the day
  function monthsSinceDischarge() {
    try { const d = window.TCProfile && window.TCProfile.derived && window.TCProfile.derived(); if (d && d.monthsSinceDischarge != null) return Math.max(0, d.monthsSinceDischarge); } catch (_) {}
    if (!/^\d{4}-\d{2}$/.test(P.dischargeMonth || '')) return null;
    const [y, m] = P.dischargeMonth.split('-').map(Number), now = new Date();
    return Math.max(0, (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m));
  }
  function timingMessage() {
    const G = KB && KB.GUIDES.timeSinceDischarge, m = monthsSinceDischarge();
    if (!G || m === null) return '';
    if (m < 1) return G.week; if (m < 3) return G.months1to3; if (m < 12) return G.months3to12; return G.overYear;
  }

  /* ---------------- journey helpers ---------------- */
  function journey() { try { return Journey() ? Journey().read() : null; } catch (_) { return null; } }
  function saveAction(title, notes, dueDate) {
    const J = Journey(); if (!J) { toast(tr('My plan is unavailable in this browser.', 'התוכנית שלי אינו זמין בדפדפן הזה.')); return null; }
    const pressed = lastPressed || document.activeElement;
    try {
      const t = String(title).slice(0, 160);
      // no duplicates: the same open step is not added twice
      const have = ((J.read() || {}).actions || []).find(a => a && a.title === t && a.status !== 'done');
      if (have) { toast(tr('Already in My plan ✓', 'כבר נמצא במסע שלך ✓')); markSaved(pressed, tr('In My plan ✓', 'במסע שלי ✓')); return have; }
      const rec = J.upsert('actions', {title: t, notes: String(notes || '').slice(0, 3000), status: 'todo', dueDate: dueDate || ''});
      const added = rec && rec.actions ? rec.actions[rec.actions.length - 1] : null;
      markSaved(pressed);
      toast(tr('Saved to My plan ✓', 'נשמר במסע שלך ✓'), added && added.id && typeof J.remove === 'function' ? {undo: () => {
        try { J.remove('actions', added.id); if (pressed && pressed.dataset && pressed.dataset.savedFrom) { pressed.textContent = pressed.dataset.savedFrom; pressed.classList.remove('is-saved'); pressed.removeAttribute('aria-disabled'); } } catch (_) {}
      }} : null);
      return added;
    } catch (e) { toast(tr('Could not save: ', 'השמירה נכשלה: ') + e.message); return null; }
  }
  // the journey opens inside the app (declutter brief §2): the same address with the section to open
  const journeyUrl = tab => (S.lang === 'en' ? './index.html' : './indexH.html') + '?lang=' + S.lang + '&page=journeyview&jtab=' + encodeURIComponent(tab || '');

  /* ---------------- encouragement ---------------- */
  const CHEERS_HE = ['כל הכבוד שחזרת היום.', 'זה בסדר לא לדעת עדיין.', 'צעד קטן הוא עדיין צעד.', 'אין לוח זמנים אחד נכון למעבר.', 'מותר לנוח גם בתוך תקופה של שינוי.', 'עצם זה שבאת לבדוק, זו כבר התקדמות.'];
  const CHEERS_EN = ['Good to see you back today.', "It's okay not to know yet.", 'A small step is still a step.', "There's no single right timeline for this transition.", "It's okay to rest in a time of change.", 'Checking things out is already progress.'];
  const cheer = () => { const list = he() ? CHEERS_HE : CHEERS_EN; return list[(new Date().getDate() + P.days.length) % list.length]; };

  /* ---------------- trust helpers: date + source, honest privacy line ---------------- */
  function asOfLabel(v) {
    // One user-facing date format everywhere: Israeli DD.MM.YYYY (e.g. 27.11.2026), never the computer 2026-11-27.
    const full = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); if (full) return full[3] + '.' + full[2] + '.' + full[1];
    const m = /^(\d{4})-(\d{2})/.exec(v || ''); if (!m) return v || '';
    return m[2] + '.' + m[1];
  }
  function sourceLine(src) {
    if (!src) return null;
    return h('p', {class: 'plus-source'}, tr('Last updated: ', 'עודכן: ') + asOfLabel(src.asOf) + (src.by ? ', ' + tr('Source: ', 'מקור: ') + src.by : ''));
  }
  function privacyLine() {
    return h('p', {class: 'plus-privacy-line'}, icon('lock', 'plus-inline-ico'), ' ' + tr('Everything you write is saved only on this device. A message goes to the AI only after you approve.',
      'מה שכותבים נשאר אצלך בטלפון. ל-AI יוצא רק מה שאישרת.'),
      h('a', {class: 'plus-legal-link', href: './legal.html', lang: he() ? 'he' : 'en'}, tr('Privacy · Terms · Accessibility', 'פרטיות · תנאי שימוש · נגישות')));
  }
  const money = n => n === null || n === undefined ? '—' : (KB ? KB.fmtMoney(n) : String(n));
  const SERVICE_OPTIONS = () => [['combat', tr('Combat', 'לוחם/ת')], ['support', tr('Combat support (officially recognised)', 'תומך/ת לחימה (מוכר רשמית)')], ['other', tr('Other role (not combat)', 'תפקיד אחר (לא קרבי)')], ['national', tr('National-civilian service', 'שירות לאומי-אזרחי')], ['civ_mid', tr('Civilian service – intermediate track', 'שירות אזרחי – מסלול ביניים')], ['civ_split', tr('Civilian service – split track', 'שירות אזרחי – מסלול מפוצל')]];
  const serviceSelect = (id, value) => h('select', {id, 'aria-label': tr('Service type', 'סוג שירות')}, SERVICE_OPTIONS().map(([v, l]) => h('option', {value: v, selected: v === (value || 'combat') || undefined}, l)));
  const genderSelect = id => h('select', {id, 'aria-label': tr('Soldier', 'חייל / חיילת')}, [['', tr('Choose', 'לבחור')], ['m', tr('Male soldier', 'חייל')], ['f', tr('Female soldier', 'חיילת')]].map(([v, l]) => h('option', {value: v, selected: v === (P.gender || '') || undefined}, l)));
  // One clear sentence per rule, next to the amount (brief P2-23)
  function estimateNote(e) {
    if (!e) return null;
    const parts = [];
    if (e.capped) {
      const cap = e.countedMonths;
      parts.push(tr('By the rules, the grant and deposit count up to ' + cap + ' months for you. You served ' + P.monthsServed + ' months, so the estimate uses ' + cap + '.',
        'לפי הכללים, המענק והפיקדון נספרים אצלך עד ' + cap + ' חודשים (32 לחייל, 24 לחיילת). שירתת ' + P.monthsServed + ' חודשים, ולכן ההערכה לפי ' + cap + '.'));
    }
    if (e.trainingMonths) {
      const svc = P.service;
      parts.push(svc === 'combat'
        ? tr('The first ' + e.trainingMonths + ' training months are counted at the combat-support rate (the rule for combat soldiers).', e.trainingMonths + ' חודשי ההכשרה הראשונים נספרים בתעריף תומך לחימה (זה הכלל ללוחמים).')
        : tr('The first ' + e.trainingMonths + ' training months are counted at the lower rate.', e.trainingMonths + ' חודשי ההכשרה הראשונים נספרים בתעריף הנמוך יותר.'));
    }
    if (!P.gender) parts.push(tr('Choose male/female soldier for an exact cap (32/24 months) and tax points.', 'כדאי לבחור חייל/חיילת, זה משנה את התקרה (32/24 חודשים) ואת נקודות הזיכוי.'));
    if (parts.length) parts.push(tr('Your binding amount appears in the personal area.', 'הסכום המחייב מופיע באזור האישי.'));
    return parts.length ? h('p', {class: 'plus-muted'}, parts.join(' ')) : null;
  }
  function estimateBlock(service, months) {
    const e = KB && KB.estimate(service, months, P.gender);
    if (!e || !e.grantRate) return null;
    const rows = [
      [tr('Discharge grant, per month of service', 'מענק שחרור, לכל חודש שירות'), money(e.grantRate)],
      e.depositRate ? [tr('Personal deposit, per month of service', 'פיקדון אישי, לכל חודש שירות'), money(e.depositRate)] : null,
      e.grant !== null ? [tr('Estimated grant for ' + months + ' months', 'מענק משוער ל-' + months + ' חודשים'), '≈ ' + money(e.grant)] : null,
      e.deposit !== null ? [tr('Estimated deposit for ' + months + ' months', 'פיקדון משוער ל-' + months + ' חודשים'), '≈ ' + money(e.deposit)] : null,
      e.points ? [tr('Tax credit points', 'נקודות זיכוי במס'), (e.points[0] === e.points[1] ? e.points[0] : e.points[0] + '–' + e.points[1]) + tr(' points ≈ ', ' נקודות ≈ ') + (e.taxMonthly[0] === e.taxMonthly[1] ? money(e.taxMonthly[0]) : money(e.taxMonthly[0]) + '–' + money(e.taxMonthly[1])) + tr(' a month', ' לחודש')]
        : [tr('Tax credit points', 'נקודות זיכוי במס'), tr('up to 2 points ≈ ', 'עד 2 נקודות ≈ ') + money(2 * e.pointValue) + tr(' a month', ' לחודש')]
    ].filter(Boolean);
    return h('div', {}, h('table', {class: 'plus-table'}, h('tbody', {}, rows.map(([a, b]) => h('tr', {}, h('th', {scope: 'row'}, a), h('td', {}, b))))),
      estimateNote(e),
      h('p', {class: 'plus-muted'}, tr('You may be entitled to this. It is an estimate, not a promise, check your personal area.', 'ייתכן שזה מגיע לך. זו הערכה בלבד ולא הבטחה – כדאי לבדוק באזור האישי.')),
      sourceLine({asOf: e.asOf, by: e.source}));
  }
  function estimateCard() {
    if (!P.service) return h('div', {class: 'plus-card plus-soft'}, h('strong', {}, tr('How much might I get?', 'כמה אולי מגיע לי?')),
      h('p', {}, tr('Tell me your service type to see an estimate of the grant and tax points.', 'מה סוג השירות שלך? כך אפשר לראות הערכה של המענק ונקודות הזיכוי.')),
      btn(tr('Tell me a bit about you', 'לספר לי קצת עליך'), () => showPage('onboarding'), 'plus-btn'));
    return h('div', {class: 'plus-card plus-estimate'}, h('h2', {}, tr('Your estimate', 'ההערכה שלך') + ', ' + (KB.SERVICE_LABEL[P.service] || '')),
      estimateBlock(P.service, P.monthsServed), h('div', {class: 'plus-row'}, btn(tr('Calculator & details', 'מחשבון ופרטים'), () => showPage('money'), 'plus-link')));
  }
  function quickAnswers() {
    const faq = (KB && KB.data && KB.data.faq) || []; if (!faq.length) return null;
    return h('div', {class: 'plus-card'}, h('h2', {}, tr('Quick answers', 'תשובות מהירות')),
      ...faq.slice(0, 5).map(f => h('details', {class: 'plus-details'}, h('summary', {}, f.question), h('p', {}, f.answer))),
      btn(tr('All rights & questions', 'כל הזכויות והשאלות'), () => showPage('rights'), 'plus-link'));
  }
  function warningsBox() {
    const w = KB && KB.data && KB.data.important_warnings; if (!w || !w.length) return null;
    return h('div', {class: 'plus-warning', role: 'note'}, h('strong', {}, icon('warn', 'plus-inline-ico'), ' ' + tr('Important', 'חשוב לדעת')), h('ul', {class: 'plus-list'}, w.map(x => h('li', {}, x))));
  }
  function grantVsDeposit() {
    const t = KB && KB.data && KB.data.grant_vs_deposit; if (!t) return null;
    return h('div', {class: 'plus-card plus-soft'}, h('h2', {}, tr('Grant vs. deposit, the difference', 'מה ההבדל בין המענק לפיקדון?')), h('p', {}, t));
  }

  const PAGE_HEAD = {
    rights: {icon: 'wallet', title: ['What am I entitled to', 'מגיע לי']},
    mytasks: {icon: 'listcheck', title: ['Tasks', 'המשימות']},
    practical: {icon: 'briefcase', title: ['Work / studies / money', 'עבודה / לימודים / כסף']},
    money: {icon: 'coins', title: ['Money', 'כסף']}, work: {icon: 'briefcase', title: ['Work & CV', 'עבודה וקורות חיים']},
    studies: {icon: 'compass', title: ['Studies', 'לימודים']}, travel: {icon: 'compass', title: ['Travel', 'טיולים ונסיעות']},
    family: {icon: 'talk', title: ['Relationships & family', 'מערכות יחסים ומשפחה']}, feel: {icon: 'talk', title: ['How I feel', gword('איך אני מרגיש', 'איך אני מרגישה', 'איך ההרגשה שלי')]},
    guide: {icon: 'book', title: ['Task list', 'רשימת המשימות']},
    distress: {icon: 'heart', title: ['Human help', 'עזרה אנושית']}, help: {icon: 'person', title: ['Settings', 'הגדרות']},
    onboarding: {icon: 'person', title: ['Getting to know you', 'היכרות קצרה']}, interview: {icon: 'briefcase', title: ['Job interview', 'ראיון עבודה']}
  };

  /* ================================================================
     PAGE SYSTEM — one screen for every module, with a consistent back button
     ================================================================ */
  const hub = $('companionHomeHub');
  const page = h('main', {class: 'screen plus-page', id: 'plusPage', hidden: true, tabindex: '-1'});
  hub.before(page);
  let pageStack = [];
  let wizardJustFinished = false; // armed by the first-run wizard; consumed once Home settles (see the guided tour)
  function hideScreens() {
    ['welcome', 'chat', 'composer'].forEach(id => { if ($(id)) $(id).hidden = true; });
    hub.hidden = true;
  }
  /* Motion (Nov 2026): native-feeling transitions where the browser supports them, plain swaps elsewhere. */
  const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'reduce'; } catch (_) { return false; } };
  let lastTapped = null;
  document.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('.plus-slim, .plus-home-btn, .plus-tool, .plus-kit, .plus-tile, .plus-right-card, .plus-today'); lastTapped = t || null; }, true);
  // In-app navigation (tabs, pages, back, home) happens tens of times a day: no animation on the switch itself.
  // The sheet carries its own single, spatial motion (rises from the bottom, leaves the same way) — see closeSheetThen.
  function withTransition(update) { lastTapped = null; update(); }
  let sheetClosing = false;
  function closeSheetThen(fn) {
    if (sheetClosing) return;
    if (page.hidden || !page.classList.contains('plus-sheet') || reduceMotion()) { fn(); return; }
    sheetClosing = true;
    page.classList.remove('plus-page-in');
    page.style.transition = 'transform 240ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1))';
    requestAnimationFrame(() => { page.style.transform = 'translateY(100%)'; });
    setTimeout(() => { sheetClosing = false; page.style.transition = ''; page.style.transform = ''; fn(); }, 250);
  }
  function haptic(ms) { try { if (navigator.vibrate && !reduceMotion()) navigator.vibrate(ms || 10); } catch (_) {} }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.plus-today-check, .plus-mood button, [data-haptic], .plus-check input, .plus-wiz-next')) haptic(10); }, true);
  const ST = (e, k, o) => { try { if (window.MomentumStats) window.MomentumStats.track(e, k, o); } catch (_) {} };
  function showPage(id, push = true) {
    if (id !== 'onboarding') { try { sessionStorage.removeItem('mp-ob-cur'); } catch (_) {} } // only an open sign-up screen is resumed
    const sameNow = !push && pageStack[pageStack.length - 1] === id && !page.hidden;
    if (sameNow) { showPageNow(id, push); return; }
    withTransition(() => showPageNow(id, push), false);
  }
  function clearNavToast() { try { const t = $('plusToast'); if (t && t.dataset.nav) { t.classList.remove('show'); delete t.dataset.nav; } } catch (_) {} }
  // the after-discharge list and the task list are one screen now (testers, Dec 2026)
  const PAGE_REDIRECT = {afterlist: 'guide'};
  let guideListFirst = false;
  function showPageNow(id, push = true) {
    if (PAGE_REDIRECT[id] && PAGES[PAGE_REDIRECT[id]]) { const from = id; id = PAGE_REDIRECT[id]; if (from === 'afterlist') guideListFirst = true; }
    if (!PAGES[id] && window.MomentumRoutes) { const r = window.MomentumRoutes.resolve(id); if (r === 'home') { goHome(); return; } if (PAGES[r]) id = r; }
    clearNavToast();
    try { if (typeof closeDrawer === 'function') closeDrawer(); } catch (_) {}
    if (typeof sendingUserMessage !== 'undefined' && sendingUserMessage) { toast(tr('Please wait for the reply.', 'נא להמתין לסיום התשובה.')); return; }
    if (typeof stopSpeaking === 'function') stopSpeaking();
    const render = PAGES[id]; if (!render) return;
    const sameRefresh = !push && pageStack[pageStack.length - 1] === id && !page.hidden;
    if (!sameRefresh) ST('page', id);
    const wasSheet = !page.hidden && page.classList.contains('plus-sheet');
    const FULLSCREEN_PAGES = ['onboarding', 'path', 'moneysplit'];
    const asSheet = FULLSCREEN_PAGES.indexOf(id) < 0 && !reduceSheet() && (wasSheet || (page.hidden && hub && !hub.hidden));
    const keepY = sameRefresh ? (asSheet ? page.scrollTop : (document.scrollingElement || document.documentElement).scrollTop) : 0;
    if (push && pageStack[pageStack.length - 1] !== id) pageStack.push(id);
    if (asSheet) { ['welcome', 'chat', 'composer'].forEach(k => { if ($(k)) $(k).hidden = true; }); hub.inert = true; }
    else { hideScreens(); hub.inert = false; }
    page.classList.toggle('plus-sheet', asSheet);
    document.documentElement.classList.toggle('mp-sheet-open', asSheet);
    document.documentElement.classList.toggle('mp-onb', id === 'onboarding');
    // a refresh of the same page keeps the folds the person opened (closing them shortened the page and made it jump)
    const foldKey = d => { const s = d.querySelector(':scope > summary'); return (s ? s.textContent : '').replace(/\s+/g, ' ').trim().slice(0, 80); };
    const openFolds = sameRefresh ? [...page.querySelectorAll('details')].filter(d => d.open).map(foldKey) : [];
    page.replaceChildren();
    if (!sameRefresh) { page.classList.remove('plus-page-in'); page.style.transform = ''; page.style.transition = ''; if (asSheet && !wasSheet && !reduceMotion()) { void page.offsetWidth; page.classList.add('plus-page-in'); } }
    const meta = PAGE_HEAD[id] || {};
    setTabTitle(meta.title ? tr(meta.title[0], meta.title[1]) : '');   // a page may refine it (the questionnaire shows its question)
    const head = h('div', {class: 'plus-head'},
      icon(meta.icon || 'compass', 'plus-head-ico'),
      h('h1', {class: 'plus-head-title'}, meta.title ? tr(meta.title[0], meta.title[1]) : ''),
      h('button', {type: 'button', class: 'plus-back', 'aria-label': tr('Back', 'חזרה'), onclick: goBack}, icon('back')));
    try { window.__mpFreshPage = !sameRefresh && push; } catch (_) {} // pages that keep an inner view (a profession) open it fresh on a new visit
    const body = render();
    try { const fam = (typeof areaBar === 'function' ? areaBar(id) : null) || familyBar(id); if (fam && body && body.prepend) body.prepend(fam); } catch (_) {}
    try { const nx = typeof nextBox === 'function' ? nextBox(id) : null; if (nx && body && body.append) body.append(nx); } catch (_) {}
    // one title per screen (brief P2-2): a first heading that repeats the bar title is dropped
    try {
      const norm = x => String(x || '').replace(/[?!.\s]+/g, ' ').trim();
      const first = body && body.querySelector && body.querySelector('h1, h2');
      if (first && meta.title && norm(first.textContent) === norm(tr(meta.title[0], meta.title[1]))) first.remove();
    } catch (_) {}
    if (FOLD_PAGES.includes(id)) foldSections(body, FOLD_TOPIC[id], id);
    if (openFolds.length) [...body.querySelectorAll('details')].forEach(d => { if (openFolds.includes(foldKey(d))) d.open = true; });
    page.append(head, h('div', {class: 'plus-inner'}, body, privacyLine()));
    try { if (typeof paginate === 'function') paginate(page.querySelector('.plus-inner')); } catch (_) {}
    if (!sameRefresh) termsShown = new Set();
    try { wordsPass(page); } catch (_) {}
    page.hidden = false;
    page.dir = he() ? 'rtl' : 'ltr';
    if (asSheet) { page.append(h('div', {class: 'plus-sheet-grab', 'aria-hidden': 'true'})); page.scrollTop = keepY; }
    else { page.scrollTop = 0; try { document.scrollingElement.scrollTop = keepY; } catch (_) {} }
    if (!sameRefresh) page.focus({preventScroll: true});
    // the tab that owns this page stays highlighted (brief P2-11: "My path" no longer lights up Home)
    setNav(navFor(id));
    // the phone's Back button walks back through screens instead of leaving the app (brief P1-10)
    // editing "My details" after sign-up is a normal screen: the phone's Back returns Home from it
    const onbDone = (() => { try { return window.TCProfile && window.TCProfile.get().onboarding.status === 'done'; } catch (_) { return false; } })();
    if (!navFromPop && push && !sameRefresh && (id !== 'onboarding' || onbDone)) { try { history[famSwitch ? 'replaceState' : 'pushState']({mp: 1, id}, '', urlForPage(id)); } catch (_) {} }
    famSwitch = false;
  }
  // bug #11 (2 Dec 2026): the tab that owns a page, the same from a tap, a deep link or the phone's Back
  const TOOL_PAGES = new Set(['tools', 'apartment', 'bigtrip', 'budgetplan', 'contacts', 'costliving', 'cv', 'deadlines', 'deposit', 'employers', 'entrepreneurship', 'fieldquiz', 'grantplan', 'interviewsim', 'interviewprep', 'lost', 'mentoring', 'milrecog', 'professions', 'psychometric', 'scholarships', 'studypaths', 'total', 'payslip', 'taxcalc', 'calendar', 'summary', 'courses', 'degrees', 'prefwork', 'workerrights', 'volunteering', 'mygroup', 'matches', 'profile', 'letters', 'explainer', 'glossary', 'guide']);
  function navFor(id) {
    if (id === 'onboarding') return currentNav;
    try { const loc = window.MomentumRoutes && window.MomentumRoutes.areaOf(id); if (loc && loc.area) return loc.area.id; } catch (_) {}
    if (TOOL_PAGES.has(id) || FAMILIES.some(f => f.some(x => x[0] === id))) return 'tools';
    return currentNav === 'tools' ? 'tools' : 'home';
  }
  let navFromPop = false, famSwitch = false;
  function urlForPage(id) { const u = new URL(location.href); if (id) u.searchParams.set('page', id); else u.searchParams.delete('page'); u.hash = ''; return u.pathname + u.search; }
  window.addEventListener('popstate', e => {
    navFromPop = true;
    try {
      const id = e.state && e.state.mp && e.state.id;
      if (id && PAGES[id]) { const k = pageStack.lastIndexOf(id); if (k >= 0) pageStack = pageStack.slice(0, k); showPageNow(id); }
      else if (!page.hidden) closeSheetThen(() => { goHomeNow(); setNav('home'); });
      else setNav('home');
    } finally { navFromPop = false; }
  });
  // Long information pages: every titled card becomes a tidy fold (icon + title, opens on tap).
  const FOLD_PAGES = ['work', 'studies', 'travel', 'family', 'interview'];
  const FOLD_ICONS = ['briefcase', 'award', 'file', 'listcheck', 'talk', 'users', 'book', 'info'];
  const FOLD_TOPIC = {work: 'work', studies: 'study', travel: 'transport', family: 'health', interview: 'work'};
  const FOLD_ILLU = {work: ['briefcase', 'checklist', 'signpost', 'pen', 'receipt', 'talk', 'users', 'compass'], studies: ['cap', 'book', 'pencil', 'signpost', 'award', 'calc', 'checklist'], travel: ['map', 'piggy', 'shield', 'checklist', 'phone', 'compass'], family: ['users', 'heart', 'talk', 'house', 'checklist'], interview: ['talk', 'pen', 'checklist', 'award', 'users']};
  function foldSections(root, topic, pageId) {
    const disc = root.querySelector(':scope > .plus-disclaimer'); if (disc) root.append(disc);
    [...root.querySelectorAll(':scope > section.plus-card, :scope > .plus-card')].forEach((sec, i) => {
      const t = sec.querySelector(':scope > h2, :scope > h3'); if (!t || sec.tagName === 'DETAILS') return;
      const d = h('details', {class: 'plus-card plus-right-fold'});
      for (const a of sec.attributes) if (a.name !== 'class') d.setAttribute(a.name, a.value);
      const sum = h('summary', {class: 'plus-right-sum'}, (FOLD_ILLU[pageId] ? illu(FOLD_ILLU[pageId][i % FOLD_ILLU[pageId].length], 44, 'plus-right-illu') : icon(FOLD_ICONS[i % FOLD_ICONS.length], 'plus-right-ico topic-' + (topic || 'tasks'))), h('span', {class: 'plus-right-head'}, h('strong', {}, t.textContent)), icon('chevron', 'plus-right-chev'));
      t.remove();
      const bodyBox = h('div', {class: 'plus-right-body'}); while (sec.firstChild) bodyBox.append(sec.firstChild);
      d.append(sum, bodyBox); sec.replaceWith(d);
    });
  }
  function reduceSheet() { try { return window.innerWidth > 900; } catch (_) { return false; } }
  function hidePage() { page.hidden = true; pageStack = []; page.classList.remove('plus-sheet'); page.style.transform = ''; if (hub) hub.inert = false; document.documentElement.classList.remove('mp-onb', 'mp-sheet-open'); }
  function goBack() {
    try { if (history.state && history.state.mp && pageStack.length) { history.back(); return; } } catch (_) {}
    pageStack.pop();
    let prev = pageStack.pop();
    while (prev === 'onboarding' && P.onboarded) prev = pageStack.pop();
    if (prev) showPageNow(prev); else closeSheetThen(goHomeNow);
  }
  function goHome() { if (page.hidden) { goHomeNow(); return; } closeSheetThen(goHomeNow); }
  // the browser tab always names the screen you are on (the questionnaire used to leave "שאלה 12 מתוך 12" behind)
  const BASE_TITLE = () => tr('Momentum · the companion for discharged soldiers', 'מומנטום – המלווה לחיילים משוחררים');
  function setTabTitle(t) { try { document.title = t ? t + ' · ' + tr('Momentum', 'מומנטום') : BASE_TITLE(); } catch (_) {} }
  // one layer at a time (brief P1-9): moving to another screen closes the chat drawer
  const closeLayers = () => { try { if (typeof closeDrawer === 'function') closeDrawer(); } catch (_) {} };
  function goHomeNow() {
    clearNavToast();
    closeLayers();
    setTabTitle('');
    try { if (new URL(location.href).searchParams.has('page')) history.replaceState(null, '', urlForPage(null)); } catch (_) {}
    hidePage();
    if (window.CompanionHome) window.CompanionHome.show();
    renderHome(); setNav('home');
  }
  (function gestures() {
    let sx = 0, sy = 0, t0 = 0, mode = '', active = false;
    page.addEventListener('touchstart', e => {
      if (page.hidden || e.touches.length !== 1 || sheetClosing) return;
      const t = e.touches[0], w = window.innerWidth, rtl = page.dir === 'rtl';
      sx = t.clientX; sy = t.clientY; t0 = Date.now(); active = true; mode = '';
      const fromEdge = rtl ? sx > w - 28 : sx < 28;
      const onGrab = page.classList.contains('plus-sheet') && page.scrollTop <= 0 && (e.target.closest('.plus-head') || sy - page.getBoundingClientRect().top < 64);
      mode = fromEdge ? 'edge' : onGrab ? 'drag' : '';
      if (mode === 'drag') { page.classList.remove('plus-page-in'); page.style.transition = 'none'; }
    }, {passive: true});
    page.addEventListener('touchmove', e => {
      if (!active || !mode || e.touches.length !== 1) return;   // a second finger never makes the sheet jump
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      // the sheet follows the finger 1:1 downward; past 360px it slows (rubber band) instead of hitting a wall
      if (mode === 'drag' && dy > 0 && Math.abs(dy) > Math.abs(dx)) page.style.transform = 'translateY(' + (dy <= 360 ? dy : 360 + (dy - 360) * 0.35) + 'px)';
    }, {passive: true});
    page.addEventListener('touchend', e => {
      if (!active) return; active = false;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy, rtl = page.dir === 'rtl';
      const v = dy / Math.max(1, Date.now() - t0);   // px per ms — a quick flick is enough, no need to drag far
      if (mode === 'edge' && Math.abs(dx) > 70 && Math.abs(dy) < 60 && (rtl ? dx < 0 : dx > 0)) { haptic(8); goBack(); }
      else if (mode === 'drag') {
        if (dy > 120 || (dy > 24 && v > 0.11)) { haptic(8); page.style.transition = ''; goHome(); }   // continues down from where the finger left it
        else { page.style.transition = 'transform 200ms var(--ease-drawer, cubic-bezier(0.32, 0.72, 0, 1))'; page.style.transform = ''; setTimeout(() => { if (!sheetClosing) page.style.transition = ''; }, 220); }
      }
      mode = '';
    }, {passive: true});
  })();
  function goChat(mode) {
    setTabTitle(tr('Chat', 'צ\'אט'));
    if (P.infoOnly) { showPage('rights'); return; }
    hidePage();
    if (window.CompanionHome) window.CompanionHome.continueChat();
    setNav('chat');
    if (mode) startMode(mode); else maybeOfferModes();
    consentFirst();
  }
  function openTopic(id, question) {
    if (P.infoOnly) { toast(tr('Information-only mode is on. Turn it off in Settings to chat.', 'מצב "מידע בלבד" פעיל. אפשר לכבות אותו בהגדרות כדי לשוחח.')); return; }
    const topic = typeof TRANSITION_TOPICS !== 'undefined' && TRANSITION_TOPICS.find(t => t[0] === id);
    hidePage(); hub.hidden = true;
    if (topic && typeof prepareTopic === 'function') prepareTopic(topic);
    else if (window.CompanionHome) window.CompanionHome.continueChat();
    setNav('chat');
    if (question && $('input')) { $('input').value = question; $('input').focus({preventScroll: true}); }
    consentFirst();
  }

  /* ================================================================
     HOME — four large buttons with a short explanation each
     ================================================================ */
  const plusHome = h('section', {id: 'plusHome', class: 'plus-home', 'aria-labelledby': 'plusHomeTitle'});
  const inner = hub.querySelector('.hub-inner');
  const legacy = h('details', {class: 'plus-legacy', id: 'plusLegacy'}, h('summary', {id: 'plusLegacySummary'}));
  [...inner.children].forEach(c => legacy.append(c));
  // The original hub (duplicate shortcuts + tester form) was replaced by the new Home. Kept in the DOM
  // for existing links/tests, never shown (owner decision, 26 Nov 2026).
  legacy.hidden = true;
  inner.append(plusHome, legacy);
  // Prevent the flash of the old hub markup before this script runs: the CSS keeps
  // .hub-inner hidden until we mark it ready, which is now (old content is in hidden legacy).
  hub.classList.add('plus-ready');

  /* ===== One family, one place (testers, Dec 2026): related screens share a small switch at the top,
     so each family has a single entry in Tools instead of five overlapping ones. ===== */
  const FAMILIES = [
    [['matches', 'Benefits that fit me', 'הטבות שמתאימות לי'], ['total', 'The total', 'הפירוט המלא']],
    [['grantplan', 'The grant', 'המענק'], ['deposit', 'The deposit', 'הפיקדון'], ['budgetplan', 'Monthly budget', 'תקציב חודשי']],
    [['payslip', 'The payslip', 'התלוש'], ['taxcalc', 'Income tax', 'מס הכנסה']],
    [['interviewsim', 'Simulator', 'סימולטור'], ['interviewprep', 'Questions and tips', 'שאלות וטיפים']],
    [['fieldquiz', 'Which field fits me', 'איזה תחום מתאים לי'], ['lost', 'No direction yet', 'אין לי עדיין כיוון']],
    [['profile', 'Strengths profile', 'פרופיל החוזקות'], ['@skills', '12 skills from service', '12 כישורים מהשירות']],
    [['deadlines', 'My dates', 'המועדים שלי'], ['calendar', 'General dates', 'לוח מועדים'], ['summary', 'My month', 'החודש שלי']],
    [['professions', 'Professions', 'מקצועות'], ['courses', 'Courses', 'קורסים'], ['degrees', 'Degrees', 'תארים']],
    [['employers', 'Employers', 'מעסיקים'], ['prefwork', 'Preferred work', 'עבודה מועדפת'], ['workerrights', 'Rights at work', 'זכויות בעבודה']],
    [['mentoring', 'Mentoring', 'ליווי'], ['volunteering', 'Volunteering', 'התנדבות'], ['mygroup', 'Lone & hesder', 'בודדים והסדר']], // lone-hesder
    [['costliving', 'Cost of living', 'יוקר מחיה'], ['apartment', 'First apartment', 'דירה ראשונה']]
  ];
  function familyBar(id) {
    const fam = FAMILIES.find(f => f.some(x => x[0] === id)); if (!fam) return null;
    const items = fam.filter(x => x[0] === '@skills' || PAGES[x[0]]); if (items.length < 2) return null;
    return h('div', {class: 'plus-family', role: 'group', 'aria-label': tr('Related screens', 'מסכים קשורים')}, items.map(([pid, en, he_]) => h('button', {type: 'button', class: 'plus-family-b' + (pid === id ? ' on' : ''), 'aria-pressed': String(pid === id), onclick: () => {
      if (pid === id) return;
      if (pid === '@skills') { location.href = './skills-business.html?lang=' + S.lang; return; }
      if (pageStack[pageStack.length - 1] === id) pageStack.pop();
      famSwitch = true; showPage(pid); // bug #11: switching inside a family replaces the Back step instead of adding one
    }}, tr(en, he_))));
  }

  /* ===== Terms (testers, Dec 2026): a one-line explanation beside each term the first time it shows on a
     screen. Text only, never user input. (Gender is handled by genderizeTree below.) ===== */
  const TERMS = [
    [/(^|[^א-ת])([ובלהמש]{0,2}פי?קדון(?: ה?אישי)?)(?![א-ת])/, /\b(personal )?deposit\b/i, 'money set aside for you during service, for approved uses like study, a home or a business', 'כסף שנצבר לזכותך בשירות, למטרות מאושרות כמו לימודים, דירה או עסק', 'deposit'],
    [/(^|[^א-ת])([ובלהמש]{0,2}נקודות (?:ה)?זיכוי)(?![א-ת])/, /\b(tax )?credit points\b/i, 'a discount on income tax; discharged soldiers get extra points for a limited time', 'הנחה במס הכנסה; למשוחררים יש נקודות נוספות לתקופה מוגבלת', 'points'],
    [/(^|[^א-ת])([ובלהמש]{0,2}טופס 101)(?![\d])/, /\bform 101\b/i, 'filled in at work, so you get your tax points', 'ממלאים אותו בעבודה, וכך מקבלים את נקודות הזיכוי', 'f101'],
    [/(^|[^א-ת])([ובלהמש]{0,2}טופס 106)(?![\d])/, /\bform 106\b/i, 'the yearly summary of pay and tax your employer gives you', 'הסיכום השנתי של השכר והמס שהמעסיק נותן', 'f106'],
    [/(^|[^א-ת])([ובלהמש]{0,2}עבודה מועדפת)(?![א-ת])/, /\bpreferred work\b/i, 'work in sectors and places the state set, which earns an extra grant', 'עבודה בענפים ובמקומות שהמדינה קבעה, שמזכה במענק נוסף', 'preferred'],
    [/(^|[^א-ת])([ובלהמש]{0,2}ממדים)(?![א-ת])/, /\bMimadim\b/, 'a state program that funds academic studies for eligible discharged soldiers', 'תוכנית של המדינה שמממנת לימודים אקדמיים למשוחררים שעומדים בתנאים', 'mimadim'],
    [/(^|[^א-ת])([ובלהמש]{0,2}תשמ["״]ש)(?![א-ת])/, /\bTashmash\b/i, 'family payments: monthly help for soldiers\' families in financial hardship', 'תשלומי משפחה: סיוע חודשי למשפחות של חיילים במצב כלכלי קשה', 'tashmash'],
  ];
  const NO_WORDS = 'input,textarea,select,option,script,style,[contenteditable],.mp-term,.cv-paper,.cv-preview,.no-words';
  const NO_TERMS = 'button,a,summary,h1,h2,h3,h4,h5,h6,b,strong,dt,th,caption,legend,label,nav,[class*="title"],[class*="-head"],[class*="-name"],.plus-head,.plus-chip,.gd-opt,.ob-bar,.plus-family,.bn-badge,.plus-toast,#plusToast,.ob-about,.ob-goals'; // the about and goals screens stay short (owner, 2 Dec 2026)
  let termsShown = new Set();
  // a screen that is about the term already explains it (testers: "points (a discount on tax; … extra points)" read twice)
  const TERM_HOME = {deposit: ['deposit'], grantplan: ['deposit'], taxcalc: ['points', 'f101', 'f106'], payslip: ['points', 'f101', 'f106'], letters: ['f106'], total: ['points', 'f101', 'preferred'], rights: ['deposit']};
  function wordsPass(root) {
    const here = root === page || page.contains(root) ? (pageStack[pageStack.length - 1] || '') : 'home';
    const skipIds = TERM_HOME[here] || [];
    if (!root) return;
    const hebrew = he();
    let walker; try { walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); } catch (_) { return; }
    const nodes = []; let n; while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(t => {
      const el = t.parentElement; if (!el || el.closest(NO_WORDS)) return;
      if (el.closest(NO_TERMS) || termsShown.size >= TERMS.length || (el.dataset && el.dataset.mpt)) return;   // one note per line of text
      for (const [reHe, reEn, en, he_, tid] of TERMS) {
        const key = he_; if (termsShown.has(key) || skipIds.includes(tid)) continue;
        const m = hebrew ? reHe.exec(t.data) : reEn.exec(t.data); if (!m) continue;
        const before = t.data.slice(0, m.index), after = t.data.slice(m.index + m[0].length);
        if ((before.split('(').length > before.split(')').length) || /^\s*\(/.test(after)) continue;   // never inside parentheses
        // bug #9: never break a sentence — the note goes at the end of the sentence, and is skipped when it repeats the next word
        const termEnd = hebrew ? m.index + m[1].length + m[2].length : m.index + m[0].length;
        const tail = t.data.slice(termEnd), nextWord = (/^\s*([^\s.,;:!?()]+)/.exec(tail) || [])[1] || '';
        const note = hebrew ? he_ : en;
        if (nextWord && nextWord.length > 2 && note.indexOf(nextWord.replace(/^[ובלהמש]/, '')) >= 0) continue;
        const stop = tail.search(/[.!?;:](\s|$)/);
        if (stop < 0 && tail.trim().length > 40) continue; // a long line with no sentence end: leave it clean
        termsShown.add(key);
        const end = stop >= 0 ? termEnd + stop : t.data.replace(/\s+$/, '').length;
        const rest = t.splitText(end);
        rest.parentNode.insertBefore(h('span', {class: 'mp-term'}, ' (' + note + ')'), rest);
        try { el.dataset.mpt = '1'; } catch (_) {}
        break;
      }
    });
  }
  const wordsRoots = () => [page, plusHome];
  let wordsQueued = false;
  const wordsObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(muts => {
    if (wordsQueued) return; wordsQueued = true;
    requestAnimationFrame(() => { wordsQueued = false; const seen = new Set(); muts.forEach(m => m.addedNodes.forEach(nd => { if (nd.nodeType === 1 && !nd.classList.contains('mp-term') && !seen.has(nd)) { seen.add(nd); wordsPass(nd); } else if (nd.nodeType === 3 && nd.parentElement) wordsPass(nd.parentElement); })); });
  }) : null;
  try { wordsRoots().forEach(r => r && wordsObserver && wordsObserver.observe(r, {childList: true, subtree: true})); } catch (_) {}
  function wordsFresh(root) { termsShown = new Set(); wordsPass(root); }

  /* ===== The AI consent comes before the first question, not in the middle of it (testers, Dec 2026) ===== */
  function warmProxy() { try { if (warmProxy.done || typeof CONFIG === 'undefined') return; warmProxy.done = true; const u = new URL(CONFIG.API_URL); fetch(u.origin + '/health', {mode: 'no-cors', cache: 'no-store'}).catch(() => {}); } catch (_) {} }
  function consentFirst() {
    try {
      const C = window.MomentumAIConsent; if (!C || P.infoOnly || typeof CONFIG === 'undefined' || !C.ask || !C.isGranted) return;
      if (hasUserMessages()) return;                       // already talking: consent comes with the next message, as before
      if (C.isGranted(CONFIG.API_URL)) { warmProxy(); return; }
      const st = C.read && C.read();
      if (st && (st.status === 'declined' || st.status === 'withdrawn')) return;   // they chose; it comes back only when they send
      setTimeout(() => {
        if (hasUserMessages() || document.getElementById('ai-approve') || (typeof sendingUserMessage !== 'undefined' && sendingUserMessage)) return;
        const s2 = C.read && C.read(); if (s2 && s2.status && s2.status !== 'granted') return;
        C.ask(CONFIG.API_URL, S.lang).then(() => { warmProxy(); try { $('input') && $('input').focus({preventScroll: true}); } catch (_) {} }, () => {});
      }, 300);
    } catch (_) {}
  }


  /* Line icons (static markup, no user data). Stroke uses currentColor. */
  const SVG = {
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>', // Lucide lock (ISC)
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>', // Lucide chevron-left (ISC)
    // Duotone "illustrated" icons (27 Nov 2026) — filled shapes in the topic colour, used inside soft circles.
    banknote: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2.5" fill="currentColor" opacity=".28"/><rect x="2.5" y="6" width="19" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="6.2" cy="12" r="1" fill="currentColor"/><circle cx="17.8" cy="12" r="1" fill="currentColor"/></svg>',
    piggy: '<svg viewBox="0 0 24 24"><path d="M5 11.5C5 8 8.2 6 12 6c1.5 0 2.9.3 4 .9l2.4-1.4-.5 2.9c1 .9 1.6 2 1.8 3.1H21v3h-1.6c-.5 1.1-1.3 2-2.4 2.6V20h-2.6l-.6-1.4c-.6.1-1.2.2-1.8.2s-1.3-.1-1.9-.2L9.6 20H7v-2.6C5.8 16.3 5 14.4 5 11.5Z" fill="currentColor" opacity=".3"/><path d="M5 11.5C5 8 8.2 6 12 6c1.5 0 2.9.3 4 .9l2.4-1.4-.5 2.9c1 .9 1.6 2 1.8 3.1H21v3h-1.6c-.5 1.1-1.3 2-2.4 2.6V20h-2.6l-.6-1.4c-.6.1-1.2.2-1.8.2s-1.3-.1-1.9-.2L9.6 20H7v-2.6C5.8 16.3 5 14.4 5 11.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="15.5" cy="10.5" r="1" fill="currentColor"/><path d="M10 7.8h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M5 11.5H3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    percent: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.5.9 2.5-2.2 1.6-.8 2.6-2.7-.1L12 21.2l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.5-.9-2.5 2.2-1.6.8-2.6 2.7.1L12 2.8Z" fill="currentColor" opacity=".3"/><path d="M12 2.8l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.5.9 2.5-2.2 1.6-.8 2.6-2.7-.1L12 21.2l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.5-.9-2.5 2.2-1.6.8-2.6 2.7.1L12 2.8Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 15l6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9.3" cy="9.3" r="1.3" fill="currentColor"/><circle cx="14.7" cy="14.7" r="1.3" fill="currentColor"/></svg>',
    bus: '<svg viewBox="0 0 24 24"><rect x="4.5" y="3.5" width="15" height="15" rx="3" fill="currentColor" opacity=".3"/><rect x="4.5" y="3.5" width="15" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 11h15" stroke="currentColor" stroke-width="1.5"/><rect x="7" y="6" width="10" height="3" rx="1" fill="currentColor"/><circle cx="8" cy="15" r="1.2" fill="currentColor"/><circle cx="16" cy="15" r="1.2" fill="currentColor"/><path d="M7 18.5V20.5M17 18.5V20.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3Z" fill="currentColor" opacity=".3"/><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.8 12.2l2.2 2.2 4.3-4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cap: '<svg viewBox="0 0 24 24"><path d="M2.5 9L12 4.5 21.5 9 12 13.5 2.5 9Z" fill="currentColor" opacity=".35"/><path d="M2.5 9L12 4.5 21.5 9 12 13.5 2.5 9Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.5 11v4.2c0 1.7 2.5 3.3 5.5 3.3s5.5-1.6 5.5-3.3V11" fill="currentColor" opacity=".2"/><path d="M6.5 11v4.2c0 1.7 2.5 3.3 5.5 3.3s5.5-1.6 5.5-3.3V11M21 9.3v5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.3" fill="currentColor" opacity=".35"/><circle cx="9" cy="8.5" r="3.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 19.5c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3" fill="currentColor" opacity=".25"/><path d="M3 19.5c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="16.5" cy="9.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M17 14.4c2.3.3 3.7 1.9 4 4.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    building: '<svg viewBox="0 0 24 24"><rect x="5" y="3.5" width="14" height="17" rx="1.5" fill="currentColor" opacity=".3"/><rect x="5" y="3.5" width="14" height="17" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8.5 7.5h2M13.5 7.5h2M8.5 11h2M13.5 11h2M8.5 14.5h2M13.5 14.5h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M10.5 20.5v-3h3v3" fill="currentColor"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M6 4h10.5l-2 4 2 4H6V4Z" fill="currentColor" opacity=".35"/><path d="M6 21V4h10.5l-2 4 2 4H6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    listcheck: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="currentColor" opacity=".25"/><rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 9l1.5 1.5L11 8M7 14.5l1.5 1.5L11 13.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.5 9.5h3.5M13.5 15h3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M7.3 3.5l2.4 3.7-1.6 2.2c.9 2.2 2.4 3.7 4.6 4.6l2.2-1.6 3.7 2.4-1 3.2c-.3.9-1.2 1.5-2.2 1.4C9.3 18.8 5.2 14.7 4.6 8.6c-.1-1 .5-1.9 1.4-2.2l1.3-2.9Z" fill="currentColor" opacity=".35"/><path d="M7.3 3.5l2.4 3.7-1.6 2.2c.9 2.2 2.4 3.7 4.6 4.6l2.2-1.6 3.7 2.4-1 3.2c-.3.9-1.2 1.5-2.2 1.4C9.3 18.8 5.2 14.7 4.6 8.6c-.1-1 .5-1.9 1.4-2.2l1.3-2.9Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M6.5 3h7.5l4.5 4.5V21h-12V3Z" fill="currentColor" opacity=".28"/><path d="M6.5 3h7.5l4.5 4.5V21h-12V3Z M14 3v4.5h4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 12h6M9 15h6M9 18h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M3.5 5.5c3-1 5.8-.7 8.5 1v13c-2.7-1.7-5.5-2-8.5-1v-13Z" fill="currentColor" opacity=".35"/><path d="M20.5 5.5c-3-1-5.8-.7-8.5 1v13c2.7-1.7 5.5-2 8.5-1v-13Z" fill="currentColor" opacity=".18"/><path d="M3.5 5.5c3-1 5.8-.7 8.5 1 2.7-1.7 5.5-2 8.5-1v13c-3-1-5.8-.7-8.5 1-2.7-1.7-5.5-2-8.5-1v-13ZM12 6.5v13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2.5" fill="currentColor" opacity=".28"/><rect x="5" y="3" width="14" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="7.5" y="5.5" width="9" height="3.5" rx="1" fill="currentColor"/><circle cx="9" cy="12.5" r="1" fill="currentColor"/><circle cx="12" cy="12.5" r="1" fill="currentColor"/><circle cx="15" cy="12.5" r="1" fill="currentColor"/><circle cx="9" cy="16" r="1" fill="currentColor"/><circle cx="12" cy="16" r="1" fill="currentColor"/><circle cx="15" cy="16" r="1" fill="currentColor"/></svg>',
    award: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="5.5" fill="currentColor" opacity=".3"/><circle cx="12" cy="9" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8.7 13.4L7.5 21l4.5-2.4 4.5 2.4-1.2-7.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 6.5l.8 1.6 1.7.2-1.3 1.2.3 1.7-1.5-.8-1.5.8.3-1.7-1.3-1.2 1.7-.2.8-1.6Z" fill="currentColor"/></svg>',
    lifebuoy: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="currentColor" opacity=".25"/><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 6l3.5 3.5M18 6l-3.5 3.5M6 18l3.5-3.5M18 18l-3.5-3.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    map: '<svg viewBox="0 0 24 24"><path d="M3.5 6l5.5-2 6 2 5.5-2v14l-5.5 2-6-2-5.5 2V6Z" fill="currentColor" opacity=".28"/><path d="M3.5 6l5.5-2 6 2 5.5-2v14l-5.5 2-6-2-5.5 2V6ZM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    linkic: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    handcoins: '<svg viewBox="0 0 24 24"><circle cx="15.5" cy="7" r="3.5" fill="currentColor" opacity=".35"/><circle cx="15.5" cy="7" r="3.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 14.5h3l3.5-1.5h4c.9 0 1.5.6 1.5 1.4 0 .8-.6 1.4-1.5 1.4H11l5.5-.3 3-2c.7-.4 1.5-.2 1.8.5.2.5 0 1-.4 1.4L15.5 20H6l-3-.5v-5Z" fill="currentColor" opacity=".25"/><path d="M3 14.5h3l3.5-1.5h4c.9 0 1.5.6 1.5 1.4 0 .8-.6 1.4-1.5 1.4H11l5.5-.3 3-2c.7-.4 1.5-.2 1.8.5.2.5 0 1-.4 1.4L15.5 20H6l-3-.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>',
    talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    logo: '<svg viewBox="0 0 64 34" fill="none"><path d="M2 31 22 6l9 11 7-8 24 22" fill="#2F5A46"/><path d="M22 6 13 17.5l5-2.5 4 4 4-4 5 2" stroke="#F5F1E9" stroke-width="1.6" stroke-linejoin="round"/><path d="M38 9l-5 6 3-1 2 2 3-2 2 1" stroke="#F5F1E9" stroke-width="1.4" stroke-linejoin="round"/><path d="M1 33c18-5 44-5 62 0" stroke="#2F5A46" stroke-width="2" stroke-linecap="round"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>',
    person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="#E0565B"><path d="M12 20.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.6-7.5 10-7.5 10Z"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/></svg>',
    clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    collapse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v14"/><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/></svg>',
    coins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.744 17.736a6 6 0 1 1-7.48-7.48"/><path d="M15 6h1v4"/><path d="m6.134 14.768.866-.5 2 3.464"/><circle cx="16" cy="8" r="6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="#6FA58A" stroke="#2F5A46" stroke-width="1.4" stroke-linejoin="round"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="#E0A020" stroke-width="1.8" stroke-linejoin="round"><path d="M12 4 21 19.5H3L12 4Z" fill="#FCE9B8"/><path d="M12 10v4.5M12 17h.01" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
  };
  const icon = (name, cls) => { const s = h('span', {class: 'plus-ico' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true'}); s.innerHTML = SVG[name] || ''; return s; };
  // Illustrated icons (illustrations.js). Falls back to the line icon when the illustration set is missing.
  const ILLU_FOR = {cvpen: 'pen', bag: 'piggy', bulb: 'footsteps', listcheck: 'checklist', check: 'checklist', calendar: 'calendar', heart: 'heart'};
  const illu = (name, size, cls, fallback) => {
    if (!window.MomentumIllu || !window.MomentumIllu(name)) return icon(fallback || name, cls);
    const sp = h('span', {class: 'plus-illu' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true'}); sp.innerHTML = window.MomentumIllu(name, size || 44); return sp;
  };
  window.MomentumPlusIcon = icon;
  // Header on Home: mountain logo + gear (the existing "More" menu). AI consent settings move into that menu.
  const bar = document.querySelector('header.bar');
  if (bar && !bar.querySelector('.plus-logo')) bar.append(icon('logo', 'plus-logo'));
  // Chat header (reference): collapse-to-home at the start, avatar + name + Online in the middle, history at the end.
  if (bar && !$('plusChatHead')) {
    const av = h('span', {class: 'plus-avatar', 'aria-hidden': 'true'}); av.innerHTML = SVG.logo;
    bar.append(
      h('button', {type: 'button', id: 'plusChatHome', class: 'plus-chat-hbtn', 'aria-label': tr('Back to Home', 'חזרה לבית'), onclick: () => goHome()}, icon('collapse')),
      h('div', {id: 'plusChatHead', class: 'plus-chat-head'}, av, h('strong', {id: 'plusChatName'}), h('span', {class: 'plus-online'}, h('i'), h('span', {id: 'plusOnlineText'}))),
      h('button', {type: 'button', id: 'plusHistoryBtn', class: 'plus-chat-hbtn', 'aria-label': tr('Past conversations', 'שיחות קודמות'), title: tr('Past conversations', 'שיחות קודמות'), 'aria-controls': 'chatHistory', 'aria-expanded': 'false',
        onclick: e => { const p = $('chatHistory'); if (p) { p.open = !p.open; e.currentTarget.setAttribute('aria-expanded', String(p.open)); } }}, icon('history')));
    try { const ch = $('chatHistory'); if (ch) ch.addEventListener('toggle', () => { const b = $('plusHistoryBtn'); if (b) b.setAttribute('aria-expanded', String(ch.open)); }); } catch (_) {}
  }
  // Language switcher next to the gear (Home header). Each language is its own edition of the app.
  if (bar && !$('plusLang')) {
    const langBox = h('div', {id: 'plusLang', class: 'plus-lang', role: 'group', 'aria-label': 'שפה / Language'});
    [['he', 'עב', 'עברית', './indexH.html?lang=he#home'], ['en', 'EN', 'English', './index.html?lang=en#home']].forEach(([code, short, name, url]) => {
      langBox.append(h('a', {href: url, lang: code, 'aria-label': name, 'aria-current': edition() === code ? 'true' : null, class: 'plus-lang-opt'}, short));
    });
    bar.append(langBox);
  }
  function paintChatHead() {
    if ($('plusChatName')) $('plusChatName').textContent = tr('Your Companion', 'המלווה שלך');
    if ($('plusOnlineText')) $('plusOnlineText').textContent = navigator.onLine === false ? tr('Offline', 'לא מחובר') : tr('Online', 'מחובר');
    if ($('plusHistoryBtn')) $('plusHistoryBtn').setAttribute('aria-label', tr('Previous conversations', 'שיחות קודמות'));
    const input = $('input'); if (input) input.placeholder = tr('Write a message…', 'כתבו הודעה…');
  }
  function moveConsent() {
    const cs = $('btnAIConsentSettings'), items = document.querySelector('.companion-more-items');
    if (cs && items && cs.parentElement !== items) { cs.classList.add('chip'); items.append(cs); cs.addEventListener('click', () => { const m = $('companionMore'); if (m) m.open = false; }); }
  }
  moveConsent(); document.addEventListener('DOMContentLoaded', moveConsent); setTimeout(moveConsent, 0);

  // Order matches the reference: (RTL) top-right, top-left, bottom-right, bottom-left.
  const HOME_BUTTONS = [
    {id: 'rights', icon: 'wallet', illu: 'wallet', topic: 'money', he: ['מגיע לי', '(מענק, פיקדון, נקודות זיכוי)', 'מענק, פיקדון, נקודות זיכוי ועוד, בשפה פשוטה.'], en: ['What I am entitled to', '(grant, deposit, tax points)', 'Grant, deposit, tax points and more, in plain words.']},
    {id: 'practical', icon: 'briefcase', illu: 'briefcase', topic: 'study', he: ['עבודה / לימודים / כסף', '', 'קורות חיים, לימודים, תקציב, טיול ומשפחה.'], en: ['Work / studies / money', '', 'CV, studies, budget, travel and family.']},
    {id: 'guide', icon: 'book', illu: 'book', topic: 'guide', he: ['רשימת המשימות', '', 'צעד אחרי צעד: מה לעשות אחרי השחרור.'], en: ['Task list', '', 'Step by step: what to do after discharge.']},
    {id: 'journey', icon: 'map', illu: 'map', topic: 'journey', he: ['המסלול שלי', '', 'לבנות מסלול אישי מדורג עד המטרה: תואר, עבודה, טיול ועוד.'], en: ['My Path', '', 'Build a step-by-step personal route to your goal.']}
  ];
  function homeAction(id) {
    if (id === 'journey') { if (window.MomentumPath && (PAGES.path)) { showPage('path'); setNav('journey'); return; } location.href = journeyUrl('overview'); return; }
    if (id === 'guide') { showPage('guide'); return; }
    showPage(id);
  }

  /* -------- mood row on Home (same data as the "How I feel" page) -------- */
  const MOODS = [
    {v: 1, he: 'קשה מאוד', en: 'Very hard', color: '#F2A7A3', mouth: 'M8.3 16.6c1.9-2 5.5-2 7.4 0'},
    {v: 2, he: 'קשה', en: 'Hard', color: '#F3A877', mouth: 'M8.8 15.8c1.7-1 4.7-1 6.4 0'},
    {v: 3, he: 'ככה', en: 'So-so', color: '#F2CB63', mouth: 'M9 15h6'},
    {v: 4, he: 'טוב', en: 'Good', color: '#B6D98A', mouth: 'M8.8 14.2c1.7 1.2 4.7 1.2 6.4 0'},
    {v: 5, he: 'מצוין', en: 'Great', color: '#62B26F', mouth: 'M8.3 13.8c1.9 2.2 5.5 2.2 7.4 0'}
  ];
  function face(m) {
    const s = h('span', {class: 'plus-face', 'aria-hidden': 'true', style: 'background:' + m.color});
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#2A2F2A" stroke-width="1.5" stroke-linecap="round"><circle cx="9" cy="10" r="1" fill="#2A2F2A" stroke="none"/><circle cx="15" cy="10" r="1" fill="#2A2F2A" stroke="none"/><path d="' + m.mouth + '"/>' + (m.brow ? '<path d="M7.5 7.6l2.4.8M16.5 7.6l-2.4.8"/>' : '') + '</svg>';
    return s;
  }
  let moodOpen = false;
  function moodRow() {
    const t = todayStr(), today = P.moods.find(m => m.d === t);
    const card = h('div', {class: 'plus-mood-card', role: 'group', 'aria-label': tr('How do you feel today?', 'איך ההרגשה היום?')},
      MOODS.map(m => h('button', {type: 'button', class: 'plus-mood-item', 'aria-pressed': String(!!today && today.v === m.v), onclick: () => {
        try { if (window.MomentumStats) window.MomentumStats.track('mood', String(m.v)); } catch (_) {} P.moods = [...P.moods.filter(x => x.d !== t), {d: t, v: m.v, note: (today && today.note) || ''}].slice(-90); store();
        moodOpen = true; renderHome();
      }}, face(m), h('span', {class: 'plus-mood-label'}, he() ? m.he : m.en))));
    return h('div', {class: 'plus-mood-wrap'}, card, today && moodOpen ? moodResponse(today) : (today ? h('button', {type: 'button', class: 'plus-mood-again', onclick: () => { moodOpen = true; renderHome(); }}, tr('What can help today?', 'מה יכול לעזור היום?')) : null));
  }
  // A short, practical answer to the check-in, right here — no jump to another page.
  function moodResponse(today) {
    const v = today.v, t = todayStr();
    const recent = P.moods.slice(-7), lowRun = recent.slice(-3).length === 3 && recent.slice(-3).every(m => m.v <= 2);
    const note = h('input', {type: 'text', maxlength: '140', class: 'plus-mood-note', placeholder: tr('What affected today? (optional, only on your phone)', 'מה השפיע היום? (לא חובה, נשמר רק בטלפון)'), 'aria-label': tr('Note for today', 'הערה להיום')});
    note.value = today.note || '';
    note.addEventListener('change', () => { const m = P.moods.find(x => x.d === t); if (m) { m.note = note.value.trim().slice(0, 140); store(); toast(tr('Saved ✓', 'נשמר ✓')); } });
    const dots = h('div', {class: 'plus-mood-week', 'aria-label': tr('Last 7 check-ins', '7 הבדיקות האחרונות')}, recent.map(m => h('i', {class: 'mv' + m.v, title: m.d})));
    const action = (ill, title, sub, onclick, href, noTrack) => {
      const inner = [illu(ill, 34, 'plus-mood-ill'), h('span', {}, h('b', {}, title), sub ? h('small', {}, sub) : null)];
      return href ? h('a', noTrack ? {class: 'plus-mood-act', href, 'data-no-track': ''} : {class: 'plus-mood-act', href}, ...inner) : h('button', {type: 'button', class: 'plus-mood-act', onclick}, ...inner);
    };
    let title, acts, support = null;
    if (v === 1) {
      // owner (2 Dec 2026): a hard or very hard day is not a crisis. Calm, practical options; no hotline pushed here.
      title = tr('That sounds like a really hard day. It is OK to slow down. What would help a little right now?', 'נשמע שזה יום ממש קשה. מותר להאט. מה יעזור קצת עכשיו?');
      acts = [action('heart', tr('One minute of breathing', 'דקה של נשימה'), tr('In 4, hold 4, out 6', 'שאיפה 4, עצירה 4, נשיפה 6'), e => breathe(e.currentTarget)),
        P.infoOnly ? null : action('talk', tr('Write it to the Companion', 'לכתוב למלווה'), tr('Not a person, but it listens', 'לא אדם, אבל מקשיב'), () => openTopic('support')),
        action('users', tr('Someone to talk to', 'מישהו לדבר איתו'), tr('Mentors and youth centres', 'מנטורים ומרכזי צעירים'), () => showPage(PAGES.mentoring ? 'mentoring' : 'contacts'))];
    } else if (v === 2) {
      title = lowRun ? tr('A few hard days in a row. Maybe one small thing that usually helps you?', 'כמה ימים קשים ברצף. אולי דבר אחד קטן שבדרך כלל עוזר לך?') : tr('Thanks for being honest. A hard day is allowed.', gword('תודה שאתה כן. מותר שיהיה יום קשה.', 'תודה שאת כנה. מותר שיהיה יום קשה.', 'תודה על הכנות. מותר שיהיה יום קשה.'));
      acts = [action('heart', tr('One minute of breathing', 'דקה של נשימה'), tr('In 4, hold 4, out 6', 'שאיפה 4, עצירה 4, נשיפה 6'), e => breathe(e.currentTarget)),
        P.infoOnly ? null : action('talk', tr('Write it to the Companion', 'לכתוב למלווה'), tr('Not a person, but it listens', 'לא אדם, אבל מקשיב'), () => openTopic('support')),
        action('footsteps', tr('One small step', 'צעד קטן אחד'), tr('10 minutes is enough', '10 דקות זה מספיק'), () => { const el = document.querySelector('.plus-today-row'); if (el) el.scrollIntoView({behavior: 'smooth', block: 'center'}); })];
    } else if (v === 3) {
      title = tr('An ordinary day, good for one small step.', 'יום רגיל, מתאים לצעד קטן אחד.');
      acts = [action('footsteps', tr('Pick one small step', 'לבחור צעד קטן אחד'), tr('10 minutes is enough', '10 דקות זה מספיק'), () => { const el = document.querySelector('.plus-today-row'); if (el) el.scrollIntoView({behavior: 'smooth', block: 'center'}); else showPage('rights'); }),
        action('wallet', tr('Check what I am entitled to', 'לבדוק מה מגיע לי'), null, () => showPage('rights')),
        action('heart', tr('One minute of breathing', 'דקה של נשימה'), null, e => breathe(e.currentTarget))];
    } else {
      title = v === 5 ? tr('A great day! Worth riding that energy into one thing that moves you forward.', 'יום מצוין! שווה לרתום את האנרגיה לדבר אחד שמקדם אותך.')
        : tr('A good day. A fine time for one step forward.', 'יום טוב. זמן טוב לצעד אחד קדימה.');
      acts = [PAGES.cv ? action('pen', tr('Work on my CV', 'לעבוד על קורות החיים'), tr('About 10 minutes', 'בערך 10 דקות'), () => showPage('cv')) : null,
        action('calendar', tr('Plan the week', 'לתכנן את השבוע'), tr('In My plan', 'במסע שלי'), null, './my-journey.html?lang=' + S.lang),
        action('wallet', tr('Claim something I am owed', 'לממש משהו שמגיע לי'), null, () => showPage('rights'))];
    }
    return h('div', {class: 'plus-mood-resp', 'aria-live': 'polite'},
      h('div', {class: 'plus-mood-resp-top'}, h('p', {}, title), h('button', {type: 'button', class: 'plus-mood-close', 'aria-label': tr('Close', 'סגירה'), onclick: () => { moodOpen = false; renderHome(); }}, '✕')),
      support, h('div', {class: 'plus-mood-acts'}, acts.filter(Boolean)), note, recent.length > 1 ? dots : null);
  }
  function breathe(el) {
    if (!el || el.dataset.busy) return; el.dataset.busy = '1';
    const label = el.querySelector('b'), orig = label.textContent, reduce = document.documentElement.dataset.motion === 'reduce';
    const phases = [[tr('Breathe in…', 'שאיפה…'), 4], [tr('Hold…', 'עצירה…'), 4], [tr('Breathe out…', 'נשיפה…'), 6]];
    let round = 0, i = 0;
    el.classList.add('is-breathing');
    const next = () => {
      if (round >= 4) { label.textContent = tr('Well done ✓', 'כל הכבוד ✓'); el.classList.remove('is-breathing'); setTimeout(() => { label.textContent = orig; delete el.dataset.busy; }, 2500); return; }
      const [txt, sec] = phases[i]; label.textContent = txt; el.style.setProperty('--bdur', sec + 's'); el.dataset.phase = i;
      i++; if (i === phases.length) { i = 0; round++; }
      setTimeout(next, reduce ? sec * 1000 : sec * 1000);
    };
    next();
  }

  /* -------- compact rows: estimate + small step -------- */
  function distressBtn() {
    const b = btn(tr("I'm not feeling okay", gword('אני לא מרגיש בסדר', 'אני לא מרגישה בסדר', 'אני לא מרגיש/ה בסדר')), () => showPage('distress'), 'plus-distress');
    return b;
  }
  function rowCard(cls, iconName, label, value, onclick, note) {
    return h('button', {type: 'button', class: 'plus-row-card ' + cls, onclick},
      ILLU_FOR[iconName] ? illu(ILLU_FOR[iconName], 40, 'plus-row-illu', iconName) : icon(iconName, 'plus-row-ico'), h('span', {class: 'plus-row-text'}, h('small', {}, label, note ? h('em', {}, ', ' + note) : null), h('strong', {}, value)), icon('chevron', 'plus-row-chev'));
  }
  // Optional strengths profile: a calm invitation, or directions that come from the soldier's own answers.
  function profileBox(kind) {
    const M = window.MomentumProfile; if (!M || !PAGES.profile) return null;
    const pr = M.read(); if (!pr.enabled) return null;
    const dirs = kind === 'study' ? M.studyDirections() : M.workDirections();
    if (!dirs.length) return h('button', {type: 'button', class: 'plus-profile-invite', onclick: () => showPage('profile')}, illu('compass', 40),
      h('span', {}, h('b', {}, kind === 'study' ? tr('Not sure what to study?', gword('לא בטוח מה ללמוד?','לא בטוחה מה ללמוד?','לא בטוח/ה מה ללמוד?')) : tr('Which jobs fit you?', 'איזו עבודה מתאימה לך?')),
        h('small', {}, tr('A short optional questionnaire tailors these suggestions to you', 'שאלון קצר (לא חובה) יתאים את ההמלצות אליך'))));
    return h('section', {class: 'plus-card plus-profile-dirs'}, h('div', {class: 'plus-profile-dirs-head'}, illu('compass', 36), h('div', {}, h('b', {}, kind === 'study' ? tr('Directions to check, from your answers', 'כיוונים לבדוק, לפי התשובות שלך') : tr('Directions that fit your profile', 'כיוונים שמתאימים לפרופיל שלך')),
        h('small', {}, (M.basis(kind) ? tr('Based on ', 'על סמך ') + M.basis(kind) + '. ' : '') + tr('Ideas to explore, not a verdict.', 'רעיונות לבדיקה, לא קביעה.')))),
      h('div', {class: 'pa-chips'}, dirs.map(d => h('button', {type: 'button', class: 'pa-chip', onclick: () => askOrSave(d, kind)}, d))),
      h('div', {class: 'plus-row'}, btn(tr('My profile', 'הפרופיל שלי'), () => showPage('profile'), 'plus-link')));
  }
  function askOrSave(d, kind) {
    const q = kind === 'study' ? tr('Tell me about studying ' + d + ': what it involves, entry requirements in general, and what I should check first.', 'ספרו לי על לימודי ' + d + ': מה זה כולל, תנאי קבלה באופן כללי, ומה כדאי לי לבדוק קודם.')
      : tr('Tell me about working in ' + d + ' as a discharged soldier: what the work is like and how to start.', 'ספרו לי על עבודה בתחום ' + d + ' כחייל משוחרר: איך העבודה נראית ואיך מתחילים.');
    if (!P.infoOnly) goChatWith(q); else saveAction(tr('Explore: ', 'לבדוק: ') + d, '');
  }
  function goChatWith(q) { openTopic('', q); }
  function slimRow(ill, title, sub, onclick, cls) { return h('button', {type: 'button', class: 'plus-slim' + (cls ? ' ' + cls : ''), onclick}, illu(ill, 30, 'plus-slim-ill'), h('span', {class: 'plus-slim-t'}, h('b', {}, title), sub ? h('small', {}, sub) : null), icon('chev', 'plus-slim-chev')); }
  let homeFaqOpen = false;
  // one way in to strengths (testers, Dec 2026): the strengths profile, with the 12-skill rating beside it
  function strengthsRow() {
    let n = 0; try { const a = JSON.parse(DS.getItem('momentum-business-skills-v1') || 'null'); n = a && a.answers ? Object.values(a.answers).filter(x => x && typeof x.rating === 'number').length : 0; } catch (_) {}
    const M = window.MomentumProfile, has = !!(M && M.has && M.has());
    const go = () => { if (PAGES.profile && M) showPage('profile'); else location.href = './skills-business.html?lang=' + S.lang; };
    const sub = has ? tr(M.completion().done + ' of 5 parts' + (n ? ' · ' + n + ' skills rated' : ''), M.completion().done + ' מתוך 5 חלקים' + (n ? ' · ' + n + ' כישורים דורגו' : ''))
      : n ? tr(n + ' skills rated, see results and CV lines', n + ' כישורים דורגו, לראות תוצאות ושורות לקורות חיים')
      : tr('What the army taught you, in civilian words', 'מה הצבא לימד אותך, במילים אזרחיות');
    return slimRow('award', tr('My strengths', 'החוזקות שלי'), sub, go, 'plus-strengths-row');
  }
  // no months yet ("I don't know" at sign-up): an estimate by a full service — honest range, labelled as such
  function fullServiceRange() {
    if (!KB || !KB.estimate) return null;
    const types = P.service ? [P.service] : ['other', 'support', 'combat'];
    // bug #16: when the months are known and only the service type is missing, the range is by those months, across the types
    const known = Number(P.monthsServed) > 0 ? Number(P.monthsServed) : 0;
    const gs = P.gender === 'f' ? [['f', known || 24]] : P.gender === 'm' ? [['m', known || 32]] : [['f', known || 24], ['m', known || 32]];
    let lo = Infinity, hi = 0;
    types.forEach(t => gs.forEach(([g, m]) => { try { const e = KB.estimate(t, m, g); if (e && e.grant != null) { const v = (e.grant || 0) + (e.deposit || 0); lo = Math.min(lo, v); hi = Math.max(hi, v); } } catch (_) {} }));
    return hi ? {lo, hi} : null;
  }
  function estimateRow() {
    if (!KB) return null;
    if (!P.service || !P.monthsServed) {
      const r = fullServiceRange();
      const mKnown = Number(P.monthsServed) > 0 ? Number(P.monthsServed) : 0;
      const basis = mKnown ? tr('by ' + mKnown + ' months, service type unknown', 'לפי ' + mKnown + ' חודשים, סוג השירות לא ידוע') : tr('by a full service', 'לפי שירות מלא');
      return slimRow('piggy', tr('How much might I get?', 'כמה אולי מגיע לי?'), r ? tr('About ' + money(r.lo) + (r.hi !== r.lo ? '–' + money(r.hi) : '') + ' grant + deposit, ' + basis + ' · make it exact', 'בערך ' + money(r.lo) + (r.hi !== r.lo ? '–' + money(r.hi) : '') + ' מענק ופיקדון יחד, ' + basis + ' · לדייק') : tr('Enter your months of service', 'מכניסים כמה חודשים שירתת'), () => showPage('rights'), 'plus-est-row');
    }
    if (false) return rowCard('plus-sage', 'bag', tr('How much might I get?', 'כמה אולי מגיע לי?'), tr('Enter your months of service', 'הכנס כמה חודשים שירתת'), () => showPage('rights'));
    const e = KB.estimate(P.service, P.monthsServed, P.gender);
    if (!e || !e.grantRate) return null;
    if (e.grant === null) {
      // Below the 12-month threshold entered: do not show a per-month figure that implies a sum is due (matches the calculator).
      return slimRow('piggy', tr('Grant & deposit', 'מענק ופיקדון'), tr('Usually needs at least 12 months of service — see "What am I entitled to"', 'בדרך כלל דרושים לפחות 12 חודשי שירות — ראו "מגיע לי"'), () => showPage('rights'), 'plus-est-row');
    }
    const grantTxt = '≈ ' + money(e.grant);
    const depTxt = e.deposit !== null ? '≈ ' + money(e.deposit) : '';
    // onboarding-signup (E12): label the estimate by mode (pre / keva).
    let modePrefix = '';
    try { const dv = window.TCProfile && window.TCProfile.derived(); if (dv && dv.mode === 'pre') modePrefix = tr('Expected at discharge: ', 'צפוי בשחרור: '); else if (dv && dv.mode === 'keva') modePrefix = tr('For compulsory service: ', 'על שירות החובה: '); } catch (_) {}
    const title = modePrefix + tr('Grant ', 'מענק ') + grantTxt + (depTxt ? tr(' · Deposit ', ' · פיקדון ') + depTxt : '');
    const sub = tr('Grant = free to use · deposit = approved purposes only · updated ', 'מענק = כסף חופשי · פיקדון = רק למטרות מאושרות · עודכן ') + asOfLabel(e.asOf);
    return slimRow('piggy', title, sub, () => showPage('rights'), 'plus-est-row');
  }
  let todayOpen = false;
  /* One smart, dismissible nudge on Home, built only from what the user already gave the app. */
  function smartNudge() {
    let A = {}; try { const a = JSON.parse(DS.getItem('momentum-business-skills-v1') || 'null'); A = a && a.answers ? a.answers : {}; } catch (_) {}
    const ratedN = Object.values(A).filter(x => x && typeof x.rating === 'number').length;
    const readyLines = Object.values(A).filter(x => x && x.confirmed && x.evidence && Number(x.rating) >= 5).map(x => x.evidence);
    const M = window.MomentumProfile; const profLines = M ? M.cvBullets() : [];
    const cvB = (P.cv && Array.isArray(P.cv.bullets)) ? P.cv.bullets.length : 0;
    const lines = [...new Set([...readyLines, ...profLines])].filter(l => !(P.cv && (P.cv.bullets || []).includes(l)));
    const D = P.nudgeOff || {};
    const nudgeFresh = key => { const today = todayStr(); P.nudgeSeen = P.nudgeSeen || {}; if (P.nudgeSeen[key] === today) return false; P.nudgeSeen[key] = today; store(); return true; };
    const card = (key, ill, title, sub, label, go) => D[key] ? null : h('div', {class: 'plus-nudge' + (nudgeFresh(key) ? ' plus-nudge-new' : ''), role: 'status'}, illu(ill, 40, 'plus-nudge-ill'),
      h('div', {class: 'plus-nudge-t'}, h('b', {}, title), h('small', {}, sub), h('div', {class: 'plus-nudge-row'}, btn(label, go, 'plus-btn primary plus-nudge-go'),
        h('button', {type: 'button', class: 'plus-nudge-x', onclick: e => { P.nudgeOff = {...(P.nudgeOff || {}), [key]: Date.now()}; store(); e.currentTarget.closest('.plus-nudge').remove(); }}, tr('Not now', 'לא עכשיו')))));
    if (PAGES.cv && lines.length >= 2 && cvB < 3) return card('cv', 'pen', tr('You already have enough for a CV', 'יש לך כבר מספיק בשביל קורות חיים'),
      tr(lines.length + ' strong lines from your answers are ready, it takes a few minutes to finish.', lines.length + ' שורות חזקות מהתשובות שלך כבר מוכנות, נשארו כמה דקות כדי לסיים.'), tr('Write my CV', 'לכתוב קורות חיים'), () => {
        P.cv = P.cv && typeof P.cv === 'object' ? P.cv : {lang: S.lang}; P.cv.bullets = [...(P.cv.bullets || []), ...lines.slice(0, 6)]; store(); showPage('cv'); });
    if (PAGES.interviewsim && cvB >= 3 && !(P.simHistory || []).length) return card('sim', 'talk', tr('Your CV is ready, time to practise', 'קורות החיים מוכנים, זה הזמן לתרגל'),
      tr('The interviewer will ask about what you wrote. One practice round makes a real difference.', 'המראיין ישאל על מה שכתבת. סבב תרגול אחד עושה הבדל אמיתי.'), tr('Practise an interview', 'לתרגל ראיון'), () => showPage('interviewsim'));
    if (!ratedN && (S.messages || []).length >= 6) return card('skills', 'award', tr('Turn what you told me into CV lines', 'להפוך את מה שסיפרת לשורות בקורות חיים'),
      tr('A 5-minute strengths check for your type of service, the results go straight into your CV and interview practice.', 'שאלון חוזקות של 5 דקות לפי סוג השירות שלך, התוצאות נכנסות ישר לקורות החיים ולתרגול הראיון.'), tr('Start the check', 'להתחיל את השאלון'), () => { location.href = './skills-business.html?lang=' + S.lang; });
    if (ratedN && !readyLines.length && cvB < 3) return card('notes', 'award', tr('One line away from a strong CV', 'שורה אחת מקורות חיים חזקים'),
      tr('You rated ' + ratedN + ' skills. Add what you actually did to your top ones and they become CV lines.', 'דירגת ' + ratedN + ' כישורים. מוסיפים מה עשית בפועל לחזקים ביותר, והם הופכים לשורות בקורות חיים.'), tr('Add my examples', 'להוסיף דוגמאות'), () => { location.href = './skills-business.html?lang=' + S.lang; });
    return null;
  }
  /* lone-hesder (2 Dec 2026): six Home cards for lone soldiers and hesder students — one at a time, after the cards above.
     "Not now" brings the card back after a week; "done"/"arrived" closes it for good. Nothing here leaves the phone. */
  function loneHesderNudge() {
    let p, d; try { p = window.TCProfile.get(); d = window.TCProfile.derived(); } catch (_) { return null; }
    if (!p || !d) return null;
    const D = P.nudgeOff || {}, WEEK = 7 * 864e5;
    const off = key => D[key] === 'done' || (typeof D[key] === 'number' && Date.now() - D[key] < WEEK);
    const close = (key, v, el) => { P.nudgeOff = {...(P.nudgeOff || {}), [key]: v}; store(); const c = el && el.closest('.plus-nudge'); if (c) c.remove(); };
    const ext = u => { try { window.open(u, '_blank', 'noopener'); } catch (_) {} };
    const focusBenefit = id => { window.__v6Focus = id; showPage('matches'); };
    const focusTopic = id => { window.__groupFocus = id; showPage(PAGES.mygroup ? 'mygroup' : 'rights'); };
    const card = (key, ill, text, buttons) => off(key) ? null : h('div', {class: 'plus-nudge plus-nudge-lh', role: 'status'}, illu(ill, 40, 'plus-nudge-ill'),
      h('div', {class: 'plus-nudge-t'}, h('b', {}, text), h('div', {class: 'plus-nudge-row'},
        ...buttons.map(([label, go, primary]) => btn(label, e => go(e), primary ? 'plus-btn primary plus-nudge-go' : 'plus-btn plus-nudge-go')),
        h('button', {type: 'button', class: 'plus-nudge-x', onclick: e => close(key, Date.now(), e.currentTarget)}, tr('Not now', 'לא עכשיו')))));
    const lone = p.groups && p.groups.lone === true, hes = p.service && p.service.track === 'hesder', shalat = hes && p.service.hesderPhase === 'shalat_final';
    const ms = d.monthsSinceDischarge, ds = d.daysSinceDischarge, post = d.mode === 'post';
    const needs = (p.needs && p.needs.selected) || [];
    const list = [];
    if (lone && post && ds != null && ds >= 31 && ds <= 60) list.push(card('lh_advance', 'wallet', tr('The advance on your grant should arrive within 30 days. Has it arrived?', 'המקדמה על המענק אמורה להגיע תוך 30 יום. הגיעה?'), [
      [tr('It arrived', 'הגיעה'), e => close('lh_advance', 'done', e && e.currentTarget), true],
      [tr('It didn\'t arrive', 'לא הגיעה'), () => ext('https://wa.me/972509741790')]]));
    if (lone && post && ['rent', 'own'].includes(p.living && p.living.type) && ms != null && ms <= 4) list.push(card('lh_arnona', 'home', tr('Council tax exemption for lone soldiers: up to 4 months from discharge, not backdated. Worth contacting the council this week.', 'פטור מארנונה לבודדים: עד 4 חודשים מהשחרור, ולא אחורה. כדאי לפנות לעירייה השבוע.'), [
      [tr('What to bring', 'מה להביא'), () => focusBenefit('lone_arnona_exemption'), true]]));
    if (lone && post && ms != null && ms <= 6) list.push(card('lh_start', 'checklist', tr('There are a few things lone soldiers have to do in the first months. We made you a list.', 'יש כמה דברים שבודדים חייבים לעשות בחודשים הראשונים. הכנו לך רשימה.'), [
      [tr('To the list', 'לרשימה'), () => focusTopic('extra.lone_first_steps'), true]]));
    if (shalat) list.push(card('lh_shalat_ins', 'shield', tr('During SHAT you have to register with a health fund and National Insurance yourself. Done it?', 'בשל"ת צריך להירשם לבד לקופת חולים ולביטוח לאומי. עשית?'), [
      [tr('Done', 'עשיתי'), e => close('lh_shalat_ins', 'done', e && e.currentTarget), true],
      [tr('How to do it', 'איך עושים'), () => focusBenefit('hesder_shalat_health_ni')]]));
    if (shalat && (needs.includes('job') || needs.includes('money'))) list.push(card('lh_shalat_work', 'briefcase', tr('Want to work during SHAT? You need a work permit from the yeshiva and the association.', 'רוצה לעבוד בשל"ת? צריך אישור עבודה מהישיבה ומהאיגוד.'), [
      [tr('How to get one', 'איך מקבלים'), () => focusBenefit('hesder_work_permit'), true]]));
    if (hes && post && ds != null && ds >= 60) list.push(card('lh_hesder_money', 'wallet', tr('The yeshiva months count toward the grant and the deposit. Worth checking in your personal area that they are there.', 'חודשי הישיבה נספרים במענק ובפיקדון. כדאי לבדוק באזור האישי שהם שם.'), [
      [tr('To my personal area', 'לאזור האישי'), () => ext('https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/default.aspx'), true]]));
    return list.find(Boolean) || null;
  }
  function todayRow() {
    const p = journey(), t = todayStr();
    const step = p && P.todayStep && P.todayStep.date === t && p.actions.find(a => a.id === P.todayStep.id);
    const value = step ? (step.status === 'done' ? '✓ ' : '') + step.title : tr('Pick something small, 10 minutes is plenty', 'בוחרים משהו קטן, 10 דקות זה מספיק');
    const isDone = step && step.status === 'done';
    const row = rowCard('plus-beige plus-today-row' + (isDone ? ' plus-row-done' : ''), isDone ? 'check' : 'bulb', isDone ? tr('Done for today. Nice one.', 'סגרת את היום. יפה.') : tr('Your step for today', 'הצעד שלך להיום'), value, () => {
      todayOpen = !todayOpen; renderHome();
      // the card opens below the row, often under the fold on a phone — bring it into view so the tap visibly does something
      if (todayOpen) requestAnimationFrame(() => requestAnimationFrame(() => { const c = $('plusToday'); if (!c) return; c.scrollIntoView({block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth'}); const i = $('plusTodayInput'); if (i) setTimeout(() => { try { i.focus({preventScroll: true}); } catch (_) {} }, 350); }));
    });
    row.setAttribute('aria-expanded', String(todayOpen));
    // one tap to mark the step done (or undo), right on the row
    const check = step ? h('button', {type: 'button', class: 'plus-today-check' + (isDone ? ' on' : ''), 'aria-pressed': String(!!isDone), 'aria-label': isDone ? tr('Mark as not done', 'לסמן כלא בוצע') : tr('Mark as done', 'לסמן שבוצע'), onclick: () => {
      try { Journey().upsert('actions', {...step, status: isDone ? 'todo' : 'done'}); toast(isDone ? tr('Marked as not done', 'סומן כלא בוצע') : tr('Well done. Step completed ✓', 'כל הכבוד, הצעד הושלם ✓')); } catch (e) { toast(e.message); }
      todayOpen = false; renderHome(); }}, icon('check')) : null;
    return h('div', {class: 'plus-today-wrap'}, h('div', {class: 'plus-today-line'}, row, check), todayOpen ? todayStepCard() : null);
  }

  /* -------- quick answers as chips -------- */
  let openAnswer = -1;
  // every quick answer leads somewhere: the matching tool and the official page (brief P3-21)
  function faqLinks(text) {
    const t = String(text || '').toLowerCase();
    const MAP = [
      [/ממדים|mimadim/, 'scholarships', 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/UniformToStudies.aspx'],
      [/נקודות הזיכוי|נקודות זיכוי|credit point/, 'taxcalc', ''],
      [/פיקדון|deposit/, 'deposit', 'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/default.aspx'],
      [/מענק|grant/, 'grantplan', 'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/default.aspx']
    ];
    const hit = MAP.find(([re]) => re.test(t));
    if (!hit) return null;
    let url = hit[2];
    try { if (!url && KB && KB.data) url = (KB.data.rights_and_benefits.tax_credit_points || {}).official_url || ''; } catch (_) {}
    return h('div', {class: 'plus-row'},
      PAGES[hit[1]] ? btn(tr('Open the tool', 'לפתוח את הכלי') + (he() ? ' ‹' : ' ›'), () => showPage(hit[1]), 'plus-link') : null,
      url ? h('a', {class: 'plus-link', href: url, target: '_blank', rel: 'noopener noreferrer'}, tr('Official site ↗', 'לאתר הרשמי ↗')) : null);
  }
  function quickChips() {
    const faq = (KB && KB.data && KB.data.faq) || []; if (!faq.length) return null;
    const answer = openAnswer >= 0 && faq[openAnswer];
    return h('section', {class: 'plus-quick'},
      h('div', {class: 'plus-quick-chips'}, faq.slice(0, 6).map((f, i) => h('button', {type: 'button', class: 'plus-qchip', 'aria-expanded': String(i === openAnswer), onclick: () => { openAnswer = i === openAnswer ? -1 : i; renderHome(); }}, f.question))),
      answer ? h('div', {class: 'plus-qanswer', role: 'status'}, h('strong', {}, answer.question), h('p', {}, answer.answer), faqLinks(answer.question + ' ' + answer.answer), btn(tr('All rights & questions', 'כל הזכויות והשאלות'), () => showPage('rights'), 'plus-link')) : null);
  }

  /* A living Home: the greeting follows the time of day, the first line follows where you are after discharge. */
  function timeOfDay() { const hr = new Date().getHours(); return hr >= 5 && hr < 11 ? 'morning' : hr < 17 ? 'day' : hr < 21 ? 'evening' : 'night'; }
  function greeting() {
    const t = timeOfDay();
    return t === 'morning' ? tr('Good morning', 'בוקר טוב') : t === 'day' ? tr('Hello', 'שלום') : t === 'evening' ? tr('Good evening', 'ערב טוב') : tr('Good night', 'לילה טוב');
  }
  function stageLine() {
    // onboarding-signup (E4): pre-discharge / keva stage line takes over when relevant.
    try { const s = window.TCHomeStageLine && window.TCHomeStageLine(); if (s) return s; } catch (_) {}
    const m = monthsSinceDischarge();
    if (m === null) return tr('Here to make the time after the army easier.', 'כאן כדי שהתקופה שאחרי הצבא תהיה קלה יותר.');
    if (m === 0) return tr('Your first month as a civilian. No pressure, one step at a time.', 'החודש הראשון באזרחות. בלי לחץ, צעד אחד בכל פעם.');
    if (m === 1) return tr('A month after discharge. Time to check the grant arrived.', 'חודש אחרי השחרור. זה הזמן לבדוק שהמענק נכנס.');
    if (m < 6) return tr('A few months out. A good time to choose a direction.', 'כמה חודשים אחרי השחרור. זמן טוב לבחור כיוון.');
    if (m < 12) return tr('Half a year out. What is your next big step?', 'חצי שנה אחרי. מה הצעד הגדול הבא שלך?');
    if (m < 24) return tr('Over a year out. Worth checking what is still valid for you.', 'יותר משנה אחרי. כדאי לבדוק מה עוד בתוקף בשבילך.');
    return tr('Two years and more. Your deposit and study options are still here.', 'שנתיים ויותר. הפיקדון והלימודים עדיין כאן בשבילך.');
  }
  /* a personal "pick up where you are" nudge, built from the goals chosen in onboarding/guidance. */
  function goalNudge() {
    let p = null; try { p = window.TCProfile ? window.TCProfile.get() : null; } catch (_) {}
    const goals = p && p.goals && p.goals.selected || [];
    if (!goals.length) return null;
    const M = {
      study: [tr('You want to study', 'רצית ללמוד'), 'guided'], bagrut_psy: [tr('You\'re aiming for bagrut / psychometric', gword('אתה מכוון לבגרות / פסיכומטרי', 'את מכוונת לבגרות / פסיכומטרי', 'המטרה: בגרות / פסיכומטרי')), 'guided'],
      job: [tr('You\'re looking for work', gword('אתה מחפש עבודה', 'את מחפשת עבודה', 'המטרה: עבודה')), 'guided'], fast_money: [tr('You want grant-earning work', 'רצית עבודה שמזכה במענק'), 'total'],
      big_trip: [tr('You\'re planning a big trip', gword('אתה מתכנן טיול גדול', 'את מתכננת טיול גדול', 'בתוכנית: טיול גדול')), 'budgetplan'], business: [tr('You want to open a business', 'רצית לפתוח עסק'), 'guided'],
      driving: [tr('You want a driving licence', 'רצית רישיון נהיגה'), 'total'], own_place: [tr('You want a place of your own', 'רצית דירה משלך'), 'guided'],
      money_order: [tr('You want to sort the money out', 'רצית לסדר את הכסף'), 'budgetplan'], marriage: [tr('You\'re planning a wedding', gword('אתה מתכנן חתונה', 'את מתכננת חתונה', 'בתוכנית: חתונה')), 'total'],
      rest: [tr('Taking time to reset', gword('לוקח זמן להתאפס', 'לוקחת זמן להתאפס', 'זמן להתאפס')), 'guided'], unsure: [tr('Still finding your direction', gword('עדיין מוצא כיוון', 'עדיין מוצאת כיוון', 'עדיין מחפשים כיוון')), 'guided']
    };
    // only while there is something to continue (owner, 2 Dec 2026: "it stays even after I filled everything in"):
    // before the guidance is done, the button under the name covers it; after it, the next open step of a goal in My Path
    if (!guidanceDone()) return null;
    const L = window.TCPathLogic, T = window.TCPath, Cp = (!he() && window.TCPathCopyEn) || window.TCPathCopy;
    if (!L || !T || !Cp) return null;
    const map = Cp.onboardingGoalMap || {}, paths = T.list();
    for (const g of goals) {
      if (!M[g]) continue;
      const pa = paths.find(x => x.type === map[g]); if (!pa) continue;
      const next = L.nextMilestone(pa); if (!next) continue;
      const step = ((Cp.templates || {})[pa.type] || []).find(x => x.key === next.key);
      return h('button', {type: 'button', class: 'plus-goal-nudge', onclick: () => { showPage('path'); }},
        h('span', {}, M[g][0] + ' · ' + tr('next step: ', 'הצעד הבא: ') + (step ? step.title : next.title) + ' · '), h('b', {}, tr('continue ›', 'להמשיך ‹')));
    }
    return null;
  }
  /* a single, honest, time-and-profile-aware personal tip ("notification") on Home.
     No invented amounts or dates; each tip routes to the tool that has the real detail.
     Dismissible per day so it never nags. */
  function personalTip() {
    let d = null, p = null; try { if (window.TCProfile) { d = window.TCProfile.derived(); p = window.TCProfile.get(); } } catch (_) {}
    const done = (P.afterChecks || []);
    const m = monthsSinceDischarge();
    const cands = [];
    const add = (id, text, page) => cands.push({id, text, page});
    if (d && d.maybe) {
      if (d.maybe.niExemption) add('ni', tr('Not working right now? You may be owed a National Insurance exemption — short window.', 'אין עבודה כרגע? ייתכן שמגיע לך פטור מביטוח לאומי — חלון קצר.'), 'total');
      if (d.maybe.arnona && !done.includes('arnona')) add('arnona', tr('First months after discharge — you can ask your city for an arnona discount.', 'בחודשים הראשונים אחרי השחרור אפשר לבקש הנחת ארנונה מהעירייה.'), 'total');
      if (d.maybe.taxRefund && !done.includes('tax')) add('tax', tr('Worked during or since service? You may have a tax refund waiting.', 'עבדת בשירות או אחריו? ייתכן שמחכה לך החזר מס.'), 'total');
      if (d.maybe.loneRent) add('lonerent', tr('As a lone soldier renting, extra rent help may apply — worth checking.', 'כחייל בודד בשכירות, ייתכן סיוע נוסף בשכר דירה — שווה לבדוק.'), 'matches');
      if (d.maybe.periphery45) add('peri', tr('Living in the periphery opens extra scholarships and grants for you.', 'מגורים בפריפריה פותחים לך מלגות ומענקים נוספים.'), 'matches');
    }
    if (p && (p.goals.selected || []).includes('study') && p.education.psychometric === 'planning') add('psy', tr('Psychometric prep can be funded from your deposit.', 'אפשר לממן הכנה לפסיכומטרי מהפיקדון שלך.'), 'psychometric');
    if (m !== null && m <= 1 && !done.includes('deposit') && !(d && d.grantEligibleByLength === false)) add('grant', tr('The discharge grant usually arrives within about 2 months — check it landed.', 'מענק השחרור בדרך כלל נכנס תוך כחודשיים — ודא שנכנס.'), 'total');
    // one practical tip per goal the person picked (true, short, points to the right page)
    const G = (p && p.goals && p.goals.selected) || [];
    // the person's own dates first: their psychometric exam, and scholarships they saved
    if (/^\d{4}-\d{2}-\d{2}$/.test(P.psyDate || '') && PAGES.psychometric) {
      const dd = Math.ceil((new Date(P.psyDate + 'T09:00:00') - new Date()) / 864e5);
      if (dd >= 0 && dd <= 60) add('psy-date', dd === 0 ? tr('Psychometric exam today — good luck', 'המבחן הפסיכומטרי היום — בהצלחה') : tr('Your psychometric exam is in ' + dd + ' days — see this week\'s stage.', 'המבחן הפסיכומטרי שלך בעוד ' + dd + ' ימים — לראות את השלב של השבוע.'), 'psychometric');
    }
    if (Array.isArray(P.schSaved) && P.schSaved.length && PAGES.scholarships && window.MomentumSchClosing) {
      try { const mine = window.MomentumSchClosing(30).filter(x => P.schSaved.includes(x.name)); if (mine.length) add('sch-saved', tr('The scholarship you saved, ', 'המלגה ששמרת, ') + mine[0].name + ', ' + closesIn(mine[0].days) + '.', 'scholarships'); } catch (_) {}
    }
    if ((G.includes('study') || G.includes('bagrut_psy')) && PAGES.scholarships && window.MomentumSchClosing) {
      try { const cl = window.MomentumSchClosing(30); if (cl.length) add('sch-closing', cl.length === 1
        ? cl[0].name + ' ' + closesIn(cl[0].days) + tr(' — check if it fits you.', ' — כדאי לבדוק אם מתאים לך.')
        : tr(cl.length + ' scholarships close within a month — the first ' + (cl[0].days === 0 ? 'today' : cl[0].days === 1 ? 'tomorrow' : 'in ' + cl[0].days + ' days') + '.', cl.length + ' מלגות נסגרות בחודש הקרוב — הראשונה ' + (cl[0].days === 0 ? 'היום' : cl[0].days === 1 ? 'מחר' : 'בעוד ' + cl[0].days + ' ימים') + '.'), 'scholarships'); } catch (_) {}
    }
    if (G.includes('own_place') && PAGES.apartment) add('g-home', tr('Toward your own place: see the housing help that fits you and how much rent you can afford.', 'לכיוון דירה משלך: לראות איזה סיוע בדיור מתאים לך וכמה שכירות אפשר להרשות.'), 'apartment');
    if (G.includes('driving') && PAGES.deposit) add('g-drive', tr('Driving lessons are an approved use of your personal deposit.', 'שיעורי נהיגה הם מטרה מאושרת לפיקדון האישי.'), 'deposit');
    if (G.includes('business') && PAGES.deposit) add('g-biz', tr('Opening a business is an approved deposit use — plan how much to put toward it.', 'פתיחת עסק היא מטרה מאושרת לפיקדון — לתכנן כמה לשים על זה.'), 'deposit');
    if (G.includes('money_order') && PAGES.budgetplan) add('g-money', tr('A 2-minute monthly budget shows exactly where the month leaks.', 'תקציב חודשי של 2 דקות מראה בדיוק איפה החודש דולף.'), 'budgetplan');
    if (G.includes('fast_money') && PAGES.deadlines) add('g-fast', tr('Preferred work pays an extra grant — but the 6 months must be done within 24 months of discharge.', 'עבודה מועדפת מזכה במענק נוסף — אבל את 6 החודשים צריך להשלים תוך 24 חודשים מהשחרור.'), 'deadlines');
    if (G.includes('marriage') && PAGES.deposit) add('g-marry', tr('Marriage is an approved use of your personal deposit.', 'נישואין הם מטרה מאושרת לפיקדון האישי.'), 'deposit');
    if (G.includes('big_trip') && PAGES.grantplan) add('g-trip', tr('A trip abroad is paid from the grant, not the deposit — plan it so the grant lasts.', 'טיול לחו"ל משולם מהמענק ולא מהפיקדון — כדאי לתכנן כך שהמענק יחזיק.'), 'grantplan');
    // gentle "you haven't done this yet" reminders — day-aware opener.
    const dayName = [tr('Sunday', 'ראשון'), tr('Monday', 'שני'), tr('Tuesday', 'שלישי'), tr('Wednesday', 'רביעי'), tr('Thursday', 'חמישי'), tr('Friday', 'שישי'), tr('Saturday', 'שבת')][new Date().getDay()];
    const dayHi = tr('It\'s ' + dayName + ' — ', he() ? 'יום ' + dayName + ' — ' : '');
    const goalsSet = p && (p.goals.selected || []).length;
    if (!goalsSet && PAGES.guided) add('setgoals', dayHi + tr('you haven\'t told me your goals yet. A minute, and I\'ll tailor everything to you.', 'עדיין לא סיפרת לי מה המטרות שלך. דקה, ואתאים לך הכול אישית.'), 'guided');
    if (PAGES.afterlist && done.length > 0 && (window.MomentumTodoLeft ? window.MomentumTodoLeft() > 0 : done.length < 12)) add('checklist', dayHi + tr('you still have items left on your after-discharge list.', 'עדיין נשארו לך דברים ברשימת המשימות.'), 'afterlist');
    if (goalsSet && (p.goals.selected || []).includes('job') && PAGES.cv) { let hasCv = false; try { const j = window.MomentumJourney && window.MomentumJourney.read(); hasCv = j && j.cvs && j.cvs.length > 0; } catch (_) {} if (!hasCv) add('cv', dayHi + tr('you want work but haven\'t started a CV yet — let\'s build one.', 'רצית עבודה אבל עדיין לא התחלת קורות חיים — נבנה יחד.'), 'cv'); }
    if (!cands.length) return null;
    // most relevant first; skip one dismissed today
    const today = todayStr ? todayStr() : localYMD();
    const dism = (P.tipDismissed && P.tipDismissed.date === today) ? (P.tipDismissed.ids || []) : [];
    const pick = cands.find(c => !dism.includes(c.id));
    if (!pick) return null;
    return h('div', {class: 'plus-tip'},
      h('span', {class: 'plus-tip-ic', 'aria-hidden': 'true'}, MomentumPlusIcon ? MomentumPlusIcon('bulb') : ''),
      h('button', {type: 'button', class: 'plus-tip-body', onclick: () => showPage(pick.page)}, h('span', {}, pick.text), h('b', {}, ' ' + tr('check ›', 'לבדוק ‹'))),
      h('button', {type: 'button', class: 'plus-tip-x', 'aria-label': tr('Dismiss', 'סגירה'), onclick: () => { const t = (P.tipDismissed && P.tipDismissed.date === today) ? P.tipDismissed : {date: today, ids: []}; t.ids = (t.ids || []).concat(pick.id); P.tipDismissed = t; store(); renderHome(); }}, '✕'));
  }
  /* "For you now" — right on Home, from the moment the sign-up questions are answered (even partly): the most
     relevant benefits that fit THIS person (with why), the scholarships that fit and close soon, and one tap to the
     full lists. Same engine as every other screen (TCBenefits); nothing here is invented. */
  /* Home rows that follow the person (owner, Dec 2026): the Home design stays as it is — greeting, mood, buttons,
     the same row cards — but WHICH rows show, and in what order, comes from the person: the next steps the sign-up
     tree built, what fits them, a scholarship closing soon, and the tools of their goals (CV and interview for work…). */
  function personalRows() {
    const rows = [], seen = new Set();
    const names = (window.MomentumIllu && window.MomentumIllu.names) || [];
    const ILL = n => names.includes(n) ? n : ({bag: 'piggy', home: 'house', person: 'users', bookmark: 'shield', send: 'letter', star: 'award', help: 'lifebuoy', info: 'book', bulb: 'footsteps', listcheck: 'checklist', check: 'checklist', gift: 'banknote', file: 'pen', linkic: 'link'}[n] || 'checklist');
    const add = (key, ill, title, sub, fn, cls) => { if (!key || seen.has(key) || rows.length >= 7) return; seen.add(key); rows.push(slimRow(ILL(ill), title, sub, fn, cls)); };
    let G = []; try { G = (window.TCProfile && window.TCProfile.get().goals.selected) || []; } catch (_) {}
    // 1. the next steps from the person's own answers (most important first)
    let plan = []; try { plan = typeof window.MomentumPlanCards === 'function' ? window.MomentumPlanCards() : []; } catch (_) {}
    plan.filter(c => c && c.title && c.page !== 'matches').slice(0, 3).forEach(c =>
      add(String(c.page || c.href || c.title).split(':')[0], c.ill, c.title, c.desc, () => { if (c.action) c.action(); else if (c.href) location.href = c.href; else showPage(c.page); }));
    // 2. what fits them, and a fitting scholarship that closes soon
    try { const B = window.TCBenefits; if (B && B.match && PAGES.matches) { const m = B.match(), n = m.fits.length;
      if (n) add('matches', 'piggy', tr('What fits you · ' + n, 'מה שמתאים לך · ' + n), m.fits.slice(0, 2).map(x => he() ? x.item.title.he : x.item.title.en).join(' · '), () => showPage('matches')); } } catch (_) {}
    try { const fit = window.MomentumSchFit ? window.MomentumSchFit(30) : [], soon = fit.filter(x => x.soon).sort((a, b) => a.days - b.days)[0];
      if (soon && PAGES.scholarships) add('scholarships', 'cap', soon.name + ' ' + closesIn(soon.days), tr(fit.length + ' scholarships fit you', fit.length + ' מלגות מתאימות לך'), () => showPage('scholarships'));
      else if (fit.length && PAGES.scholarships && (G.includes('study') || G.includes('bagrut_psy'))) add('scholarships', 'cap', tr('Scholarships that fit you · ' + fit.length, 'מלגות שמתאימות לך · ' + fit.length), tr('Matched to your details', 'לפי הפרטים שלך'), () => showPage('scholarships')); } catch (_) {}
    // 3. the tools of their goals
    const T = {cv: ['pen', tr('Build my CV', 'לבנות קורות חיים'), tr('Guided, with a clean PDF', 'מודרך, עם PDF נקי')],
      interviewsim: ['talk', tr('Interview simulator', 'סימולטור ראיון עבודה'), tr('Practice out loud, get feedback right away', 'מתרגלים בקול, מקבלים משוב מיד')],
      fieldquiz: ['compass', tr('Which field fits me', 'איזה תחום מתאים לי'), tr('A few short questions', 'כמה שאלות קצרות')],
      studypaths: ['signpost', tr('Compare study paths', 'השוואת מסלולי לימוד'), tr('Degree, practical engineering, course', 'תואר, הנדסאי, קורס')],
      psychometric: ['pencil', tr('Psychometric planner', 'מתכנן פסיכומטרי'), tr('Countdown and a weekly plan', 'ספירה לאחור ותוכנית שבועית')],
      grantplan: ['banknote', tr('Plan the grant', 'לתכנן את המענק'), tr('See how it splits', 'לראות איך הוא מתחלק')],
      budgetplan: ['calc', tr('Monthly budget', 'תקציב חודשי'), tr('Does the month balance?', 'האם החודש מתאזן?')],
      deposit: ['piggy', tr('Deposit planner', 'מתכנן הפיקדון'), tr('What to prepare for each use', 'מה להכין לכל מטרה')],
      apartment: ['house', tr('First apartment', 'דירה ראשונה'), tr('Contract, guarantees, moving in', 'חוזה, ערבויות, כניסה')],
      professions: ['briefcase', tr('What to study, where to work', 'מה ללמוד ואיפה לעבוד'), tr('Professions with pay, the work, and the courses that lead there', 'מקצועות עם שכר, איך העבודה, והקורסים שמובילים אליהם')],
      employers: ['users', tr('Employers and preferred work', 'מעסיקים ועבודה מועדפת'), tr('Who hires, and approved places near you', 'מי מגייס, ומקומות מאושרים קרוב אליך')],
      entrepreneurship: ['footsteps', tr('Starting a business', 'לפתוח עסק'), tr('Courses, loans, licences and the deposit', 'קורסים, הלוואות, רישוי והפיקדון')],
      bigtrip: ['letter', tr('Before the big trip', 'לפני הטיול הגדול'), tr('Money, documents and health', 'כסף, מסמכים ובריאות')],
      mentoring: ['users', tr('Someone to walk it with', 'מישהו שילווה אותך'), tr('Youth centres, mentors and volunteering', 'מרכזי צעירים, מנטורים והתנדבות')],
      costliving: ['house', tr('What rent costs where you live', 'כמה עולה שכר דירה אצלך'), tr('Average rent by city (CBS)', 'שכר דירה ממוצע לפי עיר (למ"ס)')]};
    const GT = {job: ['professions', 'cv', 'employers', 'interviewsim'], fast_money: ['employers', 'cv'], study: ['professions', 'fieldquiz', 'studypaths'], bagrut_psy: ['psychometric'], money_order: ['budgetplan'], big_trip: ['bigtrip', 'grantplan'],
      own_place: ['costliving', 'apartment'], marriage: ['deposit'], business: ['entrepreneurship', 'deposit'], driving: ['deposit'], unsure: ['professions', 'fieldquiz', 'mentoring'], rest: ['mentoring']};
    // lone-hesder: lone soldiers and hesder students get their own page first
    try { const pp = window.TCProfile && window.TCProfile.get(); if (pp && (pp.groups.lone || pp.service.track === 'hesder') && PAGES.mygroup) add('mygroup', 'users', pp.groups.lone && pp.service.track !== 'hesder' ? tr('For lone soldiers', 'לחיילים בודדים') : pp.groups.lone ? tr('Lone soldiers & hesder', 'בודדים והסדר') : tr('For hesder students', 'לבני ישיבות ההסדר'), tr('Who to contact first, and what to know', 'למי לפנות קודם, ומה חשוב לדעת'), () => showPage('mygroup')); } catch (_) {}
    // lonely / looking for direction → someone to walk it with
    try { const nd = (window.TCProfile && window.TCProfile.get().needs.selected) || []; if ((nd.includes('lonely') || nd.includes('direction')) && PAGES.mentoring) { const t = T.mentoring; add('mentoring', t[0], t[1], t[2], () => showPage('mentoring')); } } catch (_) {}
    G.forEach(g => (GT[g] || []).forEach(id => { const t = T[id]; if (t && PAGES[id]) add(id, t[0], t[1], t[2], () => showPage(id), id === 'cv' ? 'plus-cv-row' : ''); }));
    // nothing known yet: the classic rows
    if (!rows.length) ['cv', 'interviewsim'].forEach(id => { const t = T[id]; if (PAGES[id]) add(id, t[0], t[1], t[2], () => showPage(id), id === 'cv' ? 'plus-cv-row' : ''); });
    return rows;
  }
  // "Your next steps" (Dec 2026): the top steps of the plan the sign-up tree built from the person's own answers
  function nextStepsCard() {
    if (P.hidden.includes('home:nextsteps') || typeof window.MomentumPlanCards !== 'function') return null;
    let cards = []; try { cards = window.MomentumPlanCards().filter(c => c && c.title && c.page !== 'matches').slice(0, 3); } catch (_) {}
    if (!cards.length) return null;
    const go = c => { if (c.action) c.action(); else if (c.href) location.href = c.href; else if (c.page) showPage(c.page); };
    return h('section', {class: 'plus-card home-next', 'aria-labelledby': 'homeNextH'},
      h('div', {class: 'home-next-head'}, h('h2', {id: 'homeNextH'}, tr('Your next steps', 'הצעדים הבאים שלך')),
        h('button', {type: 'button', class: 'plus-x', 'aria-label': tr('Hide', 'להסתיר'), onclick: () => { P.hidden.push('home:nextsteps'); store(); renderHome(); }}, '✕')),
      h('p', {class: 'plus-muted home-next-sub'}, tr('Built from your answers. You can change them any time.', 'נבנו מהתשובות שלך. אפשר לשנות אותן בכל רגע.')),
      h('ol', {class: 'home-next-list'}, cards.map((c, i) => h('li', {}, h('button', {type: 'button', class: 'home-next-item', onclick: () => go(c)},
        h('span', {class: 'home-next-n', 'aria-hidden': 'true'}, String(i + 1)),
        h('span', {class: 'home-next-t'}, h('b', {}, c.title), c.desc ? h('small', {}, c.desc) : null),
        icon('chevron', 'home-next-chev'))))),
      PAGES.guided ? h('div', {class: 'plus-row'}, btn(tr('The whole plan and my answers', 'כל התוכנית והתשובות שלי'), () => showPage('guided'), 'plus-link')) : null);
  }
  function forYouCard() {
    const B = window.TCBenefits; if (!B || !B.match || P.hidden.includes('home:foryou')) return null;
    let p = null; try { p = window.TCProfile && window.TCProfile.get(); } catch (_) {}
    const answered = p && (['done', 'in_progress'].includes(p.onboarding.status) || (p.goals.selected || []).length || p.service.status);
    if (!answered) return null;
    let r; try { r = B.match(); } catch (_) { return null; }
    const L = x => x ? (he() ? x.he : x.en) : '';
    // the three most relevant, from different topics where possible (so Home doesn't show three of the same kind)
    const top = [], cats = new Set();
    (r.fits || []).forEach(x => { if (top.length < 3 && !cats.has(x.item.cat)) { top.push(x); cats.add(x.item.cat); } });
    (r.fits || []).forEach(x => { if (top.length < 3 && top.indexOf(x) < 0) top.push(x); });
    let sch = []; try { sch = window.MomentumSchFit ? window.MomentumSchFit(30) : []; } catch (_) {}
    const soon = sch.filter(x => x.soon).sort((a, b) => a.days - b.days).slice(0, 2);
    if (!top.length && !soon.length) return null;
    const why = x => { const r = L(x.reason || x.item.reason); if (r) return r; const n = window.MomentumNoteText ? window.MomentumNoteText(x.notes) : []; return n.length ? n[0] + '.' : ''; };
    const open = e => { if (e.tool && PAGES[e.tool]) showPage(e.tool); else showPage('matches'); };
    return h('section', {class: 'plus-card bn-personal home-foryou', 'aria-labelledby': 'homeForYouH'},
      h('h2', {class: 'bn-personal-h', id: 'homeForYouH'}, tr('For you now', 'בשבילך עכשיו')),
      ...top.map(x => h('button', {type: 'button', class: 'plus-kit plus-kit-wide bn-hit', onclick: () => open(x.item)},
        h('b', {}, L(x.item.title)), h('small', {}, why(x)))),
      soon.length ? h('div', {class: 'foryou-soon'}, h('p', {class: 'foryou-soon-h'}, tr('Fits you and closes soon', 'מתאים לך ונסגר בקרוב')),
        ...soon.map(s => h('button', {type: 'button', class: 'foryou-soon-row', onclick: () => showPage('scholarships')},
          h('span', {}, s.name), h('b', {}, closesIn(s.days))))) : null,
      h('div', {class: 'plus-row foryou-more'},
        PAGES.matches ? btn(tr('Everything that fits you · ' + r.fits.length, 'כל מה שמתאים לך · ' + r.fits.length), () => showPage('matches'), 'plus-link') : null,
        sch.length && PAGES.scholarships ? btn(tr('Scholarships that fit · ' + sch.length, 'מלגות שמתאימות · ' + sch.length), () => showPage('scholarships'), 'plus-link') : null));
  }
  /* the single nearest upcoming benefit deadline, counted from the person's own
     discharge date — honest, time-sensitive, routes to My Dates. */
  function nextDeadlineChip() {
    let D = null;
    if (/^\d{4}-\d{2}-\d{2}/.test(P.dischargeDate || '')) D = new Date(P.dischargeDate.slice(0, 10) + 'T12:00:00'); // local day, not UTC midnight
    else if (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '')) { const [y, m] = P.dischargeMonth.split('-').map(Number); D = new Date(y, m - 1, 1); }
    if (!D || !window.MomentumDeadlineItems) return null;
    let items; try { items = window.MomentumDeadlineItems(D); } catch (_) { return null; }
    const now = new Date();
    const next = (items || []).filter(it => it.date && it.date > now)[0];
    if (!next) return null;
    const days = Math.round((next.date - now) / 86400000);
    const when = days <= 45 ? tr(days + ' days left', 'נשארו ' + days + ' ימים') : tr('about ' + Math.round(days / 30) + ' months left', 'נשארו כ-' + Math.round(days / 30) + ' חודשים');
    return h('button', {type: 'button', class: 'plus-deadline-chip' + (days <= 30 ? ' is-soon' : ''), onclick: () => showPage('deadlines')},
      icon('calendar', 'plus-ico-dot'),
      h('span', {class: 'plus-deadline-text'}, h('span', {class: 'plus-deadline-t'}, next.title), h('b', {class: 'plus-deadline-when'}, when)),
      icon('chev', 'plus-deadline-go'));
  }
  /* a compact personal dashboard: money you may be owed + how much of the
     critical-rights checklist you've handled. Both tap through to the full tool. */
  function dashboardCard() {
    const parts = [];
    const e = profileEstimate();
    if (e && (e.grant || e.deposit)) {
      const sum = (e.grant || 0) + (e.deposit || 0);
      parts.push(h('button', {type: 'button', class: 'plus-dash-item', onclick: () => showPage('total')},
        h('small', {}, tr('Grant + deposit (estimate)', 'מענק + פיקדון (הערכה)')),
        h('strong', {class: 'plus-dash-money'}, ('≈ ' + money(sum)).replace(/\s+/g, '\u00a0')),
        h('span', {class: 'plus-dash-go'}, tr('see details ›', 'פירוט ‹'))));
    }
    const ts = window.MomentumTodoStats ? window.MomentumTodoStats() : {done: (P.afterChecks || []).length, total: 12};
    const done = ts.done, totalN = ts.total || 12;
    if (PAGES.afterlist) parts.push(h('button', {type: 'button', class: 'plus-dash-item', onclick: () => showPage('afterlist')},
      h('small', {}, tr('Rights you\'ve handled', 'משימות שבוצעו')),
      h('strong', {}, done + ' / ' + totalN),
      h('span', {class: 'plus-dash-bar', 'aria-hidden': 'true'}, h('span', {style: '--p:' + ((Math.round(done / totalN * 100)) / 100)}))));
    // matched benefits the person has handled (from "What fits me")
    try {
      const M = window.TCBenefits && window.TCBenefits.match();
      if (M && M.fits.length && PAGES.matches) {
        const fitIds = M.fits.map(x => x.item.id), got = fitIds.filter(id => (P.bnDone || []).includes(id)).length;
        parts.push(h('button', {type: 'button', class: 'plus-dash-item', onclick: () => showPage('matches')},
          h('small', {}, tr('Benefits that fit you', 'הטבות שמתאימות לך')),
          h('strong', {}, got ? got + ' / ' + fitIds.length : String(fitIds.length)),
          got ? h('span', {class: 'plus-dash-bar', 'aria-hidden': 'true'}, h('span', {style: '--p:' + ((Math.round(got / fitIds.length * 100)) / 100)})) : h('span', {class: 'plus-dash-go'}, tr('see them ›', 'לראות ‹'))));
      }
    } catch (_) {}
    if (!parts.length) return null;
    const card = h('div', {class: 'plus-card plus-dash'}, ...parts);
    // each number stays on one line: if it is wider than its column (large text settings), it gets a bit smaller
    const fit = () => card.querySelectorAll('.plus-dash-item strong').forEach(el => {
      el.style.removeProperty('font-size');
      let fs = parseFloat(getComputedStyle(el).fontSize) || 21, n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && fs > 12 && n++ < 14) { fs -= 1; el.style.setProperty('font-size', fs + 'px', 'important'); }
    });
    requestAnimationFrame(() => requestAnimationFrame(fit));
    let lastW = 0;
    try { if (window.ResizeObserver) new ResizeObserver(en => { const w = Math.round(en[0].contentRect.width); if (w && w !== lastW) { lastW = w; requestAnimationFrame(fit); } }).observe(card); } catch (_) {}
    return card;
  }
  function applyTimeOfDay() { const r = document.documentElement; ['morning', 'day', 'evening', 'night'].forEach(k => r.classList.toggle('mp-tod-' + k, k === timeOfDay())); }
  applyTimeOfDay(); setInterval(() => { if (!document.hidden) applyTimeOfDay(); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTimeOfDay(); });
  let lastHomeRender = 0;
  let splashRevealed = false;
  function revealWhenReady() {
    if (splashRevealed) return; splashRevealed = true;
    // lift the boot splash only now that the real Home is painted, so the old
    // markup never peeks during the splash fade. rAF ensures a paint first.
    try { requestAnimationFrame(() => { try { if (window.__mpReveal) window.__mpReveal(); } catch (_) {} }); } catch (_) { try { if (window.__mpReveal) window.__mpReveal(); } catch (e) {} }
  }
  /* "Tasks" — the steps of the personal plan, right on the home screen: tick them off, open each,
     or go back to the whole plan. Ticking never rebuilds the card (no jumping). */
  function myTasksCard() {
    const T = Array.isArray(P.planTasks) ? P.planTasks : [];
    if (!T.length) return null;
    const countEl = h('span', {class: 'mt-count'});
    const barEl = h('i');
    let mtCard = null;
    const paintCount = () => { const d = T.filter(t => t.done).length; if (mtCard) mtCard.classList.toggle('all-done', d === T.length); countEl.textContent = d === T.length ? tr('All done', 'הכול בוצע') : tr(d + ' of ' + T.length + ' done', d + ' מתוך ' + T.length + ' בוצעו'); barEl.style.setProperty('--p', T.length ? d / T.length : 0); };
    const openTask = t => { if (t.href) { location.href = t.href; return; } if (t.page && PAGES[t.page]) { showPage(t.page); return; } if (t.topic) { try { openTopic(t.topic, t.seed); } catch (_) { goChat(); } } };
    const list = h('ul', {class: 'mt-list'}, T.map(t => {
      const cb = h('input', {type: 'checkbox', 'aria-label': tr('Done: ', 'בוצע: ') + t.title});
      cb.checked = !!t.done;
      const li = h('li', {class: 'mt-item' + (t.done ? ' is-done' : '')},
        h('label', {class: 'mt-label'}, cb, h('span', {class: 'mt-text'}, h('b', {}, t.title), t.desc ? h('small', {}, t.desc) : null)),
        (t.page || t.href || t.topic) ? btn(tr('Open', 'לפתוח'), () => openTask(t), 'plus-btn mt-go') : null);
      cb.addEventListener('change', () => { t.done = cb.checked; if (cb.checked) ST('tasks', 'done'); li.classList.toggle('is-done', cb.checked); if (cb.checked && !reduceMotion()) { li.classList.remove('mt-pop'); void li.offsetWidth; li.classList.add('mt-pop'); } store(); paintCount(); if (cb.checked) toast(tr('Nice — one more done ✓', 'יפה — עוד משימה בוצעה ✓')); });
      return li;
    }));
    paintCount();
    mtCard = h('section', {class: 'plus-card mt-card' + (T.every(t => t.done) ? ' all-done' : ''), 'aria-label': tr('Tasks', 'המשימות')},
      h('div', {class: 'mt-head'}, h('h2', {}, tr('Tasks', 'המשימות')), countEl),
      h('div', {class: 'mt-bar', 'aria-hidden': 'true'}, barEl),
      list,
      h('div', {class: 'mt-foot'},
        btn(tr('My whole plan', 'לכל התוכנית שלי'), () => showPage('guided'), 'plus-link'),
        btn(tr('Build a new plan', 'לבנות תוכנית חדשה'), () => { try { delete P.guided; store(); } catch (_) {} showPage('guided'); }, 'plus-link')));
    return mtCard;
  }
  // "Tasks" on Home is one row in the shortcuts list (like "Build my CV"); the list itself has its own screen
  function myTasksRow() {
    const T = Array.isArray(P.planTasks) ? P.planTasks : [];
    if (!T.length) return null;
    const d = T.filter(t => t.done).length, all = d === T.length, nextT = T.find(t => !t.done);
    const sub = all ? tr('All ' + T.length + ' done', 'כל ה-' + T.length + ' בוצעו')
      : tr(d + ' of ' + T.length + ' done · next: ', d + ' מתוך ' + T.length + ' בוצעו · הבא: ') + nextT.title;
    return slimRow('checklist', tr('Tasks', 'המשימות'), sub, () => showPage('mytasks'), 'plus-tasks-row');
  }
  // the small legal line under every screen follows the app's language
  function syncLegal() { try { document.querySelectorAll('body > p > a[href^="./legal.html"]').forEach(a => { a.href = './legal.html' + (he() ? '' : '?lang=en'); a.textContent = tr('Privacy Policy · Terms · Accessibility', 'מדיניות פרטיות · תנאי שימוש · נגישות'); a.lang = he() ? 'he' : 'en'; a.parentElement.dir = he() ? 'rtl' : 'ltr'; }); } catch (_) {} }
  // Right after the sign-up questionnaire the person lands on Home (brief P1-1): one clear card for
  // the plan built from the answers, and an optional deeper guidance — no jump into a "question 3".
  function planReadyCard() {
    let fresh = false; try { fresh = sessionStorage.getItem('mp-plan-ready') === '1'; } catch (_) {}
    if (!fresh) return null;
    const close = () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} renderHome(); };
    return h('section', {class: 'plus-card plus-plan-ready', 'aria-labelledby': 'planReadyH'},
      h('div', {class: 'plus-plan-ready-top'}, h('h2', {id: 'planReadyH'}, tr('Your plan is ready', 'התוכנית שלך מוכנה')),
        h('button', {type: 'button', class: 'plus-mood-close', 'aria-label': tr('Close', 'סגירה'), onclick: close}, '✕')),
      h('p', {}, tr('Built from your answers, the first steps are in Tasks. Everything stays on this phone.', 'נבנתה מהתשובות שלך, והצעדים הראשונים כבר ב"המשימות". הכול נשמר רק בטלפון הזה.')),
      h('div', {class: 'plus-row'},
        btn(tr('To my tasks', 'למשימות שלי'), () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} showPage('mytasks'); }, 'plus-btn primary'),
        // the same offer already sits under the name until the guidance is done — not twice on one screen
        PAGES.guided && guidanceDone() ? btn(tr('Refine my plan', 'לדייק את התוכנית'), () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} showPage('guided'); }, 'plus-link') : null));
  }
  /* owner (2 Dec 2026): whoever skipped the refining questions after sign-up finds them right under their name */
  function guidanceDone() {
    if (P.guidedDone) return true;
    const g = P.guided; return !!(g && (g.skipToPlan || Object.keys(g.answers || {}).length >= 8));
  }
  function finishFitButton() {
    if (!PAGES.guided || guidanceDone()) return null;
    let done = false; try { done = window.TCProfile && window.TCProfile.get().onboarding.status === 'done'; } catch (_) {}
    if (!done) return null;
    let unsure = false; try { const gp = window.TCProfile.get().goals, g = (gp.selected || []).filter(x => x !== 'rest'); unsure = !g.length || g.includes('unsure') || !!gp.provisional || gp.unsureNext === 'idk'; } catch (_) {}
    return h('button', {type: 'button', class: 'plus-btn primary plus-finish-fit', onclick: () => showPage('guided')},
      icon('compass', 'plus-finish-fit-ico'), h('span', {}, unsure ? tr('Find a direction together (about 5 min)', 'למצוא כיוון יחד (כ-5 דקות)') : tr('Finish fitting the app to you (about 2 min)', 'להשלים את ההתאמה האישית (כ-2 דקות)')));
  }
  function renderHome() {
    syncLegal();
    lastHomeRender = performance.now();
    try { hub.classList.add('plus-ready'); } catch (_) {}
    const keepY = (document.scrollingElement || document.documentElement).scrollTop;
    requestAnimationFrame(() => { try { (document.scrollingElement || document.documentElement).scrollTop = keepY; } catch (_) {} });
    plusHome.replaceChildren();
    plusHome.dir = he() ? 'rtl' : 'ltr';
    $('plusLegacySummary').textContent = tr('More options', 'אפשרויות נוספות');
    // a calm Home in a fixed order (declutter brief §3): hello + one line, the three next steps,
    // one status line, the mood, one notice at most, and "not OK" — everything else lives in the areas
    put(plusHome,
      h('h1', {id: 'plusHomeTitle', class: 'plus-hello'}, greeting() + (P.name ? ', ' + String(P.name).trim().split(/\s+/)[0] : '')),
      h('p', {class: 'plus-hello-line'}, stageLine()),
      nextStepsCard(),
      statusLine(),
      homeMood(),
      homeAlert()
    );
    plusHome.append(distressBtn(), privacyLine());
    try { wordsFresh(plusHome); } catch (_) {}
    maybeAutoTour();
    revealWhenReady();
  }

  /* -------- small step for today + progress -------- */
  function todayStepCard() {
    const card = h('div', {class: 'plus-card', id: 'plusToday'});
    card.append(h('h2', {}, tr('One small step for today', 'צעד קטן אחד להיום')));
    const p = journey(), t = todayStr();
    const actions = p ? p.actions : [];
    const step = P.todayStep && P.todayStep.date === t && actions.find(a => a.id === P.todayStep.id);
    if (step) {
      const done = step.status === 'done';
      card.append(h('p', {class: done ? 'plus-done' : ''}, (done ? '✓ ' : '') + step.title),
        btn(done ? tr('Mark as not done', 'לסמן כלא בוצע') : tr('Done', 'עשיתי'), () => {
          try { Journey().upsert('actions', {...step, status: done ? 'todo' : 'done'}); toast(done ? tr('Marked as not done', 'סומן כלא בוצע') : tr('Well done. Step completed ✓', 'כל הכבוד, הצעד הושלם ✓')); } catch (e) { toast(tr('Could not update: ', 'לא הצלחתי לעדכן: ') + e.message); }
          if (!done) todayOpen = false;
          renderHome();
        }, 'plus-btn primary'),
        btn(tr('Change', 'להחליף'), () => { P.todayStep = null; store(); renderHome(); }, 'plus-link'));
    } else {
      const input = h('input', {type: 'text', maxlength: '160', id: 'plusTodayInput', placeholder: tr('e.g. check my grant in the personal area', 'למשל: לבדוק את המענק באזור האישי'), 'aria-label': tr('Small step for today', 'צעד קטן להיום')});
      card.append(h('p', {class: 'plus-muted'}, tr('Something you can do in 10 minutes. Skipping is fine too.', 'משהו שאפשר לעשות ב-10 דקות. גם לדלג זה בסדר.')), input,
        h('div', {class: 'plus-choices'}, stepIdeas().slice(0, 4).map(idea => btn('+ ' + idea, () => { const rec = saveAction(idea, tr('Small step for today', 'צעד קטן להיום'), t); if (rec) { P.todayStep = {date: t, id: rec.id}; store(); toast(tr('Your step for today is set ✓', 'הצעד להיום נקבע ✓')); renderHome(); } }, 'plus-chip'))),
        h('div', {class: 'plus-row'}, btn(tr('Save step', 'שמירת הצעד'), saveTyped, 'plus-btn primary'), suggestStepButton(input)));
      // bug #18: Enter saves the step too
      function saveTyped() {
        const v = input.value.trim(); if (!v) { input.focus({preventScroll: true}); return; }
        const rec = saveAction(v, tr('Small step for today', 'צעד קטן להיום'), t);
        if (rec) { P.todayStep = {date: t, id: rec.id}; store(); renderHome(); }
      }
      input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveTyped(); } });
    }
    if (actions.length) {
      const done = actions.filter(a => a.status === 'done').length;
      card.append(h('div', {class: 'plus-progress', role: 'img', 'aria-label': tr(done + ' of ' + actions.length + ' steps done', done + ' מתוך ' + actions.length + ' צעדים')},
        h('div', {class: 'plus-progress-fill', style: '--p:' + ((Math.round(done / actions.length * 100)) / 100)})),
        h('p', {class: 'plus-muted'}, tr(done + ' of ' + actions.length + ' steps done', done + ' מתוך ' + actions.length + ' צעדים הושלמו')));
    }
    return card;
  }
  // Step ideas come from the soldier's real situation: time since discharge, what is already done, onboarding answers and the optional profile.
  function stepIdeas() {
    const m = monthsSinceDischarge(), out = [], add = (en, he_) => out.push(tr(en, he_));
    const J = journey(), titles = new Set(J ? J.actions.map(a => a.title) : []);
    if (!P.dischargeMonth && !P.notDischarged) add('Add my discharge month to get my personal dates', 'להוסיף את חודש השחרור כדי לקבל מועדים אישיים');
    // The grant can take up to 60 days, so only suggest checking it arrived once that window has passed.
    if (m !== null && m >= 2 && m <= 6) add('Check the grant reached my account', 'לבדוק שהמענק הגיע לחשבון');
    if (P.pressing === 'work') add('If you start working, give form 101 for tax points', 'אם מתחילים לעבוד — למסור טופס 101 לנקודות זיכוי');
    if (P.lone) add('Check the extra benefits for lone soldiers', 'לבדוק את ההטבות הנוספות לחייל בודד');
    if (P.pressing === 'studies') add('Check Mimadim eligibility in the personal area', 'לבדוק זכאות לממדים באזור האישי');
    if (P.pressing === 'work' || (m !== null && m >= 1)) add('Check preferred-work eligibility', 'לבדוק זכאות לעבודה מועדפת');
    if (J && !(J.cvs || []).length && (P.pressing === 'work' || (window.MomentumProfile && window.MomentumProfile.active()))) add('Build my CV', 'לבנות קורות חיים');
    const M = window.MomentumProfile;
    if (M && M.active()) { const w = M.workDirections()[0]; if (w) add('Find out about working in ' + w, 'לברר על עבודה בתחום ' + w); const st = M.studyDirections()[0]; if (st) add('Look into studying ' + st, 'לבדוק לימודי ' + st); }
    if (m !== null && m >= 2) add('Plan how to use my deposit', 'לתכנן שימוש בפיקדון');
    add('Write 3 lines about what I did in service', 'לכתוב 3 שורות על מה שעשיתי בשירות');
    add('Book a talk at a youth center', 'לקבוע שיחה במרכז צעירים');
    add('Check what I am entitled to', 'לבדוק מה מגיע לי'); add('Check my deposit balance', 'לבדוק כמה יש בפיקדון');
    return [...new Set(out)].filter(t => !titles.has(t)).slice(0, 6);
  }
  function stepIdeasOld() {
    const m = monthsSinceDischarge();
    const early = he() ? ['לבדוק שהמענק הגיע לחשבון', 'לבקש נקודות זיכוי (טופס 101)', 'לבדוק כמה יש בפיקדון', 'לעדכן כתובת רשמית']
      : ['Check the grant reached my account', 'Ask for tax credit points (form 101)', 'Check my deposit balance', 'Update my official address'];
    const later = he() ? ['לבדוק זכאות לעבודה מועדפת', 'לתכנן שימוש בפיקדון', 'לקבוע שיחה במרכז צעירים', 'לכתוב 3 שורות על מה שעשיתי בשירות']
      : ['Check preferred-work eligibility', 'Plan how to use my deposit', 'Book a talk at a youth center', 'Write 3 lines about what I did in service'];
    return m !== null && m >= 2 ? later.concat(early) : early.concat(later);
  }
  function suggestStepButton(input) {
    const ideas = he()
      ? ['לבדוק את המענק באזור האישי', 'לבדוק כמה יש בפיקדון', 'לשלוח טופס 101 למעסיק', 'לקבוע שיחה במרכז צעירים', 'לכתוב 3 שורות על מה שעשיתי בשירות', 'לצאת להליכה של 20 דקות']
      : ['Check my grant in the personal area', 'Check my deposit balance', 'Give form 101 to my employer', 'Book a talk at a youth center', 'Write 3 lines about what I did in service', 'Take a 20-minute walk'];
    let k = 0; const mineIdeas = stepIdeas().length ? stepIdeas() : ideas;
    return btn(tr('Suggest one for me', 'תציע לי משהו שמתאים'), () => { input.value = mineIdeas[k++ % mineIdeas.length]; input.focus({preventScroll: true}); }, 'plus-link');
  }

  /* -------- personal recommendation -------- */
  function recentUserText() {
    try { return (S.messages || []).filter(m => m.role === 'user').slice(-12).map(m => m.text).join(' '); } catch (_) { return ''; }
  }
  function recommendationCard() {
    const text = recentUserText() + ' ' + (P.pressing || '');
    const p = journey();
    const confirmed = p ? p.skills.filter(x => x.confirmed && x.evidence).length + (p.lifeSkills || []).length + (p.manualSkills || []).length : 0;
    const card = (title, body, actions) => h('div', {class: 'plus-card plus-rec'}, h('strong', {}, title), h('p', {}, body), h('div', {class: 'plus-row'}, actions));
    if (/studies|לימוד|תואר|ממדים|study/i.test(text))
      return card(tr('You chose studies', 'בחרת בלימודים'),
        tr('Here are options that may fit, check Mimadim, preparatory programs and scholarships.', 'הנה אפשרויות שאולי מתאימות לך, ממדים ללימודים, מכינות ומלגות.') + (confirmed ? ' ' + tr('The Companion can also match them to your confirmed skills.', 'המלווה יכול גם להתאים אותן לכישורים שאישרת.') : ''),
        [window.MomentumProfile && window.MomentumProfile.studyDirections().length ? h('small', {class: 'plus-muted'}, tr('From your profile: ', 'מהפרופיל שלך: ') + window.MomentumProfile.studyDirections().slice(0, 3).join(', ')) : null,
         btn(tr('Study options', 'אפשרויות לימוד'), () => showPage('studies')), confirmed && !P.infoOnly ? btn(tr('Match to my skills', 'התאמה לכישורים שלי'), () => openTopic('study', tr('Suggest study options that fit my confirmed skills.', 'הצע לי אפשרויות לימוד שמתאימות לכישורים שאישרתי.')), 'plus-link') : null]);
    if (/work|עבודה|משרה|קורות|job|cv/i.test(text) || (confirmed && !(p && p.cvs.length)))
      return card(confirmed ? tr('You have ' + confirmed + ' confirmed skills', 'יש לך ' + confirmed + ' כישורים מאושרים') : tr('Looking for work?', gword('מחפש עבודה?', 'מחפשת עבודה?', 'מחפשים עבודה?')),
        confirmed ? tr('Want a first CV draft built from them?', 'רוצה טיוטת קורות חיים ראשונה שנבנית מהם?') : tr('Start with your skills, a CV and preferred work.', 'אפשר להתחיל מהכישורים, קורות חיים ועבודה מועדפת.'),
        [!P.infoOnly ? btn(tr('Build my CV from them', 'לבנות קורות חיים מהם'), () => (PAGES.cv ? showPage('cv') : openTopic('cv'))) : null, btn(tr('Work page', 'עמוד עבודה'), () => showPage('work'), 'plus-link')]);
    if (/money|כסף|מענק|פיקדון|grant|deposit/i.test(text))
      return card(tr('Money questions', 'שאלות על כסף'), tr('Grant, deposit, tax points and preferred work, in one page.', 'מענק, פיקדון, נקודות זיכוי ועבודה מועדפת, בעמוד אחד.'), [btn(tr('Money page', 'עמוד כסף'), () => showPage('money'))]);
    if (/feel|רגש|מרגיש|feelings/i.test(text))
      return card(tr('How are you, really?', 'מה שלומך באמת?'), tr('A short check-in can help.', 'בדיקה קצרה יכולה לעזור.'), [btn(tr('Check in', 'בדיקה קצרה'), () => showPage('feel'))]);
    if (false) // the skills questionnaire already has its own row in the home shortcuts
      return card(tr('What did the army teach you that employers want?', 'מה למדת בצבא שמעסיקים מחפשים?'), tr('A short questionnaire turns your service into words that work on a CV.', 'שאלון קצר שהופך את השירות שלך למילים שעובדות בקורות חיים.'), [h('a', {class: 'plus-btn', href: './skills-business.html?lang=' + S.lang}, tr('12-skill assessment', 'שאלון 12 הכישורים'))]);
    return null;
  }

  /* -------- backup reminder -------- */
  function backupCard() {
    const p = journey();
    const has = p && (p.goals.length + p.actions.length + p.education.length + p.cvs.length + p.skills.length) > 0;
    const last = P.backupRemindedAt ? Date.parse(P.backupRemindedAt) : 0;
    if (!has || P.days.length < 3 || Date.now() - last < 14 * 864e5) return null;
    try { if (window.TCVault && window.TCVault.status().on) return null; } catch (_) {} // the full encrypted backup is already on
    return h('div', {class: 'plus-card plus-soft'}, h('strong', {}, tr('Keep your journey safe', 'שמירה על המסע שלך')),
      h('p', {}, tr('Everything is saved only on this device. A password-protected backup lets you restore it if the phone changes.', 'הכול נשמר רק במכשיר הזה. גיבוי מוצפן בסיסמה יאפשר לשחזר אם מחליפים טלפון.')),
      h('div', {class: 'plus-row'}, h('a', {class: 'plus-btn primary', href: PAGES.backup ? '#' : journeyUrl('privacy'), onclick: e => { P.backupRemindedAt = new Date().toISOString(); store(); if (PAGES.backup) { e.preventDefault(); showPage('backup'); } }}, tr('Back up now', 'לגיבוי עכשיו')),
        btn(tr('Later', 'אחר כך'), () => { P.backupRemindedAt = new Date().toISOString(); store(); renderHome(); }, 'plus-link')));
  }

  /* -------- what's new -------- */
  const WHATS_NEW_HE = ['מסך בית חדש עם 4 כפתורים וסרגל ניווט תחתון', 'עמודי זכויות, כסף, לימודים, עבודה, טיולים ומשפחה, עם חיפוש', gword('כפתור "אני לא מרגיש בסדר" ועזרה אנושית', 'כפתור "אני לא מרגישה בסדר" ועזרה אנושית', 'כפתור "לא מרגישים בסדר" ועזרה אנושית'), 'צעד קטן להיום, מעקב מצב רוח ורצף ימים', 'שמירה מהשיחה למסע, סיכום שיחה וחיפוש בשיחות', 'מצב כהה, גודל טקסט ומצב "מידע בלבד"'];
  const WHATS_NEW_EN = ['New home screen with 4 buttons and a bottom navigation bar', 'Rights, money, studies, work, travel and family pages, with search', '"I\'m not feeling okay" button and human help', 'Small step for today, mood check and day streak', 'Save from chat to My plan, chat summary and chat search', 'Dark mode, text size and information-only mode'];
  function whatsNewList() { return h('ul', {class: 'plus-list'}, (he() ? WHATS_NEW_HE : WHATS_NEW_EN).map(x => h('li', {}, x))); }
  function whatsNewCard() {
    if (P.seenVersion === VERSION) return null;
    return h('div', {class: 'plus-card plus-new'}, h('strong', {}, tr("What's new", 'מה חדש')), whatsNewList(),
      btn(tr('Got it', 'הבנתי'), () => { P.seenVersion = VERSION; store(); renderHome(); }, 'plus-btn'));
  }

  /* ================================================================
     PAGES
     ================================================================ */
  const sumAmount = txt => { const t = String(txt || ''); const m = /^(.*?\d[\d,.\u2013\-–\s₪]*?₪?)(\s+(?:לחודש|\/ month|אם |if ).*)$/.exec(t); return m ? [m[1], h('span', {class: 'plus-sum-unit'}, m[2])] : [t]; };
  const section = (title, ...kids) => h('section', {class: 'plus-card'}, h('h2', {}, title), ...kids);
  const disclaimer = () => h('p', {class: 'plus-disclaimer', role: 'note'}, icon('info', 'plus-inline-ico'), ' ' + (KB ? (he() ? KB.DISCLAIMER_HE : KB.DISCLAIMER_EN) : '') +
    (KB && KB.data ? ' ' + tr('Knowledge base updated: ', 'מאגר הידע עודכן: ') + asOfLabel(KB.data.metadata.last_updated) + '.' : ''));
  const hebrewNote = () => null; // the knowledge base now has a full English version
  const askButton = (topic, q) => P.infoOnly ? null : btn(tr('Ask the Companion about this', 'לשאול את המלווה על זה'), () => openTopic(topic, q), 'plus-btn');
  const list = items => h('ul', {class: 'plus-list'}, (items || []).map(x => h('li', {}, x)));
  const hideable = (id, node) => { if (P.hidden.includes(id)) return null; return node; };
  function notRelevantButton(id, label) {
    return btn(tr('Not relevant to me', 'לא רלוונטי לי'), () => {
      if (!P.hidden.includes(id)) P.hidden = [...P.hidden, id]; store();
      toast(tr('Hidden. You can restore it in Settings.', 'הוסתר. אפשר להחזיר בהגדרות.') + (label ? ' (' + label + ')' : ''));
      showPage(pageStack.pop() || 'rights');
    }, 'plus-link');
  }

  // "For you" only when the soldier's own answers match a specific eligibility label (not for rights that apply to everyone).
  function forMe(c) {
    const r = [];
    if ((c.elig || []).includes('lone') && P.lone) r.push(tr('lone soldier', 'חייל בודד'));
    if ((c.elig || []).includes('combat') && P.service === 'combat') r.push(tr('combat service', 'שירות קרבי'));
    if ((c.elig || []).includes('periphery') && P.periphery) r.push(tr('periphery', 'פריפריה'));
    // Mimadim: only when the profile meets the canonical rule (gold, or an honour certificate + a listed group)
    if ((c.elig || []).includes('gold')) { try { const d = window.TCProfile && window.TCProfile.derived(); if (d && d.maybe && d.maybe.mimadim === true) r.push(tr('your service details', 'פרטי השירות שלך')); } catch (_) {} }
    return r.join(', ');
  }
  // a teaser cut at a whole word (never mid-word), with "…" only when something was cut (brief P2-24)
  function clipWords(text, n) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length <= n) return t;
    const cut = t.slice(0, n), sp = cut.lastIndexOf(' ');
    return (sp > n * 0.55 ? cut.slice(0, sp) : cut).replace(/[\s,.;:—–(\-]+$/, '') + '…';
  }
  function rightCard(c) {
    const RIGHT_ILLU = {discharge_grant: 'banknote', personal_deposit: 'piggy', tax_credit_points: 'percent', preferred_work_grant: 'briefcase', public_transport_free: 'bus', arnona: 'house', bituach_leumi_exemption: 'shield', unemployment: 'coins', income_support: 'coins', mimadim_lelimudim: 'cap', lone_soldiers_extra: 'users'};
    const RIGHT_ICON = {discharge_grant: ['banknote', 'money'], personal_deposit: ['piggy', 'money'], tax_credit_points: ['percent', 'money'], preferred_work_grant: ['briefcase', 'work'], public_transport_free: ['bus', 'transport'], arnona: ['building', 'home'], bituach_leumi_exemption: ['shield', 'health'], unemployment: ['handcoins', 'money'], income_support: ['handcoins', 'money'], mimadim_lelimudim: ['cap', 'study'], lone_soldiers_extra: ['users', 'journey']};
    const e = P.service && P.monthsServed ? KB.estimate(P.service, P.monthsServed, P.gender) : null;
    const key = c.id === 'discharge_grant' && e && e.grant ? '≈ ' + money(e.grant) : c.id === 'personal_deposit' && e && e.deposit ? '≈ ' + money(e.deposit)
      : c.id === 'preferred_work_grant' && KB.data.rights_and_benefits.preferred_work_grant.amount_2026_number ? money(KB.data.rights_and_benefits.preferred_work_grant.amount_2026_number) + tr(' (if eligible)', ' (בזכאות)') : '';
    const first = c.lines[0] || '';
    const details = h('details', {class: 'plus-card plus-right plus-right-fold', 'data-right': c.id},
      h('summary', {class: 'plus-right-sum'}, (RIGHT_ILLU[c.id] ? illu(RIGHT_ILLU[c.id], 44, 'plus-right-illu') : icon((RIGHT_ICON[c.id] || ['info'])[0], 'plus-right-ico topic-' + ((RIGHT_ICON[c.id] || [, 'tasks'])[1]))),
        h('span', {class: 'plus-right-head'}, h('strong', {}, c.title), key ? h('small', {}, key) : h('small', {class: 'rc-sum-first'}, clipWords(first, 72)),
          forMe(c) ? h('span', {class: 'plus-for-me'}, tr('Might fit, if: ', 'אולי מתאים, אם: ') + forMe(c)) : null),
        icon('chevron', 'plus-right-chev')));
    const box = h('div', {class: 'plus-right-body'});
    details.append(box);
    const ELIG_L = {all: ['Everyone (by the conditions below)', 'כולם (לפי התנאים)'], combat: ['Combat', 'קרבי'], support: ['Combat support', 'תומך לחימה'], national: ['National service', 'שירות לאומי'], lone: ['Lone soldier', 'חייל בודד'], oleh: ['New immigrant', 'עולה'], periphery: ['Periphery', 'פריפריה'],
      gold: ['Combat with a gold honour certificate', 'לוחמים עם תעודת כבוד-זהב'], honour_group: ['Honour certificate + lone / oleh / Arab, Druze, Circassian / Tashmash', 'תעודת כבוד + בודדים / עולים / ערבים, דרוזים וצ\'רקסים / תשמ"ש']};
    const part = (title, ...kids) => h('div', {class: 'rc-part'}, h('h4', {class: 'rc-h'}, title), ...kids.filter(Boolean));
    const [lead, ...rest] = c.lines;
    // 2. one sentence
    if (lead) box.append(h('p', {class: 'rc-lead'}, lead));
    // 3. amount + date + source
    const officialUrl = c.url || (c.link ? KB.officialLink(c.link) : '');
    const amountKids = [];
    if (key) amountKids.push(h('div', {class: 'rc-amount'}, h('b', {}, key), e && (c.id === 'discharge_grant' || c.id === 'personal_deposit') ? h('small', {}, tr('estimate for ' + e.countedMonths + ' months', 'הערכה ל-' + e.countedMonths + ' חודשים')) : null));
    if (c.rates && c.rates.length) {
      const mine = KB.SERVICE_RATE_KEY[P.service];
      amountKids.push(h('table', {class: 'plus-table'}, h('caption', {}, tr('Per month of service, by service type', 'לכל חודש שירות, לפי סוג שירות')),
        h('tbody', {}, c.rates.map(r => h('tr', {class: r.key === mine ? 'plus-mine' : ''}, h('th', {scope: 'row'}, r.label + (r.key === mine ? tr(' (you)', ' (שלך)') : '')), h('td', {}, KB.fmtMoney(r.value)))))));
      if (c.examples && c.examples.length) amountKids.push(h('p', {class: 'plus-muted'}, tr('Examples: ', 'דוגמאות: ') + c.examples.join(', ')));
    }
    if (c.id === 'tax_credit_points') {
      const tp = KB.data.rights_and_benefits.tax_credit_points || {}, v = tp.point_value_2026_monthly || 0, dur = tp.duration_months || 36;
      const rows = [[tr('Men 23+ months, women 22+ months', 'גברים 23+ חודשים, נשים 22+ חודשים'), 2], [tr('12 months and up to the above', 'מ-12 חודשים ועד הנ"ל'), 1], [tr('Under 12 months', 'פחות מ-12 חודשים'), 0]];
      amountKids.push(h('table', {class: 'plus-table'}, h('caption', {}, tr('Tax credit points after service (for ' + dur + ' months)', 'נקודות זיכוי אחרי השירות (למשך ' + dur + ' חודשים)')),
        h('thead', {}, h('tr', {}, h('th', {}, tr('Months of service', 'חודשי שירות')), h('th', {}, tr('Points', 'נקודות')), h('th', {}, tr('≈ per month', '≈ בחודש')))),
        h('tbody', {}, rows.map(([l, n]) => h('tr', {}, h('th', {scope: 'row'}, l), h('td', {}, n === 1 ? tr('1 point', 'נקודה אחת') : n + tr(' points', ' נקודות')), h('td', {}, n ? '≈ ' + KB.fmtMoney(n * v) : tr('none', 'אין')))))),
        h('p', {class: 'plus-muted'}, tr('Point value ', 'שווי נקודה ') + KB.fmtMoney(v) + tr(' a month (2026). You save it only if you pay income tax.', ' לחודש (2026). החיסכון רק אם משלמים מס הכנסה.')));
    }
    const src = sourceLine(c.source);
    if (amountKids.length || src) box.append(part(tr('Amount, date and source', 'סכום, תאריך ומקור'), ...amountKids, src));
    // 4. eligibility labels
    if (c.elig && c.elig.length) box.append(part(tr('Who it is for', 'למי זה מתאים'), h('div', {class: 'rc-tags'}, c.elig.map(k => h('span', {class: 'rc-tag rc-' + k}, tr(ELIG_L[k][0], ELIG_L[k][1]))))));
    if (rest.length || (c.list && c.list.length)) box.append(part(tr('Details and conditions', 'פרטים ותנאים'), ...rest.map(l => h('p', {}, l)), c.list && c.list.length ? h('strong', {}, c.listTitle || '') : null, c.list && c.list.length ? list(c.list) : null));
    // 5. how to claim — only show real steps; otherwise just the official link, never an empty "check the site" filler.
    const howLinks = (officialUrl || (c.extraLinks || []).length) ? h('div', {class: 'plus-row'}, officialUrl ? h('a', {class: 'plus-btn', href: officialUrl, target: '_blank', rel: 'noopener noreferrer'}, tr('Official site ↗', 'לאתר הרשמי ↗')) : null,
      ...(c.extraLinks || []).map(x => h('a', {class: 'plus-btn', href: x.url, target: '_blank', rel: 'noopener noreferrer'}, x.label + ' ↗'))) : null;
    if (c.how) box.append(part(tr('How to claim', 'איך מממשים'), h('p', {}, c.how), howLinks));
    else if (howLinks) box.append(part(tr('Official site', 'לאתר הרשמי'), howLinks));
    if (c.warning) box.append(h('p', {class: 'plus-warning', role: 'note'}, icon('warn', 'plus-inline-ico'), ' ' + c.warning));
    // 6. save as a step
    const row = h('div', {class: 'plus-row rc-actions'});
    row.append(btn(tr('Save as a step in My plan', 'לשמור כצעד במסע שלי'), () => saveAction(tr('Check: ', 'לבדוק: ') + c.title, (officialUrl ? officialUrl + '\n' : '') + c.lines.join('\n')), 'plus-btn primary'));
    const ask = askButton('rights', tr('Explain "' + c.title + '" and what I should check.', 'אפשר הסבר על ' + c.title + ' ומה כדאי לי לבדוק?')); if (ask) row.append(ask);
    row.append(notRelevantButton('right:' + c.id, c.title));
    box.append(row);
    // 7. disclaimer
    box.append(h('p', {class: 'rc-disc'}, tr('General information, not a legal decision. The exact entitlement is in your personal area.', 'מידע כללי, לא החלטה משפטית. הזכאות המדויקת מופיעה באזור האישי.')));
    return details;
  }

  function personalBanner() {
    const parts = [];
    if (P.service) parts.push(tr('Service: ', 'שירות: ') + (KB.SERVICE_LABEL[P.service] || P.service));
    if (P.lone) parts.push(tr('lone soldier', 'חייל/ת בודד/ה'));
    if (P.reservist) parts.push(tr('reservist', 'משרת/ת מילואים'));
    const m = monthsSinceDischarge(); if (m !== null) parts.push(m === 0 ? tr('first month after discharge', 'החודש הראשון אחרי השחרור') : tr(m + ' months since discharge', m + ' חודשים מהשחרור'));
    // self-reported grades, readable, with a way to edit (Dec 2026)
    try { const ed = (window.TCProfile && window.TCProfile.get().education) || {}, BB = {lo: tr('under 90', 'מתחת ל-90'), mid: '90–100', hi: '100–110', top: tr('110+', '110 ומעלה')}, PB = {lo: tr('under 550', 'מתחת ל-550'), mid: '550–620', hi: '620–680', top: tr('680+', '680 ומעלה')};
      const b = ed.bagrutAvg !== '' && ed.bagrutAvg != null ? String(ed.bagrutAvg) : BB[ed.bagrutAvgBand], ps = ed.psyScore !== '' && ed.psyScore != null ? String(ed.psyScore) : PB[ed.psyBand];
      if (b) parts.push(tr('bagrut average: ', 'ממוצע בגרות: ') + b); if (ps) parts.push(tr('psychometric: ', 'פסיכומטרי: ') + ps); } catch (_) {}
    if (!parts.length) return h('p', {class: 'plus-muted'}, tr('Tip: answer a few quick questions in Settings → "My details" to highlight what is relevant to you.', 'טיפ: אפשר לענות על כמה שאלות קצרות בהגדרות → "הפרטים שלי" כדי להדגיש מה רלוונטי לך.'));
    return h('p', {class: 'plus-soft plus-pill'}, parts.join(', '));
  }

  function checklist() {
    const G = KB.data && KB.data.practical_guides; if (!G) return null;
    const m = monthsSinceDischarge();
    const early = m === null || m < 2;
    const year = !early && m >= 6 && G.first_year;
    const items = year ? G.first_year : early ? G.first_30_days : G.first_6_months;
    return section(year ? tr('First year', 'השנה הראשונה') : early ? tr('First 30 days', '30 הימים הראשונים') : tr('First 6 months', '6 החודשים הראשונים'),
      h('p', {class: 'plus-muted'}, tr('Tap a line to save it as a step.', 'אפשר ללחוץ על שורה כדי לשמור אותה כצעד.')),
      h('ul', {class: 'plus-checklist'}, items.map(x => h('li', {}, btn('＋ ' + x, () => saveAction(x, tr('From the checklist', 'מתוך רשימת הבדיקה')), 'plus-link')))));
  }

  /* Inline, highlighted matches: the benefits/scholarships that fit THIS person
     bubble up right here — no separate "what fits me" button. All the rest stay
     in the searchable list below. */
  function personalBenefits() {
    const B = window.TCBenefits; if (!B || !B.match) return null;
    let r; try { r = B.match(); } catch (_) { return null; }
    if (!r) return null;
    const top = (r.fits || []).slice(0, 3);
    if (!top.length) return null;
    const L = x => x ? (he() ? x.he : x.en) : '';
    let pp = null; try { pp = window.TCProfile && window.TCProfile.get(); } catch (_) {}
    const loc = pp && pp.home && (pp.home.livesElsewhere ? pp.home.actualLocality : pp.home.locality) || '';
    const box = h('section', {class: 'plus-card bn-personal'},
      h('h2', {class: 'bn-personal-h'}, '' + (loc && he() ? 'בשבילך ב' + loc : tr('Matched to you', 'בשבילך'))));
    top.forEach(x => {
      const e = x.item;
      box.append(h('button', {type: 'button', class: 'plus-kit plus-kit-wide bn-hit', onclick: () => { if (e.tool && PAGES[e.tool]) showPage(e.tool); else if (e.source && e.source.url) window.open(e.source.url, '_blank', 'noopener'); else if (PAGES.matches) showPage('matches'); }},
        h('b', {}, L(e.title)), h('small', {}, L(x.reason || e.reason || e.desc))));
    });
    const more = (r.fits.length - top.length) + (r.check ? r.check.length : 0);
    if (PAGES.matches) box.append(h('button', {type: 'button', class: 'plus-link bn-seeall', onclick: () => showPage('matches')}, more > 0 ? tr('All ' + r.fits.length + ' benefits that fit you ›', 'לכל ' + r.fits.length + ' ההטבות שמתאימות לך ‹') : tr('See everything that fits me ›', 'לכל מה שמתאים לי ‹')));
    return box;
  }

  function specialGroups() {
    const sg = KB.data && KB.data.special_groups; if (!sg) return null;
    const box = section(tr('Special paths', 'מסלולים מיוחדים'));
    let oleh = false; try { const pp = window.TCProfile && window.TCProfile.get(); oleh = !!(pp && pp.groups && pp.groups.oleh); } catch (_) {}
    const order = [['lone_soldiers', tr('Lone soldiers', 'חיילים בודדים'), P.lone], ['reservists', tr('Reservists', 'משרתי מילואים'), P.reservist], ['national_service', tr('National service', 'שירות לאומי'), P.service === 'national'], ['olim', tr('New immigrants', 'עולים חדשים'), oleh], ['minorities', tr('Arab, Druze, Bedouin and Circassian veterans', 'בני מיעוטים: ערבים, דרוזים, בדואים וצ\'רקסים'), !!P.minority]];
    order.sort((a, b) => Number(b[2]) - Number(a[2]));
    for (const [key, title, mine] of order) {
      if (P.hidden.includes('group:' + key) || !sg[key]) continue;
      const d = h('details', {class: 'plus-details', open: mine || undefined}, h('summary', {}, title + (mine ? tr(', relevant to you', ', רלוונטי לך') : '')));
      if (sg[key].extra) d.append(list(sg[key].extra));
      if (sg[key].notes) d.append(h('p', {}, sg[key].notes));
      if (key === 'lone_soldiers' && KB.data.housing) d.append(h('p', {}, KB.data.housing.lone_soldiers_extra));
      if (key === 'reservists') d.append(list(KB.GUIDES.reservists));
      d.append(h('div', {class: 'plus-row'}, notRelevantButton('group:' + key, title)));
      box.append(d);
    }
    return box;
  }

  function officialLinks() {
    return section(tr('Official forms and sites', 'קישורים רשמיים'),
      h('ul', {class: 'plus-list'}, KB.GUIDES.officialLinksInfo.map(x => h('li', {},
        h('a', {href: KB.officialLink(x.key), target: '_blank', rel: 'noopener noreferrer'}, x.title + ' ↗'), ', ', x.why))));
  }

  function faqSection(items) {
    if (!items.length) return null;
    return section(tr('Common questions', 'שאלות נפוצות'), ...items.map(f => h('details', {class: 'plus-details'}, h('summary', {}, f.question), h('p', {}, f.answer))));
  }

  const PAGES = {
    /* ----- Tasks: the steps from the personal plan, ticked off here ----- */
    mytasks() {
      const wrap = h('div');
      const card = myTasksCard();
      if (card) put(wrap, card);
      else put(wrap, section(tr('No tasks yet', 'עוד אין משימות'),
        h('p', {class: 'plus-muted'}, tr('Answer a few questions in Personal guidance and your first steps will appear here.', 'עונים על כמה שאלות בהכוונה האישית, והצעדים הראשונים שלך יופיעו כאן.')),
        btn(tr('To personal guidance', 'להכוונה האישית'), () => showPage('guided'), 'plus-btn primary')));
      return wrap;
    },
    /* ----- How I feel ----- */
    feel() {
      const wrap = h('div');
      const t = todayStr(), todays = P.moods.find(m => m.d === t);
      put(wrap, h('h1', {class: 'plus-title'}, tr('How are you feeling today?', 'איך ההרגשה היום?')),
        h('p', {class: 'plus-soft plus-pill'}, KB && KB.data ? KB.data.emotional_support.normalization : tr('Many people feel empty, confused or without direction after discharge. That is completely normal.', 'הרבה אנשים מרגישים ריקים, מבולבלים או חסרי כיוון אחרי השחרור. זה נורמלי לגמרי.')));
      const faces = MOODS.map(m => face(m));
      const row = h('div', {class: 'plus-mood', role: 'group', 'aria-label': tr('Mood from 1 to 5', 'מצב רוח מ-1 עד 5')});
      faces.forEach((f, i) => row.append(h('button', {type: 'button', class: 'plus-mood-btn', 'aria-pressed': String(todays && todays.v === i + 1), 'aria-label': String(i + 1), onclick: () => {
        try { if (window.MomentumStats) window.MomentumStats.track('mood', String(i + 1)); } catch (_) {} P.moods = [...P.moods.filter(m => m.d !== t), {d: t, v: i + 1}].slice(-90); store(); showPage('feel', false);
        if (false) toast(tr('Thank you for sharing. Human help is below.', 'תודה ששיתפת. עזרה אנושית נמצאת למטה.'));
      }}, f)));
      put(wrap, section(tr('Quick check (optional)', 'בדיקה קצרה (לא חובה)'), row, todays ? moodResponse(todays) : null, moodTrend(),
        h('p', {class: 'plus-muted'}, tr('This is just for you, not a diagnosis. You can skip it.', 'זה רק בשבילך, לא אבחון. אפשר לדלג.'))));
      if (!P.infoOnly) put(wrap, section(tr('What do you need right now?', 'מה יעזור לך עכשיו?'),
        h('div', {class: 'plus-row'}, btn(tr('I just want to talk', 'אני רק רוצה לדבר'), () => goChat('talk'), 'plus-btn primary'),
          btn(tr('I want to do something practical', 'אני רוצה לעשות משהו מעשי'), () => goChat('practical'), 'plus-btn'))));
      const sentences = KB && KB.data && KB.data.emotional_support.normalization_sentences;
      if (sentences) put(wrap, section(tr('Good to know', 'כדאי לדעת'), list(sentences)));
      put(wrap, section(tr('Common after discharge', 'דברים שמוכרים לרבים אחרי השחרור'), list(KB && KB.data ? KB.data.emotional_support.common_challenges : [])),
        distressBtn(),
        h('div', {class: 'plus-row'}, btn(tr('Relationships & family', 'מערכות יחסים ומשפחה'), () => showPage('family'), 'plus-link')));
      return wrap;
    },
    /* ----- Distress: gentle, calm, human help first ----- */
    distress() {
      const wrap = h('div'), TS = window.TCSupport;
      const call = (n, label, primary) => h('a', {class: 'plus-btn plus-call' + (primary ? ' primary' : ''), href: TS ? TS.href(n) : 'tel:' + n, 'data-no-track': ''}, h('bdi', {dir: 'ltr'}, n), ' · ' + label);
      put(wrap, h('h1', {class: 'plus-title'}, tr("It's okay not to be okay", 'זה בסדר לא להיות בסדר')),
        h('p', {}, tr("Thank you for checking in. You don't have to handle this alone. Talking to a person can help, even when it feels hard to start.", 'תודה שעצרת לבדוק. לא צריך להתמודד עם זה לבד. שיחה עם אדם יכולה לעזור, גם כשקשה להתחיל.')),
        h('div', {class: 'plus-soft plus-pill'}, h('p', {}, tr('If you or someone else is in immediate danger, call now:', 'סכנה מיידית לך או למישהו אחר? להתקשר עכשיו:')),
          h('div', {class: 'plus-row'}, call('101', tr('MDA', 'מד"א'), true), call('100', tr('Police', 'משטרה')))));
      put(wrap, humanHelpSection(), PAGES.contacts ? h('div', {class: 'plus-row'}, btn(tr('All support numbers, tap to call', 'כל מספרי התמיכה, לחיצה לחיוג'), () => showPage('contacts'), 'plus-btn primary')) : null);
      if (!P.infoOnly) put(wrap, section(tr('Prefer to write first?', 'נוח יותר לכתוב קודם?'),
        h('p', {}, tr('You can write to the Companion. It is not a person and does not replace help, but it will listen and help you find the next step.', 'אפשר לכתוב למלווה. הוא לא אדם ולא מחליף עזרה, אבל הוא יקשיב ויעזור למצוא את הצעד הבא.')),
        btn(tr('Write to the Companion', 'לכתוב למלווה'), () => openTopic('support'), 'plus-btn')));
      put(wrap, h('p', {class: 'plus-muted'}, tr('This app does not contact anyone and is not monitored.', 'האפליקציה לא פונה לאף אחד ואינה מנוטרת.')));
      return wrap;
    },
    /* ----- Task list: comprehensive checklist with progress ----- */
    guide() {
      if (!P.guideChecks) P.guideChecks = [];
      const isChecked = id => P.guideChecks.includes(id);
      const toggle = id => { if (isChecked(id)) P.guideChecks = P.guideChecks.filter(x => x !== id); else P.guideChecks.push(id); store(); showPage('guide', false); };
      const wrap = h('div');
      const STEPS = [
        {id: 'w1', illu: 'checklist',
         he: ['שבוע 1 — הבסיס הדחוף', 'השבוע הראשון: לסדר את הבסיס האזרחי שבלעדיו קשה להתקדם.'],
         en: ['Week 1 — Urgent basics', 'First week: set up the civilian basics everything else depends on.'],
         tasks: [
          {id: 'w1a', he: ['חשבון הבנק שלך', 'לא לסגור את חשבון הבנק שאליו נכנסה משכורת השירות — לשם מועברים המענק והפיקדון. כדאי להשאיר אותו פעיל. אם צריך לעדכן פרטי חשבון, עושים זאת באזור האישי.'], en: ['Your bank account', 'Do not close the bank account your service salary went to — that is where the grant and deposit are sent. Keep it active. If account details need updating, do it in the personal area.']},
          {id: 'w1b', he: ['להוציא תעודת שחרור דיגיטלית', 'אפשר להוריד את תעודת השחרור מהארנק הדיגיטלי של צה"ל / האזור האישי, ולשמור עותק בטלפון ובענן. היא תידרש הרבה פעמים השנה.'], en: ['Save your discharge certificate', 'Download it from the IDF digital wallet / your personal area, and keep a copy on your phone and in the cloud. You\'ll need it many times this year.']},
          {id: 'w1c', he: ['תעודת זהות ביומטרית', 'אם יש לך רק ת"ז ישנה, אפשר להזמין ביומטרית דרך אתר רשות האוכלוסין או בסניף. חובה לרוב הפעולות הרשמיות.'], en: ['Biometric ID', 'If you only have an old ID, order a biometric one via the Population Authority site or a branch. Required for most official procedures.']},
          {id: 'w1d', he: ['קופת חולים', 'ברוב המקרים חוזרים אוטומטית לקופה שהיית בה לפני הצבא, אין צורך לעשות כלום. אם משהו נראה לא מעודכן, אפשר לבדוק באתר ביטוח לאומי.'], en: ['Health fund', 'In most cases you return automatically to the fund you were in before the army — nothing to do. If something looks off, you can check on the Bituach Leumi site.'], ext: 'bituach_leumi'},
          {id: 'w1e', he: ['לקחת נשימה', 'השבוע הראשון מבלבל. זה נורמלי להרגיש ריק או בלי כיוון. אין צורך לפתור הכול ביום אחד.'], en: ['Take a breath', 'The first week is disorienting. Feeling empty or without direction is normal. Don\'t pressure yourself to solve everything at once.']}
        ]},
        {id: 'w2', illu: 'banknote',
         he: ['שבוע 2 — הכסף נכנס לתמונה', 'עכשיו מתחברים למערכות ורואים מה מגיע ומה כבר נכנס.'],
         en: ['Week 2 — Money comes in', 'Connect to the systems and see what\'s due and what already arrived.'],
         tasks: [
          {id: 'w2a', he: ['להיכנס לאזור האישי באתר האגף לחיילים משוחררים ומילואים', 'זה המקום הרשמי לכל הזכויות הכספיות: מענק, פיקדון, מימושים. הזדהה באזור האישי — הכול מתנהל משם.'], en: ['Log in to your personal area on the Division for Discharged Soldiers site', 'The official hub for all financial rights: grant, deposit, redemptions. Sign in to your personal area — everything runs from there.'], link: 'rights', ext: 'personal_area'},
          {id: 'w2b', he: ['לבדוק שהמענק נכנס', 'מענק השחרור מועבר אוטומטית לחשבון, בדרך כלל עד 60 יום מהשחרור (לבודדים – מקדמה תוך 14 עד 30 ימים). כדאי לבדוק שהוא הגיע ושהסכום תואם את מה שמופיע באזור האישי.'], en: ['Check the grant arrived', 'The discharge grant transfers automatically, usually within 60 days of discharge (a lone soldier can get an advance sooner). Verify it arrived and matches the site.'], link: 'rights', ext: 'agaf_keren'},
          {id: 'w2c', he: ['לבדוק את יתרת הפיקדון', 'הפיקדון הוא כסף נפרד שנצבר לך. אפשר להיכנס ולבדוק כמה יש. כדאי לא למהר לממש — יש כללים מה מותר לשלם מהפיקדון.'], en: ['Check your deposit balance', 'The deposit is separate saved money. Log in and see the balance. Don\'t rush to use it — there are rules on what it can pay for.'], link: 'deposit', ext: 'agaf_keren'},
          {id: 'w2d', he: ['להבין מענק מול פיקדון', 'שני דברים שונים: המענק הוא כסף חופשי (מגיע בדרך כלל עד 60 יום) ואפשר להשתמש בו לכל מטרה, כולל טיול. הפיקדון מיועד רק למטרות מאושרות — לימודים, דיור, עסק, נהיגה, נישואין — ולא לטיול. חשוב לא להתבלבל.'], en: ['Grant vs. deposit', 'Two different things: the grant is free money (usually within 60 days), usable for anything, including travel. The deposit is only for approved purposes — studies, housing, business, driving, marriage — not travel. Don\'t confuse them.'], link: 'money'}
        ]},
        {id: 'w3', illu: 'wallet',
         he: ['שבוע 3 — מיפוי זכויות', 'לראות את כל התמונה: מה עוד מגיע לך מעבר למענק.'],
         en: ['Week 3 — Map your rights', 'See the full picture: what else you\'re entitled to beyond the grant.'],
         tasks: [
          {id: 'w3a', he: ['נקודות זיכוי במס הכנסה', 'משוחררים מקבלים נקודות זיכוי נוספות ל-36 חודשים אחרי השחרור. כשמתחילים לעבוד – ממלאים טופס 101 ומבקשים אותן.'], en: ['Tax credit points', 'Discharged soldiers get extra tax credit points for a period after discharge. If you start working, fill form 101 and claim them.'], link: 'money', ext: 'taxes'},
          {id: 'w3b', he: ['פטור ארנונה ונסיעות חינם', 'משוחררים זכאים לפטור מארנונה (עד 4 חודשים מהשחרור, על דירה בבעלותך או בשכירות) ולנסיעות חינם בתחבורה הציבורית למשך 12 חודשים. את התנאים בודקים ברשות המקומית ובאגף.'], en: ['Arnona exemption & free transport', 'Discharged soldiers get an arnona exemption (up to ~4 months from discharge, on an apartment you own or rent) and free public transport for 12 months. Check terms with your municipality and the department.'], link: 'rights', ext: 'transport'},
          {id: 'w3c', he: ['זכויות חייל בודד (אם רלוונטי)', 'אם היית חייל בודד, יש זכויות מורחבות גם אחרי השחרור — דיור, מימון, ליווי. כדאי לא לוותר עליהן.'], en: ['Lone-soldier rights (if relevant)', 'If you were a lone soldier, there are extended post-discharge rights — housing, funding, support. Don\'t miss them.'], link: 'rights'},
          {id: 'w3d', he: ['לרכז את כל המסמכים', 'תעודת שחרור, אישורי מענק, פרטי פיקדון — שים הכול בתיקייה אחת בטלפון/ענן. יחסוך לך כאב ראש בהמשך.'], en: ['Gather all documents', 'Discharge certificate, grant confirmations, deposit details — keep them in one folder on your phone/cloud. Saves headaches later.']}
        ]},
        {id: 'w4', illu: 'signpost',
         he: ['שבוע 4 — צעד ראשון לכיוון', 'בלי לחץ לבחור הכול עכשיו — רק להתחיל להבין מה מתאים לך.'],
         en: ['Week 4 — First step toward direction', 'No pressure to decide everything — just start understanding what fits you.'],
         tasks: [
          {id: 'w4a', he: ['שאלון הכישורים', 'למלא את שאלון 12 הכישורים באפליקציה. הוא מתרגם מה שעשית בצבא לשפה אזרחית ומראה לאן זה יכול להוביל.'], en: ['Skills questionnaire', 'Fill the 12-skills questionnaire. It translates your army experience to civilian terms and shows where it can lead.'], link: 'practical'},
          {id: 'w4b', he: ['לחשוב: עבודה, לימודים, או טיול', 'אין תשובה נכונה אחת. יש כאלה שעובדים קודם, לומדים, או טסים. מספיק להתחיל לחשוב מה מושך אותך.'], en: ['Consider: work, studies, or travel', 'No single right answer. Some work first, study, or travel. Just start thinking about what pulls you.'], link: 'practical'},
          {id: 'w4c', he: ['לדבר עם מישהו שעבר את זה', 'חבר שהשתחרר לפניך, בן משפחה, או מדריך. לשמוע מניסיון אמיתי שווה הרבה יותר מלחפש לבד.'], en: ['Talk to someone who\'s been there', 'A friend discharged before you, family, or a mentor. Real experience beats searching alone.']}
        ]},
        {id: 'm2', illu: 'pen',
         he: ['חודש 2 — העמקה', 'מתחילים לבנות: קורות חיים, תקציב, ובדיקת לימודים.'],
         en: ['Month 2 — Go deeper', 'Start building: CV, budget, and checking study options.'],
         tasks: [
          {id: 'm2a', he: ['לבנות קורות חיים ראשונים', 'גם אם עוד לא מחפשים עבודה. מתרגמים את התפקיד הצבאי לשפה אזרחית, והמלווה יכול לעזור לבנות קורות חיים מאפס.'], en: ['Build a first CV', 'Even if not job hunting now. Translate your military role to civilian language. The Companion can help build one from scratch.'], link: 'work'},
          {id: 'm2b', he: ['לתכנן תקציב מהמענק', 'המענק לא נמשך לנצח. עשה חשבון פשוט: כמה יש, כמה יוצא בחודש, לכמה זמן זה מחזיק — כדי שלא תופתע באמצע החודש.'], en: ['Budget from the grant', 'The grant doesn\'t last forever. Simple math: how much you have, monthly spend, how long it lasts — so you aren\'t caught short mid-month.'], link: 'money'},
          {id: 'm2c', he: ['לבדוק מכינות ולימודים', 'אם לימודים על הפרק — כדאי לבדוק מכינה קדם-אקדמית, תאריכי הרשמה ומימון. חלק מהמסלולים נסגרים מוקדם.'], en: ['Check mechina & studies', 'If studies are on the table — check pre-academic mechina, registration dates and funding. Some tracks close early.'], link: 'studies', ext: 'mimadim'},
          {id: 'm2d', he: ['אם טסים: להתחיל לתכנן', 'טיול דורש תכנון: תקציב, ביטוח, יעדים, זמן. אפשר לממן טיול מכסף המענק (כסף חופשי), אבל לא מהפיקדון — טיול אינו אחת המטרות המאושרות שלו.'], en: ['If traveling: start planning', 'A trip needs planning: budget, insurance, destinations, timing. You can fund a trip from the grant (free money), but not from the deposit — travel is not one of its approved purposes.'], link: 'travel'}
        ]},
        {id: 'm3', illu: 'compass',
         he: ['חודש 3 — מתגבשים', 'הכיוון מתחיל להתברר. זה הזמן לצעדים ממשיים.'],
         en: ['Month 3 — Taking shape', 'Direction is getting clearer. Time for concrete steps.'],
         tasks: [
          {id: 'm3a', he: ['להחליט כיוון ראשוני', 'עבודה, לימודים, שניהם, או עוד חודשים של אוויר. החלטה ראשונית — לא חוזה לכל החיים. אפשר לעדכן אותה.'], en: ['Pick an initial direction', 'Work, studies, both, or more breathing room. An initial choice — not a life contract. You can revise it.'], link: 'practical'},
          {id: 'm3b', he: ['הכנה לראיונות עבודה', 'כשמתחילים להתראיין, כדאי להתאמן. יש פה סימולציית ראיון שנותנת משוב אמיתי לפני הפגישה מול מעסיק.'], en: ['Prep for interviews', 'If you\'re starting to interview, practice. There\'s an interview simulator that gives real feedback before you face an employer.'], link: 'work'},
          {id: 'm3c', he: ['רישום ללימודים / מכינה (אם רלוונטי)', 'אם בחרת ללמוד — להשלים רישום, לבדוק מועדי מלגות ולוודא איך משלמים (אפשר דרך הפיקדון).'], en: ['Register for studies (if relevant)', 'If you chose to study — complete registration, check scholarship deadlines, and how to pay (the deposit can cover it).'], link: 'studies', ext: 'mimadim'},
          {id: 'm3d', he: ['לבדוק מלגות', 'קרנות, מלגות הצטיינות, מלגות על רקע סוציו-אקונומי. יש הרבה כסף שלא נדרש כי אנשים לא מגישים.'], en: ['Check scholarships', 'Funds, excellence scholarships, socioeconomic grants. Lots of money goes unclaimed because people don\'t apply.'], link: 'studies', ext: 'mimadim'}
        ]},
        {id: 'm6', illu: 'coins',
         he: ['חצי שנה — מעקב וּבקרה', 'לוודא שהכול קרה כמו שצריך, ולעדכן את הכיוון.'],
         en: ['Six months — Follow up', 'Make sure everything happened right, and update your direction.'],
         tasks: [
          {id: 'm6a', he: ['לוודא שהמענק הגיע במלואו', 'לבדוק שהסכום בחשבון תואם את מה שמגיע לך. אם חסר או לא ברור — לפנות לאגף, לא מתביישים לשאול.'], en: ['Verify the full grant', 'Check the account matches what you\'re owed. If something\'s off — contact the department, no shame in asking.'], link: 'rights'},
          {id: 'm6b', he: ['להחליט מה עושים עם הפיקדון', 'זו אחת ההחלטות הכספיות הכי גדולות שלך: לממש ללימודים/דיור, או לחכות ולקבל מזומן בהמשך. כדאי לקחת זמן ולא להחליט בפזיזות.'], en: ['Decide on the deposit', 'One of your biggest financial decisions: use it for studies/housing, or wait for cash later. Don\'t decide rashly.'], link: 'deposit', ext: 'agaf_keren'},
          {id: 'm6c', he: ['יחסים ומשפחה', 'חצי שנה אחרי — הרבה מרגישים שהקשרים השתנו, עם ההורים, עם חברים מהצבא, עם בן/בת זוג. זה נורמלי. אפשר לדבר על זה.'], en: ['Relationships & family', 'Six months in — many feel relationships shifted: with parents, army friends, a partner. It\'s normal. You can talk about it.'], link: 'family'},
          {id: 'm6d', he: ['לעדכן את הכיוון', 'התוכניות מחודש 3 — עדיין מתאימות? זה לגמרי בסדר לשנות. עדכן את עצמך לפי מה שאתה יודע עכשיו.'], en: ['Update your direction', 'Plans from month 3 — still fit? Totally fine to change. Update based on what you know now.']}
        ]},
        {id: 'y1', illu: 'award',
         he: ['שנה ראשונה — לנצל את ההטבות', 'חלק מההטבות תקפות רק לתקופה. לנצל לפני שנסגרות.'],
         en: ['First year — Use the benefits', 'Some benefits are time-limited. Use them before they close.'],
         tasks: [
          {id: 'y1a', he: ['רישיון נהיגה בהנחה', 'משוחררים יכולים לממן שיעורי נהיגה מהפיקדון. כדאי לבדוק את התנאים ולממש לפני שהזכאות נגמרת.'], en: ['Discounted driver\'s license', 'Discharged soldiers get a discount on lessons and license. Check terms and use it before eligibility ends.']},
          {id: 'y1b', he: ['קורסים מקצועיים', 'יש קורסים בחינם או בהנחה למשוחררים: הייטק, מקצועות טכניים, שיווק דיגיטלי ועוד. כדאי לבדוק באגף ובעמותות.'], en: ['Professional courses', 'Free or discounted courses for discharged soldiers: tech, trades, digital marketing. Check the department and NGOs.'], ext: 'agaf_keren'},
          {id: 'y1c', he: ['לממש הטבות מוגבלות-בזמן', 'נסיעות חינם בתחבורה הציבורית תקפות ל-12 חודשים מהשחרור, ופטור הארנונה הוא רק לחודשים הראשונים. יש גם הנחות באירועי תרבות. וַדא שאתה מנצל אותן בזמן.'], en: ['Use time-limited benefits', 'Free public transport is valid for 12 months from discharge, and the arnona exemption only for the first months. There are also cultural-event discounts. Use them in time.'], link: 'rights', ext: 'transport'},
          {id: 'y1d', he: ['זכויות מילואים', 'אם את/ה משרת/ת מילואים: תגמול מילואים (שכר יומי + 40%), הגנה מפיטורים וּועדת תעסוקה, נקודות זיכוי ללוחמי מילואים (עד 4 בשנה) והטבות לימודים. אפשר לשאול את הצ\'אט "זכויות מילואים" לפרטים ולקישורים הרשמיים.'], en: ['Reserve duty rights', 'If you serve in reserves: reserve pay (daily wage + 40%), protection from dismissal and the employment committee, tax credit points for combat reservists (up to 4 a year) and study benefits. Ask the chat "reserve rights" for the details and official links.'], link: 'rights', ext: 'bituach_leumi'},
          {id: 'y1e', he: ['לסכם ולהסתכל קדימה', 'שנה עברה. מה סגרת, מה עוד פתוח, ולאן ממשיכים מכאן. המסע לא נגמר — הוא רק משנה צורה.'], en: ['Summarize and look ahead', 'A year passed. What\'s done, what\'s open, where next. The journey doesn\'t end — it just changes shape.']}
        ]}
      ];
      // where the person is now: days since discharge → past / now / later for each stage
      const WIN = {w1: [0, 7], w2: [7, 14], w3: [14, 21], w4: [21, 31], m2: [31, 62], m3: [62, 93], m6: [93, 185], y1: [185, 366]};
      let sinceDays = null;
      try {
        let D = null;
        if (/^\d{4}-\d{2}-\d{2}/.test(P.dischargeDate || '')) { const [y, m, d] = P.dischargeDate.slice(0, 10).split('-').map(Number); D = new Date(y, m - 1, d); }
        else if (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '')) { const [y, m] = P.dischargeMonth.split('-').map(Number); D = new Date(y, m - 1, 15); }
        if (D && !isNaN(D)) sinceDays = Math.floor((Date.now() - D.getTime()) / 864e5);
      } catch (_) {}
      const phaseOf = id => { if (sinceDays === null || sinceDays < 0 || !WIN[id]) return null; const [a, b] = WIN[id]; return sinceDays >= b ? 'past' : sinceDays >= a ? 'now' : 'later'; };
      const nowStep = STEPS.find(st => phaseOf(st.id) === 'now');
      if (nowStep && !guideOpenSteps.size && !guideOpenSteps.auto) { guideOpenSteps.add(STEPS.indexOf(nowStep)); guideOpenSteps.auto = true; }
      // what to do when an important item's time has passed and it is still open
      const LATE = {w2b: ['Grant not in your account after 60 days? Contact the Division for Discharged Soldiers and Reserves: *5266 (also WhatsApp).', 'המענק לא נכנס אחרי 60 יום? פונים לאגף לחיילים משוחררים ומילואים: ‎*5266 (גם בוואטסאפ).'],
        m6a: ['Something missing or unclear? Contact the Division (*5266). For deposit or service-record appeals: the Shaar LaAtid unit, WhatsApp 03-7374789.', 'משהו חסר או לא ברור? פונים לאגף (‎*5266). לערעור על פיקדון או על נתוני השירות: מנהלת שער לעתיד, וואטסאפ 03-7374789.']};
      // one list (declutter brief D2/D3): a week-by-week step that is the same task as a row of the personal list shows once, there
      try {
        const C = window.TCTaskCanon, mine = new Set((window.MomentumTodoItems ? window.MomentumTodoItems() : []).map(t => C ? C.canon('after', t.id) : t.id));
        if (C && mine.size) STEPS.forEach(s => { s.tasks = s.tasks.filter(t => !mine.has(C.canon('guide', t.id))); });
        for (let i = STEPS.length - 1; i >= 0; i--) if (!STEPS[i].tasks.length) STEPS.splice(i, 1);
      } catch (_) {}
      // Progress bar: the whole list, the same numbers as Home
      const allTasks = STEPS.flatMap(s => s.tasks.map(t => t.id));
      const stt = (typeof taskStats === 'function') ? taskStats() : null;
      const done = stt ? stt.done : allTasks.filter(id => isChecked(id)).length;
      const totalAll = stt ? stt.total : allTasks.length;
      const pct = totalAll ? Math.round(done / totalAll * 100) : 0;
      const bar = h('div', {class: 'plus-card', style: 'padding:14px 16px'},
        h('div', {style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'},
          h('strong', {}, tr('Your progress', 'ההתקדמות שלך')),
          h('span', {dir: 'ltr', style: 'font-size:14px;color:var(--text-3);unicode-bidi:isolate'}, done + ' / ' + totalAll)),
        h('div', {style: 'height:8px;border-radius:4px;background:var(--border);overflow:hidden'},
          h('div', {style: 'height:100%;border-radius:4px;background:var(--plus-accent,#3FB37F);width:' + pct + '%;transition:width .3s'})));
      const whereNow = sinceDays === null ? h('p', {class: 'plus-muted'}, tr('Add your discharge date in "My dates" and the guide will show what is relevant now.', 'אפשר להוסיף את תאריך השחרור ב"המועדים שלי", והמדריך יראה מה רלוונטי עכשיו.'))
        : sinceDays < 0 ? h('p', {class: 'plus-soft plus-pill'}, tr('Before discharge — this is what comes next.', 'לפני השחרור — זה מה שמחכה בהמשך.'))
        : h('p', {class: 'plus-soft plus-pill'}, (sinceDays > 60 && monthsSinceDischarge() != null ? tr(monthsSinceDischarge() + ' months since discharge. ', 'עברו ' + monthsSinceDischarge() + ' חודשים מהשחרור. ') : tr(sinceDays + ' days since discharge. ', 'עברו ' + sinceDays + ' ימים מהשחרור. ')) + (nowStep ? tr('Relevant now: ', 'רלוונטי עכשיו: ') + (he() ? nowStep.he[0] : nowStep.en[0]) : tr('The first year is behind you — the open items are still worth closing.', 'השנה הראשונה מאחוריך — כדאי עדיין לסגור את מה שפתוח.')));
      put(wrap, h('h1', {class: 'plus-title'}, tr('The task list', 'רשימת המשימות')), whereNow,
        h('p', {class: 'plus-soft plus-pill'}, tr('Everything you need after discharge: your personal list with dates first, then the guide step by step. Tick what you have done.', 'כל מה שצריך אחרי השחרור: קודם הרשימה האישית שלך עם המועדים, ואחר כך המדריך צעד אחרי צעד. אפשר לסמן וי על מה שכבר עשית.')));
      // the personal after-discharge list (with each item's own date) lives here, at the top — one place, not two (testers, Dec 2026)
      try {
        if (PAGES.afterlist) {
          const listBody = PAGES.afterlist();
          const fold = h('details', {class: 'plus-card plus-right-fold guide-mylist', id: 'guideMyList', open: (guideListFirst || P.guideListOpen !== false) || undefined, ontoggle: e => { P.guideListOpen = e.currentTarget.open; store(); }},
            h('summary', {class: 'plus-right-sum'}, illu('checklist', 44, 'plus-right-illu'),
              h('span', {class: 'plus-right-head'}, h('strong', {}, tr('What to arrange, by your dates', 'מה לסדר, לפי התאריכים שלך')), h('small', {style: 'display:block;margin-top:2px;color:var(--text-3);font-size:13px'}, tr('What to arrange, with your own dates', 'מה לסדר, עם המועדים שלך'))),
              icon('chevron', 'plus-right-chev')),
            h('div', {class: 'plus-right-body'}, listBody));
          wrap.append(fold);
          if (guideListFirst) { guideListFirst = false; requestAnimationFrame(() => { try { fold.scrollIntoView({block: 'start'}); } catch (_) {} }); }
        }
      } catch (e) { console.warn('guide list', e); }
      put(wrap, bar, STEPS.length ? h('h2', {class: 'plus-group-title'}, tr('More, week by week', 'עוד, שבוע אחרי שבוע')) : null);
      STEPS.forEach((s, si) => {
        const stepTitle = he() ? s.he[0] : s.en[0];
        const stepDesc = he() ? s.he[1] : s.en[1];
        const stepDone = s.tasks.filter(t => isChecked(t.id)).length;
        const stepTotal = s.tasks.length;
        const taskEls = s.tasks.map((t, ti) => {
          const title = he() ? t.he[0] : t.en[0];
          const desc = he() ? t.he[1] : t.en[1];
          const checked = isChecked(t.id);
          const last = ti === s.tasks.length - 1;
          const cb = h('button', {type: 'button', class: 'plus-guide-check' + (checked ? ' checked' : ''), 'aria-pressed': String(checked), 'aria-label': title, onclick: e => { e.stopPropagation(); toggle(t.id); }});
          cb.innerHTML = checked ? '<svg width="22" height="22" viewBox="0 0 22 22"><rect width="22" height="22" rx="5" fill="var(--plus-accent,#3FB37F)"/><path d="M6.5 11l3.5 3.5 5.5-6.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            : '<svg width="22" height="22" viewBox="0 0 22 22"><rect x=".75" y=".75" width="20.5" height="20.5" rx="5" fill="none" stroke="var(--border-strong,#bbb)" stroke-width="1.5"/></svg>';
          const extUrl = t.ext && KB && KB.officialLink ? KB.officialLink(t.ext) : '';
          const linkStyle = 'background:none;border:none;color:var(--plus-accent,#3FB37F);font:inherit;font-size:13px;font-weight:600;padding:0;cursor:pointer;text-decoration:none';
          const links = [];
          if (t.link && PAGES[t.link]) links.push(h('button', {type: 'button', style: linkStyle, onclick: e => { e.stopPropagation(); showPage(t.link); }}, tr('Open in app →', 'פתח באפליקציה →')));
          if (extUrl && /^https?:\/\//.test(extUrl)) links.push(h('a', {href: extUrl, target: '_blank', rel: 'noopener noreferrer', style: linkStyle, onclick: e => e.stopPropagation()}, tr('Official site ↗', 'לאתר הרשמי ↗')));
          const row = h('div', {class: 'plus-guide-task' + (checked ? ' done' : ''), style: 'display:flex;gap:12px;align-items:flex-start;padding:10px 0' + (last ? '' : ';border-bottom:1px solid var(--border,#eee)')},
            cb,
            h('div', {style: 'flex:1;min-width:0'},
              h('strong', {style: checked ? 'text-decoration:line-through;opacity:.55' : ''}, title),
              h('p', {style: 'margin:4px 0 0;font-size:13.5px;color:var(--text-2);line-height:1.5' + (checked ? ';opacity:.45' : '')}, desc),
              !checked && LATE[t.id] && phaseOf(s.id) === 'past' ? h('p', {class: 'plus-guide-late'}, h('b', {}, tr('What to do now: ', 'מה עושים עכשיו: ')), tr(LATE[t.id][0], LATE[t.id][1])) : null,
              links.length ? h('div', {style: 'display:flex;flex-wrap:wrap;gap:16px;margin-top:6px'}, ...links) : null));
          return row;
        });
        const ph = phaseOf(s.id);
        const phaseTag = ph ? h('span', {class: 'plus-phase plus-phase-' + ph}, ph === 'now' ? tr('Now', 'עכשיו') : ph === 'past' ? (stepDone === stepTotal ? tr('Done', 'הושלם') : tr('Time passed — worth checking', 'הזמן עבר — כדאי לוודא')) : tr('Later', 'בהמשך')) : null;
        const counter = h('span', {dir: 'ltr', style: 'font-size:12px;font-weight:600;unicode-bidi:isolate;color:' + (stepDone === stepTotal ? 'var(--plus-accent,#3FB37F)' : 'var(--text-3)') + ';white-space:nowrap;margin-inline-end:8px'}, stepDone === stepTotal ? '✓' : stepDone + '/' + stepTotal);
        const detail = h('details', {class: 'plus-card plus-right-fold', open: guideOpenSteps.has(si) || undefined, ontoggle: e => { if (e.target.open) guideOpenSteps.add(si); else guideOpenSteps.delete(si); }},
          h('summary', {class: 'plus-right-sum'},
            illu(s.illu, 44, 'plus-right-illu'),
            h('span', {class: 'plus-right-head'}, h('strong', {}, stepTitle), phaseTag, h('small', {style: 'display:block;margin-top:2px;color:var(--text-3);font-size:13px'}, stepDesc)),
            counter,
            icon('chevron', 'plus-right-chev')),
          h('div', {class: 'plus-right-body'}, ...taskEls));
        wrap.append(detail);
      });
      if (!P.infoOnly) put(wrap, h('div', {class: 'plus-row'},
        askButton('guide', tr('What should I do first after discharge?', 'מה כדאי לעשות ראשון אחרי השחרור?'))));
      put(wrap, h('p', {class: 'plus-muted'}, tr('General guidance. Your situation may differ. Progress saved only on your device.', 'הכוונה כללית. המצב שלך עשוי להיות שונה. ההתקדמות נשמרת רק במכשיר שלך.')));
      return wrap;
    },
    /* ----- Rights & benefits ----- */
    rights() {
      const wrap = h('div');
      // the four money cards live in one place, "My money" (declutter brief D1): here, one line that leads there
      const moneyLink = (() => { const e = profileEstimate(), sum = e ? (e.grant || 0) + (e.deposit || 0) : 0;
        return h('div', {class: 'plus-card plus-rec'}, h('p', {}, sum ? tr('Grant + deposit ≈ ' + money(sum) + '. The amounts, tax points and preferred work, with the calculator, are in "My money".', 'מענק + פיקדון ≈ ' + money(sum) + '. הסכומים, נקודות הזיכוי והעבודה המועדפת, עם המחשבון, נמצאים ב"הכסף שלי".') : tr('The amounts and the calculator are in "My money".', 'הסכומים והמחשבון נמצאים ב"הכסף שלי".')),
          btn(tr('To my money', 'להכסף שלי'), () => showPage('money'), 'plus-btn primary')); })();
      put(wrap, h('h1', {class: 'plus-title plus-sr'}, tr('My rights', 'הזכויות שלי')), moneyLink, hebrewNote(),
        personalBenefits(),
        PAGES.guided ? h('button', {type: 'button', class: 'plus-link bn-guided-link', onclick: () => showPage('guided')}, tr('Not sure where to start? Answer a few questions ›', gword('לא בטוח מאיפה להתחיל? ענה על כמה שאלות ‹', 'לא בטוחה מאיפה להתחיל? עני על כמה שאלות ‹', 'לא בטוחים מאיפה להתחיל? כמה שאלות קצרות ‹'))) : null,
        grantVsDeposit());
      const input = h('input', {type: 'search', id: 'plusRightsSearch', placeholder: tr('Search: grant, deposit, studies…', 'חיפוש: מענק, פיקדון, לימודים…'), 'aria-label': tr('Search rights and benefits', 'חיפוש בזכויות והטבות')});
      const results = h('div', {id: 'plusRightsResults', 'aria-live': 'polite'});
      const draw = () => {
        const {cards, faq} = KB.search(input.value);
        results.replaceChildren(...cards.filter(c => !P.hidden.includes('right:' + c.id)).map(rightCard));
        if (!results.children.length) results.append(h('p', {class: 'plus-muted'}, tr('No matches. Try another word or ask the Companion.', 'לא נמצאו תוצאות. אפשר לנסות מילה אחרת או לשאול את המלווה.')));
        const f = faqSection(faq); if (f) results.append(f);
      };
      input.addEventListener('input', draw);
      put(wrap, h('div', {class: 'plus-search'}, input), results, specialGroups(), officialLinks(),
        h('div', {class: 'plus-row'}, askButton('rights'), PAGES.deadlines ? btn(tr('My dates', 'המועדים שלי'), () => showPage('deadlines'), 'plus-btn') : null, PAGES.deposit ? btn(tr('Deposit planner', 'מתכנן פיקדון'), () => showPage('deposit'), 'plus-btn') : null), disclaimer());
      draw();
      return wrap;
    },
    /* ----- Work / studies / money hub ----- */
    practical() {
      const tiles = [
        ['tools', 'checklist', tr('Tools', 'כלים'), tr('Dates, planners, numbers', 'מועדים, מתכננים, טלפונים')],
        ['money', 'coins', tr('Money', 'כסף'), tr('Grant, deposit, tax points, budget', 'מענק, פיקדון, נקודות זיכוי, תקציב')],
        ['work', 'briefcase', tr('Work & CV', 'עבודה וקורות חיים'), tr('Preferred work, CV, interviews', 'עבודה מועדפת, קורות חיים, ראיונות')],
        ['studies', 'cap', tr('Studies', 'לימודים'), tr('Mimadim, mechina, bagrut, scholarships', 'ממדים, מכינה, בגרויות, מלגות')],
        ['skills', 'award', tr('My strengths', 'החוזקות שלי'), tr('Your strengths, and the strengths questionnaire', 'החוזקות שלך, ושאלון החוזקות')],
        ['travel', 'map', tr('Travel', 'טיולים ונסיעות'), tr('Budget, insurance, funding', 'תקציב, ביטוח, מימון')],
        ['family', 'house', tr('Relationships & family', 'מערכות יחסים ומשפחה'), tr('Coming back home', 'החזרה הביתה')],
        ['feel', 'talk', tr('Emotional support', 'תמיכה רגשית'), tr('Talk or find human help', 'לדבר או למצוא עזרה אנושית')]
      ].filter(t => !P.hidden.includes('tile:' + t[0]));
      // tiles for the person's goals first
      try {
        const G = (window.TCProfile && window.TCProfile.get().goals.selected) || [];
        const want = {studies: ['study', 'bagrut_psy'], work: ['job', 'fast_money', 'business'], money: ['money_order', 'driving', 'own_place', 'marriage'], travel: ['big_trip'], feel: ['rest']};
        const score = id => (want[id] || []).some(g => G.includes(g)) ? 1 : 0;
        tiles.sort((a, b) => score(b[0]) - score(a[0]));
      } catch (_) {}
      const wrap = h('div', {}, h('h1', {class: 'plus-title'}, tr('Work / studies / money', 'עבודה / לימודים / כסף')));
      const grid = h('div', {class: 'plus-tiles'});
      tiles.forEach(([id, icon, title, why]) => grid.append(h('button', {type: 'button', class: 'plus-tile', onclick: () => id === 'skills' ? (PAGES.profile ? showPage('profile') : (location.href = './skills-business.html?lang=' + S.lang)) : showPage(id)},
        illu(icon, 40, 'plus-tile-ill'), h('strong', {}, title), h('small', {}, why))));
      put(wrap, grid, decisionTree());
      return wrap;
    },
    money() {
      const cards = KB.rightsCards().filter(c => c.cat === 'money' || c.id === 'preferred_work_grant').filter(c => !P.hidden.includes('right:' + c.id));
      const kit = (ill, title, sub, id) => PAGES[id] ? h('button', {type: 'button', class: 'plus-kit', onclick: () => showPage(id)}, illu(ill, 46), h('b', {}, title), h('small', {}, sub)) : null;
      return h('div', {}, h('h1', {class: 'plus-title plus-sr'}, tr('Money', 'כסף')), rightsSummary(),
        h('h2', {class: 'plus-group-title'}, tr('Plan your money', 'לתכנן את הכסף')),
        h('div', {class: 'plus-kits'},
          kit('calc', tr('Monthly budget', 'תקציב חודשי'), tr('Does my month balance?', 'האם החודש מתאזן?'), 'budgetplan'),
          kit('banknote', tr('Grant planner', 'מתכנן מענק'), tr('Split the grant your way', 'חלוקת המענק בדרך שלך'), 'grantplan'),
          kit('piggy', tr('Deposit planner', 'מתכנן פיקדון'), tr('Approved uses, 5-year window', 'מטרות מאושרות, 5 שנים'), 'deposit')),
        grantVsDeposit(),
        h('h2', {class: 'plus-group-title'}, tr('Details, tap to open', 'הפרטים, לוחצים כדי לפתוח')), ...cards.map(rightCard),
        h('details', {class: 'plus-card plus-right-fold'}, h('summary', {class: 'plus-right-sum'}, illu('coins', 44, 'plus-right-illu'), h('span', {class: 'plus-right-head'}, h('strong', {}, tr('Saving and budget tips', 'טיפים לחיסכון ותקציב')), h('small', {}, tr('General tips, not financial advice.', 'טיפים כלליים, לא ייעוץ פיננסי.'))), icon('chevron', 'plus-right-chev')),
          h('div', {class: 'plus-right-body'}, list(KB.GUIDES.savingsTips))),
        h('div', {class: 'plus-row'}, askButton('money', tr('Help me plan a simple budget for my grant.', 'תעזור לי לתכנן תקציב פשוט למענק שלי.'))), disclaimer());
    },
    work() {
      const W = KB.data && KB.data.work_and_career;
      const pw = KB.rightsCards().find(c => c.id === 'preferred_work_grant');
      const kit = (ill, title, sub, id) => PAGES[id] ? h('button', {type: 'button', class: 'plus-kit', onclick: () => showPage(id)}, illu(ill, 46), h('b', {}, title), h('small', {}, sub)) : null;
      const wrap = h('div', {}, h('h1', {class: 'plus-title'}, tr('Work & CV', 'עבודה וקורות חיים')),
        h('div', {class: 'plus-kits'}, kit('pen', tr('Build my CV', 'לבנות קורות חיים'), tr('Guided + clean PDF', 'מודרך + PDF נקי'), 'cv'), kit('talk', tr('Interview simulator', 'סימולטור ראיון'), tr('Practice with feedback', 'תרגול עם משוב'), 'interviewsim'),
          h('a', {class: 'plus-kit plus-kit-wide', href: (S.lang === 'en' ? './index.html' : './indexH.html') + '?page=skillsview', onclick: e => { if (PAGES.skillsview) { e.preventDefault(); showPage('skillsview'); } }}, illu('award', 46), h('b', {}, tr('My strengths: the questionnaire', 'החוזקות שלי: השאלון')), h('small', {}, tr('Rate 12 skills, get CV lines and interview strengths', 'מדרגים 12 כישורים, מקבלים שורות לקורות החיים וחוזקות לראיון')))),
        profileBox('work'), hebrewNote(), disclaimer());
      // personal preferred-work window: 6 months of work must be completed within 24 months of discharge
      (function pwWindow() {
        const D = /^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null;
        if (!D || P.notDischarged) return;
        const now = new Date(), end = new Date(D); end.setMonth(end.getMonth() + 24);
        const left = (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth();
        const msg = left <= 0 ? tr('Your 24-month preferred-work window has passed (reserve days can extend it — check with National Insurance).', 'חלון 24 החודשים לעבודה מועדפת עבר (ימי מילואים יכולים להאריך אותו — כדאי לבדוק בביטוח לאומי).')
          : left < 6 ? tr('Only ' + left + ' months left in your preferred-work window — 6 full months of work are needed, so it may be too late to start now. Check with National Insurance.', 'נשארו רק ' + left + ' חודשים בחלון לעבודה מועדפת — צריך 6 חודשי עבודה מלאים, אז ייתכן שכבר מאוחר להתחיל. כדאי לבדוק בביטוח לאומי.')
          : tr('You have ' + left + ' months left to complete 6 months of preferred work (24-month window).', 'נשארו לך ' + left + ' חודשים להשלים 6 חודשי עבודה מועדפת (חלון של 24 חודשים).');
        put(wrap, h('p', {class: left > 0 && left < 9 ? 'plus-card gd-urgent' : 'plus-pill'}, '' + msg));
      })();
      if (pw && !P.hidden.includes('right:' + pw.id)) put(wrap, rightCard(pw));
      put(wrap, section(tr('Preferred work, examples', 'עבודה מועדפת, דוגמאות'), h('p', {}, tr('Approved sectors often include:', 'ענפים שמאושרים לרוב:')), list((KB.data.rights_and_benefits.preferred_work_grant || {}).sectors),
        h('p', {class: 'plus-muted'}, tr('Check the current list of approved employers on the official site before you start.', 'לפני שמתחילים, לבדוק באתר הרשמי את רשימת המעסיקים המאושרים העדכנית.'))));
      put(wrap, section(tr('Translate your role into civilian language', 'תרגום התפקיד לשפה אזרחית'),
        h('div', {class: 'plus-roles'}, KB.GUIDES.roleTranslations.map(r => h('details', {class: 'plus-details'}, h('summary', {}, r.role), h('p', {}, h('strong', {}, tr('Strengths: ', 'חוזקות: ')), r.civilian), h('p', {}, h('strong', {}, tr('Directions: ', 'כיוונים: ')), r.jobs)))),
        h('p', {class: 'plus-muted'}, tr('Suggestions only, keep what matches your real experience.', 'הצעות בלבד, לשמור רק מה שמתאים לניסיון האמיתי שלך.'))));
      put(wrap, section(tr('CV tips', 'טיפים לקורות חיים'), list(W && W.cv_tips)));
      put(wrap, section(tr('Ready CV examples by role', 'דוגמאות קורות חיים לפי תפקיד'), h('p', {class: 'plus-muted'}, KB.GUIDES.cvNote),
        ...KB.GUIDES.cvExamples.map(x => h('details', {class: 'plus-details'}, h('summary', {}, x.role), h('p', {}, x.summary), list(x.bullets),
          btn(tr('Copy', 'העתקה'), () => copy(x.summary + '\n' + x.bullets.map(b => '• ' + b).join('\n')), 'plus-link')))));
      put(wrap, interviewSection());
      put(wrap, section(tr('Free counseling', 'ייעוץ חינם'), h('p', {}, W ? W.counseling : '')));
      put(wrap, h('div', {class: 'plus-row'}, askButton('cv', tr('Help me build my CV from my real experience.', 'תעזור לי לבנות קורות חיים מהניסיון האמיתי שלי.')),
        /* the CV, the simulator and the strengths questionnaire are the cards at the top: one button per place (declutter brief D16) */
        h('a', {class: 'plus-btn', href: journeyUrl('cvs')}, tr('My CV drafts', 'טיוטות קורות החיים שלי'))));
      return wrap;
    },
    interview() { return h('div', {}, h('h1', {class: 'plus-title'}, tr('Talking about your service in a job interview', 'איך לדבר על השירות בראיון עבודה')), PAGES.interviewsim ? btn(tr('Practice in the interview simulator', 'לתרגל בסימולטור הראיון'), () => showPage('interviewsim'), 'plus-btn primary') : null, interviewSection()); },
    studies() {
      const cards = KB.rightsCards().filter(c => c.cat === 'studies').filter(c => !P.hidden.includes('right:' + c.id));
      const dep = KB.rightsCards().find(c => c.id === 'personal_deposit');
      const kit = (ill, title, sub, id) => PAGES[id] ? h('button', {type: 'button', class: 'plus-kit', onclick: () => showPage(id)}, illu(ill, 46), h('b', {}, title), h('small', {}, sub)) : null;
      return h('div', {}, h('h1', {class: 'plus-title'}, tr('Studies', 'לימודים')), profileBox('study'),
        h('div', {class: 'plus-kits'},
          kit('compass', tr('Which field fits me?', 'איזה תחום מתאים לי?'), tr('A short questionnaire', 'שאלון קצר'), 'fieldquiz'),
          kit('signpost', tr('Compare study paths', 'השוואת מסלולים'), tr('Degree, practical engineer, mechina…', 'תואר, הנדסאי, מכינה…'), 'studypaths'),
          kit('cap', tr('Scholarships', 'מלגות'), tr('What fits you + closing dates', 'מה מתאים לך + מועדי סגירה'), 'scholarships'),
          kit('pencil', tr('Psychometric planner', 'מתכנן פסיכומטרי'), tr('A dated plan to test day', 'תוכנית עם תאריכים עד המבחן'), 'psychometric')),
        hebrewNote(), disclaimer(), ...cards.map(rightCard),
        dep ? section(tr('Paying with the deposit', 'מימון מהפיקדון'), h('p', {}, tr('The personal deposit can be used for studies, training and psychometric prep.', 'את הפיקדון האישי אפשר לממש ללימודים, הכשרה מקצועית והכנה לפסיכומטרי.')), btn(tr('Deposit details', 'פרטי הפיקדון'), () => showPage('money'), 'plus-link')) : null,
        h('div', {class: 'plus-row'}, askButton('study', tr('Help me compare study options that fit me.', 'תעזור לי להשוות אפשרויות לימוד שמתאימות לי.')),
          h('a', {class: 'plus-btn', href: journeyUrl('education')}, tr('My study plans', 'תוכניות הלימוד שלי'))));
    },
    travel() {
      const T = KB.data && KB.data.travel;
      const kit = (ill, title, sub, id) => PAGES[id] ? h('button', {type: 'button', class: 'plus-kit', onclick: () => showPage(id)}, illu(ill, 46), h('b', {}, title), h('small', {}, sub)) : null;
      return h('div', {}, h('h1', {class: 'plus-title'}, tr('Travel', 'טיולים ונסיעות')), hebrewNote(),
        h('p', {class: 'plus-pill'}, tr('A trip is paid from the discharge grant — the personal deposit can\'t fund travel abroad.', 'טיול משולם ממענק השחרור — הפיקדון האישי לא מממן נסיעות לחו"ל.')),
        h('div', {class: 'plus-kits'},
          kit('banknote', tr('Grant planner', 'מתכנן מענק'), tr('Set the trip amount, keep a cushion', 'לקבוע סכום לטיול ולהשאיר כרית'), 'grantplan'),
          kit('shield', tr('Which insurance?', 'איזה ביטוח?'), tr('Travel cover, extreme sports, rescue', 'ביטוח נסיעות, ספורט אתגרי, חילוץ'), 'insurance'),
          kit('calc', tr('After you\'re back', 'אחרי שחוזרים'), tr('A monthly budget for the return', 'תקציב חודשי לחזרה'), 'budgetplan')),
        section(tr('Funding', 'מימון'), h('p', {}, T.funding)),
        section(tr('Budget and preparation', 'תקציב והכנה'), list(T.budget_tips)),
        section(tr('Common destinations', 'יעדים נפוצים'), h('p', {}, T.common_destinations.join(', '))),
        section(tr('Safety', 'בטיחות'), h('p', {}, T.safety)),
        disclaimer(),
        h('div', {class: 'plus-row'}, askButton('travel', tr('Help me plan a trip budget alongside my other plans.', 'תעזור לי לתכנן תקציב לטיול לצד התוכניות האחרות שלי.')),
          btn(tr('Save "check travel insurance"', 'לשמור "לבדוק ביטוח נסיעות"'), () => saveAction(tr('Check travel insurance (incl. extreme sports and rescue)', 'לבדוק ביטוח נסיעות (כולל ספורט אתגרי וחילוץ)'), ''), 'plus-link')));
    },
    family() {
      const F = KB.GUIDES.family;
      return h('div', {}, h('h1', {class: 'plus-title'}, tr('Relationships & family', 'מערכות יחסים ומשפחה')), hebrewNote(),
        h('p', {class: 'plus-soft plus-pill'}, F.intro), section(tr('Things that often help', 'דברים שלרוב עוזרים'), list(F.points)),
        h('div', {class: 'plus-row'}, askButton('family'), btn(tr('Human help', 'עזרה אנושית'), () => showPage('distress'), 'plus-link')));
    },
    onboarding() { return onboardingForm(); },
    help() { return helpPage(); }
  };

  /* Summary cards (reference layout): amount + "last updated" for the four main money rights */
  function rightsSummary() {
    if (!KB || !KB.data) return null;
    const wrap = h('div', {class: 'plus-sum-wrap'});
    // Personal inputs: every amount below is calculated from these (saved on this device).
    const svc = serviceSelect('plusSumService', P.service);
    const gen = genderSelect('plusSumGender');
    let profMonths = ''; try { const dv = window.TCProfile && window.TCProfile.derived(); if (dv && dv.monthsServed > 0 && dv.monthsServed <= 60) profMonths = dv.monthsServed; } catch (_) {}
    if (profMonths && P.monthsServed !== profMonths && !P.monthsManual) { P.monthsServed = profMonths; store(); }
    const months = h('input', {type: 'number', id: 'plusSumMonths', min: '1', max: '60', inputmode: 'numeric', value: P.monthsServed || profMonths || '', placeholder: tr('e.g. 32', 'למשל 32'), 'aria-label': tr('Months of service', 'חודשי שירות')});
    const form = h('div', {class: 'plus-sum-form'},
      h('strong', {}, tr('Calculate for me', 'חישוב בשבילי')),
      h('div', {class: 'plus-sum-fields'},
        h('label', {}, h('span', {}, tr('Service type', 'סוג שירות')), svc),
        profMonths && !P.monthsManual
          ? h('div', {class: 'plus-sum-known'}, h('span', {}, tr('Months served (from your dates)', 'חודשי שירות (לפי התאריכים שמילאת)')), h('b', {}, String(profMonths)),
              btn(tr('Correct', 'לתקן'), e => { const lab = e.currentTarget.parentNode; lab.replaceWith(h('label', {}, h('span', {}, tr('Months served', 'כמה חודשים שירתת?')), months)); P.monthsManual = true; store(); months.focus(); }, 'plus-link'))
          : h('label', {}, h('span', {}, tr('Months served', 'כמה חודשים שירתת?')), months),
        // the address chosen at sign-up already says this; the field shows only when it is unknown
        P.gender ? null : h('label', {}, h('span', {}, tr('Soldier', 'חייל / חיילת')), gen)));
    const cards = h('div', {class: 'plus-sum'});
    const note = h('p', {class: 'plus-muted plus-sum-note'});
    const noteExtra = h('div');
    const paint = () => {
      const r = KB.data.rights_and_benefits, m = Number(months.value);
      const e = KB.estimate(svc.value, m, P.gender) || {};
      const valid = Number.isInteger(m) && m > 0 && m <= 60;
      const asOf = tr('Last updated: ', 'עודכן לאחרונה: ') + asOfLabel(KB.data.metadata.amounts_as_of || KB.data.metadata.last_updated);
      const perMonth = tr(' / month served', ' לחודש שירות');
      const taxZero = e.taxMonthly && !e.taxMonthly[0] && !e.taxMonthly[1];
      const tax = e.taxMonthly ? (e.taxMonthly[0] === e.taxMonthly[1] ? money(e.taxMonthly[0]) : money(e.taxMonthly[0]) + '–' + money(e.taxMonthly[1])) + tr(' / month', ' לחודש')
        : tr('up to ', 'עד ') + money(2 * (r.tax_credit_points.point_value_2026_monthly || 0)) + tr(' / month', ' לחודש');
      const items = [
        {icon: 'gift', title: r.discharge_grant.name_he, amount: valid ? (e.grant ? '≈ ' + money(e.grant) : tr('Needs 12+ months', 'דרושים 12 חודשים ומעלה')) : money(e.grantRate) + perMonth, target: 'discharge_grant'},
        {icon: 'coins', title: r.personal_deposit.name_he, amount: valid ? (e.deposit ? '≈ ' + money(e.deposit) : tr('Needs 12+ months', 'דרושים 12 חודשים ומעלה')) : money(e.depositRate) + perMonth, target: 'personal_deposit'},
        // Under 12 months (and not a medical discharge) means 0 points — explain it instead of a bare "0", like the grant/deposit tiles. Full rule + official leaflet are in the tax detail this tile opens.
        {icon: 'star', title: tr('Tax credit points', 'נקודות זיכוי'), amount: valid && taxZero ? tr('Needs 12+ months', 'דרושים 12 חודשים ומעלה') : tax, target: 'tax_credit_points'},
        {icon: 'briefcase', title: tr('Preferred work', 'עבודה מועדפת'), amount: money(r.preferred_work_grant.amount_2026_number || 0) + tr(' if you work in an approved sector', ' בעבודה בענף מאושר'), target: 'preferred_work_grant'}
      ];
      cards.replaceChildren(...items.map(it => h('button', {type: 'button', class: 'plus-sum-card', onclick: () => { const el = document.querySelector('[data-right="' + it.target + '"]'); if (el) { if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({behavior: 'smooth', block: 'start'}); } }},
        h('span', {class: 'plus-sum-ico'}, icon(it.icon)),
        h('span', {class: 'plus-sum-text'}, h('strong', {class: 'plus-sum-title'}, it.title), h('span', {class: 'plus-sum-amount'}, ...sumAmount(it.amount)), h('small', {}, asOf, icon('refresh', 'plus-sum-ref')), h('small', {class: 'plus-sum-go'}, tr('Full details ↓', 'לפרטים המלאים ↓'))))));
      const en2 = valid ? estimateNote(e) : null; noteExtra.replaceChildren(...(en2 ? [en2] : []));
      note.textContent = valid ? tr('This is an estimate for ' + m + ' months of service. Your exact amount is in your personal area.', 'זו הערכה לפי ' + m + ' חודשי שירות. הסכום המדויק מופיע באזור האישי.')
        : (() => { const r = fullServiceRange(); return r ? tr('Until you add your months: by a full service it is about ' + money(r.lo) + (r.hi !== r.lo ? '–' + money(r.hi) : '') + ' grant and deposit together. Add your months above for your own amount.', 'עד שמוסיפים את החודשים: לפי שירות מלא זה בערך ' + money(r.lo) + (r.hi !== r.lo ? '–' + money(r.hi) : '') + ' מענק ופיקדון יחד. הצעד הבא: להוסיף למעלה כמה חודשים שירתת, ויוצג הסכום שלך.')
          : tr('Enter your months of service to see your own amounts.', 'להזין כמה חודשים שירתת כדי לראות את הסכומים שלך.'); })();
    };
    const persist = () => {
      const m = Number(months.value);
      P.service = svc.value; if (gen.isConnected || gen.value) P.gender = gen.value || P.gender; P.monthsServed = Number.isInteger(m) && m > 0 && m <= 60 ? m : ''; store();
    };
    // Re-render the whole page so every amount below (the rights cards) recomputes
    // from the same saved inputs — no stale numbers left from a previous calculation.
    const rerender = () => { const cur = pageStack[pageStack.length - 1]; if (cur && !page.hidden) showPage(cur, false); else paint(); };
    svc.addEventListener('change', () => { persist(); rerender(); });
    gen.addEventListener('change', () => { persist(); rerender(); });
    months.addEventListener('input', () => { persist(); paint(); });
    months.addEventListener('change', rerender);
    paint();
    wrap.append(form, note, noteExtra, cards);
    const w = (KB.data.important_warnings || [])[0];
    if (w) wrap.append(h('div', {class: 'plus-know', role: 'note'}, h('div', {class: 'plus-know-head'}, h('strong', {}, tr('Good to know', 'חשוב לדעת')), icon('warn', 'plus-know-ico')),
      h('p', {}, w), (() => {
        const more = h('ul', {class: 'plus-list', hidden: true}, (KB.data.important_warnings || []).slice(1).map(x => h('li', {}, x)));
        const b = btn(tr('More information', 'למידע נוסף'), () => { more.hidden = !more.hidden; b.textContent = more.hidden ? tr('More information', 'למידע נוסף') : tr('Show less', 'להסתיר'); b.setAttribute('aria-expanded', String(!more.hidden)); }, 'plus-know-more');
        b.setAttribute('aria-expanded', 'false');
        return h('div', {}, more, b);
      })()));
    return wrap;
  }
  function calculator() {
    const out = h('div', {'aria-live': 'polite'});
    const svc = serviceSelect('plusCalcService', P.service);
    const gen = genderSelect('plusCalcGender');
    const months = h('input', {type: 'number', id: 'plusCalcMonths', min: '1', max: '60', inputmode: 'numeric', value: P.monthsServed || '', placeholder: tr('e.g. 32', 'למשל 32'), 'aria-label': tr('Months of service', 'חודשי שירות')});
    const draw = () => out.replaceChildren(estimateBlock(svc.value, months.value) || h('p', {class: 'plus-muted'}, tr('Choose a service type.', 'לבחור סוג שירות.')));
    gen.addEventListener('change', () => { P.gender = gen.value; store(); draw(); });
    svc.addEventListener('change', draw); months.addEventListener('input', draw); draw();
    return section(tr('Calculator, grant, deposit and tax points', 'מחשבון, מענק, פיקדון ונקודות זיכוי'),
      h('div', {class: 'plus-calc'}, h('label', {class: 'plus-field'}, h('span', {}, tr('Service type', 'סוג שירות')), svc), h('label', {class: 'plus-field'}, h('span', {}, tr('Months of service', 'חודשי שירות')), months), h('label', {class: 'plus-field'}, h('span', {}, tr('Soldier', 'חייל / חיילת')), gen)), out);
  }
  function moodTrend() {
    const last = P.moods.slice(-14);
    if (last.length < 2) return h('p', {class: 'plus-muted'}, tr('Your trend appears after a few check-ins.', 'המגמה תופיע אחרי כמה בדיקות.'));
    const bars = h('div', {class: 'plus-trend', role: 'img', 'aria-label': tr('Mood over the last check-ins: ', 'מצב הרוח בבדיקות האחרונות: ') + last.map(m => m.v).join(', ')},
      last.map(m => h('span', {style: 'height:' + (m.v * 18) + 'px', title: m.d + ': ' + m.v})));
    // this week vs. the week before, in plain words (no scores, no judgement)
    const dayN = d => Math.floor(new Date(d + 'T12:00:00').getTime() / 864e5), today = Math.floor(Date.now() / 864e5);
    const avg = arr => arr.length ? arr.reduce((x, m) => x + m.v, 0) / arr.length : null;
    const wk = avg(P.moods.filter(m => today - dayN(m.d) < 7)), prev = avg(P.moods.filter(m => today - dayN(m.d) >= 7 && today - dayN(m.d) < 14));
    let line = null;
    if (wk != null && prev != null) line = h('p', {class: 'plus-soft'}, wk - prev >= 0.5 ? tr('This week has been a bit better than last week.', 'השבוע היה קצת יותר טוב מהשבוע שעבר.') : prev - wk >= 0.5 ? tr('This week has been heavier than last week — be gentle with yourself.', 'השבוע היה כבד יותר מהשבוע שעבר — תהיה עדין עם עצמך.') : tr('This week has been about the same as last week.', 'השבוע היה בערך כמו השבוע שעבר.'));
    // the person's own notes from good days — what tends to help them
    const good = P.moods.filter(m => m.v >= 4 && m.note).slice(-3).reverse();
    const goodBox = good.length ? h('div', {class: 'plus-card plus-soft mood-good'}, h('b', {}, tr('On your good days, you wrote:', 'בימים הטובים כתבת:')), h('ul', {class: 'plus-list'}, good.map(m => h('li', {}, m.note)))) : null;
    return h('div', {}, bars, line, goodBox);
  }
  function humanHelpSection() {
    const TS = window.TCSupport, lang = he() ? 'he' : 'en';
    const rows = [];
    if (TS) {
      TS.lines.forEach(l => rows.push(h('li', {}, h('strong', {}, TS.name(l, lang)), ', ',
        h('a', {href: TS.href(l.tel), class: 'plus-tel', 'data-no-track': ''}, TS.num(l.tel)), h('br'), h('small', {}, TS.note(l, lang)))));
      const R = TS.rehab;
      rows.push(h('li', {}, h('strong', {}, lang === 'he' ? R.he : R.en), h('br'), h('small', {}, lang === 'he' ? R.noteHe : R.noteEn), h('br'),
        h('a', {href: R.fastUrl, target: '_blank', rel: 'noopener', class: 'plus-tel', 'data-no-track': ''}, (lang === 'he' ? R.fastHe : R.fastEn) + ' ↗'), ' · ',
        h('a', {href: R.url, target: '_blank', rel: 'noopener', class: 'plus-tel', 'data-no-track': ''}, tr('Division site', 'לאתר האגף') + ' ↗')));
    }
    // other kinds of help (no phone number): Amit program, youth centres
    (KB.GUIDES.humanHelp || []).filter(x => !x.tel && !/שיקום|Rehabilitation/.test(x.name)).forEach(x => rows.push(h('li', {}, h('strong', {}, x.name), ', ', x.contact, h('br'), h('small', {}, x.note))));
    return section(tr('Talk to a person', 'לדבר עם אדם'), h('ul', {class: 'plus-help-list'}, rows));
  }
  function interviewSection() {
    const I = KB.GUIDES.interview;
    return section(tr('How to talk about your service in an interview', 'איך לדבר על השירות בראיון עבודה'), h('p', {}, I.intro), list(I.tips),
      ...I.examples.map(x => h('details', {class: 'plus-details'}, h('summary', {}, '"' + x.q + '"'), h('p', {}, x.a))),
      askButton('applications', tr('Help me practice a job interview answer about my service.', 'תתרגל איתי תשובה לראיון עבודה על השירות שלי.')));
  }
  function decisionTree() {
    const D = KB.data && KB.data.practical_guides && KB.data.practical_guides.decision_tree; if (!D) return null;
    const labels = {not_sure: tr("I'm not sure", gword('אני לא בטוח','אני לא בטוחה','אני לא בטוח/ה')), want_studies: tr('I want to study', 'אני רוצה ללמוד'), want_work: tr('I want to work', 'אני רוצה לעבוד'), want_travel: tr('I want to travel', 'אני רוצה לטייל'), feel_stuck: tr('I feel stuck', gword('אני מרגיש תקוע','אני מרגישה תקועה','אני מרגיש/ה תקוע/ה'))};
    const out = h('p', {class: 'plus-soft plus-pill', hidden: true, 'aria-live': 'polite'});
    return section(tr('Not sure where to start?', gword('לא בטוח מאיפה להתחיל?','לא בטוחה מאיפה להתחיל?','לא בטוח/ה מאיפה להתחיל?')), h('div', {class: 'plus-row'}, Object.keys(D).map(k => btn(labels[k] || k, () => { out.hidden = false; out.textContent = D[k]; }, 'plus-btn'))), out);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast(tr('Copied ✓', 'הועתק ✓')); }
    catch (_) { toast(tr('Copy is unavailable here.', 'העתקה אינה זמינה כאן.')); }
  }

  /* ---------------- onboarding (first visit only, all skippable) ---------------- */
  // Welcome wizard (27 Nov 2026): one friendly question per screen, big illustrated choices, skip anytime.
  function onboardingForm() {
    // Is this the first-run welcome wizard (not "Edit my details")? Only the first run arms the one-time guided tour.
    const firstRunWizard = !P.onboarded;
    const D = {name: P.name || '', notYet: !!P.notDischarged, month: P.dischargeMonth || '', service: P.service || '', gender: P.gender || '', months: P.monthsServed || '', lone: !!P.lone, reservist: !!P.reservist, pressing: P.pressing || ''};
    let step = 0;
    const STEPS = 4;
    const wrap = h('div', {class: 'plus-onboarding plus-wiz'});
    const choice = (group, value, label, ill, sub) => {
      const on = D[group] === value;
      return h('button', {type: 'button', class: 'plus-wiz-choice' + (on ? ' is-on' : ''), 'aria-pressed': String(on), 'data-value': value, onclick: () => { D[group] = on ? '' : value; paint(); }},
        ill ? illu(ill, 46, 'plus-wiz-ill') : null, h('strong', {}, label), sub ? h('small', {}, sub) : null);
    };
    const chip = (key, label) => h('button', {type: 'button', class: 'plus-wiz-chip' + (D[key] ? ' is-on' : ''), 'aria-pressed': String(!!D[key]), onclick: () => { D[key] = !D[key]; paint(); }}, (D[key] ? '✓ ' : '') + label);
    const dots = () => h('div', {class: 'plus-wiz-prog'}, h('b', {}, String(step + 1).padStart(2, '0') + ' / ' + String(STEPS).padStart(2, '0')), h('div', {class: 'plus-wiz-dots', 'aria-label': tr('Step ' + (step + 1) + ' of ' + STEPS, 'שלב ' + (step + 1) + ' מתוך ' + STEPS)}, Array.from({length: STEPS}, (_, k) => h('i', {class: k === step ? 'on' : k < step ? 'done' : ''}))));
    const nav = (nextLabel) => h('div', {class: 'plus-wiz-nav'},
      step > 0 ? btn(tr('Back', 'חזרה'), () => { step--; paint(); }, 'plus-wiz-back') : h('span'),
      h('button', {type: 'button', class: 'plus-btn primary plus-wiz-next', onclick: () => { if (step < STEPS - 1) { step++; paint(); } else finish(); }}, nextLabel || tr('Next', 'הבא')));
    function screen() {
      if (step === 0) {
        const name = h('input', {type: 'text', id: 'plusName', maxlength: '30', autocomplete: 'given-name', value: D.name, placeholder: tr('Your first name (optional)', 'השם הפרטי שלך (לא חובה)'), 'aria-label': tr('First name', 'שם פרטי')});
        name.addEventListener('input', () => { D.name = name.value.trim(); greet.textContent = D.name ? tr('Nice to meet you, ' + D.name + '!', 'נעים להכיר, ' + D.name + '!') : ''; });
        name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); step++; paint(); } });
        const greet = h('p', {class: 'plus-wiz-greet', 'aria-live': 'polite'}, D.name ? tr('Nice to meet you, ' + D.name + '!', 'נעים להכיר, ' + D.name + '!') : '');
        const sun = h('div', {class: 'plus-wiz-sun', 'aria-hidden': 'true'}); sun.innerHTML = '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMax meet"><defs><linearGradient id="wzS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC36B"/><stop offset="1" stop-color="#FF7A4D"/></linearGradient><radialGradient id="wzG"><stop offset="0" stop-color="#FFC36B" stop-opacity=".55"/><stop offset="1" stop-color="#FFC36B" stop-opacity="0"/></radialGradient><clipPath id="wzC"><rect width="320" height="118"/></clipPath></defs><circle class="wz-glow" cx="222" cy="52" r="70" fill="url(#wzG)"/><g clip-path="url(#wzC)"><circle class="wz-sun" cx="222" cy="50" r="22" fill="url(#wzS)"/></g><path d="M0 118 72 64l30 26 38-46 52 52 26-22 102 44Z" fill="#2F5A46"/><path d="M140 44l-14 18 8-4 6 6 6-6 8 3" fill="none" stroke="#F5F1E9" stroke-width="2.2" stroke-linejoin="round"/><path d="M0 118h320" stroke="#1B3529" stroke-width="3"/></svg>';
        const lang = S.lang === 'he' ? 'he' : 'en';
        // Editing existing details: a short form, no discharge blessing or welcome.
        if (P.onboarded) {
          return [
            h('h1', {class: 'plus-wiz-title'}, tr('Edit your details', 'עריכת פרטים')),
            h('p', {class: 'plus-wiz-sub'}, tr('Change anything you like. Everything else stays as it is.', 'אפשר לשנות כל דבר. כל השאר יישאר כפי שהוא.')),
            h('label', {class: 'plus-wiz-label', for: 'plusName'}, tr('What should I call you?', 'איך לקרוא לך?')), name, greet,
            nav(tr('Next', 'הבא'))];
        }
        return [sun,
          h('h1', {class: 'plus-wiz-title plus-wiz-display'}, tr('Thank you for your service. Truly.', 'תודה על השירות. באמת.')),
          h('p', {class: 'plus-wiz-sub'}, tr('On behalf of everyone your service protected, here and everywhere: thank you. What you gave in these years is not something to take for granted.', 'בשם כל מי שהשירות שלך שמר עליו, כאן ובכל מקום: תודה. מה שנתת בשנים האלה לא מובן מאליו.')),
          h('a', {class: 'plus-wiz-note plus-wiz-note-link', href: './skills-business.html?lang=' + lang},
            illu('award', 34, 'plus-wiz-note-ill'),
            h('span', {}, h('b', {}, tr('The army taught you more than you think', 'הצבא לימד אותך יותר ממה שנדמה')),
              h('small', {}, tr('Responsibility, working under pressure, leading people, solving problems: employers and colleges look for exactly this.', 'אחריות, עבודה תחת לחץ, הובלת אנשים, פתרון בעיות: מעסיקים ומוסדות לימוד מחפשים בדיוק את זה.')),
              h('em', {}, tr('See which skills you have', 'לראות אילו כישורים יש לך')))),
          h('div', {class: 'plus-wiz-note'}, illu('users', 34, 'plus-wiz-note-ill'),
            h('span', {}, h('b', {}, tr('A few details help tailor the app to you', 'כמה פרטים יעזרו להתאים לך את האפליקציה')),
              h('small', {}, tr('They make the CV, interview practice and suggestions fit you, and they stay on your phone. You don\'t need everything now: start small and add more whenever you like.', 'הם יתאימו לך את קורות החיים, את ההכנה לראיון ואת ההמלצות, ונשארים אצלך בטלפון. לא צריך הכול עכשיו: מתחילים במעט ומוסיפים מתי שנוח.')))),
          h('p', {class: 'plus-wiz-congrats'}, tr('Congratulations on finishing your service. This is the start of something good.', 'מזל טוב על השחרור. זו התחלה של משהו טוב.')),
          h('label', {class: 'plus-wiz-label', for: 'plusName'}, tr('What should I call you?', 'איך לקרוא לך?')), name, greet,
          h('ul', {class: 'plus-wiz-trust'}, h('li', {}, tr('Stays on your phone', 'נשמר רק אצלך בטלפון')), h('li', {}, tr('About a minute', 'בערך דקה')), h('li', {}, tr('Skip anything', 'אפשר לדלג על הכול'))),
          nav(tr('Let\'s start', 'יאללה, מתחילים'))];
      }
      if (step === 1) {
        const month = h('input', {type: 'month', id: 'plusDischarge', value: D.month, max: todayStr().slice(0, 7), 'aria-label': tr('Discharge month', 'חודש השחרור'), disabled: D.notYet || undefined});
        month.addEventListener('change', () => { D.month = month.value; });
        return [h('h1', {class: 'plus-wiz-title'}, tr('When were you discharged?', 'מתי השתחררת?')),
          h('p', {class: 'plus-wiz-sub'}, tr('So I can remind you of the right dates.', 'כדי שאוכל להזכיר לך את המועדים הנכונים.')),
          month, h('div', {class: 'plus-wiz-chips'}, chip('notYet', tr('Not discharged yet', 'עוד לא השתחררתי'))), nav()];
      }
      if (step === 2) {
        const months = h('input', {type: 'number', id: 'plusMonths', min: '1', max: '60', inputmode: 'numeric', value: D.months, placeholder: tr('e.g. 32', 'למשל 32'), 'aria-label': tr('Months of service', 'חודשי שירות')});
        months.addEventListener('input', () => { D.months = months.value; });
        const step2 = d => () => { const v = Math.min(60, Math.max(1, (Number(months.value) || 0) + d)); months.value = v; D.months = v; };
        return [h('h1', {class: 'plus-wiz-title'}, tr('What kind of service did you do?', 'איזה סוג שירות עשית?')), h('p', {class: 'plus-wiz-sub'}, tr('Pick the type written on your service certificate. It changes how much you get in grants and rights. Not sure? Pick the closest and fix it later.', 'בוחרים לפי הסוג שרשום באישור השירות שלך. זה משנה כמה מענקים וזכויות מגיעים לך. לא בטוחים? בוחרים את הכי קרוב ומתקנים אחר כך.')),
          h('div', {class: 'plus-wiz-grid'}, choice('service', 'combat', tr('Combat', 'לוחם/ת'), 'shield'), choice('service', 'support', tr('Combat support (officially recognised)', 'תומך/ת לחימה (מוכר רשמית)'), 'briefcase'),
            choice('service', 'other', tr('Other role (not combat)', 'תפקיד אחר (לא קרבי)'), 'house'), choice('service', 'national', tr('National service', 'שירות לאומי'), 'users')),
          h('div', {class: 'plus-wiz-chips'}, h('button', {type: 'button', class: 'plus-wiz-chip' + (D.service === 'civ_mid' ? ' is-on' : ''), onclick: () => { D.service = 'civ_mid'; paint(); }}, tr('Civilian service – intermediate track', 'שירות אזרחי – מסלול ביניים')),
            h('button', {type: 'button', class: 'plus-wiz-chip' + (D.service === 'civ_split' ? ' is-on' : ''), onclick: () => { D.service = 'civ_split'; paint(); }}, tr('Civilian service – split track', 'שירות אזרחי – מסלול מפוצל'))),
          h('div', {class: 'plus-wiz-row'}, h('span', {class: 'plus-wiz-label'}, tr('I am a', 'אני')),
            h('div', {class: 'plus-wiz-seg'}, ['m', 'f'].map(g => h('button', {type: 'button', class: D.gender === g ? 'is-on' : '', 'aria-pressed': String(D.gender === g), onclick: () => { D.gender = g; paint(); }}, g === 'm' ? tr('male soldier', 'חייל') : tr('female soldier', 'חיילת'))))),
          h('div', {class: 'plus-wiz-row'}, h('span', {class: 'plus-wiz-label'}, tr('Months served (roughly; 32 = 2 years 8 months)', 'כמה חודשים שירתת? (בערך; 32 = שנתיים ושמונה חודשים)')),
            h('div', {class: 'plus-wiz-stepper'}, btn('−', step2(-1), 'plus-wiz-pm'), months, btn('+', step2(1), 'plus-wiz-pm'))),
          h('div', {class: 'plus-wiz-chips'}, chip('lone', tr('I was a lone soldier', gword('הייתי חייל בודד','הייתי חיילת בודדה','הייתי חייל/ת בודד/ה'))), chip('reservist', tr('I serve in the reserves', gword('אני משרת במילואים','אני משרתת במילואים','אני משרת/ת במילואים')))),
          h('p', {class: 'plus-wiz-sub'}, tr('Tap only what applies to you — you can skip it.', 'מסמנים רק מה שנכון לגביך — אפשר גם לדלג.')), nav()];
      }
      return [h('h1', {class: 'plus-wiz-title'}, tr('What would help you most right now?', 'מה הכי יעזור לך עכשיו?')), h('p', {class: 'plus-wiz-sub'}, tr('Pick one — the home screen will start with it. You can change it anytime.', 'בוחרים נושא אחד — מסך הבית יתחיל ממנו. אפשר לשנות מתי שרוצים.')),
        h('div', {class: 'plus-wiz-grid'}, choice('pressing', 'money', tr('Money', 'כסף'), 'piggy'), choice('pressing', 'rights', tr('My rights', 'מגיע לי'), 'wallet'),
          choice('pressing', 'work', tr('Work', 'עבודה'), 'briefcase'), choice('pressing', 'studies', tr('Studies', 'לימודים'), 'cap'),
          choice('pressing', 'feelings', tr('How I feel', gword(gword('איך אני מרגיש', 'איך אני מרגישה', 'איך ההרגשה שלי'),'איך אני מרגישה','איך אני מרגיש/ה')), 'heart'), choice('pressing', 'unsure', tr('Not sure yet', gword('עוד לא יודע','עוד לא יודעת','עוד לא יודע/ת')), 'compass')),
        nav(tr('Done, let\'s go', 'סיימתי, יאללה'))];
    }
    let wizLastStep = -1, wizKeepY = 0;
    function paint() {
      ST('onb', 'step' + (step + 1), {once: true});
      { const sc0 = wrap.closest('.plus-page, .plus-sheet, main'); wizKeepY = sc0 ? sc0.scrollTop : (window.scrollY || 0); }
      wrap.replaceChildren(
        h('div', {class: 'plus-wiz-top'}, dots(), btn(tr('Skip', 'דילוג'), skip, 'plus-skip')),
        h('div', {class: 'plus-wiz-body', 'data-step': String(step)}, ...screen()));
      const first = wrap.querySelector('.plus-wiz-body input:not([disabled]), .plus-wiz-body .plus-wiz-choice');
      if (first && step > 0 && wizLastStep !== step && matchMedia('(pointer: fine)').matches) first.focus({preventScroll: true});
      // Each step opens from the top so its title and "step X of Y" are visible, not mid-scroll.
      // A choice/chip tap re-paints the same step: keep the scroll exactly where it was. Only a new step opens from the top.
      const sc = wrap.closest('.plus-page, .plus-sheet, main');
      if (wizLastStep === step) { if (sc) sc.scrollTop = wizKeepY; else window.scrollTo(0, wizKeepY); }
      else requestAnimationFrame(() => { try { if (sc) sc.scrollTop = 0; else window.scrollTo(0, 0); } catch (_) {} });
      wizLastStep = step;
    }
    function skip() { ST('onb', 'skip'); if (!P.onboarded && !S.started) P.seenVersion = VERSION; P.onboarded = true; if (D.name) P.name = D.name; store(); if (firstRunWizard) wizardJustFinished = true; goHome(); }
    function finish() {
      ST('onb', 'done');
      P.name = (D.name || '').slice(0, 30);
      P.notDischarged = D.notYet;
      P.dischargeMonth = D.notYet ? '' : (/^\d{4}-\d{2}$/.test(D.month) ? D.month : '');
      P.service = D.service; P.pressing = D.pressing; P.gender = D.gender || P.gender || '';
      P.lone = D.lone; P.reservist = D.reservist;
      const ms = Number(D.months); P.monthsServed = Number.isInteger(ms) && ms > 0 && ms <= 60 ? ms : '';
      if (!P.onboarded && !S.started) P.seenVersion = VERSION;
      P.onboarded = true; store();
      try { S.profile.background = {...(S.profile.background || {}), serviceType: P.service, reserve: P.reservist || !!(S.profile.background || {}).reserve}; save(); } catch (_) {}
      toast(P.name ? tr('Great, ' + P.name + ' ✓', 'מעולה, ' + P.name + ' ✓') : tr('Saved ✓', 'נשמר ✓'));
      // Always land on the home screen after onboarding, whatever the interest choice was.
      // The choice is still saved (P.pressing) and used to tailor suggestions on the home screen.
      pageStack = [];
      // Arm the one-time guided tour: it runs once, when Home is next shown and settled.
      if (firstRunWizard) wizardJustFinished = true;
      goHome();
    }
    paint();
    return wrap;
  }

  /* ---------------- help & settings ---------------- */
  function helpPage() {
    const wrap = h('div', {}, h('h1', {class: 'plus-title'}, tr('Settings', 'הגדרות')));
    // My details first — what most people come here for
    put(wrap, section(tr('My details', 'הפרטים שלי'), personalBanner(), h('div', {class: 'plus-row'}, btn(tr('Edit my details', 'עריכת הפרטים שלי'), () => showPage('onboarding'), 'plus-btn'),
      PAGES.guided ? btn(tr('Change my answers to the guidance', 'לשנות את התשובות בהכוונה'), () => showPage('guided'), 'plus-link') : null)));
    // Display
    const sel = (id, value, opts, onchange) => { const s = h('select', {id, onchange}); opts.forEach(([v, l]) => s.append(h('option', {value: v, selected: v === value || undefined}, l))); return s; };
    put(wrap, section(tr('Display', 'תצוגה'),
      h('label', {class: 'plus-field'}, h('span', {}, tr('Theme', 'מצב תצוגה')), sel('plusTheme', P.theme === 'dark' ? 'dark' : 'light', [['light', tr('Light', 'בהיר')], ['dark', tr('Dark', 'כהה')]], e => { P.theme = e.target.value; store(); applyDisplay(); })),
      h('label', {class: 'plus-field'}, h('span', {}, tr('Text size', 'גודל טקסט')), sel('plusText', P.textSize, [['normal', tr('Normal', 'רגיל')], ['large', tr('Large', 'גדול')], ['xl', tr('Extra large', 'גדול מאוד')]], e => { P.textSize = e.target.value; store(); applyDisplay(); })),
      h('label', {class: 'plus-choice'}, h('input', {type: 'checkbox', checked: P.highContrast || undefined, onchange: e => { P.highContrast = e.target.checked; store(); applyDisplay(); }}), h('span', {}, tr('High contrast', 'ניגודיות גבוהה'))),
      h('label', {class: 'plus-choice'}, h('input', {type: 'checkbox', checked: P.underlineLinks || undefined, onchange: e => { P.underlineLinks = e.target.checked; store(); applyDisplay(); }}), h('span', {}, tr('Underline links', 'הדגשת קישורים'))),
      h('label', {class: 'plus-choice'}, h('input', {type: 'checkbox', checked: P.reduceMotion || undefined, onchange: e => { P.reduceMotion = e.target.checked; store(); applyDisplay(); }}), h('span', {}, tr('Reduce animations', 'הפחתת אנימציות'))),
      h('label', {class: 'plus-choice'}, h('input', {type: 'checkbox', checked: P.infoOnly || undefined, onchange: e => { P.infoOnly = e.target.checked; store(); applyDisplay(); paintNav(); showPage('help', false); }}), h('span', {}, tr('Information only (no chat)', 'מצב "מידע בלבד" (בלי שיחה)'))),
      h('p', {}, h('a', {class: 'plus-btn', href: edition() === 'he' ? './index.html#home' : './indexH.html#home'}, edition() === 'he' ? 'English' : 'עברית'),
        ' ', h('small', {class: 'plus-muted'}, tr('Each language keeps its own conversations.', 'לכל שפה יש היסטוריית שיחות משלה.')))));
    // the encrypted backup and the phone app are settings, not tools (testers, Dec 2026)
    if (PAGES.backup || PAGES.install) put(wrap, section(tr('Backup and the app', 'גיבוי ואפליקציה'),
      h('div', {class: 'plus-row'}, PAGES.backup ? btn(tr('Encrypted backup', 'גיבוי מוצפן'), () => showPage('backup'), 'plus-btn') : null,
        PAGES.install ? btn(tr('App on my phone', 'אפליקציה בטלפון'), () => showPage('install'), 'plus-btn') : null)));
    // Privacy (short)
    put(wrap, section(tr('Privacy in short', 'פרטיות בקצרה'), list(he()
      ? ['הכול נשמר רק בדפדפן במכשיר הזה.', ...(window.MomentumStats && window.MomentumStats.enabled() ? ['ספירה אנונימית של שימוש נשלחת רק אם הסכמת, בלי שם, תוכן או מזהה.'] : []), 'הודעות נשלחות ל-AI חיצוני רק אחרי שאישרת, ואפשר לבטל בכל רגע.', 'פרטי המסע נשלחים ל-AI רק אם הפעלת זאת בהגדרות המסע.', 'אפשר לייצא, לגבות או למחוק הכול.']
      : ['Everything is saved only in this browser on this device.', ...(window.MomentumStats && window.MomentumStats.enabled() ? ['Anonymous usage counts are sent only if you agreed, with no name, content or identifier.'] : []), 'Messages go to an external AI only after you approve, and you can withdraw anytime.', 'Journey details are shared with the AI only if you turn that on in My plan.', 'You can export, back up or delete everything.']),
      h('div', {class: 'plus-row'}, window.MomentumAIConsent ? btn(tr('Manage AI consent', 'ניהול הסכמה ל-AI'), () => window.MomentumAIConsent.settings(S.lang), 'plus-btn') : null,
        window.MomentumStats && window.MomentumStats.enabled() ? btn(tr('Anonymous counting', 'ספירה אנונימית'), () => window.MomentumStats.settings(), 'plus-btn') : null,
        h('a', {class: 'plus-btn', href: journeyUrl('privacy')}, tr('Journey sharing & backup', 'שיתוף וגיבוי המסע')))));
    // Conversations
    if (!P.infoOnly && $('chatHistory')) put(wrap, section(tr('Past conversations', 'שיחות קודמות'), h('p', {class: 'plus-muted'}, tr('Search, open or delete a single conversation.', 'חיפוש, פתיחה או מחיקה של שיחה אחת.')),
      btn(tr('Open conversation history', 'לפתיחת היסטוריית השיחות'), () => { goChat(); $('chatHistory').open = true; }, 'plus-btn')));
    // Hidden topics
    if (P.hidden.length) put(wrap, section(tr('Topics I marked "not relevant"', 'נושאים שסימנתי "לא רלוונטי"'),
      h('ul', {class: 'plus-list'}, P.hidden.map(id => h('li', {}, hiddenLabel(id), ' ', btn(tr('Show again', 'להחזיר'), () => { P.hidden = P.hidden.filter(x => x !== id); store(); showPage('help', false); }, 'plus-link'))))));
    // What's new, invite
    // ("What's new" removed at the owner's request, 27 Nov 2026)
    // Help and getting to know the app
    put(wrap, section(tr('Help', 'עזרה'), distressBtn(), humanHelpSection(),
      $('btnHelp') ? btn(tr('More support options in the app', 'אפשרויות תמיכה נוספות באפליקציה'), () => { hidePage(); goChat(); $('btnHelp').click(); }, 'plus-link') : null));
    put(wrap, section(tr('Getting to know the app', 'להכיר את האפליקציה'),
      h('p', {class: 'plus-muted'}, tr('A short walk-through, five steps. Start it whenever you like.', 'סיור קצר של חמישה שלבים. אפשר להפעיל מתי שרוצים.')),
      btn(tr('Explain the app', 'הסבר על האפליקציה'), () => { Guide.startFull(); }, 'plus-btn')));
    put(wrap, section(tr('Invite a friend', 'להזמין חבר'), h('p', {class: 'plus-muted'}, tr('Shares only the app link, never your information.', 'משתף רק את הקישור לאפליקציה, אף פעם לא את המידע שלך.')),
      btn(tr('Share the app', 'שיתוף האפליקציה'), invite, 'plus-btn')));
    // Shared computer (brief P1-16): what is stored, a quick exit, and the one complete wipe below
    put(wrap, section(tr('Shared phone or computer?', 'מכשיר משותף?'),
      h('p', {class: 'plus-muted'}, tr('Everything here is saved in this browser and is not locked: anyone using the same browser profile can see it. On a shared device, delete everything when you finish, and remember files you downloaded stay in Downloads.', 'כל מה שכאן נשמר בדפדפן הזה ואינו נעול: מי שמשתמש באותו פרופיל דפדפן יכול לראות אותו. במכשיר משותף כדאי למחוק הכול בסיום, ולזכור שקבצים שהורדו נשארים בתיקיית ההורדות.')),
      h('div', {class: 'plus-row'}, btn(tr('Quick exit', 'יציאה מהירה'), quickExit, 'plus-btn'))));
    // Start over — a single, honest, complete wipe (device only)
    put(wrap, section(tr('Delete all my information', 'מחיקת כל המידע שלי'),
      h('p', {class: 'plus-muted'}, tr('Deletes everything saved on this device — your name, details, estimate, CV, strengths profile, skills, the discharge-guide checklist and all conversations. Cannot be undone. Use it if you are handing the device to someone else or want a clean start.', 'מוחק את כל מה ששמור במכשיר — השם, הפרטים, ההערכה, קורות החיים, פרופיל החוזקות, המיומנויות, הסימונים ברשימת המשימות וכל השיחות. אי אפשר לבטל. השתמשו בזה אם מעבירים את המכשיר למישהו אחר או רוצים להתחיל נקי.')),
      btn(tr('Delete everything and start over', 'למחוק הכול ולהתחיל מחדש'), eraseEverything, 'plus-btn danger')));
    return wrap;
  }
  function askConfirm(title, text, okLabel, danger, cancelLabel) {
    return new Promise(resolve => {
      const prev = document.activeElement;
      const close = v => { try { d.close(); } catch (_) {} d.remove(); try { prev && prev.focus({preventScroll: true}); } catch (_) {} resolve(v); };
      const cancel = h('button', {type: 'button', class: 'plus-btn', onclick: () => close(false)}, cancelLabel || tr('Cancel', 'ביטול'));
      const ok = h('button', {type: 'button', class: 'plus-btn ' + (danger ? 'danger' : 'primary'), onclick: () => close(true)}, okLabel);
      const d = h('dialog', {class: 'plus-confirm', dir: he() ? 'rtl' : 'ltr', 'aria-labelledby': 'plusConfirmT'},
        h('h2', {id: 'plusConfirmT'}, title), text ? h('p', {}, ...ltrNames(text)) : null, h('div', {class: 'plus-confirm-btns'}, cancel, ok));
      d.addEventListener('cancel', e => { e.preventDefault(); close(false); });
      document.body.append(d);
      try { d.showModal(); } catch (_) { d.setAttribute('open', ''); }
      cancel.focus({preventScroll: true});
    });
  }
  // A wipe that really wipes (brief P1-25 / P1-16): from the moment it is confirmed nothing in this tab
  // (or another open tab of the app) can write the old data back; caches go too; then a clean start.
  // bug #10: file names read left-to-right inside Hebrew text ("momentum-backup-*.json" was shown scrambled)
  function ltrNames(text) {
    if (typeof text !== 'string') return [text];
    return text.split(/((?:\u200e)?[*A-Za-z0-9._-]*\*?[A-Za-z0-9_-]*\.(?:txt|json|journey|ics|pdf)\b|\(PDF\))/).filter(x => x !== '').map(x => /\.(txt|json|journey|ics|pdf)$|^\(PDF\)$/.test(x) ? h('bdi', {dir: 'ltr'}, x.replace(/\u200e/g, '')) : x);
  }
  async function eraseEverything() {
    const files = tr('Files you downloaded earlier stay on the device: CV PDFs, momentum-recovery-code.txt, backups (momentum-backup-*.json, *.journey), my-steps.ics. Delete them from Downloads yourself.',
      'קבצים שכבר הורדו נשארים במכשיר: קורות חיים (PDF), momentum-recovery-code.txt, גיבויים (momentum-backup-*.json, ‎*.journey), my-steps.ics. כדאי למחוק אותם בעצמך מתיקיית ההורדות.');
    if (!(await askConfirm(tr('Delete everything?', 'למחוק הכול?'), tr('This removes your name, details, CV, strengths profile, skills, plans, mood check-ins and all conversations from this device. It cannot be undone. ', 'זה מוחק מהמכשיר את השם, הפרטים, קורות החיים, פרופיל החוזקות, הכישורים, התוכניות, בדיקות ההרגשה וכל השיחות. אי אפשר לבטל. ') + files, tr('Delete everything', 'למחוק הכול'), true))) return;
    // the encrypted online backup lives on the server, not on this device: say so and let the person choose (privacy review, Dec 2026)
    let online = false; try { const st = window.TCVault && window.TCVault.status(); online = !!(st && st.on && st.mode === 'server'); } catch (_) {}
    if (online && await askConfirm(tr('Delete the online backup too?', 'למחוק גם את הגיבוי באינטרנט?'), tr('Keeping it lets you restore everything on another phone with your password.', 'אם משאירים אותו, אפשר לשחזר הכול בטלפון אחר עם הסיסמה שלך.'), tr('Delete it too', 'למחוק גם אותו'), true, tr('Keep it', 'להשאיר אותו'))) {
      try { await Promise.race([window.TCVault.deleteRemote(), new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), 12000))]); }
      catch (_) { alert(tr('The online backup could not be deleted right now (no connection?). Nothing was deleted. Try again when you are online.', 'לא הצלחתי למחוק עכשיו את הגיבוי באינטרנט (אין חיבור?). לא נמחק כלום. אפשר לנסות שוב כשיש חיבור.')); return; }
    }
    wipeNow(true);
  }
  function wipeNow(broadcast) {
    window.__mpWiping = true;
    try { Storage.prototype.setItem = function () {}; } catch (_) {}            // block every late writer in this tab
    try { if (broadcast && 'BroadcastChannel' in window) { const bc = new BroadcastChannel('mp-wipe'); bc.postMessage('wipe'); bc.close(); } } catch (_) {}
    try { if (window.MomentumProfile && window.MomentumProfile.clear) window.MomentumProfile.clear(); } catch (_) {}
    try { if (window.TCProfile) { window.TCProfile.clearAll(); window.TCProfile._reset(); } } catch (_) {}
    try { localStorage.clear(); } catch (_) {}
    try { sessionStorage.clear(); } catch (_) {}
    const go = () => location.replace(edition() === 'he' ? './indexH.html' : './index.html');
    try { if (window.caches && caches.keys) { caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(go, go); setTimeout(go, 1500); return; } } catch (_) {}
    go();
  }
  try { if ('BroadcastChannel' in window) { const bc = new BroadcastChannel('mp-wipe'); bc.onmessage = e => { if (e.data === 'wipe' && !window.__mpWiping) { window.__mpWiping = true; try { Storage.prototype.setItem = function () {}; } catch (_) {} location.replace(location.pathname); } }; } } catch (_) {}
  // Quick exit (brief P1-16): one tap leaves to a neutral page and the Back button doesn't return here
  function quickExit() { try { document.body.style.visibility = 'hidden'; } catch (_) {} location.replace('https://www.google.com/'); }
  function hiddenLabel(id) {
    const [kind, key] = id.split(':');
    if (kind === 'right') { const c = KB.rightsCards().find(x => x.id === key); return c ? c.title : key; }
    const HOME = {nextsteps: tr('Your next steps (Home)', 'הצעדים הבאים שלך (בית)'), foryou: tr('For you now (Home)', 'בשבילך עכשיו (בית)'), estimate: tr('How much might I get (Home)', 'כמה אולי מגיע לי (בית)')};
    if (kind === 'home' && HOME[key]) return HOME[key];
    return key;
  }
  async function invite() {
    try { if (window.MomentumStats) window.MomentumStats.track('share', 'app'); } catch (_) {}
    const url = new URL(edition() === 'he' ? './indexH.html' : './index.html', location.href).href;
    const data = {title: tr('Momentum – the companion for discharged soldiers', 'מומנטום – המלווה לחיילים משוחררים'), text: tr('A companion for discharged soldiers: rights, work, studies and support.', 'מלווה לחיילים משוחררים: זכויות, עבודה, לימודים ותמיכה.'), url};
    try { if (navigator.share) { await navigator.share(data); return; } } catch (_) { return; }
    copy(url);
  }

  /* ================================================================
     BOTTOM NAVIGATION
     ================================================================ */
  const nav = h('nav', {id: 'plusNav', class: 'plus-nav'});
  document.body.append(nav);
  // a newer release was published: say so quietly instead of holding the first screen for a version check
  function offerUpdate(live) {
    try {
      if (!live || $('mpUpdate') || sessionStorage.getItem('mp-upd-offer-' + live)) return;
      sessionStorage.setItem('mp-upd-offer-' + live, '1');
      const go = () => { const q = new URLSearchParams(location.search); q.set('v', live); location.replace(location.pathname + '?' + q.toString() + location.hash); };
      const bar = h('div', {id: 'mpUpdate', class: 'mp-update', role: 'status'},
        h('span', {}, tr('A new version of the app is ready.', 'גרסה חדשה של האפליקציה מוכנה.')),
        h('button', {type: 'button', class: 'mp-update-go', onclick: go}, tr('Refresh', 'לרענן')),
        h('button', {type: 'button', class: 'mp-update-x', 'aria-label': tr('Later', 'אחר כך'), onclick: () => bar.remove()}, '✕'));
      document.body.append(bar);
    } catch (_) {}
  }
  window.addEventListener('mp-update', e => offerUpdate(e.detail));
  if (window.__mpUpdate) offerUpdate(window.__mpUpdate);
  // The privacy policy promises an in-app notice on material changes: someone who already used the app sees one
  // quiet line once per policy version; a first-time visitor is simply marked as up to date.
  const POLICY_VERSION = '2026-12-02';
  (function policyNotice() {
    try {
      if (localStorage.getItem('mp-policy-seen') === POLICY_VERSION) return;
      const used = HAD_DATA;
      const seen = () => { try { localStorage.setItem('mp-policy-seen', POLICY_VERSION); } catch (_) {} };
      if (!used) { seen(); return; }
      const bar = h('div', {id: 'mpPolicy', class: 'mp-update mp-policy', role: 'status'},
        h('span', {}, tr('We updated the privacy policy (2 Dec 2026): the optional online backup, and exactly what goes to the AI.', 'עדכנו את מדיניות הפרטיות (2.12.2026): הגיבוי המוצפן באינטרנט, ובדיוק מה נשלח ל-AI.')),
        h('a', {class: 'mp-update-go', href: './legal.html', target: '_blank', rel: 'noopener', onclick: () => { seen(); bar.remove(); }}, tr('Read', 'לקריאה')),
        h('button', {type: 'button', class: 'mp-update-x', 'aria-label': tr('Close', 'סגירה'), onclick: () => { seen(); bar.remove(); }}, '✕'));
      setTimeout(() => { if (!$('mpUpdate') && !$('mpPolicy')) document.body.append(bar); }, 1500);
    } catch (_) {}
  })();
  // the chat welcome shows its quick starts next to the main button instead of inside the folded box (brief P1-3)
  try {
    const qs = document.querySelector('#welcome .quick-start'), go = $('btnStart');
    if (qs && go && qs.closest('details')) go.after(qs);
  } catch (_) {}
  // keyboard users start from the content, not the header chips (brief P2-17)
  if (!$('mpSkip')) {
    const skip = h('a', {id: 'mpSkip', class: 'mp-skip', href: '#'}, tr('Skip to content', 'דילוג לתוכן'));
    skip.addEventListener('click', e => {
      e.preventDefault();
      const target = !page.hidden ? page : (hub && !hub.hidden ? hub : ($('chat') && !$('chat').hidden ? $('input') : null));
      if (target) { if (!target.hasAttribute('tabindex') && target.tagName !== 'TEXTAREA') target.setAttribute('tabindex', '-1'); try { target.focus(); } catch (_) {} }
    });
    document.body.prepend(skip);
  }
  // five areas (declutter brief §2): Home · What I get · My plan · Work & study · Life & help. "Me" sits in the header, the chat floats.
  const NAV = [
    ['home', 'home', () => goHome()],
    ['owed', 'wallet', () => showPage('owed')],
    ['plan', 'map', () => showPage('plan')],
    ['workstudy', 'briefcase', () => showPage('workstudy')],
    ['life', 'lifebuoy', () => showPage('life')]
  ];
  function paintNav() {
    nav.setAttribute('aria-label', tr('Main navigation', 'ניווט ראשי'));
    const iconFn = window.MomentumPlusIcon;
    nav.replaceChildren(...NAV.filter(([id]) => id === 'home' || PAGES[id]).map(([id, icon, fn]) => {
      const label = {home: tr('Home', 'בית'), owed: tr('What I get', 'מגיע לי'), plan: tr('Plan', 'תוכנית'), workstudy: tr('Work & study', 'עבודה ולימודים'), life: tr('Help', 'עזרה')}[id];
      return h('button', {type: 'button', 'data-nav': id, onclick: () => { try { sessionStorage.removeItem('mp-ob-cur'); } catch (_) {} fn(); }}, iconFn(id === 'chat' && P.infoOnly ? 'info' : icon, 'plus-nav-ico'), h('span', {}, label));
    }));
    setNav(currentNav);
  }
  let currentNav = 'home';
  function setNav(id) {
    currentNav = id;
    nav.querySelectorAll('[data-nav]').forEach(b => { if (b.dataset.nav === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }

  /* ================================================================
     CHAT — conversation modes, tools, save-to-journey, listen
     ================================================================ */
  const tools = h('div', {id: 'plusChatTools', class: 'plus-chat-tools'});
  if ($('composer')) $('composer').before(tools);
  function paintTools() {
    tools.hidden = !hasUserMessages();
    tools.replaceChildren(
      btn(tr("I'm not feeling okay", gword('אני לא מרגיש בסדר', 'אני לא מרגישה בסדר', 'אני לא מרגיש/ה בסדר')), () => showPage('distress'), 'plus-chip plus-chip-soft'),
      btn(tr('Summary & next step', 'סיכום וצעד הבא'), summarize, 'plus-chip'),
      btn(tr('Skip this question', 'דילוג על השאלה'), skipQuestion, 'plus-chip')
    );
  }
  function summarize() {
    if (typeof sendUser !== 'function') return;
    const userCount = (S.messages || []).filter(m => m.role === 'user').length;
    if (userCount < 2) { toast(tr('Talk a little more first, then I can summarize.', 'נדבר עוד קצת ואז אוכל לסכם.')); return; }
    sendUser(tr('Please summarize our conversation so far in 3–5 short lines, then suggest one small, concrete next step I could save to My plan.',
      'סכם בבקשה את השיחה שלנו עד עכשיו ב-3–5 שורות קצרות, ואז הצע צעד הבא אחד קטן וקונקרטי שאוכל לשמור במסע שלי.'));
  }
  function skipQuestion() {
    if (typeof sendUser !== 'function') return;
    sendUser(tr("I'd rather skip that question for now.", gword('אני מעדיף לדלג על השאלה הזאת כרגע.', 'אני מעדיפה לדלג על השאלה הזאת כרגע.', 'אפשר לדלג על השאלה הזאת כרגע?')));
  }
  function hasUserMessages() { return (S.messages || []).some(m => m.role === 'user'); }
  const pill = (iconName, text, fn, cls) => h('button', {type: 'button', class: 'plus-qr' + (cls ? ' ' + cls : ''), onclick: fn}, icon(iconName, 'plus-qr-ico'), h('span', {}, text));
  function maybeOfferModes() {
    const old = $('plusModes'); if (old) old.remove();
    paintSavePill();
    if (hasUserMessages() || S.activeTopic || P.infoOnly) return;
    const bar = h('div', {id: 'plusModes', class: 'plus-qrs', role: 'group', 'aria-label': tr('How would you like to start?', 'איך נוח לך להתחיל?')},
      pill('talk', tr('I just want to talk', 'אני רק רוצה לדבר'), () => startMode('talk')),
      pill('check', tr('I want to do something practical', 'אני רוצה לעשות משהו מעשי'), () => startMode('practical')),
      pill('heart', tr("I'm not feeling okay", gword('אני לא מרגיש בסדר', 'אני לא מרגישה בסדר', 'אני לא מרגיש/ה בסדר')), () => showPage('distress')),
      btn(tr('Skip', 'דילוג'), () => bar.remove(), 'plus-qr-skip'));
    const thread = $('thread'); if (thread) thread.after(bar); else tools.after(bar);
    setTimeout(() => { const c = $('chat'); if (c) c.scrollTop = c.scrollHeight; }, 60);
  }
  // "Save to My plan" for the latest reply (reference pill above the composer)
  function paintSavePill() {
    let p = $('plusSavePill');
    const last = [...(S.messages || [])].reverse().find(m => m.role === 'assistant' && m.text && m.text.length > 20);
    // Nothing worth saving yet (only the greeting / mode prompt): keep the screen free for the quick replies.
    if (!last || P.infoOnly || last.kind === 'opening' || last.kind === 'plus-mode' || !hasUserMessages()) { if (p) p.remove(); return; }
    if (!p) {
      p = h('button', {type: 'button', id: 'plusSavePill', class: 'plus-save-pill'}, h('span', {}), icon('bookmark', 'plus-qr-ico'));
      tools.before(p);
    }
    p.firstChild.textContent = tr('Save to "My plan"', 'לשמור ל"התוכנית שלי"');
    p.disabled = false;
    p.onclick = () => {
      const text = String(last.text);
      const first = text.split(/[.!?:\n]/).map(x => x.trim()).find(x => x.length > 8) || text;
      if (saveAction(first.slice(0, 150), text)) { p.firstChild.textContent = tr('Saved ✓', 'נשמר ✓'); p.disabled = true; }
    };
  }
  // Questions built from the soldier's real details (never generic filler); each shows only when its data exists.
  function personalQuestions() {
    const q = [], m = monthsSinceDischarge(), e = P.service && P.monthsServed ? KB.estimate(P.service, P.monthsServed, P.gender) : null;
    if (m !== null && m < 3) q.push(tr((m ? 'I was discharged ' + m + ' month' + (m > 1 ? 's' : '') + ' ago' : 'I was discharged this month') + ', what should I take care of first?', 'השתחררתי ' + (m ? 'לפני ' + m + ' חודשים' : 'החודש') + ', במה כדאי לטפל קודם?'));
    if (e && e.deposit) q.push(tr('How can I best use my deposit of about ' + money(e.deposit) + '?', 'איך כדאי לי להשתמש בפיקדון של כ-' + money(e.deposit) + '?'));
    if (P.lone) q.push(tr('Which extra benefits do I get as a lone soldier?', 'אילו הטבות נוספות מגיעות לי כחייל בודד?'));
    if (P.reservist) q.push(tr('What do I get as a reservist after discharge?', 'מה מגיע לי כמשרת מילואים אחרי השחרור?'));
    const M = window.MomentumProfile;
    if (M && M.active()) { const w = M.workDirections()[0]; if (w) q.push(tr('How do I start working in ' + w + '?', 'איך מתחילים לעבוד ב' + w + '?')); }
    if (P.pressing === 'studies') q.push(tr('Am I eligible for Mimadim, and how do I apply?', 'האם אני זכאי לממדים, ואיך מגישים?'));
    return q.slice(0, 3);
  }
  function startMode(mode) {
    P.chatMode = mode; store();
    const bar = $('plusModes'); if (bar) bar.remove();
    if (typeof pushMsg !== 'function') return;
    // the tapped choice appears as the person's own bubble, like a typed message (brief P2-10)
    try { pushMsg('user', mode === 'talk' ? tr('I just want to talk', 'אני רק רוצה לדבר') : tr('I want to do something practical', 'אני רוצה לעשות משהו מעשי'), {kind: 'plus-choice'}); } catch (_) {}
    if (mode === 'talk') {
      const ns = KB && KB.data && KB.data.emotional_support.normalization_sentences;
      const norm = ns ? ns.join(' ') : (KB && KB.data ? KB.data.emotional_support.normalization : '');
      pushMsg('assistant', tr('Many people feel empty, confused or without direction after discharge. That is completely normal.\n\nThere is no agenda here. What is on your mind?',
        (norm || 'הרבה אנשים מרגישים ריקים, מבולבלים או חסרי כיוון אחרי השחרור. זה נורמלי לגמרי.') + '\n\nאין כאן סדר יום. מה עובר עליך?'), {kind: 'plus-mode'});
    } else {
      pushMsg('assistant', tr('Great, let us pick one practical thing. Rights and money, work and CV, or studies? Or write your own.',
        'מעולה, נבחר דבר מעשי אחד. זכויות וכסף, עבודה וקורות חיים, או לימודים? אפשר גם לכתוב משהו משלך.'), {kind: 'plus-mode'});
      const quick = h('div', {class: 'plus-modes', id: 'plusModes'}, [['rights', tr('Rights & money', 'זכויות וכסף')], ['cv', tr('Work & CV', 'עבודה וקורות חיים')], ['study', tr('Studies', 'לימודים')]]
        .map(([id, l]) => btn(l, () => { quick.remove(); openTopic(id); }, 'plus-chip')));
      const pq = personalQuestions();
      if (pq.length) quick.append(h('div', {class: 'plus-pq'}, h('small', {}, tr('Questions for your situation', 'שאלות שמתאימות למצב שלך')), ...pq.map(t => btn(t, () => { quick.remove(); openTopic('', t); }, 'plus-chip plus-pq-chip'))));
      tools.after(quick);
    }
    try { save(); } catch (_) {}
    if ($('input')) $('input').focus({preventScroll: true});
  }

  // Add "save to my journey" and "listen" to assistant replies.
  /* The Companion's reply opens the real screen (owner, 2 Dec 2026: "if I ask for a CV, give me a button that opens
     the CV page"): what the person asked and what the reply named become buttons straight into the app's own pages. */
  const CHAT_LINKS = [
    [/קורות חיים|קו"ח|קוח|\bcv\b|résumé|resume/i, 'cv'], [/ראיון|interview/i, 'interviewsim'], [/מלג|scholarship/i, 'scholarships'],
    [/פיקדון|deposit/i, 'deposit'], [/מענק השחרור|המענק|grant/i, 'grantplan'], [/תקציב|budget/i, 'budgetplan'], [/תלוש|payslip/i, 'payslip'],
    [/מס הכנסה|נקודות זיכוי|tax credit|income tax/i, 'taxcalc'], [/עבודה מועדפת|preferred work/i, 'prefwork'], [/מעסיק|employer/i, 'employers'],
    [/קורס|הכשרה|course|training/i, 'courses'], [/תואר|אוניברסיט|מכלל|degree|university|college/i, 'degrees'], [/מקצוע|profession/i, 'professions'],
    [/פסיכומטרי|psychometric/i, 'psychometric'], [/דירה|שכירות|שכר דירה|apartment|\brent/i, 'apartment'], [/טיול|trip abroad|travel abroad/i, 'bigtrip'],
    [/עסק|יזמות|business|startup/i, 'entrepreneurship'], [/מועד|דדליין|deadline|due date/i, 'deadlines'], [/מכתב|letter/i, 'letters'],
    [/זכויות בעבודה|שכר מינימום|worker.?s? rights/i, 'workerrights'], [/מה מגיע לי|זכויות|הטבות|entitled|benefits|rights/i, 'matches'],
    [/ליווי|מנטור|mentor/i, 'mentoring'], [/התנדב|volunteer/i, 'volunteering'], [/איזה תחום|כיוון|what field|direction/i, 'fieldquiz'],
    [/המסלול שלי|מטרה|מטרות|my path|goal/i, 'path'], [/למי לפנות|מספר טלפון|who to call|phone number/i, 'contacts'], [/רישיון נהיגה|driving licen/i, 'milrecog']
  ];
  function chatLinks(reply, asked) {
    const out = [], add = id => { if (PAGES[id] && out.indexOf(id) < 0 && out.length < 3) out.push(id); };
    // the person's own words first, then tools the reply named by their exact name
    CHAT_LINKS.forEach(([re, id]) => { if (re.test(asked || '')) add(id); });
    let list = []; try { list = window.MomentumToolList ? window.MomentumToolList() : []; } catch (_) {}
    list.forEach(t => { if (t.name && t.name.length > 3 && reply.indexOf(t.name) >= 0) add(t.id); });
    CHAT_LINKS.forEach(([re, id]) => { if (re.test(reply || '')) add(id); });
    return out.map(id => { const hd = PAGE_HEAD[id]; const t = list.find(x => x.id === id); return [id, t && t.name ? t.name : hd ? tr(hd.title[0], hd.title[1]) : id]; });
  }
  function askedBefore(turn) { let p = turn.previousElementSibling; while (p) { if (p.classList && p.classList.contains('turn') && p.classList.contains('me')) return (p.textContent || '').trim(); p = p.previousElementSibling; } return ''; }
  function decorateTurns() {
    const thread = $('thread'); if (!thread) return;
    thread.querySelectorAll('.turn.them:not([data-plus])').forEach(turn => {
      turn.dataset.plus = '1';
      const body = turn.querySelector('.body'); if (!body) return;
      const text = body.textContent.trim();
      const isOpening = typeof openingText === 'function' && text.startsWith(openingText(S.lang).slice(0, 30));
      if (!isOpening && text.length >= 20) {
        const links = chatLinks(text, askedBefore(turn));
        if (links.length) turn.append(h('div', {class: 'plus-turn-links', role: 'group', 'aria-label': tr('Open in the app', 'לפתוח באפליקציה')},
          ...links.map(([id, name]) => h('button', {type: 'button', class: 'plus-chip plus-turn-open', onclick: () => { try { window.MomentumStats && window.MomentumStats.track('chat', 'open_' + id); } catch (_) {} showPage(id); }},
            tr('Open: ', 'לפתוח: ') + name))));
      }
      if (text.length < 40 || isOpening) return;
      const row = h('div', {class: 'plus-turn-tools'});
      const important = text.length > 280 || /צעד|step|תוכנית|plan|מטרה|goal/i.test(text);
      // Small icon buttons (save / listen) — the labelled "Save to My plan" pill sits above the composer.
      const saveBtn = h('button', {type: 'button', class: 'plus-ticon', title: tr('Save to My plan', 'לשמור במסע'), 'aria-label': important ? tr('Save this to My plan', 'רוצה לשמור את זה במסע שלך?') : tr('Save to My plan', 'לשמור במסע'), onclick: () => {
        const first = text.split(/[.!?:\n]/).map(x => x.trim()).find(x => x.length > 8) || text;
        const rec = saveAction(first.slice(0, 150), text);
        if (rec) { saveBtn.replaceChildren(icon('check')); saveBtn.disabled = true; }
      }}, icon('bookmark'));
      row.append(saveBtn);
      if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined')
        row.append(h('button', {type: 'button', class: 'plus-ticon', title: tr('Listen', 'האזנה'), 'aria-label': tr('Listen', 'האזנה'), onclick: () => listen(text)}, icon('speaker')));
      turn.append(row);
    });
  }
  function listen(text) {
    try {
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
      const u = new SpeechSynthesisUtterance(text); u.lang = he() ? 'he-IL' : 'en-US';
      const v = (speechSynthesis.getVoices() || []).find(x => String(x.lang).toLowerCase().startsWith(he() ? 'he' : 'en')); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (_) { toast(tr('Read-aloud is not available in this browser.', 'הקראה אינה זמינה בדפדפן הזה.')); }
  }
  if ($('thread')) new MutationObserver(() => { decorateTurns(); paintSavePill(); paintTools(); if (hasUserMessages() && $('plusModes')) $('plusModes').remove(); }).observe($('thread'), {childList: true});

  // Clear recording indicator for the existing microphone button.
  const mic = $('btnMic');
  if (mic) {
    const rec = h('div', {id: 'plusRecording', class: 'plus-recording', role: 'status', hidden: true});
    if ($('composer')) $('composer').prepend(rec);
    new MutationObserver(() => {
      const live = mic.classList.contains('live');
      rec.hidden = !live;
      rec.textContent = live ? tr('Recording… tap the microphone again to stop.', 'מקליט… לחצו שוב על המיקרופון כדי לעצור.') : '';
    }).observe(mic, {attributes: true, attributeFilter: ['class']});
  }

  /* On phones, never pop the keyboard by itself: the many existing input.focus() calls
     (entering chat, choosing a topic, starting a mode) are ignored on touch screens.
     A tap on the text field still opens the keyboard normally. */
  (function noAutoKeyboard() {
    const input = $('input');
    if (!input || !window.matchMedia || !matchMedia('(pointer: coarse)').matches) return;
    const nativeFocus = HTMLElement.prototype.focus;
    input.focus = function () { /* programmatic focus disabled on touch devices */ };
    input.addEventListener('pointerdown', () => { input.focus = function (o) { return nativeFocus.call(input, o); }; setTimeout(() => { input.focus = function () {}; }, 400); });
  })();

  /* ---------------- offline message ---------------- */
  const offline = h('div', {id: 'plusOffline', class: 'plus-offline', role: 'status', hidden: true});
  document.body.prepend(offline);
  function paintOffline() {
    offline.hidden = navigator.onLine !== false;
    offline.textContent = tr('You are offline. Information pages and My plan still work; the AI chat returns when you reconnect.', 'אין חיבור לאינטרנט. עמודי המידע והמסע שלך זמינים; השיחה עם ה-AI תחזור כשהחיבור יחזור.');
  }
  window.addEventListener('online', paintOffline); window.addEventListener('offline', paintOffline);

  /* ================================================================
     AI CONTEXT — knowledge base + (opt-in) personal context
     ================================================================ */
  let toolsAPI = null;
  function promptContext(lastUserText) {
    const parts = [];
    const now = new Date(), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    parts.push('TODAY: ' + iso(now) + ' (Israel). Use this date for anything time-related ("how long do I have", "is it too late").');
    if (KB) { const k = KB.promptContext(lastUserText, {topic: S.activeTopic || ''}); if (k) parts.push(k); }
    // the rights registry, through the same matching engine as the screens (catalog v5). Personal statuses only when the
    // soldier turned on sharing with the AI in My plan; otherwise only the records that relate to this message.
    const jShare = (() => { const jj = journey(); return !!(jj && jj.privacy && jj.privacy.shareWithAI); })();
    try { const rc = registryContext(lastUserText, jShare); if (rc) parts.push(rc); } catch (_) {}
    if (toolsAPI) {
      const txt = ((lastUserText || '') + ' ' + (S.activeTopic || '')).toLowerCase();
      if (/scholar|מלג|study fund|מימון ללימ|לימודים|תואר|מכינה/.test(txt)) { try { const sc = toolsAPI.aiScholarships(jShare); if (sc) parts.push('OFFICIAL SCHOLARSHIPS (name | who | dates | official link — use these exact names, dates and links; if a link is missing, tell them to open the Scholarships tool; never invent one):\n' + sc); } catch (_) {} }
      if (/phone|number|טלפון|מספר|contact|מוקד|ערעור|לפנות|ליצור קשר|למי פונים/.test(txt)) { try { const cc = toolsAPI.aiContacts(); if (cc) parts.push('OFFICIAL CONTACTS (give the exact number from here; never invent a phone number):\n' + cc); } catch (_) {} }
    }
    if (window.MomentumProfile) { try { window.MomentumProfile.noteChat(lastUserText); const ps = window.MomentumProfile.aiSummary(); if (ps) parts.push(ps); } catch (_) {} }
    if (PAGES.tools) { // bug #5: built from the Tools tab itself, so the AI never names a tool that is not there
      let list = []; try { list = (window.MomentumToolList ? window.MomentumToolList() : []).slice(0, 40); } catch (_) {}
      if (list.length) parts.push(tr('APP TOOLS — in the bottom tab "Tools" (name them exactly like this, and say "in the Tools tab"): ', 'כלים באפליקציה — בלשונית התחתונה "כלים" (הזכר אותם בדיוק בשם הזה, ותגיד "בלשונית כלים"): ') + list.map(t => '"' + t.name + '"' + (t.why ? ' (' + t.why + ')' : '')).join('; ') + '.');
    }
    if (P.chatMode === 'talk' && !S.activeTopic) parts.push('CONVERSATION MODE: the soldier chose "I just want to talk". Listen first, reflect briefly, normalize the feelings, and do not push tasks or lists unless they ask.');
    if (P.chatMode === 'practical' && !S.activeTopic) parts.push('CONVERSATION MODE: the soldier chose "I want to do something practical". Be concrete and end with one small next step.');
    const j = journey();
    if (j && j.privacy && j.privacy.shareWithAI) {
      const facts = [];
      if (P.service) facts.push('service type: ' + P.service);
      if (P.lone) facts.push('lone soldier');
      if (P.reservist) facts.push('serves in reserves');
      if (P.monthsServed) facts.push('about ' + P.monthsServed + ' months of service');
      const m = monthsSinceDischarge(); if (m !== null) facts.push('about ' + m + ' months since discharge'); else if (P.notDischarged) facts.push('not yet discharged');
      if (P.pressing) facts.push('most pressing now: ' + P.pressing);
      if (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '')) {
        const [y, m] = P.dischargeMonth.split('-').map(Number), D0 = new Date(y, m - 1, 1);
        const at = mo => iso(new Date(y, m - 1 + mo, 1)).slice(0, 7);
        facts.push('discharge month ' + P.dischargeMonth + ' (exact day unknown; month-level dates only): grant expected by about ' + at(2) + '; National Insurance exemption (if not working) ends about end of ' + at(2) + '; arnona exemption until about ' + at(4) + '; free public transport until about ' + at(12) + '; preferred-work: 6 months of work must be completed by about ' + at(24) + ', claim filed by about ' + at(42) + '; tax credit points until about ' + at(36) + '; deposit for approved uses until about ' + at(60));
        void D0;
      }
      try {
        if (window.TCProfile) {
          const tp = window.TCProfile.get();
          const GL = {study: 'studying (degree/practical/course)', job: 'finding good work', fast_money: 'grant-earning work', big_trip: 'a big trip abroad', business: 'opening a business', driving: 'a driving licence', own_place: 'a place of their own', bagrut_psy: 'finishing bagrut/psychometric', marriage: 'getting married', money_order: 'sorting out money', rest: 'resting and resetting', unsure: 'still finding direction'};
          const gsel = (tp.goals && tp.goals.selected || []).map(g => GL[g]).filter(Boolean);
          if (gsel.length) facts.push('goals they chose: ' + gsel.join(', ') + ' (use these to tailor help and point to the matching in-app tool; do not assume they are finished or invent progress)');
          // self-reported grades (Dec 2026): an estimate the soldier typed or a band; never proof of eligibility or an admission threshold
          const ed = tp.education || {}, BB = {lo: 'under 90', mid: '90-100', hi: '100-110', top: '110+'}, PB = {lo: 'under 550', mid: '550-620', hi: '620-680', top: '680+'};
          if (ed.bagrutAvg !== '' && ed.bagrutAvg != null) facts.push('self-reported bagrut average: ' + ed.bagrutAvg + ' (estimate)');
          else if (BB[ed.bagrutAvgBand]) facts.push('self-reported bagrut average: ' + BB[ed.bagrutAvgBand] + ' (estimate)');
          if (ed.psyScore !== '' && ed.psyScore != null) facts.push('self-reported psychometric score: ' + ed.psyScore + ' (estimate)');
          else if (PB[ed.psyBand]) facts.push('self-reported psychometric score: ' + PB[ed.psyBand] + ' (estimate)');
          if (BB[ed.bagrutAvgBand] || PB[ed.psyBand] || ed.bagrutAvg || ed.psyScore) facts.push('the grades are self-reported estimates: do not confirm admission or eligibility from them and do not state admission thresholds');
          // v6: the professions from the database that fit what they told us (public data; only when that page was opened)
          try { const pc = window.MomentumV6 && window.MomentumV6.aiContext ? window.MomentumV6.aiContext() : ''; if (pc) facts.push(pc); } catch (_) {}
        }
      } catch (_) {}
      if (facts.length) parts.push('SOLDIER-PROVIDED BACKGROUND (opted in; self-reported; do not infer eligibility from it): ' + facts.join('; ') + '.');
    }
    return parts.length ? '\n\n' + parts.join('\n\n') : '';
  }

  // Records from benefits-registry.js for the chat. Picks what the message is about (words in the title/description, or the
  // open topic); with sharing on, adds the engine's own status for this person: fits / worth checking / not eligible by details.
  const RIGHTS_TALK = /זכו|מגיע|הטב|מענק|פיקדון|פקדון|מלג|הנח|פטור|מילואים|זכאי|כסף|דיור|דירה|שכירות|לימוד|ללמוד|עבודה|קורס|הכשרה|מס |נקודות זיכוי|ביטוח לאומי|רישיון|פנסיה|בנק|right|benefit|entitled|grant|deposit|scholar|discount|exempt|reserv|money|rent|stud|job|course|tax|licen|pension|bank/i;
  function registryContext(lastUserText, personal) {
    const B = window.TCBenefits; if (!B || !B.match) return '';
    const text = String(lastUserText || ''), topicOn = ['rights', 'money', 'updates', 'study', 'housing', 'career', 'cv', 'applications'].includes(S.activeTopic || '');
    const asksMine = /מה מגיע לי|מה מתאים לי|מה אני זכאי|למה אני זכאי|what am i entitled|what do i get|what fits me|what can i get/i.test(text);
    if (!topicOn && !asksMine && !RIGHTS_TALK.test(text)) return '';
    const L = x => x ? (he() ? x.he : x.en) : '';
    const words = text.toLowerCase().replace(/["'׳״.,!?()]/g, ' ').split(/\s+/).map(w => w.replace(/^(ו|ה|ב|ל|מ|ש|כש)(?=[א-ת]{3,})/, '')).filter(w => w.length >= 3);
    const hits = e => { const hay = (L(e.title) + ' ' + L(e.desc)).toLowerCase(); return words.filter(w => hay.indexOf(w) >= 0).length; };
    const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const line = (e, extra) => '- ' + L(e.title) + (extra ? ' [' + extra + ']' : '') + ' — ' + clip(L(e.desc), 230) + (e.source && e.source.url ? ' — ' + e.source.url : '') + (e.verified ? ' (checked ' + e.verified + ')' : '');
    const byHit = rows => rows.map((x, i) => [x, hits(x.item), i]).sort((a, b) => (b[1] - a[1]) || (a[2] - b[2])).map(x => x[0]);
    const head = 'RIGHTS & BENEFITS REGISTRY (' + B.items().length + ' records, official sources; amounts and dates as written there — never invent others, and say the official body decides).';
    if (!personal) {
      const rel = B.items().map((e, i) => [e, hits(e), i]).filter(x => x[1] > 0).sort((a, b) => (b[1] - a[1]) || (a[2] - b[2])).slice(0, 8).map(x => line(x[0]));
      return rel.length ? head + ' Records related to this message (no personal matching: the soldier has not shared their details with the AI):\n' + rel.join('\n') : '';
    }
    // the policy promises "never your town": anything whose answer depends on where the soldier lives (priority area,
    // region, a specific locality, a local benefit) never goes out with a personal status — only as general information
    const LOC_KEYS = ['periphery', 'region', 'localities', 'localityDependent'], LOC_MAYBE = ['periphery45'];
    const locBound = el => !!el && (LOC_KEYS.some(k => el[k]) || LOC_MAYBE.indexOf(el.maybe) >= 0 || (el.anyOf || []).some(locBound));
    const m0 = B.match(), keep = rows => rows.filter(x => !locBound(x.item.elig));
    const m = {fits: keep(m0.fits), check: keep(m0.check), no: keep(m0.no)};
    const general = m0.fits.concat(m0.check, m0.no).filter(x => locBound(x.item.elig)).map((x, i) => [x.item, hits(x.item), i]).filter(x => x[1] > 0).sort((a, b) => (b[1] - a[1]) || (a[2] - b[2])).slice(0, 5).map(x => line(x[0]));
    const noteWords = n => ({serviceType: 'service type', certificate: 'discharge certificate', groups: 'a group they marked', periphery: 'national-priority locality', reservist: 'active reservist', window: 'within the time window', window_extended: 'extended 10-year window', living: 'housing situation', region: 'region', locality: 'locality', maybe: 'by their details', anyOf: 'one condition met', after_discharge: 'after discharge'}[n] || '');
    const fits = byHit(m.fits).slice(0, 12).map(x => line(x.item, (x.item.elig && x.item.elig.maybe ? 'may fit — check' : 'fits by their details') + ((x.notes || []).map(noteWords).filter(Boolean).length ? ': ' + (x.notes || []).map(noteWords).filter(Boolean).join(', ') : '')));
    const checks = byHit(m.check).slice(0, 8).map(x => line(x.item, 'worth checking' + ((x.notes || []).some(n => /^check_/.test(n)) ? ': depends on ' + (x.notes || []).filter(n => /^check_/.test(n)).map(n => n.slice(6)).join(', ') : '')));
    const nos = m.no.slice(0, 30).map(x => L(x.item.title));
    return head + ' Status comes from the app\'s own matching on the soldier\'s on-device answers (they opted in to share). "fits by their details" is guidance, not a ruling; "worth checking" depends on something the app does not know; "not eligible by their details" holds only if those details are right — if they think it is wrong, suggest updating their details in the app.\n' +
      'FITS (' + m.fits.length + ', most relevant first):\n' + (fits.join('\n') || '- none') + '\nWORTH CHECKING (' + m.check.length + ', top ones):\n' + (checks.join('\n') || '- none') +
      (nos.length ? '\nNOT ELIGIBLE BY THEIR DETAILS (' + m.no.length + '): ' + nos.join('; ') : '') +
      (general.length ? '\nALSO RELATED (depends on where they live — no personal status; tell them to check it in the app):\n' + general.join('\n') : '');
  }

  /* ================================================================
     GUIDED TOUR — first-run short tour + on-demand "Explain the site"
     --------------------------------------------------------------
     Self-contained, dependency-free spotlight engine. It only ever
     points at what is already on Home; it never opens the chat, never
     sends anything to the AI, never touches amounts, eligibility,
     the deposit/grant maths, the wizard or P.onboarded.
     • Gray dim (not black), spotlight hole, RTL Hebrew popover in the
       site's own fonts/colours (CSS variables), "X מתוך Y" progress,
       visible הבא / הקודם / סיום / דלג.
     • Clicking the dim never closes it; the spotlit element is NOT
       interactive during a step (disableActiveInteraction).
     • Missing elements are skipped while building, so the count is right.
     • Honours "reduce animations" (site setting and OS preference).
     ================================================================ */
  const Guide = (function () {
    let active = null; // {steps, i, onEnd, cleanup, t}
    const anim = () => !reduceMotion();
    function el(sel) { try { return document.querySelector(sel); } catch (_) { return null; } }
    // ---- which screen are we on, and how to get to the one a step needs ----
    function onChat() { return page.hidden && hub && hub.hidden; }      // chat view: both the plus-page and the home hub are hidden
    function onHome() { return hub && !hub.hidden && page.hidden; }
    function ensureHome() { if (!onHome()) goHome(); }
    function ensurePage(id) { if (page.hidden || pageStack[pageStack.length - 1] !== id) showPage(id); }
    function ensureChat() { if (P.infoOnly) { ensurePage('rights'); return; } if (!onChat()) goChat(); } // goChat only shows the view; nothing is sent, no consent
    // A def may be a home highlight {hi:'<selector>'}, an "enter" step {nav:fn} shown as a centred card inside that screen,
    // or a plain centred card {center:true}. `avail` decides inclusion so the "X of Y" count stays right.
    function build(defs) {
      const out = [];
      defs.forEach(d => {
        const ok = d.avail ? !!d.avail() : (d.hi ? !!el(d.hi) : true);
        if (!ok) return;
        out.push({
          screen: d.screen || (d.nav ? d.nav : ensureHome),
          find: d.hi || null,
          center: !!d.center || !!d.nav || !d.hi,
          settle: d.settle,
          he: d.he, en: d.en
        });
      });
      return out;
    }
    function root() {
      let r = $('mgRoot');
      if (!r) {
        r = h('div', {id: 'mgRoot', class: 'mg-root' + (anim() ? ' mg-anim' : ''), 'aria-hidden': 'false'});
        // Four constant-grey strips frame a clear "hole"; moving the hole glides, so the dim never flashes.
        // A transparent catcher over everything keeps the spotlit element non-interactive. A soft ring outlines the hole.
        r.innerHTML =
          '<div id="mgDimT" class="mg-dim"></div><div id="mgDimB" class="mg-dim"></div>' +
          '<div id="mgDimL" class="mg-dim"></div><div id="mgDimR" class="mg-dim"></div>' +
          '<div id="mgRing" class="mg-ring" aria-hidden="true"></div>' +
          '<div id="mgCatch" class="mg-catch"></div>';
        document.body.appendChild(r);
        if (anim()) { r.style.opacity = '0'; requestAnimationFrame(() => { r.style.opacity = '1'; }); }
      }
      return r;
    }
    // target is {node:Element} for a spotlight, or {center:true} for a middle-of-screen card (hole collapses, whole screen dims).
    function place(target) {
      const T = $('mgDimT'), B = $('mgDimB'), L = $('mgDimL'), R = $('mgDimR'), ring = $('mgRing'), pop = $('mgPop');
      if (!T || !pop) return;
      const vw = window.innerWidth, vh = window.innerHeight, pad = 8, gap = 12, margin = 12;
      let hx, hy, hw, hh, haveNode = target.node && !target.center;
      if (haveNode) {
        const rect = target.node.getBoundingClientRect();
        hx = Math.max(0, rect.left - pad); hy = Math.max(0, rect.top - pad);
        hw = Math.min(vw - hx, rect.width + pad * 2); hh = Math.min(vh - hy, rect.height + pad * 2);
        if (hw <= 1 || hh <= 1 || rect.bottom < 0 || rect.top > vh) haveNode = false; // off-screen / collapsed → treat as centre
      }
      if (!haveNode) { hx = vw / 2; hy = vh / 2; hw = 0; hh = 0; } // collapsed hole = full dim
      const setBox = (elm, t, l, w, hgt) => { elm.style.top = '0px'; elm.style.left = '0px'; elm.style.transform = 'translate(' + l + 'px, ' + t + 'px)'; elm.style.width = Math.max(0, w) + 'px'; elm.style.height = Math.max(0, hgt) + 'px'; };
      setBox(T, 0, 0, vw, hy);
      setBox(B, hy + hh, 0, vw, vh - (hy + hh));
      setBox(L, hy, 0, hx, hh);
      setBox(R, hy, hx + hw, vw - (hx + hw), hh);
      if (ring) { setBox(ring, hy, hx, hw, hh); ring.style.opacity = haveNode ? '1' : '0'; }
      // Position the card: under the element if it fits, else above, else centred; always kept on-screen.
      pop.style.maxWidth = Math.min(haveNode ? 340 : 360, vw - 24) + 'px';
      const pr = pop.getBoundingClientRect();
      if (!haveNode) {
        pop.style.top = Math.max(margin, (vh - pr.height) / 2) + 'px';
        pop.style.left = Math.max(margin, (vw - pr.width) / 2) + 'px';
        return;
      }
      const below = hy + hh + gap, above = hy - gap - pr.height;
      let top = (below + pr.height + margin <= vh) ? below : (above >= margin ? above : Math.max(margin, Math.min(vh - pr.height - margin, below)));
      let left = Math.max(margin, Math.min(hx + hw / 2 - pr.width / 2, vw - pr.width - margin));
      pop.style.top = top + 'px'; pop.style.left = left + 'px';
    }
    function render() {
      if (!active) return;
      const step = active.steps[active.i], total = active.steps.length;
      const r = root();
      let pop = $('mgPop');
      if (!pop) { pop = h('div', {id: 'mgPop', class: 'mg-pop', role: 'dialog', 'aria-modal': 'true', 'aria-live': 'polite'}); r.appendChild(pop); }
      pop.dir = he() ? 'rtl' : 'ltr';
      const last = active.i >= total - 1;
      pop.replaceChildren(
        h('p', {class: 'mg-count'}, tr((active.i + 1) + ' of ' + total, (active.i + 1) + ' מתוך ' + total)),
        h('p', {class: 'mg-text'}, he() ? step.he : step.en),
        h('div', {class: 'mg-btns'},
          btn(tr('Skip the tour', 'לדלג על הסיור'), () => end('skip'), 'mg-skip'),
          h('div', {class: 'mg-btns-main'},
            active.i > 0 ? btn(tr('Back', 'הקודם'), () => go(-1), 'mg-back') : null,
            btn(last ? tr('Done', 'סיום') : tr('Next', 'הבא'), () => last ? end('done') : go(1), 'mg-next')))
      );
      // Cross-fade the card: fade out, move the spotlight + card while hidden, fade back in. No snapping.
      r.classList.add('mg-busy');
      // Take the step to the screen it belongs on (home / a page / the chat view).
      if (step.screen) { try { step.screen(); } catch (_) {} }
      if (step.center) place({center: true}); // collapse the hole right away so the screen swap happens under a full, steady dim
      const wait = step.settle != null ? step.settle : (anim() ? (step.center ? 380 : 230) : (step.center ? 120 : 80));
      clearTimeout(active.t);
      active.t = setTimeout(() => {
        if (!active) return;
        const node = step.center ? null : (step.find ? el(step.find) : null);
        if (node) { try { node.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'auto'}); } catch (_) {} }
        place(node ? {node} : {center: true}); // spotlight glides to the target
        requestAnimationFrame(() => { if (active) r.classList.remove('mg-busy'); }); // card fades in at its new spot
      }, wait);
    }
    function go(delta) { if (!active) return; clearTimeout(active.t); active.i = Math.max(0, Math.min(active.steps.length - 1, active.i + delta)); render(); }
    function end(reason) {
      if (!active) return;
      clearTimeout(active.t);
      const done = active.onEnd; active.cleanup(); active = null;
      const r = $('mgRoot');
      if (r) {
        if (anim()) { r.style.opacity = '0'; setTimeout(() => { if ($('mgRoot') === r) r.remove(); }, 200); } // fade out, then go
        else r.remove();
      }
      try { if (done) done(reason); } catch (_) {}
    }
    function start(steps, onEnd) {
      if (active || !steps.length) { if (onEnd && !steps.length) { try { onEnd('empty'); } catch (_) {} } return false; }
      const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); end('skip'); } };
      const onMove = () => { if (!active) return; const s = active.steps[active.i]; const node = s.center ? null : (s.find ? el(s.find) : null); place(node ? {node} : {center: true}); };
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', onMove, true);
      active = {steps, i: 0, onEnd, cleanup() { document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onMove, true); }};
      // A tap outside the bubble ends the tour (it must never trap the screen) — brief P1-9
      root().querySelector('#mgCatch').addEventListener('click', e => { e.stopPropagation(); end('skip'); });
      render();
      return true;
    }
    // Wait until Home is actually shown and its grid is laid out, then call cb. Gives up quietly after a few seconds.
    function whenHomeReady(cb) {
      let tries = 0;
      (function loop() {
        tries++;
        const ready = hub && !hub.hidden && page.hidden && document.querySelector('#plusHome .plus-steps') &&
          !document.documentElement.classList.contains('mp-booting') &&
          !document.documentElement.classList.contains('mp-onb');
        if (ready) { setTimeout(cb, anim() ? 220 : 0); return; }
        if (tries > 120) return; // ~ a few seconds; give up without fuss
        requestAnimationFrame(loop);
      })();
    }
    function blocked() {
      return !!active || document.documentElement.classList.contains('mp-onb') ||
        document.documentElement.classList.contains('mp-booting');
    }
    // Availability helpers for "enter" steps (so the count only includes steps we can really show).
    const canChat = () => !P.infoOnly && !!el('.plus-chat-entry');
    const canCv = () => !!el('.plus-cv-row');
    const canTools = () => !!el('.plus-tools-row');
    // ---- the short, one-time tour: now longer, and it actually steps INTO chat, the deposit page and the CV builder ----
    // five steps at most (testers, Dec 2026): what is personal, today, the Companion, Tools, Settings
    function fiveSteps() {
      return build([
        {hi: '.plus-steps', he: 'שלושת הצעדים הבאים שלך: מה הכי חשוב עכשיו, לפי התאריכים, המטרות והפרטים שלך. ✓ כשסיימת, או "לא עכשיו" כדי לדחות בשבוע.', en: 'Your three next steps: what matters most now, by your dates, goals and details. ✓ when done, or "Not now" to move it a week.'},
        {hi: '.plus-status-line', he: 'המספרים שלך: כמה מגיע לך, כמה משימות בוצעו, וכמה הטבות מתאימות לך. לחיצה פותחת את הפירוט.', en: 'Your numbers: what you may get, tasks done, and benefits that fit you. Tap for the details.'},
        {hi: '[data-nav="owed"]', he: 'מגיע לי: הכסף שלך, ההטבות והמלגות שמתאימות לך, תכנון הכסף והתלוש.', en: 'What I get: your money, the benefits and scholarships that fit you, planning the money and the payslip.'},
        {hi: '[data-nav="plan"]', he: 'התוכנית שלי: המשימות, המועדים והמטרות, במקום אחד.', en: 'My plan: your tasks, dates and goals, in one place.'},
        {hi: '#plusChatFab', he: 'כאן מדברים עם המלווה. לפני השיחה הראשונה נבקש את האישור שלך לשימוש ב-AI.', en: 'Talk with the Companion here. Before the first conversation we ask for your OK to use AI.'}
      ]).slice(0, 5);
    }
    function shortDefs() { return fiveSteps(); }
    function startAuto() {
      if (blocked() || P.tourShown) return;
      const steps = shortDefs();
      const done = () => { P.tourShown = true; store(); ensureHome(); }; // never again; and always leave the user back on Home
      if (!start(steps, done)) { done(); }
    }
    // ---- the fuller, on-demand walk-through: every main area, stepping into the key pages ----
    // the fuller walk (owner, 2 Dec 2026: "the explanation of the site a bit longer"): every main area of Home and the menu
    function fullDefs() {
      return build([
        {hi: '.plus-steps', he: 'שלושת הצעדים הבאים שלך: מה הכי חשוב עכשיו, לפי התאריכים, המטרות והפרטים שלך. ✓ כשסיימת, או "לא עכשיו" כדי לדחות בשבוע.', en: 'Your three next steps: what matters most now, by your dates, goals and details. ✓ when done, or "Not now" to move it a week.'},
        {hi: '.plus-status-line', he: 'המספרים שלך: כמה מגיע לך, כמה משימות בוצעו, וכמה הטבות מתאימות לך. לחיצה פותחת את הפירוט.', en: 'Your numbers: what you may get, tasks done, and benefits that fit you. Tap for the details.'},
        {hi: '.plus-home-mood', he: 'איך ההרגשה היום: לחיצה אחת, ומקבלים רעיון קטן שמתאים לה. זה רק בשבילך.', en: 'How you feel today: one tap, and a small idea that fits. It is just for you.'},
        {hi: '[data-nav="owed"]', he: 'מגיע לי: הכסף שלך, ההטבות והמלגות שמתאימות לך, תכנון הכסף, התלוש והמס.', en: 'What I get: your money, the benefits and scholarships that fit you, planning the money, the payslip and tax.'},
        {hi: '[data-nav="plan"]', he: 'התוכנית שלי: המשימות, המועדים, המטרות והמסלול. מה שמסמנים במקום אחד מסומן בכל מקום.', en: 'My plan: tasks, dates, goals and the path. What you tick in one place is ticked everywhere.'},
        {hi: '[data-nav="workstudy"]', he: 'עבודה ולימודים: קורות חיים, ראיונות, מקצועות, מעסיקים, קורסים, תארים והחוזקות שלך.', en: 'Work & study: CV, interviews, professions, employers, courses, degrees and your strengths.'},
        {hi: '[data-nav="life"]', he: 'חיים ועזרה: תמיכה כשקשה, דירה וחיים, וכל הבירוקרטיה עם הטלפונים הרשמיים.', en: 'Life & help: support when it is hard, home and life, and the paperwork with the official numbers.'},
        {hi: '#plusMeBtn', he: 'אני: הפרטים שלך, מה האפליקציה יודעת עליך, תצוגה, פרטיות, גיבוי, וכל הכלים א-ת.', en: 'Me: your details, what the app knows about you, display, privacy, backup and all tools A–Z.'},
        {hi: '#plusChatFab', he: 'הצ\'אט עם המלווה זמין מכל מסך. לפני השיחה הראשונה נבקש את האישור שלך לשימוש ב-AI.', en: 'The chat with the Companion is there from every screen. Before the first conversation we ask for your OK to use AI.'},
        // into the screens themselves (owner, 2 Dec 2026: "a longer tour, don't be shy about moving between pages")
        {nav: () => ensurePage('owed'), avail: () => !!PAGES.owed, he: 'כל אזור נפתח כך: קודם מה שמתאים לך, אחר כך כל הכלים באזור, ולמעלה הלשוניות שלו.', en: 'Every area opens like this: what fits you first, then every tool in it, with its tabs on top.'},
        {nav: () => ensurePage('matches'), avail: () => !!PAGES.matches, he: 'ההטבות לפי הפרטים שלך. למעלה מסננים "מתאים לך", "כדאי לבדוק" או הכול, ו"טיפלתי בזה" נשמר בכל מקום.', en: 'Benefits by your details. Filter "Fits you", "Worth checking" or all on top; "I handled this" is saved everywhere.'},
        {nav: () => ensurePage('mytasks'), avail: () => !!PAGES.mytasks, he: 'המשימות: הצעדים מהתוכנית, צעדים ששמרת ומלגות שסימנת בכוכב, לפי עכשיו, החודש ואחר כך.', en: 'Tasks: steps from your plan, steps you saved and scholarships you starred, by now, this month and later.'},
        {nav: () => ensurePage('deadlines'), avail: () => !!PAGES.deadlines, he: 'המועדים: כל התאריכים החשובים לפי התאריך שלך, וכפתור שמכניס הכול ליומן בטלפון.', en: 'Dates: every important date by your own date, and a button that puts them all in your phone calendar.'},
        {nav: () => ensurePage('path'), avail: () => !!PAGES.path, he: 'המטרות והמסלול: כל מטרה עם הצעדים והתאריכים שלה. מטרה שמוסיפים כאן מתעדכנת גם בפרטים שלך.', en: 'Goals & path: every goal with its steps and dates. A goal added here updates your details too.'},
        {nav: () => ensurePage('cv'), avail: () => !!PAGES.cv, he: 'קורות חיים: נבנים מהשירות שלך בשפה אזרחית, עם השם והטלפון מהפרטים שלך, ומשם לתרגול ראיון.', en: 'CV: built from your service in civilian words, with the name and phone from your details, then interview practice.'},
        {nav: () => ensureChat(), avail: () => !P.infoOnly, he: 'בצ\'אט: כשמבקשים משהו (למשל קורות חיים או מלגה), מתחת לתשובה מופיע כפתור שפותח את הכלי עצמו באפליקציה.', en: 'In the chat: when you ask for something (a CV, a scholarship), a button under the reply opens that tool in the app.'},
        {hi: '#plusMeBtn', he: 'אפשר להפעיל את ההסבר הזה שוב מתי שרוצים, מ"אני".', en: 'You can run this tour again any time, from "Me".'}
      ]);
    }
    function startFull() {
      if (blocked()) return;
      const back = page.hidden ? null : (pageStack[pageStack.length - 1] || 'help');
      const run = () => whenHomeReady(() => {
        if (active) return;
        start(fullDefs(), () => { if (back) showPage(back); else ensureHome(); }); // land back where we started, or on Home
      });
      if (onHome()) run(); else { goHome(); run(); }
    }
    return {isActive: () => !!active, startAuto, startFull};
  })();
  // After Home settles following the first-run wizard, run the one-time tour (once, ever).
  // Armed when a user lands on Home fresh from onboarding, so the guided tour
  // runs right after sign-up. full=true runs the walk that steps into the key
  // screens (the "explain the site" demo); the old wizard uses the short one.
  let autoTourFull = false;
  function armTour(full) { wizardJustFinished = true; autoTourFull = !!full; }
  function maybeAutoTour() {
    // Brief P1-9: no tour that opens by itself and blocks the screen. "Explain the site" (Home, Personal) starts it.
    wizardJustFinished = false; autoTourFull = false; return;
    // eslint-disable-next-line no-unreachable
    if (!wizardJustFinished || Guide.isActive()) return;
    if (!autoTourFull && P.tourShown) return; // the short auto-tour is once-only; the full sign-up demo always runs
    if (!(hub && !hub.hidden && page.hidden)) return;
    wizardJustFinished = false; // consume: one attempt per completion
    const full = autoTourFull; autoTourFull = false;
    if (full) { P.signupTourDone = true; store(); }
    setTimeout(() => { try { full ? Guide.startFull() : Guide.startAuto(); } catch (_) {} }, 400);
  }

  /* ================================================================
     START-UP
     ================================================================ */
  /* Hold a page just tall enough that what is on screen right now stays put after a tap shortens it —
     never taller than the bottom of the current screen (no empty area to scroll into), and the hold
     shrinks away as the person scrolls up, so it never leaves a blank block behind. */
  window.__mpHoldHeight = function (inner, sc) {
    try {
      const need = () => Math.ceil(sc.scrollTop + sc.clientHeight - (inner.getBoundingClientRect().top - (sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top) + sc.scrollTop));
      const h0 = need(); if (h0 <= 0) return;
      inner.style.minHeight = h0 + 'px';
      if (inner.__mpHoldOn) return; inner.__mpHoldOn = true;
      const target = sc === document.scrollingElement ? window : sc;
      const onScroll = () => {
        const cur = parseFloat(inner.style.minHeight) || 0, n = need();
        if (!cur) return done();
        if (n < cur) { if (n <= 0) return done(); inner.style.minHeight = n + 'px'; }
      };
      const done = () => { inner.style.minHeight = ''; inner.__mpHoldOn = false; target.removeEventListener('scroll', onScroll); };
      target.addEventListener('scroll', onScroll, {passive: true});
      // once the real content is again taller than the held height, the hold is pointless — drop it
      setTimeout(function chk() { if (!inner.__mpHoldOn) return; const kids = [...inner.children].reduce((s, k) => s + k.offsetHeight, 0); if (kids >= (parseFloat(inner.style.minHeight) || 0)) done(); else setTimeout(chk, 1500); }, 800);
    } catch (_) {}
  };

  /* Hebrew address on screen follows the person's choice. Much of the content is written in the
     masculine ("אם אתה לומד") or with slash forms ("לוחם/ת"). When the person chose feminine, the
     text on screen is adapted ("אם את לומדת", "לוחמת"); masculine drops the slash forms ("לוחם");
     "doesn't matter" leaves everything as written. What people type (fields) and the chat are not
     touched — the AI gets its own instruction. Idempotent: adapted text is never adapted again. */
  const GENDER_VERB_F = {'מחפש': 'מחפשת', 'לומד': 'לומדת', 'חושב': 'חושבת', 'גר': 'גרה', 'שוקל': 'שוקלת', 'עובד': 'עובדת', 'צריך': 'צריכה', 'יודע': 'יודעת', 'מתכנן': 'מתכננת', 'זכאי': 'זכאית', 'משוחרר': 'משוחררת', 'מוכן': 'מוכנה', 'בטוח': 'בטוחה', 'יכול': 'יכולה', 'מעוניין': 'מעוניינת', 'רשום': 'רשומה', 'מגיש': 'מגישה', 'מתחיל': 'מתחילה', 'נמצא': 'נמצאת', 'הולך': 'הולכת', 'מרגיש': 'מרגישה', 'עייף': 'עייפה', 'בודד': 'בודדה', 'מוכר': 'מוכרת', 'משרת': 'משרתת', 'מכיר': 'מכירה', 'שומע': 'שומעת', 'רואה': 'רואה', 'רוצה': 'רוצה', 'נוטה': 'נוטה', 'גאה': 'גאה', 'מסוגל': 'מסוגלת', 'לבד': 'לבד', 'חייל': 'חיילת', 'לוחם': 'לוחמת', 'סטודנט': 'סטודנטית', 'עצמאי': 'עצמאית', 'שכיר': 'שכירה', 'נשוי': 'נשואה', 'חוסך': 'חוסכת', 'בודק': 'בודקת', 'מתלבט': 'מתלבטת', 'מכוון': 'מכוונת', 'בוחר': 'בוחרת', 'מחליט': 'מחליטה', 'מסתדר': 'מסתדרת', 'מתכונן': 'מתכוננת', 'מוכנה': 'מוכנה', 'מעדיף': 'מעדיפה', 'מקבל': 'מקבלת', 'מסיים': 'מסיימת'};
  const GENDER_FUT_F = {'תוכל': 'תוכלי', 'תרצה': 'תרצי', 'תקבל': 'תקבלי', 'תצטרך': 'תצטרכי', 'תלמד': 'תלמדי', 'תעבוד': 'תעבדי', 'תתכונן': 'תתכונני', 'תבחר': 'תבחרי', 'תמצא': 'תמצאי', 'תגיש': 'תגישי', 'תבדוק': 'תבדקי', 'תחסוך': 'תחסכי', 'תתחיל': 'תתחילי', 'תממן': 'תממני', 'תשמור': 'תשמרי', 'תספר': 'תספרי', 'תחשוב': 'תחשבי', 'תגיע': 'תגיעי'};
  const GENDER_PHRASE_F = [['אם זה אתה', 'אם זו את'], ['זה אתה', 'זו את'], ['היית מוכר', 'היית מוכרת'], ['כחייל בודד', 'כחיילת בודדה'], ['הייתי חייל בודד', 'הייתי חיילת בודדה'], ['לא יודע', 'לא יודעת'], ['לא בטוח', 'לא בטוחה'], ['לא מתכנן', 'לא מתכננת'], ['די בטוח', 'די בטוחה'], ['ממש בטוח', 'ממש בטוחה'], ['עוד בודק', 'עוד בודקת'], ['פשוט עייף', 'פשוט עייפה'], ['כבר עובד', 'כבר עובדת'], ['מוכן לגור', 'מוכנה לגור']];
  const FINAL_TO_MID = {'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ'};
  const HEB = '֐-׿';
  const reSlash = new RegExp('([' + HEB + '"׳״\']+)/(ת|ה|ית|י|ות)(?![' + HEB + '])', 'g');
  // bug #7: one optional word between the pronoun and the verb ("אתה כבר עובד", "אני עדיין לומד")
  const rePair = new RegExp('(^|[^' + HEB + '])(ו|ש|כש|וש)?(אתה|אני) (?:(כבר|לא|עדיין|גם|עוד) )?([' + HEB + ']+)', 'g');
  // gender not chosen: the common slash forms read as neutral Hebrew instead (bug report, 2 Dec 2026)
  const GENDER_NEUTRAL = [['כי את/ה סטודנט/ית ומשרת/ת במילואים', 'בגלל הלימודים והמילואים'], ['כי את/ה לומד/ת הנדסאים ומשרת/ת במילואים', 'בגלל לימודי ההנדסאים והמילואים'],
    ['סטודנט/ית במילואים שעוד לא ביקש/ה', 'סטודנטים במילואים שעוד לא ביקשו'], ['אם את/ה משרת/ת מילואים', 'למי שמשרת במילואים'], ['את/ה משרת/ת במילואים', 'יש שירות מילואים'],
    ['כבר לומד/ת ומשרת/ת', 'כבר בלימודים ובמילואים'], ['אני מרגיש/ה תקוע/ה', 'יש תחושה של תקיעות'], ['את/ה כאן', 'כאן עכשיו'], ['תושב/ת', 'תושב'], ['סטודנט/ית', 'סטודנט'], ['אני לא מרגיש/ה בסדר', 'לא טוב לי עכשיו'], ['מרגיש/ה טוב, אני מסתדר/ת', 'הכול טוב, מסתדרים'], ['עדיין לא יודע/ת', 'עדיין לא ידוע לי'], ['עוד לא יודע/ת', 'עוד לא ידוע לי'],
    ['לא יודע/ת', 'לא ידוע לי'], ['לא בטוח/ה', 'לא בטוח לי'], ['ספר/י לי', 'אפשר לספר לי'], ['ספר/י על', 'אפשר לספר על'], ['לתושב/ת', 'לתושבי ישראל'], ['תומך/ת לחימה', 'תומך לחימה'],
    ['לוחם/ת', 'שירות קרבי'], ['חייל/ת בודד/ה', 'חייל בודד'], ['משרת/ת מילואים', 'שירות מילואים'],
    ['איך את/ה מרגיש/ה', 'איך ההרגשה'], ['ואיך את/ה עובד/ת', 'וסגנון העבודה שלך'], ['איך את/ה עובד/ת', 'סגנון העבודה שלך'], ['כבודד/ה', 'כחייל בודד'],
    ['לרכז/ת', 'לרכזות או לרכזי'], ['ספר/י', 'אפשר לספר']];
  const GENDER_NEUTRAL_START = [['סטודנט/ית', 'לימודים (סטודנט)'], ['עובד/ת ', 'עבודה '], ['מחפש/ת ', 'חיפוש '], ['לא עובד/ת כרגע', 'לא בעבודה כרגע']]; // labels only: at the start of a line
  function genderText(t, g) {
    if (!t || !/[֐-׿]/.test(t)) return t;
    let s = t;
    if (g === 'n') { if (s.indexOf('/') < 0) return s; GENDER_NEUTRAL.forEach(([a, b]) => { if (s.indexOf(a) >= 0) s = s.split(a).join(b); }); if (s.trim().length <= 40) GENDER_NEUTRAL_START.forEach(([a, b]) => { if (s.trim().indexOf(a) === 0) s = s.replace(a, b); }); return s; }
    // slash forms: "לוחם/ת" → לוחמת (f) / לוחם (m); "את/ה" → את / אתה
    s = s.replace(/את\/ה(?![֐-׿])/g, g === 'f' ? 'את' : 'אתה');
    s = s.replace(reSlash, (m, w, suf) => {
      if (g === 'm') return w;
      const base = FINAL_TO_MID[w.slice(-1)] ? w.slice(0, -1) + FINAL_TO_MID[w.slice(-1)] : w;
      return suf === 'ות' ? base + 'ת' : base + suf;
    });
    if (g !== 'f') return s;
    // pronoun + verb pairs first (bug #7): a phrase pass that ran first changed only the verb and left "אתה … עובדת"
    s = s.replace(rePair, (m, p, pre, pron, mid, w) => GENDER_VERB_F[w] ? p + (pre || '') + (pron === 'אתה' ? 'את' : 'אני') + ' ' + (mid ? mid + ' ' : '') + GENDER_VERB_F[w] : m);
    GENDER_PHRASE_F.forEach(([a, b]) => { if (s.indexOf(a) >= 0) s = s.replace(new RegExp('(^|[^' + HEB + '])' + a + '(?![' + HEB + '])', 'g'), (m, p) => p + b); });
    // "אתה X" / "אני X" → feminine only when the whole pair is known; an unknown verb is left as written,
    // so the screen never shows a mixed form like "את מחליט" (brief P0-5). Texts are written gender-aware at
    // the source (gword / neutral wording); this pass only completes known pairs and the slash forms.
    return s;
  }
  const genderNow = () => { try { const a = window.TCProfile && window.TCProfile.get().me.address; if (a === 'f' || a === 'm') return a; if (a === 'n') return 'n'; } catch (_) {} return P.gender === 'f' || P.gender === 'm' ? P.gender : 'n'; };
  const GENDER_SKIP = 'input, textarea, [contenteditable], script, style, #chat, #composer, .cv-paper, .cv-preview, [data-no-gender]';
  function genderizeTree(root) {
    const g = genderNow(); if (!root) return;
    const walk = node => {
      if (node.nodeType === 3) { const v = node.nodeValue, nv = genderText(v, g); if (nv !== v) node.nodeValue = nv; return; }
      if (node.nodeType !== 1 || (node.matches && node.matches(GENDER_SKIP))) return;
      ['placeholder', 'aria-label', 'title'].forEach(at => { const v = node.getAttribute && node.getAttribute(at); if (v) { const nv = genderText(v, g); if (nv !== v) node.setAttribute(at, nv); } });
      for (let k = node.firstChild; k; k = k.nextSibling) walk(k);
    };
    walk(root);
  }
  window.MomentumGenderText = genderText;
  (function watchGender() {
    let queued = new Set(), timer = 0;
    const flush = () => { timer = 0; const list = [...queued]; queued.clear(); list.forEach(n => { if (n.isConnected) genderizeTree(n); }); };
    const mo = new MutationObserver(muts => {
      muts.forEach(m => {
        if (m.type === 'characterData') { const el = m.target.parentElement; if (el && !el.closest(GENDER_SKIP)) queued.add(m.target); }
        else m.addedNodes.forEach(n => { const el = n.nodeType === 1 ? n : n.parentElement; if (el && !el.closest(GENDER_SKIP)) queued.add(n); });
      });
      if (queued.size && !timer) timer = requestAnimationFrame(flush);
    });
    const start = () => ['plusPage', 'companionHomeHub'].forEach(id => { const el = document.getElementById(id); if (el) { mo.observe(el, {childList: true, subtree: true, characterData: true}); genderizeTree(el); } });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
  /* Tap safety net against "the screen jumps when I tap". Many screens rebuild themselves on a tap
     (a chip, a checkbox, an answer). After the tap, if the same control — or its rebuilt twin on the
     same screen (same question/heading) — moved, scroll back so it stays under the finger. Real screen
     changes (next question, new page) have a different heading and are left alone; deliberate
     scrollIntoView/scrollTo calls made during the tap are respected. The chat is excluded. */
  (function tapNoJump() {
    let intentAt = 0; const mark = () => { intentAt = Date.now(); };
    try {
      const siv = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function () { mark(); return siv.apply(this, arguments); };
      const wst = window.scrollTo; window.scrollTo = function () { mark(); return wst.apply(this, arguments); };
      if (Element.prototype.scrollTo) { const est = Element.prototype.scrollTo; Element.prototype.scrollTo = function () { mark(); return est.apply(this, arguments); }; }
    } catch (_) {}
    const scrollerOf = el => { for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) { const oy = getComputedStyle(n).overflowY; if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 2) return n; } return document.scrollingElement || document.documentElement; };
    const clean = s => String(s || '').replace(/[✓✔✕×]/g, '').replace(/\s+/g, ' ').trim();
    const sig = el => el.tagName + '|' + clean((el.getAttribute('class') || '').replace(/(^|\s)(is-on|is-active|is-open|on|active|sel|selected|checked|done|cur)(?=\s|$)/g, ' ')) + '|' + (el.getAttribute('data-value') || el.getAttribute('name') || el.id || '') + '|' + clean(el.textContent).slice(0, 60);
    const headOf = el => { const box = el.closest('fieldset, .plus-card, section, form, .ob-screen, .tcp-root, .plus-page, #plusPage'); const hd = box && box.querySelector('h1, h2, h3, legend, .gd-q, .ob-q, .ob-title'); return hd ? clean(hd.textContent).slice(0, 90) : ''; };
    document.addEventListener('click', e => {
      const t = e.target && e.target.closest && e.target.closest('button, [role="button"], input, label, summary, select, .plus-chip');
      if (!t || t.closest('#chat, #composer, [data-nav], .plus-back, .plus-wiz-next, .plus-wiz-back, nav, .plus-nav')) return;
      if (!t.closest('#plusPage, .tcp-root, #welcome, .ob-root, .plus-hub, #hub')) return;
      const sc = scrollerOf(t), top0 = t.getBoundingClientRect().top, s = sig(t), hd = headOf(t), t0 = Date.now();
      // if the tap shortens the page (a filter, a collapse), the browser would snap the view up — hold the height
      try { const inner = t.closest('#plusPage') && document.querySelector('#plusPage .plus-inner'); if (inner && sc.scrollTop > 0) window.__mpHoldHeight(inner, sc); } catch (_) {}
      const twins = () => [...document.querySelectorAll(t.tagName.toLowerCase())].filter(x => sig(x) === s);
      const tw0 = twins(), idx = tw0.indexOf(t), n0 = tw0.length;
      setTimeout(() => requestAnimationFrame(() => {
        if (intentAt >= t0) return;                           // the screen scrolled on purpose
        let el = t.isConnected ? t : null;
        if (!el) { const c = twins(); el = c.length === n0 ? c[idx] || null : null; }   // same layout only — never guess between look-alikes
        if (!el || el.closest('[hidden]') || headOf(el) !== hd) return;   // a different screen now
        const d = el.getBoundingClientRect().top - top0;
        if (Math.abs(d) < 24) return;
        const sc2 = el.isConnected ? scrollerOf(el) : sc;
        try { sc2.scrollTop += d; } catch (_) {}
      }), 0);
    }, true);
  })();
  window.MomentumUserGender = () => (P && (P.gender === 'f' || P.gender === 'm')) ? P.gender : '';
  function paintAll() { applyDisplay(); paintNav(); paintTools(); paintOffline(); paintChatHead(); if (!hub.hidden) renderHome(); }
  // One-shot AI text (CV wording, interview feedback). Uses the same consent gate as the chat; nothing is sent without approval.
  async function aiText(system, prompt, maxTokens) {
    if (P.infoOnly) throw new Error(tr('Information-only mode is on.', 'מצב "מידע בלבד" פעיל.'));
    if (!window.MomentumAIConsent || typeof CONFIG === 'undefined') throw new Error(tr('AI is not available here.', 'ה-AI לא זמין כאן.'));
    if (/[\u0590-\u05FF]/.test(String(system || '') + String(prompt || ''))) system = String(system || '') + ' Hebrew: "someone" is always מישהו — never מישהת or slash forms. ' + (P.gender === 'f' ? 'Address the user in feminine Hebrew.' : P.gender === 'm' ? 'Address the user in masculine Hebrew.' : 'Gender unknown: prefer wording with no gender, never slash forms like מרגיש/ה.');
    const res = await window.MomentumAIConsent.request({model: CONFIG.MODEL, max_tokens: maxTokens || 900, system, messages: [{role: 'user', content: prompt}]}, CONFIG.API_URL, S.lang, {interactive: true});
    if (!res.ok) { let sm = ''; try { const ej = await res.json(); sm = ej && ej.error && typeof ej.error.message === 'string' ? ej.error.message.slice(0, 240) : ''; } catch (_) {} throw new Error(sm && res.status >= 400 && res.status < 500 && /[\u0590-\u05FF]/.test(sm) ? sm : 'HTTP ' + res.status); }
    const data = await res.json();
    const text = (typeof window.fixHebrewSlips === 'function' ? window.fixHebrewSlips : (x => x))((data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim());
    if (!text) throw new Error(tr('No reply', 'לא התקבלה תשובה'));
    return text;
  }
  const TOOL_CTX = {h, btn, tr, he, icon, illu, put, P, store, toast, saveAction, showPage, openTopic, KB, money, section, list, askButton, aiText, Journey, goChat, todayStr, PAGES};
  [window.MomentumTools, window.MomentumCV, window.MomentumInterview, window.MomentumProfileUI, window.MomentumGuided, window.MomentumPath, window.MomentumCatalogs, window.MomentumOnboarding, window.MomentumVault].forEach(factory => {  // onboarding-signup: MomentumOnboarding last so its PAGES.onboarding overrides the old wizard
    if (typeof factory !== 'function') return;
    try { const T = factory(TOOL_CTX); Object.assign(PAGES, T.pages || {}); Object.assign(PAGE_HEAD, T.heads || {}); if (factory === window.MomentumTools && T && typeof T.aiScholarships === 'function') toolsAPI = T; }
    catch (e) { console.warn('tools', e); }
  });
  /* ================================================================
     ONE CLEAR STRUCTURE (owner's declutter brief, 2 Dec 2026)
     Five areas in the bottom bar, "Me" in the header, the chat as a floating button,
     a calm Home with the three next steps, and one store behind every screen.
     Nothing is removed: every screen keeps its id and opens inside its area and tab.
     ================================================================ */
  var RT = window.MomentumRoutes;
  var Canon = window.TCTaskCanon;
  // one word for one thing (brief §6): headings are nouns, buttons are verbs
  Object.assign(PAGE_HEAD, {
    owed: {icon: 'wallet', title: ['What I get', 'מגיע לי']},
    plan: {icon: 'map', title: ['My plan', 'התוכנית שלי']},
    workstudy: {icon: 'briefcase', title: ['Work & study', 'עבודה ולימודים']},
    life: {icon: 'lifebuoy', title: ['Life & help', 'חיים ועזרה']},
    me: {icon: 'person', title: ['Me', 'אני']},
    journeyview: {icon: 'map', title: ['Goals, education and CVs', 'מטרות, השכלה וקורות חיים']},
    skillsview: {icon: 'star', title: ['Strengths questionnaire', 'שאלון החוזקות']},
    money: {icon: 'coins', title: ['My money', 'הכסף שלי']},
    rights: {icon: 'wallet', title: ['My rights', 'הזכויות שלי']},
    total: {icon: 'bag', title: ['The full breakdown', 'הפירוט המלא']},
    matches: {icon: 'bag', title: ['Benefits that fit me', 'הטבות שמתאימות לי']},
    mytasks: {icon: 'listcheck', title: ['Tasks', 'משימות']},
    guide: {icon: 'book', title: ['The task list', 'רשימת המשימות']},
    afterlist: {icon: 'check', title: ['The task list', 'רשימת המשימות']},
    help: {icon: 'person', title: ['Display, privacy and data', 'תצוגה, פרטיות ונתונים']},
    guided: {icon: 'compass', title: ['Build my plan', 'לבנות את התוכנית']},
    path: {icon: 'map', title: ['Goals & path', 'מטרות ומסלול']},
    profile: {icon: 'star', title: ['My strengths', 'החוזקות שלי']},
    tools: {icon: 'bulb', title: ['All tools A–Z', 'כל הכלים א-ת']},
    practical: {icon: 'briefcase', title: ['Work & study', 'עבודה ולימודים']}
  });
  function pageTitle(id) { const hd = PAGE_HEAD[id]; if (hd && hd.title) return tr(hd.title[0], hd.title[1]); const t = (window.MomentumToolList ? window.MomentumToolList() : []).find(x => x.id === id); return t ? t.name : id; };
  function pageWhy(id) { const t = (window.MomentumToolList ? window.MomentumToolList() : []).find(x => x.id === id); return t && t.why ? t.why : ''; };
  function modeNow() { try { return window.TCStore ? window.TCStore.select.mode() : ''; } catch (_) { return ''; } };
  function tabShown(t) { return (!t.when || t.when === modeNow()) && t.pages.some(p => PAGES[p]); }

  /* ---------- relevance (brief §5): "for you" / "maybe" / "not relevant now" — nothing disappears ---------- */
  function relevance(pid) {
    let p = null; try { p = window.TCProfile ? window.TCProfile.get() : null; } catch (_) {}
    const G = (p && p.goals && p.goals.selected) || [], mode = modeNow();
    const lone = !!(p && p.groups && p.groups.lone), hesder = !!(p && p.service && p.service.track === 'hesder');
    if (pid === 'mygroup') return (lone || hesder) ? 'for' : 'no';
    if (pid === 'predischarge') return mode === 'pre' ? 'for' : 'no';
    const WANT = {study: ['studies', 'fieldquiz', 'degrees', 'courses', 'scholarships', 'studypaths', 'psychometric'], bagrut_psy: ['psychometric', 'studies', 'studypaths'],
      job: ['work', 'cv', 'interviewsim', 'employers', 'professions', 'workerrights'], fast_money: ['prefwork', 'employers', 'work', 'cv'], business: ['entrepreneurship'],
      big_trip: ['bigtrip', 'travel'], own_place: ['apartment', 'costliving', 'insurance'], money_order: ['money', 'budgetplan', 'grantplan', 'deposit', 'payslip'],
      unsure: ['fieldquiz', 'lost', 'guided', 'profile'], rest: ['feel', 'mentoring'], driving: ['money', 'deposit'], marriage: ['budgetplan', 'apartment']};
    if (G.some(g => (WANT[g] || []).includes(pid))) return 'for';
    if (!G.length && ['fieldquiz', 'lost', 'guided', 'matches', 'money'].includes(pid)) return 'for';
    if (['matches', 'money', 'mytasks', 'deadlines'].includes(pid)) return 'for';
    return 'maybe';
  }

  /* ---------- the tabs on top of every screen (replaces the old "families") ---------- */
  function goTab(pid, id) {
    if (pid === id) return;
    if (pageStack[pageStack.length - 1] === id) pageStack.pop();
    famSwitch = true; showPage(pid);
  }
  function areaBar(id) {
    const RT = window.MomentumRoutes, loc = RT && RT.areaOf(id); if (!loc || !loc.area || !loc.area.tabs || !loc.area.tabs.length) return null;
    const A = loc.area, tabs = A.tabs.filter(t => tabShown(t) || t === loc.tab);
    const first = t => t.pages.find(p => PAGES[p]);
    const row1 = h('div', {class: 'plus-subtabs', role: 'tablist', 'aria-label': tr(A.en, A.he)},
      h('button', {type: 'button', role: 'tab', class: 'plus-subtab' + (!loc.tab ? ' on' : ''), 'aria-selected': String(!loc.tab), onclick: () => goTab(A.id, id)}, tr('All', 'הכול')),
      ...tabs.map(t => h('button', {type: 'button', role: 'tab', class: 'plus-subtab' + (loc.tab === t ? ' on' : ''), 'aria-selected': String(loc.tab === t), onclick: () => goTab(first(t), id)}, tr(t.en, t.he))));
    const inTab = loc.tab ? loc.tab.pages.filter(p => PAGES[p] && p !== 'afterlist') : [];
    const row2 = inTab.length > 1 ? h('div', {class: 'plus-family plus-tabpages', role: 'group', 'aria-label': tr('In this tab', 'בלשונית הזאת')},
      inTab.map(p => h('button', {type: 'button', class: 'plus-family-b' + (p === id || (id === 'afterlist' && p === 'guide') ? ' on' : ''), 'aria-pressed': String(p === id), onclick: () => goTab(p, id)}, pageTitle(p)))) : null;
    return h('div', {class: 'plus-areabar'}, row1, row2);
  }
  // no dead ends (brief §6 EmptyState): every screen ends with where to go next
  function nextBox(id) {
    const RT = window.MomentumRoutes, loc = RT && RT.areaOf(id); if (!loc || !loc.tab || id === 'onboarding') return null;
    const L = loc.tab.pages.filter(p => PAGES[p] && p !== 'afterlist'), i = L.indexOf(id === 'afterlist' ? 'guide' : id);
    const nxt = i >= 0 && i < L.length - 1 ? L[i + 1] : null;
    const otherTab = loc.area.tabs.filter(tabShown).find(t => t !== loc.tab);
    return h('nav', {class: 'plus-next', 'aria-label': tr('What next', 'מה הלאה')},
      h('h2', {}, tr('What next', 'מה הלאה')),
      h('div', {class: 'plus-row'},
        nxt ? btn(pageTitle(nxt) + (he() ? ' ‹' : ' ›'), () => goTab(nxt, id), 'plus-btn') : (otherTab ? btn(tr(otherTab.en, otherTab.he) + (he() ? ' ‹' : ' ›'), () => goTab(otherTab.pages.find(p => PAGES[p]), id), 'plus-btn') : null),
        btn(tr('All of ', 'כל ') + tr(loc.area.en, loc.area.he), () => goTab(loc.area.id, id), 'plus-link'),
        btn(tr('Home', 'לבית'), () => goHome(), 'plus-link')));
  }

  /* ---------- the four area screens: a few things for you, then everything in the area ---------- */
  function areaPage(aid) {
    return function () {
      const A = RT.area(aid), wrap = h('div', {class: 'plus-area'});
      if (!A) return wrap;
      put(wrap, h('p', {class: 'plus-soft plus-pill'}, tr(A.why[0], A.why[1])));
      const all = [], seen = new Set(), hiddenTab = new Set();
      // a tab that is not for you now (before discharge, for someone already out) still opens from "not relevant now"
      A.tabs.forEach(t => t.pages.forEach(p => { if (PAGES[p] && p !== 'afterlist' && !seen.has(p)) { seen.add(p); all.push([p, t]); if (!tabShown(t)) hiddenTab.add(p); } }));
      const rel = p => hiddenTab.has(p) ? 'no' : relevance(p);
      const forYou = all.filter(([p]) => rel(p) === 'for').slice(0, 5);
      const card = p => h('button', {type: 'button', class: 'plus-area-card', onclick: () => showPage(p)}, icon((PAGE_HEAD[p] && PAGE_HEAD[p].icon) || 'compass', 'plus-area-ico'),
        h('span', {}, h('strong', {}, pageTitle(p)), pageWhy(p) ? h('small', {}, pageWhy(p)) : null));
      if (forYou.length) put(wrap, h('section', {class: 'plus-card plus-for-you'}, h('h2', {}, tr('For you', 'בשבילך')), h('div', {class: 'plus-area-grid'}, forYou.map(([p]) => card(p)))));
      const shownFor = new Set(forYou.map(x => x[0]));
      const rest = all.filter(([p]) => !shownFor.has(p) && rel(p) !== 'no');
      const sec = h('section', {class: 'plus-card'}, h('h2', {}, tr('Everything in this area', 'כל הכלים באזור')));
      A.tabs.filter(tabShown).forEach(t => {
        const L = rest.filter(([, tt]) => tt === t).map(([p]) => p); if (!L.length) return;
        sec.append(h('h3', {class: 'plus-area-tab'}, tr(t.en, t.he)), h('div', {class: 'plus-chips plus-area-list'}, L.map(p => h('button', {type: 'button', class: 'plus-chip', onclick: () => showPage(p)}, pageTitle(p)))));
      });
      put(wrap, sec);
      const no = all.filter(([p]) => rel(p) === 'no');
      if (no.length) put(wrap, h('details', {class: 'plus-card plus-not-now'}, h('summary', {}, tr('Not relevant to me now', 'לא רלוונטי לי עכשיו') + ' (' + no.length + ')'),
        h('div', {class: 'plus-chips'}, no.map(([p]) => h('button', {type: 'button', class: 'plus-chip', onclick: () => showPage(p)}, pageTitle(p))))));
      if (aid === 'life') wrap.prepend(distressBtn());
      return wrap;
    };
  }
  ['owed', 'plan', 'workstudy', 'life'].forEach(a => { PAGES[a] = areaPage(a); });

  /* ---------- the journey and the strengths questionnaire, inside the app (no separate shell) ---------- */
  const frameView = (src, label) => () => h('div', {class: 'plus-frame-wrap'}, h('iframe', {class: 'plus-frame', src: src(), title: label(), loading: 'eager'}));
  PAGES.journeyview = frameView(() => './my-journey.html?embed=1&lang=' + S.lang + (window.__mpJTab ? '#' + window.__mpJTab : ''), () => pageTitle('journeyview'));
  PAGES.skillsview = frameView(() => './skills-business.html?embed=1&lang=' + S.lang, () => pageTitle('skillsview'));

  /* ---------- "Me": details, what the app knows, display, privacy, backup, the app, all tools ---------- */
  PAGES.me = function () {
    const wrap = h('div'), row = (...k) => h('div', {class: 'plus-row'}, ...k);
    const sec = (title, text, ...k) => h('section', {class: 'plus-card plus-me-sec'}, h('h2', {}, title), text ? h('p', {class: 'plus-muted'}, text) : null, row(...k));
    put(wrap,
      sec(tr('My details', 'הפרטים שלי'), P.name ? (P.name + ' · ' + stageLine()) : tr('Name, service, goals and what you need.', 'שם, שירות, מטרות ומה שחשוב לך.'),
        PAGES.onboarding ? btn(tr('Edit my details', 'לערוך את הפרטים'), () => showPage('onboarding'), 'plus-btn primary') : null,
        PAGES.guided ? btn(tr('Change my guidance answers', 'לשנות את התשובות בהכוונה'), () => showPage('guided'), 'plus-btn') : null),
      guidanceDone() ? null : h('div', {class: 'plus-me-fit'}, finishFitButton()),
      PAGES.aboutme ? sec(tr('What the app knows about me', 'מה האפליקציה יודעת עליי'), tr('Everything saved about you on this phone, in one place.', 'כל מה שנשמר עליך בטלפון הזה, במקום אחד.'), btn(tr('Open', 'לפתוח'), () => showPage('aboutme'), 'plus-btn')) : null,
      sec(tr('Display and accessibility', 'תצוגה ונגישות'), tr('Dark mode, text size, contrast, underlined links, less motion.', 'מצב כהה, גודל טקסט, ניגודיות, הדגשת קישורים, פחות תנועה.'), btn(tr('Change', 'לשנות'), () => showPage('help'), 'plus-btn')),
      sec(tr('Privacy and AI', 'פרטיות ו-AI'), tr('What is shared with the AI, and turning it on or off. Everything else stays on this phone.', 'מה משותף עם ה-AI, והפעלה או כיבוי. כל השאר נשאר בטלפון הזה.'), btn(tr('Privacy settings', 'הגדרות פרטיות'), () => { showPage('help'); setTimeout(() => { try { const t = [...document.querySelectorAll('#plusPage h2, #plusPage summary')].find(x => /פרטיות|Privacy|AI/.test(x.textContent)); if (t) t.scrollIntoView({block: 'start'}); } catch (_) {} }, 60); }, 'plus-btn')),
      sec(tr('Backup and restore', 'גיבוי ושחזור'), tr('An encrypted backup with your password, and getting it back on a new phone.', 'גיבוי מוצפן בסיסמה שלך, והחזרה שלו בטלפון חדש.'),
        PAGES.backup ? btn(tr('Backup', 'גיבוי'), () => showPage('backup'), 'plus-btn') : null, PAGES.restore ? btn(tr('Restore', 'שחזור'), () => showPage('restore'), 'plus-btn') : null),
      PAGES.install ? sec(tr('The app on my phone', 'אפליקציה בטלפון'), tr('Add it to the home screen; it also works offline.', 'להוסיף למסך הבית; עובד גם בלי אינטרנט.'), btn(tr('How to add it', 'איך מוסיפים'), () => showPage('install'), 'plus-btn')) : null,
      sec(tr('Explain the app', 'הסבר על האפליקציה'), tr('A short walk through every area.', 'סיור קצר בכל האזורים.'), h('button', {type: 'button', class: 'plus-btn plus-explain-home', onclick: () => Guide.startFull()}, icon('compass', 'plus-explain-ico'), h('span', {}, tr('Start the tour', 'להתחיל את הסיור')))),
      PAGES.tools ? sec(tr('All tools A–Z', 'כל הכלים א-ת'), tr('Every tool in the app, in one list.', 'כל הכלים באפליקציה, ברשימה אחת.'), btn(tr('Open the list', 'לפתוח את הרשימה'), () => showPage('tools'), 'plus-btn')) : null,
      sec('English / עברית', null, h('a', {class: 'plus-btn', href: he() ? './index.html?lang=en&page=me' : './indexH.html?lang=he&page=me'}, he() ? 'English' : 'עברית')),
      sec(tr('Delete everything', 'למחוק הכול'), tr('Removes everything saved on this phone. Make a backup first if you want to keep it.', 'מוחק את כל מה שנשמר בטלפון הזה. כדאי לגבות קודם אם רוצים לשמור.'),
        btn(tr('To deleting', 'למחיקה'), () => { showPage('help'); setTimeout(() => { try { const t = [...document.querySelectorAll('#plusPage h2, #plusPage summary, #plusPage button')].reverse().find(x => /מחיק|למחוק|Delete/.test(x.textContent)); if (t) t.scrollIntoView({block: 'center'}); } catch (_) {} }, 60); }, 'plus-btn plus-danger')));
    return wrap;
  };

  /* ---------- the questions on Home move to the glossary (brief §2) ---------- */
  if (PAGES.glossary) {
    const origGlossary = PAGES.glossary;
    PAGES.glossary = function () {
      const body = origGlossary();
      try { const faq = quickChips(); if (faq) body.prepend(h('section', {class: 'plus-card plus-home-faq'}, h('h2', {}, tr('Common questions', 'שאלות נפוצות')), faq)); } catch (_) {}
      return body;
    };
  }

  /* ---------- one list of tasks (brief D2–D5, P5, P6, P16) ---------- */
  var GUIDE_IDS = ['w1a', 'w1b', 'w1c', 'w1d', 'w1e', 'w2a', 'w2b', 'w2c', 'w2d', 'w3a', 'w3b', 'w3c', 'w3d', 'w4a', 'w4b', 'w4c', 'm2a', 'm2b', 'm2c', 'm2d', 'm3a', 'm3b', 'm3c', 'm3d', 'm6a', 'm6b', 'm6c', 'm6d', 'y1a', 'y1b', 'y1c', 'y1d', 'y1e'];
  function taskList() {
    const todo = window.MomentumTodoItems ? window.MomentumTodoItems() : [], seen = new Set(), out = [];
    const C0 = Canon || window.TCTaskCanon, cn = (ns, id) => C0 ? C0.canon(ns, id) : ns + ':' + id, GIDS = GUIDE_IDS || [];
    todo.forEach(t => { const c = cn('after', t.id); if (!seen.has(c)) { seen.add(c); out.push({ns: 'after', id: t.id, title: t.title, page: t.page, goals: t.goals || []}); } });
    GIDS.forEach(id => { const c = cn('guide', id); if (!seen.has(c)) { seen.add(c); out.push({ns: 'guide', id, title: '', page: 'guide', goals: []}); } });
    return out;
  }
  function isDone(ns, id) { try { return window.TCStore ? window.TCStore.isDone(ns, id) : ((ns === 'after' ? P.afterChecks : P.guideChecks) || []).includes(id); } catch (_) { return false; } }
  function taskStats() { const L = taskList(); return {done: L.filter(t => isDone(t.ns, t.id)).length, total: L.length}; }
  try { if (window.TCStore) { window.TCStore.select.register('taskStats', taskStats); } } catch (_) {}
  // mark through the Home copy, so this page's copy and the store agree; one toast with "Undo" (brief P7)
  function markDone(ns, id, on, label) {
    const F = {after: 'afterChecks', guide: 'guideChecks', bn: 'bnDone', dl: 'dlDone'}[ns]; if (!F) return;
    const cur = Array.isArray(P[F]) ? P[F] : [];
    P[F] = on ? [...new Set([...cur, id])] : cur.filter(x => x !== id); store();
    if (on) toast(tr('Saved ✓', 'נשמר ✓') + (label ? ' · ' + label : ''), {undo: () => { markDone(ns, id, false); refreshHere(); }});
  }
  function refreshHere() { try { if (!page.hidden && pageStack.length) showPageNow(pageStack[pageStack.length - 1], false); else renderHome(); } catch (_) {} }

  /* ---------- the three next steps (brief §3.2): a date closing soon → an open task for your goals → a benefit that fits → your details ---------- */
  function snoozedNow(key) { const s = (P.snooze || {})[key]; return !!s && s > todayStr(); }
  function snoozeStep(key) { const d = new Date(); d.setDate(d.getDate() + 7); P.snooze = Object.assign({}, P.snooze || {}, {[key]: todayStr(d)}); store(); toast(tr('Moved to next week', 'נדחה לשבוע הבא'), {undo: () => { const s = Object.assign({}, P.snooze || {}); delete s[key]; P.snooze = s; store(); renderHome(); }}); renderHome(); }
  function nextSteps(n) {
    n = n || 3;
    const out = [], seen = new Set();
    const add = s => { if (!s || out.length >= n || seen.has(s.key) || snoozedNow(s.key)) return; seen.add(s.key); out.push(s); };
    let p = null; try { p = window.TCProfile ? window.TCProfile.get() : null; } catch (_) {}
    const G = (p && p.goals && p.goals.selected) || [];
    const onbDone = !!(p && p.onboarding && p.onboarding.status === 'done');
    const days = d => Math.ceil((d - new Date()) / 864e5);
    const left = k => k === 0 ? tr('today', 'היום') : k === 1 ? tr('tomorrow', 'מחר') : tr(k + ' days left', 'נשארו ' + k + ' ימים');
    if (!onbDone && PAGES.onboarding) add({key: 'fit', title: tr('Finish fitting the app to you', 'להשלים את ההתאמה האישית'), why: tr('A few short questions, and everything here fits you.', 'כמה שאלות קצרות, וכל מה שכאן מותאם אליך.'), go: () => showPage('onboarding')});
    // 1. a date that closes within 30 days
    try {
      let D = null;
      if (/^\d{4}-\d{2}-\d{2}/.test(P.dischargeDate || '')) D = new Date(P.dischargeDate.slice(0, 10) + 'T12:00:00');
      else if (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '')) { const [y, m] = P.dischargeMonth.split('-').map(Number); D = new Date(y, m - 1, 1); }
      if (D && window.MomentumDeadlineItems) (window.MomentumDeadlineItems(D) || []).filter(it => it.date && days(it.date) >= 0 && days(it.date) <= 30 && !(P.dlDone || []).includes(it.id))
        .sort((a, b) => a.date - b.date).forEach(it => add({key: 'dl:' + it.id, title: it.title, why: left(days(it.date)), go: () => showPage('deadlines'), done: () => markDone('dl', it.id, true, it.title)}));
    } catch (_) {}
    try { if (/^\d{4}-\d{2}-\d{2}$/.test(P.psyDate || '')) { const k = days(new Date(P.psyDate + 'T09:00:00')); if (k >= 0 && k <= 30) add({key: 'psy', title: tr('Psychometric exam', 'המבחן הפסיכומטרי'), why: left(k), go: () => showPage('psychometric')}); } } catch (_) {}
    try { if (Array.isArray(P.schSaved) && P.schSaved.length && window.MomentumSchClosing) window.MomentumSchClosing(30).filter(x => P.schSaved.includes(x.name) && x.days >= 0).forEach(x => add({key: 'sch:' + x.name, title: x.name, why: tr('Scholarship you saved · ', 'מלגה ששמרת · ') + left(x.days), go: () => showPage('scholarships')})); } catch (_) {}
    try { const J = Journey(); if (J) (J.read().actions || []).map(a => Object.assign({}, a, {due: String(a.dueDate || a.due || '')})).filter(a => a && a.title && !/^(done|achieved|completed)$/.test(a.status || '') && /^\d{4}-\d{2}-\d{2}/.test(a.due) && days(new Date(a.due.slice(0, 10) + 'T12:00:00')) >= 0 && days(new Date(a.due.slice(0, 10) + 'T12:00:00')) <= 30)
      .forEach(a => add({key: 'act:' + a.id, title: a.title, why: left(days(new Date(a.due.slice(0, 10) + 'T12:00:00'))), go: () => showPage('mytasks'), done: () => { try { J.upsert('actions', {...a, status: 'done'}); toast(tr('Saved ✓', 'נשמר ✓'), {undo: () => { try { J.upsert('actions', {...a}); } catch (_) {} renderHome(); }}); } catch (_) {} }})); } catch (_) {}
    // 2. an open task, the ones for your goals first
    try { (Array.isArray(P.planTasks) ? P.planTasks : []).forEach((t, i) => { if (t && !t.done && t.title) add({key: 'plan:' + (t.key || i), title: t.title, why: t.why || tr('From your plan', 'מהתוכנית שלך'), go: () => showPage(t.page && PAGES[t.page] ? t.page : 'mytasks'), done: () => { t.done = true; store(); toast(tr('Saved ✓', 'נשמר ✓'), {undo: () => { t.done = false; store(); renderHome(); }}); }}); }); } catch (_) {}
    try {
      const L = taskList().filter(t => t.ns === 'after' && !isDone(t.ns, t.id));
      L.sort((a, b) => ((b.goals || []).some(g => G.includes(g)) ? 1 : 0) - ((a.goals || []).some(g => G.includes(g)) ? 1 : 0));
      L.forEach(t => add({key: 'after:' + t.id, title: t.title, why: tr('From the task list', 'מרשימת המשימות'), go: () => showPage(t.page && PAGES[t.page] ? t.page : 'guide'), done: () => markDone('after', t.id, true, t.title)}));
    } catch (_) {}
    // 3. a benefit that fits you and was not handled yet
    try {
      const B = window.TCBenefits; if (B && B.match) {
        const L = (B.match().fits || []).filter(x => !(P.bnDone || []).includes(x.item.id)).sort((a, b) => (b.score || 0) - (a.score || 0));
        L.forEach(x => add({key: 'bn:' + x.item.id, title: he() ? x.item.title.he : x.item.title.en, why: x.reason ? (he() ? x.reason.he : x.reason.en) : tr('Fits you by your details', 'מתאים לך לפי הפרטים'),
          go: () => { window.__v6Focus = x.item.id; showPage('matches'); }, done: () => markDone('bn', x.item.id, true)}));
      }
    } catch (_) {}
    // 4. your details, when the guidance is still open
    if (onbDone && !guidanceDone() && PAGES.guided) add({key: 'guided', title: tr('Build your plan', 'לבנות את התוכנית שלך'), why: tr('A few questions about your goals, and the steps are ready.', 'כמה שאלות על המטרות שלך, והצעדים מוכנים.'), go: () => showPage('guided')});
    return out;
  }
  try { if (window.TCStore) window.TCStore.select.register('nextSteps', nextSteps); } catch (_) {}
  function nextStepsCard() {
    const L = nextSteps(3);
    if (!L.length) return h('section', {class: 'plus-card plus-steps'}, h('h2', {}, tr('Your next steps', 'הצעדים הבאים שלך')),
      h('p', {class: 'plus-muted'}, tr('Nothing urgent right now. Your plan is under "My plan".', 'אין כרגע משהו דחוף. התוכנית שלך נמצאת ב"התוכנית שלי".')));
    return h('section', {class: 'plus-card plus-steps', 'aria-labelledby': 'plusStepsT'}, h('h2', {id: 'plusStepsT'}, tr('Your next steps', 'הצעדים הבאים שלך')),
      h('ol', {class: 'plus-steps-list'}, L.map(s => h('li', {class: 'plus-step'},
        h('button', {type: 'button', class: 'plus-step-go', onclick: s.go}, h('strong', {}, s.title), s.why ? h('small', {}, s.why) : null),
        h('div', {class: 'plus-step-acts'},
          s.done ? h('button', {type: 'button', class: 'plus-step-done', 'aria-label': tr('Done: ', 'בוצע: ') + s.title, title: tr('Done', 'בוצע'), onclick: () => { s.done(); renderHome(); }}, '✓') : null,
          h('button', {type: 'button', class: 'plus-step-later', onclick: () => snoozeStep(s.key)}, tr('Not now', 'לא עכשיו')))))));
  }
  // one status line, three numbers from one place (brief §3.3, D14)
  function statusLine() {
    const e = profileEstimate(), sum = e ? (e.grant || 0) + (e.deposit || 0) : 0;
    const ts = taskStats();
    let mc = {fit: 0}; try { mc = window.TCStore ? window.TCStore.select.matchCounts() : mc; } catch (_) {}
    const seg = (label, val, go, cls) => h('button', {type: 'button', class: 'plus-stat-seg' + (cls ? ' ' + cls : ''), onclick: go}, h('small', {}, label), h('b', {}, val));
    return h('div', {class: 'plus-status-line', role: 'group', 'aria-label': tr('Your numbers', 'המספרים שלך')},
      sum ? seg(tr('Grant + deposit', 'מענק + פיקדון'), '≈ ' + money(sum), () => showPage('money')) : seg(tr('What I get', 'כמה מגיע לי'), tr('Work it out', 'לחשב'), () => showPage('money')),
      seg(tr('Tasks done', 'משימות שבוצעו'), h('bdi', {dir: 'ltr'}, ts.done + '/' + ts.total), () => showPage('guide')),
      seg(tr('Benefits that fit', 'הטבות מתאימות'), String(mc.fit || 0), () => showPage('matches')));
  }
  // the mood on Home is a choice of one (a radio group): five faces in one line (brief §3.4)
  function homeMood() {
    const t = todayStr(), today = P.moods.find(m => m.d === t);
    const row = h('div', {class: 'plus-mood-card plus-mood-radios', role: 'radiogroup', 'aria-label': tr('How do you feel today?', 'איך ההרגשה היום?')},
      MOODS.map(m => h('label', {class: 'plus-mood-item' + (today && today.v === m.v ? ' is-on' : '')},
        h('input', {type: 'radio', name: 'plusHomeMood', value: String(m.v), class: 'plus-sr-input', checked: (today && today.v === m.v) || undefined, onchange: () => {
          try { if (window.MomentumStats) window.MomentumStats.track('mood', String(m.v)); } catch (_) {}
          P.moods = [...P.moods.filter(x => x.d !== t), {d: t, v: m.v, note: (today && today.note) || ''}].slice(-90); store(); moodOpen = true; renderHome();
        }}), face(m), h('span', {class: 'plus-mood-label'}, he() ? m.he : m.en))));
    return h('div', {class: 'plus-mood-wrap plus-home-mood'}, h('p', {class: 'plus-hello-sub'}, tr('How are you feeling today?', 'איך ההרגשה היום?')), row, today && moodOpen ? moodResponse(today) : null);
  }
  // one notice at most (brief §3.5): the sign-up to finish, a card for before discharge, or a backup
  function homeAlert() {
    try {
      if (window.TCProfile && window.TCOnboardingLogic && window.TCOnboardingCopy) {
        const op = window.TCProfile.get().onboarding, oc = ((!he() && window.TCOnboardingCopyEn) ? window.TCOnboardingCopyEn : window.TCOnboardingCopy).home;
        if (op.status === 'in_progress') {
          let lft = typeof window.TCOnboardingLeft === 'function' ? window.TCOnboardingLeft() : null;
          if (lft == null) lft = window.TCOnboardingLogic.visibleQuestions(window.TCProfile.get()).length;
          if (lft === 0) { try { window.TCProfile.patch({'onboarding.status': 'done'}); } catch (_) {} }
        }
      }
      if (window.TCHomeCards) { const c = window.TCHomeCards({h, btn, showPage, icon}); if (c && c[0]) return c[0]; }
    } catch (_) {}
    try { const b = backupCard(); if (b) return b; } catch (_) {}
    return null;
  }

  /* ---------- the header: "Me"; the chat: a floating button ---------- */
  if (bar && !$('plusMeBtn')) bar.append(h('button', {type: 'button', id: 'plusMeBtn', class: 'plus-me-btn', onclick: () => showPage('me')}, icon('person', 'plus-me-ico'), h('span', {id: 'plusMeLabel'}, tr('Me', 'אני'))));
  if (!$('plusChatFab')) document.body.append(h('button', {type: 'button', id: 'plusChatFab', class: 'plus-chat-fab', onclick: () => goChat()}, icon('chat', 'plus-fab-ico'), h('span', {class: 'plus-fab-label', id: 'plusChatFabLabel'}, tr('Chat', "צ'אט"))));
  function paintChrome() {
    try {
      const me = $('plusMeLabel'); if (me) me.textContent = tr('Me', 'אני');
      const mb = $('plusMeBtn'); if (mb) { mb.setAttribute('aria-label', tr('Me: my details, display, privacy and backup', 'אני: הפרטים שלי, תצוגה, פרטיות וגיבוי')); if (currentNav === 'me') mb.setAttribute('aria-current', 'page'); else mb.removeAttribute('aria-current'); }
      const fab = $('plusChatFab'), fl = $('plusChatFabLabel');
      if (fl) fl.textContent = tr('Chat', "צ'אט");
      if (fab) { fab.hidden = !!P.infoOnly || currentNav === 'chat' || document.documentElement.classList.contains('mp-onb'); fab.setAttribute('aria-label', tr('Talk with the Companion', 'לדבר עם המלווה')); }
    } catch (_) {}
  }
  {
    const sn = setNav;
    setNav = function (id) { sn(id); paintChrome(); };
  }

  /* ---------- long lists: the first 20, then 20 more (brief §2) ---------- */
  var PAGE_SIZE = 20;
  function paginate(root) {
    if (!root) return;
    try { foldFilters(root); } catch (_) {}
    const PAGE_SIZE = 20;
    const units = el => {
      // a glossary is pairs: a term with its explanation
      if (el.tagName === 'DL') { const out = []; let cur = null; [...el.children].forEach(k => { if (k.tagName === 'DT') { cur = [k]; out.push(cur); } else if (cur && !k.classList.contains('plus-more-20')) cur.push(k); }); return out; }
      const kids = [...el.children].filter(k => !k.matches('.plus-more-20, h2, h3, h4, .chk-group, .v6-h, .plus-group-title'));
      const sig = k => k.tagName + '.' + (k.classList[0] || '');
      const counts = {}; kids.forEach(k => { counts[sig(k)] = (counts[sig(k)] || 0) + 1; });
      const top = Object.keys(counts).sort((x, y) => counts[y] - counts[x])[0];
      if (!top || counts[top] / Math.max(1, kids.length) < 0.6) return [];
      return kids.filter(k => sig(k) === top).map(k => [k]);
    };
    const cands = [];
    root.querySelectorAll('ul, ol, dl, div, section').forEach(el => {
      if (el.closest('.plus-areabar, .plus-next, .plus-subtabs') || el.matches('.plus-chips, .plus-row, .plus-family')) return;
      const U = units(el);
      if (U.length > PAGE_SIZE + 4 || (el._pg && U.length)) cands.push([el, U]);
    });
    cands.forEach(([el, U]) => {
      // a list inside a bigger paged list is left to its parent
      if (cands.some(([o, OU]) => o !== el && o.contains(el) && OU.length >= U.length)) return;
      if (!el._pg) {
        const more = h('button', {type: 'button', class: 'plus-btn plus-more-20'});
        el._pg = {shown: PAGE_SIZE, more};
        more.addEventListener('click', () => { el._pg.shown += PAGE_SIZE; paginate(root); });
        el.after(more);
      }
      // secondary actions behind "⋯" (brief §2): links to related records fold into one small "related" box per card
      U.forEach(u => u.forEach(foldRelated));
      const st = el._pg, left = U.length - st.shown;
      U.forEach((u, i) => u.forEach(k => k.classList.toggle('mp-pg-hide', i >= st.shown)));
      if (!st.more.isConnected) el.after(st.more);
      st.more.hidden = left <= 0;
      st.more.textContent = left > 0 ? tr('Show ' + Math.min(PAGE_SIZE, left) + ' more (' + left + ' left)', 'להציג עוד ' + Math.min(PAGE_SIZE, left) + ' (נשארו ' + left + ')') : '';
    });
  }
  // many topic chips fold under one "more filters" line; the main filter (fits you / worth checking / all) stays in view
  function foldFilters(root) {
    if (!root) return;
    root.querySelectorAll('.v6-filter:not(.v6-fit-filter), .bn-filter').forEach(row => {
      if (row._mpFold || row.closest('.plus-more-filters')) return;
      const n = row.querySelectorAll('button').length; if (n <= 8) return;
      row._mpFold = true;
      const on = [...row.querySelectorAll('button.on, button[aria-pressed="true"]')].some((b, i) => i > 0 || b !== row.querySelector('button'));
      const d = h('details', {class: 'plus-more-filters', open: on || undefined}, h('summary', {}, tr('More filters', 'עוד סינונים') + ' (' + n + ')'));
      row.replaceWith(d); d.append(row);
    });
  }
  const HANDLED_RE = /טיפלתי|טופל|handled/i;
  function foldRelated(card) {
    if (!card || card._mpFolded || card.nodeType !== 1) return; card._mpFolded = true;
    const chips = [...card.querySelectorAll('button.plus-chip')].filter(b => !HANDLED_RE.test(b.textContent) && !b.closest('.plus-more-acts'));
    [...new Set(chips.map(b => b.parentElement))].forEach(par => {
      if (!par || par === card || par.closest('.plus-more-acts')) return;
      const only = [...par.children].every(k => (k.matches('button.plus-chip') && !HANDLED_RE.test(k.textContent)) || k.matches('span, small, b, strong, i, br'));
      const n = par.querySelectorAll('button').length;
      if (!only || n < 1) return;
      const d = h('details', {class: 'plus-more-acts'}, h('summary', {}, '⋯ ' + tr('Related', 'קשור') + ' (' + n + ')'));
      par.replaceWith(d); d.append(par);
    });
  }
  // a list that grows or repaints (a filter, a search, a catalog drawn in parts) is paged again
  let pagerT = 0;
  const pager = new MutationObserver(muts => {
    if (page.hidden) return;
    if (!muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !(n.classList && n.classList.contains('plus-more-20'))))) return;
    clearTimeout(pagerT);
    pagerT = setTimeout(() => { try { paginate(page.querySelector('.plus-inner')); } catch (_) {} }, 60);
  });
  pager.observe(page, {childList: true, subtree: true});

  /* ---------- one backup (brief D11): the encrypted backup, and under it an advanced file export / import of the one store ---------- */
  if (PAGES.backup && window.TCStore) {
    const origBackup = PAGES.backup;
    PAGES.backup = function () {
      const body = origBackup();
      const file = h('input', {type: 'file', accept: 'application/json,.json', class: 'plus-sr-input', 'aria-label': tr('Choose a file to import', 'לבחור קובץ לייבוא')});
      file.addEventListener('change', () => {
        const f = file.files && file.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const doc = JSON.parse(String(rd.result || ''));
            if (!doc || doc.schema !== 'tc-store') { toast(tr('This is not a Momentum data file.', 'זה לא קובץ נתונים של מומנטום.')); return; }
            if (!confirm(tr('Replace everything on this phone with the file? This cannot be undone.', 'להחליף את כל מה שבטלפון הזה בקובץ? אי אפשר לבטל.'))) return;
            window.TCStore.replaceAll(doc); toast(tr('Imported ✓', 'יובא ✓')); setTimeout(() => location.reload(), 600);
          } catch (_) { toast(tr('The file could not be read.', 'לא הצלחנו לקרוא את הקובץ.')); }
        };
        rd.readAsText(f);
      });
      const exp = () => {
        try {
          const blob = new Blob([JSON.stringify(window.TCStore.exportAll(), null, 1)], {type: 'application/json'});
          const a = h('a', {href: URL.createObjectURL(blob), download: 'momentum-data-' + todayStr() + '.json'}); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        } catch (_) { toast(tr('Could not create the file.', 'לא הצלחנו ליצור את הקובץ.')); }
      };
      const adv = h('details', {class: 'plus-card plus-right-fold'}, h('summary', {class: 'plus-right-sum'}, h('strong', {}, tr('Advanced: a data file (JSON)', 'מתקדם: קובץ נתונים (JSON)'))),
        h('div', {class: 'plus-right-body'},
          h('p', {class: 'plus-muted'}, tr('A plain, unencrypted file of everything you filled in. Keep it somewhere safe: anyone with the file can read it.', 'קובץ רגיל, לא מוצפן, עם כל מה שמילאת. כדאי לשמור אותו במקום בטוח: מי שיש לו את הקובץ יכול לקרוא אותו.')),
          h('div', {class: 'plus-row'}, btn(tr('Export a file', 'לייצא קובץ'), exp, 'plus-btn'), h('label', {class: 'plus-btn'}, file, tr('Import a file', 'לייבא קובץ')))));
      try { body.append(adv); } catch (_) {}
      return body;
    };
  }

  /* ---------- Tasks: one place for every step (brief D5, P5) — the plan's steps, steps you saved, scholarships you starred ---------- */
  const origMyTasksCard = myTasksCard;
  PAGES.mytasks = function () {
    const wrap = h('div'), J = Journey(), t0 = todayStr();
    const dd = s => { if (!/^\d{4}-\d{2}-\d{2}/.test(s || '')) return null; return Math.ceil((new Date(String(s).slice(0, 10) + 'T12:00:00') - new Date()) / 864e5); };
    const items = [];
    (Array.isArray(P.planTasks) ? P.planTasks : []).forEach((t, i) => { if (t && t.title) items.push({key: 'plan:' + (t.key || i), title: t.title, src: tr('From your plan', 'מהתוכנית שלך'), due: t.due || '', done: !!t.done, page: t.page,
      toggle: on => { t.done = on; store(); }}); });
    try { if (J) (J.read().actions || []).forEach(a => { if (a && a.title) items.push({key: 'act:' + a.id, title: a.title, src: tr('A step you saved', 'צעד ששמרת'), due: String(a.dueDate || a.due || ''), done: /^(done|achieved|completed)$/.test(a.status || ''),
      toggle: on => { try { J.upsert('actions', {...a, status: on ? 'done' : 'todo'}); } catch (_) {} }}); }); } catch (_) {}
    try { const cl = window.MomentumSchClosing ? window.MomentumSchClosing(800) : []; (Array.isArray(P.schSaved) ? P.schSaved : []).forEach(nm => { const c = cl.find(x => x.name === nm), d = new Date(); if (c) d.setDate(d.getDate() + c.days);
      items.push({key: 'sch:' + nm, title: nm, src: tr('A scholarship you starred', 'מלגה ששמרת'), due: c ? todayStr(d) : '', done: !!(c && c.days < 0), page: 'scholarships'}); }); } catch (_) {}
    const VIEWS = [['now', tr('Now', 'עכשיו')], ['month', tr('This month', 'החודש')], ['later', tr('Later', 'אחר כך')], ['done', tr('Done', 'בוצע')]];
    const viewOf = it => { if (it.done) return 'done'; const k = dd(it.due); if (k === null) return 'now'; return k <= 7 ? 'now' : k <= 31 ? 'month' : 'later'; };
    let v = (P.uiFilters && P.uiFilters.mytasks) || 'now';
    const listBox = h('div'), chips = h('div', {class: 'plus-chips', role: 'group', 'aria-label': tr('Show', 'להציג')});
    const order = items.slice();   // fixed while the page is open: ticking does not move a step (P7)
    const paint = () => {
      chips.replaceChildren(...VIEWS.map(([k, l]) => { const n = order.filter(it => viewOf(it) === k).length; return h('button', {type: 'button', class: 'plus-chip' + (v === k ? ' on' : ''), 'aria-pressed': String(v === k), onclick: () => { v = k; P.uiFilters = Object.assign({}, P.uiFilters || {}, {mytasks: k}); store(); paint(); }}, l + ' · ' + n); }));
      const L = order.filter(it => viewOf(it) === v || (it._touched && v !== 'done'));
      listBox.replaceChildren(L.length ? h('ul', {class: 'plus-check plus-task-list'}, L.map(it => {
        const cb = it.toggle ? h('input', {type: 'checkbox', checked: it.done || undefined, 'aria-label': it.title}) : null;
        if (cb) cb.addEventListener('change', () => { it.done = cb.checked; it._touched = true; it.toggle(cb.checked); paint(); if (cb.checked) toast(tr('Saved ✓', 'נשמר ✓'), {undo: () => { it.done = false; it.toggle(false); paint(); }}); });
        const k = dd(it.due);
        return h('li', {class: it.done ? 'is-done' : ''}, h('label', {}, cb, h('span', {}, it.title, h('small', {class: 'plus-muted'}, ' · ' + it.src + (k !== null ? ' · ' + (k < 0 ? tr('date passed', 'המועד עבר') : k === 0 ? tr('today', 'היום') : tr('in ' + k + ' days', 'בעוד ' + k + ' ימים')) : '')))),
          it.page && PAGES[it.page] ? btn(tr('Open', 'לפתוח'), () => showPage(it.page), 'plus-link') : null);
      })) : h('p', {class: 'plus-muted'}, v === 'done' ? tr('Nothing marked done yet.', 'עוד לא סימנת משהו כבוצע.') : tr('Nothing here. Steps from your plan, steps you save from the chat or the dates, and scholarships you star appear here.', 'אין כאן כלום. צעדים מהתוכנית, צעדים ששומרים מהצ\'אט או מהמועדים, ומלגות שמסמנים בכוכב, מופיעים כאן.')));
    };
    paint();
    put(wrap, h('section', {class: 'plus-card'}, h('h2', {}, tr('My steps', 'הצעדים שלי')), chips, listBox));
    // the task list (the after-discharge list and the guide, as one list): progress and what is next
    try {
      const st = taskStats(), open = taskList().filter(t => t.ns === 'after' && !isDone(t.ns, t.id)).slice(0, 3);
      put(wrap, h('section', {class: 'plus-card'}, h('h2', {}, tr('The task list', 'רשימת המשימות')),
        h('p', {class: 'plus-muted'}, h('bdi', {dir: 'ltr'}, st.done + '/' + st.total), ' ' + tr('done. Next:', 'בוצעו. הבא בתור:')),
        open.length ? h('ul', {class: 'plus-list'}, open.map(t => h('li', {}, t.title))) : null,
        btn(tr('To the task list', 'לרשימת המשימות'), () => showPage('guide'), 'plus-btn primary')));
    } catch (_) {}
    // a small step for today, and the full view of the plan from the guidance
    try { const tc = todayStepCard(); if (tc) put(wrap, h('section', {class: 'plus-card'}, h('h2', {}, tr('A step for today', 'צעד להיום')), tc)); } catch (_) {}
    try { const pc = origMyTasksCard(); if (pc) put(wrap, h('details', {class: 'plus-card plus-right-fold'}, h('summary', {class: 'plus-right-sum'}, h('strong', {}, tr('The plan from the guidance, in full', 'התוכנית מההכוונה, במלואה'))), h('div', {class: 'plus-right-body'}, pc))); } catch (_) {}
    if (!items.length && PAGES.guided) put(wrap, btn(tr('Build my plan', 'לבנות את התוכנית'), () => showPage('guided'), 'plus-btn primary'));
    return wrap;
  };

  /* ---------- one store (brief §4.3): what another tab or the journey frame saved shows here at once ---------- */
  function syncInto(t, src, top) {
    Object.keys(t).forEach(k => { if (!(k in src) && !(top && k in DEFAULTS)) delete t[k]; });
    Object.keys(src).forEach(k => {
      const a = t[k], b = src[k];
      if (JSON.stringify(a) === JSON.stringify(b)) return;
      if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) syncInto(a, b, false);
      else if (Array.isArray(a) && Array.isArray(b)) { a.length = 0; b.forEach(x => a.push(x)); }
      else t[k] = b;
    });
  }
  if (window.TCStore) window.TCStore.subscribe(ev => {
    try { syncInto(P, load(), true); } catch (_) {}
    if (!ev || !ev.external) return;
    // something changed elsewhere: repaint what is on screen, unless the person is typing here
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest('#plusPage, #plusHome')) return;
    try { applyDisplay(); } catch (_) {}
    try { if (!page.hidden && pageStack.length && !/^(journeyview|skillsview)$/.test(pageStack[pageStack.length - 1])) showPageNow(pageStack[pageStack.length - 1], false); else if (page.hidden && hub && !hub.hidden) renderHome(); } catch (_) {}
  });
  window.MomentumPlus = {pageIds: () => Object.keys(PAGES), toast, promptContext, showPage, goHome, goChat, prefs: () => ({...P}), renderHome, armTour, startTour: () => { try { Guide.startFull(); } catch (_) {} } /* the sign-up's last screen starts the site tour (owner, 2 Dec 2026) */, signupTourPending: () => !P.signupTourDone, tourBusy: () => { try { return Guide.isActive() || wizardJustFinished; } catch (_) { return false; } }};
  new MutationObserver(paintAll).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  new MutationObserver(() => { if (!hub.hidden) { hidePage(); if (performance.now() - lastHomeRender > 120) renderHome(); setNav('home'); } }).observe(hub, {attributes: true, attributeFilter: ['hidden']});
  if ($('chat')) new MutationObserver(() => { if (!$('chat').hidden) { setNav('chat'); decorateTurns(); paintChatHead(); paintSavePill(); paintTools(); } }).observe($('chat'), {attributes: true, attributeFilter: ['hidden']});
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyDisplay);

  const reveal = () => requestAnimationFrame(() => requestAnimationFrame(() => { if (window.__mpReveal) window.__mpReveal(); else document.documentElement.classList.remove('mp-booting'); }));
  reveal();
  recordVisit();
  paintAll();
  decorateTurns();
  const params = new URLSearchParams(location.search);
  try { window.__mpJTab = params.get('jtab') || ''; } catch (_) {}
  const PAGE_ALIAS = {study: 'studies', education: 'studies', support: 'distress', emotional: 'distress', apply: 'work', benefits: 'rights', updates: 'rights', skills: 'profile', tasks: 'mytasks',
    settings: 'me', setting: 'me', journey: 'plan', mypath: 'path', 'my-path': 'path'}; // bug #11: the tab ids people see in links
  try { Object.keys(window.MomentumRoutes ? window.MomentumRoutes.ALIAS : {}).forEach(k => { if (!(k in PAGE_ALIAS) && k !== 'home') PAGE_ALIAS[k] = window.MomentumRoutes.ALIAS[k]; }); } catch (_) {}
  let draft = '';
  try { draft = sessionStorage.getItem('momentum-plus-draft') || ''; sessionStorage.removeItem('momentum-plus-draft'); } catch (_) {}
  if (draft) { openTopic('cv', draft); return; }
  const wantsChat = location.hash === '#chatHistory' || params.get('section') === 'updates' || params.get('view') === 'chat';
  if (params.get('view') === 'chat' && !P.infoOnly) goChat();
  // ?page= / ?page=home (and similar) simply mean Home — no "not found" message (bug report, Dec 2026)
  const HOME_IDS = ['', 'home', 'main', 'index', 'start', 'בית'];
  const pageParam = (params.get('page') || '').trim().toLowerCase(); // bug #11: ?page=Tools / TOOLS
  const cleanPageParam = () => { try { const u = new URL(location.href); u.searchParams.delete('page'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) {} };
  if (params.has('page') && HOME_IDS.includes(pageParam.toLowerCase())) cleanPageParam();
  // bug #13 / P1-10: back to the same sign-up question after a language switch or a refresh
  let resumeOnb = ''; try { resumeOnb = sessionStorage.getItem('mp-ob-cur') || ''; } catch (_) {}
  const onbOpen = (() => { try { return window.TCProfile && window.TCProfile.get().onboarding.status === 'in_progress'; } catch (_) { return false; } })();
  if (pageParam === 'chat' && !P.infoOnly) { cleanPageParam(); goChat(); }
  else if ((params.get('resume') === 'onboarding' || resumeOnb) && onbOpen && PAGES.onboarding && !pageParam && !wantsChat) { if (window.CompanionHome) window.CompanionHome.show(); showPage('onboarding'); }
  else if (params.get('view') === 'chat' && !P.infoOnly) { /* handled above */ }
  else if (pageParam && !HOME_IDS.includes(pageParam.toLowerCase()) && PAGES[PAGE_ALIAS[pageParam] || pageParam]) showPage(PAGE_ALIAS[pageParam] || pageParam);
  else if (pageParam && !HOME_IDS.includes(pageParam.toLowerCase()) && P.onboarded) { cleanPageParam(); if (window.CompanionHome) window.CompanionHome.show(); renderHome(); toast(tr('That page was not found, so here is Home.', 'הדף לא נמצא, אז חזרנו לבית.'), {clearOnNav: true}); }
  else if (!P.onboarded && !S.started && !wantsChat) { if (window.CompanionHome) window.CompanionHome.show(); showPage('onboarding'); }
  else if (!wantsChat && window.CompanionHome && !(typeof sendingUserMessage !== 'undefined' && sendingUserMessage)) { window.CompanionHome.show(); renderHome(); }
})();

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

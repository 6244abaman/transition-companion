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
    try { const v = JSON.parse(localStorage.getItem(PKEY) || 'null'); return v && typeof v === 'object' ? {...DEFAULTS, ...v} : {...DEFAULTS}; }
    catch (_) { return {...DEFAULTS}; }
  }
  // was this browser used before this page load? (read before anything here writes) — for the one-time policy notice
  const HAD_DATA = (() => { try { return ['momentum-companion-plus-v1', 'tc-profile-v2', 'momentum-ai-consent-v2', 'momentum-stats-consent-v1', 'tc-vault-v1'] /* not the journey store: it writes itself on every first load */.some(k => localStorage.getItem(k) !== null); } catch (_) { return false; } })();
  let P = load();
  /* The stage preview (Settings > "view by stage") shows the app at another stage. These three fields follow it in
     memory, so every screen that reads them moves along; a write updates the real value, and saving always stores the
     real ones. Off (the usual case): nothing changes. */
  let REAL_D = null;
  (function previewLegacy() {
    let pv = null; try { pv = window.TCProfile && window.TCProfile.preview ? window.TCProfile.preview() : null; } catch (_) {}
    if (!pv) return;
    REAL_D = {dischargeDate: P.dischargeDate || '', dischargeMonth: P.dischargeMonth || '', notDischarged: !!P.notDischarged};
    const show = {dischargeDate: pv.mode === 'post' ? pv.date : '', dischargeMonth: pv.mode === 'post' ? pv.date.slice(0, 7) : '', notDischarged: pv.mode === 'pre'};
    Object.keys(show).forEach(k => Object.defineProperty(P, k, {configurable: true, enumerable: true, get: () => show[k], set: v => { REAL_D[k] = v; }}));
  })();
  function store() { try { localStorage.setItem(PKEY, JSON.stringify(REAL_D ? {...P, ...REAL_D} : P)); return true; } catch (_) { return false; } }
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
    // a message about something kept elsewhere carries the way there (5 Dec 2026)
    if (opts && opts.go && opts.go.page && PAGES[opts.go.page]) t.append(h('button', {type: 'button', class: 'plus-toast-undo plus-toast-link', onclick: () => { t.classList.remove('show'); showPage(opts.go.page); }}, opts.go.label || ''));
    if (opts && typeof opts.undo === 'function') {
      t.append(h('button', {type: 'button', class: 'plus-toast-undo', onclick: () => { try { opts.undo(); } catch (_) {} t.classList.remove('show'); }}, tr('Undo', 'ביטול')));
    }
    t.classList.add('show');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), opts && (opts.undo || opts.link || opts.go) ? 5000 : 3800);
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
    const J = Journey(); if (!J) { toast(tr('My Journey is unavailable in this browser.', 'המסע שלי אינו זמין בדפדפן הזה.')); return null; }
    const pressed = lastPressed || document.activeElement;
    try {
      const t = String(title).slice(0, 160);
      // no duplicates: the same open step is not added twice
      const have = ((J.read() || {}).actions || []).find(a => a && a.title === t && a.status !== 'done');
      if (have) { toast(tr('Already in My tasks ✓', 'כבר נמצא ב"המשימות שלי" ✓')); markSaved(pressed, tr('In My Journey ✓', 'במסע שלי ✓')); return have; }
      const rec = J.upsert('actions', {title: t, notes: String(notes || '').slice(0, 3000), status: 'todo', dueDate: dueDate || ''});
      const added = rec && rec.actions ? rec.actions[rec.actions.length - 1] : null;
      markSaved(pressed);
      toast(tr('Saved ✓ It is in My tasks', 'נשמר ✓ זה מחכה ב"המשימות שלי"'), added && added.id && typeof J.remove === 'function' ? {go: {page: 'mytasks', label: tr('See', 'לראות')}, undo: () => {
        try { J.remove('actions', added.id); if (pressed && pressed.dataset && pressed.dataset.savedFrom) { pressed.textContent = pressed.dataset.savedFrom; pressed.classList.remove('is-saved'); pressed.removeAttribute('aria-disabled'); } } catch (_) {}
      }} : null);
      return added;
    } catch (e) { toast(tr('Could not save: ', 'השמירה נכשלה: ') + e.message); return null; }
  }
  const journeyUrl = tab => './my-journey.html?lang=' + S.lang + '#' + tab;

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
      e.grant !== null ? [tr('Grant for ' + months + ' months', 'מענק ל-' + months + ' חודשים'), money(e.grant)] : null,
      e.deposit !== null ? [tr('Deposit for ' + months + ' months', 'פיקדון ל-' + months + ' חודשים'), money(e.deposit)] : null,
      e.points ? [tr('Tax credit points', 'נקודות זיכוי במס'), (e.points[0] === e.points[1] ? e.points[0] : e.points[0] + '–' + e.points[1]) + tr(' points = ', ' נקודות = ') + (e.taxMonthly[0] === e.taxMonthly[1] ? money(e.taxMonthly[0]) : money(e.taxMonthly[0]) + '–' + money(e.taxMonthly[1])) + tr(' a month', ' לחודש')]
        : [tr('Tax credit points', 'נקודות זיכוי במס'), tr('up to 2 points = ', 'עד 2 נקודות = ') + money(2 * e.pointValue) + tr(' a month', ' לחודש')]
    ].filter(Boolean);
    return h('div', {}, h('table', {class: 'plus-table'}, h('tbody', {}, rows.map(([a, b]) => h('tr', {}, h('th', {scope: 'row'}, a), h('td', {}, b))))),
      estimateNote(e),
      h('p', {class: 'plus-muted'}, tr('By the official rates and your months of service. The personal area of the Division for Discharged Soldiers is the binding source.', 'לפי התעריפים הרשמיים וחודשי השירות שלך. האזור האישי באתר האגף לחיילים משוחררים הוא המקור הקובע.')),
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
    rights: {icon: 'wallet', title: ['What am I entitled to', 'מה מגיע לי']},
    mytasks: {icon: 'listcheck', title: ['My tasks', 'המשימות שלי']},
    practical: {icon: 'briefcase', title: ['Work / studies / money', 'עבודה / לימודים / כסף']},
    money: {icon: 'coins', title: ['Money', 'כסף']}, work: {icon: 'briefcase', title: ['Work & CV', 'עבודה וקורות חיים']},
    studies: {icon: 'compass', title: ['Studies', 'לימודים']}, travel: {icon: 'compass', title: ['Travel', 'טיולים ונסיעות']},
    family: {icon: 'talk', title: ['Relationships & family', 'מערכות יחסים ומשפחה']}, feel: {icon: 'talk', title: ['How I feel', gword('איך אני מרגיש', 'איך אני מרגישה', 'איך ההרגשה שלי')]},
    guide: {icon: 'book', title: ['Discharge guide', 'מדריך שחרור']},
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
  document.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('.plus-slim, .plus-home-btn, .plus-tool, .tk-tile, .tk-row, .plus-kit, .plus-tile, .plus-right-card, .plus-today'); lastTapped = t || null; }, true);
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
  // the 12-skill page is a separate page: its Back returns to the screen it was opened from, not to Home (owner, 5 Dec 2026)
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="skills-business.html"]'); if (!a) return;
    try { const cur = !page.hidden && pageStack[pageStack.length - 1]; if (!cur || !/^[a-z]{2,20}$/.test(cur)) return;
      const u = new URL(a.getAttribute('href'), location.href); u.searchParams.set('from', cur); a.setAttribute('href', './' + u.pathname.split('/').pop() + u.search); } catch (_) {}
  }, true);
  function showPage(id, push = true) {
    if (id !== 'onboarding') { try { sessionStorage.removeItem('mp-ob-cur'); } catch (_) {} } // only an open sign-up screen is resumed
    const sameNow = !push && pageStack[pageStack.length - 1] === id && !page.hidden;
    if (sameNow) { showPageNow(id, push); return; }
    withTransition(() => showPageNow(id, push), false);
  }
  function clearNavToast() { try { const t = $('plusToast'); if (t && t.dataset.nav) { t.classList.remove('show'); delete t.dataset.nav; } } catch (_) {} }
  // the after-discharge list and the discharge guide are one screen now (testers, Dec 2026)
  const PAGE_REDIRECT = {afterlist: 'guide'};
  let guideListFirst = false;
  // the four home areas and their pages: money (orange), work and studies (blue), the guide and dates (green), the path (red);
  // the pages about feelings get a softer paper of their own
  // entry motion runs once per visit, never again on a refresh of the same page (owner, 3 Dec 2026)
  let ttEnterTimer = 0, ttJust = null;
  document.addEventListener('change', e => { const i = e.target; if (!i || i.type !== 'checkbox' || !i.checked) return; const li = i.closest('li'); if (li) { ttJust = {k: li.textContent.trim().slice(0, 28), t: Date.now()}; li.classList.add('tt-just'); } }, true);
  // the main sum counts up to its exact value once, like a counter settling (owner, 3 Dec 2026)
  // a list redrawn after the tick still stamps the item that was ticked
  const ttMarkJust = root => { if (!ttJust || Date.now() - ttJust.t > 2500 || !root.querySelectorAll) return; root.querySelectorAll('li').forEach(li => { if (li.textContent.trim().slice(0, 28) === ttJust.k) li.classList.add('tt-just'); }); };
  try { new MutationObserver(ms => { if (!ttJust || Date.now() - ttJust.t > 2500) return; ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.tagName === 'LI') ttMarkJust(n.parentNode || n); else ttMarkJust(n); })); }).observe(document.body, {childList: true, subtree: true}); } catch (_) {}
  function countUps(root) {
    // big sums from 100 up; counts of things found (scholarships, done steps, tools) from 3 up
    root.querySelectorAll('.rs-total > .rs-num, #plusPage[data-page="deposit"] .tx-hero-big strong, #plusPage[data-page="scholarships"] .tx-hero-big strong, .chk-ring-c > strong, .tk-num').forEach(el => {
      if (el.children.length) return;
      const txt = el.textContent, m = txt.match(/^(\D*)(\d{1,3}(?:,\d{3})+|\d+)(\D*)$/);
      if (!m) return;
      const end = Number(m[2].replace(/,/g, ''));
      const big = el.matches('.rs-num, #plusPage[data-page="deposit"] .tx-hero-big strong');
      if (!(end >= (big ? 100 : 3))) return;
      const fmt = n => m[1] + Math.round(n).toLocaleString('en-US') + m[3], t0 = performance.now() + 260, dur = big ? 950 : 650;
      el.textContent = fmt(0);
      const step = now => { if (!el.isConnected) return; const p = Math.min(1, Math.max(0, (now - t0) / dur)); el.textContent = p < 1 ? fmt(end * (1 - Math.pow(1 - p, 3))) : txt; if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  const PAGE_CAT = {
    rights: 'money', money: 'money', deposit: 'money', grantplan: 'money', budgetplan: 'money', total: 'money', taxcalc: 'money', payslip: 'money', matches: 'money', moneysplit: 'money',
    practical: 'work', work: 'work', studies: 'work', interview: 'work', interviewprep: 'work', scholarships: 'work', studypaths: 'work', psychometric: 'work', fieldquiz: 'work',
    guidedstudy: 'work', guidedwork: 'work', letters: 'work', travel: 'work', apartment: 'work', profile: 'work', cv: 'work',
    guide: 'guide', afterlist: 'guide', deadlines: 'guide', summary: 'guide', mytasks: 'guide', contacts: 'guide', links: 'guide', glossary: 'guide', explain: 'guide',
    insurance: 'guide', install: 'guide', help: 'guide', settings: 'guide', tools: 'guide',
    path: 'path', guided: 'path',
    feel: 'soft', distress: 'soft', lost: 'soft', family: 'soft'
  };
  function showPageNow(id, push = true) {
    if (PAGE_REDIRECT[id] && PAGES[PAGE_REDIRECT[id]]) { const from = id; id = PAGE_REDIRECT[id]; if (from === 'afterlist') guideListFirst = true; }
    clearNavToast();
    try { if (typeof closeDrawer === 'function') closeDrawer(); } catch (_) {}
    if (typeof sendingUserMessage !== 'undefined' && sendingUserMessage) { toast(tr('Please wait for the reply.', 'נא להמתין לסיום התשובה.')); return; }
    hideTopButton();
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
    // each page belongs to one of the four home areas, so it carries that area's colour line (owner, 3 Dec 2026)
    page.dataset.page = id; page.dataset.cat = PAGE_CAT[id] || '';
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
    try { const fam = familyBar(id); if (fam && body && body.prepend) body.prepend(fam); } catch (_) {}
    // the tool is a step of My Path: one quiet line says so and leads to the step (owner, 5 Dec 2026: "connect everything")
    try { const sl = stepLine(id); if (sl && body && body.prepend) body.prepend(sl); } catch (_) {}
    // came from My tasks: the way back, green once the task's work is done here
    try { taskReturnBar(id); } catch (_) {}
    // one title per screen (brief P2-2): a first heading that repeats the bar title is dropped
    try {
      const norm = x => String(x || '').replace(/[?!.\s]+/g, ' ').trim();
      const first = body && body.querySelector && body.querySelector('h1, h2');
      if (first && meta.title && norm(first.textContent) === norm(tr(meta.title[0], meta.title[1]))) first.remove();
    } catch (_) {}
    if (FOLD_PAGES.includes(id)) foldSections(body, FOLD_TOPIC[id], id);
    if (SHORT_PAGES.includes(id) && body && body.querySelectorAll) shortenPage(body, id);
    try { pageTopButton(); $('pgTop').hidden = true; } catch (_) {}
    if (openFolds.length) [...body.querySelectorAll('details')].forEach(d => { if (openFolds.includes(foldKey(d))) d.open = true; });
    page.append(head, h('div', {class: 'plus-inner'}, body, privacyLine()));
    // after the entry, "settled" keeps the dealt parts still, so taking the entry class off never replays their own animations
    if (!sameRefresh) {
      page.classList.remove('tt-enter', 'tt-settled'); clearTimeout(ttEnterTimer);
      if (!reduceMotion()) { void page.offsetWidth; page.classList.add('tt-enter'); ttEnterTimer = setTimeout(() => { page.classList.add('tt-settled'); page.classList.remove('tt-enter'); }, 2800); countUps(page); }
    } else { clearTimeout(ttEnterTimer); page.classList.add('tt-settled'); page.classList.remove('tt-enter'); }
    ttMarkJust(page);
    // a folder left alone on its row takes the full row, so the two-column grid never ends with a hole (owner, 3 Dec 2026)
    try { page.querySelectorAll('.plus-kits').forEach(g => { let col = 0, prev = null; [...g.children].forEach(c => { c.classList.remove('is-lone'); if (c.classList.contains('plus-kit-wide')) { if (col === 1 && prev) prev.classList.add('is-lone'); col = 0; prev = null; } else { col = col ? 0 : 1; prev = c; } }); if (col === 1 && prev) prev.classList.add('is-lone'); }); } catch (_) {}
    if (!sameRefresh) { termsShown = new Set(); xlinkShown = new Set(); }
    try { wordsPass(page); } catch (_) {}
    try { linkPass(page); } catch (_) {}
    page.hidden = false;
    page.dir = he() ? 'rtl' : 'ltr';
    page.dataset.page = id; // the tool pages share one polished look (CSS), My Path and the sign-up keep theirs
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
  const TOOL_PAGES = new Set(['tools', 'apartment', 'bigtrip', 'budgetplan', 'contacts', 'costliving', 'cv', 'deadlines', 'deposit', 'employers', 'entrepreneurship', 'fieldquiz', 'grantplan', 'interviewsim', 'interviewprep', 'lost', 'mentoring', 'milrecog', 'professions', 'psychometric', 'scholarships', 'studypaths', 'total', 'payslip', 'taxcalc', 'calendar', 'summary', 'courses', 'degrees', 'prefwork', 'workerrights', 'volunteering', 'mygroup', 'matches', 'profile', 'letters', 'explainer', 'explain', 'links', 'insurance', 'glossary', 'guide']);
  function navFor(id) {
    if (id === 'help') return 'help';
    if (id === 'path' || id === 'moneysplit' || id === 'mytasks') return 'journey';
    if (id === 'onboarding') return currentNav;
    if (TOOL_PAGES.has(id) || FAMILIES.some(f => f.some(x => x[0] === id))) return 'tools';
    return currentNav === 'tools' ? 'tools' : 'home';
  }
  let navFromPop = false, famSwitch = false;
  function urlForPage(id) { const u = new URL(location.href); if (id) u.searchParams.set('page', id); else u.searchParams.delete('page'); u.hash = ''; return u.pathname + u.search; }
  window.addEventListener('popstate', e => {
    // the phone's Back inside a screen's inner view: step back inside it and keep the screen in the history
    if (innerBack()) { try { history.pushState({mp: 1, id: pageStack[pageStack.length - 1]}, '', urlForPage(pageStack[pageStack.length - 1])); } catch (_) {} return; }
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
  /* ---- shorter screens (owner, 3 Dec 2026, approved: "many screens are long to scroll") ----
     Nothing is removed, only folded: a long list shows 5 and "show N more"; on content pages the sections after the
     opening ones fold (one open at a time, with a count), and with 4+ of them a row of topic chips jumps to each one.
     A "back to top" button appears after two screens of scrolling (see pageTopButton). */
  const SHORT_PAGES = ['rights', 'guide', 'help', 'employers', 'contacts', 'calendar', 'money', 'links', 'matches', 'budgetplan', 'costliving', 'scholarships', 'apartment', 'professions', 'glossary', 'courses', 'deadlines'];
  const FOLD_REST = {rights: 2, help: 1, money: 1, links: 1, guide: 2, contacts: 1, calendar: 1};
  function trimLists(root) {
    const lists = [...root.querySelectorAll('ul, ol, section.plus-card, .plus-right-body, details.plus-card > div')].filter(el => !el.closest('.xp, .tcp-root, .rs-hero, .plus-stage-pick, form'));
    lists.forEach(list => {
      const kids = [...list.children].filter(k => k.matches('li, details.plus-details'));
      if (kids.length <= 6 || list.dataset.trimmed) return;
      list.dataset.trimmed = '1';
      const hidden = kids.slice(5); hidden.forEach(k => { k.hidden = true; });
      const b = h('button', {type: 'button', class: 'pg-more', 'aria-expanded': 'false'}, tr('Show ' + hidden.length + ' more', 'להציג עוד ' + hidden.length));
      b.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; hidden.forEach(k => { k.hidden = !open; }); b.setAttribute('aria-expanded', String(open)); b.textContent = open ? tr('Show less', 'להציג פחות') : tr('Show ' + hidden.length + ' more', 'להציג עוד ' + hidden.length); });
      const last = kids[kids.length - 1];
      if (last.tagName === 'LI') list.after(b); else last.after(b);
    });
  }
  function foldRest(root, keep) {
    const secs = [...root.querySelectorAll(':scope > section.plus-card, :scope > div > section.plus-card')].filter(sec => sec.querySelector(':scope > h2'));
    const folds = [];
    secs.slice(keep).forEach(sec => {
      const t = sec.querySelector(':scope > h2'), n = sec.querySelectorAll('li, details.plus-details').length;
      const d = h('details', {class: 'plus-card pg-fold'});
      for (const a of sec.attributes) if (a.name !== 'class') d.setAttribute(a.name, a.value);
      const sum = h('summary', {class: 'pg-fold-sum'}, h('span', {class: 'pg-fold-t'}, t.textContent), n >= 3 ? h('span', {class: 'pg-fold-n'}, String(n)) : null);
      t.remove();
      const box = h('div', {class: 'pg-fold-body'}); while (sec.firstChild) box.append(sec.firstChild);
      d.append(sum, box); sec.replaceWith(d); folds.push(d);
    });
    // one open at a time: opening a topic closes the others
    folds.forEach(d => d.addEventListener('toggle', () => { if (d.open) folds.forEach(o => { if (o !== d) o.open = false; }); }));
    if (folds.length >= 4) {
      const chips = h('nav', {class: 'pg-chips', 'aria-label': tr('Topics on this page', 'נושאים בעמוד')},
        folds.map(d => h('button', {type: 'button', class: 'pg-chip', onclick: () => { d.open = true; requestAnimationFrame(() => { try { const pg = document.getElementById('plusPage'), head = pg && pg.querySelector(':scope > .plus-head'), hb = head ? head.getBoundingClientRect().bottom : 0, sc = pg && pg.scrollHeight > pg.clientHeight ? pg : document.scrollingElement;
          sc.scrollTo({top: Math.max(0, sc.scrollTop + d.getBoundingClientRect().top - hb - 58), behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth'}); } catch (_) {} }); }}, d.querySelector('.pg-fold-t').textContent)));
      folds[0].before(chips);
    }
  }
  function shortenPage(body, id) {
    try { if (FOLD_REST[id] != null) foldRest(body, FOLD_REST[id]); } catch (_) {}
    try { trimLists(body); } catch (_) {}
  }
  // back to the top, after two screens of scrolling
  function pageTopButton() {
    if ($('pgTop')) return;
    const b = h('button', {type: 'button', id: 'pgTop', class: 'pg-top', 'aria-label': tr('Back to the top', 'לראש העמוד'), title: tr('Back to the top', 'לראש העמוד'), hidden: true}); b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    b.addEventListener('click', () => { try { page.scrollTo({top: 0, behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth'}); } catch (_) {} });
    document.body.append(b);
    let ticking = false;
    page.addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; const id = pageStack[pageStack.length - 1]; b.hidden = page.hidden || !SHORT_PAGES.includes(id) || page.scrollTop < page.clientHeight * 2; }); }, {passive: true});
  }
  function reduceSheet() { try { return window.innerWidth > 900; } catch (_) { return false; } }
  // the back-to-top button belongs to the page that was scrolled: any change of screen puts it away (owner, 3 Dec 2026)
  function hideTopButton() { try { const t = $('pgTop'); if (t) t.hidden = true; } catch (_) {} }
  function hidePage() { hideTopButton(); page.hidden = true; pageStack = []; page.classList.remove('plus-sheet'); page.style.transform = ''; if (hub) hub.inert = false; document.documentElement.classList.remove('mp-onb', 'mp-sheet-open'); }
  // a screen with its own inner views (My Path: a goal's road, the combined view…) goes back inside itself first (owner, 3 Dec 2026)
  window.__mpBackHooks = window.__mpBackHooks || {};
  const innerBack = () => { try { const id = pageStack[pageStack.length - 1], f = id && window.__mpBackHooks[id]; return !page.hidden && typeof f === 'function' && f() === true; } catch (_) { return false; } };
  function goBack() {
    if (innerBack()) return;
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
    hideTopButton();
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
    // with a question from a screen the chat goes straight to it: no topic opener and no general first message in its place
    // (owner, 6 Dec 2026: "I tapped talk to the Companion about this and got the opening question instead")
    if (topic && typeof prepareTopic === 'function') prepareTopic(topic, {quiet: !!question});
    else if (window.CompanionHome) window.CompanionHome.continueChat();
    setNav('chat');
    if (question && $('input')) {
      $('input').value = question;
      // sent right away; when the AI is not allowed yet, sending asks for the consent first (the same flow as typing and
      // pressing send), so the question is never left waiting under an unrelated opener
      if (typeof sendUser === 'function') { setTimeout(() => { try { if ($('input') && $('input').value === question && !(typeof sendingUserMessage !== 'undefined' && sendingUserMessage)) sendUser(question); } catch (_) {} }, 180); return; }
      $('input').focus({preventScroll: true});
    }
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
    [['matches', 'What fits me', 'מה מתאים לי'], ['total', 'The total', 'הסכום הכולל']],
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
  const NO_WORDS = 'input,textarea,select,option,script,style,[contenteditable],.mp-term,.cv-paper,.cv-preview,.no-words,.lt-paper,.xr-sheet'; // a letter is shown exactly as written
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
  /* Everything points to everything (owner, 5 Dec 2026: "when something mentions another part of the site it should take
     you there"): a screen named in quotes inside any text — "המועדים שלי", "My Path", "מתכנן פיקדון" — becomes a tap
     that opens it. Only quoted names, never inside a button, a link, a field, a letter or the screen's own title. */
  const XLINK_ALIAS = [['הפרטים שלי', 'My details', 'onboarding'], ['המשימות שלי', 'My tasks', 'mytasks'], ['המסלול שלי', 'My Path', 'path'],
    ['מה מגיע לי', 'What am I entitled to', 'rights'], ['כלים', 'Tools', 'tools'], ['שאלון ההתאמה', 'fit questionnaire', 'guided'], ['ההכוונה האישית', 'Personal guidance', 'guided'],
    ['שאלון הכישורים', 'Strengths questionnaire', 'profile'], ['פרופיל החוזקות', 'Strengths profile', 'profile'], ['החוזקות שלי', 'My strengths', 'profile']];
  let xlinkMap = null, xlinkLang = '', xlinkShown = new Set();
  // screens whose names are distinctive enough to link even without quotes ("before discharge" is an ordinary phrase, not a link)
  const XLINK_BARE = ['deadlines', 'path', 'mytasks', 'onboarding', 'profile', 'rights', 'deposit', 'grantplan', 'budgetplan', 'studypaths', 'interviewsim', 'fieldquiz', 'payslip', 'letters', 'contacts', 'apartment', 'taxcalc'];
  function xlinkNames() {
    const L = he() ? 'he' : 'en'; if (xlinkMap && xlinkLang === L) return xlinkMap;
    const m = new Map();
    try { Object.keys(PAGE_HEAD).forEach(id => { const t = PAGE_HEAD[id] && PAGE_HEAD[id].title; if (!t || !PAGES[id]) return; const nm = (L === 'he' ? t[1] : t[0]).replace(/[?？]\s*$/, '').trim(); if (nm.length >= 4 && !m.has(nm)) m.set(nm, id); }); } catch (_) {}
    XLINK_ALIAS.forEach(([hn, en, id]) => { if (PAGES[id]) m.set(L === 'he' ? hn : en, id); });
    xlinkMap = m; xlinkLang = L; return m;
  }
  const XLINK_SKIP = NO_WORDS + ',a,button,label,summary,h1,.plus-head,.gd-opt,.gd-tile,.ob-screen,.mp-xlink,.plus-turn-links,#thread,.tag-rail,.fit-panel';
  function linkPass(root) {
    if (!root || !root.querySelectorAll) return;
    const names = xlinkNames(); if (!names.size) return;
    const here = (root === page || page.contains(root)) ? (page.dataset.page || '') : '';   // the page is still hidden while it is first drawn
    const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // quoted names always; a longer name of two words or more also unquoted, once per screen (no wall of links)
    const re = new RegExp('(?<![A-Za-zא-ת])(["“”״«]?)(' + [...names.keys()].sort((a, b) => b.length - a.length).map(esc).join('|') + ')(["“”״»]?)(?![A-Za-zא-ת])', 'g');
    let walker; try { walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); } catch (_) { return; }
    const nodes = []; let n; while ((n = walker.nextNode())) { if (n.data.length > 3) nodes.push(n); }
    nodes.forEach(t => {
      const el = t.parentElement; if (!el || el.closest(XLINK_SKIP)) return;
      re.lastIndex = 0; const parts = []; let last = 0, m, any = false;
      while ((m = re.exec(t.data))) {
        const id = names.get(m[2]); if (!id || id === here) continue;
        const quoted = !!(m[1] && m[3]);
        if (!quoted) { if (m[1] || m[3] || m[2].indexOf(' ') < 0 || m[2].length < 8 || xlinkShown.has(id) || !XLINK_BARE.includes(id)) continue; }
        xlinkShown.add(id);
        any = true; parts.push(document.createTextNode(t.data.slice(last, m.index)), document.createTextNode(m[1]),
          h('button', {type: 'button', class: 'mp-xlink', onclick: e => { e.stopPropagation(); try { window.MomentumStats && window.MomentumStats.track('xlink', id); } catch (_) {} try { if (here === 'path' && window.__tcpOpenFromStep && window.__tcpOpenFromStep(id, e.currentTarget)) return; } catch (_) {} showPage(id); }}, m[2]), document.createTextNode(m[3]));
        last = m.index + m[0].length;
      }
      if (!any) return;
      parts.push(document.createTextNode(t.data.slice(last)));
      const frag = document.createDocumentFragment(); parts.forEach(x => frag.append(x)); t.replaceWith(frag);
    });
  }
  const wordsRoots = () => [page, plusHome];
  let wordsQueued = false;
  const wordsObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(muts => {
    if (wordsQueued) return; wordsQueued = true;
    requestAnimationFrame(() => { wordsQueued = false; const seen = new Set(); muts.forEach(m => m.addedNodes.forEach(nd => { if (nd.nodeType === 1 && !nd.classList.contains('mp-term') && !nd.classList.contains('mp-xlink') && !seen.has(nd)) { seen.add(nd); wordsPass(nd); try { linkPass(nd); } catch (_) {} } else if (nd.nodeType === 3 && nd.parentElement) wordsPass(nd.parentElement); })); });
  }) : null;
  try { wordsRoots().forEach(r => r && wordsObserver && wordsObserver.observe(r, {childList: true, subtree: true})); } catch (_) {}
  function wordsFresh(root) { termsShown = new Set(); wordsPass(root); }

  /* ===== The AI consent comes before the first question, not in the middle of it (testers, Dec 2026) ===== */
  function warmProxy() { try { if (warmProxy.done || typeof CONFIG === 'undefined') return; warmProxy.done = true; const u = new URL(CONFIG.API_URL); fetch(u.origin + '/health', {mode: 'no-cors', cache: 'no-store'}).catch(() => {}); } catch (_) {} }
  function consentFirst() {
    try {
      const C = window.MomentumAIConsent; if (!C || P.infoOnly || typeof CONFIG === 'undefined' || !C.ask || !C.isGranted) return;
      if (hasUserMessages()) return;                       // already talking: consent comes with the next message, as before
      try { if (Guide.isActive()) return; } catch (_) {}   // the tour only shows the chat view; consent is asked when the person comes to talk
      if (C.isGranted(CONFIG.API_URL)) { warmProxy(); return; }
      const st = C.read && C.read();
      if (st && (st.status === 'declined' || st.status === 'withdrawn')) return;   // they chose; it comes back only when they send
      setTimeout(() => {
        if (hasUserMessages() || document.getElementById('ai-approve') || (typeof sendingUserMessage !== 'undefined' && sendingUserMessage)) return;
        try { if (Guide.isActive()) return; } catch (_) {}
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
  // rows use line icons in a soft circle in the ticket world (owner, 3 Dec 2026); the illustrations stay for other places
  const ILLU_FOR = {};
  const illu = (name, size, cls, fallback) => {
    if (!window.MomentumIllu || !window.MomentumIllu(name)) return icon(fallback || name, cls);
    const sp = h('span', {class: 'plus-illu' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true'}); sp.innerHTML = window.MomentumIllu(name, size || 44); return sp;
  };
  window.MomentumPlusIcon = icon;
  // a fold the person opens swings open like a door (owner, 3 Dec 2026); redraws that keep folds open stay still
  let ttFoldTap = 0;
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('summary')) ttFoldTap = Date.now(); }, true);
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.tagName === 'DETAILS' && d.open && Date.now() - ttFoldTap < 800) { d.classList.add('tt-open'); setTimeout(() => d.classList.remove('tt-open'), 700); } }, true);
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
    {id: 'rights', icon: 'wallet', illu: 'wallet', topic: 'money', he: ['מה מגיע לי', '(מענק, פיקדון, נקודות זיכוי)', 'מענק, פיקדון, נקודות זיכוי ועוד, בשפה פשוטה.'], en: ['What I am entitled to', '(grant, deposit, tax points)', 'Grant, deposit, tax points and more, in plain words.']},
    {id: 'practical', icon: 'briefcase', illu: 'briefcase', topic: 'study', he: ['עבודה / לימודים / כסף', '', 'קורות חיים, לימודים, תקציב, טיול ומשפחה.'], en: ['Work / studies / money', '', 'CV, studies, budget, travel and family.']},
    {id: 'guide', icon: 'book', illu: 'book', topic: 'guide', he: ['מדריך שחרור', '', 'צעד אחרי צעד: מה לעשות אחרי השחרור.'], en: ['Discharge guide', '', 'Step by step: what to do after discharge.']},
    {id: 'journey', icon: 'map', illu: 'map', topic: 'journey', he: ['המסלול שלי', '', 'לבנות מסלול אישי מדורג עד המטרה: תואר, עבודה, טיול ועוד.'], en: ['My Path', '', 'Build a step-by-step personal route to your goal.']}
  ];
  function homeAction(id) {
    if (id === 'journey') { if (window.MomentumPath && (PAGES.path)) { showPage('path'); setNav('journey'); return; } location.href = journeyUrl('overview'); return; }
    if (id === 'guide') { showPage('guide'); return; }
    showPage(id);
  }

  /* -------- mood row on Home (same data as the "How I feel" page) -------- */
  const MOODS = [
    {v: 1, he: 'קשה מאוד', en: 'Very hard', color: '#F2A7A3', deep: '#E5484D', mouth: 'M8.3 16.6c1.9-2 5.5-2 7.4 0'},
    {v: 2, he: 'קשה', en: 'Hard', color: '#F3A877', deep: '#F07A2B', mouth: 'M8.8 15.8c1.7-1 4.7-1 6.4 0'},
    {v: 3, he: 'ככה', en: 'So-so', color: '#F2CB63', deep: '#F2B33D', mouth: 'M9 15h6'},
    {v: 4, he: 'טוב', en: 'Good', color: '#B6D98A', deep: '#7CBF4E', mouth: 'M8.8 14.2c1.7 1.2 4.7 1.2 6.4 0'},
    {v: 5, he: 'מצוין', en: 'Great', color: '#62B26F', deep: '#2FAE72', mouth: 'M8.3 13.8c1.9 2.2 5.5 2.2 7.4 0'}
  ];
  function face(m) {
    const s = h('span', {class: 'plus-face', 'aria-hidden': 'true', style: 'background:' + m.color + ';--mood:' + (m.deep || m.color)});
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
        action('calendar', tr('Plan the week', 'לתכנן את השבוע'), tr('In My Journey', 'במסע שלי'), null, './my-journey.html?lang=' + S.lang),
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
    // already answered in the sign-up or the fit questionnaire: never ask again here (owner, 3 Dec 2026)
    const ga = (P.guided && P.guided.answers) || {}, knownField = ['study.field', 'job.field', 'study.type', 'job.dir', 'study.course'].some(k => ga[k] && !/^(idk|unsure|not_sure|none)$/.test(ga[k]));
    if (!dirs.length && (knownField || P.guidedDone)) return null;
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
    let n = 0; try { const a = JSON.parse(localStorage.getItem('momentum-business-skills-v1') || 'null'); n = a && a.answers ? Object.values(a.answers).filter(x => x && typeof x.rating === 'number').length : 0; } catch (_) {}
    const M = window.MomentumProfile, has = !!(M && M.has && M.has());
    const go = () => { if (PAGES.profile && M) showPage('profile'); else location.href = './skills-business.html?lang=' + S.lang; };
    const sub = has ? tr(M.completion().done + ' of 5 parts' + (n ? ' · ' + n + ' skills rated' : ''), M.completion().done + ' מתוך 5 חלקים' + (n ? ' · ' + n + ' כישורים דורגו' : ''))
      : n ? tr(n + ' skills rated, see results and CV lines', n + ' כישורים דורגו, לראות תוצאות ושורות לקורות חיים')
      : tr('What the army taught you, in civilian words', 'מה הצבא לימד אותך, במילים אזרחיות');
    return slimRow('award', tr('My strengths', 'החוזקות שלי'), sub, go, 'plus-strengths-row');
  }
  // no months yet ("I don't know" at sign-up). Owner (3 Dec 2026): never "about" and never a range. When the service type
  // and the full-service length are certain (men 32, women 24 months), the sum for a full service is exact; otherwise the
  // exact official amounts per month of service are shown, and the person adds their months for their own sum.
  function fullServiceExact() {
    if (!KB || !KB.estimate || !P.service) return null;
    const known = Number(P.monthsServed) > 0 ? Number(P.monthsServed) : 0;
    if (known) return null;
    if (P.gender === 'f' || P.gender === 'm') {
      const months = P.gender === 'f' ? 24 : 32;
      const e = KB.estimate(P.service, months, P.gender);
      if (e && e.grant != null) return {kind: 'full', months, total: (e.grant || 0) + (e.deposit || 0), e};
    }
    const e1 = KB.estimate(P.service, 12, P.gender);
    return e1 && e1.grantRate ? {kind: 'rate', grantRate: e1.grantRate, depositRate: e1.depositRate || 0} : null;
  }
  function exactLine(x, en) {
    if (!x) return '';
    if (x.kind === 'full') return en ? money(x.total) + ' grant + deposit for a full service (' + x.months + ' months)' : money(x.total) + ' מענק ופיקדון לשירות מלא (' + x.months + ' חודשים)';
    return en ? 'Per month of service: grant ' + money(x.grantRate) + (x.depositRate ? ', deposit ' + money(x.depositRate) : '')
      : 'לכל חודש שירות: מענק ' + money(x.grantRate) + (x.depositRate ? ', פיקדון ' + money(x.depositRate) : '');
  }
  function estimateRow() {
    if (!KB) return null;
    if (!P.service || !P.monthsServed) {
      const r = fullServiceExact();
      return slimRow('piggy', tr('How much do I get?', 'כמה מגיע לי?'), r ? tr(exactLine(r, true) + ' · add your months', exactLine(r, false) + ' · להוסיף את החודשים שלך') : tr('Enter your months of service', 'מכניסים כמה חודשים שירתת'), () => showPage('rights'), 'plus-est-row');
    }
    if (false) return rowCard('plus-sage', 'bag', tr('How much might I get?', 'כמה אולי מגיע לי?'), tr('Enter your months of service', 'הכנס כמה חודשים שירתת'), () => showPage('rights'));
    const e = profileEstimate(); // the same estimate as every other screen (hesder counts its active months)
    if (!e || !e.grantRate) return null;
    if (e.grant === null) {
      // Below the 12-month threshold entered: do not show a per-month figure that implies a sum is due (matches the calculator).
      return slimRow('piggy', tr('Grant & deposit', 'מענק ופיקדון'), tr('Usually needs at least 12 months of service — see "What am I entitled to"', 'בדרך כלל דרושים לפחות 12 חודשי שירות — ראו "מה מגיע לי"'), () => showPage('rights'), 'plus-est-row');
    }
    // the rates are the official ones per month of service, so with the months and the service type the sum is exact (owner, 3 Dec 2026)
    const grantTxt = money(e.grant);
    const depTxt = e.deposit !== null ? money(e.deposit) : '';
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
    let A = {}; try { const a = JSON.parse(localStorage.getItem('momentum-business-skills-v1') || 'null'); A = a && a.answers ? a.answers : {}; } catch (_) {}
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
  /* ---- the stage clock on screen (owner, 3 Dec 2026): what each stage is called and what comes first in it.
     The stage itself comes from TCProfile, from dates the person gave; nothing here sets a date or an amount. ---- */
  const STAGE_TEXT = {
    pre_far: [['More than 3 months before discharge', 'יותר מ-3 חודשים לפני השחרור'], ['choosing a direction and a CV', 'בחירת כיוון וקורות חיים']],
    pre_near: [['The last 3 months before discharge', '3 החודשים שלפני השחרור'], ['what to arrange before you leave', 'מה לסדר לפני היציאה']],
    first_month: [['The first month after discharge', 'החודש הראשון אחרי השחרור'], ['the grant and the first arrangements', 'המענק והסידורים הראשונים']],
    early: [['1 to 6 months after discharge', 'חודש עד חצי שנה אחרי השחרור'], ['choosing a direction and a first step', 'בחירת כיוון וצעד ראשון']],
    half_year: [['6 to 12 months after discharge', 'חצי שנה עד שנה אחרי השחרור'], ['applications and dates', 'הרשמות ומועדים']],
    year_plus: [['A year or more after discharge', 'שנה ויותר אחרי השחרור'], ['what is still open and when it closes', 'מה עוד בתוקף ומתי נסגר']]
  };
  const stageNow = () => { try { return window.TCProfile && window.TCProfile.stage ? window.TCProfile.stage() : null; } catch (_) { return null; } };
  const stagePreview = () => { try { return window.TCProfile && window.TCProfile.preview ? window.TCProfile.preview() : null; } catch (_) { return null; } };
  const stageName = k => STAGE_TEXT[k] ? tr(STAGE_TEXT[k][0][0], STAGE_TEXT[k][0][1]) : '';
  const stageFocus = k => STAGE_TEXT[k] ? tr(STAGE_TEXT[k][1][0], STAGE_TEXT[k][1][1]) : '';
  const monthsWords = n => n <= 1 ? tr('a month', 'חודש') : n < 12 ? tr(n + ' months', n + ' חודשים') : (Math.round(n / 12) <= 1 ? tr('about a year', 'כשנה') : tr('about ' + Math.round(n / 12) + ' years', 'כ-' + Math.round(n / 12) + ' שנים'));
  window.TCStageText = {name: stageName, focus: stageFocus, months: monthsWords};
  /* the benefits that fit (or are worth checking) and run for a set time from discharge (the verified withinYears
     rule): how many are still open, and the one that closes first */
  function openWindows() {
    try {
      const B = window.TCBenefits, d = window.TCProfile && window.TCProfile.derived(); if (!B || !B.match || !d || d.monthsSinceDischarge == null) return null;
      const r = B.match();
      const list = (r.fits || []).concat(r.check || []).map(x => {
        const el = (x.item && x.item.elig) || {}; let yrs = el.withinYears;
        if (typeof el.withinYearsExtended === 'number' && d.windowYears === 10) yrs = el.withinYearsExtended;
        if (typeof yrs !== 'number') return null;
        const left = yrs * 12 - d.monthsSinceDischarge; return left > 0 ? {x, left} : null;
      }).filter(Boolean).sort((a, b) => a.left - b.left);
      return list.length ? {n: list.length, first: list[0], title: he() ? list[0].x.item.title.he : list[0].x.item.title.en} : null;
    } catch (_) { return null; }
  }
  window.MomentumOpenWindows = openWindows;
  function stagePage(st) {
    const k = st && st.key;
    return k === 'pre_far' || k === 'pre_near' ? 'predischarge' : k === 'first_month' ? 'afterlist' : k === 'half_year' ? 'deadlines' : k === 'year_plus' ? 'matches' : 'path';
  }
  /* ---------- back from a trip or reserve duty (owner, 5 Dec 2026, after Aba's note: "people come back from a trip or from
     miluim, not only by the time since discharge") ---------- */
  function entryOf() { try { const n = window.TCProfile.get().now || {}; return {k: n.entry || '', at: n.entryAt || ''}; } catch (_) { return {k: '', at: ''}; } }
  function returnEntry() {
    const e = entryOf(); if (e.k !== 'trip' && e.k !== 'reserve') return '';
    const d = /^\d{4}-\d{2}-\d{2}$/.test(e.at) ? Math.floor((Date.now() - new Date(e.at + 'T12:00:00').getTime()) / 864e5) : 0;
    return d <= 60 ? e.k : '';
  }
  function setEntry(k) { try { window.TCProfile.patch({'now.entry': k, 'now.entryAt': k ? todayStr() : ''}); } catch (_) {} try { window.MomentumStats && window.MomentumStats.track('entry', k || 'none'); } catch (_) {} }
  // the return ticket on Home: what is worth doing now, each stop opening the screen that does it
  function returnTicket() {
    const k = returnEntry(); if (!k || P.hidden.includes('home:return:' + entryOf().at)) return null;
    const trip = k === 'trip';
    const go = (id, seed) => () => { if (seed) { try { openTopic(id, seed); } catch (_) { goChat(); } return; } if (PAGES[id]) showPage(id); };
    const STOPS = trip ? [
      ['listcheck', tr('Back to routine: the after-discharge list', 'חוזרים לשגרה: רשימת הסידורים'), tr('What is still open after the time away', 'מה עוד פתוח אחרי הזמן בחו"ל'), go('guide')],
      ['calendar', tr('Dates that may have passed or are closing', 'מועדים שעברו או שעומדים להיסגר'), tr('Grant, deposit, preferred work', 'מענק, פיקדון, עבודה מועדפת'), go('deadlines')],
      ['briefcase', tr('Work or studies, from here', 'עבודה או לימודים, מכאן והלאה'), tr('Jobs, preferred work, studies', 'עבודות, עבודה מועדפת, לימודים'), go(PAGES.matches ? 'matches' : 'work')],
      ['talk', tr('Talk it over with the Companion', 'לדבר על החזרה עם המלווה'), tr('What to arrange first', 'מה כדאי לסדר קודם'), go('rights', tr('I just came back from a long trip abroad. Help me get back to routine: what should I check and arrange first?', 'חזרתי עכשיו מטיול ארוך בחו"ל. תעזור לי לחזור לשגרה: מה כדאי לבדוק ולסדר קודם?'))]
    ] : [
      ['wallet', tr('What reservists are entitled to', 'מה מגיע למשרתי מילואים'), tr('Benefits and scholarships for reservists', 'הטבות ומלגות למשרתי מילואים'), go('rights')],
      ['talk', tr('Reserve pay and my job', 'תגמולי מילואים והעבודה שלי'), tr('Ask the Companion, from official sources', 'לשאול את המלווה, ממקורות רשמיים'), go('rights', tr('I just came back from a round of reserve duty. What should I know about reserve pay and about protection at my job?', 'חזרתי עכשיו מסבב מילואים. מה חשוב לדעת על תגמולי מילואים ועל ההגנה בעבודה?'))],
      ['heart', tr('How are you after the round?', gword('איך אתה אחרי הסבב?', 'איך את אחרי הסבב?', 'איך ההרגשה אחרי הסבב?')), tr('A quiet check-in, and who to talk to', 'בדיקה שקטה, ולמי אפשר לפנות'), go('feel')],
      ['phone', tr('Key numbers', 'טלפונים חשובים'), tr('Who to call for what', 'למי מתקשרים ובמה'), go('contacts')]
    ];
    const stopRow = ([ic, t, sub, fn], i) => h('button', {type: 'button', class: 'rt-stop', style: '--i:' + i, onclick: fn}, h('span', {class: 'rt-stop-n', 'aria-hidden': 'true'}, String(i + 1)),
      h('span', {class: 'rt-stop-ic', 'aria-hidden': 'true'}, icon(ic)), h('span', {class: 'rt-stop-t'}, h('b', {}, t), h('small', {}, sub)), icon('chev', 'rt-stop-chev'));
    const close = () => { P.hidden = [...P.hidden, 'home:return:' + entryOf().at]; store(); renderHome(); };
    return h('section', {class: 'rt-ticket' + (trip ? ' is-trip' : ' is-reserve'), 'aria-labelledby': 'rtTitle'},
      h('div', {class: 'rt-head'},
        h('span', {class: 'rt-kind', 'aria-hidden': 'true'}, icon(trip ? 'map' : 'shield')),
        h('span', {class: 'rt-headtxt'}, h('small', {}, tr('Return ticket', 'כרטיס חזרה')), h('b', {id: 'rtTitle'}, trip ? tr('Welcome back from the trip', 'ברוכים השבים מהטיול') : tr('Welcome back from reserve duty', 'ברוכים השבים מהמילואים'))),
        h('button', {type: 'button', class: 'rt-x', 'aria-label': tr('Hide', 'להסתיר'), onclick: close}, '✕')),
      h('p', {class: 'rt-lead'}, trip ? tr('Coming back is a small transition of its own. Four stops to get back on track, in your order.', 'חזרה היא מעבר קטן בפני עצמו. ארבע תחנות כדי לחזור למסלול, בסדר שנוח לך.')
        : tr('After a round you come back to a routine that kept moving. Four stops that belong to exactly this.', 'אחרי סבב חוזרים לשגרה שהמשיכה לזוז. ארבע תחנות ששייכות בדיוק לזה.')),
      h('div', {class: 'rt-stops'}, STOPS.map(stopRow)),
      h('div', {class: 'rt-foot'}, h('span', {}, tr('Not back from anywhere?', 'לא חזרת מאיזשהו מקום?')), h('button', {type: 'button', class: 'plus-link', onclick: () => { setEntry('while'); renderHome(); }}, tr('Change', 'לשנות'))));
  }
  // whoever finished the sign-up before the way-in question existed: one quiet question on Home, once
  function entryAsk() {
    let done = false; try { done = window.TCProfile.get().onboarding.status === 'done'; } catch (_) {}
    if (!done || entryOf().k || P.hidden.includes('home:entry')) return null;
    const pick = k => () => { setEntry(k); renderHome(); };
    return h('section', {class: 'rt-ask', 'aria-label': tr('Just back from somewhere?', 'חזרת עכשיו ממשהו?')},
      h('div', {class: 'rt-ask-t'}, h('b', {}, tr('Just back from a trip or from reserve duty?', 'חזרת עכשיו מטיול או ממילואים?')), h('small', {}, tr('The app will fit itself to the return.', 'האפליקציה תתאים את עצמה לחזרה.'))),
      h('div', {class: 'rt-ask-row'}, btn(tr('Back from a trip', 'חזרתי מטיול'), pick('trip'), 'plus-btn'), btn(tr('Back from reserve duty', 'חזרתי ממילואים'), pick('reserve'), 'plus-btn'),
        h('button', {type: 'button', class: 'plus-link', onclick: () => { P.hidden = [...P.hidden, 'home:entry']; store(); renderHome(); }}, tr('Neither', 'לא, אף אחד'))));
  }
  function stageLine() {
    // back from a trip or reserve duty (5 Dec 2026): the line greets the return, for the first two months
    try { const r = returnEntry(); if (r) return r === 'trip' ? tr('Welcome back from the trip. Back to routine, at your pace.', 'ברוכים השבים מהטיול. חוזרים לשגרה, בקצב שלך.') : tr('Welcome back from reserve duty. Back to life, one step at a time.', 'ברוכים השבים מהמילואים. חוזרים לחיים, צעד אחד בכל פעם.'); } catch (_) {}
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
    // the stage first (owner, 3 Dec 2026): what this stage is about comes before the general tips
    const st = d && d.stage, pv = stagePreview(), noGoals = !(p && (p.goals.selected || []).length);
    if (st) {
      if (!pv && st.dated && STAGE_TEXT[st.key]) {
        if (!P.stageSeen) { P.stageSeen = st.key; store(); }      // the first stage is simply where you are, no news
        else if (P.stageSeen !== st.key) add('stage-new', tr('A new stage: ', 'שלב חדש: ') + stageName(st.key) + '. ' + tr('First now: ', 'עכשיו בראש: ') + stageFocus(st.key) + '.', stagePage(st));
      }
      if (!st.dated && st.group === 'pre' && PAGES.onboarding) add('stage-date', tr('When is your discharge expected? An approximate month is enough for everything to fit your stage.', 'מתי השחרור הצפוי? חודש משוער מספיק כדי שהכול יתאים לשלב שלך.'), 'onboarding');
      else if (!st.dated && st.group === 'post' && PAGES.onboarding) add('stage-date', tr('When were you discharged? An approximate month is enough for the whole app to fit you.', 'מתי השתחררת? חודש משוער מספיק כדי שכל האפליקציה תתאים לך.'), 'onboarding');
      else if (st.key === 'pre_far') {
        if (noGoals && PAGES.guided) add('stage-pre', tr('There is time until discharge, the calmest moment to choose a direction. A few short questions, then a whole path.', 'עד השחרור יש זמן, וזה הרגע הכי רגוע לבחור כיוון. כמה שאלות קצרות, ואז מסלול שלם.'), 'guided');
        else if (PAGES.cv) add('stage-pre', tr('There is time until discharge, the calmest moment to turn your service into a CV.', 'עד השחרור יש זמן, וזה הרגע הכי רגוע להפוך את השירות לקורות חיים.'), 'cv');
      } else if (st.key === 'pre_near' && !st.due && PAGES.predischarge) add('stage-pre', tr(st.days + ' days to discharge. Worth settling now: the free personal counselling and your bank account.', 'עוד ' + st.days + ' ימים לשחרור. כדאי לסגור עכשיו: את הייעוץ האישי בלי תשלום ואת חשבון הבנק.'), 'predischarge');
      else if (st.key === 'first_month' && PAGES.afterlist) add('stage-first', tr('Your first month: the after-discharge arrangements, one at a time.', 'החודש הראשון: הסידורים שאחרי השחרור, אחד אחרי השני.'), 'afterlist');
      else if (st.key === 'early' && !noGoals && PAGES.path) add('stage-early', tr('A few months after discharge: a good time to take the first step on your path.', 'כמה חודשים אחרי השחרור: זמן טוב לעשות את הצעד הראשון במסלול שלך.'), 'path');
      else if (st.key === 'half_year' && PAGES.deadlines) add('stage-half', tr('Half a year after discharge: worth going over your dates for the coming year.', 'חצי שנה אחרי השחרור: כדאי לעבור על המועדים שלך לשנה הקרובה.'), 'deadlines');
      else if (st.key === 'year_plus' && PAGES.matches) {
        const ow = openWindows();
        add('stage-year', ow ? tr('Over a year out: ' + ow.n + ' of your benefits are still open. First to close: ' + ow.title + ', in ' + monthsWords(ow.first.left) + '.', 'שנה ויותר אחרי השחרור: ' + ow.n + ' הטבות שלך עדיין פתוחות. הראשונה שנסגרת: ' + ow.title + ', בעוד ' + monthsWords(ow.first.left) + '.')
          : tr('Over a year after discharge: worth checking what is still open for you.', 'יותר משנה אחרי השחרור: כדאי לבדוק מה עוד בתוקף בשבילך.'), 'matches');
      }
    }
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
    if (PAGES.afterlist && done.length > 0 && (window.MomentumTodoLeft ? window.MomentumTodoLeft() > 0 : done.length < 12)) add('checklist', dayHi + tr('you still have items left on your after-discharge list.', 'עדיין נשארו לך דברים ברשימה אחרי השחרור.'), 'afterlist');
    if (goalsSet && (p.goals.selected || []).includes('job') && PAGES.cv) { let hasCv = false; try { const j = window.MomentumJourney && window.MomentumJourney.read(); hasCv = j && j.cvs && j.cvs.length > 0; } catch (_) {} if (!hasCv) add('cv', dayHi + tr('you want work but haven\'t started a CV yet — let\'s build one.', 'רצית עבודה אבל עדיין לא התחלת קורות חיים — נבנה יחד.'), 'cv'); }
    if (!cands.length) return null;
    // most relevant first; skip one dismissed today
    const today = todayStr ? todayStr() : localYMD();
    const dism = (P.tipDismissed && P.tipDismissed.date === today) ? (P.tipDismissed.ids || []) : [];
    const pick = cands.find(c => !dism.includes(c.id));
    if (pick && pick.id === 'stage-new' && st) { P.stageSeen = st.key; store(); } // a new stage is told once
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
    // 0. this stage's own row comes first (owner, 3 Dec 2026)
    try {
      const st = stageNow(), k = st && st.key;
      const ow = k === 'year_plus' ? openWindows() : null;
      const SR = {
        pre_far: PAGES.predischarge ? ['predischarge', 'checklist', tr('Before discharge', 'לפני השחרור'), tr('What is worth preparing already', 'מה כדאי להכין כבר עכשיו')] : null,
        pre_near: PAGES.predischarge ? ['predischarge', 'checklist', tr('Before discharge', 'לפני השחרור'), st && st.dated && st.days >= 0 ? tr(st.days + ' days left · what to arrange before you leave', 'עוד ' + st.days + ' ימים · מה לסדר לפני היציאה') : tr('What to arrange before you leave', 'מה לסדר לפני היציאה')] : null,
        first_month: PAGES.afterlist ? ['afterlist', 'listcheck', tr('The first month\'s arrangements', 'הסידורים של החודש הראשון'), tr('What to check and arrange now', 'מה לבדוק ולסדר עכשיו')] : null,
        early: !G.length && PAGES.guided ? ['guided', 'compass', tr('Choose a direction', 'לבחור כיוון'), tr('A few short questions, then a whole path', 'כמה שאלות קצרות, ואז מסלול שלם')] : null,
        half_year: PAGES.deadlines ? ['deadlines', 'calendar', tr('Your dates for the coming year', 'המועדים שלך לשנה הקרובה'), tr('Applications and deadlines, from your own date', 'הרשמות ומועדים, מהתאריך שלך')] : null,
        year_plus: PAGES.matches ? ['matches', 'piggy', tr('What is still open for you', 'מה עוד בתוקף בשבילך'), ow ? tr(ow.n + ' still open · the first closes in ' + monthsWords(ow.first.left), ow.n + ' עדיין פתוחות · הראשונה נסגרת בעוד ' + monthsWords(ow.first.left)) : tr('And when each one closes', 'ומתי כל אחת נסגרת')] : null
      }[k];
      if (SR) add(SR[0], SR[1], SR[2], SR[3], () => showPage(SR[0]), 'plus-stage-row');
    } catch (_) {}
    // 1. the next steps from the person's own answers (most important first)
    let plan = []; try { plan = typeof window.MomentumPlanCards === 'function' ? window.MomentumPlanCards() : []; } catch (_) {}
    plan.filter(c => c && c.title && c.page !== 'matches').slice(0, 3).forEach(c =>
      add(String(c.page || c.href || c.title).split(':')[0], c.ill, c.title, c.desc, () => { if (c.action) c.action(); else if (c.href) location.href = c.href; else showPage(c.page); }));
    // 2. what fits them, and a fitting scholarship that closes soon
    try { const B = window.TCBenefits; if (B && B.match && PAGES.matches) { const m = B.match(), tp = B.tiers ? B.tiers(m).top : m.fits.slice(0, 8), n = tp.length;
      if (n) add('matches', 'piggy', tr('Fits you most · ' + n, 'הכי מתאים לך · ' + n), tp.slice(0, 2).map(x => he() ? x.item.title.he : x.item.title.en).join(' · '), () => showPage('matches')); } } catch (_) {}
    try { const fit = window.MomentumSchFit ? window.MomentumSchFit(30) : [], soon = fit.filter(x => x.soon).sort((a, b) => a.days - b.days)[0];
      if (soon && PAGES.scholarships) add('scholarships', 'cap', soon.name + ' ' + closesIn(soon.days), tr(fit.length + ' scholarships fit you', fit.length + ' מלגות מתאימות לך'), () => showPage('scholarships'));
      else if (fit.length && PAGES.scholarships && (G.includes('study') || G.includes('bagrut_psy'))) add('scholarships', 'cap', tr('Scholarships that fit you · ' + fit.length, 'מלגות שמתאימות לך · ' + fit.length), tr('Matched to your details', 'לפי הפרטים שלך'), () => showPage('scholarships')); } catch (_) {}
    // 3. the tools of their goals
    const T = {cv: ['pen', tr('Build my CV', 'לבנות קורות חיים'), tr('Guided, with a clean PDF', 'מודרך, עם PDF נקי')],
      interviewsim: ['talk', tr('Interview simulator', 'סימולטור ראיון עבודה'), tr('Practice out loud, get feedback right away', 'מתרגלים בקול, מקבלים משוב מיד')],
      fieldquiz: ['compass', tr('Study & career compass', 'מצפן לימודים וקריירה'), tr('About 4 minutes, ranked by fit', 'בערך 4 דקות, לפי התאמה')],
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
    // "which field fits me" only while the field is still open (owner, 3 Dec 2026: no questionnaire twice)
    G.forEach(g => (GT[g] || []).forEach(id => { if (id === 'fieldquiz' && (fieldKnown('study') || fieldKnown('job'))) return; const t = T[id]; if (t && PAGES[id]) add(id, t[0], t[1], t[2], () => showPage(id), id === 'cv' ? 'plus-cv-row' : ''); }));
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
        PAGES.matches ? btn(tr('All the benefits that fit you ›', 'לכל ההטבות שמתאימות לך ‹'), () => showPage('matches'), 'plus-link') : null,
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
    const when = days <= 0 ? tr('today', 'היום') : days === 1 ? tr('1 day left', 'נשאר יום אחד') : days <= 45 ? tr(days + ' days left', 'נשארו ' + days + ' ימים') : tr('about ' + Math.round(days / 30) + ' months left', 'נשארו כ-' + Math.round(days / 30) + ' חודשים');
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
        h('small', {}, tr('Grant + deposit', 'מענק + פיקדון')),
        h('strong', {class: 'plus-dash-money'}, money(sum).replace(/\s+/g, '\u00a0')),
        h('span', {class: 'plus-dash-go'}, tr('see details ›', 'פירוט ‹'))));
    }
    const ts = window.MomentumTodoStats ? window.MomentumTodoStats() : {done: (P.afterChecks || []).length, total: 12};
    const done = ts.done, totalN = ts.total || 12;
    if (PAGES.afterlist) parts.push(h('button', {type: 'button', class: 'plus-dash-item', onclick: () => showPage('afterlist')},
      h('small', {}, tr('Rights you\'ve handled', 'זכויות שטיפלת בהן')),
      h('strong', {}, done + ' / ' + totalN),
      h('span', {class: 'plus-dash-bar', 'aria-hidden': 'true'}, h('span', {style: '--p:' + ((Math.round(done / totalN * 100)) / 100)}))));
    // matched benefits the person has handled (from "What fits me")
    try {
      const M = window.TCBenefits && window.TCBenefits.match();
      if (M && M.fits.length && PAGES.matches) {
        // the number is what fits THIS person by their answers, not everything every discharged soldier gets (owner, 3 Dec 2026)
        const T = window.TCBenefits.tiers(M), fitIds = (T.top.length ? T.top : M.fits.slice(0, 8)).map(x => x.item.id), got = fitIds.filter(id => (P.bnDone || []).includes(id)).length;
        parts.push(h('button', {type: 'button', class: 'plus-dash-item', onclick: () => showPage('matches')},
          h('small', {}, tr('Benefits that fit you most', 'ההטבות הכי מתאימות לך')),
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
  /* "My tasks" — the steps of the personal plan, right on the home screen: tick them off, open each,
     or go back to the whole plan. Ticking never rebuilds the card (no jumping). */
  // steps saved from the chat, a tool or a date ("Save as a step") live in My Journey; they are listed here with the plan's
  // tasks, so what was saved is found in the app (owner, 5 Dec 2026: it was only on a separate page)
  function savedStepsCard() {
    const J = Journey(); if (!J) return null;
    let acts = []; try { acts = (J.read().actions || []).filter(a => a && a.title); } catch (_) { return null; }
    if (!acts.length) return null;
    const open = acts.filter(a => a.status !== 'done'), done = acts.filter(a => a.status === 'done');
    const row = a => { const cb = h('input', {type: 'checkbox', 'aria-label': tr('Done: ', 'בוצע: ') + a.title}); cb.checked = a.status === 'done';
      cb.addEventListener('change', () => { try { J.upsert('actions', {...a, status: cb.checked ? 'done' : 'todo'}); } catch (_) {} if (cb.checked) ST('tasks', 'done'); showPage('mytasks', false); });
      return h('li', {class: 'mt-item' + (a.status === 'done' ? ' is-done' : '')}, h('label', {class: 'mt-label'}, cb, h('span', {class: 'mt-text'}, h('b', {}, a.title),
        a.dueDate ? h('small', {}, tr('By ', 'עד ') + (() => { try { return new Date(a.dueDate + 'T12:00:00').toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'short', year: 'numeric'}); } catch (_) { return a.dueDate; } })()) : null))); };
    return h('section', {class: 'plus-card mt-card', 'aria-label': tr('Steps I saved', 'צעדים ששמרתי')},
      h('div', {class: 'mt-head'}, h('h2', {}, tr('Steps I saved', 'צעדים ששמרתי')), h('span', {class: 'mt-count'}, tr(done.length + ' of ' + acts.length + ' done', done.length + ' מתוך ' + acts.length + ' בוצעו'))),
      h('ul', {class: 'mt-list'}, open.concat(done).slice(0, 30).map(row)));
  }
  function stepLine(id) {
    if (['path', 'mytasks', 'onboarding', 'help', 'guided', 'guidedwork', 'guidedstudy', 'tools'].includes(id) || !window.__tcpStepForTool || !PAGES.path) return null;
    try { if (sessionStorage.getItem('tcp-return')) return null; } catch (_) {}   // already on the way back from that step
    const st = window.__tcpStepForTool(id); if (!st) return null;
    return h('button', {type: 'button', class: 'mp-stepline', onclick: () => { try { window.MomentumStats && window.MomentumStats.track('xlink', 'step'); } catch (_) {} window.__tcpGoStep(id, {pathId: st.pathId, key: st.key, title: st.title}); }},
      icon('flag', 'mp-stepline-ico'), h('span', {}, h('small', {}, tr('Part of My Path', 'חלק מהמסלול שלי') + (st.goal ? ' · ' + st.goal : '')), h('b', {}, tr('Step: ', 'צעד: ') + st.title)), icon('chev', 'mp-stepline-chev'));
  }
  let taskBar = null;
  function taskReturnBar(id) {
    let r = null; try { r = JSON.parse(sessionStorage.getItem('mp-task-return') || 'null'); } catch (_) {}
    const hide = () => { if (taskBar) { taskBar.hidden = true; taskBar.classList.remove('is-in'); } };
    if (!r || id === 'mytasks') { if (id === 'mytasks') { try { sessionStorage.removeItem('mp-task-return'); } catch (_) {} } hide(); return; }
    const t = (P.planTasks || []).find(x => x.key === r.key) || {page: r.page};
    const paintBar = () => {
      const done = taskDoneInTool(t) || !!t.done;
      if (!taskBar) { taskBar = h('div', {class: 'tcp-backbar mp-taskbar', hidden: true}); document.body.append(taskBar); }
      taskBar.dir = he() ? 'rtl' : 'ltr'; taskBar.classList.toggle('is-done', done);
      taskBar.replaceChildren(h('button', {type: 'button', class: 'tcp-backbar-go', onclick: () => { try { sessionStorage.removeItem('mp-task-return'); } catch (_) {} hide(); showPage('mytasks'); }},
        icon(done ? 'check' : 'back', 'tcp-backbar-ico'), h('span', {class: 'tcp-backbar-txt'}, h('b', {}, done ? tr('Done here ✓ Back to My tasks', 'סיימת כאן ✓ חזרה למשימות') : tr('Back to My tasks', 'חזרה למשימות שלי')), r.title ? h('small', {}, r.title) : null)),
        h('button', {type: 'button', class: 'tcp-backbar-x', 'aria-label': tr('Hide this button', 'להסתיר את הכפתור'), onclick: () => { try { sessionStorage.removeItem('mp-task-return'); } catch (_) {} hide(); }}, '×'));
      if (taskBar.hidden) { taskBar.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => taskBar && taskBar.classList.add('is-in'))); }
    };
    paintBar();
    if (!taskReturnBar.watch) { taskReturnBar.watch = true; ['change', 'click'].forEach(ev => document.addEventListener(ev, () => { if (taskBar && !taskBar.hidden) setTimeout(() => { const cur = page.hidden ? '' : page.dataset.page; if (cur && cur !== 'mytasks') taskReturnBar(cur); }, 350); }, true)); }
  }
  // a task the person already did in its own tool is ticked here too (owner, 5 Dec 2026: "nothing is connected"):
  // the field quiz taken, the questionnaire answered, the CV mostly filled, a test date chosen, an interview practised
  function taskDoneInTool(t) {
    try {
      const pg = String(t.page || '').split(':')[0];
      if (pg === 'fieldquiz') { const q = window.MomentumProfile && window.MomentumProfile.read().quiz; return !!(q && q.tags && q.tags.length); }
      if (pg === 'guidedwork') return catDone('job');
      if (pg === 'guidedstudy') return catDone('study');
      if (pg === 'profile') return strengthsDone();
      if (pg === 'cv') { const cv = P.cv || {}; return ['first', 'last', 'phone', 'email', 'headline', 'summary'].filter(f => String(cv[f] || '').trim()).length + ((cv.bullets || []).some(b => String(b || '').trim()) ? 1 : 0) >= 5; }
      if (pg === 'psychometric') return /^\d{4}-\d{2}-\d{2}$/.test(P.psyDate || '');
      if (pg === 'interviewsim') return (P.simHistory || []).length > 0;
      if (pg === 'deadlines') return !!P.datesSeen;
      if (pg === 'professions') return (P.profSaved || []).length > 0;
      if (pg === 'employers') return (P.apps || []).length > 0;
      if (pg === 'budgetplan') { const B = P.budgetPlan || {}; return Number(B.work) > 0 || Number(B.income) > 0; }
      if (pg === 'scholarships') return (P.schSaved || []).length > 0;
    } catch (_) {}
    return false;
  }
  function syncTasksWithTools() {
    const T = Array.isArray(P.planTasks) ? P.planTasks : []; let changed = false;
    T.forEach(t => { if (!t.done && !t.undone && taskDoneInTool(t)) { t.done = true; t.auto = true; changed = true; } });
    if (changed) store();
  }
  // the plan's words in the language on screen now: a task list made in Hebrew shows in English after switching (5 Dec 2026)
  // a task's key can carry its title ("professions:<title>"), so it is matched by the page and its order among the same page
  function taskWords() {
    let cards = []; try { cards = window.MomentumPlanCards ? window.MomentumPlanCards() : []; } catch (_) {}
    const base = k => String(k || '').split(':')[0], byBase = {};
    cards.forEach(c => { const b = base(c.page || c.href || ('talk:' + (c.topic || c.title))); (byBase[b] = byBase[b] || []).push(c); });
    const T = Array.isArray(P.planTasks) ? P.planTasks : [], seen = {}, m = {};
    T.forEach(t => { const b = base(t.key), i = seen[b] = (seen[b] || 0) + 1; const c = (byBase[b] || [])[i - 1]; if (c && b !== 'talk') m[t.key] = c; });
    return m;
  }
  function myTasksCard() {
    const T = Array.isArray(P.planTasks) ? P.planTasks : [];
    if (!T.length) return null;
    syncTasksWithTools();
    const W = taskWords(), word = t => W[t.key] || null;
    const countEl = h('span', {class: 'mt-count'});
    const barEl = h('i');
    let mtCard = null;
    const paintCount = () => { const d = T.filter(t => t.done).length; if (mtCard) mtCard.classList.toggle('all-done', d === T.length); countEl.textContent = d === T.length ? tr('All done', 'הכול בוצע') : tr(d + ' of ' + T.length + ' done', d + ' מתוך ' + T.length + ' בוצעו'); barEl.style.setProperty('--p', T.length ? d / T.length : 0); };
    const openTask = t => { if (t.href) { location.href = t.href; return; } const pg = String(t.page || '').split(':')[0]; /* a card's page can carry its title ("professions:<title>"): it never opened (5 Dec 2026) */ if (pg && PAGES[pg]) { try { sessionStorage.setItem('mp-task-return', JSON.stringify({key: t.key, page: pg, title: (word(t) || t).title})); } catch (_) {} showPage(pg); return; } if (t.topic) { try { openTopic(t.topic, t.seed); } catch (_) { goChat(); } } };
    const list = h('ul', {class: 'mt-list'}, T.map(t => {
      const cb = h('input', {type: 'checkbox', 'aria-label': tr('Done: ', 'בוצע: ') + t.title});
      cb.checked = !!t.done;
      const li = h('li', {class: 'mt-item' + (t.done ? ' is-done' : '')},
        h('label', {class: 'mt-label'}, cb, h('span', {class: 'mt-text'}, h('b', {}, (word(t) || t).title), (word(t) || t).desc ? h('small', {}, (word(t) || t).desc) : null)),
        (t.page || t.href || t.topic) ? btn(tr('Open', 'לפתוח'), () => openTask(t), 'plus-btn mt-go') : null);
      cb.addEventListener('change', () => { t.done = cb.checked; t.undone = !cb.checked; if (cb.checked) ST('tasks', 'done'); li.classList.toggle('is-done', cb.checked); if (cb.checked && !reduceMotion()) { li.classList.remove('mt-pop'); void li.offsetWidth; li.classList.add('mt-pop'); } store(); paintCount(); if (cb.checked) toast(tr('Nice — one more done ✓', 'יפה — עוד משימה בוצעה ✓')); });
      return li;
    }));
    paintCount();
    mtCard = h('section', {class: 'plus-card mt-card' + (T.every(t => t.done) ? ' all-done' : ''), 'aria-label': tr('My tasks', 'המשימות שלי')},
      h('div', {class: 'mt-head'}, h('h2', {}, tr('My tasks', 'המשימות שלי')), countEl),
      h('div', {class: 'mt-bar', 'aria-hidden': 'true'}, barEl),
      list,
      h('div', {class: 'mt-foot'},
        btn(tr('My whole plan', 'לכל התוכנית שלי'), () => showPage('guided'), 'plus-link'),
        btn(tr('Build a new plan', 'לבנות תוכנית חדשה'), () => { try { delete P.guided; store(); } catch (_) {} showPage('guided'); }, 'plus-link')));
    return mtCard;
  }
  // "My tasks" on Home is one row in the shortcuts list (like "Build my CV"); the list itself has its own screen
  // the next step of My Path, on Home: one tap opens My Path on that step (5 Dec 2026)
  function nextStepRow() {
    if (!PAGES.path || !window.__tcpNextStep) return null;
    const n = window.__tcpNextStep(); if (!n) return null;
    let when = ''; try { if (/^\d{4}-\d{2}-\d{2}/.test(n.date)) when = new Date(n.date.slice(0, 10) + 'T12:00:00').toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'short'}); } catch (_) {}
    return slimRow('signpost', tr('Next step in My Path', 'הצעד הבא במסלול שלי'), n.title + (n.goal ? ' · ' + n.goal : '') + (when ? tr(' · by ', ' · עד ') + when : ''), () => { window.__tcpOpenStep = n.pathId + ':' + n.key; showPage('path'); }, 'plus-next-step-row');
  }
  function myTasksRow() {
    const T = Array.isArray(P.planTasks) ? P.planTasks : [];
    if (!T.length) { let n = 0; try { n = ((Journey() && Journey().read().actions) || []).filter(a => a && a.title && a.status !== 'done').length; } catch (_) {}
      return n ? slimRow('checklist', tr('My tasks', 'המשימות שלי'), tr(n + ' saved steps waiting', n + ' צעדים ששמרתי מחכים'), () => showPage('mytasks'), 'plus-tasks-row') : null; }
    syncTasksWithTools();
    const d = T.filter(t => t.done).length, all = d === T.length, nextT = T.find(t => !t.done);
    const sub = all ? tr('All ' + T.length + ' done', 'כל ה-' + T.length + ' בוצעו')
      : tr(d + ' of ' + T.length + ' done · next: ', d + ' מתוך ' + T.length + ' בוצעו · הבא: ') + ((taskWords()[nextT.key] || nextT).title);
    return slimRow('checklist', tr('My tasks', 'המשימות שלי'), sub, () => showPage('mytasks'), 'plus-tasks-row');
  }
  // the small legal line under every screen follows the app's language
  function syncLegal() { try { document.querySelectorAll('body > p > a[href^="./legal.html"]').forEach(a => { a.href = './legal.html' + (he() ? '' : '?lang=en'); a.textContent = tr('Privacy Policy · Terms · Accessibility', 'מדיניות פרטיות · תנאי שימוש · נגישות'); a.lang = he() ? 'he' : 'en'; a.parentElement.dir = he() ? 'rtl' : 'ltr'; }); } catch (_) {} }
  // Right after the sign-up questionnaire the person lands on Home (brief P1-1): one clear card for
  // the plan built from the answers, and an optional deeper guidance — no jump into a "question 3".
  // the plan's steps as "My tasks": made from the guidance answers when the list is still empty (older plans, or a
  // questionnaire that went straight to My Path) — so the screens that say "your steps are in My tasks" are true
  function fillTasksFromPlan() { try { if (!(Array.isArray(P.planTasks) && P.planTasks.length) && P.guided && ((P.guided.goals || []).length || Object.keys(P.guided.answers || {}).length) && window.MomentumPlanTasksFill) { window.MomentumPlanTasksFill(); } } catch (_) {} }
  function hasPath() { try { return !!(window.TCPath && window.TCPath.list().length && PAGES.path); } catch (_) { return false; } }
  function planReadyCard() {
    let fresh = false; try { fresh = sessionStorage.getItem('mp-plan-ready') === '1'; } catch (_) {}
    if (!fresh) return null;
    fillTasksFromPlan();
    const tasksN = Array.isArray(P.planTasks) ? P.planTasks.length : 0;
    if (!tasksN && !hasPath()) return null;
    const close = () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} renderHome(); };
    return h('section', {class: 'plus-card plus-plan-ready', 'aria-labelledby': 'planReadyH'},
      h('div', {class: 'plus-plan-ready-top'}, h('h2', {id: 'planReadyH'}, tr('Your plan is ready', 'התוכנית שלך מוכנה')),
        h('button', {type: 'button', class: 'plus-mood-close', 'aria-label': tr('Close', 'סגירה'), onclick: close}, '✕')),
      h('p', {}, tasksN ? tr('Built from your answers, the first steps are in My tasks. Everything stays on this phone.', 'נבנתה מהתשובות שלך, והצעדים הראשונים כבר ב"המשימות שלי". הכול נשמר רק בטלפון הזה.')
        : tr('Built from your answers, the steps are in My Path. Everything stays on this phone.', 'נבנתה מהתשובות שלך, והצעדים מחכים ב"המסלול שלי". הכול נשמר רק בטלפון הזה.')),
      h('div', {class: 'plus-row'},
        tasksN ? btn(tr('To my tasks', 'למשימות שלי'), () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} showPage('mytasks'); }, 'plus-btn primary')
          : btn(tr('To My Path', 'למסלול שלי'), () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} showPage('path'); }, 'plus-btn primary'),
        // the same offer already sits under the name until the guidance is done — not twice on one screen
        PAGES.guided && guidanceDone() ? btn(tr('Refine my plan', 'לדייק את התוכנית'), () => { try { sessionStorage.removeItem('mp-plan-ready'); } catch (_) {} showPage('guided'); }, 'plus-link') : null));
  }
  /* owner (2 Dec 2026): whoever skipped the refining questions after sign-up finds them right under their name */
  function guidanceDone() {
    if (P.guidedDone) return true;
    const g = P.guided; if (!g) return false;
    if (g.skipToPlan || Object.keys(g.answers || {}).length >= 8) return true;
    // every goal already has its own answers (a category questionnaire, or the tree stopped once it understood): done
    let goals = []; try { goals = (window.TCProfile.get().goals.selected || []).filter(x => x !== 'rest' && x !== 'unsure'); } catch (_) {}
    const by = g.askedBy || {};
    return goals.length > 0 && goals.every(x => (by[x] || 0) >= 2);
  }
  // a category questionnaire (studies / work) already answered: the pages stop offering it again (owner, 3 Dec 2026)
  // owner, 5 Dec 2026: "I fill a questionnaire and it doesn't show I filled it". A category counts as done only by its own
  // answers or when its own questionnaire reached the end, never because the general guidance ended (that marked both
  // the work and the studies questionnaires "done" for someone who never opened either).
  function catDone(c) {
    if (P.catDone && P.catDone[c]) return true;
    const g = P.guided || {}, by = g.askedBy || {}, pre = c === 'study' ? 'study.' : 'job.';
    return (by[c] || 0) >= 3 || Object.keys(g.answers || {}).filter(k => k.indexOf(pre) === 0).length >= 3;
  }
  // a topic the person did not choose, after they finished the general guidance: its questionnaire is not "left to do"
  function catRelevant(c) {
    if (!P.guidedDone) return true;
    let goals = []; try { goals = (window.TCProfile.get().goals.selected || []); } catch (_) {}
    const own = c === 'study' ? ['study', 'bagrut_psy', 'unsure'] : ['job', 'business', 'fast_money', 'unsure'];
    return !goals.length || goals.some(x => own.includes(x));
  }
  // the field is known (from the questionnaire or the field quiz): "which field fits me" is not offered again
  function fieldKnown(kind) {
    const ga = (P.guided && P.guided.answers) || {}, ok = v => v && !/^(idk|unsure|not_sure|none)$/.test(v);
    if (kind === 'study' ? ok(ga['study.field']) : (ok(ga['job.field']) || ga['job.dir'] === 'yes')) return true;
    try { const fq = JSON.parse(localStorage.getItem('momentum-fieldquiz-v1') || 'null'); if (fq && (fq.result || fq.done || fq.top)) return true; } catch (_) {}
    try { const f = (window.TCProfile.get().goals.fields || []).filter(x => x !== 'unsure'); if (f.length) return true; } catch (_) {}
    return false;
  }
  // the strengths profile is done when its four main parts are filled: the fifth ("go deeper") says "optional" on its own
  // screen, so it no longer keeps the profile "not done" on Home (owner, 5 Dec 2026)
  // the AI-sharing choice is one choice: the journey details and the strengths profile follow it together
  // a gender picked in a calculator is kept in My details too (only where the sign-up left it open), or the next sync undid it
  function calcGenderToProfile(v) { try { const T = window.TCProfile; if (!T || !(v === 'm' || v === 'f')) return; const p = T.get(); if (p.me.address !== 'm' && p.me.address !== 'f' && p.calc.genderForCalc !== v) T.patch({'calc.genderForCalc': v}); } catch (_) {} }
  function setShareAI(on) {
    try { const J = window.MomentumJourney; if (J) J.updatePrivacy(on ? {shareWithAI: true, shareSkills: true, shareGoals: true, shareEducation: true, shareActions: true, shareCVs: true} : {shareWithAI: false}); } catch (_) {}
    try { const M = window.MomentumProfile; if (M) { const q = M.read(); if (!!q.shareWithAI !== !!on) { q.shareWithAI = !!on; M.write(q); } } } catch (_) {}
  }
  try { window.MomentumShareAI = setShareAI; } catch (_) {}
  function strengthsDone(pc) {
    if (!pc) { try { pc = window.MomentumProfile && window.MomentumProfile.completion && window.MomentumProfile.completion(); } catch (_) { pc = null; } }
    if (!pc || !pc.of) return false;
    return pc.done >= pc.of || (Array.isArray(pc.parts) && pc.parts.slice(0, 4).every(Boolean));
  }
  try { window.__mpGuidanceDone = guidanceDone; window.__mpCatDone = catDone; window.__mpToolDone = id => taskDoneInTool({page: id}); } catch (_) {}
  function finishFitButton() {
    if (!PAGES.guided || guidanceDone()) return null;
    let done = false; try { done = window.TCProfile && window.TCProfile.get().onboarding.status === 'done'; } catch (_) {}
    if (!done) return null;
    let unsure = false; try { const gp = window.TCProfile.get().goals, g = (gp.selected || []).filter(x => x !== 'rest'); unsure = !g.length || g.includes('unsure') || !!gp.provisional || gp.unsureNext === 'idk'; } catch (_) {}
    return h('button', {type: 'button', class: 'plus-btn primary plus-finish-fit', onclick: () => showPage('guided')},
      icon('compass', 'plus-finish-fit-ico'), h('span', {}, unsure ? tr('Find a direction together (a few minutes)', 'למצוא כיוון יחד (כמה דקות)') : tr('Finish fitting the app to you (about 2 min)', 'להשלים את ההתאמה האישית (כ-2 דקות)')));
  }
  /* ---------- Home (owner, 3 Dec 2026, from the approved mock-up "hills + tools"): ----------
     1) the questionnaires that tailor the app, brought forward: progress already counted from the sign-up (endowed
        progress, Nunes & Dreze 2006), the next one named with its length, and what each unlocks for the person;
     2) the everyday tools as dog tags on one chain, swiped sideways, each showing where the person stands in it. */
  function fitPanel() {
    let obDone = false; try { obDone = window.TCProfile && window.TCProfile.get().onboarding.status === 'done'; } catch (_) {}
    let pc = null; try { pc = window.MomentumProfile && window.MomentumProfile.completion && window.MomentumProfile.completion(); } catch (_) {}
    const Q = [
      {id: 'onboarding', icon: 'check', name: tr('Sign-up', 'הרשמה'), min: 4, gain: '', done: obDone},
      {id: 'guidedwork', icon: 'briefcase', name: tr('Fit questionnaire: work', 'שאלון התאמה: עבודה'), min: 5, gain: tr('Unlocks: jobs and roles that fit you', 'פותח: עבודות ומשרות שמתאימות לך'), done: catDone('job')},
      {id: 'guidedstudy', icon: 'cap', name: tr('Fit questionnaire: studies', 'שאלון התאמה: לימודים'), min: 6, gain: tr('Unlocks: scholarships and tracks for your conditions', 'פותח: מלגות ומסלולים לפי התנאים שלך'), done: catDone('study')},
      {id: 'profile', icon: 'award', name: tr('Strengths profile', 'פרופיל החוזקות'), min: 5, gain: tr('Unlocks: a CV in civilian words', 'פותח: קורות חיים במילים אזרחיות'), done: strengthsDone(pc)}
    ].filter(q => PAGES[q.id] && (q.done || q.id === 'onboarding' || q.id === 'profile' || catRelevant(q.id === 'guidedstudy' ? 'study' : 'job')));
    const left = Q.filter(q => !q.done);
    if (!left.length || P.hidden.includes('home:fit')) return null;
    const doneN = Q.length - left.length, next = left[0], mins = left.reduce((a, q) => a + q.min, 0), C = 163.4;
    const ring = h('span', {class: 'fit-ring', 'aria-hidden': 'true'});
    ring.innerHTML = '<svg viewBox="0 0 64 64" width="62" height="62"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(42,31,0,.18)" stroke-width="7"/><circle class="fit-arc" cx="32" cy="32" r="26" fill="none" stroke="#2A1F00" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (C * doneN / Q.length).toFixed(1) + ' ' + C + '" transform="rotate(-90 32 32)"/><text x="32" y="39" text-anchor="middle">' + doneN + '/' + Q.length + '</text></svg>';
    const doneNames = Q.filter(q => q.done).map(q => q.name);
    const rows = Q.filter(q => !q.done).map(q => h('button', {type: 'button', class: 'fit-row' + (q.done ? ' is-done' : q === next ? ' is-next' : ''), disabled: q.done || undefined, onclick: () => showPage(q.id)},
      h('span', {class: 'fit-mark', 'aria-hidden': 'true'}, icon(q.done ? 'check' : q.icon)),
      h('span', {class: 'fit-txt'}, q === next ? h('small', {class: 'fit-next'}, tr('Next up', 'הבא בתור')) : null, h('b', {}, q.name), q.gain && q === next ? h('small', {}, q.gain) : null),
      h('span', {class: 'fit-time'}, q.done ? tr('Done', 'בוצע') : tr(q.min + ' min', q.min + ' דק׳'))));
    return h('section', {class: 'fit-panel', 'aria-label': tr('Questionnaires that tailor the app', 'שאלונים שמדייקים את האפליקציה')},
      h('div', {class: 'fit-head'},
        h('span', {}, h('small', {}, tr('Tailoring the app to you', 'מדייקים את האפליקציה בשבילך')),
          h('b', {}, left.length === 1 ? tr('One short questionnaire left', 'עוד שאלון קצר אחד') : tr(left.length + ' short questionnaires left', 'עוד ' + left.length + ' שאלונים קצרים')),
          h('small', {class: 'fit-why'}, tr(mins + ' minutes in all, then the suggestions are based on you, not general', mins + ' דקות בסך הכול, ואז ההמלצות מבוססות עליך ולא כלליות'))),
        ring),
      h('div', {class: 'fit-rows'}, doneNames.length ? h('p', {class: 'fit-done'}, icon('check'), h('span', {}, tr('Done: ', 'בוצע: ') + doneNames.join(' · '))) : null, rows),
      h('button', {type: 'button', class: 'fit-go', onclick: () => showPage(next.id)}, h('span', {}, tr('Continue: ', 'להמשיך: ') + next.name), icon('back')));
  }
  function toolTags() {
    let e = null; try { e = profileEstimate(); } catch (_) {}
    let pc = null; try { pc = window.MomentumProfile && window.MomentumProfile.completion && window.MomentumProfile.completion(); } catch (_) {}
    const cv = P.cv || null, cvN = cv ? ['first', 'last', 'phone', 'email', 'headline', 'summary'].filter(f => String(cv[f] || '').trim()).length + ((cv.bullets || []).some(b => String(b || '').trim()) ? 1 : 0) : 0;
    const T = [
      ['interviewsim', 'talk', tr('Interview simulator', 'סימולטור ראיון'), tr('Practise with feedback', 'תרגול עם משוב'), '#E5590B'],
      ['cv', 'file', tr('CV', 'קורות חיים'), cvN ? tr(cvN + ' of 7 parts', cvN + ' מתוך 7 חלקים') : tr('Not started', 'עוד לא התחלת'), '#0D74CE'],
      ['profile', 'award', tr('My strengths', 'החוזקות שלי'), pc && pc.of ? tr(pc.done + ' of ' + pc.of, pc.done + ' מתוך ' + pc.of) : tr('5 minutes', '5 דקות'), '#8A5D00'],
      ['letters', 'send', tr('Ready letters', 'מכתבים מוכנים'), tr('Requests and cover letters', 'בקשות ומכתבי פנייה'), '#2B9A66'],
      ['scholarships', 'cap', tr('Scholarships', 'מלגות'), tr('By your details', 'לפי הפרטים שלך'), '#D23F44'],
      ['deposit', 'piggy', tr('Deposit planner', 'מתכנן פיקדון'), e && e.deposit ? money(e.deposit) : tr('Approved uses', 'מטרות מאושרות'), '#E5590B'],
      ['apartment', 'home', tr('First apartment', 'דירה ראשונה'), tr('Stop by stop', 'תחנה אחרי תחנה'), '#0D74CE'],
      ['travel', 'map', tr('Trips abroad', 'טיולים ונסיעות'), tr('What to check first', 'מה לבדוק לפני'), '#8A5D00'],
      ['insurance', 'shield', tr('Insurance', 'ביטוחים'), tr('What fits you', 'מה מתאים לך'), '#2B9A66'],
      ['contacts', 'phone', tr('Key numbers', 'טלפונים חשובים'), tr('Who to call', 'למי להתקשר'), '#D23F44'],
      ['deadlines', 'calendar', tr('My dates', 'המועדים שלי'), tr('What has a deadline', 'מה שיש לו מועד'), '#0D74CE'],
      ['budgetplan', 'calc', tr('Monthly budget', 'תקציב חודשי'), tr('Does the month balance?', 'האם החודש מתאזן?'), '#2B9A66'],
      ['afterlist', 'listcheck', tr('First-month list', 'הסידורים של החודש הראשון'), tr('What to arrange now', 'מה לסדר עכשיו'), '#8A5D00']
    ].filter(t => PAGES[t[0]]);
    try { const V = window.TCVault; if (V && PAGES.backup && !V.status().on) T.push(['backup', 'lock', tr('Back up', 'גיבוי'), tr('Encrypted, yours', 'מוצפן, רק שלך'), '#5B45B0']); } catch (_) {}
    if (!T.length) return null;
    const rail = h('div', {class: 'tag-rail', role: 'list'}, T.map(([id, ic, name, st, col], i) => h('button', {type: 'button', role: 'listitem', class: 'tag-item', style: '--r:' + [-4, 3, -2, 4, -3, 2, -3, 4, -2, 3][i % 10] + 'deg;--d:' + Math.min(i, 5) * 90 + 'ms;--c:' + col, onclick: () => showPage(id)},
      h('span', {class: 'tag-cord', 'aria-hidden': 'true'}),
      h('span', {class: 'tag-plate'}, h('span', {class: 'tag-ico', 'aria-hidden': 'true'}, icon(ic)), h('b', {}, name), h('small', {}, st)))));
    const dots = h('span', {class: 'tag-dots', 'aria-hidden': 'true'}, h('i', {class: 'on'}), h('i', {}), h('i', {}), h('i', {}));
    rail.addEventListener('scroll', () => { const max = rail.scrollWidth - rail.clientWidth; const f = max > 0 ? Math.abs(rail.scrollLeft) / max : 0; const k = Math.min(3, Math.round(f * 3)); dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('on', j === k)); }, {passive: true});
    return h('section', {class: 'tag-sec', 'aria-label': tr('Your tools', 'הכלים שלך')},
      h('div', {class: 'tag-head'}, h('h2', {}, tr('Your tools', 'הכלים שלך')), h('button', {type: 'button', class: 'plus-link', onclick: () => showPage('tools')}, tr('All tools', 'כל הכלים'))),
      h('div', {class: 'tag-wrap'}, h('span', {class: 'tag-chain', 'aria-hidden': 'true'}), rail),
      h('div', {class: 'tag-foot'}, dots, h('span', {}, tr('Swipe for ' + Math.max(0, T.length - 3) + ' more tools', 'מחליקים לעוד ' + Math.max(0, T.length - 3) + ' כלים'), icon('back'))));
  }
  function renderHome() {
    syncLegal();
    try { stagePreviewBadge(); } catch (_) {}
    lastHomeRender = performance.now();
    try { hub.classList.add('plus-ready'); } catch (_) {}
    const keepY = (document.scrollingElement || document.documentElement).scrollTop;
    requestAnimationFrame(() => { try { (document.scrollingElement || document.documentElement).scrollTop = keepY; } catch (_) {} });
    plusHome.replaceChildren();
    plusHome.dir = he() ? 'rtl' : 'ltr';
    // the tickets are dealt once per visit, not again on every redraw (a mood tap redraws Home)
    if (!window.__mpHomeDealt) { window.__mpHomeDealt = true; plusHome.classList.add('tt-deal'); setTimeout(() => plusHome.classList.remove('tt-deal'), 1600); }
    $('plusLegacySummary').textContent = tr('More options', 'אפשרויות נוספות');
    put(plusHome,
      h('h1', {id: 'plusHomeTitle', class: 'plus-hello'}, greeting() + (P.name ? ', ' + P.name : '')),
      h('p', {class: 'plus-hello-line'}, stageLine(),
        PAGES.onboarding ? h('button', {type: 'button', class: 'plus-link plus-edit-details', onclick: () => showPage('onboarding')}, tr('Edit my details', 'עריכת הפרטים')) : null),
      returnTicket(),
      fitPanel() || h('div', {class: 'plus-hello-actions'}, finishFitButton()),
      entryAsk(),
      // the time-sensitive tip comes first (brief P2-15), then the rest of the day
      personalTip(),
      planReadyCard(),
      goalNudge(),
      nextDeadlineChip(),
      h('p', {class: 'plus-hello-sub'}, tr('How are you feeling today?', 'איך ההרגשה היום?')),
      moodRow(),
      dashboardCard()
    );
    const grid = h('div', {class: 'plus-home-grid'});
    HOME_BUTTONS.forEach(b => {
      const [title, detail, why] = he() ? b.he : b.en;
      grid.append(h('button', {type: 'button', class: 'plus-home-btn', 'data-home': b.id, title: why, onclick: () => homeAction(b.id)},
        icon(b.icon, 'plus-home-ico'), h('strong', {}, title, detail ? h('span', {class: 'plus-home-detail'}, detail) : null), h('span', {class: 'plus-sr'}, why)));
    });
    plusHome.append(grid);
    // the explanation of the app sits right above "Talk with the Companion" (owner, 3 Dec 2026)
    plusHome.append(h('button', {type: 'button', class: 'plus-explain-home plus-explain-above-chat', onclick: () => Guide.startFull()}, icon('compass', 'plus-explain-ico'), h('span', {}, tr('Explain the app', 'הסבר על האפליקציה'))));
    if (!P.infoOnly) plusHome.append(h('button', {type: 'button', class: 'plus-chat-entry', onclick: () => goChat()}, h('span', {}, tr('Talk with the Companion', 'לדבר עם המלווה')), icon('chat')));
    { const tg = toolTags(); if (tg) plusHome.append(tg); }
    // the walk-through button now sits next to the name at the top of Home (also in the Personal tab)
    // Calm home (progressive disclosure): one "today" item, one short shortcut list, everything else folded.
    put(plusHome, todayRow());
    { const nd = smartNudge() || loneHesderNudge(); if (nd) plusHome.append(nd); } // lone-hesder: after the cards above
    // the dashboard already shows the money total when there's an estimate — the row stays only as the "enter your months" prompt
    const dashMoney = (() => { try { const e = profileEstimate(); return !!(e && (e.grant || e.deposit)); } catch (_) { return false; } })();
    const est = (P.hidden.includes('home:estimate') || dashMoney) ? null : estimateRow();
    const slim = slimRow;
    const shortcuts = h('div', {class: 'plus-slim-list', role: 'list'},
      myTasksRow(),
      est ? est : null,
      /* the after-discharge list lives in the dashboard tile above — no second row */
      ...personalRows(),
      strengthsRow(),
      /* CV and interview practice live in Tools and in "For you now" — not twice on Home (testers, Dec 2026) */
      // encrypted backup: offer it once there is something worth keeping
      (() => { try { const V = window.TCVault; if (!V || !PAGES.backup || V.status().on) return null; const p = window.TCProfile && window.TCProfile.get(); const has = p && ((p.goals.selected || []).length || p.me.name || p.service.status); if (!has) return null;
        return slim('checklist', tr('Back up your information', 'לגבות את המידע שלך'), tr('Encrypted with your password — a new phone gets it all back', 'מוצפן בסיסמה שלך — טלפון חדש מקבל הכול בחזרה'), () => showPage('backup'), 'plus-backup-row'); } catch (_) { return null; } })(),
      /* no "Tools" row here: the tools are one tap away in the bottom menu (owner, 3 Dec 2026) */
      null);
    // the dog tags carry the tools now; the long list under them was a second menu (owner, 3 Dec 2026)
    if (!plusHome.querySelector('.tag-sec')) plusHome.append(shortcuts);
    // "My tasks" kept one way in from Home: the dog tags replaced the list it lived in, and the screen was left unreachable
    // except from a one-time card (5 Dec 2026)
    else { const mt = myTasksRow(), ns = nextStepRow(); if (mt || ns) plusHome.append(h('div', {class: 'plus-slim-list', role: 'list'}, ns, mt)); }
    const faq = quickChips();
    if (faq) plusHome.append(h('details', {class: 'plus-home-more', open: homeFaqOpen || undefined, ontoggle: e => { homeFaqOpen = e.currentTarget.open; }}, h('summary', {}, h('span', {}, tr('Common questions', 'שאלות נפוצות')), h('span', {class: 'plus-right-chev', 'aria-hidden': 'true'})), faq));
    const vaultRowShown = !!plusHome.querySelector('.plus-backup-row');
    // with the tool tags on Home, the topic cards (money / studies / work) only repeated them (owner, 3 Dec 2026)
    const one = (vaultRowShown ? null : backupCard()) || (plusHome.querySelector('.tag-sec') ? null : recommendationCard());
    if (one) plusHome.append(h('div', {class: 'plus-cards'}, one));
    // onboarding-signup (E5): a calm card to start / resume the sign-up questionnaire.
    try {
      if (window.TCProfile && window.TCOnboardingLogic && window.TCOnboardingCopy) {
        const op = window.TCProfile.get().onboarding, oc = ((!he() && window.TCOnboardingCopyEn) ? window.TCOnboardingCopyEn : window.TCOnboardingCopy).home;
        let card = null;
        if (op.status === 'later') card = [oc.later.text, oc.later.btn];
        else if (op.status === 'in_progress') {
          // only the questions really still open (answered and skipped ones don't count); none left → it is done
          let left = typeof window.TCOnboardingLeft === 'function' ? window.TCOnboardingLeft() : null;
          if (left == null) left = window.TCOnboardingLogic.visibleQuestions(window.TCProfile.get()).length;
          if (left === 0) { try { window.TCProfile.patch({'onboarding.status': 'done'}); } catch (_) {} }
          else card = [left === 1 ? tr('One question left. Continue?', 'נשארה לך שאלה אחת. להמשיך?') : oc.inProgress.text.replace('{N}', left), oc.inProgress.btn];
        }
        if (card) plusHome.append(h('div', {class: 'plus-cards'}, h('div', {class: 'plus-card plus-rec'}, h('p', {}, card[0]), btn(card[1], () => showPage('onboarding'), 'plus-btn primary'))));
      }
      // onboarding-signup (E5): pre-discharge / keva cards.
      if (window.TCHomeCards) {
        const st = stageNow(), cards = window.TCHomeCards({h, btn, showPage, icon});
        if (st && st.group === 'pre') {
          // the date passed: the confirmation leads Home (one tap moves the whole app to after discharge);
          // otherwise "before discharge" is already the first personal row, not a second card at the bottom
          if (st.due && cards[0]) { const top = plusHome.querySelector('.plus-hello-actions'); if (top) top.after(cards[0]); else plusHome.append(cards[0]); }
        } else cards.forEach(c => plusHome.append(c));
      }
    } catch (_) {}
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
    // the next step of My Path, as a small thing for today (5 Dec 2026)
    try { const n = window.__tcpNextStep && window.__tcpNextStep(); if (n) { const H = window.TCPathHow && window.TCPathHow.get(n.type, n.key); const first = H ? ((he() ? H.he : H.en) || [])[0] : ''; if (first) out.push(String(first).slice(0, 90)); else add('Ten minutes on my path step: ' + n.title, '10 דקות על הצעד במסלול: ' + n.title); } } catch (_) {}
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
  const WHATS_NEW_EN = ['New home screen with 4 buttons and a bottom navigation bar', 'Rights, money, studies, work, travel and family pages, with search', '"I\'m not feeling okay" button and human help', 'Small step for today, mood check and day streak', 'Save from chat to My Journey, chat summary and chat search', 'Dark mode, text size and information-only mode'];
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
    const e = profileEstimate();
    const key = c.id === 'discharge_grant' && e && e.grant ? money(e.grant) : c.id === 'personal_deposit' && e && e.deposit ? money(e.deposit)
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
        h('thead', {}, h('tr', {}, h('th', {}, tr('Months of service', 'חודשי שירות')), h('th', {}, tr('Points', 'נקודות')), h('th', {}, tr('per month', ' בחודש')))),
        h('tbody', {}, rows.map(([l, n]) => h('tr', {}, h('th', {scope: 'row'}, l), h('td', {}, n === 1 ? tr('1 point', 'נקודה אחת') : n + tr(' points', ' נקודות')), h('td', {}, n ? KB.fmtMoney(n * v) : tr('none', 'אין')))))),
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
    row.append(btn(tr('Save as a step in My Journey', 'לשמור כצעד במסע שלי'), () => saveAction(tr('Check: ', 'לבדוק: ') + c.title, (officialUrl ? officialUrl + '\n' : '') + c.lines.join('\n')), 'plus-btn primary'));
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
      h('h2', {class: 'bn-personal-h'}, '' + (loc && he() ? 'מותאם בשבילך ב' + loc : tr('Matched to you', 'מותאם בשבילך'))));
    top.forEach(x => {
      const e = x.item;
      box.append(h('button', {type: 'button', class: 'plus-kit plus-kit-wide bn-hit', onclick: () => { if (e.tool && PAGES[e.tool]) showPage(e.tool); else if (e.source && e.source.url) window.open(e.source.url, '_blank', 'noopener'); else if (PAGES.matches) showPage('matches'); }},
        h('b', {}, L(e.title)), h('small', {}, L(x.reason || e.reason || e.desc))));
    });
    const more = (r.fits.length - top.length) + (r.check ? r.check.length : 0);
    if (PAGES.matches) box.append(h('button', {type: 'button', class: 'plus-link bn-seeall', onclick: () => showPage('matches')}, more > 0 ? tr('All the benefits that fit you ›', 'לכל ההטבות שמתאימות לך ‹') : tr('See everything that fits me ›', 'לכל מה שמתאים לי ‹')));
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
    /* ----- My tasks: the steps from the personal plan, ticked off here ----- */
    mytasks() {
      const wrap = h('div');
      fillTasksFromPlan();
      const card = myTasksCard(), saved = savedStepsCard();
      if (card || saved) { if (card) put(wrap, card); if (saved) put(wrap, saved); }
      else if (hasPath()) put(wrap, section(tr('Your steps are in My Path', 'הצעדים שלך נמצאים ב"המסלול שלי"'),
        h('p', {class: 'plus-muted'}, tr('Every goal you chose has its steps and dates there, and you tick them there.', 'לכל מטרה שבחרת יש שם צעדים ותאריכים, ושם מסמנים אותם.')),
        btn(tr('To My Path', 'למסלול שלי'), () => showPage('path'), 'plus-btn primary')));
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
    /* ----- Discharge guide: comprehensive checklist with progress ----- */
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
      const preNow = !!P.notDischarged; // before discharge the whole guide is ahead (owner, 3 Dec 2026)
      const phaseOf = id => { if (!WIN[id]) return null; if (preNow) return 'ahead'; if (sinceDays === null || sinceDays < 0) return null; const [a, b] = WIN[id]; return sinceDays >= b ? 'past' : sinceDays >= a ? 'now' : 'later'; };
      const nowStep = STEPS.find(st => phaseOf(st.id) === 'now');
      if (nowStep && !guideOpenSteps.size && !guideOpenSteps.auto) { guideOpenSteps.add(STEPS.indexOf(nowStep)); guideOpenSteps.auto = true; }
      // what to do when an important item's time has passed and it is still open
      const LATE = {w2b: ['Grant not in your account after 60 days? Contact the Division for Discharged Soldiers and Reserves: *5266 (also WhatsApp).', 'המענק לא נכנס אחרי 60 יום? פונים לאגף לחיילים משוחררים ומילואים: ‎*5266 (גם בוואטסאפ).'],
        m6a: ['Something missing or unclear? Contact the Division (*5266). For deposit or service-record appeals: the Shaar LaAtid unit, WhatsApp 03-7374789.', 'משהו חסר או לא ברור? פונים לאגף (‎*5266). לערעור על פיקדון או על נתוני השירות: מנהלת שער לעתיד, וואטסאפ 03-7374789.']};
      // Progress bar
      const allTasks = STEPS.flatMap(s => s.tasks.map(t => t.id));
      const done = allTasks.filter(id => isChecked(id)).length;
      const pct = allTasks.length ? Math.round(done / allTasks.length * 100) : 0;
      const bar = h('div', {class: 'plus-card', style: 'padding:14px 16px'},
        h('div', {style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'},
          h('strong', {}, tr('Your progress', 'ההתקדמות שלך')),
          h('span', {dir: 'ltr', style: 'font-size:14px;color:var(--text-3);unicode-bidi:isolate'}, done + ' / ' + allTasks.length)),
        h('div', {style: 'height:8px;border-radius:4px;background:var(--border);overflow:hidden'},
          h('div', {style: 'height:100%;border-radius:4px;background:var(--plus-accent,#3FB37F);width:' + pct + '%;transition:width .3s'})));
      const whereNow = sinceDays === null ? h('p', {class: 'plus-muted'}, tr('Add your discharge date in "My dates" and the guide will show what is relevant now.', 'אפשר להוסיף את תאריך השחרור ב"המועדים שלי", והמדריך יראה מה רלוונטי עכשיו.'))
        : sinceDays < 0 ? h('p', {class: 'plus-soft plus-pill'}, tr('Before discharge — this is what comes next.', 'לפני השחרור — זה מה שמחכה בהמשך.'))
        : h('p', {class: 'plus-soft plus-pill'}, (sinceDays > 60 && monthsSinceDischarge() != null ? tr(monthsSinceDischarge() + ' months since discharge. ', 'עברו ' + monthsSinceDischarge() + ' חודשים מהשחרור. ') : tr(sinceDays + ' days since discharge. ', 'עברו ' + sinceDays + ' ימים מהשחרור. ')) + (nowStep ? tr('Relevant now: ', 'רלוונטי עכשיו: ') + (he() ? nowStep.he[0] : nowStep.en[0]) : tr('The first year is behind you — the open items are still worth closing.', 'השנה הראשונה מאחוריך — כדאי עדיין לסגור את מה שפתוח.')));
      put(wrap, h('h1', {class: 'plus-title'}, tr('Discharge guide', 'מדריך שחרור')), whereNow,
        h('p', {class: 'plus-soft plus-pill'}, tr('Everything you need after discharge: your personal list with dates first, then the guide step by step. Tick what you have done.', 'כל מה שצריך אחרי השחרור: קודם הרשימה האישית שלך עם המועדים, ואחר כך המדריך צעד אחרי צעד. אפשר לסמן וי על מה שכבר עשית.')));
      // the personal after-discharge list (with each item's own date) lives here, at the top — one place, not two (testers, Dec 2026)
      try {
        if (PAGES.afterlist) {
          const listBody = PAGES.afterlist();
          const fold = h('details', {class: 'plus-card plus-right-fold guide-mylist', id: 'guideMyList', open: (guideListFirst || P.guideListOpen !== false) || undefined, ontoggle: e => { P.guideListOpen = e.currentTarget.open; store(); }},
            h('summary', {class: 'plus-right-sum'}, illu('checklist', 44, 'plus-right-illu'),
              h('span', {class: 'plus-right-head'}, h('strong', {}, tr('My personal list', 'הרשימה האישית שלי')), h('small', {style: 'display:block;margin-top:2px;color:var(--text-3);font-size:13px'}, tr('What to arrange, with your own dates', 'מה לסדר, עם המועדים שלך'))),
              icon('chevron', 'plus-right-chev')),
            h('div', {class: 'plus-right-body'}, listBody));
          wrap.append(fold);
          if (guideListFirst) { guideListFirst = false; requestAnimationFrame(() => { try { fold.scrollIntoView({block: 'start'}); } catch (_) {} }); }
        }
      } catch (e) { console.warn('guide list', e); }
      put(wrap, h('h2', {class: 'plus-group-title'}, tr('The guide, step by step', 'המדריך, צעד אחרי צעד')), bar);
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
        const phaseTag = ph ? h('span', {class: 'plus-phase plus-phase-' + ph}, ph === 'now' ? tr('Now', 'עכשיו') : ph === 'past' ? (stepDone === stepTotal ? tr('Done', 'הושלם') : tr('Time passed — worth checking', 'הזמן עבר — כדאי לוודא')) : ph === 'ahead' ? tr('After discharge', 'אחרי השחרור') : tr('Later', 'בהמשך')) : null;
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
      put(wrap, h('h1', {class: 'plus-title plus-sr'}, tr('What am I entitled to?', 'מה מגיע לי?')), rightsSummary(), hebrewNote(),
        personalBenefits(),
        PAGES.guided && !guidanceDone() ? h('button', {type: 'button', class: 'plus-link bn-guided-link', onclick: () => showPage('guided')}, tr('Not sure where to start? Answer a few questions ›', gword('לא בטוח מאיפה להתחיל? ענה על כמה שאלות ‹', 'לא בטוחה מאיפה להתחיל? עני על כמה שאלות ‹', 'לא בטוחים מאיפה להתחיל? כמה שאלות קצרות ‹'))) : null,
        grantVsDeposit());
      const input = h('input', {type: 'search', id: 'plusRightsSearch', placeholder: tr('Search: grant, deposit, studies…', 'חיפוש: מענק, פיקדון, לימודים…'), 'aria-label': tr('Search rights and benefits', 'חיפוש בזכויות והטבות')});
      const results = h('div', {id: 'plusRightsResults', 'aria-live': 'polite'});
      const draw = () => {
        const {cards, faq} = KB.search(input.value);
        const shown = cards.filter(c => !P.hidden.includes('right:' + c.id));
        if (!input.value.trim() && shown.length > 6) {
          // no search: the rights in three topics with counts, one open at a time (owner, 3 Dec 2026: shorter screens)
          const groups = [['money', tr('Money', 'כסף'), c => c.cat === 'money', 'coins'], ['studies', tr('Studies', 'לימודים'), c => c.cat === 'studies', 'cap'], ['more', tr('Work, housing and more', 'עבודה, דיור ועוד'), c => c.cat !== 'money' && c.cat !== 'studies', 'briefcase']];
          const folds = groups.map(([k, label, test, ic]) => { const list = shown.filter(test); if (!list.length) return null;
            const peek = list.slice(0, 2).map(c => c.title).join(tr(', ', ', ')) + (list.length > 2 ? tr(' and more', ' ועוד') : '');
            return h('details', {class: 'plus-card pg-fold rs-group', 'data-group': k}, h('summary', {class: 'pg-fold-sum'}, h('span', {class: 'rs-group-ico', 'aria-hidden': 'true'}, icon(ic)), h('span', {class: 'pg-fold-t'}, h('span', {class: 'rs-group-t'}, label), h('small', {class: 'rs-group-peek'}, peek)), h('span', {class: 'pg-fold-n', 'aria-label': tr(list.length + ' items', list.length + ' פריטים')}, String(list.length))), h('div', {class: 'pg-fold-body'}, ...list.map(rightCard))); }).filter(Boolean);
          folds.forEach(d => d.addEventListener('toggle', () => { if (d.open) folds.forEach(o => { if (o !== d) o.open = false; }); }));
          results.replaceChildren(...folds);
        } else results.replaceChildren(...shown.map(rightCard));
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
        ['skills', 'award', tr('My strengths', 'החוזקות שלי'), tr('Strengths profile and 12 skills from service', 'פרופיל חוזקות ו-12 כישורים מהשירות')],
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
        h('div', {class: 'plus-kits'}, catDone('job') ? null : kit('signpost', tr('Fit questionnaire: work', 'שאלון התאמה: עבודה'), tr('The work tree, to make your plan exact', 'העץ של העבודה, כדי לדייק את התוכנית'), 'guidedwork'), kit('pen', tr('Build my CV', 'בנה קורות חיים'), tr('Guided + clean PDF', 'מודרך + PDF נקי'), 'cv'), kit('talk', tr('Interview simulator', 'סימולטור ראיון'), tr('Practice with feedback', 'תרגול עם משוב'), 'interviewsim'),
          h('a', {class: 'plus-kit plus-kit-wide', href: './skills-business.html?lang=' + S.lang}, illu('award', 46), h('b', {}, tr('Strengths from your service', 'החוזקות מהשירות')), h('small', {}, tr('Rate 12 skills, get CV lines and interview strengths', 'מדרגים 12 כישורים, מקבלים שורות לקורות החיים וחוזקות לראיון')))),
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
        PAGES.cv ? btn(tr('Build my CV', 'בנה קורות חיים'), () => showPage('cv'), 'plus-btn primary') : null,
        PAGES.interviewsim ? btn(tr('Interview simulator', 'סימולטור ראיון'), () => showPage('interviewsim'), 'plus-btn primary') : null,
        h('a', {class: 'plus-btn', href: './skills-business.html?lang=' + S.lang}, tr('12-skill assessment', 'שאלון 12 הכישורים')),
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
          catDone('study') ? null : kit('signpost', tr('Fit questionnaire: studies', 'שאלון התאמה: לימודים'), tr('The studies tree, to make your plan exact', 'העץ של הלימודים, כדי לדייק את התוכנית'), 'guidedstudy'),
          fieldKnown('study') ? null : kit('compass', tr('Which field fits me?', 'איזה תחום מתאים לי?'), tr('A short questionnaire', 'שאלון קצר'), 'fieldquiz'),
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
    // hesder: the grant and deposit count the active months only, so that is the number shown and changed here (6 Dec 2026:
    // the screen said "32 months" while the sum was worked out from 17, and typing a number changed nothing)
    let profMonths = '', hes = null; try { const dv = window.TCProfile && window.TCProfile.derived(); hes = dv && dv.hesder || null; const mv = hes ? hes.activeMonths : dv && dv.monthsServed; if (mv > 0 && mv <= 60) profMonths = mv; } catch (_) {}
    if (!hes && profMonths && P.monthsServed !== profMonths && !P.monthsManual) { P.monthsServed = profMonths; store(); }
    const months = h('input', {type: 'number', id: 'plusSumMonths', min: '1', max: hes ? '36' : '60', inputmode: 'numeric', value: hes ? profMonths : (P.monthsServed || profMonths || ''), placeholder: tr('e.g. 32', 'למשל 32'), 'aria-label': tr('Months of service', 'חודשי שירות')});
    // the inputs stay the same; they open only on "Change" (or when the months are not known yet)
    const fields = h('div', {class: 'plus-sum-fields rs-fields'},
      h('label', {}, h('span', {}, tr('Service type', 'סוג שירות')), svc),
      h('label', {}, h('span', {}, hes ? tr('Active months (hesder)', 'חודשי שירות פעיל (הסדר)') : tr('Months served', 'כמה חודשים שירתת?')), months),
      // the address chosen at sign-up already says this; the field shows only when it is unknown
      P.gender ? null : h('label', {}, h('span', {}, tr('Soldier', 'חייל / חיילת')), gen));
    // a slider beside the number: drag it and the total above follows (6 Dec 2026)
    const slider = h('input', {type: 'range', class: 'rs-slider', min: '1', max: '36', step: '1', value: String(months.value || 24), 'aria-label': tr('Months of service', 'חודשי שירות')});
    const sliderVal = h('output', {class: 'rs-slider-val'}, months.value ? tr(months.value + ' months', months.value + ' חודשים') : '');
    const syncSlider = () => { const v = Number(months.value); if (v >= 1 && v <= 36) slider.value = String(v); sliderVal.textContent = v ? tr(v + ' months', v + ' חודשים') : ''; };
    slider.addEventListener('input', () => { months.value = slider.value; months.dispatchEvent(new Event('input')); syncSlider(); });
    slider.addEventListener('change', () => months.dispatchEvent(new Event('change')));
    months.addEventListener('input', syncSlider); syncSlider();
    const known = !!(profMonths || P.monthsServed);
    // a redraw after a change keeps the fields open, so the person can keep adjusting
    const keepOpen = !!window.__rsKeepOpen; window.__rsKeepOpen = false;
    const edit = h('div', {class: 'rs-edit', hidden: known && !keepOpen}, fields, h('div', {class: 'rs-slider-row'}, slider, sliderVal));
    /* The money you get from the service (owner, 3 Dec 2026: "the first box is not clear, there are bugs"): one
       total, how it splits, what it is based on in one line, the working folded away. Same numbers as before. */
    const heroBody = h('div', {class: 'rs-hero-body', 'aria-live': 'polite'});
    const hero = h('section', {class: 'rs-hero'}, heroBody, edit); // the fields stay put while typing (only the body redraws)
    const tiles = h('div', {class: 'rs-tiles'});
    const how = h('details', {class: 'rs-how'});
    let counted = false;
    const paint = () => {
      const r = KB.data.rights_and_benefits, m = Number(months.value);
      // the person's own details give the same estimate as Home, the planners and the chat (a hesder track counts its
      // active months); a different service or number typed here is a "what if" until it is saved (5 Dec 2026)
      const e = (() => { let d = null, dm = null; try { d = profileEstimate(); const dv = window.TCProfile && window.TCProfile.derived(); dm = dv && (dv.hesder ? dv.hesder.activeMonths : dv.monthsServed); } catch (_) {}
        return (d && d.grantRate && svc.value === P.service && m === Number(dm)) ? d : KB.estimate(svc.value, m, P.gender); })() || {};
      const valid = Number.isInteger(m) && m > 0 && m <= 60;
      const asOf = tr('Amounts updated: ', 'הסכומים עודכנו: ') + asOfLabel(KB.data.metadata.amounts_as_of || KB.data.metadata.last_updated);
      const perMonth = tr(' / month served', ' לחודש שירות');
      const taxZero = e.taxMonthly && !e.taxMonthly[0] && !e.taxMonthly[1];
      const tax = e.taxMonthly ? (e.taxMonthly[0] === e.taxMonthly[1] ? money(e.taxMonthly[0]) : money(e.taxMonthly[0]) + '–' + money(e.taxMonthly[1])) + tr(' / month', ' לחודש')
        : tr('up to ', 'עד ') + money(2 * (r.tax_credit_points.point_value_2026_monthly || 0)) + tr(' / month', ' לחודש');
      const items = [
        {icon: 'gift', title: r.discharge_grant.name_he, amount: valid ? (e.grant ? money(e.grant) : tr('Needs 12+ months', 'דרושים 12 חודשים ומעלה')) : money(e.grantRate) + perMonth, target: 'discharge_grant'},
        {icon: 'coins', title: r.personal_deposit.name_he, amount: valid ? (e.deposit ? money(e.deposit) : tr('Needs 12+ months', 'דרושים 12 חודשים ומעלה')) : money(e.depositRate) + perMonth, target: 'personal_deposit'},
        // Under 12 months (and not a medical discharge) means 0 points — explain it instead of a bare "0". Full rule + official leaflet are in the tax detail.
        {icon: 'star', title: tr('Tax credit points', 'נקודות זיכוי'), amount: valid && taxZero ? tr('Needs 12+ months', 'דרושים 12 חודשים ומעלה') : tax, target: 'tax_credit_points'},
        {icon: 'briefcase', title: tr('Preferred work', 'עבודה מועדפת'), amount: money(r.preferred_work_grant.amount_2026_number || 0), sub: tr('in an approved sector', 'בעבודה בענף מאושר'), target: 'preferred_work_grant'}
      ];
      const go = t => { const el = document.querySelector('[data-right="' + t + '"]'); if (el) { const grp = el.closest('details.pg-fold'); if (grp) grp.open = true; if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({behavior: 'smooth', block: 'start'}); } };
      // ---- the hero: one total, how it splits, what it is based on ----
      const total = valid ? (e.grant || 0) + (e.deposit || 0) : 0;
      const svcName = (svc.options[svc.selectedIndex] || {}).textContent || '';
      const basis = [svcName, valid ? (hes ? tr(m + ' active months (hesder)', m + ' חודשי שירות פעיל (הסדר)') : tr(m + ' months of service', m + ' חודשי שירות')) : '', valid && e.capped ? tr('counted up to ' + e.countedMonths, 'נספרים עד ' + e.countedMonths) : ''].filter(Boolean).join(' · ');
      const change = h('button', {type: 'button', class: 'rs-change', 'aria-expanded': String(!edit.hidden), onclick: () => { edit.hidden = !edit.hidden; change.setAttribute('aria-expanded', String(!edit.hidden)); change.textContent = edit.hidden ? tr('Change', 'לשנות') : tr('Done', 'סיום'); if (!edit.hidden) { try { (months.offsetParent ? months : svc).focus(); } catch (_) {} } }}, edit.hidden ? tr('Change', 'לשנות') : tr('Done', 'סיום'));
      const kids = [h('p', {class: 'rs-kicker'}, tr('Your money from the service', 'הכסף שלך מהשירות'))];
      if (total) {
        const num = h('b', {class: 'rs-num'}, money(total).replace(/[^\d,.\s]/g, '').trim());
        kids.push(h('div', {class: 'rs-total'}, num, h('span', {class: 'rs-cur'}, '₪')));
        const gp = Math.round((e.grant || 0) / total * 100);
        const seg = (cls, pct) => h('i', {class: cls, style: 'width:' + (counted ? pct : 0) + '%', 'data-w': String(pct)});
        kids.push(h('div', {class: 'rs-split', 'aria-hidden': 'true'}, seg('rs-seg rs-seg-grant', gp), seg('rs-seg rs-seg-dep', 100 - gp)),
          h('div', {class: 'rs-legend'},
            h('button', {type: 'button', class: 'rs-leg', onclick: () => go('discharge_grant')}, h('i', {class: 'rs-dot rs-dot-grant'}), h('span', {}, r.discharge_grant.name_he), h('b', {}, money(e.grant || 0))),
            h('button', {type: 'button', class: 'rs-leg', onclick: () => go('personal_deposit')}, h('i', {class: 'rs-dot rs-dot-dep'}), h('span', {}, r.personal_deposit.name_he), h('b', {}, money(e.deposit || 0)))));
        // the total counts up once when the page opens, and the split fills in with it
        if (!counted) { counted = true; const to = total, from = keepOpen ? (window.__rsLastTotal || 0) : 0, reduce = document.documentElement.dataset.motion === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
          requestAnimationFrame(() => { hero.querySelectorAll('.rs-seg').forEach(i => { i.style.width = i.dataset.w + '%'; });
            if (reduce) return; const t0 = performance.now(), dur = 900;
            const step = t => { const k = Math.min(1, (t - t0) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); num.textContent = money(v).replace(/[^\d,.\s]/g, '').trim(); if (k < 1) requestAnimationFrame(step); };
            requestAnimationFrame(step); }); }
        window.__rsLastTotal = total;
      } else {
        const fr = fullServiceExact();
        kids.push(h('p', {class: 'rs-empty'}, valid ? tr('Grant and deposit need 12 months of service or more.', 'מענק ופיקדון דורשים 12 חודשי שירות ומעלה.')
          : fr ? tr(exactLine(fr, true) + '. Add your months for your own sum.', exactLine(fr, false) + '. מוסיפים כמה חודשים שירתת, ומקבלים את הסכום שלך.')
          : tr('Add your months of service to see your amount.', 'מוסיפים כמה חודשים שירתת, ומקבלים את הסכום שלך.')));
      }
      kids.push(h('div', {class: 'rs-basis'}, h('span', {}, basis ? tr('Based on: ', 'לפי: ') + basis : tr('Tell us your service to calculate', 'מספרים על השירות כדי לחשב')), change));
      heroBody.replaceChildren(...kids);
      // ---- how it is worked out, folded ----
      const lines = [];
      if (valid) lines.push(tr('An estimate for ' + m + ' months of service, by the published rates.', 'הערכה לפי ' + m + ' חודשי שירות ולפי התעריפים שפורסמו.'));
      if (valid && e.capped) lines.push(tr('The grant and deposit count up to ' + e.countedMonths + ' months (32 for men, 24 for women), so ' + e.countedMonths + ' are counted.', 'המענק והפיקדון נספרים עד ' + e.countedMonths + ' חודשים (32 לחייל, 24 לחיילת), ולכן נספרים ' + e.countedMonths + '.'));
      if (valid && e.trainingMonths) lines.push(svc.value === 'combat' ? tr('The first ' + e.trainingMonths + ' training months count at the combat-support rate (the rule for combat soldiers).', e.trainingMonths + ' חודשי ההכשרה הראשונים נספרים בתעריף תומך לחימה (זה הכלל ללוחמים).') : tr('The first ' + e.trainingMonths + ' training months count at the lower rate.', e.trainingMonths + ' חודשי ההכשרה הראשונים נספרים בתעריף הנמוך יותר.'));
      if (!P.gender) lines.push(tr('Choosing male/female soldier sets the exact cap and the tax points.', 'בחירה של חייל או חיילת קובעת את התקרה המדויקת ואת נקודות הזיכוי.'));
      lines.push(tr('The binding amount is the one in your personal area on the official site.', 'הסכום המחייב הוא זה שמופיע באזור האישי באתר הרשמי.'));
      how.replaceChildren(h('summary', {}, tr('How is this worked out?', 'איך זה מחושב?')), h('ul', {class: 'rs-how-list'}, lines.map(x => h('li', {}, x))), h('p', {class: 'rs-asof'}, asOf));
      // ---- the four main rights, as a compact grid ----
      tiles.replaceChildren(...items.filter(it => !(total && (it.target === 'discharge_grant' || it.target === 'personal_deposit'))).map(it => h('button', {type: 'button', class: 'rs-tile', onclick: () => go(it.target)},
        h('span', {class: 'rs-tile-ico'}, icon(it.icon)), h('span', {class: 'rs-tile-t'}, it.title), h('b', {class: 'rs-tile-amt'}, it.amount), it.sub ? h('small', {class: 'rs-tile-sub'}, it.sub) : null)));
    };
    const persist = () => {
      const m = Number(months.value);
      P.service = svc.value; if (gen.isConnected || gen.value) { P.gender = gen.value || P.gender; calcGenderToProfile(gen.value); } if (!hes) { P.monthsServed = Number.isInteger(m) && m > 0 && m <= 60 ? m : ''; P.monthsManual = true; } store();
      // the same correction goes into My details, so Home, the planners, My Path and the chat use it too (5 Dec 2026)
      try { const T = window.TCProfile; if (T && hes) { if (Number.isInteger(m) && m > 0 && m <= 36) T.patch({'service.activeMonths': m}); } else if (T && P.monthsServed) T.patch({'service.monthsServed': P.monthsServed, 'service.monthsConfirmed': true}); if (T && ['combat', 'support', 'other', 'national'].includes(svc.value) && T.get().service.type !== svc.value) T.patch({'service.type': svc.value}); } catch (_) {}
    };
    // Re-render the whole page so every amount below (the rights cards) recomputes
    // from the same saved inputs — no stale numbers left from a previous calculation.
    const rerender = () => { const cur = pageStack[pageStack.length - 1]; if (cur && !page.hidden) { window.__rsKeepOpen = !edit.hidden; const y = page.scrollTop; showPage(cur, false); try { page.scrollTop = y; } catch (_) {} } else paint(); };
    svc.addEventListener('change', () => { persist(); rerender(); });
    gen.addEventListener('change', () => { persist(); rerender(); });
    months.addEventListener('input', () => { persist(); paint(); });
    months.addEventListener('change', rerender);
    paint();
    wrap.append(hero, tiles, how);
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
    gen.addEventListener('change', () => { P.gender = gen.value; store(); calcGenderToProfile(gen.value); draw(); });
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
          h('div', {class: 'plus-wiz-row'}, h('span', {class: 'plus-wiz-label'}, tr('Months served (roughly; 32 = 2 years 8 months)', 'כמה חודשים שירתת? (32 = שנתיים ושמונה חודשים)')),
            h('div', {class: 'plus-wiz-stepper'}, btn('−', step2(-1), 'plus-wiz-pm'), months, btn('+', step2(1), 'plus-wiz-pm'))),
          h('div', {class: 'plus-wiz-chips'}, chip('lone', tr('I was a lone soldier', gword('הייתי חייל בודד','הייתי חיילת בודדה','הייתי חייל/ת בודד/ה'))), chip('reservist', tr('I serve in the reserves', gword('אני משרת במילואים','אני משרתת במילואים','אני משרת/ת במילואים')))),
          h('p', {class: 'plus-wiz-sub'}, tr('Tap only what applies to you — you can skip it.', 'מסמנים רק מה שנכון לגביך — אפשר גם לדלג.')), nav()];
      }
      return [h('h1', {class: 'plus-wiz-title'}, tr('What would help you most right now?', 'מה הכי יעזור לך עכשיו?')), h('p', {class: 'plus-wiz-sub'}, tr('Pick one — the home screen will start with it. You can change it anytime.', 'בוחרים נושא אחד — מסך הבית יתחיל ממנו. אפשר לשנות מתי שרוצים.')),
        h('div', {class: 'plus-wiz-grid'}, choice('pressing', 'money', tr('Money', 'כסף'), 'piggy'), choice('pressing', 'rights', tr('My rights', 'מה מגיע לי'), 'wallet'),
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
    // view by stage (owner, 3 Dec 2026): see the app at each stage of the way, without changing any detail;
    // it lasts for this visit only (closing the app ends it)
    if (window.TCProfile && window.TCProfile.setPreview && window.TCProfile.stages) {
      const cur = (stagePreview() || {}).key || '';
      const go = k => { window.TCProfile.setPreview(k || null); reloadHome(); };
      put(wrap, section(tr('View by stage', 'תצוגה לפי שלב'),
        h('p', {class: 'plus-muted'}, tr('See how the app looks at each stage of the way, without changing your details. It ends when you close the app.', 'לראות איך האפליקציה נראית בכל שלב בדרך, בלי לשנות את הפרטים שלך. זה נגמר כשסוגרים את האפליקציה.')),
        h('div', {class: 'plus-stage-pick', role: 'group', 'aria-label': tr('Stage to view', 'שלב לתצוגה')},
          [['', tr('My own view', 'התצוגה שלי')]].concat(window.TCProfile.stages.map(k => [k, stageName(k)])).map(([k, l]) =>
            h('button', {type: 'button', class: 'plus-stage-opt' + (k === cur ? ' is-on' : ''), 'aria-pressed': String(k === cur), onclick: () => { if (k !== cur) go(k); }}, l)))));
    }
    // the encrypted backup and the phone app are settings, not tools (testers, Dec 2026)
    if (PAGES.backup || PAGES.install) put(wrap, section(tr('Backup and the app', 'גיבוי ואפליקציה'),
      h('div', {class: 'plus-row'}, PAGES.backup ? btn(tr('Encrypted backup', 'גיבוי מוצפן'), () => showPage('backup'), 'plus-btn') : null,
        PAGES.install ? btn(tr('App on my phone', 'אפליקציה בטלפון'), () => showPage('install'), 'plus-btn') : null)));
    // where I come in from (5 Dec 2026): the same five gates as in the sign-up, changeable any time
    if (window.TCEntryDoors && window.TCProfile) {
      const cur = entryOf().k;
      put(wrap, section(tr('Where I am now', 'איפה אני עכשיו'), h('p', {class: 'plus-muted'}, tr('Home, My Path and the Companion fit themselves to it.', 'הבית, המסלול והמלווה מתאימים את עצמם לזה.')),
        h('div', {class: 'plus-stage-pick', role: 'radiogroup', 'aria-label': tr('Where I am now', 'איפה אני עכשיו')},
          window.TCEntryDoors(he()).map(([k, , t]) => h('button', {type: 'button', role: 'radio', class: 'plus-stage-opt' + (k === cur ? ' is-on' : ''), 'aria-checked': String(k === cur), onclick: () => { setEntry(k === cur ? '' : k); showPage('help', false); }}, t)))));
    }
    // one switch (owner, 5 Dec 2026: the chat did not know what was filled in the app; the switch lived only on a separate page)
    if (window.MomentumJourney && !P.infoOnly) {
      const on = (() => { try { return !!window.MomentumJourney.read().privacy.shareWithAI; } catch (_) { return false; } })();
      const cb = h('input', {type: 'checkbox', id: 'plusShareAI'}); cb.checked = on;
      cb.addEventListener('change', () => { setShareAI(cb.checked); toast(cb.checked ? tr('The Companion will use what you filled in ✓', 'המלווה ישתמש במה שמילאת ✓') : tr('Sharing with the AI is off', 'השיתוף עם ה-AI כבוי')); showPage('help', false); });
      put(wrap, section(tr('What the Companion knows about me', 'מה המלווה יודע עליי'),
        h('label', {class: 'pa-toggle', for: 'plusShareAI'}, cb, h('span', {}, tr('Let the AI chat use what I filled in the app: questionnaires, My Path, strengths and CV', 'לאפשר לצ\'אט עם ה-AI להשתמש במה שמילאתי באפליקציה: שאלונים, המסלול שלי, חוזקות וקורות חיים'))),
        h('p', {class: 'plus-muted'}, tr('Off unless you turn it on. It is sent only when you write in the chat, never your name, phone or email, and you can turn it off at any time.', 'כבוי עד שמפעילים. נשלח רק כשכותבים בצ\'אט, אף פעם לא שם, טלפון או מייל, ואפשר לכבות בכל רגע.'),
        PAGES.aboutme ? btn(tr('What the app knows about me', 'מה האפליקציה יודעת עליי'), () => showPage('aboutme'), 'plus-link') : null)));
    }
    // Privacy (short)
    put(wrap, section(tr('Privacy in short', 'פרטיות בקצרה'), list(he()
      ? ['הכול נשמר רק בדפדפן במכשיר הזה.', ...(window.MomentumStats && window.MomentumStats.enabled() ? ['ספירה אנונימית של שימוש נשלחת רק אם הסכמת, בלי שם, תוכן או מזהה.'] : []), 'הודעות נשלחות ל-AI חיצוני רק אחרי שאישרת, ואפשר לבטל בכל רגע.', 'פרטי המסע נשלחים ל-AI רק אם הפעלת זאת בהגדרות המסע.', 'אפשר לייצא, לגבות או למחוק הכול.']
      : ['Everything is saved only in this browser on this device.', ...(window.MomentumStats && window.MomentumStats.enabled() ? ['Anonymous usage counts are sent only if you agreed, with no name, content or identifier.'] : []), 'Messages go to an external AI only after you approve, and you can withdraw anytime.', 'Journey details are shared with the AI only if you turn that on in My Journey.', 'You can export, back up or delete everything.']),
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
      h('p', {class: 'plus-muted'}, tr('Deletes everything saved on this device — your name, details, estimate, CV, strengths profile, skills, the discharge-guide checklist and all conversations. Cannot be undone. Use it if you are handing the device to someone else or want a clean start.', 'מוחק את כל מה ששמור במכשיר — השם, הפרטים, ההערכה, קורות החיים, פרופיל החוזקות, המיומנויות, הסימונים במדריך השחרור וכל השיחות. אי אפשר לבטל. השתמשו בזה אם מעבירים את המכשיר למישהו אחר או רוצים להתחיל נקי.')),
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
  const NAV = [
    ['home', 'home', () => goHome()],
    ['chat', 'chat', () => P.infoOnly ? showPage('rights') : goChat()],
    ['journey', 'map', () => { if (window.MomentumPath && PAGES.path) { showPage('path'); setNav('journey'); } else { location.href = journeyUrl('overview'); } }],
    ['tools', 'listcheck', () => showPage('tools')],
    ['help', 'person', () => showPage('help')]
  ];
  function paintNav() {
    nav.setAttribute('aria-label', tr('Main navigation', 'ניווט ראשי'));
    const iconFn = window.MomentumPlusIcon;
    nav.replaceChildren(...NAV.filter(([id]) => id !== 'tools' || PAGES.tools).map(([id, icon, fn]) => {
      const label = {home: tr('Home', 'בית'), chat: P.infoOnly ? tr('Info', 'מידע') : tr('Chat', "צ'אט"), journey: tr('My Path', 'המסלול שלי'), tools: tr('Tools', 'כלים'), help: tr('Settings', 'הגדרות')}[id];
      return h('button', {type: 'button', 'data-nav': id, onclick: () => { try { sessionStorage.removeItem('mp-ob-cur'); } catch (_) {} fn(); }}, iconFn(id === 'chat' && P.infoOnly ? 'info' : icon, 'plus-nav-ico'), h('span', {}, label));
    }));
    setNav(currentNav);
  }
  let currentNav = 'home';
  function setNav(id) {
    currentNav = id;
    try { document.body.classList.toggle('plus-on-chat', id === 'chat'); } catch (_) {}
    nav.querySelectorAll('[data-nav]').forEach(b => { if (b.dataset.nav === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }

  /* ================================================================
     CHAT — conversation modes, tools, save-to-journey, listen
     ================================================================ */
  const tools = h('div', {id: 'plusChatTools', class: 'plus-chat-tools'});
  if ($('composer')) $('composer').before(tools);
  // came to the chat from a step of My Path: one tap back to it, and one tap to keep the last answer in that step (owner, 3 Dec 2026)
  function fromPathChips() {
    let fp = null; try { fp = JSON.parse(sessionStorage.getItem('mp-from-path') || 'null'); } catch (_) {}
    if (!fp || !fp.pathId) return [];
    const back = () => { try { sessionStorage.removeItem('mp-from-path'); } catch (_) {} window.__tcpOpen = fp.pathId; showPage('path'); };
    const keep = () => {
      const last = [...(S.messages || [])].reverse().find(m => m.role === 'assistant');
      const text = last ? String(last.text || last.content || (last.data && (last.data.reply || last.data.message)) || '').replace(/\s+/g, ' ').trim() : '';
      if (!text) { toast(tr('Ask something first, then keep the answer.', 'קודם לשאול משהו, ואז לשמור את התשובה.')); return; }
      try {
        const St = window.TCPath, pp = St && St.get(fp.pathId); if (!pp) return;
        St.update(fp.pathId, {milestones: pp.milestones.map(x => x.key === fp.key ? Object.assign({}, x, {note: ((x.note ? x.note + '\n' : '') + text).slice(0, 600)}) : x)});
        toast(tr('Kept in the step "' + fp.title + '" ✓', 'נשמר בצעד "' + fp.title + '" ✓'), {link: null});
      } catch (_) {}
    };
    return [btn(tr('Back to the step: ', 'חזרה לצעד: ') + fp.title, back, 'plus-chip on'), btn(tr('Keep this answer in the step', 'לשמור את התשובה בצעד'), keep, 'plus-chip')];
  }
  function paintTools() {
    const fpc = fromPathChips();
    tools.hidden = !hasUserMessages() && !fpc.length;
    tools.replaceChildren(...fpc,
      btn(tr("I'm not feeling okay", gword('אני לא מרגיש בסדר', 'אני לא מרגישה בסדר', 'אני לא מרגיש/ה בסדר')), () => showPage('distress'), 'plus-chip plus-chip-soft'),
      btn(tr('Summary & next step', 'סיכום וצעד הבא'), summarize, 'plus-chip'),
      btn(tr('Skip this question', 'דילוג על השאלה'), skipQuestion, 'plus-chip')
    );
  }
  function summarize() {
    if (typeof sendUser !== 'function') return;
    const userCount = (S.messages || []).filter(m => m.role === 'user').length;
    if (userCount < 2) { toast(tr('Talk a little more first, then I can summarize.', 'נדבר עוד קצת ואז אוכל לסכם.')); return; }
    sendUser(tr('Please summarize our conversation so far in 3–5 short lines, then suggest one small, concrete next step I could save to My Journey.',
      'סכם בבקשה את השיחה שלנו עד עכשיו ב-3–5 שורות קצרות, ואז הצע צעד הבא אחד קטן וקונקרטי שאוכל לשמור במסע שלי.'));
  }
  function skipQuestion() {
    if (typeof sendUser !== 'function') return;
    sendUser(tr("I'd rather skip that question for now.", gword('אני מעדיף לדלג על השאלה הזאת כרגע.', 'אני מעדיפה לדלג על השאלה הזאת כרגע.', 'אפשר לדלג על השאלה הזאת כרגע?')));
  }
  function hasUserMessages() { return (S.messages || []).some(m => m.role === 'user'); }
  const pill = (iconName, text, fn, cls) => h('button', {type: 'button', class: 'plus-qr' + (cls ? ' ' + cls : ''), onclick: fn}, icon(iconName, 'plus-qr-ico'), h('span', {}, text));
  // the question this stage usually starts with (owner, 3 Dec 2026); it is asked like any typed question
  function reloadHome() {
    try { const q = new URLSearchParams(location.search); q.delete('page'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + '#home'); } catch (_) {}
    location.reload();
  }
  function stagePreviewBadge() {
    const pv = stagePreview(); if (!pv || $('plusStagePv')) return;
    const back = () => { try { window.TCProfile.setPreview(null); } catch (_) {} reloadHome(); };
    document.body.append(h('div', {id: 'plusStagePv', class: 'plus-stage-pv', role: 'status', dir: he() ? 'rtl' : 'ltr'},
      h('span', {}, tr('Example view: ', 'תצוגה לדוגמה: ') + stageName(pv.key)),
      h('button', {type: 'button', class: 'plus-stage-pv-x', onclick: back}, tr('Back to my view', 'חזרה לתצוגה שלי'))));
  }
  function stagePill(barOf) {
    const k = (stageNow() || {}).key;
    const Q = {
      pre_far: [tr('What to prepare before discharge?', 'מה כדאי להכין לפני השחרור?'), tr('I am being discharged in a few months. What is worth preparing already, and in what order?', gword('אני משתחרר בעוד כמה חודשים', 'אני משתחררת בעוד כמה חודשים', 'אני משתחרר/ת בעוד כמה חודשים') + '. מה כדאי להכין כבר עכשיו, ובאיזה סדר?')],
      pre_near: [tr('What to arrange before discharge?', 'מה לסדר לפני השחרור?'), tr('I have less than three months until discharge. What is important to arrange before I leave?', 'נשארו לי פחות משלושה חודשים לשחרור. מה חשוב לסדר לפני היציאה?')],
      first_month: [tr('What to do in the first month?', 'מה עושים בחודש הראשון?'), tr('I was just discharged. What should I do in the first month, and in what order?', gword('השתחררתי עכשיו', 'השתחררתי עכשיו', 'השתחררתי עכשיו') + '. מה כדאי לעשות בחודש הראשון, ובאיזה סדר?')],
      early: [tr('How do I choose a direction?', 'איך בוחרים כיוון?'), tr('I was discharged a few months ago and I am not sure what is next. How do I choose a direction?', 'השתחררתי לפני כמה חודשים ' + gword('ואני עוד לא בטוח', 'ואני עוד לא בטוחה', 'ואני עוד לא בטוח/ה') + ' מה הלאה. איך בוחרים כיוון?')],
      half_year: [tr('What is my next step?', 'מה הצעד הבא שלי?'), tr('About half a year has passed since my discharge. What is worth planning for the coming year?', 'עברה כחצי שנה מהשחרור. מה כדאי לתכנן לשנה הקרובה?')],
      year_plus: [tr('What is still open for me?', 'מה עוד בתוקף בשבילי?'), tr('I was discharged more than a year ago. What is still open for me, and when does it close?', 'השתחררתי לפני יותר משנה. מה עוד בתוקף בשבילי, ומתי זה נסגר?')]
    }[k];
    if (!Q || P.infoOnly) return null;
    return pill('compass', Q[0], () => { try { const b = barOf(); if (b) b.remove(); } catch (_) {} openTopic('', Q[1]); }, 'plus-qr-stage');
  }
  function maybeOfferModes() {
    const old = $('plusModes'); if (old) old.remove();
    paintSavePill();
    if (hasUserMessages() || S.activeTopic || P.infoOnly) return;
    const bar = h('div', {id: 'plusModes', class: 'plus-qrs', role: 'group', 'aria-label': tr('How would you like to start?', 'איך נוח לך להתחיל?')},
      stagePill(() => bar),
      pill('talk', tr('I just want to talk', 'אני רק רוצה לדבר'), () => startMode('talk')),
      pill('check', tr('I want to do something practical', 'אני רוצה לעשות משהו מעשי'), () => startMode('practical')),
      pill('heart', tr("I'm not feeling okay", gword('אני לא מרגיש בסדר', 'אני לא מרגישה בסדר', 'אני לא מרגיש/ה בסדר')), () => showPage('distress')),
      btn(tr('Skip', 'דילוג'), () => bar.remove(), 'plus-qr-skip'));
    const thread = $('thread'); if (thread) thread.after(bar); else tools.after(bar);
    setTimeout(() => { const c = $('chat'); if (c) c.scrollTop = c.scrollHeight; }, 60);
  }
  // "Save to My Journey" for the latest reply (reference pill above the composer)
  function paintSavePill() {
    let p = $('plusSavePill');
    const last = [...(S.messages || [])].reverse().find(m => m.role === 'assistant' && m.text && m.text.length > 20);
    // Nothing worth saving yet (only the greeting / mode prompt): keep the screen free for the quick replies.
    if (!last || P.infoOnly || last.kind === 'opening' || last.kind === 'plus-mode' || !hasUserMessages()) { if (p) p.remove(); return; }
    if (!p) {
      p = h('button', {type: 'button', id: 'plusSavePill', class: 'plus-save-pill'}, h('span', {}), icon('bookmark', 'plus-qr-ico'));
      tools.before(p);
    }
    p.firstChild.textContent = tr('Save to "My Journey"', 'לשמור ל"המסע שלי"');
    p.disabled = false;
    p.onclick = () => {
      const text = String(last.text);
      const first = text.split(/[.!?:\n]/).map(x => x.trim()).find(x => x.length > 8) || text;
      if (saveAction(first.slice(0, 150), text)) { p.firstChild.textContent = tr('Saved ✓', 'נשמר ✓'); p.disabled = true; }
    };
  }
  // Questions built from the soldier's real details (never generic filler); each shows only when its data exists.
  function personalQuestions() {
    const q = [], m = monthsSinceDischarge(), e = profileEstimate();
    try { const n = window.__tcpNextStep && window.__tcpNextStep(); if (n) q.push(tr('Help me with my next step: ' + n.title, 'תעזור לי עם הצעד הבא שלי: ' + n.title)); } catch (_) {}
    if (m !== null && m < 3) q.push(tr((m ? 'I was discharged ' + m + ' month' + (m > 1 ? 's' : '') + ' ago' : 'I was discharged this month') + ', what should I take care of first?', 'השתחררתי ' + (m ? 'לפני ' + m + ' חודשים' : 'החודש') + ', במה כדאי לטפל קודם?'));
    if (e && e.deposit) q.push(tr('How can I best use my deposit of about ' + money(e.deposit) + '?', 'איך כדאי לי להשתמש בפיקדון של ' + money(e.deposit) + '?'));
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
    // no direction yet and the fit questionnaire not done: it comes first (it builds the whole plan, not one field)
    try { if (!guidanceDone() && PAGES.guided && /כיוון|לא יודע(?:ת)? מה|לא בטוח(?:ה)? מה|מה לעשות עם עצמי|direction|don't know what|not sure what/i.test(asked || '')) add('guided'); } catch (_) {}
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
      // Small icon buttons (save / listen) — the labelled "Save to My Journey" pill sits above the composer.
      const saveBtn = h('button', {type: 'button', class: 'plus-ticon', title: tr('Save to My Journey', 'לשמור במסע'), 'aria-label': important ? tr('Save this to My Journey', 'רוצה לשמור את זה במסע שלך?') : tr('Save to My Journey', 'לשמור במסע'), onclick: () => {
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
    offline.textContent = tr('You are offline. Information pages and My Journey still work; the AI chat returns when you reconnect.', 'אין חיבור לאינטרנט. עמודי המידע והמסע שלך זמינים; השיחה עם ה-AI תחזור כשהחיבור יחזור.');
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
    // soldier turned on sharing with the AI in My Journey; otherwise only the records that relate to this message.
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
          // what the fit questionnaire already knows: the chat never asks it again, and sends whoever has no direction to it (owner, 3 Dec 2026)
          try { const gq = P.guided || {}, clip = x => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 60);
            if (gq.studyTarget) facts.push('in the fit questionnaire they picked studies in: ' + clip(gq.studyTarget));
            if (gq.jobTarget) facts.push('in the fit questionnaire they picked work in: ' + clip(gq.jobTarget));
            if (P.cv && P.cv.headline) facts.push('job title on their CV: ' + clip(P.cv.headline));
            facts.push(guidanceDone() ? 'they already completed the in-app fit questionnaire (do not ask those questions again; build on them)'
              : 'they have not completed the in-app fit questionnaire ("שאלון ההתאמה" / "fit questionnaire"); if they have no direction, suggest it as one option'); } catch (_) {}
          // self-reported grades (Dec 2026): an estimate the soldier typed or a band; never proof of eligibility or an admission threshold
          const ed = tp.education || {}, BB = {lo: 'under 90', mid: '90-100', hi: '100-110', top: '110+'}, PB = {lo: 'under 550', mid: '550-620', hi: '620-680', top: '680+'};
          if (ed.bagrutAvg !== '' && ed.bagrutAvg != null) facts.push('self-reported bagrut average: ' + ed.bagrutAvg + ' (estimate)');
          else if (BB[ed.bagrutAvgBand]) facts.push('self-reported bagrut average: ' + BB[ed.bagrutAvgBand] + ' (estimate)');
          if (ed.psyScore !== '' && ed.psyScore != null) facts.push('self-reported psychometric score: ' + ed.psyScore + ' (estimate)');
          else if (PB[ed.psyBand]) facts.push('self-reported psychometric score: ' + PB[ed.psyBand] + ' (estimate)');
          if (BB[ed.bagrutAvgBand] || PB[ed.psyBand] || ed.bagrutAvg || ed.psyScore) facts.push('the grades are self-reported estimates: do not confirm admission or eligibility from them and do not state admission thresholds');
          // My Path (owner, 5 Dec 2026: "the chat is not connected to anything"): each goal's line, how far along, and the next step
          try { const TPL = {job: 'finding work', degree: 'studies', course: 'a course', business: 'a business', trip: 'a trip', rest: 'rest and reset', money: 'money order', move: 'moving out', driving: 'driving licence'};
            const lines = (window.TCPath ? window.TCPath.list() : []).filter(x => x.status !== 'archived').slice(0, 4).map(x => { const ms = x.milestones || [], done = ms.filter(m => m.done).length, nx = ms.find(m => !m.done);
              return (TPL[x.type] || x.type) + ': ' + done + ' of ' + ms.length + ' steps done' + (nx ? ', next step "' + String(nx.title || '').slice(0, 70) + '"' + (nx.date ? ' by ' + String(nx.date).slice(0, 10) : '') : ', all steps done'); });
            if (lines.length) facts.push('their My Path in the app (name steps exactly like this; point them to "המסלול שלי" / "My Path" to tick a step): ' + lines.join(' | ')); } catch (_) {}
          // the field quiz result, when they took it
          try { const q = window.MomentumProfile && window.MomentumProfile.read().quiz, QN = {people: 'people & leadership', tech: 'technical & hands-on', data: 'analysis & systems', care: 'care & education', field: 'field & action'};
            const RN = {R: 'Realistic/hands-on', I: 'Investigative', A: 'Artistic', S: 'Social/helping', E: 'Enterprising/leading', C: 'Conventional/organising'};
            if (q && q.v === 2 && q.code) facts.push('the study & career compass in the app (O*NET-based interest activities) gave their Holland interest profile ' + String(q.code).split('').map(c => RN[c] || c).join(' > ') + (q.values && q.values.length ? '; what matters to them at work: ' + q.values.join(', ') : '') + ' (it opens options, not a verdict; help them check 3-5 options in depth and keep a second best)');
            else if (q && q.tags && QN[q.tags[0]]) facts.push('the "which field fits me" quiz in the app pointed to: ' + QN[q.tags[0]] + ' (a starting point, not a verdict)'); } catch (_) {}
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
    /* The tour (owner, 3 Dec 2026: "when it opens the pages it highlights nothing, and it is not smooth").
       One rounded light over an even dim, drawn as a single SVG path so the dim and its outline can never part.
       On the same screen the light glides to the next element while the view scrolls with it, frame by frame.
       Into another screen: the light closes where it is, the screen changes under the dim, the view is set before
       it is first painted, and the light opens on the one thing that screen is about. */
    let active = null; // {steps, i, onEnd, cleanup, seq, raf, hole, clip}
    const anim = () => !reduceMotion();
    function el(sel) { try { return document.querySelector(sel); } catch (_) { return null; } }
    const shown = n => { if (!n || !n.isConnected) return false; const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
    // ---- which screen are we on, and how to get to the one a step needs ----
    function onChat() { return page.hidden && hub && hub.hidden; }      // chat view: both the plus-page and the home hub are hidden
    function onHome() { return hub && !hub.hidden && page.hidden; }
    function ensureHome() { if (!onHome()) goHome(); }
    function ensurePage(id) { if (page.hidden || pageStack[pageStack.length - 1] !== id) showPage(id); }
    function ensureChat() {
      if (P.infoOnly) { ensurePage('rights'); return; }
      if (!onChat()) goChat(); // only shows the view: nothing is sent, and consent waits until the person comes to talk
      try { const a = document.activeElement; if (a && a.id === 'input') a.blur(); } catch (_) {} // no keyboard popping up mid-tour
    }
    const screenKey = () => onHome() ? 'home' : onChat() ? 'chat' : (!page.hidden ? 'page:' + (pageStack[pageStack.length - 1] || '') : '');
    // A def lights an element: {hi: selector, or a list where the first one on screen wins}, on Home unless it says
    // {nav: fn, key: 'page:<id>' | 'chat'}. {center:true}, or nothing to light, is a card over an even dim.
    // `avail` decides inclusion so the "X of Y" count stays right.
    function build(defs) {
      const out = [];
      defs.forEach(d => {
        const find = d.hi ? [].concat(d.hi) : [];
        const ok = d.avail ? !!d.avail() : (find.length ? find.some(s => shown(el(s))) : true);
        if (!ok) return;
        out.push({screen: d.screen || (d.nav ? d.nav : ensureHome), key: d.key || (d.nav || d.screen ? '' : 'home'), find, center: !!d.center || !find.length, he: d.he, en: d.en});
      });
      return out;
    }
    function target(step) { if (!step || step.center) return null; for (const s of step.find) { const n = el(s); if (shown(n)) return n; } return null; }
    function root() {
      let r = $('mgRoot');
      if (!r) {
        r = h('div', {id: 'mgRoot', class: 'mg-root' + (anim() ? ' mg-anim' : ''), 'aria-hidden': 'false'});
        // the dim with its hole, and the hole's outline, are one drawing; a transparent catcher keeps the lit element untouchable
        r.innerHTML = '<svg id="mgSvg" class="mg-svg" aria-hidden="true" focusable="false"><path id="mgShade" class="mg-shade" fill-rule="evenodd" d=""></path><path id="mgRingLine" class="mg-ring-line" d=""></path></svg>' +
          '<div id="mgCatch" class="mg-catch"></div>';
        document.body.appendChild(r);
        if (anim()) { r.style.opacity = '0'; requestAnimationFrame(() => { r.style.opacity = '1'; }); }
      }
      return r;
    }
    // ---- drawing the light ----
    const f1 = v => Math.round(v * 10) / 10;
    function rr(b) {
      const x = f1(b.x), y = f1(b.y), w = f1(b.w), hh = f1(b.h), r = f1(Math.max(0, Math.min(b.r, b.w / 2, b.h / 2)));
      return 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) + 'V' + (y + hh - r) +
        'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + hh) + 'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + hh - r) +
        'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z';
    }
    function draw(b) {
      if (!active) return;
      const open = !!(b && b.w > 1 && b.h > 1); active.hole = open ? b : null;
      const shade = $('mgShade'), ring = $('mgRingLine'); if (!shade) return;
      const W = window.innerWidth + 40, H = window.innerHeight + 40, hole = open ? rr(b) : '';
      shade.setAttribute('d', 'M-20 -20H' + W + 'V' + H + 'H-20Z' + hole);
      ring.setAttribute('d', hole);
      ring.style.opacity = open ? String(Math.min(1, Math.min(b.w, b.h) / 28)) : '0';
    }
    // the box the light takes around an element: a little air, its own corner shape, kept on screen; tall ones show their top
    function litRect(n) {
      const r = n.getBoundingClientRect(), pad = 7, vw = window.innerWidth, vh = window.innerHeight;
      const hgt = active && active.clip ? Math.min(r.height, active.clip) : r.height;
      let rad = 14; try { rad = Math.max(10, Math.min(22, (parseFloat(getComputedStyle(n).borderTopLeftRadius) || 8) + pad)); } catch (_) {}
      const x = Math.max(3, r.left - pad), y = Math.max(3, r.top - pad);
      return {x, y, w: Math.max(0, Math.min(vw - 3, r.right + pad) - x), h: Math.max(0, Math.min(vh - 3, r.top + hgt + pad) - y), r: rad};
    }
    const lerp = (a, b, k) => a + (b - a) * k;
    const mix = (a, b, k) => ({x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k), r: lerp(a.r, b.r, k)});
    const shut = b => ({x: b.x + b.w / 2, y: b.y + b.h / 2, w: 0, h: 0, r: 0});
    const grow = (b, k) => ({x: b.x + b.w * (1 - k) / 2, y: b.y + b.h * (1 - k) / 2, w: b.w * k, h: b.h * k, r: b.r * k});
    const EASE = {glide: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, open: k => 1 - Math.pow(1 - k, 4), close: k => k * k};
    function stop() { if (active && active.raf) { cancelAnimationFrame(active.raf); active.raf = 0; } }
    function tween(ms, frame, done) {
      stop();
      if (!anim() || ms <= 0) { frame(1); if (done) done(); return; }
      const t0 = performance.now();
      const tick = now => {
        if (!active) return;
        const k = Math.min(1, (now - t0) / ms); frame(k);
        if (k < 1) active.raf = requestAnimationFrame(tick); else { active.raf = 0; if (done) done(); }
      };
      active.raf = requestAnimationFrame(tick);
    }
    // ---- where the view should be so the lit element and its card both sit in the visible band ----
    function scrollerOf(n) {
      for (let e = n; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (e !== n && /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) return e;
        if (cs.position === 'fixed') return null; // in a fixed bar (the menu at the bottom, the chat box): always on screen
      }
      const se = document.scrollingElement || document.documentElement;
      return se.scrollHeight > window.innerHeight + 1 ? se : null;
    }
    // Measured where the screen will rest, not mid-animation: a sheet still sliding up reports its final place by offsetTop.
    function plan(n, cardH) {
      const vh = window.innerHeight, gap = 14, sc = scrollerOf(n);
      const win = !sc || sc === document.scrollingElement || sc === document.documentElement;
      const sr = win ? {top: 0} : sc.getBoundingClientRect();
      const scTop = win ? 0 : (getComputedStyle(sc).position === 'fixed' ? sc.offsetTop : sr.top);
      const head = win ? null : sc.querySelector(':scope > .plus-head');
      const top = scTop + (head ? head.offsetHeight : 0) + 10;
      let bottom = (win ? vh : Math.min(vh, scTop + sc.clientHeight)) - 10;
      const nav = $('plusNav'); if (nav && !nav.hidden && nav.offsetHeight && nav.offsetHeight < vh / 3) bottom = Math.min(bottom, vh - nav.offsetHeight - 10);
      const room = bottom - top, tr = n.getBoundingClientRect();
      const clip = tr.height > room - cardH - gap * 2 ? Math.max(84, room - cardH - gap * 2) : 0; // a tall element: light its top part
      const hgt = clip ? Math.min(tr.height, clip) : tr.height;
      if (!sc) return {sc: null, clip};
      const y = tr.top - sr.top + scTop; // where it will be, measured from the top of the screen
      const cardFits = vh - (y + hgt) - gap - 12 >= cardH || y - gap - 12 >= cardH;
      if (y >= top && y + hgt <= bottom && cardFits) return {sc: null, clip}; // already well placed: do not move the view
      const block = hgt + gap + cardH, want = block <= room ? top + (room - block) / 2 : top + 4;
      const to = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, sc.scrollTop + (y - want)));
      return Math.abs(to - sc.scrollTop) < 2 ? {sc: null, clip} : {sc, from: sc.scrollTop, to, clip};
    }
    // ---- the card ----
    // while the card is out of sight between steps, a second tap on where "Next" was does not skip a step
    const moving = () => { const r = $('mgRoot'); return !!(r && r.classList.contains('mg-busy')); };
    const words = step => { const v = he() ? step.he : step.en; try { return typeof v === 'function' ? v() : v; } catch (_) { return ''; } };
    function fillCard(box, step, i, total) {
      const last = i >= total - 1, old = box.querySelector('.mg-prog i');
      const bar = h('i', {}); bar.style.width = old ? old.style.width : '0%';
      box.replaceChildren(
        h('div', {class: 'mg-top'},
          h('p', {class: 'mg-count'}, tr((i + 1) + ' of ' + total, (i + 1) + ' מתוך ' + total)),
          h('span', {class: 'mg-prog', 'aria-hidden': 'true'}, bar)),
        h('p', {class: 'mg-text'}, words(step)),
        h('div', {class: 'mg-btns'},
          btn(tr('Skip the tour', 'לדלג על הסיור'), () => end('skip'), 'mg-skip'),
          h('div', {class: 'mg-btns-main'},
            i > 0 ? btn(tr('Back', 'הקודם'), () => { if (!moving()) go(-1); }, 'mg-back') : null,
            btn(last ? tr('Done', 'סיום') : tr('Next', 'הבא'), () => { if (moving()) return; if (last) end('done'); else go(1); }, 'mg-next'))));
      box.dataset.pct = Math.round((i + 1) / total * 100) + '%';
    }
    function cardHeight(step) {
      const m = h('div', {class: 'mg-pop mg-measure', 'aria-hidden': 'true'}); m.dir = he() ? 'rtl' : 'ltr';
      fillCard(m, step, active.i, active.steps.length); root().appendChild(m);
      const hgt = m.getBoundingClientRect().height; m.remove(); return hgt || 170;
    }
    function placeCard(b) {
      const pop = $('mgPop'); if (!pop) return;
      const vw = window.innerWidth, vh = window.innerHeight, gap = 14, m = 12, lit = !!(b && b.w > 1);
      pop.style.maxWidth = Math.min(lit ? 340 : 360, vw - 24) + 'px';
      const pr = pop.getBoundingClientRect();
      let top = (vh - pr.height) / 2, left = (vw - pr.width) / 2, side = 'center';
      if (lit) {
        const below = b.y + b.h + gap, above = b.y - gap - pr.height;
        if (below + pr.height + m <= vh) { top = below; side = 'below'; }
        else if (above >= m) { top = above; side = 'above'; }
        else if (vh - (b.y + b.h) >= b.y) { top = vh - pr.height - m; side = 'below'; } // no room either side: the roomier edge
        else { top = m; side = 'above'; }
        left = b.x + b.w / 2 - pr.width / 2;
      }
      pop.style.top = Math.round(Math.max(m, Math.min(vh - pr.height - m, top))) + 'px';
      pop.style.left = Math.round(Math.max(m, Math.min(vw - pr.width - m, left))) + 'px';
      pop.dataset.side = side; // the card rises from the side it sits on
    }
    // ---- one step ----
    function render() {
      if (!active) return;
      stop();
      const seq = ++active.seq, stale = () => !active || active.seq !== seq;
      const step = active.steps[active.i], total = active.steps.length;
      const r = root();
      let pop = $('mgPop');
      if (!pop) { pop = h('div', {id: 'mgPop', class: 'mg-pop', role: 'dialog', 'aria-modal': 'true', 'aria-live': 'polite'}); r.appendChild(pop); }
      r.classList.add('mg-busy'); // the card steps out first; its new words go in once it is out of sight
      const reveal = b => {
        if (stale()) return;
        pop.dir = he() ? 'rtl' : 'ltr'; fillCard(pop, step, active.i, total); placeCard(b);
        requestAnimationFrame(() => {
          if (stale()) return;
          r.classList.remove('mg-busy');
          const bar = pop.querySelector('.mg-prog i'); if (bar) bar.style.width = pop.dataset.pct || '0%';
          try { const nx = pop.querySelector('.mg-next'); if (nx) nx.focus({preventScroll: true}); } catch (_) {}
        });
      };
      const setScroll = (sc, v) => { try { sc.scrollTop = v; } catch (_) {} };
      const here = screenKey(), from = active.hole;
      if (from && step.key && step.key === here) {
        // same screen: the light glides to the next element while the view scrolls with it, in the same rhythm
        const n = target(step);
        if (!n) { tween(220, k => draw(mix(from, shut(from), EASE.close(k))), () => reveal(null)); return; }
        const pl = plan(n, cardHeight(step)); active.clip = pl.clip;
        tween(440, k => {
          const e = EASE.glide(k);
          if (pl.sc) setScroll(pl.sc, pl.from + (pl.to - pl.from) * e);
          draw(mix(from, litRect(n), e));
        }, () => { draw(litRect(n)); reveal(litRect(n)); });
        return;
      }
      // another screen (or the first step): close the light, change the screen under an even dim, then open on the target
      const afterClose = () => {
        if (stale()) return;
        draw(null);
        try { if (step.screen) step.screen(); } catch (_) {}
        if (step.center) { reveal(null); return; }
        const t0 = performance.now(); let n = null, last = '', still = 0, placed = false;
        const poll = () => {
          if (stale()) return;
          const now = performance.now(), ready = !step.key || screenKey() === step.key;
          n = ready ? target(step) : null;
          if (n && !placed) { // set the view before the new screen is first painted, so it simply appears in place
            placed = true; const pl = plan(n, cardHeight(step)); active.clip = pl.clip; if (pl.sc) setScroll(pl.sc, pl.to);
          }
          if (n) {
            const q = n.getBoundingClientRect(), k = Math.round(q.top) + ',' + Math.round(q.left) + ',' + Math.round(q.width) + ',' + Math.round(q.height);
            still = k === last ? still + 1 : 0; last = k;
            if (still >= 2 || now - t0 > 1400) { // it stopped moving (a sheet finished sliding up): open the light on it
              tween(340, k2 => draw(grow(litRect(n), EASE.open(k2))), () => { draw(litRect(n)); reveal(litRect(n)); });
              return;
            }
          } else if (now - t0 > 1800) { reveal(null); return; } // nothing to point at: a calm card in the middle
          active.raf = requestAnimationFrame(poll);
        };
        poll();
      };
      if (from) tween(180, k => draw(mix(from, shut(from), EASE.close(k))), afterClose);
      else afterClose();
    }
    function go(delta) { if (!active) return; const i = Math.max(0, Math.min(active.steps.length - 1, active.i + delta)); if (i === active.i) return; active.i = i; render(); }
    function end(reason) {
      if (!active) return;
      stop();
      const done = active.onEnd; active.cleanup(); active = null;
      const r = $('mgRoot');
      if (r) {
        r.id = 'mgRootGone'; // a new tour started right away builds its own layer
        if (anim()) { r.style.opacity = '0'; setTimeout(() => r.remove(), 220); } // fade out, then go
        else r.remove();
      }
      try { if (done) done(reason); } catch (_) {}
    }
    function start(steps, onEnd) {
      if (active || !steps.length) { if (onEnd && !steps.length) { try { onEnd('empty'); } catch (_) {} } return false; }
      const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); end('skip'); } };
      // the screen moved under the tour (a resize, the phone's bars): the light and the card follow, without animation
      const onMove = () => {
        if (!active || active.raf) return;
        const n = target(active.steps[active.i]), b = n ? litRect(n) : null;
        draw(b); placeCard(b);
      };
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', onMove, true);
      window.addEventListener('scroll', onMove, {capture: true, passive: true});
      active = {steps, i: 0, onEnd, seq: 0, raf: 0, hole: null, clip: 0, cleanup() {
        document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onMove, true);
        window.removeEventListener('scroll', onMove, {capture: true, passive: true});
      }};
      // A tap outside the bubble ends the tour (it must never trap the screen) — brief P1-9
      root().querySelector('#mgCatch').addEventListener('click', e => { e.stopPropagation(); end('skip'); });
      draw(null);
      render();
      return true;
    }
    // Wait until Home is actually shown and its grid is laid out, then call cb. Gives up quietly after a few seconds.
    function whenHomeReady(cb) {
      let tries = 0;
      (function loop() {
        tries++;
        const ready = hub && !hub.hidden && page.hidden && document.querySelector('.plus-home-grid') &&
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
        {hi: '.plus-slim-list', he: 'השורות כאן מתחלפות לפי מה שסיפרת: הצעדים הבאים שלך, מה שמתאים לך, מלגות שנסגרות בקרוב והכלים של המטרות שלך.', en: 'These rows follow what you told us: your next steps, what fits you, scholarships closing soon and the tools for your goals.'},
        {hi: '.plus-today-row', he: 'צעד קטן אחד להיום. 10 דקות זה מספיק, וגם לדלג זה בסדר.', en: 'One small step for today. Ten minutes is plenty, and skipping is fine too.'},
        {hi: '.plus-chat-entry', he: 'כאן מדברים עם המלווה. לפני השיחה הראשונה נבקש את האישור שלך לשימוש ב-AI.', en: 'Talk with the Companion here. Before the first conversation we ask for your OK to use AI.'},
        {hi: '[data-nav="tools"]', he: 'כל הכלים במקום אחד: כסף ומועדים, סידורים, עבודה ולימודים.', en: 'All the tools in one place: money and dates, arrangements, work and studies.'},
        {hi: '[data-nav="help"]', he: 'הגדרות: הפרטים שלך, תצוגה, פרטיות, גיבוי, ומחיקת המידע.', en: 'Settings: your details, display, privacy, backup and deleting your information.'}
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
      // Home's rows, top to bottom whatever order this person's Home has, so the view only ever moves one way
      const rows = build([
        {hi: '.plus-finish-fit', he: 'כאן משלימים את ההתאמה האישית: כמה שאלות קצרות על המטרות שלך, ואז הבית, המסלול והכלים מותאמים בדיוק אליך.', en: 'Finish fitting the app to you here: a few short questions about your goals, and Home, your path and the tools fit you exactly.'},
        {hi: '.plus-home-grid', he: 'הכפתורים הגדולים הם הדרך המהירה לעיקר: הזכויות שמגיעות לך, הכסף, עבודה ולימודים. כל אחד נפתח לפי הפרטים שלך.', en: 'The big buttons are the quick way to what matters: your rights, money, work and studies. Each opens according to your details.'},
        {hi: '.plus-chat-entry', he: 'כאן מדברים עם המלווה, על כל שאלה. לפני השיחה הראשונה נבקש את האישור שלך לשימוש ב-AI.', en: 'Talk with the Companion here, about anything. Before the first conversation we ask for your OK to use AI.'},
        {hi: '.plus-today-row', he: 'צעד קטן אחד להיום. 10 דקות זה מספיק, וגם לדלג זה בסדר.', en: 'One small step for today. Ten minutes is plenty, and skipping is fine too.'},
        {hi: '.plus-slim-list', he: 'השורות כאן מתחלפות לפי מה שסיפרת: הצעדים הבאים שלך, מה שמתאים לך, מלגות שנסגרות בקרוב והכלים של המטרות שלך.', en: 'These rows follow what you told us: your next steps, what fits you, scholarships closing soon and the tools for your goals.'}
      ]).sort((x, y) => { const A = target(x), B = target(y); return A && B && A !== B ? (A.compareDocumentPosition(B) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1) : 0; });
      return rows.concat(build([
        // the menu at the bottom
        {hi: '[data-nav="journey"]', he: 'המסלול שלי: המטרות שבחרת בהרשמה כבר שם, כל אחת עם צעדים ותאריכים. מסמנים צעד כשעשית אותו, ואפשר להוסיף או להוריד מטרות.', en: 'My Path: the goals you picked at sign-up are already there, each with steps and dates. Tick a step when it is done, and add or remove goals any time.'},
        {hi: '[data-nav="tools"]', he: 'כל הכלים במקום אחד: כסף ומועדים, סידורים, עבודה ולימודים, מאגרי המלגות, הקורסים והמעסיקים.', en: 'All the tools in one place: money and dates, arrangements, work and studies, and the scholarship, course and employer databases.'},
        {hi: '[data-nav="help"]', he: 'הגדרות: הפרטים שלך, תצוגה, פרטיות, גיבוי, ומחיקת המידע. הכול נשמר רק בטלפון שלך.', en: 'Settings: your details, display, privacy, backup and deleting your information. Everything stays on your phone.'},
        // into the screens themselves (owner, 2-3 Dec 2026): each one opens with the thing it is about lit up
        {nav: () => ensurePage('path'), key: 'page:path', hi: ['.tcp-lm-hero', '.tcp-hero', '.tcp-card', '.tcp-cta'], avail: () => !!PAGES.path,
          he: () => el('.tcp-empty') ? 'זה "המסלול שלי". הוא נבנה מהתשובות שלך בשאלון ההתאמה: ממלאים אותו, וכל מטרה מקבלת צעדים ותאריכים.' : 'זה "המסלול שלי": כל מטרה היא קו בצבע משלה וכל צעד הוא תחנה, וקו "היום" חוצה את כולם. מתחת, "השבוע שלך": מסמנים מה עשית, ו"סיימתי את הצעד" מעביר לתחנה הבאה.',
          en: () => el('.tcp-empty') ? 'This is My Path. It is built from your answers to the fit questionnaire: fill it in, and each goal gets steps and dates.' : 'This is My Path: each goal is a line in its own colour and each step a stop, with a "Today" line across them all. Below, "Your week": tick what you did, and "Step done" moves you to the next stop.'},
        {nav: () => ensurePage('matches'), key: 'page:matches', hi: ['.xp-seg', '.xp-list .xp-item'], avail: () => !!PAGES.matches, he: 'מה מגיע לך: ההטבות והזכויות לפי הפרטים שלך. כאן בוחרים אם לראות את מה שהכי מתאים לך, או את כל השאר שמגיע לך.', en: 'What you are entitled to: benefits and rights by your details. Here you choose to see what fits you best, or everything else you are entitled to.'},
        {nav: () => ensurePage('scholarships'), key: 'page:scholarships', hi: ['.xp-list .xp-item', '.xp-seg'], avail: () => !!PAGES.scholarships, he: 'מלגות: מה שמתאים לך ומה שנסגר בקרוב מופיעים ראשונים. נגיעה במלגה פותחת את הפרטים שלה ואת הקישור הרשמי.', en: 'Scholarships: what fits you and what closes soon come first. Tap a scholarship to open its details and the official link.'},
        {nav: () => ensurePage('professions'), key: 'page:professions', hi: ['.xp-list .xp-item', '.xp-seg'], avail: () => !!PAGES.professions, he: 'מקצועות, קורסים ותארים מחוברים: נוגעים במקצוע ורואים שכר, איך נראית העבודה, ואילו קורסים ותארים מובילים אליו.', en: 'Professions, courses and degrees are connected: tap a profession to see pay, what the work is like, and the courses and degrees that lead to it.'},
        {nav: () => ensurePage('deadlines'), key: 'page:deadlines', hi: ['.plus-tl-item.is-next', '.dl-axis', '.plus-tl-item'], avail: () => !!PAGES.deadlines, he: 'המועדים שלי: כל התאריכים החשובים אחרי השחרור, לפי התאריך שלך. המועד הבא מסומן, ואפשר להכניס כל מועד ליומן בטלפון.', en: 'My dates: every important date after discharge, from your own date. The next one is marked, and any date can go into your phone calendar.'},
        {nav: () => ensurePage('cv'), key: 'page:cv', hi: ['.cv-steps', '.cv-form'], avail: () => !!PAGES.cv, he: 'קורות חיים, שלב אחרי שלב: השירות שלך נכתב במילים אזרחיות, ובסוף יוצא PDF נקי. משם אפשר לעבור לתרגול ראיון.', en: 'Your CV, step by step: your service in civilian words, and a clean PDF at the end. From there you can practise an interview.'},
        {nav: () => ensureChat(), key: 'chat', hi: ['#composer', '#input'], avail: () => !P.infoOnly, he: 'כאן כותבים למלווה. כשמבקשים משהו (למשל קורות חיים או מלגה), מתחת לתשובה מופיע כפתור שפותח את הכלי עצמו באפליקציה.', en: 'Write to the Companion here. When you ask for something (say a CV or a scholarship), a button under the reply opens that tool in the app.'},
        {hi: '.plus-explain-home', he: 'אפשר להפעיל את ההסבר הזה שוב מתי שרוצים, מכאן.', en: 'You can run this tour again any time, from here.'}
      ]));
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
  const pageTitle = id => { const hd = PAGE_HEAD[id]; return hd && hd.title ? tr(hd.title[0], hd.title[1]) : ''; };
  const TOOL_CTX = {h, btn, tr, he, icon, illu, put, P, store, toast, saveAction, showPage, openTopic, KB, money, section, list, askButton, aiText, Journey, goChat, todayStr, PAGES, pageTitle};
  [window.MomentumTools, window.MomentumCV, window.MomentumInterview, window.MomentumProfileUI, window.MomentumGuided, window.MomentumPath, window.MomentumCatalogs, window.MomentumOnboarding, window.MomentumVault].forEach(factory => {  // onboarding-signup: MomentumOnboarding last so its PAGES.onboarding overrides the old wizard
    if (typeof factory !== 'function') return;
    try { const T = factory(TOOL_CTX); Object.assign(PAGES, T.pages || {}); Object.assign(PAGE_HEAD, T.heads || {}); if (factory === window.MomentumTools && T && typeof T.aiScholarships === 'function') toolsAPI = T; }
    catch (e) { console.warn('tools', e); }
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
  const PAGE_ALIAS = {study: 'studies', education: 'studies', support: 'distress', emotional: 'distress', apply: 'work', benefits: 'rights', updates: 'rights', skills: 'profile', tasks: 'mytasks',
    settings: 'help', setting: 'help', journey: 'path', mypath: 'path', 'my-path': 'path'}; // bug #11: the tab ids people see in links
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

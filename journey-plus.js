/* My plan additions: visual progress, calendar of planned steps, printable/PDF export,
 * saved links, skills added manually, sharing a summary with a counselor (explicit consent),
 * Skills → CV prompt, and the Companion's display preferences (dark mode, text size, motion).
 * Local only — no network calls. */
(function () {
  'use strict';
  const Store = window.MomentumJourney;
  if (!Store || !document.getElementById('view-overview')) return;
  const $ = id => document.getElementById(id);
  const he = () => document.documentElement.lang === 'he';
  const tr = (en, hb) => he() ? hb : en;
  const read = () => { try { return Store.read(); } catch (_) { return null; } };

  /* display preferences shared with the Companion */
  try {
    const P = JSON.parse((window.TCStore ? window.TCStore.ls : localStorage).getItem('momentum-companion-plus-v1') || '{}');
    const dark = P.theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.text = P.textSize || 'normal';
    document.documentElement.dataset.motion = P.reduceMotion ? 'reduce' : 'full';
  } catch (_) {}

  function h(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return n;
  }
  function say(msg, error) {
    const s = $('status'); if (!s) return;
    s.textContent = msg; s.style.background = error ? '#fce7e7' : '#def1e9'; s.setAttribute('role', 'alert');
    clearTimeout(say.t); say.t = setTimeout(() => s.removeAttribute('role'), 3500);
  }
  const attempt = fn => { try { const r = fn(); return r; } catch (e) { say(tr('An error occurred: ', 'אירעה שגיאה: ') + e.message, true); return null; } };
  const companionUrl = () => (he() ? './indexH.html' : './index.html') + '#home';

  /* ---------------- containers (created once, repainted after each render) ---------------- */
  const progress = h('div', {class: 'card jp-progress', id: 'jpProgress'});
  const calendar = h('div', {class: 'card', id: 'jpCalendar'});
  const links = h('div', {class: 'card', id: 'jpLinks'});
  const tools = h('div', {class: 'card', id: 'jpTools'});
  const overview = $('view-overview');
  overview.insertBefore(progress, overview.querySelector('.grid'));
  overview.append(calendar, links, tools);
  const manual = h('div', {id: 'jpManualSkills'});
  $('view-skills').append(manual);
  const printArea = h('section', {id: 'jpPrint', 'aria-hidden': 'true'});

  /* ---------- reference layout: header, goal, next steps, skills, week, links, bottom nav ---------- */
  const ICO = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="#2F5A46"><path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15l-1-1Z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="#F2C14E" stroke="#C99A2E" stroke-width="1.2" stroke-linejoin="round"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    chevd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  };
  const ico = (name, cls) => { const s = h('span', {class: 'jp-ico ' + (cls || ''), 'aria-hidden': 'true'}); s.innerHTML = ICO[name]; return s; };
  const companionBase = () => he() ? './indexH.html' : './index.html';
  const top = h('section', {id: 'jpTop', class: 'jp-top'});
  const mainEl = document.querySelector('main');
  mainEl.insertBefore(top, mainEl.firstChild);
  // Everything detailed (tabs, full lists, backup) lives in one folded "manage" box — the top stays calm.
  const manage = h('details', {class: 'jp-manage', id: 'jpManage'}, h('summary', {}, h('span', {class: 'jp-manage-t'}, h('b', {id: 'jpManageTitle'}), h('small', {id: 'jpManageSub'})), ico('chevd', 'jp-chevd')));
  const manageBody = h('div', {class: 'jp-manage-body'});
  manage.append(manageBody);
  top.after(manage);
  ['storageNotice', 'tabs'].forEach(id => { const el = $(id); if (el) manageBody.append(el); });
  document.querySelectorAll('main > section[data-view], main > section.card[id^="view-"], #journey-rights').forEach(el => manageBody.append(el));
  const bottomNav = h('nav', {class: 'jp-nav', id: 'jpNav'});
  document.body.append(bottomNav);
  const clickTab = tab => { manage.open = true; const b = document.querySelector('[data-tab="' + tab + '"]'); if (b) { b.click(); setTimeout(() => manage.scrollIntoView({behavior: 'smooth', block: 'start'}), 30); } };
  const todayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let selectedDay = todayKey();
  const openFolds = new Set();
  const keepOpen = el => { if (openFolds.has(el.id)) el.open = true; el.addEventListener('toggle', () => { if (el.open) openFolds.add(el.id); else openFolds.delete(el.id); }); return el; };

  // Empty state: add the first step right here, with clear feedback (brief §1.5, §4).
  function quickAdd() {
    const input = h('input', {type: 'text', maxlength: '160', placeholder: tr('e.g. Check my grant arrived', 'למשל: לבדוק שהמענק הגיע'), 'aria-label': tr('First small step', 'צעד ראשון קטן')});
    const ideas = [tr('Check my grant arrived', 'לבדוק שהמענק הגיע'), tr('Give form 101 at work', 'למסור טופס 101 בעבודה'), tr('Update my Rav-Kav profile', 'לעדכן פרופיל ברב-קו')];
    const add = t => {
      t = (t || input.value).trim(); if (!t) { input.focus({preventScroll: true}); return; }
      if (attempt(() => Store.upsert('actions', {title: t, status: 'todo', dueDate: todayKey()})) !== null) { say(tr('Your first step is saved ✓', 'הצעד הראשון שלך נשמר ✓')); paintAll(); }
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    return h('div', {class: 'jp-quickadd'},
      h('p', {class: 'jp-empty-msg'}, tr('No steps here yet. Want to add a small step for today?', 'עדיין אין כאן צעדים. רוצה להוסיף צעד קטן להיום?')),
      h('div', {class: 'jp-dayadd'}, input, h('button', {type: 'button', class: 'button primary', onclick: () => add()}, tr('Add', 'הוספה'))),
      h('div', {class: 'jp-chips'}, ideas.map(t => h('button', {type: 'button', class: 'jp-chip jp-chip-add', onclick: () => add(t)}, '+ ' + t))));
  }

  function paintTop(p) {
    const goal = p.goals.find(g => g.status === 'active') || p.goals.find(g => g.status !== 'achieved');
    const goalCard = h('div', {class: 'jp-goal'},
      ico('target', 'jp-goal-ico'),
      h('div', {class: 'jp-goal-text'}, h('strong', {}, tr('My goal', 'המטרה שלי')), h('span', {}, goal ? goal.title : tr('Set a goal, anything that matters to you', 'להגדיר מטרה, כל דבר שחשוב לך'))),
      h('button', {type: 'button', class: 'jp-goal-edit', 'aria-label': goal ? tr('Edit goals', 'עריכת המטרות') : tr('Add a goal', 'הוספת מטרה'), onclick: () => { if (goal) clickTab('goals'); else { const add = document.querySelector('[data-add="goals"]'); if (add) add.click(); } }}, ico('pencil')));
    const open = p.actions.filter(a => a.status !== 'done');
    const steps = [...open, ...p.actions.filter(a => a.status === 'done')].slice(0, 3);
    const stepsBox = h('div', {class: 'jp-steps'}, steps.length ? steps.map(a => h('label', {class: 'jp-step' + (a.status === 'done' ? ' jp-step-done' : '')},
      h('span', {class: 'jp-step-title'}, a.title),
      h('input', {type: 'checkbox', checked: a.status === 'done' || undefined, onchange: e => { attempt(() => Store.upsert('actions', {...a, status: e.target.checked ? 'done' : 'todo'})); say(e.target.checked ? tr('Well done ✓', 'כל הכבוד ✓') : tr('Updated', 'עודכן')); paintAll(); }}))) :
      [quickAdd()]);
    const skillNames = [...p.skills.filter(x => x.confirmed && x.evidence).map(x => he() ? (x.he || x.en) : (x.en || x.he)),
      ...(p.lifeSkills || []).map(x => he() ? (x.he || x.en) : (x.en || x.he)), ...(p.manualSkills || []).map(x => x.name)].filter(Boolean);
    const skillsBox = h('div', {class: 'jp-chips'}, skillNames.length ? skillNames.slice(0, 8).map(n => h('span', {class: 'jp-chip'}, n)) :
      [h('a', {class: 'jp-chip jp-chip-add', href: './skills-business.html?lang=' + (he() ? 'he' : 'en')}, tr('+ Discover your skills', '+ גילוי הכישורים שלי'))]);
    // week strip: 5 days starting today (reference shows 5 day cards, today selected)
    const days = h('div', {class: 'jp-week'});
    const names = he() ? ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const detail = h('div', {class: 'jp-week-detail', 'aria-live': 'polite'});
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() - d.getDay() + i); const k = todayKey(d); // the whole week, Sunday to Saturday (P3-11)
      const items = p.actions.filter(a => a.dueDate === k);
      const b = h('button', {type: 'button', class: 'jp-wday' + (k === selectedDay ? ' jp-wday-on' : ''), 'aria-pressed': String(k === selectedDay), onclick: () => { selectedDay = k; paintAll(); }},
        h('span', {}, names[d.getDay()] + (he() ? '׳' : '')), h('strong', {}, String(d.getDate())), h('i', {class: items.length ? 'jp-wdot' : 'jp-wdot jp-wdot-empty'}));
      days.append(b);
      if (k === selectedDay) detail.append(daySheet(p, k));
    }
    // order days so the first (today) is at the start side; reference shows today highlighted in the middle area
    const link = (p.links || [])[0];
    const linksCard = h('div', {class: 'jp-linkcard'}, link ? h('a', {href: link.url, target: '_blank', rel: 'noopener noreferrer', class: 'jp-link'}, h('span', {class: 'jp-link-text'}, h('strong', {}, link.title), h('small', {dir: 'ltr'}, link.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))), ico('ext', 'jp-link-ext')) :
      h('button', {type: 'button', class: 'jp-link', onclick: () => { const el = $('jpLinks'); if (el) el.scrollIntoView({behavior: 'smooth'}); }}, h('span', {class: 'jp-link-text'}, h('strong', {}, tr('Save a useful link', 'שמירת קישור שימושי')), h('small', {}, tr('Official forms, job sites…', 'טפסים רשמיים, אתרי משרות…'))), ico('ext', 'jp-link-ext')));
    const sec = (title, iconName, extra, body) => h('section', {class: 'jp-sec'}, h('div', {class: 'jp-sec-head'}, h('h2', {}, ico(iconName, 'jp-sec-ico'), title), extra || null), body);
    const weekDone = p.actions.filter(a => a.status === 'done' && a.updatedAt && (Date.now() - Date.parse(a.updatedAt)) < 7 * 864e5).length;
    const stats = h('div', {class: 'jp-mini-stats'},
      h('div', {}, h('b', {}, String(open.length)), h('small', {}, tr('open steps', 'צעדים פתוחים'))),
      h('div', {}, h('b', {}, String(weekDone)), h('small', {}, tr('done this week', 'בוצעו השבוע'))),
      h('div', {}, h('b', {}, String(p.goals.filter(g => g.status === 'active').length)), h('small', {}, tr('active goals', 'מטרות פעילות'))));
    const monthBox = keepOpen(h('details', {class: 'jp-fold', id: 'jpMonthFold'}, h('summary', {}, tr('Whole month', 'כל החודש')), calendar));
    const fold = (id, title, sub, node) => keepOpen(h('details', {class: 'jp-row', id}, h('summary', {}, h('span', {class: 'jp-row-t'}, h('b', {}, title), sub ? h('small', {}, sub) : null), ico('chevd', 'jp-chevd')), h('div', {class: 'jp-row-body'}, node)));
    const go = (title, sub, onclick, href) => h(href ? 'a' : 'button', href ? {class: 'jp-row jp-row-go', href} : {type: 'button', class: 'jp-row jp-row-go', onclick}, h('span', {class: 'jp-row-t'}, h('b', {}, title), sub ? h('small', {}, sub) : null), ico('chev', 'jp-chev'));
    const cvCount = (p.cvs || []).length, eduCount = (p.education || []).length, linkCount = (p.links || []).length;
    const more = h('div', {class: 'jp-rows'},
      go(tr('My CV', 'קורות החיים שלי'), cvCount ? tr(cvCount + ' saved', cvCount + ' שמורים') : tr('Build one in a few minutes', 'בונים תוך כמה דקות'), null, companionBase() + (he() ? '?page=cv' : '?lang=en&page=cv')),
      // bug #15: the checklist became the Task list
      go(tr('Task list', 'רשימת המשימות'), tr('What to do, step by step', 'מה עושים, צעד אחרי צעד'), null, companionBase() + (he() ? '?page=guide' : '?lang=en&page=guide')),
      go(tr('Goals and study plans', 'מטרות ותוכניות לימוד'), tr(p.goals.length + ' goals, ' + eduCount + ' study plans', p.goals.length + ' מטרות, ' + eduCount + ' תוכניות לימוד'), () => clickTab('goals')),
      fold('jpFoldShare', tr('Download PDF or send to a counselor', 'הורדת PDF או שליחה לגורם מלווה'), tr('You choose what goes in', 'הבחירה מה נכנס – שלך'), tools),
      fold('jpFoldLinks', tr('Saved links', 'קישורים שמורים'), linkCount ? tr(linkCount + ' saved', linkCount + ' שמורים') : tr('Forms and pages to come back to', 'טפסים ועמודים לחזור אליהם'), links),
      go(tr('Backup and privacy', 'גיבוי ופרטיות'), tr('Move to a new phone, delete data', 'מעבר לטלפון חדש, מחיקת מידע'), () => clickTab('privacy')));
    top.replaceChildren(
      h('div', {class: 'jp-head'}, ico('calendar', 'jp-head-ico'), h('h1', {}, tr('My plan', 'התוכנית שלי')),
        h('button', {type: 'button', class: 'jp-lang', onclick: () => $('language') && $('language').click()}, he() ? 'EN' : 'עב'),
        h('a', {class: 'jp-back', href: companionBase() + '#home', 'aria-label': tr('Back to Companion', 'חזרה למלווה')}, ico('back'))),
      goalCard, stats, profileCard(p),
      sec(tr('My week', 'השבוע שלי'), 'calendar', null, h('div', {}, days, detail, monthBox, phoneCalendar(p))),
      sec(tr('Next steps', 'הצעדים הבאים'), 'leaf', open.length > 3 ? h('button', {type: 'button', class: 'jp-all', onclick: () => clickTab('actions')}, tr('All ' + open.length + '', 'כל ה-' + open.length + '')) : null, stepsBox),
      sec(tr('My skills', 'הכישורים שלי'), 'star', null, h('div', {class: 'jp-card'}, skillsBox)),
      sec(tr('More in my journey', 'עוד במסע שלי'), 'leaf', null, more)
    );
    void linksCard;
    $('jpManageTitle').textContent = tr('Full details', 'פירוט מלא');
    $('jpManageSub').textContent = tr('All lists, editing and the skills assessment', 'כל הרשימות, עריכה ושאלון הכישורים');
    bottomNav.setAttribute('aria-label', tr('Main navigation', 'ניווט ראשי'));
    bottomNav.replaceChildren(
      h('a', {href: companionBase() + '#home'}, ico('home'), h('span', {}, tr('Home', 'בית'))),
      h('a', {href: companionBase() + '?view=chat'}, ico('chat'), h('span', {}, tr('Chat', "צ'אט"))),
      h('a', {href: companionBase() + '?page=path'}, ico('calendar'), h('span', {}, tr('My Path', 'המסלול שלי'))), // bug #15: the same tabs as the app
      h('a', {href: companionBase() + '?page=tools'}, ico('leaf'), h('span', {}, tr('Tools', 'כלים'))),
      h('a', {href: companionBase() + '?page=help'}, ico('person'), h('span', {}, tr('Settings', 'הגדרות'))));
  }
  document.body.append(printArea);

  const ENCOURAGE_HE = ['כל צעד קטן נחשב.', 'זה בסדר לא לדעת עדיין.', 'כל הכבוד שחזרת לכאן.', 'אין קצב אחד נכון.'];
  const ENCOURAGE_EN = ['Every small step counts.', "It's okay not to know yet.", 'Good to see you back here.', "There's no single right pace."];

  function paintProgress(p) {
    const total = p.actions.length, done = p.actions.filter(a => a.status === 'done').length;
    const pct = total ? Math.round(done / total * 100) : 0;
    const list = he() ? ENCOURAGE_HE : ENCOURAGE_EN;
    const weekAgo = Date.now() - 7 * 864e5;
    const doneWeek = p.actions.filter(a => a.status === 'done' && Date.parse(a.updatedAt || a.createdAt || 0) >= weekAgo).length;
    const activeGoals = p.goals.filter(g => g.status !== 'achieved').length;
    const open = total - done;
    const stat = (n, label) => h('div', {class: 'jp-stat'}, h('strong', {}, String(n)), h('span', {}, label));
    progress.replaceChildren(
      h('h2', {}, tr('Your progress', 'ההתקדמות שלך')),
      h('div', {class: 'jp-stats'}, stat(activeGoals, tr('active goals', 'מטרות פעילות')), stat(open, tr('open steps', 'צעדים פתוחים')), stat(doneWeek, tr('done this week', 'הושלמו השבוע'))),
      h('div', {class: 'jp-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': tr('Steps completed', 'צעדים שהושלמו')}, h('div', {class: 'jp-fill', style: '--p:' + ((pct) / 100)})),
      h('p', {class: 'muted'}, total ? list[(done + total) % list.length] : tr('No steps yet, that is completely fine. One small step is enough to start.', 'עדיין אין צעדים, זה בסדר גמור. מספיק צעד קטן אחד כדי להתחיל.')),
      h('div', {class: 'actions'}, h('a', {class: 'button', href: companionUrl()}, tr('← Companion home', '→ לבית המלווה')))
    );
  }

  // One day: its steps (move to another day, mark done) + add a step for this day (brief §1.1, §4.3).
  /* ---------- "About me" summary + suggested next steps from the optional strengths profile ---------- */
  function profileCard(p) {
    const M = window.MomentumProfile; if (!M) return null;
    const pr = M.read(); if (!pr.enabled) return null;
    const link = companionBase() + (he() ? '?page=profile' : '?lang=en&page=profile');
    if (!M.has(pr)) return h('a', {class: 'jp-prof-invite', href: link}, h('b', {}, tr('Discover your strengths (optional)', 'לגלות את החוזקות שלך (לא חובה)')), h('small', {}, tr('A short questionnaire that makes your CV and suggestions personal', 'שאלון קצר שהופך את קורות החיים וההמלצות לאישיים')));
    const top = M.skills(pr).slice(0, 3), titles = new Set(p.actions.map(a => a.title));
    const ideas = [];
    if (!(p.cvs || []).length) ideas.push(tr('Build my CV with my strengths', 'לבנות קורות חיים עם החוזקות שלי'));
    const w = M.workDirections()[0]; if (w) ideas.push(tr('Explore: ', 'לבדוק את התחום: ') + w);
    const st = M.studyDirections()[0]; if (st) ideas.push(tr('Look into studying ', 'לבדוק לימודי ') + st);
    if (M.tags().includes('study')) ideas.push(tr('Check scholarships that fit me', 'לבדוק מלגות שמתאימות לי'));
    const fresh = ideas.filter(t => !titles.has(t)).slice(0, 2);
    const about = M.about();
    return h('section', {class: 'jp-prof'},
      h('div', {class: 'jp-prof-head'}, h('b', {}, tr('About me', 'עליי')), h('a', {href: link + (he() ? '&' : '&') + 'view=knows', class: 'jp-prof-edit'}, tr('Edit', 'עריכה'))),
      about ? h('p', {class: 'jp-prof-about'}, about) : null,
      top.length ? h('div', {class: 'jp-prof-skills'}, top.map(s => h('span', {}, s.name + (s.strong ? ' ★' : '')))) : null,
      fresh.length ? h('div', {class: 'jp-prof-next'}, h('small', {}, tr('Suggested next steps', 'צעדים מוצעים')), ...fresh.map(t => h('button', {type: 'button', class: 'jp-prof-step', onclick: () => {
        if (attempt(() => Store.upsert('actions', {title: t, status: 'todo', dueDate: todayKey()})) !== null) { say(tr('Added to your steps ✓', 'נוסף לצעדים שלך ✓')); paintAll(); } }}, '+ ' + t))) : null);
  }

  /* ---------- phone calendar: .ics file (iPhone / Android / Outlook) + Google Calendar link ---------- */
  const icsEsc = t => String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const ymd = k => k.replace(/-/g, '');
  const nextDay = k => { const [y, m, d] = k.split('-').map(Number); const x = new Date(y, m - 1, d + 1); return todayKey(x); };
  function icsFor(list) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Momentum Companion//My plan//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    list.forEach(a => L.push('BEGIN:VEVENT', 'UID:journey-' + a.id + '@momentum', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(a.dueDate), 'DTEND;VALUE=DATE:' + ymd(nextDay(a.dueDate)),
      'SUMMARY:' + icsEsc(a.title), 'DESCRIPTION:' + icsEsc(tr('From My plan, Momentum', 'מהתוכנית שלי, מומנטום')),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(a.title), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'));
    L.push('END:VCALENDAR');
    return L.join('\r\n');
  }
  function downloadIcs(list, name) {
    if (!list.length) { say(tr('No dated steps to add yet.', 'עדיין אין צעדים עם תאריך להוסיף.')); return; }
    const url = URL.createObjectURL(new Blob([icsFor(list)], {type: 'text/calendar;charset=utf-8'}));
    const a = h('a', {href: url, download: name}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    say(tr('Calendar file ready, open it and tap "Add".', 'קובץ היומן מוכן, פותחים אותו ולוחצים "הוספה".'));
  }
  const googleCal = a => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(a.title) + '&dates=' + ymd(a.dueDate) + '/' + ymd(nextDay(a.dueDate)) + '&details=' + encodeURIComponent(tr('From My plan', 'מהתוכנית שלי'));
  function phoneCalendar(p) {
    const upcoming = p.actions.filter(a => a.status !== 'done' && a.dueDate && a.dueDate >= todayKey()).sort((x, y) => x.dueDate.localeCompare(y.dueDate));
    return h('div', {class: 'jp-phonecal'},
      h('div', {class: 'jp-phonecal-top'}, h('b', {}, tr('Add to my phone calendar', 'הוספה ליומן של הטלפון')),
        h('small', {}, upcoming.length ? tr(upcoming.length + ' upcoming steps with a date, with a reminder the day before', upcoming.length + ' צעדים קרובים עם תאריך, עם תזכורת יום לפני') : tr('Give a step a date and it can go to your calendar', 'כשיש לצעד תאריך, אפשר להוסיף אותו ליומן'))),
      h('div', {class: 'jp-phonecal-btns'},
        h('button', {type: 'button', class: 'button primary', disabled: upcoming.length ? undefined : true, onclick: () => downloadIcs(upcoming, tr('my-journey-steps.ics', 'המסע-שלי-צעדים.ics'))}, tr('iPhone / Android / Outlook', 'אייפון / אנדרואיד / אאוטלוק')),
        upcoming[0] ? h('a', {class: 'button', href: googleCal(upcoming[0]), target: '_blank', rel: 'noopener noreferrer'}, tr('Next step → Google Calendar', 'הצעד הבא ← יומן גוגל')) : null),
      h('details', {class: 'jp-how'}, h('summary', {}, tr('How does it work?', 'איך זה עובד?')),
        h('ul', {}, h('li', {}, tr('iPhone: the file opens in Calendar, tap "Add all".', 'אייפון: הקובץ נפתח ביומן, לוחצים "הוסף הכול" (Add All).')),
          h('li', {}, tr('Android: open the file and choose Google Calendar.', 'אנדרואיד: פותחים את הקובץ ובוחרים ביומן Google.')),
          h('li', {}, tr('This is a one-time copy. If you change a step here, add it again (the same step updates, it does not duplicate in most calendars).', 'זו העתקה חד-פעמית. אם משנים צעד כאן, מוסיפים שוב (ברוב היומנים אותו צעד מתעדכן ולא משתכפל).')),
          h('li', {}, tr('Nothing is sent anywhere, the file is created on your phone.', 'שום דבר לא נשלח לשום מקום, הקובץ נוצר בטלפון שלך.')))));
  }

  function daySheet(p, k) {
    const items = p.actions.filter(a => a.dueDate === k);
    const nice = (() => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(he() ? 'he-IL' : 'en-GB', {weekday: 'long', day: 'numeric', month: 'long'}); })();
    const input = h('input', {type: 'text', maxlength: '160', placeholder: tr('A small step for this day…', 'צעד קטן ליום הזה…'), 'aria-label': tr('New step', 'צעד חדש')});
    const add = () => {
      const t = input.value.trim(); if (!t) { input.focus({preventScroll: true}); return; }
      if (attempt(() => Store.upsert('actions', {title: t, status: 'todo', dueDate: k})) !== null) { say(tr('Step added to ' + nice + ' ✓', 'הצעד נוסף ל' + nice + ' ✓')); selectedDay = k; paintAll(); }
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    return h('div', {class: 'jp-daysheet'},
      h('strong', {class: 'jp-daysheet-title'}, nice),
      items.length ? h('ul', {class: 'jp-daylist'}, items.map(a => {
        const move = h('input', {type: 'date', value: a.dueDate || '', 'aria-label': tr('Move to another day', 'להעביר ליום אחר')});
        move.addEventListener('change', () => { if (!move.value) return; attempt(() => Store.upsert('actions', {...a, dueDate: move.value})); say(tr('Step moved ✓', 'הצעד הועבר ✓')); paintAll(); });
        const cb = h('input', {type: 'checkbox', checked: a.status === 'done' || undefined, 'aria-label': tr('Done', 'בוצע')});
        cb.addEventListener('change', () => { attempt(() => Store.upsert('actions', {...a, status: cb.checked ? 'done' : 'todo'})); say(cb.checked ? tr('Well done ✓', 'כל הכבוד ✓') : tr('Updated', 'עודכן')); paintAll(); });
        return h('li', {class: a.status === 'done' ? 'is-done' : ''}, h('label', {}, cb, h('span', {}, safeDisplay(a.title))), move, a.dueDate ? h('button', {type: 'button', class: 'jp-tocal', 'aria-label': tr('Add to phone calendar', 'הוספה ליומן הטלפון'), title: tr('Add to phone calendar', 'הוספה ליומן הטלפון'), onclick: () => downloadIcs([a], 'step.ics')}, ico('calendar')) : null);
      })) : h('p', {class: 'muted mini'}, tr('Nothing planned for this day yet.', 'עוד אין צעדים ליום הזה.')),
      h('div', {class: 'jp-dayadd'}, input, h('button', {type: 'button', class: 'button', onclick: add}, tr('Add', 'הוספה'))));
  }

  let monthOffset = 0;
  let calSelected = todayKey();
  function paintCalendar(p) {
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + monthOffset);
    const y = base.getFullYear(), m = base.getMonth();
    const key = d => y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    const byDay = {};
    p.actions.filter(a => a.dueDate && a.dueDate.startsWith(key(1).slice(0, 7))).forEach(a => { (byDay[a.dueDate] = byDay[a.dueDate] || []).push(a); });
    const days = new Date(y, m + 1, 0).getDate(), first = new Date(y, m, 1).getDay();
    const weekdays = he() ? ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];   // the week starts on Sunday (brief P3-11)
    const grid = h('div', {class: 'jp-cal', role: 'grid', 'aria-label': tr('Planned steps calendar', 'לוח צעדים מתוכננים')}, weekdays.map(w => h('div', {class: 'jp-wd', role: 'columnheader'}, w)));
    for (let i = 0; i < first; i++) grid.append(h('div', {class: 'jp-day jp-empty'}));
    const today = new Date(); const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const detail = h('div', {class: 'jp-cal-detail', 'aria-live': 'polite'});
    for (let d = 1; d <= days; d++) {
      const items = byDay[key(d)] || [];
      const cell = h('button', {type: 'button', class: 'jp-day' + (key(d) === todayKey ? ' jp-today' : '') + (items.length ? ' jp-has' : ''), role: 'gridcell',
        'aria-label': d + (key(d) === todayKey ? tr(' (today)', ' (היום)') : '') + (items.length ? ', ' + items.length + tr(' steps', ' צעדים') : ''), 'aria-current': key(d) === todayKey ? 'date' : null, onclick: () => {
          calSelected = key(d);
          grid.querySelectorAll('.jp-sel').forEach(x => x.classList.remove('jp-sel')); cell.classList.add('jp-sel');
          detail.replaceChildren(daySheet(p, calSelected));
        }}, String(d), items.length ? h('span', {class: 'jp-dot', 'aria-hidden': 'true'}, items.length > 1 ? String(items.length) : '') : null);
      if (key(d) === calSelected) cell.classList.add('jp-sel');
      grid.append(cell);
    }
    if (calSelected.startsWith(key(1).slice(0, 7))) detail.replaceChildren(daySheet(p, calSelected));
    else detail.replaceChildren(h('p', {class: 'muted mini'}, tr('Tap a day to see or add steps.', 'לוחצים על יום כדי לראות או להוסיף צעדים.')));
    const title = base.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'});
    const undated = p.actions.filter(a => !a.dueDate && a.status !== 'done').length;
    calendar.replaceChildren(h('div', {class: 'topline'}, h('h2', {}, tr('Calendar of planned steps', 'לוח שנה של צעדים מתוכננים')),
      h('div', {class: 'actions'}, h('button', {type: 'button', class: 'small', onclick: () => { monthOffset--; paintAll(); }}, tr('‹ Previous', '› הקודם')), h('strong', {}, title), h('button', {type: 'button', class: 'small', onclick: () => { monthOffset++; paintAll(); }}, tr('Next ›', 'הבא ‹')))),
      grid, detail, undated ? h('p', {class: 'muted mini'}, tr(undated + ' open steps have no date. Add a date in "Edit" to see them here.', 'ל-' + undated + ' צעדים פתוחים אין תאריך. אפשר להוסיף תאריך ב"עריכה" כדי לראות אותם כאן.')) : null);
  }

  function paintLinks(p) {
    const title = h('input', {type: 'text', maxlength: '160', placeholder: tr('Name (e.g. Personal area)', 'שם (למשל: האזור האישי)'), 'aria-label': tr('Link name', 'שם הקישור')});
    const url = h('input', {type: 'url', maxlength: '500', placeholder: 'https://', 'aria-label': tr('Link address', 'כתובת הקישור'), dir: 'ltr'});
    links.replaceChildren(h('h2', {}, tr('My saved links', 'קישורים ששמרתי')),
      p.links && p.links.length ? h('ul', {class: 'jp-links'}, p.links.map(l => h('li', {}, h('a', {href: l.url, target: '_blank', rel: 'noopener noreferrer'}, l.title + ' ↗'), ' ',
        h('button', {type: 'button', class: 'small quiet', 'aria-label': tr('Remove ', 'הסרת ') + l.title, onclick: () => { attempt(() => Store.removeLink(l.id)); paintAll(); }}, '✕')))) : h('p', {class: 'muted'}, tr('Save official forms and pages you want to come back to.', 'אפשר לשמור טפסים ועמודים רשמיים שתרצו לחזור אליהם.')),
      h('div', {class: 'grid jp-form'}, h('div', {class: 'field'}, title), h('div', {class: 'field'}, url)),
      h('button', {type: 'button', class: 'primary', onclick: () => {
        if (attempt(() => Store.addLink({title: title.value, url: url.value.trim()}))) { say(tr('Saved ✓', 'נשמר ✓')); paintAll(); }
      }}, tr('Save link', 'שמירת קישור')));
  }

  function paintManualSkills(p) {
    const name = h('input', {type: 'text', maxlength: '120', placeholder: tr('Skill name', 'שם הכישור'), 'aria-label': tr('Skill name', 'שם הכישור')});
    const ev = h('textarea', {maxlength: '1500', rows: '2', placeholder: tr('Your example (optional, no classified details)', 'דוגמה שלך (רשות, בלי פרטים מסווגים)'), 'aria-label': tr('Your example', 'הדוגמה שלך')});
    const p36 = p.skills.filter(x => x.confirmed && x.evidence).length + (p.manualSkills || []).filter(x => x.evidence).length;
    manual.replaceChildren(h('hr'), h('h3', {}, tr('Skills I added myself', 'כישורים שהוספתי בעצמי')),
      h('p', {class: 'muted'}, tr('Anything beyond the 36, languages, a craft, a license, a hobby you are good at.', 'כל מה שמעבר ל-36: שפות, מקצוע, רישיון, תחביב שאתם טובים בו.')),
      ...(p.manualSkills || []).map(s => h('div', {class: 'record'}, h('div', {class: 'heading'}, h('h3', {}, s.name),
        h('button', {type: 'button', class: 'small danger', onclick: () => { if (confirm(tr('Remove this skill?', 'להסיר את הכישור?'))) { attempt(() => Store.removeManualSkill(s.id)); paintAll(); } }}, tr('Remove', 'הסרה'))), s.evidence ? h('p', {}, s.evidence) : null)),
      h('div', {class: 'field'}, name), h('div', {class: 'field'}, ev),
      h('button', {type: 'button', class: 'primary', onclick: () => { if (attempt(() => Store.addManualSkill({name: name.value, evidence: ev.value}))) { say(tr('Saved ✓', 'נשמר ✓')); paintAll(); } }}, tr('Add skill', 'הוספת כישור')),
      p36 ? h('div', {class: 'privacy-note'}, h('strong', {}, tr('Ready for a CV?', 'מוכנים לקורות חיים?')), ' ',
        tr('You have ' + p36 + ' skills with your own examples. The Companion can draft a CV from them, without inventing anything.', 'יש לך ' + p36 + ' כישורים עם דוגמאות משלך. המלווה יכול להכין מהם טיוטת קורות חיים, בלי להמציא כלום.'), ' ',
        h('a', {href: (he() ? './indexH.html?page=cv' : './index.html?lang=en&page=cv'), class: 'button primary'}, tr('Build my CV', 'בנה קורות חיים'))) : null);
  }

  // the print fallback when a PDF cannot be made: the summary as plain text, printed (scan, 2 Dec 2026: it was called but never defined)
  function printSummary(text) {
    printArea.replaceChildren(...String(text || '').split('\n').map(line => h('p', {}, line)));
    printArea.setAttribute('aria-hidden', 'false');
    try { window.print(); } catch (_) {}
    setTimeout(() => printArea.setAttribute('aria-hidden', 'true'), 1000);
  }
  function summaryText(p, parts) {
    const L = [];
    L.push(tr('My plan, summary', 'התוכנית שלי, סיכום') + ' (' + new Date().toLocaleDateString(he() ? 'he-IL' : 'en-GB') + ')', '');
    if (parts.goals && p.goals.length) { L.push(tr('Goals:', 'מטרות:')); p.goals.forEach(g => L.push('• ' + g.title + ' [' + g.status + ']' + (g.targetDate ? ', ' + g.targetDate : ''))); L.push(''); }
    if (parts.actions && p.actions.length) { L.push(tr('Steps:', 'צעדים:')); p.actions.forEach(a => L.push((a.status === 'done' ? '✓ ' : '• ') + a.title + (a.dueDate ? ', ' + a.dueDate : '') + (a.notes && parts.notes ? '\n   ' + a.notes.replace(/\n/g, ' ').slice(0, 200) : ''))); L.push(''); }
    if (parts.education && p.education.length) { L.push(tr('Study plans:', 'תוכניות לימוד:')); p.education.forEach(e => L.push('• ' + e.title + (e.institution ? ', ' + e.institution : '') + ' [' + e.status + ']')); L.push(''); }
    if (parts.skills) {
      const sk = p.skills.filter(x => x.confirmed && x.evidence).map(x => (he() ? (x.he || x.en) : (x.en || x.he)) + ' (' + x.rating + '/7)');
      (p.manualSkills || []).forEach(x => sk.push(x.name));
      if (sk.length) { L.push(tr('Skills:', 'כישורים:')); sk.forEach(s => L.push('• ' + s)); L.push(''); }
    }
    return L.join('\n').trim();
  }

  const STATUS_L = {exploring: ['Exploring', 'בבדיקה'], active: ['Active', 'פעילה'], paused: ['Paused', 'מושהה'], achieved: ['Achieved', 'הושגה'],
    todo: ['To do', 'לביצוע'], doing: ['In progress', 'בתהליך'], done: ['Done', 'בוצע'], preparing: ['Preparing', 'בהכנה'], applied: ['Applied', 'נשלחה בקשה'],
    enrolled: ['Enrolled', 'רשום/ה'], completed: ['Completed', 'הושלם'], draft: ['Draft', 'טיוטה'], ready: ['Ready', 'מוכן']};
  const stL = v => { const x = STATUS_L[v]; return x ? tr(x[0], x[1]) : (v || ''); };
  const fmtD = d => { try { return d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'short', year: 'numeric'}) : ''; } catch (_) { return d || ''; } };

  async function journeyPdf(p, parts) {
    if (!window.MomentumPDF) throw new Error(tr('PDF engine not loaded', 'מנוע ה-PDF לא נטען'));
    const rtl = he(), dir = rtl ? 'rtl' : 'ltr', NAVY = '#1F3A5F', TEAL = '#2E6B8A', GREY = '#5E6873', GREEN = '#2F8A5B';
    const d = window.MomentumPDF.create({dir, lang: rtl ? 'he' : 'en', title: tr('My plan', 'התוכנית שלי'), margin: 50});
    await d.ready();
    d.rect(0, d.H - 6, d.W, 6, NAVY);
    d.space(4);
    d.text(tr('My plan, summary', 'התוכנית שלי, סיכום'), {size: 22, bold: true, color: NAVY, dir});
    d.space(2);
    d.text(tr('Created on ', 'הופק בתאריך ') + new Date().toLocaleDateString(rtl ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'}) + tr(', prepared on my own device', ', הוכן במכשיר שלי'), {size: 10, color: GREY, dir});
    const open = p.actions.filter(a => a.status !== 'done').length, done = p.actions.filter(a => a.status === 'done').length;
    d.space(6);
    d.text([tr('Goals: ', 'מטרות: ') + p.goals.length, tr('Open steps: ', 'צעדים פתוחים: ') + open, tr('Done: ', 'בוצעו: ') + done].join(', '), {size: 10.5, color: TEAL, bold: true, dir});
    d.rule({color: NAVY, width: 1.2, gap: 6});
    const head = t => { d.keep(56); d.space(8); d.heading(t, {size: 13, color: NAVY, dir, marker: TEAL}); d.rule({color: '#D5DEE7', width: 0.6, gap: 4}); };
    const body = {size: 10.6, dir, color: '#1C232B', lineHeight: 1.5};
    const meta = {size: 9.6, dir, color: GREY};
    let any = false;
    if (parts.goals && p.goals.length) { any = true; head(tr('Goals', 'מטרות'));
      p.goals.forEach(g => { d.keep(30); d.twoSided(g.title, stL(g.status) + (g.targetDate ? ', ' + fmtD(g.targetDate) : ''), {size: 11, bold: true, dir, color: '#1C232B', color2: GREY}); if (g.why && parts.notes) d.text(g.why, meta); d.space(3); }); }
    if (parts.actions && p.actions.length) { any = true;
      const sorted = [...p.actions].sort((a, b) => (a.status === 'done') - (b.status === 'done') || String(a.dueDate || '9').localeCompare(String(b.dueDate || '9')));
      head(tr('Steps', 'צעדים'));
      sorted.forEach(a => { d.keep(24); d.bullet(a.title + (a.dueDate ? ', ' + fmtD(a.dueDate) : '') + '  (' + stL(a.status) + ')', {...body, dotColor: a.status === 'done' ? GREEN : TEAL, color: a.status === 'done' ? GREY : '#1C232B'});
        if (parts.notes && a.notes) d.text(a.notes.replace(/\s+/g, ' ').slice(0, 300), {...meta, indent: 14}); d.space(1.5); }); }
    if (parts.education && p.education.length) { any = true; head(tr('Study plans', 'תוכניות לימוד'));
      p.education.forEach(e => { d.keep(24); d.twoSided(e.title + (e.institution ? ', ' + e.institution : ''), stL(e.status), {size: 10.8, bold: true, dir, color: '#1C232B', color2: GREY}); d.space(2); }); }
    if (parts.skills) {
      const sk = p.skills.filter(x => x.confirmed && x.evidence).map(x => ({n: he() ? (x.he || x.en) : (x.en || x.he), e: x.evidence}));
      (p.manualSkills || []).forEach(x => sk.push({n: x.name, e: x.evidence}));
      if (sk.length) { any = true; head(tr('Skills with my own examples', 'כישורים עם דוגמאות שלי'));
        sk.forEach(x => { d.keep(30); d.text(x.n, {...body, bold: true}); if (x.e) d.text(x.e.replace(/\s+/g, ' ').slice(0, 400), meta); d.space(3); }); }
    }
    if (parts.cvs && (p.cvs || []).length) { any = true; head(tr('CV drafts', 'טיוטות קורות חיים'));
      p.cvs.forEach(c => { d.keep(40); d.twoSided(c.title, stL(c.status), {size: 11, bold: true, dir, color: '#1C232B', color2: GREY}); if (c.summary) d.text(c.summary, body); (c.bullets || []).slice(0, 8).forEach(b => d.bullet(b, {...body, dotColor: TEAL})); d.space(4); }); }
    if (!any) { d.space(10); d.text(tr('Nothing to show yet in the parts you chose. Add a goal or a step and try again.', 'עדיין אין מה להציג בחלקים שבחרת. אפשר להוסיף מטרה או צעד ולנסות שוב.'), body); }
    d.space(14); d.rule({color: '#D5DEE7', width: 0.6, gap: 4});
    d.text(tr('Personal document, you choose who sees it. Not an official record.', 'מסמך אישי, את/ה בוחר/ת מי רואה אותו. זה לא מסמך רשמי.'), {size: 9, color: GREY, dir});
    return d;
  }
  const pdfName = () => tr('My_Journey_', 'המסע_שלי_') + localYMD() + '.pdf';

  function paintTools(p) {
    const box = (id, label, checked, n) => h('label', {class: 'switch-row jp-part'}, h('input', {type: 'checkbox', id, checked: checked || undefined}), h('span', {}, label), n != null ? h('small', {class: 'jp-count'}, String(n)) : null);
    const parts = () => ({goals: $('jpG').checked, actions: $('jpA').checked, education: $('jpE').checked, skills: $('jpS').checked, cvs: $('jpC').checked, notes: $('jpN').checked});
    const status = h('p', {class: 'muted mini', 'aria-live': 'polite'});
    const run = async (mode) => {
      try { if (window.MomentumStats) window.MomentumStats.track('journey', mode === 'share' ? 'share' : 'pdf'); } catch (_) {}
      status.textContent = tr('Preparing your PDF…', 'מכין את ה-PDF…');
      try {
        const doc = await journeyPdf(read(), parts());
        if (mode === 'share') {
          const file = new File([doc.build()], pdfName(), {type: 'application/pdf'});
          if (navigator.canShare && navigator.canShare({files: [file]})) {
            if (!confirm(tr('You will choose the app and the person. Only the parts you ticked are inside. Continue?', 'בוחרים את האפליקציה ואת האדם. בקובץ יש רק את החלקים שסימנת. להמשיך?'))) { status.textContent = ''; return; }
            await navigator.share({files: [file], title: tr('My plan', 'התוכנית שלי')}); status.textContent = tr('Shared ✓', 'שותף ✓'); return;
          }
          doc.download(pdfName()); status.textContent = tr('This device cannot share files directly, the PDF was downloaded. Attach it to an email or WhatsApp to your counselor.', 'המכשיר לא משתף קבצים ישירות, ה-PDF ירד. אפשר לצרף אותו למייל או לוואטסאפ לגורם המלווה.'); return;
        }
        doc.download(pdfName()); status.textContent = tr('Your PDF is downloading ✓', 'ה-PDF יורד ✓');
      } catch (e) { if (e && e.name === 'AbortError') { status.textContent = ''; return; } status.textContent = tr('Could not create the PDF, opening print instead.', 'לא הצלחתי ליצור PDF, פותח הדפסה במקום.'); printSummary(summaryText(read(), parts())); }
    };
    tools.replaceChildren(h('h2', {}, tr('Download or share my journey', 'הורדה או שיתוף של התוכנית שלי')),
      h('p', {class: 'muted'}, tr('Choose what goes into the PDF. It is created on your phone; nothing is sent automatically.', 'בוחרים מה ייכנס ל-PDF. הוא נוצר בטלפון שלך; שום דבר לא נשלח אוטומטית.')),
      h('div', {class: 'jp-parts'},
        box('jpG', tr('Goals', 'מטרות'), true, p.goals.length), box('jpA', tr('Steps', 'צעדים'), true, p.actions.length), box('jpE', tr('Study plans', 'תוכניות לימוד'), true, p.education.length),
        box('jpS', tr('Skills', 'כישורים'), true, p.skills.filter(x => x.confirmed && x.evidence).length + (p.manualSkills || []).length), box('jpC', tr('CV drafts', 'טיוטות קורות חיים'), false, (p.cvs || []).length),
        box('jpN', tr('Personal notes', 'הערות אישיות'), false)),
      h('div', {class: 'actions'},
        h('button', {type: 'button', class: 'primary', onclick: () => run('download')}, tr('Download PDF', 'הורדת PDF')),
        h('button', {type: 'button', onclick: () => run('share')}, tr('Send to a counselor', 'שליחה לגורם מלווה'))),
      status,
      h('details', {class: 'jp-how'}, h('summary', {}, tr('How does sharing with a counselor work?', 'איך עובד שיתוף עם גורם מלווה?')),
        h('ol', {}, h('li', {}, tr('Tick only what you want them to see (personal notes are off by default).', 'מסמנים רק מה שרוצים שיראו (הערות אישיות כבויות כברירת מחדל).')),
          h('li', {}, tr('Press "Send to a counselor" and pick WhatsApp, email or another app.', 'לוחצים "שליחה לגורם מלווה" ובוחרים וואטסאפ, מייל או אפליקציה אחרת.')),
          h('li', {}, tr('The counselor gets a PDF copy, not access to your app. Your data stays on your phone.', 'הגורם המלווה מקבל עותק PDF, לא גישה לאפליקציה. המידע נשאר בטלפון שלך.')),
          h('li', {}, tr('To move everything to a new phone, use "Backup" below, that file is for you, not for sharing.', 'כדי להעביר הכול לטלפון חדש משתמשים ב"גיבוי" למטה, הקובץ הזה בשבילך, לא לשיתוף.')))));
  }
  function paintAll() {
    const p = read(); if (!p) return;
    paintTop(p); paintProgress(p); paintCalendar(p); paintLinks(p); paintTools(p); paintManualSkills(p);
  }
  // my-journey.js re-renders its own sections; repaint ours after it (and after language changes).
  let queued = false;
  const queue = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; paintAll(); }, 0); };
  if ($('stats')) new MutationObserver(queue).observe($('stats'), {childList: true});
  new MutationObserver(queue).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  window.addEventListener('storage', queue);
  paintAll();
})();

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

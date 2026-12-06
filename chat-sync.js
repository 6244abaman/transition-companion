/* Momentum Companion — what you tell the chat updates your profile, and the reply opens the right tool (6 Dec 2026).
   Owner: "everything he says in the chat should sync — he talks about studies, asks what fits him, and the whole site follows".
   The model returns two optional fields next to its reply (response-schema.js):
     facts   — only what the person stated about themselves in that message (service, discharge month, bagrut, psychometric,
               goals, fields of interest, region). Never sensitive groups, never guesses.
     actions — up to 2 app screens for the next step (the study compass, what I'm entitled to, scholarships…).
   Facts are saved on this device only, into the same profile every screen reads (TCProfile), and only into empty fields:
   a different value already in the profile is never overwritten — the person gets a "Update?" button instead.
   Every save is shown under the reply with an Undo. */
(function () {
  'use strict';
  const W = window;
  const he = () => (document.documentElement.lang || 'he').slice(0, 2) !== 'en';
  const tr = (en, hb) => he() ? hb : en;
  const PAGES_OK = ['fieldquiz', 'matches', 'total', 'grantplan', 'deposit', 'scholarships', 'degrees', 'professions', 'courses', 'cv', 'interviewsim',
    'deadlines', 'path', 'mytasks', 'psychometric', 'studypaths', 'employers', 'prefwork', 'contacts', 'budgetplan', 'onboarding', 'mentoring', 'workerrights', 'apartment'];
  const L = {
    'service.type': {combat: ['Combat', 'לוחם/ת'], support: ['Combat support', 'תומך/ת לחימה'], other: ['Non-combat role', 'תפקיד לא קרבי'], national: ['National service', 'שירות לאומי']},
    'service.status': {discharged: ['Discharged', 'משוחרר/ת'], serving: ['Still serving', 'עדיין בשירות']},
    'education.bagrut': {full: ['Full bagrut', 'בגרות מלאה'], partial: ['Partial bagrut', 'בגרות חלקית'], none: ['No bagrut', 'בלי בגרות']},
    'education.psychometric': {done: ['Psychometric done', 'פסיכומטרי: עשיתי'], planning: ['Psychometric: planning', 'פסיכומטרי: בתכנון'], no: ['No psychometric yet', 'עוד בלי פסיכומטרי']},
    'home.region': {north: ['North', 'צפון'], haifa: ['Haifa', 'חיפה'], center: ['Centre', 'מרכז'], tel_aviv: ['Tel Aviv', 'תל אביב'], jerusalem: ['Jerusalem', 'ירושלים'], south: ['South', 'דרום'], judea_samaria: ['Judea & Samaria', 'יהודה ושומרון']},
    goals: {study: ['Studies', 'לימודים'], job: ['A job', 'עבודה'], fast_money: ['Money fast', 'כסף מהר'], big_trip: ['The big trip', 'טיול גדול'], business: ['A business', 'עסק'], driving: ['Driving licence', 'רישיון נהיגה'], own_place: ['A place of my own', 'דירה'], bagrut_psy: ['Bagrut / psychometric', 'בגרות / פסיכומטרי'], money_order: ['Money in order', 'סדר בכסף'], rest: ['Rest', 'מנוחה']},
    fields: {tech_cs: ['Tech', 'הייטק ומחשבים'], engineering: ['Engineering', 'הנדסה'], business: ['Business', 'עסקים'], health: ['Health', 'בריאות'], education: ['Education', 'חינוך'], psych_social: ['Psychology & society', 'פסיכולוגיה וחברה'], law_social: ['Law', 'משפטים'], design_media: ['Design & media', 'עיצוב ומדיה'], security: ['Security', 'ביטחון'], trades: ['Trades', 'מקצועות מעשיים'], hospitality: ['Hospitality', 'אירוח'], agri_env: ['Agriculture & environment', 'חקלאות וסביבה'], sport: ['Sport', 'ספורט']}
  };
  const PAGE_LABEL = {fieldquiz: ['Study & career compass', 'מצפן לימודים וקריירה'], matches: ['What I\'m entitled to', 'מה מגיע לי'], scholarships: ['Scholarships', 'מלגות'], degrees: ['Degrees & institutions', 'תארים ומוסדות'],
    professions: ['Professions', 'מקצועות'], courses: ['Courses', 'קורסים'], cv: ['Build a CV', 'בניית קורות חיים'], interviewsim: ['Interview practice', 'סימולציית ראיון'], deadlines: ['My dates', 'המועדים שלי'], path: ['My Path', 'המסלול שלי'],
    mytasks: ['My tasks', 'המשימות שלי'], psychometric: ['Psychometric plan', 'תכנון פסיכומטרי'], studypaths: ['Compare study paths', 'השוואת מסלולי לימוד'], grantplan: ['The grant', 'המענק'], deposit: ['The deposit', 'הפיקדון'], total: ['The total', 'הסכום הכולל'],
    employers: ['Employers', 'מעסיקים'], prefwork: ['Preferred work', 'עבודה מועדפת'], contacts: ['Phone numbers', 'טלפונים'], budgetplan: ['Monthly budget', 'תקציב חודשי'], onboarding: ['My details', 'הפרטים שלי'], mentoring: ['Mentoring', 'ליווי'], workerrights: ['Rights at work', 'זכויות בעבודה'], apartment: ['First apartment', 'דירה ראשונה']};
  const name = (map, v) => map && map[v] ? tr(map[v][0], map[v][1]) : String(v);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // the model's fields, cleaned to exactly what the profile accepts
  function clean(f) {
    const o = {}; if (!f || typeof f !== 'object') return o;
    const pick = (k, ok) => { if (typeof f[k] === 'string' && ok.indexOf(f[k]) >= 0) o[k] = f[k]; };
    pick('serviceType', ['combat', 'support', 'other', 'national']); pick('serviceStatus', ['discharged', 'serving']);
    pick('bagrut', ['full', 'partial', 'none']); pick('psychometric', ['done', 'planning', 'no']);
    pick('region', Object.keys(L['home.region']));
    if (typeof f.dischargeMonth === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(f.dischargeMonth)) o.dischargeMonth = f.dischargeMonth;
    if (typeof f.bagrutAvg === 'number' && f.bagrutAvg >= 50 && f.bagrutAvg <= 130) o.bagrutAvg = Math.round(f.bagrutAvg * 10) / 10;
    if (typeof f.psyScore === 'number' && f.psyScore >= 200 && f.psyScore <= 800) o.psyScore = Math.round(f.psyScore);
    if (Array.isArray(f.goals)) o.goals = f.goals.filter(x => L.goals[x]).slice(0, 4);
    if (Array.isArray(f.fields)) o.fields = f.fields.filter(x => L.fields[x]).slice(0, 4);
    return o;
  }
  function cleanActions(a) {
    if (!Array.isArray(a)) return [];
    const seen = new Set();
    return a.filter(x => x && typeof x.go === 'string' && PAGES_OK.indexOf(x.go) >= 0 && !seen.has(x.go) && seen.add(x.go)).slice(0, 2)
      .map(x => ({go: x.go, label: typeof x.label === 'string' && x.label.trim() ? x.label.trim().slice(0, 40) : ''}));
  }

  // save what is new; keep what the person already set; report what happened
  function apply(facts) {
    const T = W.TCProfile; if (!T || !T.get) return {saved: [], ask: []};
    const p = T.get(), saved = [], ask = [];
    const one = (path, v, label) => {
      const cur = path.split('.').reduce((x, k) => x == null ? x : x[k], p);
      if (cur === v) return;
      if (cur === '' || cur == null || cur === 'unknown') { const prev = cur == null ? '' : cur; if (T.set(path, v) !== false) saved.push({label, undo: () => T.set(path, prev)}); }
      else ask.push({label, run: () => T.set(path, v)});
    };
    if (facts.serviceType) one('service.type', facts.serviceType, name(L['service.type'], facts.serviceType));
    if (facts.serviceStatus) one('service.status', facts.serviceStatus, name(L['service.status'], facts.serviceStatus));
    if (facts.dischargeMonth) {
      const d = facts.dischargeMonth + '-01', cur = p.service && p.service.dischargeDate;
      // a month in the future while serving is the expected date; a past one is the discharge date
      const path = d > today() ? 'service.expectedDischarge' : 'service.dischargeDate', prec = d > today() ? 'service.expectedPrecision' : 'service.datePrecision';
      const curV = path === 'service.dischargeDate' ? cur : p.service && p.service.expectedDischarge;
      const label = tr('Discharge ', 'שחרור ') + facts.dischargeMonth.split('-').reverse().join('/');
      const prevPrec = (p.service && p.service[prec.split('.')[1]]) || '';
      if (!curV) { if (T.set(path, d) !== false) { T.set(prec, 'month'); saved.push({label, undo: () => { T.set(path, ''); T.set(prec, prevPrec); }}); } }
      else if (String(curV).slice(0, 7) !== facts.dischargeMonth) ask.push({label, run: () => { T.set(path, d); T.set(prec, 'month'); }});
    }
    if (facts.bagrut) one('education.bagrut', facts.bagrut, name(L['education.bagrut'], facts.bagrut));
    if (facts.bagrutAvg != null) one('education.bagrutAvg', facts.bagrutAvg, tr('Bagrut average ', 'ממוצע בגרות ') + facts.bagrutAvg);
    if (facts.psychometric) one('education.psychometric', facts.psychometric, name(L['education.psychometric'], facts.psychometric));
    if (facts.psyScore != null) one('education.psyScore', facts.psyScore, tr('Psychometric ', 'פסיכומטרי ') + facts.psyScore);
    if (facts.region) one('home.region', facts.region, name(L['home.region'], facts.region));
    // goals and fields add up: a new one is added, nothing is removed
    const addList = (path, vals, map) => {
      if (!vals || !vals.length) return false;
      const cur = (path.split('.').reduce((x, k) => x == null ? x : x[k], p) || []).filter(x => x !== 'unsure'), add = vals.filter(v => cur.indexOf(v) < 0);
      if (!add.length) return false;
      const prev = (path.split('.').reduce((x, k) => x == null ? x : x[k], p) || []).slice();
      if (T.set(path, cur.concat(add)) === false) return false;
      saved.push({label: add.map(v => name(map, v)).join(', '), undo: () => T.set(path, prev)}); return true;
    };
    const g = addList('goals.selected', facts.goals, L.goals); addList('goals.fields', facts.fields, L.fields);
    if (g) { try { if (W.MomentumGoalSync) W.MomentumGoalSync.sync(true, true); } catch (_) {} }
    return {saved, ask};
  }
  const btn = (cls, text, on) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = on; return b; };
  const refresh = () => { try { if (W.MomentumPlus && W.MomentumPlus.renderHome) W.MomentumPlus.renderHome(); } catch (_) {} };

  // called by applyReply right after the reply is shown
  function after(out) {
    const facts = clean(out && out.facts), actions = cleanActions(out && out.actions);
    const res = Object.keys(facts).length ? apply(facts) : {saved: [], ask: []};
    if (!res.saved.length && !res.ask.length && !actions.length) return;
    const turns = document.querySelectorAll('#thread .turn.them'), turn = turns[turns.length - 1]; if (!turn) return;
    const box = document.createElement('div'); box.className = 'mp-sync';
    if (res.saved.length) {
      const row = document.createElement('p'); row.className = 'mp-sync-saved';
      row.append(document.createTextNode(tr('Saved to your profile: ', 'נשמר בפרופיל שלך: ') + res.saved.map(x => x.label).join(' · ') + ' '));
      row.append(btn('linkish mp-sync-undo', tr('Undo', 'ביטול'), () => { res.saved.slice().reverse().forEach(x => { try { x.undo(); } catch (_) {} }); row.textContent = tr('Not saved.', 'לא נשמר.'); refresh(); }));
      box.append(row);
    }
    res.ask.forEach(a => { const b = btn('plus-chip mp-sync-ask', tr('Update to: ', 'לעדכן ל: ') + a.label, () => { try { a.run(); } catch (_) {} b.disabled = true; b.textContent = tr('Updated ✓ ', 'עודכן ✓ ') + a.label; refresh(); }); box.append(b); });
    if (actions.length && W.MomentumPlus && W.MomentumPlus.showPage) {
      const ids = (W.MomentumPlus.pageIds && W.MomentumPlus.pageIds()) || PAGES_OK;
      const acts = document.createElement('div'); acts.className = 'mp-sync-acts';
      actions.filter(a => ids.indexOf(a.go) >= 0).forEach((a, i) => acts.append(btn('plus-btn' + (i ? '' : ' primary') + ' mp-sync-go', a.label || name(PAGE_LABEL, a.go), () => W.MomentumPlus.showPage(a.go))));
      if (acts.childNodes.length) box.append(acts);
    }
    if (box.childNodes.length) { turn.append(box); if (res.saved.length) refresh(); }
  }
  W.MomentumChatSync = {after, clean, cleanActions, apply, PAGES_OK};
})();

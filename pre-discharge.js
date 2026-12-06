/*
 * pre-discharge.js — "before discharge" (pre) and "career service" (keva) modes
 * (build-spec §11). Exposes, for companion-plus to use (guarded):
 *   window.TCHomeStageLine()          → the Home stage line for pre/keva (E4)
 *   window.TCHomeCards(helpers)       → extra Home cards for pre/keva (E5)
 *   window.TCPreDischargePage(ctx)    → the "לפני השחרור" page body
 * onboarding-signup. Only verified facts, each with an official link; amounts
 * come from TCProfile.derived().estimate (never computed here).
 */
(function (root) {
  'use strict';
  function P() { return root.TCProfile; }
  function D() { try { return P().derived(); } catch (e) { return {}; } }
  function prof() { try { return P().get(); } catch (e) { return null; } }
  function addr() { var p = prof(); return p && p.me ? p.me.address : 'n'; }
  function g(m, f, n) { var a = addr(); return a === 'm' ? m : a === 'f' ? f : (n != null ? n : m); }
  // Hebrew is the source; English mirrors it word for word in meaning
  function en() { try { return document.documentElement.lang === 'en'; } catch (e) { return false; } }
  function T(he, eng) { return en() ? eng : he; }
  function fmt(n) { try { return Number(n).toLocaleString('he-IL'); } catch (e) { return String(n); } }
  function dmy(s) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return s || ''; return (m[3] ? (m[3] + '.') : '') + m[2] + '.' + m[1]; }
  function addYears(s, y) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return ''; return (Number(m[1]) + y) + '-' + m[2] + (m[3] ? '-' + m[3] : ''); }

  // ---- E4: stage line (§11.3) ----
  root.TCHomeStageLine = function () {
    var d = D(), p = prof(); if (!p) return null;
    if (d.mode === 'pre') {
      // no expected date yet: no countdown (it used to say "about a month to discharge" from an empty date, 5 Dec 2026)
      if (!d.baseDate) return T('לפני השחרור. מתכוננים בלי לחץ.', 'Before discharge. Getting ready, no pressure.');
      var monthOnly = p.service.expectedPrecision === 'month';
      if (d.daysToDischarge != null && d.daysToDischarge < 0) return T('השחרור היה אמור להיות ב-' + dmy(d.baseDate) + '. השתחררת?', 'Your discharge was due on ' + dmy(d.baseDate) + '. Have you been discharged?');
      if (d.daysToDischarge === 0) return T('היום משתחררים. מזל טוב!', 'Discharge day today. Congratulations!');
      if (monthOnly) { var mo = P().monthsBetween ? P().monthsBetween(todayISO(), d.baseDate) : null; return T('בערך עוד ' + months(mo) + ' לשחרור. מתכוננים בלי לחץ.', 'About ' + months(mo) + ' to discharge. Getting ready, no pressure.'); }
      return T('עוד ' + d.daysToDischarge + ' ימים לשחרור. מתכוננים בלי לחץ.', d.daysToDischarge + ' days to discharge. Getting ready, no pressure.');
    }
    if (d.mode === 'keva') {
      var line = en() ? 'You\'re in keva (paid career service). Your benefits window counts from the end of compulsory service.' : g('אתה בקבע (שירות בצבא בתשלום). החלון שלך להטבות נספר מסוף שירות החובה.', 'את בקבע (שירות בצבא בתשלום). החלון שלך להטבות נספר מסוף שירות החובה.', 'בקבע. החלון להטבות נספר מסוף שירות החובה.');
      if (p.service.kevaExitDate) { var km = P().monthsBetween ? P().monthsBetween(todayISO(), p.service.kevaExitDate) : null; if (km != null && km > 0) line += T(' עוד ' + months(km) + ' ליציאה מהקבע.', ' ' + months(km) + ' until you leave keva.'); }
      return line;
    }
    return null; // post / unknown → the existing stageLine() continues
  };
  function months(n) { n = Number(n); if (en()) { if (!isFinite(n) || n <= 1) return 'a month'; return n + ' months'; } if (!isFinite(n) || n <= 0) return 'חודש'; if (n === 1) return 'חודש אחד'; if (n === 2) return 'חודשיים'; return n + ' חודשים'; }
  function todayISO() { try { return localYMD(); } catch (e) { return ''; } }

  // ---- E5: Home cards for pre/keva ----
  root.TCHomeCards = function (ctx) {
    var out = [];
    var d = D(), p = prof(); if (!p || !ctx) return out;
    var h = ctx.h, btn = ctx.btn, showPage = ctx.showPage;
    function card(cls, children) { return h('div', { class: 'plus-cards' }, h('div', { class: 'plus-card ' + (cls || '') }, children)); }
    if (d.mode === 'pre') {
      if (d.daysToDischarge != null && d.daysToDischarge < 0) {
        out.push(card('plus-rec', [h('p', {}, T('מזל טוב על השחרור! השתחררת ב-' + dmy(d.baseDate) + '?', 'Congratulations on your discharge! Were you discharged on ' + dmy(d.baseDate) + '?')),
          h('div', { class: 'plus-row' },
            btn(T('כן', 'Yes'), function () { P().patch({ 'service.status': p.service.status === 'national_serving' ? 'national_done' : 'discharged', 'service.dischargeDate': p.service.expectedDischarge }); refresh(); }, 'plus-btn primary'),
            btn(T('התאריך השתנה', 'The date changed'), function () { showPage('onboarding'); }, 'plus-btn'))]));
      } else {
        var next = (d.preDischargeItems && d.preDischargeItems[0]) || null;
        out.push(card('plus-rec', [h('p', {}, h('b', {}, T('לפני השחרור', 'Before discharge'))), h('p', { class: 'plus-muted' }, next ? next.title : T('מה כדאי להכין לפני השחרור', 'What to prepare before discharge')),
          btn(T('לכל ההכנות', 'All the preparations'), function () { showPage('predischarge'); }, 'plus-btn primary')]));
      }
    } else if (d.mode === 'keva') {
      out.push(card('plus-rec', [h('p', {}, h('b', {}, T('חלון ההטבות', 'Your benefits window'))), h('p', { class: 'plus-muted' }, T('עד ' + dmy(addYears(p.service.dischargeDate, d.windowYears || 5)) + ' (' + (d.windowYears || 5) + ' שנים מסוף שירות החובה)', 'Until ' + dmy(addYears(p.service.dischargeDate, d.windowYears || 5)) + ' (' + (d.windowYears || 5) + ' years from the end of compulsory service)')),
        btn(T('מה מגיע לי', 'What I\'m entitled to'), function () { showPage('rights'); }, 'plus-btn')]));
      if (d.mimadimExtended) out.push(card('plus-rec', [h('p', {}, T('ממדים ללימודים: החלון שלך ארוך יותר בגלל הקבע · כדאי לבדוק', 'Dimensions for Studies: your window is longer because of keva · worth checking')), btn(T('לאתר האגף', 'To the department\'s site'), function () { open('https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/UniformToStudies.aspx'); }, 'plus-link')]));
    }
    return out;
  };
  function refresh() { try { if (root.MomentumPlus && root.MomentumPlus.renderHome) root.MomentumPlus.renderHome(); } catch (e) {} }
  function open(u) { try { window.open(u, '_blank', 'noopener'); } catch (e) {} }

  // ---- the "לפני השחרור" page (verified facts only) ----
  root.TCPreDischargePage = function (ctx) {
    var h = ctx.h, btn = ctx.btn; var d = D(), p = prof();
    var wrap = h('div', { class: 'plus-inner-cards' });
    function item(title, body, link) {
      return h('section', { class: 'plus-card' }, h('h2', { class: 'plus-card-title' }, title), h('p', {}, body),
        link ? btn(T('לאתר הרשמי', 'Official site'), function () { open(link); }, 'plus-link') : null);
    }
    // P1 countdown
    var monthOnly = p && p.service.expectedPrecision === 'month';
    // already discharged (the profile says so): no countdown to a date that passed (6 Dec 2026: it said "about a month to
    // discharge" two months after it), and a way to the after-discharge guide instead
    if (d.mode === 'post') wrap.append(h('section', { class: 'plus-card' }, h('h2', { class: 'plus-card-title' }, T('השחרור כבר מאחוריך', 'Discharge is behind you')),
      h('p', {}, T('הדף הזה עוזר להתכונן לפני השחרור. הצעדים שלך מעכשיו נמצאים במדריך השחרור.', 'This page helps before discharge. Your next steps are in the discharge guide.')),
      btn(T('למדריך השחרור', 'To the discharge guide'), function () { try { root.MomentumPlus.showPage('guide'); } catch (e) {} }, 'plus-btn primary')));
    else if (!d.baseDate) wrap.append(item(T('ספירה לאחור', 'Countdown'), T('כשמוסיפים בהפרטים שלי את תאריך השחרור הצפוי (גם חודש משוער מספיק), כאן תופיע הספירה לאחור.', 'Add your expected discharge date in My details (a rough month is enough) and the countdown appears here.')));
    else wrap.append(item(T('ספירה לאחור', 'Countdown'), monthOnly ? T('בערך עוד ' + months(P().monthsBetween(todayISO(), d.baseDate)) + ' לשחרור.', 'About ' + months(P().monthsBetween(todayISO(), d.baseDate)) + ' to discharge.') : T('עוד ' + d.daysToDischarge + ' ימים לשחרור.', d.daysToDischarge + ' days to discharge.')));
    // P4 money (verified: grant ≤60 days; deposit from day 14)
    if (d.estimate && d.estimate.grant != null) {
      wrap.append(item(T('כמה כסף צפוי', 'How much money to expect'),
        T('מענק ≈ ' + fmt(d.estimate.grant) + ' ₪: מועבר אוטומטית לחשבון הבנק תוך 60 יום מהשחרור. פיקדון ≈ ' + fmt(d.estimate.deposit) + ' ₪: אפשר להשתמש בו מהיום ה-14 אחרי סיום שירות החובה, ל-6 המטרות שבחוק.',
          'Grant ≈ ' + fmt(d.estimate.grant) + ' ₪: paid automatically into your bank account within 60 days of discharge. Deposit ≈ ' + fmt(d.estimate.deposit) + ' ₪: usable from the 14th day after compulsory service ends, for the 6 purposes set in law.'),
        'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/Grant.aspx'));
    }
    // P2 counseling (3 months)
    wrap.append(item(T('ייעוץ אישי לפני השחרור, בלי תשלום', 'Free personal counselling before discharge'), T('בשלושת החודשים האחרונים לפני השחרור אפשר לקבוע פגישת ייעוץ על לימודים ועבודה, פנים אל פנים, בטלפון או בזום.', 'In your last three months before discharge you can book a counselling session about studies and work — in person, by phone or on Zoom.'), 'https://www.hachvana.mod.gov.il/ConsultationAndDirection/Consultation/Pages/default.aspx'));
    // P3 bank account (verified 1111 ext 2)
    wrap.append(item(T('חשבון הבנק', 'Your bank account'), T('מענק השחרור מועבר לחשבון הבנק שאליו נכנסה המשכורת שלך בצבא. כדאי להשאיר אותו פעיל. אם החלפת חשבון לפני השחרור, צריך לעדכן במוקד מופת של צה"ל: 1111, שלוחה 2.', 'The discharge grant goes to the bank account your army pay went into. Keep it active. If you changed accounts before discharge, update the IDF Mofet call centre: 1111, extension 2.'), 'https://www.hachvana.mod.gov.il/odot/Pages/faq-PersonalConsultation.aspx'));
    // P6 lone soldiers
    if (p && p.groups && p.groups.lone) wrap.append(item(T('לחיילים בודדים: שאלון היכרות לפני סוף השירות', 'Lone soldiers: a short questionnaire before your service ends'), T('האגף מבקש מחיילים בודדים לפני סוף השירות למלא שאלון קצר, כדי להתאים להם עזרה.', 'The department asks lone soldiers to fill in a short questionnaire before their service ends, so it can tailor help to them.'), 'https://www.hachvana.mod.gov.il/ConsultationAndDirection/Consultation/Pages/BodedimQuiz.aspx'));
    return wrap;
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

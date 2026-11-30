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
  function fmt(n) { try { return Number(n).toLocaleString('he-IL'); } catch (e) { return String(n); } }
  function dmy(s) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return s || ''; return (m[3] ? (m[3] + '.') : '') + m[2] + '.' + m[1]; }
  function addYears(s, y) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return ''; return (Number(m[1]) + y) + '-' + m[2] + (m[3] ? '-' + m[3] : ''); }

  // ---- E4: stage line (§11.3) ----
  root.TCHomeStageLine = function () {
    var d = D(), p = prof(); if (!p) return null;
    if (d.mode === 'pre') {
      var monthOnly = p.service.expectedPrecision === 'month';
      if (d.daysToDischarge != null && d.daysToDischarge < 0) return 'השחרור היה אמור להיות ב-' + dmy(d.baseDate) + '. השתחררת?';
      if (d.daysToDischarge === 0) return 'היום משתחררים. מזל טוב!';
      if (monthOnly) { var mo = P().monthsBetween ? P().monthsBetween(todayISO(), d.baseDate) : null; return 'בערך עוד ' + months(mo) + ' לשחרור. מתכוננים בלי לחץ.'; }
      return 'עוד ' + d.daysToDischarge + ' ימים לשחרור. מתכוננים בלי לחץ.';
    }
    if (d.mode === 'keva') {
      var line = g('אתה בקבע (שירות בצבא בתשלום). החלון שלך להטבות נספר מסוף שירות החובה.', 'את בקבע (שירות בצבא בתשלום). החלון שלך להטבות נספר מסוף שירות החובה.', 'בקבע. החלון להטבות נספר מסוף שירות החובה.');
      if (p.service.kevaExitDate) { var km = P().monthsBetween ? P().monthsBetween(todayISO(), p.service.kevaExitDate) : null; if (km != null && km > 0) line += ' עוד ' + months(km) + ' ליציאה מהקבע.'; }
      return line;
    }
    return null; // post / unknown → the existing stageLine() continues
  };
  function months(n) { n = Number(n); if (!isFinite(n) || n <= 0) return 'חודש'; if (n === 1) return 'חודש אחד'; if (n === 2) return 'חודשיים'; return n + ' חודשים'; }
  function todayISO() { try { return new Date().toISOString().slice(0, 10); } catch (e) { return ''; } }

  // ---- E5: Home cards for pre/keva ----
  root.TCHomeCards = function (ctx) {
    var out = [];
    var d = D(), p = prof(); if (!p || !ctx) return out;
    var h = ctx.h, btn = ctx.btn, showPage = ctx.showPage;
    function card(cls, children) { return h('div', { class: 'plus-cards' }, h('div', { class: 'plus-card ' + (cls || '') }, children)); }
    if (d.mode === 'pre') {
      if (d.daysToDischarge != null && d.daysToDischarge < 0) {
        out.push(card('plus-rec', [h('p', {}, 'מזל טוב על השחרור! השתחררת ב-' + dmy(d.baseDate) + '?'),
          h('div', { class: 'plus-row' },
            btn('כן', function () { P().patch({ 'service.status': p.service.status === 'national_serving' ? 'national_done' : 'discharged', 'service.dischargeDate': p.service.expectedDischarge }); refresh(); }, 'plus-btn primary'),
            btn('התאריך השתנה', function () { showPage('onboarding'); }, 'plus-btn'))]));
      } else {
        var next = (d.preDischargeItems && d.preDischargeItems[0]) || null;
        out.push(card('plus-rec', [h('p', {}, h('b', {}, 'לפני השחרור')), h('p', { class: 'plus-muted' }, next ? next.title : 'מה כדאי להכין לפני השחרור'),
          btn('לכל ההכנות', function () { showPage('predischarge'); }, 'plus-btn primary')]));
      }
    } else if (d.mode === 'keva') {
      out.push(card('plus-rec', [h('p', {}, h('b', {}, 'חלון ההטבות')), h('p', { class: 'plus-muted' }, 'עד ' + dmy(addYears(p.service.dischargeDate, d.windowYears || 5)) + ' (' + (d.windowYears || 5) + ' שנים מסוף שירות החובה)'),
        btn('מה מגיע לי', function () { showPage('rights'); }, 'plus-btn')]));
      if (d.mimadimExtended) out.push(card('plus-rec', [h('p', {}, 'ממדים ללימודים: החלון שלך ארוך יותר בגלל הקבע · כדאי לבדוק'), btn('לאתר האגף', function () { open('https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/UniformToStudies.aspx'); }, 'plus-link')]));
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
        link ? btn('לאתר הרשמי', function () { open(link); }, 'plus-link') : null);
    }
    // P1 countdown
    var monthOnly = p && p.service.expectedPrecision === 'month';
    wrap.append(item('ספירה לאחור', monthOnly ? ('בערך עוד ' + months(P().monthsBetween(todayISO(), d.baseDate)) + ' לשחרור.') : ('עוד ' + d.daysToDischarge + ' ימים לשחרור.')));
    // P4 money (verified: grant ≤60 days; deposit from day 14)
    if (d.estimate && d.estimate.grant != null) {
      wrap.append(item('כמה כסף צפוי',
        'מענק ≈ ' + fmt(d.estimate.grant) + ' ₪: מועבר אוטומטית לחשבון הבנק תוך 60 יום מהשחרור. פיקדון ≈ ' + fmt(d.estimate.deposit) + ' ₪: אפשר להשתמש בו מהיום ה-14 אחרי סיום שירות החובה, ל-6 המטרות שבחוק.',
        'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/Grant.aspx'));
    }
    // P2 counseling (3 months)
    wrap.append(item('ייעוץ אישי לפני השחרור, בלי תשלום', 'בשלושת החודשים האחרונים לפני השחרור אפשר לקבוע פגישת ייעוץ על לימודים ועבודה, פנים אל פנים, בטלפון או בזום.', 'https://www.hachvana.mod.gov.il/ConsultationAndDirection/Consultation/Pages/default.aspx'));
    // P3 bank account (verified 1111 ext 2)
    wrap.append(item('חשבון הבנק', 'מענק השחרור מועבר לחשבון הבנק שאליו נכנסה המשכורת שלך בצבא. כדאי להשאיר אותו פעיל. אם החלפת חשבון לפני השחרור, צריך לעדכן במוקד מופת של צה"ל: 1111, שלוחה 2.', 'https://www.hachvana.mod.gov.il/odot/Pages/faq-PersonalConsultation.aspx'));
    // P6 lone soldiers
    if (p && p.groups && p.groups.lone) wrap.append(item('לחיילים בודדים: שאלון היכרות לפני סוף השירות', 'האגף מבקש מחיילים בודדים לפני סוף השירות למלא שאלון קצר, כדי להתאים להם עזרה.', 'https://www.hachvana.mod.gov.il/ConsultationAndDirection/Consultation/Pages/BodedimQuiz.aspx'));
    return wrap;
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

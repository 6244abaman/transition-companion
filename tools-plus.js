/* Momentum Companion — "My tools" (26 Nov 2026).
   One organised place for the practical tools: personal deadlines with calendar export,
   deposit and grant planners, after-discharge checklist, contacts (tap to call / save / navigate),
   scholarships, payslip guide, glossary. Everything stays on this device.
   Loaded before companion-plus.js, which calls window.MomentumTools(ctx) to register the pages. */
(function () {
  'use strict';

  window.MomentumTools = function (ctx) {
    const {h, btn, tr, he, icon, put, P, store, toast, saveAction, showPage, openTopic, KB, money, section, list} = ctx;
    // the live page registry from companion-plus (filled after this factory returns, same object) — it is NOT a global
    const PAGES = ctx.PAGES || {};
    // Hebrew address by the person's choice: masculine / feminine, else the neutral form (brief P0-5)
    const gword = (m, f, n) => P.gender === 'f' ? f : P.gender === 'm' ? m : (n !== undefined ? n : m);
    // one estimate for every tool: the questionnaire profile first, the older Home fields as fallback (brief P1-19)
    const profileEstimate = () => { try { const dv = window.TCProfile && window.TCProfile.derived(); if (dv && dv.estimate && (dv.estimate.grant || dv.estimate.deposit || dv.estimate.grantRate)) return dv.estimate; } catch (_) {} return P.service && P.monthsServed && KB ? KB.estimate(P.service, P.monthsServed, P.gender) : null; };
    // Re-render without the screen jumping: keep the scroll position, and when an anchor element is given,
    // keep that element exactly where it was on screen (content added/removed above it no longer moves it).
    const scroller = () => { const pg = document.getElementById('plusPage'); return pg && pg.classList.contains('plus-sheet') ? pg : (document.scrollingElement || document.documentElement); };
    function steady(fn, anchorSel) {
      let sc, top0 = 0, a0 = null, y0 = null;
      let inner = null;
      try {
        sc = scroller(); top0 = sc.scrollTop; a0 = anchorSel ? document.querySelector(anchorSel) : null; y0 = a0 ? a0.getBoundingClientRect().top : null;
        // a filter that shortens the list must not shorten the page under the finger (the browser would snap it up):
        // hold the page at least as tall as it was; the next page opens fresh anyway
        inner = (a0 && a0.closest('.plus-inner')) || document.querySelector('#plusPage .plus-inner');
        if (inner && sc.scrollTop > 0 && window.__mpHoldHeight) window.__mpHoldHeight(inner, sc);
      } catch (_) {}
      fn();
      try {
        if (!sc) return;
        const a1 = anchorSel ? document.querySelector(anchorSel) : null;
        if (a1 && y0 != null) sc.scrollTop += a1.getBoundingClientRect().top - y0; else sc.scrollTop = top0;
      } catch (_) {}
    }
    const R = () => (KB && KB.data && KB.data.rights_and_benefits) || {};
    const HACHVANA = 'https://www.hachvana.mod.gov.il/';
    const ext = (label, url) => h('a', {class: 'plus-link', href: url, target: '_blank', rel: 'noopener'}, label + ' ↗');
    const note = text => h('p', {class: 'plus-muted'}, text);
    const verify = () => note(tr('General information, checked November 2026. Always confirm in your personal area or on the official site.',
      'מידע כללי, נבדק בנובמבר 2026. תמיד לאמת באזור האישי או באתר הרשמי.'));

    /* ---------- share (WhatsApp / phone share sheet) ---------- */
    function share(title, text) {
      if (navigator.share) { navigator.share({title, text}).catch(() => {}); return; }
      window.open('https://wa.me/?text=' + encodeURIComponent(title + '\n\n' + text), '_blank', 'noopener');
    }
    const shareBtn = (title, textFn) => btn(tr('Share (WhatsApp…)', 'שיתוף (וואטסאפ…)'), () => share(title, textFn()), 'plus-btn');

    /* ---------- files: calendar (.ics) and contacts (.vcf) ---------- */
    function download(name, type, body) {
      const a = h('a', {href: URL.createObjectURL(new Blob([body], {type})), download: name});
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      // say what happened and what to do next (brief P2-7)
      toast(/calendar/.test(type)
        ? tr('Calendar file downloaded (' + name + ') — open it to add the dates to your calendar.', 'קובץ יומן ירד (' + name + ') — פותחים אותו כדי להוסיף את התאריכים ליומן.')
        : tr('File downloaded: ' + name, 'הקובץ ירד: ' + name));
    }
    const ymd = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    const esc = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
    function ics(events) {
      const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Momentum Companion//HE', 'CALSCALE:GREGORIAN'];
      events.forEach((e, i) => {
        const end = new Date(e.date); end.setDate(end.getDate() + 1);
        lines.push('BEGIN:VEVENT', 'UID:momentum-' + ymd(e.date) + '-' + i + '-' + e.id + '@companion', 'DTSTAMP:' + stamp,
          'DTSTART;VALUE=DATE:' + ymd(e.date), 'DTEND;VALUE=DATE:' + ymd(end), 'SUMMARY:' + esc(e.title), 'DESCRIPTION:' + esc(e.text + (e.url ? '\n' + e.url : '')),
          'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.title), 'END:VALARM', 'END:VEVENT');
      });
      lines.push('END:VCALENDAR');
      return lines.join('\r\n');
    }
    const fmtDate = d => d.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
    const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
    const endOfMonthAfter = (d, n) => new Date(d.getFullYear(), d.getMonth() + n + 1, 0);

    /* ================= DEADLINES ================= */
    function deadlineItems(D) {
      const r = R();
      return [
        {id: 'deposit-open', date: addDays(D, 14), title: tr('Personal deposit opens', 'הפיקדון האישי נפתח לשימוש'), text: tr('From about day 14 you can request deposit money for approved uses in the personal area.', 'בערך מהיום ה-14 אפשר לבקש כסף מהפיקדון למטרות מאושרות, דרך האזור האישי.'), url: 'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/default.aspx'},
        {id: 'grant', date: addDays(D, 60), title: tr('Check the discharge grant arrived', 'לבדוק שמענק השחרור הגיע'), text: tr('The grant is usually paid within 60 days of discharge. If not, contact the Division (*5266).', 'המענק משולם בדרך כלל עד 60 יום מהשחרור. אם לא הגיע, לפנות לאגף (‎*5266).'), url: 'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/default.aspx'},
        {id: 'btl', date: addMonths(D, 2), title: tr('National Insurance exemption ends', 'סוף הפטור מביטוח לאומי'), text: tr('The temporary exemption lasts about two months from the end of service, if you are not working and have no income and served at least two-thirds of the period (or were discharged on medical grounds). After that, payments may apply. This date is approximate — check with National Insurance.', 'הפטור הזמני נמשך כחודשיים מתום השירות, בתנאי שאין לך עבודה או הכנסות ושירתת לפחות שני שלישים מהתקופה (או שוחררת מסיבה רפואית). אחרי זה ייתכן חיוב. התאריך כאן משוער — כדאי לבדוק בביטוח לאומי.'), url: (r.bituach_leumi_exemption || {}).official_url || 'https://www.btl.gov.il/'},
        {id: 'arnona', date: addMonths(D, 4), title: tr('Arnona exemption ends', 'סוף הפטור מארנונה'), text: tr('Up to 4 months from discharge, for 70 m² of an apartment you own or rent (90 m² if more than four family members live with you). Request it from your own local authority.', 'עד 4 חודשים מהשחרור, על 70 מ"ר בדירה בבעלותך או בשכירות (90 מ"ר אם גרים איתך יותר מארבעה בני משפחה). מבקשים ברשות המקומית שלך.'), url: 'https://www.kolzchut.org.il/he/פטור_מארנונה_לחיילים_בשירות_חובה_וחיילים_משוחררים'},
        {id: 'transport', date: addMonths(D, 12), title: tr('Free public transport ends', 'סוף הנסיעות החינם בתחבורה הציבורית'), text: tr('12 months from discharge. Remember to validate every ride.', '12 חודשים מהשחרור. חובה לתקף כל נסיעה.'), url: (r.public_transport_free || {}).official_url || HACHVANA},
        {id: 'unemployment', date: addMonths(D, 12), title: tr('First year: unemployment option', 'השנה הראשונה: אפשרות לדמי אבטלה'), text: tr('The condition is 12 months of work out of the 18 before registering at the Employment Service; up to 6 months of regular service count toward it, so in the first year about 6 months of work are enough in practice. Starting unemployment in the first year: up to 70 days.', 'התנאי: 12 חודשי עבודה מתוך 18 החודשים שלפני ההתייצבות בשירות התעסוקה. עד 6 חודשי שירות סדיר נספרים, כך שבשנה הראשונה מספיקים בפועל כ-6 חודשי עבודה. מי שמתחיל אבטלה בשנה הראשונה מקבל עד 70 ימים.'), url: (r.unemployment || {}).official_url || 'https://www.btl.gov.il/'},
        {id: 'tax', date: addMonths(D, 36), title: tr('Extra tax credit points end', 'סוף נקודות הזיכוי של השחרור'), text: tr('The points last 36 months, but only if you ask for them on form 101 at work. Missed months can be refunded later.', 'הנקודות נמשכות 36 חודשים, רק אם ביקשת אותן בטופס 101 בעבודה. חודשים שפוספסו אפשר לקבל בהחזר מס.'), url: (r.tax_credit_points || {}).official_url},
        {id: 'preferred-window', date: addMonths(D, 24), title: tr('Preferred work: last month to complete the 6 months', 'עבודה מועדפת: סוף החלון להשלים 6 חודשי עבודה'), text: tr('The 6 full months (150 work days), full-time in an approved sector and not office work, must be completed within 24 months of discharge. Reserve days in that period extend the window. If you start such work for the first time in the second year, you first need the period that qualifies you for unemployment benefit.', 'את 6 החודשים המלאים (150 ימי עבודה), במשרה מלאה בענף מאושר ולא בעבודה משרדית, צריך להשלים בתוך 24 חודשים מהשחרור. ימי מילואים בתוך התקופה מאריכים את החלון. מי שמתחיל עבודה כזו לראשונה בשנה השנייה — צריך קודם לצבור את תקופת העבודה שמזכה בדמי אבטלה.'), url: (r.preferred_work_grant || {}).official_url},
        {id: 'preferred', date: addMonths(D, 42), title: tr('Preferred-work grant: last day to file the claim', 'מענק עבודה מועדפת: מועד אחרון להגשת התביעה'), text: tr('File the claim with National Insurance after finishing 6 months of work, and no later than 42 months after discharge.', 'מגישים את התביעה לביטוח לאומי אחרי שמסיימים 6 חודשי עבודה, ולא יאוחר מ-42 חודשים מהשחרור.'), url: (r.preferred_work_grant || {}).official_url},
        {id: 'mimadim', date: addMonths(D, 60), title: tr('Mimadim: first request deadline', 'ממדים ללימודים: מועד אחרון לבקשה ראשונה'), text: tr('First request usually within 5 years of discharge.', 'בקשה ראשונה בדרך כלל עד 5 שנים מהשחרור.'), url: 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/UniformToStudies.aspx'},
        {id: 'deposit-5y', date: addMonths(D, 60), title: tr('5 years: deposit balance released', '5 שנים: יתרת הפיקדון משתחררת'), text: tr('After 5 years the remaining deposit is transferred to your updated bank account. Keep your bank details current.', 'אחרי 5 שנים יתרת הפיקדון מועברת לחשבון הבנק המעודכן. כדאי לוודא שפרטי הבנק מעודכנים.'), url: HACHVANA}
      ].filter(personalDeadline).sort((a, b) => a.date - b.date);
    }
    // hide deadlines the on-device profile clearly rules out (never hides on unknown)
    function personalDeadline(it) {
      let d = null; try { d = window.TCProfile ? window.TCProfile.derived() : null; } catch (_) {}
      if (!d) return true;
      const noGrant = d.grantEligibleByLength === false;
      if (noGrant && (it.id === 'grant' || it.id === 'deposit-open' || it.id === 'deposit-5y' || it.id === 'tax')) return false;
      if (d.maybe && d.maybe.mimadim === false && it.id === 'mimadim') return false;
      return true;
    }
    function deadlines() {
      const wrap = h('div');
      const fromMonth = !P.dischargeDate && /^\d{4}-\d{2}$/.test(P.dischargeMonth || '');
      /* E7: a pre-discharge user has no discharge date yet (syncLegacy clears it), so offer the expected date they gave at sign-up as the starting value. */
      let preExpected = '', isPre = false;
      try { const M = window.TCProfile; if (M && M.derived) { const d = M.derived(); if (d && d.mode === 'pre' && d.baseDate) { isPre = true; preExpected = /^\d{4}-\d{2}$/.test(d.baseDate) ? d.baseDate + '-01' : (/^\d{4}-\d{2}-\d{2}$/.test(d.baseDate) ? d.baseDate : ''); } } } catch (_) {}
      const input = h('input', {type: 'date', id: 'plusDischargeDate', value: P.dischargeDate || (fromMonth ? P.dischargeMonth + '-01' : '') || preExpected, 'aria-label': isPre ? tr('Expected discharge date', 'תאריך השחרור הצפוי') : tr('Discharge date', 'תאריך השחרור')});
      const out = h('div', {id: 'plusDeadlines'});
      const paint = () => {
        out.replaceChildren();
        const v = input.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { out.append(note(tr('Enter your discharge date (or the expected one) to see your personal dates.', 'הכנס את תאריך השחרור (או התאריך הצפוי) כדי לראות את המועדים שלך.'))); return; }
        const [y, m, d] = v.split('-').map(Number); const D = new Date(y, m - 1, d);
        if (!P.datesSeen) { P.datesSeen = true; store(); }
        if (fromMonth && !P.dischargeDate) { const monLabel = new Date(P.dischargeMonth + '-01T12:00:00').toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'}); out.append(h('p', {class: 'plus-sch-why'}, tr('Using the month you gave at the start (' + monLabel + '), set the exact day for exact dates.', 'לפי החודש שמסרת בהתחלה (' + monLabel + '), כדאי לבחור את היום המדויק כדי שהמועדים יהיו מדויקים.'))); }
        else if (isPre && !P.dischargeDate) { out.append(h('p', {class: 'plus-sch-why'}, tr('These are projected from your expected discharge date. They will update once your real date is set.', 'אלה מועדים משוערים לפי תאריך השחרור הצפוי שלך. הם יתעדכנו כשייקבע התאריך המדויק.'))); }
        const items = deadlineItems(D), now = new Date(); now.setHours(0, 0, 0, 0);
        const next = items.find(i => i.date >= now);
        out.append(h('div', {class: 'plus-row'},
          btn(tr('Add all to my calendar', 'להוסיף הכול ליומן'), () => download('momentum-dates.ics', 'text/calendar', ics(items.filter(i => i.date >= now))), 'plus-btn primary'),
          shareBtn(tr('My dates after discharge', 'המועדים שלי אחרי השחרור'), () => items.map(i => fmtDate(i.date) + ', ' + i.title).join('\n'))));
        const daysTo = x => Math.round((x - now) / 864e5);
        const soon = items.filter(i => i.date >= now && daysTo(i.date) <= 30);
        if (soon.length) out.append(h('p', {class: 'plus-card gd-urgent dl-soon'}, '' + tr('In the next 30 days: ' + soon.map(i => i.title + ' (' + daysTo(i.date) + 'd)').join(' · '), 'ב-30 הימים הקרובים: ' + soon.map(i => i.title + ' (בעוד ' + daysTo(i.date) + ' ימים)').join(' · '))));
        const ol = h('ol', {class: 'plus-timeline'});
        const olPast = h('ol', {class: 'plus-timeline'});
        const PAST_HELP = {
          grant: ['The grant usually arrives within 60 days. If it hasn\'t, contact the Division for Discharged Soldiers and Reserves: *5266 (also WhatsApp).', 'המענק מגיע בדרך כלל תוך 60 יום. אם לא הגיע — פונים לאגף לחיילים משוחררים ומילואים: ‎*5266 (גם בוואטסאפ).'],
          btl: ['After the exemption you pay National Insurance yourself while not working — check with National Insurance (*6050).', 'אחרי תקופת הפטור משלמים ביטוח לאומי בעצמך כשלא עובדים — כדאי לבדוק מול ביטוח לאומי (‎*6050).'],
          arnona: ['Missed the window? Ask the local authority whether a late request can still be considered.', 'פספסת את החלון? אפשר לשאול ברשות המקומית אם עדיין ניתן להגיש בקשה באיחור.']
        };
        items.forEach(i => {
          const past = i.date < now, dd = daysTo(i.date);
          const when = past ? tr(', passed', ', עבר') : dd === 0 ? tr(', today', ', היום') : tr(', in ' + dd + ' days', ', בעוד ' + dd + ' ימים');
          (past ? olPast : ol).append(h('li', {class: 'plus-tl-item' + (past ? ' is-past' : '') + (i === next ? ' is-next' : '') + (!past && dd <= 30 ? ' is-soon' : '')},
            h('span', {class: 'plus-tl-date'}, fmtDate(i.date) + when + (i === next ? tr(' · next', ' · הבא') : '')),
            h('strong', {}, i.title), h('p', {}, i.text),
            // a passed date still has a next move (brief P3-22): mark it done, keep it as a step, and what to do if it didn't happen
            past && PAST_HELP[i.id] ? h('p', {class: 'plus-guide-late'}, h('b', {}, tr('Didn\'t happen? ', 'לא קרה? ')), tr(PAST_HELP[i.id][0], PAST_HELP[i.id][1])) : null,
            h('div', {class: 'plus-row'},
              past ? null : btn(tr('To calendar', 'ליומן'), () => download('momentum-' + i.id + '.ics', 'text/calendar', ics([i])), 'plus-link'),
              past ? btn((P.dlDone || []).includes(i.id) ? tr('Done ✓', 'בוצע ✓') : tr('Mark as done', 'לסמן כבוצע'), () => { P.dlDone = Array.isArray(P.dlDone) ? P.dlDone : []; const k = P.dlDone.indexOf(i.id); if (k >= 0) P.dlDone.splice(k, 1); else P.dlDone.push(i.id); store(); paint(); }, 'plus-link' + ((P.dlDone || []).includes(i.id) ? ' is-saved' : '')) : null,
              btn(tr('Save as a step', 'לשמור כצעד'), () => saveAction(i.title, i.text, past ? '' : i.date.toISOString().slice(0, 10)), 'plus-link'),
              i.url ? ext(tr('Official info', 'מידע רשמי'), i.url) : null)));
        });
        out.append(ol);
        if (olPast.children.length) out.append(h('details', {class: 'plus-details dl-past'}, h('summary', {}, tr(olPast.children.length + ' dates already passed', olPast.children.length + ' מועדים שכבר עברו')), olPast));
      };
      input.addEventListener('change', () => {
        P.dischargeDate = input.value;
        if (/^\d{4}-\d{2}/.test(input.value)) P.dischargeMonth = input.value.slice(0, 7);
        store(); paint();
      });
      put(wrap, section(isPre ? tr('When do you expect to be discharged?', 'מתי צפוי השחרור שלך?') : tr('When were you discharged?', 'מתי השתחררת?'), input,
        note(tr('Saved only on this device. The calendar file opens in Google Calendar or the iPhone calendar, with a reminder a week before.', 'נשמר רק במכשיר. קובץ היומן נפתח ביומן גוגל או ביומן של האייפון, עם תזכורת שבוע לפני.'))), out, verify());
      paint();
      return wrap;
    }

    /* ================= DEPOSIT PLANNER ================= */
    const USES = [ // the 6 uses set by law (hachvana, Oct 2026)
      {id: 'studies', he: ['לימודים', 'תואר, מכינה, פסיכומטרי, לימודי תעודה במוסד מוכר.', 'בדרך כלל הכסף מועבר ישירות למוסד, אחרי אישור רישום.'], en: ['Studies', 'Degree, preparatory programme, psychometric, certificate studies at a recognised institution.', 'Money usually goes straight to the institution after proof of enrolment.']},
      {id: 'training', he: ['הכשרה מקצועית', 'קורסים מקצועיים במוסדות מוכרים (למשל חשמלאות, סייבר, הנהלת חשבונות).', 'לבדוק שהמוסד והקורס מוכרים לפני התשלום.'], en: ['Vocational training', 'Professional courses at recognised institutions (e.g. electrician, cyber, bookkeeping).', 'Check the institution and course are recognised before paying.']},
      {id: 'driving', he: ['רישיון נהיגה', 'שיעורי נהיגה ואגרות, כולל רכב כבד.', 'דרך בית ספר לנהיגה מורשה; את פרטי המסמכים רואים באזור האישי.'], en: ['Driving licence', 'Driving lessons and fees, including heavy vehicles.', 'Through a licensed driving school; the required documents are listed in the personal area.']},
      {id: 'business', he: ['עסק', 'פתיחה או הרחבה של עסק.', 'בדרך כלל דרושה תוכנית עסקית; אפשר לקבל ליווי במרכזי צעירים ובאגף.'], en: ['Business', 'Opening or expanding a business.', 'Usually needs a business plan; youth centres and the Division offer guidance.']},
      {id: 'housing', he: ['דירה', 'רכישת דירה, בית או קרקע לבנייה.', 'שכירות אינה אחת המטרות הרשמיות. הפרטים והמסמכים באזור האישי.'], en: ['Home', 'Buying an apartment, house or land to build on.', 'Renting is not one of the official uses. Details and documents are in the personal area.']},
      {id: 'wedding', he: ['נישואין', 'אפשר לממש לצורך נישואין.', 'הפרטים והמסמכים באזור האישי.'], en: ['Marriage', 'Can be used for marriage.', 'Details and documents are in the personal area.']}
    ];
    const USE_ILLU = {studies: 'cap', training: 'award', driving: 'bus', business: 'briefcase', housing: 'house', wedding: 'heart'};
    /* A calm donut chart for the money planners (owner, Dec 2026): how the money splits, at a glance.
       Our own labels and numbers only; the legend carries the same figures as text for screen readers. */
    const escH = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    function donut(segs, opt) {
      opt = opt || {};
      const parts = segs.filter(s => Number(s.value) > 0);
      const used = parts.reduce((a, s) => a + Number(s.value), 0);
      const total = Math.max(Number(opt.total) || 0, used);
      const R = 52, C = 2 * Math.PI * R, SW = 16, GAP = parts.length > 1 ? 1.6 : 0;
      let off = 0;
      const arcs = parts.map(s => { const len = total ? Number(s.value) / total * C : 0; const vis = Math.max(0, len - GAP);
        const el = '<circle class="mp-donut-arc" r="' + R + '" cx="70" cy="70" fill="none" stroke="' + escH(s.color) + '" stroke-width="' + SW + '" stroke-linecap="butt" stroke-dasharray="' + vis.toFixed(2) + ' ' + (C - vis).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"></circle>';
        off += len; return el; }).join('');
      const fig = h('figure', {class: 'mp-donut' + (opt.cls ? ' ' + opt.cls : ''), role: 'img', 'aria-label': (opt.label || '') + ': ' + parts.map(s => s.label + ' ' + money(s.value)).join(', ')});
      const ring = h('div', {class: 'mp-donut-ring'});
      ring.innerHTML = '<svg viewBox="0 0 140 140" aria-hidden="true" focusable="false"><circle class="mp-donut-track" r="' + R + '" cx="70" cy="70" fill="none" stroke-width="' + SW + '"></circle><g transform="rotate(-90 70 70)">' + arcs + '</g></svg>';
      ring.append(h('div', {class: 'mp-donut-center'}, opt.top ? h('small', {}, opt.top) : null, h('b', {}, opt.value != null ? opt.value : money(used)), opt.sub ? h('small', {}, opt.sub) : null));
      const legend = h('ul', {class: 'mp-donut-legend'}, parts.map(s => h('li', {},
        h('i', {style: 'background:' + s.color, 'aria-hidden': 'true'}), h('span', {class: 'mp-donut-l'}, s.label),
        h('span', {class: 'mp-donut-v'}, money(s.value), total ? h('small', {}, ' · ' + Math.round(Number(s.value) / total * 100) + '%') : null))),
        opt.restLabel && total > used ? h('li', {class: 'is-rest'}, h('i', {'aria-hidden': 'true'}), h('span', {class: 'mp-donut-l'}, opt.restLabel), h('span', {class: 'mp-donut-v'}, money(total - used), h('small', {}, ' · ' + Math.round((total - used) / total * 100) + '%'))) : null);
      fig.append(ring, legend);
      return fig;
    }
    function depositPlanner() {
      const wrap = h('div', {class: 'dp'});
      const pd = R().personal_deposit || {};
      const e = profileEstimate();
      const total = e && e.deposit ? Math.round(e.deposit) : 0;
      if (!P.depositPlan || typeof P.depositPlan !== 'object') P.depositPlan = {};
      const plan = P.depositPlan;

      // 1. scam warning first
      put(wrap, h('div', {class: 'dp-alert', role: 'note'}, h('strong', {}, tr('Important before anything else', 'חשוב לפני הכול')),
        h('p', {}, pd.scam_warning || tr('Never pay a company to "release" your deposit early. Using it is free, only through the personal area.', 'לא משלמים לאף חברה כדי "לשחרר" את הפיקדון. המימוש חינם, רק דרך האזור האישי.'))));

      // 2. my deposit + 5-year window
      const D = /^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null;
      let windowBox = null;
      if (D) {
        const end = new Date(D); end.setFullYear(end.getFullYear() + 5);
        const now = new Date(), used = Math.min(1, Math.max(0, (now - D) / (end - D)));
        const monthsLeft = Math.max(0, (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth());
        windowBox = h('div', {class: 'dp-window'},
          h('div', {class: 'dp-window-top'}, h('span', {}, tr('Time left to use it for approved goals', 'זמן שנשאר לשימוש למטרות מאושרות')), h('b', {}, monthsLeft >= 12 ? tr(Math.floor(monthsLeft / 12) + ' yrs ' + (monthsLeft % 12) + ' mo', Math.floor(monthsLeft / 12) + ' שנים ו-' + (monthsLeft % 12) + ' חודשים') : tr(monthsLeft + ' months', monthsLeft + ' חודשים'))),
          h('div', {class: 'dp-bar', role: 'img', 'aria-label': Math.round(used * 100) + '%'}, h('i', {style: 'width:' + Math.round(used * 100) + '%'})),
          h('div', {class: 'dp-window-ends'}, h('small', {}, tr('Discharge', 'שחרור')), h('small', {}, tr('5 years: balance goes to your bank', '5 שנים: היתרה עוברת לבנק'))));
      }
      put(wrap, h('section', {class: 'plus-card dp-mine'},
        h('div', {class: 'dp-mine-head'}, illu('piggy', 52), h('div', {},
          h('small', {}, tr('My estimated deposit', 'הפיקדון המשוער שלי')),
          total ? h('strong', {class: 'dp-amount'}, '≈ ' + money(total)) : btn(tr('Calculate it (1 minute)', 'לחשב (דקה אחת)'), () => showPage('rights'), 'plus-link'),
          total ? h('small', {class: 'plus-muted'}, tr('Estimate by the October 2026 rates. The exact sum is in your personal area.', 'הערכה לפי תעריפי אוקטובר 2026. הסכום המדויק באזור האישי.')) : null)),
        windowBox || btn(tr('Add my discharge month to see the 5-year window', 'להוסיף חודש שחרור כדי לראות את חלון 5 השנים'), () => showPage('deadlines'), 'plus-link'),
        h('ul', {class: 'dp-facts'},
          h('li', {}, pd.timing || tr('Usable from about day 14 after discharge.', 'אפשר לממש בערך מהיום ה-14 אחרי השחרור.')),
          h('li', {}, tr('Only inside Israel, only for the 6 uses below.', 'רק בתוך ישראל, ורק ל-6 המטרות למטה.')),
          h('li', {}, tr('Rent and trips abroad are not approved uses (the grant can cover those).', 'שכירות וטיול לחו"ל אינם מהמטרות המאושרות (את אלה אפשר מהמענק).')),
          h('li', {}, pd.after_5_years || tr('After 5 years the balance moves to your bank account.', 'אחרי 5 שנים היתרה עוברת לחשבון הבנק.')))));

      // 3. the 6 uses as mini-cards + a personal split plan
      const sumPlan = () => USES.reduce((a, u) => a + (Number(plan[u.id]) || 0), 0);
      const DEP_COL = {studies: '#6E56CF', training: '#2F7D5B', driving: '#2F6FB3', business: '#C27C2C', housing: '#B4493A', wedding: '#C2507F'};
      const planBox = h('div', {'aria-live': 'polite'});
      const detail = h('div', {'aria-live': 'polite'});
      const paintPlan = () => {
        const used = sumPlan(), left = total - used;
        const segs = USES.filter(u => Number(plan[u.id]) > 0);
        planBox.replaceChildren(
          total && segs.length ? donut(segs.map(u => ({label: (he() ? u.he : u.en)[0], value: Number(plan[u.id]), color: DEP_COL[u.id] || '#6b7280'})),
            {total, label: tr('Planned split of the deposit', 'החלוקה המתוכננת של הפיקדון'), top: tr('Planned', 'מתוכנן'), value: money(used), sub: tr('of ' + money(total), 'מתוך ' + money(total)), restLabel: tr('Not planned yet', 'עוד לא מתוכנן')}) : null,
          h('div', {class: 'dp-split-legend'},
            h('span', {}, tr('Planned: ', 'מתוכנן: ') + money(used)),
            total ? h('span', {class: left < 0 ? 'dp-over' : ''}, left < 0 ? tr('Over by ', 'חריגה של ') + money(-left) : tr('Left: ', 'נשאר: ') + money(left)) : null));
      };
      // the person's goals → which approved uses are "theirs" (shown first, marked)
      let myGoals = []; try { myGoals = (window.TCProfile && window.TCProfile.get().goals.selected) || []; } catch (_) {}
      const USE_GOAL = {studies: ['study', 'bagrut_psy'], training: ['job', 'fast_money'], driving: ['driving'], business: ['business'], housing: ['own_place'], wedding: ['marriage']};
      const mine = u => (USE_GOAL[u.id] || []).some(g => myGoals.includes(g));
      const ORDERED = USES.filter(mine).concat(USES.filter(u => !mine(u)));
      const cards = h('div', {class: 'dp-uses'}, ORDERED.map(u => {
        const [title, what] = he() ? u.he : u.en;
        const amt = h('input', {type: 'number', inputmode: 'numeric', min: '0', step: '100', class: 'dp-amt', placeholder: '₪', 'aria-label': tr('Amount for ', 'סכום ל') + title});
        amt.value = plan[u.id] || '';
        amt.addEventListener('input', () => { const v = Math.max(0, Math.round(Number(amt.value) || 0)); if (v) plan[u.id] = v; else delete plan[u.id]; store(); paintPlan(); });
        amt.addEventListener('click', ev => ev.stopPropagation());
        return h('div', {class: 'dp-use' + (P.depositGoal === u.id ? ' on' : '') + (mine(u) ? ' dp-mine-goal' : ''), role: 'button', tabindex: '0', onclick: () => { P.depositGoal = P.depositGoal === u.id ? '' : u.id; store(); paintCards(); },
          onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.currentTarget.click(); } }},
          illu(USE_ILLU[u.id], 40), h('b', {}, title), mine(u) ? h('span', {class: 'bn-badge bn-badge-goal'}, tr('Your goal', 'המטרה שלך')) : null, h('small', {}, what), amt);
      }));
      const paintCards = () => {
        const tiles = [...cards.children].filter(c => c !== detail);
        tiles.forEach((c, i) => c.classList.toggle('on', P.depositGoal === ORDERED[i].id));
        const u = USES.find(x => x.id === P.depositGoal);
        detail.replaceChildren();
        if (!u) { if (detail.parentNode === cards) cards.after(detail); return; }
        // open the details right under the tapped goal (full row) — no scrolling the page away from it
        const ti = ORDERED.indexOf(u), tile = tiles[ti];
        if (tile) { detail.style.gridColumn = '1 / -1'; tile.after(detail); }
        const [title, what, tip] = he() ? u.he : u.en;
        detail.append(h('section', {class: 'plus-card dp-detail'},
          h('div', {class: 'dp-detail-head'}, illu(USE_ILLU[u.id], 44), h('h3', {}, title)),
          h('p', {}, what), h('p', {class: 'plus-soft'}, tip),
          h('h4', {}, tr('How to request', 'איך מגישים')),
          h('ol', {class: 'plus-list'}, [tr('Log in to the personal area on the Division site.', 'נכנסים לאזור האישי באתר האגף.'), tr('Choose this use and see which documents are required.', 'בוחרים את המטרה ורואים אילו מסמכים נדרשים.'), tr('Upload the documents and submit.', 'מעלים את המסמכים ומגישים.'), tr('Track the status in the personal area.', 'עוקבים אחרי הסטטוס באזור האישי.')].map(x => h('li', {}, x))),
          h('div', {class: 'plus-row'}, ext(tr('Personal area', 'לאזור האישי'), pd.official_url || HACHVANA),
            btn(tr('Save as a step in My Journey', 'לשמור כצעד במסע שלי'), () => saveAction(tr('Deposit request: ', 'בקשת פיקדון: ') + title + (plan[u.id] ? ' (' + money(plan[u.id]) + ')' : ''), tip), 'plus-btn'))));
      };
      put(wrap, section(tr('The 6 approved uses, tap one, and plan amounts', '6 המטרות המאושרות, לוחצים על מטרה, ומתכננים סכומים'),
        note(tr('Type how much money you plan for each goal. It is only a plan on your phone, and no request is sent.', 'כותבים כמה כסף מתכננים לכל מטרה. זה רק תכנון בטלפון, ושום בקשה לא נשלחת.')),
        cards, planBox, h('div', {class: 'plus-row'}, shareBtn(tr('My deposit plan', 'התוכנית שלי לפיקדון'), () => USES.filter(u => Number(plan[u.id]) > 0).map(u => (he() ? u.he : u.en)[0] + ': ' + money(plan[u.id])).concat(total ? [tr('Estimated deposit: ≈ ', 'פיקדון משוער: ≈ ') + money(total)] : []).join('\n') || tr('No amounts planned yet', 'עוד לא תוכננו סכומים')))), detail);

      // 4. good to know (sorted, expandable)
      const fold = (title, ...kids) => h('details', {class: 'plus-card plus-right-fold dp-fold'}, h('summary', {class: 'plus-right-sum'}, h('span', {class: 'plus-right-title'}, title), h('span', {class: 'plus-right-chev', 'aria-hidden': 'true'})), h('div', {class: 'plus-right-body'}, ...kids));
      put(wrap, section(tr('Good to know', 'כדאי לדעת'),
        fold(tr('What is NOT allowed', 'מה אי אפשר'), h('ul', {class: 'plus-list'}, [tr('Rent is not one of the approved uses.', 'שכירות דירה היא לא אחת המטרות המאושרות.'), tr('A trip abroad is not an approved use.', 'טיול לחו"ל הוא לא מטרה מאושרת.'), tr('Use outside Israel is not possible.', 'אי אפשר לממש מחוץ לישראל.')].map(x => h('li', {}, x)))),
        fold(tr('Deposit or grant, what is the difference?', 'פיקדון או מענק, מה ההבדל?'), h('p', {}, tr('The discharge grant is paid to your bank and is yours for anything. The deposit is only for the 6 uses for 5 years; after that the balance goes to your bank.', 'מענק השחרור מועבר לבנק ומותר לכל דבר. הפיקדון רק ל-6 המטרות במשך 5 שנים; אחרי זה היתרה עוברת לבנק.'))),
        fold(tr('The amount looks wrong', 'הסכום נראה לא נכון'), h('p', {}, pd.appeal || tr('The Shaar LaAtid unit, WhatsApp 03-7374789 or atid@digital.idf.il.', 'מנהלת שער לעתיד, בוואטסאפ 03-7374789 או במייל atid@digital.idf.il.')), h('a', {class: 'plus-link', href: 'tel:03-7374789'}, tr('Call 03-7374789', 'חיוג ל-03-7374789'))),
        fold(tr('Changed bank account?', 'החלפת חשבון בנק?'), h('p', {}, tr('Update it in the personal area, so the balance after 5 years reaches the right account.', 'לעדכן באזור האישי, כדי שהיתרה אחרי 5 שנים תגיע לחשבון הנכון.'))),
        fold(tr('Who can help me plan?', 'מי יכול לעזור לתכנן?'), h('p', {}, tr('The Division for Discharged Soldiers (*5266, also WhatsApp) and the local youth centres offer free guidance.', 'האגף לחיילים משוחררים (*5266, יש גם וואטסאפ) ומרכזי הצעירים נותנים ליווי חינם.')))), verify());
      paintPlan(); paintCards();
      return wrap;
    }

    /* ================= GRANT PLANNER (your own split, no advice) ================= */
    function grantPlanner() {
      const wrap = h('div');
      const e = profileEstimate();
      P.grantPlan = P.grantPlan || {total: '', parts: {}};
      const G = P.grantPlan;
      if (!G.totalEdited && e && e.grant) G.total = Math.round(e.grant);
      const BUCKETS = [['cushion', tr('Safety cushion', 'כרית ביטחון')], ['trip', tr('Trip', 'טיול')], ['studies', tr('Studies', 'לימודים')], ['home', tr('Rent / home', 'שכירות / בית')], ['car', tr('Licence / car', 'רישיון / רכב')], ['other', tr('Other', 'אחר')]];
      const total = h('input', {type: 'number', min: '0', inputmode: 'numeric', value: G.total, 'aria-label': tr('Grant amount', 'סכום המענק')});
      const left = h('p', {class: 'plus-plan-left', 'aria-live': 'polite'});
      const fields = BUCKETS.map(([k, label]) => {
        const inp = h('input', {type: 'number', min: '0', inputmode: 'numeric', value: G.parts[k] || '', 'aria-label': label});
        inp.addEventListener('input', () => { G.parts[k] = Math.min(1000000, Math.max(0, Math.round(Number(inp.value) || 0))); store(); calc(); });
        return h('label', {class: 'plus-plan-field'}, h('span', {}, label), inp);
      });
      const bar = h('div', {class: 'gp-chart'});
      const GP_COL = {cushion: '#2f6f4f', trip: '#3b82c4', studies: '#7c5cbf', home: '#c27c2c', car: '#b3261e', other: '#6b7280'};
      function calc() {
        const used = Object.values(G.parts).reduce((a, b) => a + (Number(b) || 0), 0);
        const rest = (Number(G.total) || 0) - used;
        // visual split: each planned part + what's still unplanned
        const segs = BUCKETS.filter(([k]) => Number(G.parts[k]) > 0);
        const gTot = Number(G.total) || 0;
        bar.replaceChildren(segs.length ? donut(segs.map(([k, label]) => ({label, value: Number(G.parts[k]), color: GP_COL[k] || '#6b7280'})),
          {total: gTot, label: tr('How the grant splits', 'איך המענק מתחלק'), top: tr('Planned', 'תוכנן'), value: money(used), sub: gTot ? tr('of ' + money(gTot), 'מתוך ' + money(gTot)) : '', restLabel: tr('Not planned yet', 'עוד לא תוכנן')}) : '');
        bar.hidden = !segs.length;
        if (!(Number(G.total) > 0)) { left.textContent = tr('Enter the grant amount to plan it.', 'להזין את סכום המענק כדי לתכנן אותו.'); left.classList.remove('is-over'); return; }
        left.textContent = tr('Planned: ', 'תוכנן: ') + money(used) + ', ' + (rest >= 0 ? tr('Not yet planned: ', 'עוד לא תוכנן: ') + money(rest) : tr('Over by ', 'חריגה של ') + money(-rest));
        left.classList.toggle('is-over', rest < 0);
      }
      total.addEventListener('input', () => { G.total = total.value === '' ? '' : Math.min(1000000, Math.max(0, Math.round(Number(total.value) || 0))); G.totalEdited = !!total.value; store(); calc(); });
      // what the deposit can cover (so the free grant goes further) + a cushion sized from the person's own budget
      function grantAdvice() {
        let goals = []; try { goals = (window.TCProfile && window.TCProfile.get().goals.selected) || []; } catch (_) {}
        const viaDeposit = [['study', tr('studies', 'לימודים')], ['bagrut_psy', tr('bagrut / psychometric prep', 'בגרות / הכנה לפסיכומטרי')], ['driving', tr('driving lessons', 'שיעורי נהיגה')], ['business', tr('opening a business', 'פתיחת עסק')], ['marriage', tr('a wedding', 'חתונה')]]
          .filter(([g]) => goals.includes(g)).map(([, l]) => l);
        const BP = P.budgetPlan || {};
        const spend = ['rent', 'food', 'transport', 'bills', 'health', 'fun', 'misc'].reduce((a, k) => a + (Number(BP[k]) || 0), 0);
        const cushion = spend ? Math.round(spend * 2 / 100) * 100 : 0;
        const bits = [];
        if (viaDeposit.length) bits.push(h('p', {}, tr('Good to know: ' + viaDeposit.join(', ') + ' can be paid from your personal deposit (approved uses). Keep the grant for what the deposit can\'t cover — rent, a trip, a safety cushion.',
          'כדאי לדעת: ' + viaDeposit.join(', ') + ' אפשר לממן מהפיקדון האישי (מטרות מאושרות). את המענק כדאי לשמור למה שהפיקדון לא מכסה — שכירות, טיול, כרית ביטחון.')));
        if (cushion) bits.push(h('p', {}, tr('A common rule of thumb: a cushion of about two months of expenses — for you about ' + money(cushion) + '.', 'כלל אצבע נפוץ: כרית ביטחון של כחודשיים הוצאות — אצלך בערך ' + money(cushion) + '.'), ' ',
          btn(tr('Use it', 'להשתמש בזה'), () => { G.parts.cushion = cushion; store(); const f = fields[0] && fields[0].children && fields[0].children[1]; if (f) f.value = cushion; calc(); }, 'plus-link')));
        return bits.length ? h('div', {class: 'plus-card gp-advice'}, ...bits) : null;
      }
      put(wrap, section(tr('Plan your grant your way', 'לתכנן את המענק בדרך שלך'),
        note(tr('The grant is free money, you decide. Write how much you want for each thing. This is a planning aid, not financial advice.', gword('המענק הוא כסף חופשי, אתה מחליט. כתוב כמה תרצה לכל דבר. זה כלי תכנון, לא ייעוץ פיננסי.', 'המענק הוא כסף חופשי, את מחליטה. כתבי כמה תרצי לכל דבר. זה כלי תכנון, לא ייעוץ פיננסי.', 'המענק הוא כסף חופשי, וההחלטה שלך. אפשר לכתוב כמה לכל דבר. זה כלי תכנון, לא ייעוץ פיננסי.'))),
        h('label', {class: 'plus-plan-field plus-plan-total'}, h('span', {}, tr('Grant amount (₪)', 'סכום המענק (₪)')), total),
        e && e.grant ? note(tr('Pre-filled from your estimate. The exact amount is in your personal area.', 'מולא לפי ההערכה שלך. הסכום המדויק באזור האישי.')) : null,
        grantAdvice(),
        h('div', {class: 'plus-plan-grid'}, fields), bar, left,
        h('div', {class: 'plus-row'}, shareBtn(tr('My grant plan', 'התוכנית שלי למענק'), () => BUCKETS.filter(([k]) => G.parts[k]).map(([k, l]) => l + ': ' + money(G.parts[k])).join('\n')))));
      calc();
      return wrap;
    }

    /* ================= MONTHLY BUDGET PLANNER ================= */
    function budgetPlanner() {
      const wrap = h('div');
      const e = profileEstimate();
      if (!P.budgetPlan || typeof P.budgetPlan !== 'object') P.budgetPlan = {};
      const B = P.budgetPlan;
      // the grant is NOT added as income by itself (brief P2-4) — the person chooses to add it
      if (B.grantMonths == null) B.grantMonths = 12;
      const INCOME = [['work', tr('Pay from work', 'משכורת מעבודה')], ['other', tr('Other income', 'הכנסה נוספת')]];
      const EXP = [['rent', tr('Rent / home', 'שכירות / בית')], ['food', tr('Food', 'אוכל')], ['transport', tr('Transport', 'תחבורה')],
        ['bills', tr('Phone, internet, bills', 'טלפון, אינטרנט, חשבונות')], ['health', tr('Health fund / insurance', 'קופ״ח / ביטוח')],
        ['fun', tr('Going out, fun', 'בילויים, כיף')], ['misc', tr('Other', 'אחר')]];
      const grantMonthly = () => Math.round((Number(B.grantTotal) || 0) / Math.max(1, Number(B.grantMonths) || 1));
      const hero = h('div', {class: 'bud-hero'});
      const budChart = h('div', {class: 'bud-chart', 'aria-live': 'polite'});
      const BUD_COL = ['#2F7D5B', '#2F6FB3', '#C27C2C', '#6E56CF', '#B4493A', '#C2507F', '#6b7280', '#3A8F8F'];
      const helpBox = h('div', {'aria-live': 'polite'});
      const insightBox = h('div', {'aria-live': 'polite'});
      const goalOut = h('p', {class: 'plus-soft', 'aria-live': 'polite'});
      const gmOut = h('b', {class: 'bud-grant-out'});
      const num = (key, label) => {
        const inp = h('input', {type: 'number', min: '0', max: '10000000', step: 'any', inputmode: 'decimal', value: B[key] != null ? B[key] : '', 'aria-label': label});
        const why = h('small', {class: 'bud-field-err', 'aria-live': 'polite'});
        inp.addEventListener('input', () => {
          const v = Number(inp.value);
          why.textContent = inp.value === '' ? '' : (!isFinite(v) ? tr('Numbers only.', 'רק מספרים.') : v < 0 ? tr('An amount cannot be negative.', 'סכום לא יכול להיות שלילי.') : v > 10000000 ? tr('That is more than this planner handles (10,000,000 ₪).', 'הסכום גדול ממה שהמתכנן מטפל בו (10,000,000 ₪).') : '');
          if (why.textContent) return;                        // keep the last valid value; say why
          B[key] = inp.value === '' ? '' : v;                 // sums first, rounded once on display (brief P3-15)
          store(); paint();
        });
        return h('label', {class: 'bud-field'}, h('span', {}, label), inp, why);
      };
      function paint() {
        const gm = grantMonthly();
        gmOut.textContent = money(gm) + tr(' / month', ' לחודש');
        const income = INCOME.reduce((a, [k]) => a + (Number(B[k]) || 0), 0) + gm;
        const spend = EXP.reduce((a, [k]) => a + (Number(B[k]) || 0), 0);
        const bal = income - spend, savings = Number(B.savings) || 0;
        if (!income && !spend) {   // nothing typed yet: a neutral start, not a celebrated "+0" (brief P2-4)
          hero.className = 'bud-hero is-empty';
          hero.replaceChildren(h('p', {class: 'bud-hero-note'}, tr('Fill in income and expenses to see your monthly balance.', 'מלאו הכנסות והוצאות כדי לראות את המאזן החודשי.')));
          helpBox.replaceChildren(); insightBox.replaceChildren(); goalOut.textContent = ''; budChart.replaceChildren();
          return;
        }
        hero.className = 'bud-hero ' + (bal >= 0 ? 'is-plus' : 'is-minus');
        const lastTxt = bal < 0
          ? (savings > 0 ? tr('At this pace your savings last about ', 'בקצב הזה החיסכון מחזיק בערך ') + Math.max(0, Math.floor(savings / -bal)) + tr(' months.', ' חודשים.') : tr('Add your current savings below to see how long they would last.', 'הוסיפו למטה כמה חיסכון יש, כדי לראות לכמה זמן זה מחזיק.'))
          : tr('You are in surplus — your savings grow by about ', gword('אתה בעודף — החיסכון גדל בכ-', 'את בעודף — החיסכון גדל בכ-', 'יש עודף — החיסכון גדל בכ-')) + money(bal) + tr(' a month.', ' בחודש.');
        hero.replaceChildren(
          h('div', {class: 'bud-hero-top'}, h('span', {class: 'bud-hero-label'}, bal >= 0 ? tr('Monthly surplus', 'עודף חודשי') : tr('Monthly shortfall', 'גירעון חודשי')),
            h('strong', {class: 'bud-hero-num'}, (bal >= 0 ? '+' : '−') + money(Math.abs(bal)))),
          h('div', {class: 'bud-hero-split'}, h('span', {}, tr('In ', 'נכנס ') + money(income)), h('span', {class: 'bud-hero-dot'}, '•'), h('span', {}, tr('Out ', 'יוצא ') + money(spend))),
          h('p', {class: 'bud-hero-note'}, lastTxt));
        // where the money goes, as a donut (the biggest slice first)
        const expSegs = EXP.map(([k, l], i) => ({label: l, value: Number(B[k]) || 0, color: BUD_COL[i % BUD_COL.length]})).filter(x => x.value > 0).sort((x, y) => y.value - x.value);
        budChart.replaceChildren(expSegs.length ? h('section', {class: 'plus-card bud-chart-card'}, h('h3', {}, tr('Where the money goes each month', 'לאן הכסף הולך כל חודש')),
          donut(expSegs, {total: Math.max(spend, income), label: tr('Monthly expenses', 'ההוצאות החודשיות'), top: tr('Out each month', 'יוצא בחודש'), value: money(spend), sub: income ? tr('of ' + money(income) + ' in', 'מתוך ' + money(income) + ' שנכנס') : '', restLabel: income > spend ? tr('Left over', 'נשאר') : ''})) : '');
        // shortfall → concrete next steps: the biggest expense + money help that fits this person
        helpBox.replaceChildren();
        if (bal < 0 && spend > 0) {
          const top = EXP.map(([k, l]) => [l, Number(B[k]) || 0]).sort((x, y) => y[1] - x[1])[0];
          let help = [];
          try {
            const M = window.TCBenefits ? window.TCBenefits.match() : null;
            const want = {paamonim: 1, tax_refund: 2, preferred_work: 3, lone_extra: 4, ogen: 5, unemployment: 6, tax_credit_points: 7};
            help = M ? M.fits.concat(M.check).filter(x => want[x.item.id]).sort((x, y) => want[x.item.id] - want[y.item.id]).slice(0, 4) : [];
          } catch (_) {}
          helpBox.append(h('section', {class: 'plus-card bud-help'},
            h('h3', {}, tr('Closing the gap', 'איך סוגרים את הפער')),
            top && top[1] ? h('p', {}, tr('Your biggest expense is ', 'ההוצאה הגדולה שלך היא ') + top[0] + ' (' + money(top[1]) + tr('). Cutting it by 10% saves ', '). הורדה של 10% חוסכת ') + money(Math.round(top[1] * 0.1)) + tr(' a month.', ' בחודש.')) : null,
            help.length ? h('ul', {class: 'plus-contacts'}, help.map(x => h('li', {}, h('div', {}, h('strong', {}, bnL(x.item.title)), h('small', {}, bnL(x.item.reason))), x.item.source && x.item.source.url ? ext(tr('Details', 'פרטים'), x.item.source.url) : null))) : null));
        }
        // when the grant runs out: the month without it, and roughly when that happens
        insightBox.replaceChildren();
        const months = Number(B.grantMonths) || 0;
        if (gm > 0 && months > 0) {
          const noGrant = bal - gm, endDate = new Date(); endDate.setMonth(endDate.getMonth() + months);
          const endLbl = endDate.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'});
          insightBox.append(h('div', {class: 'plus-card ' + (noGrant < 0 ? 'gd-urgent' : 'plus-soft') + ' bud-after'},
            h('b', {}, tr('After the grant ends (≈ ' + endLbl + ')', 'אחרי שהמענק נגמר (≈ ' + endLbl + ')')),
            h('p', {}, noGrant >= 0
              ? tr('Your month still balances: ' + '+' + money(noGrant) + ' a month without the grant.', 'החודש עדיין מתאזן: ' + '+' + money(noGrant) + ' בחודש גם בלי המענק.')
              : tr('Without the grant you\'d be ' + money(-noGrant) + ' short each month. Worth planning now: more income, a cheaper expense, or spreading the grant over more months.', 'בלי המענק יחסרו ' + money(-noGrant) + ' בכל חודש. כדאי לתכנן כבר עכשיו: עוד הכנסה, הוצאה זולה יותר, או לפרוס את המענק על יותר חודשים.'))));
        }
        // savings goal: how much a month, and when at the current pace
        const ga = Number(B.goalAmount) || 0, gmo = Number(B.goalMonths) || 0;
        if (ga > 0) {
          const have = Number(B.savings) || 0, need = Math.max(0, ga - have);
          const perMonth = gmo > 0 ? Math.ceil(need / gmo) : 0;
          const pace = bal > 0 ? Math.ceil(need / bal) : null;
          goalOut.textContent = need === 0 ? tr('You already have it ✓', 'יש לך את זה כבר ✓') :
            (gmo > 0 ? tr('To get there in ' + gmo + ' months: about ' + money(perMonth) + ' a month. ', 'כדי להגיע בעוד ' + gmo + ' חודשים: בערך ' + money(perMonth) + ' בחודש. ') : '') +
            (pace != null ? tr('At your current surplus you\'d reach it in about ' + pace + ' months.', 'בעודף הנוכחי שלך תגיע ליעד בעוד כ-' + pace + ' חודשים.') : tr('Right now there\'s no monthly surplus to save from — the gap comes first.', 'כרגע אין עודף חודשי לחסוך ממנו — קודם סוגרים את הפער.'));
        } else goalOut.textContent = tr('A trip, a car, a cushion — type an amount and see the monthly saving.', 'טיול, רכב, כרית ביטחון — מקלידים סכום ורואים כמה לחסוך בחודש.');
      }
      const gTotal = h('input', {type: 'number', min: '0', inputmode: 'numeric', value: B.grantTotal != null ? B.grantTotal : '', 'aria-label': tr('Grant amount', 'סכום המענק')});
      gTotal.addEventListener('input', () => { B.grantTotal = gTotal.value === '' ? '' : Math.max(0, Math.round(Number(gTotal.value) || 0)); store(); paint(); });
      const gMonths = h('input', {type: 'number', min: '1', max: '60', inputmode: 'numeric', value: B.grantMonths, 'aria-label': tr('Over how many months', 'על כמה חודשים')});
      const gmWhy = h('small', {class: 'bud-field-err', 'aria-live': 'polite'});
      gMonths.addEventListener('input', () => { const v = Number(gMonths.value); gmWhy.textContent = gMonths.value !== '' && (!isFinite(v) || v < 1 || v > 60) ? tr('Between 1 and 60 months.', 'בין חודש אחד ל-60 חודשים.') : ''; if (gmWhy.textContent) return; B.grantMonths = gMonths.value === '' ? '' : Math.round(v); store(); paint(); });
      gTotal.addEventListener('input', () => { if (Number(gTotal.value) < 0) { gTotal.value = ''; toast(tr('An amount cannot be negative.', 'סכום לא יכול להיות שלילי.')); } });
      const addGrant = e && e.grant && !B.grantTotal ? btn(tr('Add the estimated grant (≈ ' + money(Math.round(e.grant)) + ') as income?', 'להוסיף את המענק המשוער (≈ ' + money(Math.round(e.grant)) + ') כהכנסה?'), () => { B.grantTotal = Math.round(e.grant); gTotal.value = B.grantTotal; store(); paint(); addGrant.remove(); }, 'plus-link') : null;
      put(wrap, section(tr('Monthly budget', 'תקציב חודשי'),
        note(tr('See whether your month balances. Saved only on this device — a planning aid, not financial advice.', 'לראות אם החודש מתאזן. נשמר רק במכשיר — כלי תכנון, לא ייעוץ פיננסי.')),
        hero, budChart,
        h('div', {class: 'bud-group'}, h('h3', {class: 'bud-h'}, tr('Money coming in each month', 'כמה כסף נכנס לך בחודש?')),
          h('div', {class: 'bud-grid'}, ...INCOME.map(([k, l]) => num(k, l))),
          h('div', {class: 'bud-grant'}, h('p', {class: 'bud-grant-lead'}, tr('Spread the grant across the months (free money you can use now):', 'רוצה לפרוס את מענק השחרור על כמה חודשים? כותבים את הסכום ועל כמה חודשים לחלק אותו (המענק הוא כסף חופשי, אפשר להשתמש בו עכשיו):')),
            h('div', {class: 'bud-grant-row'}, h('label', {class: 'bud-field'}, h('span', {}, tr('Grant amount (₪)', 'סכום המענק (₪)')), gTotal), h('span', {class: 'bud-div'}, '÷'), h('label', {class: 'bud-field'}, h('span', {}, tr('Over how many months', 'על כמה חודשים')), gMonths, gmWhy), h('span', {class: 'bud-eq'}, '='), gmOut), addGrant)),
        h('div', {class: 'bud-group'}, h('h3', {class: 'bud-h'}, tr('Money going out each month', 'כמה כסף יוצא לך בחודש? (בערך)')),
          h('div', {class: 'bud-grid'}, ...EXP.map(([k, l]) => num(k, l)))),
        h('div', {class: 'bud-group'}, h('h3', {class: 'bud-h'}, tr('How long will my money last?', 'לכמה זמן הכסף מחזיק?')),
          h('div', {class: 'bud-grid'}, num('savings', tr('Money I have now (savings)', 'כמה כסף יש לי עכשיו (חיסכון)')))),
        helpBox, insightBox,
        h('div', {class: 'bud-group'}, h('h3', {class: 'bud-h'}, tr('A savings goal', 'יעד חיסכון')),
          h('div', {class: 'bud-grid'}, num('goalAmount', tr('How much (₪)', 'כמה (₪)')), num('goalMonths', tr('In how many months', 'בעוד כמה חודשים'))), goalOut),
        h('div', {class: 'plus-row'},
          shareBtn(tr('My monthly budget', 'התקציב החודשי שלי'), () => INCOME.concat(EXP).filter(([k]) => B[k]).map(([k, l]) => l + ': ' + money(B[k])).join('\n')),
          btn(tr('Grant planner', 'מתכנן מענק'), () => showPage('grantplan'), 'plus-link'),
          btn(tr('Deposit planner', 'מתכנן פיקדון'), () => showPage('deposit'), 'plus-link'))));
      paint();
      return wrap;
    }

    /* ================= AFTER-DISCHARGE CHECKLIST ================= */
    const TODO = [
      ['bank', tr('Update bank details and address', 'לעדכן פרטי בנק וכתובת'), 'deadlines', {}],
      ['grant', tr('Check the grant arrived (within 60 days)', 'לבדוק שהמענק הגיע (עד 60 יום)'), 'deadlines', {}],
      ['ravkav', tr('Set the Rav-Kav profile for free travel', 'לעדכן פרופיל ברב-קו לנסיעות חינם'), null, {withinYears: 1}],
      ['arnona', tr('Ask for the arnona exemption (if you rent or own)', 'לבקש פטור מארנונה (לשוכרים או לבעלי דירה)'), 'letters', {living: ['rent', 'own'], withinYears: 0.34}],
      ['tax', tr('Give form 101 with the tax points to the employer', 'למסור למעסיק טופס 101 עם נקודות הזיכוי'), 'payslip', {goals: ['job'], nowStatus: ['work_full', 'work_part', 'work_preferred']}],
      ['deposit', tr('Look at the deposit in the personal area', 'להציץ בפיקדון באזור האישי'), 'deposit', {}],
      ['btl', tr('Check National Insurance status', 'לבדוק מצב בביטוח לאומי'), null, {}],
      ['health', tr('Make sure you are registered with a health fund', 'לוודא רישום בקופת חולים'), null, {}],
      ['reserves', tr('Check reserve-duty details', 'לבדוק פרטים על מילואים'), null, {reservist: true}],
      ['study', tr('Look at scholarships and preparatory programmes', 'לבדוק מלגות ומכינות'), 'scholarships', {goals: ['study', 'bagrut_psy']}],
      ['docs', tr('Back up the discharge certificate and documents', 'לגבות את תעודת השחרור והמסמכים'), null, {}],
      ['employment', tr('Register at the Employment Service (subsidised courses in the first year)', 'להירשם בשירות התעסוקה (קורסים מסובסדים בשנה הראשונה)'), null, {withinYears: 1, goals: ['job']}],
      ['counselling', tr('Book a free counselling meeting (MyVisit: Division district or youth centre)', 'לקבוע פגישת ייעוץ חינם (MyVisit: מחוז האגף או מרכז צעירים)'), 'contacts', {goals: ['unsure', 'study', 'job']}],
      ['bank5y', tr('Keep bank details updated — the deposit balance is paid after 5 years', 'לשמור פרטי בנק מעודכנים — יתרת הפיקדון עוברת אחרי 5 שנים'), 'deposit', {goals: ['money_order']}],
      ['personalarea', tr('Sign up to the Division personal area (about two weeks after discharge)', 'להירשם לאזור האישי באתר האגף (כשבועיים אחרי השחרור)'), 'deposit', {}],
      ['btl2m', tr('Not working after 2 months? Contact National Insurance so no debt builds up', 'לא עובד אחרי חודשיים? לפנות לביטוח לאומי כדי לא לצבור חוב'), null, {nowStatus: ['not_working', 'job_seeking']}],
      ['avchunet', tr('Try Avchunet — a free online career assessment', 'לנסות את אבחונט — אבחון תעסוקתי חינם אונליין'), null, {goals: ['job', 'study', 'unsure']}],
      ['reservetier', tr('In the reserves? Check your unit tier: 1111, ext. 4 then 1', 'במילואים? לברר את מדרג היחידה: 1111, שלוחה 4 ואז 1'), 'contacts', {reservist: true}],
      ['gruss1512', tr('Gruss Foundation: apply by 15.12.2026 (periphery, lone, Ethiopian, Haredi, minorities)', 'קרן גרוס: להגיש עד 15.12.2026 (פריפריה, בודדים, יוצאי אתיופיה, חרדים, מיעוטים)'), null, {withinYears: 5, goals: ['study']}],
      ['instsch', tr('Check your institution\'s own scholarships for fighters, reservists and lone soldiers', 'לבדוק מלגות של המוסד שלך ללוחמים, למשרתי מילואים ולבודדים'), null, {goals: ['study']}],
      ['citysch', tr('Check your municipality\'s student scholarship (often ₪10,000 for 140 hours)', 'לבדוק את מלגת הסטודנטים של העירייה (לרוב 10,000 ₪ תמורת 140 שעות)'), null, {goals: ['study']}],
      ['tripbtl', tr('Long trip abroad? File the NI multi-year form and set a standing order (₪266/month)', 'טיול ארוך בחו"ל? להגיש לביטוח לאומי טופס דין וחשבון רב-שנתי ולהסדיר הוראת קבע (266 ₪ לחודש)'), null, {goals: ['big_trip']}],
      ['modcourse', tr('Browse Division-funded vocational courses (self-payment from ₪250)', 'לעבור על הקורסים המקצועיים במימון האגף (השתתפות עצמית מ-250 ₪)'), null, {withinYears: 5, withinYearsExtended: 10, goals: ['job', 'fast_money']}],
      ['creditrep', tr('Order your free yearly credit-data report (*6194 or the personal area)', 'להזמין דוח נתוני אשראי שנתי חינם (6194* או האזור האישי)'), null, {goals: ['money_order', 'own_place']}],
      ['pension6', tr('New job? Check pension contributions start (day one if insured before, otherwise after 6 months)', 'עבודה חדשה? לוודא שההפרשות לפנסיה מתחילות (מהיום הראשון אם היית מבוטח, אחרת אחרי 6 חודשים)'), 'payslip', {goals: ['job'], nowStatus: ['work_full', 'work_part', 'work_preferred']}],
      ['young33', tr('When the free transport year ends — load the 18–26 profile (33% off monthly passes)', 'כשהשנה החינמית בתחבורה נגמרת — לטעון פרופיל 18–26 (33% הנחה על חופשי חודשי)'), null, {goals: ['job', 'study', 'money_order']}],
      ['taxlocal', tr('Living 12+ months in a qualifying locality? Give your employer form 101 + a residence certificate', 'גר 12+ חודשים ביישוב מזכה? למסור למעסיק טופס 101 + אישור תושבות'), null, {localityDependent: true, goals: ['money_order', 'job']}],
      ['leasecheck', tr('Renting? Check the deposit is within the legal cap (lower of 3 months or a third of the lease)', 'שוכרים דירה? לבדוק שהערובה בתקרה החוקית (הנמוך מ-3 חודשים או שליש מתקופת השכירות)'), null, {goals: ['own_place', 'study'], needs: ['housing']}],
      ['servicehurt', tr('Something from service still hurts (body or mind)? Look at recognition by the Rehabilitation Division — free help at *3757', 'משהו מהשירות עדיין כואב (גוף או נפש)? לבדוק הכרה באגף השיקום — סיוע חינם ב-3757*'), 'contacts', {goals: ['rest'], needs: ['mood', 'rights']}],
      ['havraa12', tr('12 months at the same job? Check recuperation pay appears on the payslip (5 days in year one)', '12 חודשים באותה עבודה? לבדוק שדמי ההבראה מופיעים בתלוש (5 ימים בשנה הראשונה)'), 'payslip', {goals: ['job'], nowStatus: ['work_full', 'work_part', 'work_preferred']}],
      ['miluimstudy', tr('Studying and serving in the reserves? Ask the dean of students about credit reduction, assignment exemptions and extensions (bring form 3010)', 'לומדים ומשרתים במילואים? לשאול בדיקנט על הפחתת נ"ז, פטור ממטלות והארכה (עם אישור 3010)'), null, {reservist: true, study: true, goals: ['study']}],
      ['aid3112', tr('Reservist student who did not yet request tuition aid for 2023-24 or 2024-25? The deadline is 31.12.2026', 'סטודנט/ית במילואים שעוד לא ביקש/ה סיוע בשכר לימוד על תשפ"ד או תשפ"ה? המועד האחרון הוא 31.12.2026'), null, {reservist: true, study: true, goals: ['study']}],
      ['milgo1612', tr('Mil-GO need-based grant (₪5,000–12,480, BA / mechina / practical engineers): register 16.12.2026–14.1.2027 at cua.org.il', 'מלגת מיל-GO לפי מצב כלכלי (5,000–12,480 ₪, תואר ראשון / מכינה / הנדסאים): להירשם 16.12.2026–14.1.2027 ב-cua.org.il'), 'scholarships', {needBased: true, study: true, goals: ['study']}],
      ['talk', tr('Remember: it is fine to ask for emotional help', 'לזכור: מותר לבקש עזרה רגשית'), 'contacts', {}]
    ];
    // the person's own list: drop grant/deposit items only when service is KNOWN to be under 12 months
    const SOFT_KEYS = ['goals', 'fields', 'needs', 'nowStatus', 'studyStage'];
    const todoElig = t => { const o = t[3] || {}, e = {}; Object.keys(o).forEach(k => { if (!SOFT_KEYS.includes(k)) e[k] = o[k]; }); return e; };
    function myTodo() {
      let d = null; try { d = window.TCProfile ? window.TCProfile.derived() : null; } catch (_) {}
      let list = TODO;
      if (d && d.grantEligibleByLength === false) list = list.filter(t => t[0] !== 'grant' && t[0] !== 'deposit');
      // round 3: drop only rows the engine marks "no" for this person ("talk" is always kept)
      return list.filter(t => t[0] === 'talk' || !Object.keys(todoElig(t)).length || ((EV({elig: todoElig(t)}) || {}).status !== 'no'));
    }
    function checklistPage() {
      const wrap = h('div');
      const TODO = myTodo();
      P.afterChecks = P.afterChecks || [];
      const ul = h('ul', {class: 'plus-check-list'});
      const bar = h('div', {class: 'plus-progress'}, h('div', {class: 'plus-progress-fill'}));
      const count = h('p', {class: 'plus-muted'});
      // a personal line naming the single most relevant unchecked item for this person
      const personalLine = (() => {
        let d = null; try { if (window.TCProfile) d = window.TCProfile.derived(); } catch (_) {}
        const done = P.afterChecks, has = id => TODO.some(t => t[0] === id);
        const pick = (id, he_, en) => (!done.includes(id) && has(id)) ? tr(en, he_) : null;
        let msg = null;
        if (d && d.maybe) {
          msg = (d.maybe.niExemption && pick('btl', 'אם אין לך עבודה כרגע — כדאי קודם לבדוק פטור מביטוח לאומי (חלון קצר).', 'Not working? check the National Insurance exemption first (short window).'))
            || (d.maybe.arnona && pick('arnona', 'הנחת הארנונה היא רק לחודשים הראשונים — כדאי להקדים.', 'The arnona discount is only for the first months — do it early.'))
            || (d.maybe.taxRefund && pick('tax', 'מסרת טופס 101? אם לא — ייתכן שמגיע לך החזר מס.', 'Gave form 101? if not, you may be owed a tax refund.'));
        }
        return msg;
      })();
      // each item's own due date, from the same personal dates as "My dates"
      const dueOf = (() => {
        const D = P.dischargeDate ? new Date(P.dischargeDate + 'T12:00:00') : (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null);
        if (!D || isNaN(D)) return () => null;
        let items = []; try { items = deadlineItems(D); } catch (_) {}
        // "look at the deposit" opens on day 14; form 101 is given when work starts (no fixed date)
        const MAP = {grant: 'grant', arnona: 'arnona', btl: 'btl', ravkav: 'transport', deposit: 'deposit-open'};
        return id => { const it = items.find(x => x.id === MAP[id]); return it ? it.date : null; };
      })();
      const dueTag = id => {
        const d = dueOf(id); if (!d) return null;
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const days = Math.round((d - today) / 864e5);
        const lbl = d.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', year: 'numeric'});
        const PAST = {grant: tr('not arrived? the Division *5266', 'לא הגיע? האגף ‎*5266'), btl: tr('still not working? check with National Insurance', 'עדיין בלי עבודה? כדאי לבדוק בביטוח לאומי'), arnona: tr('ask the local authority anyway', 'שווה לשאול ברשות המקומית בכל זאת'), deposit: tr('open in the personal area', 'פתוח באזור האישי'), ravkav: tr('the free-travel period ended', 'תקופת הנסיעות החינם הסתיימה')};
        const word = days === 1 ? tr('in 1 day', 'מחר') : tr('in ' + days + ' days', 'בעוד ' + days + ' ימים');
        return h('small', {class: 'chk-due' + (days >= 0 && days <= 30 ? ' is-soon' : days < 0 ? ' is-past' : '')},
          days < 0 ? tr('date passed (' + lbl + ')', 'המועד עבר (' + lbl + ')') + (PAST[id] ? ' · ' + PAST[id] : '')
            : days === 0 ? tr('today', 'היום')
            : days > 90 ? tr('later · by ' + lbl, 'בהמשך · עד ' + lbl)
            : tr('by ' + lbl + ' · ', 'עד ' + lbl + ' · ') + word);
      };
      let afterOrder = null;
      const paint = () => {
        // keep source order but float unchecked items up, so what's left is on top
        // the order is fixed when the list opens — ticking an item must not move it (that made the list jump under the finger)
        if (!afterOrder) afterOrder = TODO.map((t, i) => [t, i]).sort((a, b) => {
          const da = P.afterChecks.includes(a[0][0]) ? 1 : 0, db = P.afterChecks.includes(b[0][0]) ? 1 : 0;
          return (da - db) || (a[1] - b[1]);
        }).map(x => x[0]);
        const items = afterOrder;
        // grouped by time (brief P2-8): overdue · now · later · done — the group is decided when the list opens
        const today0 = new Date(); today0.setHours(0, 0, 0, 0);
        if (!paint.groupOf) {
          paint.groupOf = {};
          items.forEach(([id]) => {
            if (P.afterChecks.includes(id)) { paint.groupOf[id] = 'done'; return; }
            const d = dueOf(id), days = d ? Math.round((d - today0) / 864e5) : null;
            paint.groupOf[id] = days === null ? 'now' : days < 0 ? 'late' : days > 90 ? 'later' : 'now';
          });
        }
        const GROUPS = [['late', tr('Date passed — what to do now', 'המועד עבר — מה עושים עכשיו')], ['now', tr('Now', 'עכשיו')], ['later', tr('Later on', 'בהמשך')], ['done', tr('Done', 'בוצע')]];
        const row = ([id, label, goto]) => {
          const done = P.afterChecks.includes(id);
          const cb = h('input', {type: 'checkbox', checked: done || undefined, 'aria-label': label});
          cb.addEventListener('change', () => { P.afterChecks = cb.checked ? [...new Set([...P.afterChecks, id])] : P.afterChecks.filter(x => x !== id); store(); paint(); });
          return h('li', {class: done ? 'is-done' : ''}, h('label', {}, cb, h('span', {}, label, done ? null : dueTag(id))), goto ? btn(tr('Open', 'לפתוח'), () => showPage(goto), 'plus-link') : null);
        };
        ul.replaceChildren(...GROUPS.flatMap(([g, title]) => {
          const list = items.filter(([id]) => (paint.groupOf[id] || 'now') === g);
          return list.length ? [h('li', {class: 'chk-group chk-group-' + g, role: 'presentation'}, h('h3', {}, title)), ...list.map(row)] : [];
        }));
        const n = P.afterChecks.filter(x => TODO.some(t => t[0] === x)).length;
        bar.firstChild.style.setProperty('--p', n / TODO.length);
        count.textContent = tr(n + ' of ' + TODO.length + ' done', n + ' מתוך ' + TODO.length + ' בוצעו');
      };
      put(wrap, section(tr('After discharge, one list', 'אחרי השחרור, רשימה אחת'),
        personalLine ? h('p', {class: 'plus-pill gd-reflect'}, personalLine) : null, bar, count, ul,
        h('div', {class: 'plus-row'}, shareBtn(tr('My after-discharge list', 'הרשימה שלי אחרי השחרור'), () => TODO.map(([id, l]) => (P.afterChecks.includes(id) ? '✓ ' : '○ ') + l).join('\n')))));
      paint();
      return wrap;
    }

    // round-3: one engine for every catalog (benefits-registry.js → TCBenefits.evaluate)
    const EV = rec => { try { return window.TCBenefits && window.TCBenefits.evaluate ? window.TCBenefits.evaluate(rec) : null; } catch (_) { return null; } };
    // why something fits, in plain words (owner, Dec 2026: "לפי: חלון מורחב" was not understandable)
    const NOTE_LABEL = {serviceType: tr('Your type of service qualifies for it', 'סוג השירות שלך מזכה בזה'), certificate: tr('Your discharge certificate qualifies for it', 'תעודת השחרור שלך מזכה בזה'),
      groups: tr('It is meant for a situation you marked (like lone soldier or new immigrant)', 'זה מיועד למצב שסימנת (כמו בודד/ה או עולה)'), periphery: tr('Your town is in a national-priority area', 'היישוב שלך באזור עדיפות לאומית'),
      reservist: tr('You serve in the reserves', 'את/ה משרת/ת במילואים'), window: tr('You are still within the time it can be used', 'עוד לא עבר הזמן שבו אפשר לממש את זה'),
      window_extended: tr('It can be used up to 10 years after discharge', 'אפשר לממש את זה עד 10 שנים אחרי השחרור'), living: tr('It fits where you live now', 'זה מתאים למצב המגורים שלך'),
      region: tr('It fits the area you live in', 'זה מתאים לאזור שבו את/ה גר/ה'), locality: tr('It fits your town', 'זה מתאים ליישוב שלך'), maybe: tr('From what you told us, it may fit', 'לפי מה שסיפרת, ייתכן שזה מתאים'),
      anyOf: tr('One of its conditions fits you', 'אחד התנאים מתקיים אצלך'), after_discharge: tr('It is relevant after discharge', 'זה רלוונטי אחרי השחרור')};
    const noteText = notes => (notes || []).map(n => NOTE_LABEL[n]).filter(Boolean);
    // "worth checking" because of a detail the app does not have (catalog v5 §ב.5, check_<reason>)
    const CHECK_LABEL = {unit: tr('unit', 'יחידה'), firstgen: tr('first generation', 'דור ראשון'), bereaved: tr('bereaved family', 'משפחה שכולה'),
      institution: tr('institution', 'מוסד'), age: tr('age', 'גיל'), social: tr('social-economic situation', 'מצב חברתי-כלכלי'),
      window: tr('time window', 'חלון זמן'), terms: tr('an extra condition', 'תנאי נוסף')};
    // short goal names for filter chips (same wording as the guided plan's goal list)
    const GOAL_CHIP = {study: tr('Study', 'ללמוד'), job: tr('Find good work', 'למצוא עבודה טובה'), fast_money: tr('Grant-earning work', 'עבודה שמזכה במענק'),
      big_trip: tr('A big trip abroad', 'טיול גדול בחו"ל'), business: tr('Open a business', 'לפתוח עסק'), driving: tr('A driving licence', 'רישיון נהיגה'),
      own_place: tr('A place of my own', 'דירה משלי'), bagrut_psy: tr('Bagrut / psychometric', 'בגרויות / פסיכומטרי'), marriage: tr('A wedding / building a home', 'חתונה / לבנות בית'),
      money_order: tr('Sort my money out', 'לסדר את הכסף'), rest: tr('Rest and reset first', 'לנוח ולהתאפס קודם'), unsure: tr('Not sure yet', 'עוד לא יודע/ת')};
    // ---- sharper matching: which missing answers keep the most items at "worth checking" (Dec 2026) ----
    // Only counts real gaps (an empty answer), never a choice the person made ("prefer not to say" stays respected).
    const GAP = {
      status: [tr('Service status', 'מצב השירות'), (p, d) => !d.mode],
      service: [tr('Type of service', 'סוג השירות'), p => !p.service.type],
      certificate: [tr('Discharge certificate', 'תעודת השחרור'), p => !p.service.certificate || p.service.certificate === 'unknown'],
      date: [tr('Discharge date', 'תאריך השחרור'), (p, d) => d.mode !== 'pre' && d.monthsSinceDischarge == null],
      groups: [tr('Groups (lone soldier, oleh…)', 'קבוצות (בודד, עולה…)'), p => !Object.keys(p.groups || {}).some(k => k !== 'woundedRecognized' && p.groups[k] === true)],
      home: [tr('Locality (from the list)', 'יישוב מגורים (מהרשימה)'), p => p.home.priorityArea == null || !p.home.region],
      reserve: [tr('Reserve duty', 'מילואים'), p => !p.reserve.status || (/^yes/.test(p.reserve.status) && (!p.reserve.daysSinceOct23 || p.reserve.daysSinceOct23 === 'unknown'))],
      living: [tr('Housing', 'מגורים'), p => !p.living.type]
    };
    const ELIG_GAP = {mode: 'status', serviceType: 'service', certificate: 'certificate', withinYears: 'date', groups: 'groups', periphery: 'home', region: 'home', localities: 'home', reservist: 'reserve', living: 'living'};
    const eligGaps = (el, out) => { Object.keys(el || {}).forEach(k => { if (k === 'anyOf') (el.anyOf || []).forEach(b => eligGaps(b, out)); else if (ELIG_GAP[k]) out.add(ELIG_GAP[k]); }); return out; };
    // rows: records with elig whose status is "check"; returns [[gapId, label, count], …] most useful first
    function profileGaps(rows) {
      let p = null, d = {}; try { p = window.TCProfile && window.TCProfile.get(); d = (window.TCProfile && window.TCProfile.derived()) || {}; } catch (_) {}
      if (!p) return [];
      const n = {};
      rows.forEach((e, i) => eligGaps(e.elig, new Set()).forEach(g => { if (GAP[g] && GAP[g][1](p, d)) (n[g] = n[g] || new Set()).add(i); }));
      return Object.keys(n).map(g => [g, GAP[g][0], n[g].size, n[g]]).sort((a, b) => b[2] - a[2]);
    }
    function gapsCard(rows, what) {
      const g = profileGaps(rows).slice(0, 3); if (!g.length) return null;
      const total = new Set([].concat(...g.map(x => [...x[3]]))).size; // each item counted once
      return h('section', {class: 'plus-card bn-gaps'},
        h('h2', {}, tr('Make your match sharper', 'לדייק את ההתאמה')),
        h('p', {class: 'plus-muted'}, tr('Some ' + what + ' are still marked "worth checking" because a detail about you is missing. To find out if they fit, answer these questions:', 'חלק מה' + what + ' עדיין מסומנות "כדאי לבדוק", כי חסר לנו פרט עליך. כדי לדעת אם הן מתאימות לך, אפשר לענות על השאלות האלה:')),
        h('div', {class: 'bn-gap-list'}, ...g.map(x => h('span', {class: 'bn-gap'}, x[1] + ' · ' + x[2]))),
        btn(tr('Complete my details', 'להשלים את הפרטים'), () => showPage('onboarding'), 'plus-btn primary'),
        h('p', {class: 'plus-muted bn-gap-note'}, tr('Up to ' + total + ' of them will get a clear answer: fits or does not fit. Your answers stay on your phone.', 'עד ' + total + ' מהן יקבלו תשובה ברורה, מתאים או לא מתאים. התשובות נשארות בטלפון שלך.')));
    }
    const checkText = notes => { const r = (notes || []).filter(n => /^check_/.test(n)).map(n => CHECK_LABEL[n.slice(6)]).filter(Boolean); return r.length ? tr('Depends on a detail we don\'t have: ', 'תלוי בפרט שאין לנו: ') + r.join(', ') : ''; };

    /* ================= CONTACTS (verified 26 Nov 2026) ================= */
    const CONTACTS = [
      {group: 'rights', name: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים ומילואים'), tel: '*5266', note: tr('Rights, grant, deposit. WhatsApp too.', 'זכויות, מענק, פיקדון. יש גם וואטסאפ.'), url: HACHVANA, elig: {}, needs: ['rights', 'money', 'direction']},
      {group: 'rights', name: tr('National Insurance', 'ביטוח לאומי'), tel: '*6050', note: tr('Preferred work, unemployment, exemption.', 'עבודה מועדפת, אבטלה, פטור.'), url: 'https://www.btl.gov.il/', elig: {}, needs: ['rights', 'money']},
      {group: 'rights', name: tr('Shaar LaAtid unit (deposit / service appeals)', 'מנהלת שער לעתיד (ערעור על פיקדון או שירות)'), tel: '03-7374789', note: tr('WhatsApp, or atid@digital.idf.il', 'וואטסאפ, או atid@digital.idf.il'), elig: {}, needs: ['rights']},
      {group: 'rights', name: tr('Lone-soldier line at the Division', 'שלוחה לחיילים בודדים משוחררים'), tel: '*5266', note: tr('Extension 5. Sun–Thu 08:00–18:00.', 'שלוחה 5. א\'–ה\' 08:00–18:00.'), url: 'https://www.hachvana.mod.gov.il/ExtraBenefits/SingleSolders/Pages/ContactUsSingleSoldiers.aspx', elig: {groups: ['lone']}, needs: ['rights', 'lonely']},
      {group: 'rights', name: tr('Tax Authority information centre', 'מרכז המידע של רשות המסים'), tel: '*4954', note: tr('Tax credit points, Form 101, tax refund. Also 02-5656400.', 'נקודות זיכוי, טופס 101, החזר מס. גם 02-5656400.'), url: 'https://www.gov.il/BlobFolder/guide/guide-to-discharged-soldier/he/Guides_misim-alon-2026-toda-lahyal.pdf', elig: {}, needs: ['rights', 'money']},
      {group: 'rights', name: tr('National-Civic Service Authority — public inquiries', 'הרשות לשירות לאומי-אזרחי — פניות ציבור'), tel: '02-5411519', note: tr('Sun–Thu, phone or WhatsApp text.', 'א\'–ה\', בטלפון או בהודעת וואטסאפ.'), url: 'https://www.ncs.gov.il/faq/', elig: {serviceType: ['national', 'civ_mid', 'civ_split']}, needs: ['rights']},
      {group: 'rights', name: tr('IDF reserves hotline (tier questions)', 'מוקד המילואים (בירור מדרג)'), tel: '1111', note: tr('Extension 4, then 1.', 'שלוחה 4 ואז שלוחה 1.'), url: 'https://www.miluim.idf.il/articles-list/%D7%9E%D7%93%D7%99%D7%A0%D7%99%D7%95%D7%AA-2026/', elig: {reservist: true}, needs: ['rights']},
      {group: 'rights', name: tr('IDF hotline — discharge certificate', 'מוקד צה"ל — תעודת שחרור'), tel: '1111', note: tr('Extension 5, then 4. The certificate can also be issued in the IDF wallet app.', 'שלוחה 5 ואז 4. אפשר גם להנפיק תעודה באפליקציית הארנק הצה"לי.'), url: 'https://www.hachvana.mod.gov.il/ConsultationAndDirection/Pages/7steps.aspx', elig: {}, needs: ['rights']},
      {group: 'rights', name: tr('Gruss Foundation (scholarships)', 'קרן גרוס (מלגות)'), tel: '02-5617176', note: tr('Tashpaz registration 15.9–15.12.2026. Email gruss@gruss.org.il.', 'הרשמה לתשפ"ז 15.9–15.12.2026. מייל gruss@gruss.org.il.'), url: 'https://www.gruss.org.il/blank', elig: {withinYears: 5}, needs: ['money']},
      {group: 'rights', name: tr('Reserves legal-representation requests', 'בקשות לייצוג משפטי למשרתי מילואים'), tel: '1111', note: tr('Extension 4. Form on the reserves site; answer usually within 7 working days.', 'שלוחה 4. טופס באתר המילואים; מענה בדרך כלל עד 7 ימי עבודה.'), url: 'https://www.miluim.idf.il/articles-list/%D7%99%D7%99%D7%A6%D7%95%D7%92-%D7%9E%D7%A9%D7%A4%D7%98%D7%99/', elig: {reservist: true}, needs: ['rights', 'job']},
      {group: 'rights', name: tr('Bank of Israel — public enquiries (banks and card companies)', 'בנק ישראל — פניות הציבור (בנקים וחברות אשראי)'), tel: '*9086', note: tr('Also 02-6552680, Sun–Thu 9:00–13:00. Complain to the bank first.', 'גם 02-6552680, א-ה 9:00–13:00. קודם מתלוננים בבנק עצמו.'), url: 'https://www.boi.org.il/information/public-enquiries-unit/', elig: {everyone: true}, needs: ['money', 'rights']},
      {group: 'rights', name: tr('Credit Data System — free yearly report', 'מערכת נתוני אשראי — דוח שנתי חינם'), tel: '*6194', note: tr('Sun–Thu 8:00–17:00, Fri 8:00–13:00. Hebrew, Arabic, English, Russian, Amharic.', 'א-ה 8:00–17:00, ו\' 8:00–13:00. עברית, ערבית, אנגלית, רוסית ואמהרית.'), url: 'https://www.creditdata.org.il/articles/customer-service/', elig: {everyone: true}, needs: ['money', 'rights']},
      {group: 'rights', name: tr('Ariel practical-engineering college (MOD tracks)', 'הנדסאים אריאל (מסלולי האגף)'), tel: '*2205', note: tr('WhatsApp 054-6002990. Building + site-manager and vehicle tracks.', 'וואטסאפ 054-6002990. מסלולי בניין + מנהל עבודה ורכב.'), url: 'https://www.hachvana.mod.gov.il/MainEducation/PracticalEngineer/Pages/PracticalEngineerTrainning.aspx', elig: {withinYears: 5, withinYearsExtended: 10}, needs: ['job', 'direction']},
      {group: 'support', name: tr('ERAN — emotional first aid', 'ער"ן, עזרה ראשונה נפשית'), tel: '1201', note: tr('24/7, anonymous.', '24/7, אנונימי.'), url: 'https://www.eran.org.il/', elig: {}, needs: ['mood', 'lonely']},
      {group: 'support', name: tr('NATAL — trauma helpline', 'נט"ל, קו סיוע לטראומה'), tel: '*3362', note: tr('Free helpline. Also 1-800-363-363.', 'קו סיוע חינמי. מספר נוסף: 1-800-363-363.'), url: 'https://www.natal.org.il/', elig: {}, needs: ['mood']},
      {group: 'support', name: tr('"Nefesh Achat", support line for veterans', '"נפש אחת", קו תמיכה ללוחמים ומשוחררים'), tel: '*8944', note: tr('24/7, by the Defense Ministry with NATAL.', '24/7, של משרד הביטחון בשיתוף נט"ל.'), elig: {}, needs: ['mood']},
      {group: 'support', name: tr('Rehabilitation Division, Ministry of Defense', 'אגף השיקום, משרד הביטחון'), tel: '', note: tr('For anyone injured in body or mind during service. Recognition request, incl. the fast track for post-trauma.', 'למי שנפגע בגוף או בנפש במהלך השירות. בקשת הכרה, כולל המסלול המהיר למתמודדים עם פוסט-טראומה.'), url: 'https://shikum.mod.gov.il/recognition/request/fast', elig: {}, needs: ['rights', 'mood']},
      {group: 'support', name: tr('SAHAR — online chat', 'סה"ר, צ\'אט תמיכה ברשת'), tel: '', note: tr('Anonymous written chat, 24/7.', 'צ\'אט כתוב ואנונימי, 24/7.'), url: 'https://sahar.org.il/', elig: {}, needs: ['mood', 'lonely']},
      {group: 'support', name: tr('Amit program hotline', 'מוקד תוכנית עמית'), tel: '*5261', note: tr('Free treatments and activities for eligible veterans and reservists.', 'טיפולים ופעילויות בחינם למשוחררים ומילואימניקים זכאים.'), url: 'https://www.hachvana.mod.gov.il/ConsultationAndDirection/Pages/amit-program.aspx', elig: {certificate: ['gold', 'silver_combat', 'silver']}, needs: ['mood', 'direction']},
      {group: 'support', name: tr('Lone Soldier 24/7 hotline (Nefesh B\'Nefesh)', 'קו 24/7 לחיילים בודדים (נפש בנפש)'), tel: '*6563', note: tr('24/7, in Israel.', '24/7, בישראל.'), url: 'https://www.nbn.org.il/', elig: {groups: ['lone']}, needs: ['lonely', 'mood', 'rights']},
      {group: 'support', name: tr('MOD Rehabilitation Division call centre', 'מוקד אגף השיקום, משרד הביטחון'), tel: '*8150', note: tr('Also 03-7776777. Sun–Thu 8:00–18:00. Recognition, medical boards, clinic, welfare.', 'גם 03-7776777. א-ה 8:00–18:00. הכרה, ועדות רפואיות, מרפאה ורווחה.'), url: 'https://shikum.mod.gov.il/ContactUs/call-center', elig: {everyone: true}, needs: ['rights', 'mood']},
      {group: 'support', name: tr('"Bidayim Tovot" — free help with a disability-recognition claim', '"בידיים טובות" — סיוע חינם בהגשת בקשה להכרה'), tel: '*3757', note: tr('Sun–Thu 8:00–17:00. Also prepares you for medical boards.', 'א-ה 8:00–17:00. גם הכנה לוועדות הרפואיות.'), url: 'https://shikum.mod.gov.il/ContactUs/call-center', elig: {everyone: true}, needs: ['rights', 'mood']},
      {group: 'emergency', name: tr('Magen David Adom', 'מד"א'), tel: '101', elig: {}, needs: []},
      {group: 'emergency', name: tr('Police', 'משטרה'), tel: '100', elig: {}, needs: []}
    ];
    const PLACES = [
      [tr('Youth centre (Merkaz Tzeirim)', 'מרכז צעירים'), 'מרכז צעירים'],
      [tr('National Insurance branch', 'סניף ביטוח לאומי'), 'סניף ביטוח לאומי'],
      [tr('Employment Service office', 'לשכת שירות התעסוקה'), 'לשכת שירות התעסוקה'],
      [tr('Division district office', 'מחוז האגף לחיילים משוחררים'), 'האגף לחיילים משוחררים משרד הביטחון']
    ];
    function vcf() {
      return CONTACTS.filter(c => c.tel).map(c => ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + c.name, 'ORG:Momentum Companion', 'TEL;TYPE=VOICE:' + c.tel, c.url ? 'URL:' + c.url : '', 'END:VCARD'].filter(Boolean).join('\r\n')).join('\r\n');
    }
    function contacts() {
      const wrap = h('div');
      const groups = [['support', tr('Emotional support', 'תמיכה רגשית')], ['rights', tr('Rights and money', 'זכויות וכסף')], ['emergency', tr('Emergency', 'חירום')]];
      // the person's own numbers (counsellor, employer, fund coordinator…) — on device only
      P.myContacts = Array.isArray(P.myContacts) ? P.myContacts : [];
      const mineBox = h('div');
      const paintMine = () => {
        const nm = h('input', {type: 'text', maxlength: '40', placeholder: tr('Who (e.g. youth-centre counsellor)', 'מי (למשל: רכזת במרכז הצעירים)'), 'aria-label': tr('Name', 'שם')});
        const ph = h('input', {type: 'tel', maxlength: '20', inputmode: 'tel', dir: 'ltr', placeholder: '05X-XXXXXXX', 'aria-label': tr('Phone', 'טלפון')});
        const msg = h('small', {class: 'plus-muted', 'aria-live': 'polite'});
        mineBox.replaceChildren(section(tr('My personal numbers', 'המספרים האישיים שלי'),
          P.myContacts.length ? h('ul', {class: 'plus-contacts'}, P.myContacts.map((c, n) => h('li', {},
            h('div', {}, h('strong', {}, c.name)),
            h('div', {class: 'plus-row'}, h('a', {class: 'plus-btn primary plus-call', href: (window.TCSupport ? window.TCSupport.href(c.tel) : 'tel:' + c.tel.replace(/[^\d*#+]/g, ''))}, h('bdi', {dir: 'ltr'}, c.tel)),
              h('button', {type: 'button', class: 'plus-link', 'aria-label': tr('Remove ', 'להסיר את ') + c.name, onclick: () => { P.myContacts.splice(n, 1); store(); paintMine(); }}, '✕'))))) : note(tr('Add the people who help you — a counsellor, an employer, a fund coordinator. Saved only on this phone.', 'אפשר להוסיף את האנשים שעוזרים לך — רכזת, מעסיק, רכז מלגה. נשמר רק בטלפון הזה.')),
          h('div', {class: 'plus-row my-contact-add'}, nm, ph, btn(tr('Add', 'להוסיף'), () => {
            const name = nm.value.trim(), tel = ph.value.trim();
            if (!name || !/^[+\d][\d\s*#-]{2,19}$/.test(tel)) { msg.textContent = tr('Add a name and a phone number.', 'להוסיף שם ומספר טלפון.'); return; }
            P.myContacts.push({name: name.slice(0, 40), tel: tel.slice(0, 20)}); store(); paintMine();
          }, 'plus-btn')), msg));
      };
      paintMine();
      // catalog v5 §ט.3: lines that are "no" for this person move to "More lines" at the end; emergency is never filtered or sorted
      const conStatus = c => (c.group === 'emergency' || !c.elig) ? 'fit' : ((EV({elig: c.elig}) || {}).status || 'check');
      const myNeeds = (() => { try { return (window.TCProfile.get().needs.selected) || []; } catch (_) { return []; } })();
      const conScore = c => (c.needs || []).filter(n => myNeeds.includes(n)).length;
      const conRow = c => h('li', {},
        h('div', {}, h('strong', {}, c.name), c.note ? h('small', {}, c.note) : null),
        h('div', {class: 'plus-row'},
          c.tel ? h('a', Object.assign({class: 'plus-btn primary plus-call', href: (window.TCSupport ? window.TCSupport.href(c.tel) : 'tel:' + c.tel.replace(/[^\d*#+]/g, ''))}, c.group === 'support' ? {'data-no-track': ''} : {}), icon('phone', 'plus-inline-ico'), ' ', h('bdi', {dir: 'ltr'}, c.tel)) : null,
          c.url ? ext(c.tel ? tr('Site', 'אתר') : (/shikum/.test(c.url) ? tr('Open the page', 'לפתוח את העמוד') : tr('Open chat', 'לפתוח צ\'אט')), c.url) : null));
      groups.forEach(([g, title]) => {
        const rows = g === 'emergency' ? CONTACTS.filter(c => c.group === g)
          : CONTACTS.filter(c => c.group === g && conStatus(c) !== 'no').map((c, i) => [c, i]).sort((a, b) => (conScore(b[0]) - conScore(a[0])) || (a[1] - b[1])).map(x => x[0]);
        if (rows.length) wrap.append(section(title, h('ul', {class: 'plus-contacts'}, rows.map(conRow))));
      });
      const moreLines = CONTACTS.filter(c => c.group !== 'emergency' && conStatus(c) === 'no');
      wrap.append(mineBox);
      wrap.append(h('div', {class: 'plus-row'}, btn(tr('Save all numbers to my contacts', 'לשמור את כל המספרים באנשי הקשר'), () => download('momentum-contacts.vcf', 'text/vcard', vcf()), 'plus-btn')));
      // search near where the person actually lives (actual locality wins), if they told us — stays on device until they tap
      let town = ''; try { const hm = window.TCProfile && window.TCProfile.get().home; town = (hm && (hm.livesElsewhere && hm.actualLocality ? hm.actualLocality : hm.locality)) || ''; if (town && !he() && window.TC_LOCALITY_EN) town = window.TC_LOCALITY_EN(town); } catch (_) {}
      wrap.append(section(town ? tr('Find a place near me — ' + town, 'למצוא מקום קרוב אליי — ' + town) : tr('Find a place near me', 'למצוא מקום קרוב אליי'), h('ul', {class: 'plus-contacts'}, PLACES.map(([label, q0]) => { const q = town ? q0 + ' ' + town : q0; return h('li', {}, h('strong', {}, label),
        h('div', {class: 'plus-row'}, ext('Waze', 'https://waze.com/ul?q=' + encodeURIComponent(q)), ext(tr('Google Maps', 'גוגל מפות'), 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q)))); }))),
        note(tr('Maps open with a search; your location is used only by the maps app, not by us.', 'המפות נפתחות עם חיפוש. המיקום שלך משמש רק את אפליקציית המפות, לא אותנו.')));
      if (moreLines.length) wrap.append(h('details', {class: 'plus-card plus-more-lines'}, h('summary', {}, tr('More lines', 'עוד קווים') + ' · ' + moreLines.length), h('ul', {class: 'plus-contacts'}, moreLines.map(conRow))));
      wrap.append(verify());
      return wrap;
    }

    /* ================= SCHOLARSHIPS (checked 27 Nov 2026) =================
       Only an official page counts as a link. Anything not yet confirmed is shown as "To check" — never a Google search. */
    const CHECKED = '2026-11-27';
    const SCH = () => [
      {group: 'gov', kind: 'government', inst: null, degree: ['ba'], name: tr('Mimadim (Uniform to Studies)', 'ממדים ללימודים'), url: 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/UniformToStudies.aspx', src: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים'),
        desc: tr('Covers up to about 85% of tuition each year, topped up to about 100% in the final year. Since May 2026 it can be combined with Mil-GO.', 'מכסה עד כ-85% משכר הלימוד בכל שנה, ובשנה האחרונה השלמה לכ-100%. ממאי 2026 אפשר לשלב עם מיל-GO.'), who: tr('Combat soldiers with a gold-honour discharge; lone soldiers (honour discharge + lone-soldier recognition through end of service + full, proper service); new immigrants, minorities, families receiving family payments', 'לוחמים עם תעודת שחרור בכבוד-זהב; חיילים בודדים (שחרור בכבוד + הכרה כבודד עד תום השירות + שירות מלא ותקין); עולים, בני מיעוטים, מקבלי תשלומי משפחה'), when: tr('Once a year in the personal area (in 2026-27: opened 8 Nov 2026, deadline 31 Aug 2027)', 'פעם בשנה באזור האישי (תשפ"ז: נפתח 8.11.2026, אחרון 31.8.2027)'), elig: {maybe: 'mimadim', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'gov', kind: 'government', inst: null, degree: ['ba', 'mechina'], name: tr('Mil-GO (Council for Higher Education)', 'מיל-GO (המל"ג)'), url: 'https://che.org.il/scholarships/milgo/', src: tr('CHE / Ministry of Education', 'המל"ג / משרד החינוך'),
        desc: tr('Need-based study grant in four tiers: 5,000 / 7,500 / 10,000 / 12,480 ₪, for a bachelor degree or mechina.', 'מלגה לפי מצב סוציו-אקונומי בארבע מדרגות: 5,000 / 7,500 / 10,000 / 12,480 ₪, לתואר ראשון ולמכינות.'), who: tr('Bachelor, pre-academic mechina, and MAHAT-recognised practical-engineer or technician students, by socio-economic status', 'סטודנטים לתואר ראשון, למכינה קדם-אקדמית ולהנדסאים או טכנאים (מוסד ומסלול מוכרי מה"ט), לפי מצב סוציו-אקונומי'), when: tr('2026-27 late registration: 16 Dec 2026 10:00 – 14 Jan 2027 midnight at cua.org.il (per the Bar-Ilan scholarships page). 03-9298705', 'הרשמה מאוחרת לתשפ"ז: 16.12.26 בשעה 10:00 עד 14.1.27 בחצות באתר cua.org.il (לפי דף המלגות של בר-אילן). 03-9298705'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'gov', kind: 'government', inst: null, degree: ['cert'], name: tr('Practical-engineer & technician scholarship (90%)', 'מלגת לימודי טכנאים והנדסאים (90%)'), url: 'https://www.hachvana.mod.gov.il/MainEducation/PracticalEngineer/Pages/PracticalEngScholarship.aspx', src: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים'),
        desc: tr('Covers 90% of the tuition set by MAHAT for technician or practical-engineer studies at recognised technological colleges, once per study year. The rest can be paid from the deposit.', 'מימון 90% משכר הלימוד שקבע מה"ט ללימודי טכנאים או הנדסאים במכללות טכנולוגיות מוכרות, פעם אחת לכל שנת לימוד. את היתרה אפשר לשלם מהפיקדון.'), who: tr('Discharged soldiers and national-civic service graduates; lone soldiers and active reservists', 'משוחררים ומסיימי שירות לאומי-אזרחי; חיילים בודדים משוחררים ומשרתי מילואים פעילים'), when: tr('Eligibility is checked by the college at registration', 'בדיקת הזכאות נעשית במוסד הלימודים בזמן ההרשמה'), elig: {mode: ['post', 'keva'], study: true}, tags: {goals: ['study', 'job'], fields: ['engineering', 'tech_cs', 'trades'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'gov', kind: 'government', inst: null, degree: ['mechina'], name: tr('Mechina scholarship for lone soldiers', 'מלגת מכינה לחיילים בודדים'), url: 'https://www.hachvana.mod.gov.il/ExtraBenefits/SingleSolders/Pages/preparatory-lone-soldiers.aspx', src: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים'),
        desc: tr('Full mechina tuition plus an increased monthly living allowance, on top of the deposit.', 'מימון מלא של שכר הלימוד במכינה ודמי קיום חודשיים מוגדלים, בנוסף לפיקדון.'), who: tr('Discharged lone soldiers, up to 10 years from discharge', 'חיילים בודדים משוחררים, עד 10 שנים מהשחרור'), when: tr('Discharged from July 2021: register directly at the mechina; earlier: in the personal area', 'מי שהשתחרר מיולי 2021: נרשם ישירות במכינה; לפני כן: באזור האישי'), elig: {groups: ['lone'], withinYears: 10}, tags: {goals: ['study', 'bagrut_psy'], nowStatus: ['mechina'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'gov', kind: 'government', inst: null, degree: ['ba'], name: tr('Nachshonim for Teaching', 'נחשונים להוראה'), url: 'https://www.hachvana.mod.gov.il/MainEducation/Scholarship/Pages/Teaching.aspx', src: tr('Division / Ministry of Education / Bar-Ilan', 'האגף / משרד החינוך / בר-אילן'),
        desc: tr('BA + MA + teaching certificate in 3.5–4 years; most tuition covered by a scholarship and a conditional grant.', 'תואר ראשון ושני ותעודת הוראה ב-3.5–4 שנים; רוב שכר הלימוד במימון מלגה ומענק מותנה.'), who: tr('Veterans of command, instruction, officer or combat roles up to 5 years; active reservists and lone soldiers up to 10 years; 2-year national service up to 5 years', 'משוחררים מתפקידי פיקוד, הדרכה, קצונה ולוחמה עד 5 שנים; משרתי מילואים פעילים וחיילים בודדים עד 10 שנים; שירות לאומי של שנתיים עד 5 שנים'), when: tr('Registration for 2026-27 has closed', 'ההרשמה לתשפ"ז הסתיימה'), elig: {withinYears: 5, withinYearsExtended: 10, study: true}, tags: {goals: ['study'], fields: ['education'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'periphery', kind: 'government', inst: null, degree: ['ba'], name: tr('Yiud 44, studying in the periphery', 'ייעוד 44, לומדים בפריפריה'), url: 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/Perypheria44.aspx', src: tr('Kol Zchut (Division information)', 'כל זכות (מידע של האגף)'),
        desc: tr('Aid for studying at an institution located in a national-priority area (not by where you live). No volunteering.', 'סיוע ללימודים במוסד שנמצא באזור עדיפות לאומית (לא לפי מקום המגורים). בלי התנדבות.'), who: tr('Those studying at an institution in a priority area; reservists and lone soldiers get a 10-year window. A combat reservist who received full funding is not eligible.', 'מי שלומד במוסד באזור עדיפות לאומית; מילואים ובודדים בחלון של 10 שנים. מילואים לוחם שקיבל מימון מלא אינו זכאי.'), when: tr('Through the personal area after the institution reports', 'דרך האזור האישי, אחרי שהמוסד מדווח'), elig: {localityDependent: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'periphery', kind: 'government', inst: null, degree: ['ba'], name: tr('Yiud 45, periphery residents', 'ייעוד 45, תושבי פריפריה'), url: 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/Perypheria45.aspx', src: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים'),
        desc: tr('Full funding of the first year of a bachelor degree at the university tuition rate, up to ₪12,017 (Tashpav), paid into the deposit.', 'מימון מלא של שנת הלימודים הראשונה לתואר ראשון לפי שכר הלימוד האוניברסיטאי, עד 12,017 ₪ (תשפ"ו), לחשבון הפיקדון.'), who: tr('Discharged soldiers and national-service graduates whose address is in a national-priority locality on the Division list', 'משוחררים ומסיימי שירות לאומי שכתובתם ביישוב עדיפות לאומית מרשימת האגף'), when: tr('Tashpav registration closed 31 Oct 2026; documents until 31 Jan 2027', 'ההרשמה לתשפ"ו נסגרה ב-31.10.2026; מסמכים עד 31.1.2027'), elig: {maybe: 'periphery45', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'periphery', kind: 'government', inst: null, degree: ['ba'], name: tr('Yiud 46, mechina graduates from the periphery', 'ייעוד 46, בוגרי מכינה מהפריפריה'), url: 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/Perypheria46.aspx', src: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים'),
        desc: tr('Up to 50% of tuition, no more than 6,008.5 ₪ (Tashpav) for three years, paid into the deposit. Needs: completed required service, a fund-funded mechina started by the 4th year from discharge, and a registered address in a national-priority area for five of the six years before studies.', 'עד 50% משכר הלימוד, לא יותר מ-6,008.5 ₪ (תשפ"ו) לשלוש שנים, נכנס לפיקדון. תנאים: השלמת השירות הנדרש, מכינה במימון האגף שהתחילה עד השנה הרביעית מהשחרור, וכתובת רשומה באזור עדיפות לאומית בחמש מתוך שש השנים שלפני הלימודים.'), who: tr('Mechina graduates from a national-priority area', 'בוגרי מכינה מאזור עדיפות לאומית'), when: tr('Tashpav registration (3 Aug - 31 Oct 2026) has closed; documents until 31 Jan 2027', 'ההרשמה לתשפ"ו (3.8–31.10.2026) נסגרה; מסמכים עד 31.1.2027'), elig: {periphery: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: 'IMPACT! (FIDF)', url: 'https://fidfimpact.org/%D7%90%D7%95%D7%93%D7%95%D7%AA/', src: 'FIDF',
        desc: tr('A scholarship for each study year plus mentoring, with about 130 volunteer hours a year.', 'מלגה לכל שנת לימוד ועוד ליווי, עם כ-130 שעות התנדבות בשנה.'), who: tr('Combat and combat support, by socio-economic need', 'לוחמים ותומכי לחימה, לפי מצב סוציו-אקונומי'), when: tr('Usually 1 March – 31 May', 'בדרך כלל 1 במרץ – 31 במאי'), elig: {maybe: 'impact', serviceType: ['combat', 'support'], needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('HESEG Foundation', 'קרן הישג'), url: 'https://www.heseg.com', src: tr('HESEG', 'קרן הישג'),
        desc: tr('Tuition funding plus a monthly living stipend of ₪2,000 (per Tel-Hai and Ono scholarship pages) for the whole BA, in return for 130–150 volunteer hours a year and foundation events. Full-time BA at a CHE institution (not the Open University, mechina or practical engineering); at least 3 years of study ahead.', 'מימון שכר לימוד ודמי קיום של 2,000 ₪ לחודש (לפי דפי המלגות של תל-חי ואונו) לאורך התואר הראשון, תמורת 130–150 שעות התנדבות בשנה והשתתפות באירועי הקרן. תואר ראשון מלא במוסד מל"ג (לא האו"פ, לא מכינה ולא הנדסאים); אופק של 3 שנות לימוד לפחות.'), who: tr('Lone soldiers (not children of emissaries) recognised for at least half their service, full service (men 24 months, women 12), starting within 2 years of discharge (mechina/psychometric time not counted)', 'חיילים בודדים (לא בני שליחים) שהוכרו לפחות מחצית השירות, שירות מלא (בנים 24 חודשים, בנות 12), שמתחילים ללמוד תוך שנתיים מהשחרור (מכינה ופסיכומטרי לא נספרים)'), when: tr('Applications March–June (2026 round closed 30 Jun 2026; answers late Aug–early Sep). info@heseg.com / 03-7113100', 'הגשה מרץ–יוני (סבב 2026 נסגר 30.6.26; תשובות סוף אוגוסט–תחילת ספטמבר). info@heseg.com / 03-7113100'), elig: {groups: ['lone'], needsCheck: 'window', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba', 'cert'], name: tr('Gruss Foundation', 'קרן גרוס'), url: 'https://www.hachvana.mod.gov.il/MainEducation/Scholarship/Pages/Gruss.aspx', src: tr('Gruss Foundation', 'קרן גרוס'),
        desc: tr('Up to 10,000 ₪, from the second year, if at least 6,000 ₪ of the deposit was redeemed and you receive no government/Mimadim funding (unless that aid is up to 4,999 ₪). At least 12 study hours a week, within 5 years of discharge.', 'עד 10,000 ₪, מהשנה השנייה, אם מומשו לפחות 6,000 ₪ מהפיקדון ואין מימון ממשלתי/ממדים (אלא אם הסיוע עד 4,999 ₪). לפחות 12 שעות לימוד בשבוע, בתוך 5 שנים מהשחרור.'), who: tr('Lone soldiers, periphery, Ethiopian-Israelis, Haredim, minorities, within 5 years of discharge', 'בודדים, פריפריה, יוצאי אתיופיה, חרדים, בני מיעוטים, עד 5 שנים מהשחרור'), when: tr('For 2026-27: 15 Sep – 15 Dec 2026 (per a scholarship listing)', 'לתשפ"ז: 15.9.26 – 15.12.26 (לפי לוח מלגות)'), elig: {withinYears: 5, anyOf: [{periphery: true}, {groups: ['lone', 'ethiopian', 'haredi', 'minority']}], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma'], name: tr('Mifal HaPais scholarships', 'מלגות מפעל הפיס'), url: '', src: tr('Mifal HaPais — check its scholarships page', 'מפעל הפיס — לבדוק בעמוד המלגות שלהם'),   // the site failed TLS in the 1 Dec check
        desc: tr('Matching scholarships run through partner organisations and municipalities, usually with volunteering.', 'מלגות בשיתוף ארגונים ורשויות, בדרך כלל עם התנדבות.'), who: tr('Students at recognised institutions', 'סטודנטים במוסדות מוכרים'), when: tr('Changes', 'מועד משתנה'), elig: {study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('"Mashpi\'im BaLimudim" (Rothschild Foundation)', '"משפיעים בלימודים" (קרן רוטשילד)'), url: 'https://www.hachvana.mod.gov.il/MainEducation/HachvanaScholarship/Pages/mashpim.aspx', src: tr('Edmond de Rothschild Foundation, Yachad LeMa\'an HaHayal, the Division', 'קרן אדמונד דה רוטשילד, יחד למען החייל, האגף'), desc: tr('A ₪12,000 living stipend for 90 hours of social activity + 10 hours of training (two payments of ₪6,000). Those who also do 60+ reserve days in 2027 in a forward-designated unit get ₪6,000 more in January 2028 — up to ₪18,000 in total.', 'מלגת קיום של 12,000 ₪ תמורת 90 שעות עשייה חברתית ו-10 שעות הכשרה (שני תשלומים של 6,000 ₪). מי שמבצע בנוסף ב-2027 60+ ימי מילואים ביחידה בייעוד קדמי מקבל עוד 6,000 ₪ בינואר 2028 — עד 18,000 ₪ בסך הכול.'), who: tr('Combat and combat-support soldiers with a gold / gold-and-star / silver / silver-and-star badge, and special populations', 'לוחמים ותומכי לחימה עם תעודת זהב / זהב-וכוכב / כסף / כסף-וכוכב, ואוכלוסיות מיוחדות'), when: tr('3 Nov - 31 Dec 2026', '3.11.2026 – 31.12.2026'), elig: {maybe: 'mashpiim', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba'], name: tr('Atidim for Industry & High-Tech', 'עתידים לתעשייה ולהייטק'), url: 'https://atidim.org/program/taasya/', src: tr('Atidim (with the Ministry of Economy and the Division)', 'עמותת עתידים (עם משרד הכלכלה והאגף)'), desc: tr('For first-year students in engineering, computer science and the exact sciences, with a path into industry.', 'למתחילים שנה א\' בהנדסה, מדעי המחשב והמדעים המדויקים, עם שילוב בתעשייה.'), who: tr('Social/geographic periphery, with priority to lone soldiers, discharged soldiers and diverse populations', 'פריפריה חברתית/גיאוגרפית, עדיפות לבודדים, משוחררים ואוכלוסיות גיוון'), when: tr('Registration dates not published', 'מועדי הרשמה טרם פורסמו'), elig: {needsCheck: 'social', study: true}, tags: {goals: ['study'], fields: ['engineering', 'tech_cs'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba'], name: tr('"Hazanek LaAkademya" (Hazanek LeAtid)', '"הזנק לאקדמיה" (הזנק לעתיד)'), url: 'https://heznek.org/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/', src: tr('Hazanek LeAtid', 'עמותת הזנק לעתיד'), desc: tr('First and second year only (except medicine), at MALAG-recognized institutions, for the social/geographic periphery, diverse populations, war-affected and evacuees.', 'שנים א\' ו-ב\' בלבד (חוץ מרפואה), במוסדות שהמל"ג מכיר, לפריפריה החברתית/גיאוגרפית, אוכלוסיות מגוונות, נפגעי המלחמה ומפונים.'), who: tr('Students meeting the program terms', 'סטודנטים העומדים בתנאי התוכנית'), when: tr('1 Jun - 31 Dec 2026', '1.6.2026 – 31.12.2026'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba', 'ma'], name: tr('ISEF', 'אייסף'), url: 'https://www.isef.org.il', src: 'ISEF', desc: tr('Scholarship plus social-leadership activity for students facing financial difficulty.', 'מלגה בשילוב פעילות חברתית, לסטודנטים שמתמודדים עם קושי כלכלי.'), who: tr('Students from the social and geographic periphery, including new immigrants', 'סטודנטים מהפריפריה החברתית והגיאוגרפית, כולל עולים חדשים'), when: tr('For 5787 registration closed on 31 July 2026', 'לתשפ"ז ההרשמה נסגרה ב-31.7.2026'), elig: {needsCheck: 'social', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('Schulich Leaders', 'מנהיגי שוליך'), url: 'https://www.schulichleaders.co.il/', src: tr('Schulich Leaders', 'מנהיגי שוליך'),
        desc: tr('65 scholarships a year: ₪50,000 a year for a STEM bachelor degree at the Hebrew University, Tel Aviv, Ben-Gurion, Bar-Ilan or Tel-Hai; Technion entrepreneurship track ₪35,000 a year plus a tuition exemption.', '65 מלגות בשנה: 50,000 ₪ לשנה לתואר ראשון במדעים, טכנולוגיה, הנדסה או מתמטיקה בעברית, תל אביב, בן-גוריון, בר-אילן או תל-חי; בטכניון — מסלול יזמות, 35,000 ₪ לשנה ופטור משכר לימוד.'), who: tr('Admitted STEM students; criteria: achievement, leadership/volunteering, financial need', 'מי שהתקבל ללימודי STEM; קריטריונים: הישגים, מנהיגות/התנדבות, צורך כלכלי'), when: tr('Next registration: 1 Mar – 30 Jun 2027', 'ההרשמה הבאה: 1.3.2027 – 30.6.2027'), elig: {needBased: true, study: true}, tags: {goals: ['study'], fields: ['tech_cs', 'engineering', 'health'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('Rothschild Ambassadors', 'שגרירי רוטשילד'), url: 'https://www.hachvana.mod.gov.il/MainEducation/Scholarship/Pages/Rothchild.aspx', src: tr('Division for Discharged Soldiers', 'האגף לחיילים משוחררים'),
        desc: tr('₪20,000 annual scholarship with a leadership program: a weekly meeting, residential seminars and community work.', 'מלגה שנתית של 20,000 ₪ עם תוכנית מנהיגות: מפגש שבועי, סמינרים עם לינה ועשייה בקהילה.'), who: tr('Students starting a BA (or with 3 years left) at Tel-Hai, Braude, Tel Aviv-Yafo Academic College, the Hebrew University or SCE, by socio-economic thresholds', 'מתחילי תואר ראשון (או עם יתרה של 3 שנים) בתל-חי, בראודה, המכללה האקדמית תל אביב-יפו, האוניברסיטה העברית או סמי שמעון, לפי תנאי סף סוציו-אקונומיים'), when: tr('Dates on the Rothschild Ambassadors site', 'מועדים באתר שגרירי רוטשילד'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('Moshal Program', 'תוכנית מושל'), url: 'https://www.moshalprogram.org.il/candidates', src: tr('Moshal Program', 'תוכנית מושל'),
        desc: tr('Full tuition, a living stipend (₪27,000 in year 1), personal support, career advice and mentoring.', 'שכר לימוד מלא, דמי קיום (27,000 ₪ בשנה א\'), ליווי אישי, ייעוץ קריירה ומנטורינג.'), who: tr('First-generation BA students who struggle to pay, at supported institutions and fields', 'סטודנטים לתואר ראשון, דור ראשון להשכלה גבוהה, שמתקשים לממן — במוסדות ובתחומים שבתוכנית'), when: tr('Check the intake date on the program site', 'לבדוק את מועד הקבלה באתר התוכנית'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba'], name: tr('Kemach — Or Yosef scholarships', 'קרן קמ"ח — מלגות אור יוסף'), url: 'https://keren-kemach.org/', src: tr('Kemach Foundation', 'קרן קמ"ח'),
        desc: tr('Scholarships for vocational training and for academic studies, through the Or Yosef program.', 'מלגות להכשרה מקצועית ומלגות לאקדמיה, במסגרת תוכנית אור יוסף.'), who: tr('Graduates of Haredi society', 'בוגרי החברה החרדית'), when: tr('Dates on the Kemach site', 'מועדים באתר קרן קמ"ח'), elig: {groups: ['haredi'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('Batya Amir fund for discharged soldiers', 'קרן מלגות ע"ש בתיה עמיר ז"ל לחיילים משוחררים'), url: 'https://social-sciences.tau.ac.il/students/batyaamar', src: tr('TAU Faculty of Social Sciences', 'הפקולטה למדעי החברה, אוניברסיטת תל אביב'),
        desc: tr('Five scholarships of ₪3,000 a year for academic studies.', 'חמש מלגות בשנה, 3,000 ₪ כל אחת, ללימודים אקדמיים.'), who: tr('Discharged soldiers up to age 25, by financial need — conditions on the fund page', 'חיילים משוחררים עד גיל 25, לפי מצב כלכלי — התנאים בדף הקרן'), when: tr('Annual call — see the fund page', 'קול קורא שנתי — לפי דף הקרן'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma', 'cert'], name: tr('Yad LaBanim — study scholarship for members (bereaved siblings)', 'יד לבנים — מלגת לימודים לחברי הארגון (אחים שכולים)'), url: 'https://yadlabanim.org/%d7%9e%d7%9c%d7%92%d7%aa-%d7%9c%d7%99%d7%9e%d7%95%d7%93%d7%99%d7%9d-%d7%95%d7%9e%d7%a2%d7%a0%d7%a7-%d7%a0%d7%99%d7%a9%d7%95%d7%90%d7%99%d7%9f-%d7%9c%d7%97%d7%91%d7%a8%d7%99-%d7%94%d7%90%d7%a8%d7%92/', src: tr('Yad LaBanim', 'ארגון יד לבנים'),
        desc: tr('For BA, MA, PhD, certificate studies and career-change courses. Full terms, documents and the form are published when the window opens; subject to budget.', 'לתואר ראשון, שני, שלישי, לימודי תעודה וקורסי הסבה מקצועית. התנאים, המסמכים והטופס מתפרסמים עם פתיחת חלון ההגשה; כפוף לתקציב.'), who: tr('Members of Yad LaBanim (bereaved families)', 'חברי וחברות ארגון יד לבנים (משפחות שכולות)'), when: tr('When the submission window opens', 'עם פתיחת חלון ההגשה'), elig: {needsCheck: 'bereaved', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma', 'cert', 'mechina'], name: tr('Zahal Disabled Veterans Organization scholarship', 'מלגת ארגון נכי צה"ל'), url: 'https://www.pac.ac.il/nechi_zhal/', src: tr('Peres Academic Center (scholarship page)', 'המרכז האקדמי פרס (דף המלגה)'),
        desc: tr('Scholarship for IDF disabled veterans who are members of the organization.', 'מלגה לנכי צה"ל החברים בארגון.'), who: tr('Students who are IDF disabled veterans with permanent disability, members of the organization, without full MOD study funding', 'סטודנטים נכי צה"ל עם אחוזי נכות קבועים, חברי הארגון, שאינם מקבלים מימון לימודים מלא ממשרד הביטחון'), when: tr('Check the organization site', 'לבדוק באתר הארגון'), elig: {groups: ['wounded'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba', 'ma'], name: tr('Maccabim Foundation scholarships', 'מלגות קרן מכבים'), url: 'https://maccabim.org/', src: tr('Maccabim Foundation', 'קרן מכבים'),
        desc: tr('Applications go through the institutions, which received the exact terms; contact your institution to check eligibility.', 'ההגשה דרך מוסדות הלימוד, שקיבלו את תנאי הזכאות המדויקים; פונים למוסד הלימודים לבירור זכאות.'), who: tr('Students at participating institutions; priority to reservists, students hurt during the war and residents of evacuated localities', 'סטודנטים במוסדות המשתתפים; עדיפות למשרתי מילואים, לסטודנטים שנפגעו במלחמה ולתושבי יישובים מפונים'), when: tr('Through your institution', 'דרך מוסד הלימודים'), elig: {study: true, needsCheck: 'institution'}, tags: {goals: ['study'], fields: ['health', 'psych_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma'], name: tr('National Union of Israeli Students — "Beliba Choma" scholarship', 'התאחדות הסטודנטים — מלגאי/ת בתוכנית "בליבה חומה"'), url: 'https://www.nuis.co.il/scholarships/', src: tr('National Union of Israeli Students — scholarships page', 'התאחדות הסטודנטים והסטודנטיות בישראל — דף המלגות'),
        desc: tr('₪10,000 for 140 hours. The NUIS page lists more volunteer scholarships (₪7,000 / 120 h and others) with open or closed status.', '10,000 ₪ תמורת 140 שעות. בדף ההתאחדות יש עוד מלגות התנדבות (7,000 ₪ / 120 ש\' ועוד) עם סטטוס פתוח / סגור.'), who: tr('Students', 'סטודנטים/ות'), when: tr('Registration shown as open on 2 Dec 2026', 'הרישום מופיע כפתוח ב-2.12.2026'), elig: {study: true}, tags: {goals: ['study', 'fast_money'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma'], name: tr('NUIS — "Osim Tov" scholarship (working with those affected by the Swords of Iron war)', 'התאחדות הסטודנטים — "עו"סים טוב" (פעילות עם נפגעי חרבות ברזל)'), url: 'https://www.nuis.co.il/scholarships/', src: tr('National Union of Israeli Students — scholarships page', 'התאחדות הסטודנטים והסטודנטיות בישראל — דף המלגות'),
        desc: tr('₪7,500 for 100 hours; the population served is people affected by the Swords of Iron war.', '7,500 ₪ תמורת 100 שעות; אוכלוסיית היעד: נפגעי חרבות ברזל.'), who: tr('Students', 'סטודנטים/ות'), when: tr('Registration shown as open on 2 Dec 2026', 'הרישום מופיע כפתוח ב-2.12.2026'), elig: {study: true}, tags: {goals: ['study'], fields: ['psych_social', 'health'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma'], name: tr('Education for Excellence (E4E) — instructor scholarship', 'חינוך לפסגות — מלגת הדרכה (E4E)'), url: 'https://www.e4e.org.il/scholarships/', src: tr('Education for Excellence — scholarships page', 'עמותת חינוך לפסגות — דף המלגות'),
        desc: tr('130–140 hours a year teaching in the NGO centres, October–July, paid in two instalments; can continue all degree years; summer top-up possible. Amount not stated on the page.', '130–140 שעות בשנה של הדרכה במרכזי העמותה, אוקטובר–יולי, בשתי פעימות; אפשר לכל שנות התואר; אפשר תוספת בקיץ. הסכום לא מצוין בדף.'), who: tr('Students at a CHE-recognised institution with teaching / education experience', 'סטודנטים במוסד מוכר מל"ג עם ניסיון בהדרכה או בחינוך'), when: tr('Ongoing registration via the NGO page', 'הרשמה דרך דף העמותה'), elig: {study: true}, tags: {goals: ['study'], fields: ['education'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba'], name: tr('E4E — "Psagot Tech" scholarship for periphery tech and engineering students', 'חינוך לפסגות — מלגת "פסגות טק – השער לעתיד"'), url: 'https://www.e4e.org.il/scholarships/', src: tr('Education for Excellence — scholarships page', 'עמותת חינוך לפסגות — דף המלגות'),
        desc: tr('₪10,000 for 140 hours of mentoring and training in the NGO centres, plus personal support, practical training and a high-tech career track.', '10,000 ₪ תמורת 140 שעות חונכות והכשרה במרכזי העמותה, ועוד ליווי אישי, הכשרות מעשיות וציר קריירה להייטק.'), who: tr('Students from the periphery in technology and engineering', 'סטודנטים מהפריפריה במקצועות טכנולוגיים והנדסיים'), when: tr('Check the page for the current round', 'לבדוק בדף את הסבב הנוכחי'), elig: {periphery: true, study: true}, tags: {goals: ['study'], fields: ['tech_cs', 'engineering'], needs: ['money', 'job']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'corporate', inst: null, degree: ['ba'], name: tr('Bank Hapoalim "Poalim LeHatzlacha" fund (via E4E)', 'קרן "פועלים להצלחה" של בנק הפועלים (בחינוך לפסגות)'), url: 'https://www.e4e.org.il/scholarships/', src: tr('Education for Excellence — scholarships page', 'עמותת חינוך לפסגות — דף המלגות'),
        desc: tr('A scholarship for a group of 120 students with social awareness, in the social-geographic periphery, plus career support. Amount not stated on the page.', 'מלגה לנבחרת של 120 סטודנטים עם מודעות חברתית, בפריפריה החברתית-גיאוגרפית, וליווי קריירה. הסכום לא מצוין בדף.'), who: tr('Students from the social or geographic periphery', 'סטודנטים מהפריפריה החברתית או הגיאוגרפית'), when: tr('Registration closed on 2 Dec 2026 — check the next round', 'ההרשמה נסגרה (2.12.2026) — לבדוק את הסבב הבא'), elig: {anyOf: [{periphery: true}, {needsCheck: 'social'}], study: true}, tags: {goals: ['study', 'job'], needs: ['money', 'job']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'nonprofit', inst: null, degree: ['ba', 'ma'], name: tr('Hadar HaCarmel Students\' Village (Haifa) — live-in community scholarship', 'כפר הסטודנטים הדר הכרמל (חיפה) — מלגה למגורים ועשייה בשכונה'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page (external list)', 'האקדמית גורדון — דף המלגות (רשימה חיצונית)'),
        desc: tr('Annual scholarship of ₪12,500–21,500 for students who live in the Hadar neighbourhood and take part in its community activity.', 'מלגה שנתית של 12,500–21,500 ₪ לסטודנטים שגרים בשכונת הדר ופועלים בקהילה.'), who: tr('Students willing to live in Hadar, Haifa', 'סטודנטים שמוכנים לגור בהדר, חיפה'), when: tr('2026-27: closed 15 Aug 2026 — watch next year', 'תשפ"ז: נסגר 15.8.26 — לעקוב לשנה הבאה'), elig: {study: true, needsCheck: 'terms'}, tags: {goals: ['study', 'own_place'], needs: ['money', 'housing']}, checked: '2026-12-02'},
      {group: 'funds', kind: 'foundation', inst: null, degree: ['ba'], name: tr('HESEG — "Education for Leadership" scholarship (₪11,000)', 'קרן הישג — מלגת "חינוך למנהיגות" (11,000 ₪)'), url: 'https://www.heseg.com/scholarshipapplication', src: tr('HESEG Foundation — scholarship registration page', 'קרן הישג — דף ההרשמה למלגה'),
        desc: tr('₪11,000 towards one academic year of tuition for BA students who actively volunteer in an organisation, with a social-action background, from a family with limited means, and who want to lead change. Not for the Open University. Interview.', '11,000 ₪ השתתפות בשכר לימוד לשנה אקדמית לסטודנטים לתואר ראשון שמתנדבים בארגון, עם רקע בעשייה חברתית, ממשפחה מעוטת יכולת ועם רצון להוביל שינוי. לא לאוניברסיטה הפתוחה. ראיון אישי.'), who: tr('First- or second-year BA students (Oct 2026 start of year) — not limited to lone soldiers', 'סטודנטים בשנה א\' או ב\' (שנה"ל מאוקטובר 2026) — לא רק לבודדים'), when: tr('2026-27: closed 10 Aug 2026 — watch next year', 'תשפ"ז: נסגר 10.08.2026 — לעקוב לשנה הבאה'), elig: {study: true, needBased: true}, tags: {goals: ['study'], fields: ['education', 'psych_social', 'law_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: null, degree: ['ba', 'ma'], name: tr('Your institution', 'המוסד שבו תלמד'), url: '', src: '', desc: tr('Every university and college has scholarships for discharged and combat soldiers. Ask the Dean of Students.', 'בכל אוניברסיטה ומכללה יש מלגות למשוחררים וללוחמים. שואלים בדיקנאט הסטודנטים.'), who: tr('Everyone', 'כולם'), when: tr('Each institution sets its own dates', 'כל מוסד קובע מועדים'), elig: {study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'netanya', degree: ['ba'], name: tr('Netanya Academic College — service graduates', 'המכללה האקדמית נתניה — בוגרי שירות'), url: 'https://www.netanya.ac.il/%D7%9E%D7%9C%D7%92%D7%95%D7%AA/', src: tr('Netanya Academic College', 'המכללה האקדמית נתניה'),
        desc: tr('25% of tuition for each year of a 3+ year bachelor degree (19% on two-year tracks; 15% in health-systems management).', '25% משכר הלימוד לכל שנה בתואר ראשון של 3 שנים ומעלה (19% במסלולים דו-שנתיים; 15% בניהול מערכות בריאות).'), who: tr('Military or national service graduates, within 5 years of discharge, with at least one full service year', 'בוגרי שירות צבאי או לאומי, עד 5 שנים מהשחרור, עם שנת שירות מלאה לפחות'), when: tr('Ask the college advisers when registering', 'מידע אצל יועצי המכללה לקראת ההרשמה'), elig: {withinYears: 5, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'tau', degree: ['ba', 'ma'], name: tr('Tel Aviv University — financial aid (combat and reserve service count)', 'אוניברסיטת תל אביב — מלגת סיוע (שירות קרבי ומילואים נלקחים בחשבון)'), url: 'https://deanstudents.tau.ac.il/financial-aid-explanation', src: tr('TAU Dean of Students', 'דקאנט הסטודנטים, אוניברסיטת תל אביב'),
        desc: tr('Need-based aid; military and reserve service are taken into account. The page lists special scholarships for combat soldiers and for reservists serving over 20 days a year.', 'סיוע לפי מצב כלכלי; שירות צבאי ומילואים נלקחים בחשבון. בדף מצוינות מלגות מיוחדות לחיילים קרביים ולמשרתי מילואים מעל 20 יום בשנה.'), who: tr('TAU students, by family financial situation', 'סטודנטים באוניברסיטת תל אביב, לפי מצב כלכלי'), when: tr('Applications 1/7–30/9 (rounds: 31.7, 30.9, and a week after the year starts for new students); answers at the end of December', 'הגשה 1/7–30/9 (מועד א 31.7, מועד ב 30.9, מועד ג עד שבוע אחרי פתיחת השנה לסטודנטים חדשים); תשובות בסוף דצמבר'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'tau', degree: ['ba', 'ma'], name: tr('Tel Aviv University — Shon Carmeli scholarship for lone soldiers', 'אוניברסיטת תל אביב — מלגת שון כרמלי לחיילים בודדים'), url: 'https://deanstudents.tau.ac.il/scholarship-shon-carmeli', src: tr('TAU Dean of Students', 'דקאנט הסטודנטים, אוניברסיטת תל אביב'),
        desc: tr('A one-time study and living grant, in all fields.', 'מענק חד-פעמי ללימודים ולקיום, בכל התחומים.'), who: tr('BA and MA students at TAU who served as lone soldiers', 'סטודנטים לתואר ראשון ושני באוניברסיטת תל אביב ששירתו כחיילים בודדים'), when: tr('Call for applications — see the page', 'קול קורא — לפי הדף'), elig: {groups: ['lone'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'bgu', degree: ['ba'], name: tr('Ben-Gurion University — lone soldiers and orphans scholarship', 'אוניברסיטת בן-גוריון — מלגה לחיילים בודדים ויתומים'), url: 'https://www.bgu.ac.il/welcome/scholarship/scholarship-for-lone-soldiers-and-orphans/', src: tr('BGU Dean of Students', 'דיקנאט הסטודנטים, אוניברסיטת בן-גוריון'),
        desc: tr('Dean of Students scholarship for students recognised as lone soldiers, and for orphans of both parents.', 'מלגת דיקנאט לסטודנטים שהוכרו בצבא כחיילים בודדים, וליתומים משני הורים.'), who: tr('Recognised lone soldiers, discharged up to 5 years ago; orphans of both parents', 'חיילים בודדים מוכרים, עד 5 שנים מהשחרור; יתומים משני הורים'), when: tr('Apply with the dean scholarship form and the questionnaire', 'מגישים בקשה למלגת דיקן ואת השאלון'), elig: {anyOf: [{groups: ['lone'], withinYears: 5}, {groups: ['orphan']}], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'bgu', degree: ['ba'], name: tr('Ben-Gurion University — Gruss Foundation scholarship', 'אוניברסיטת בן-גוריון — מלגת קרן גרוס'), url: 'https://www.bgu.ac.il/welcome/scholarship/gross-foundation/', src: tr('BGU Dean of Students', 'דיקנאט הסטודנטים, אוניברסיטת בן-גוריון'),
        desc: tr('₪10,000 a year for 3 hours a week of community activity (80 hours a year).', '10,000 ₪ לשנה תמורת 3 שעות שבועיות לטובת הקהילה (80 שעות בשנה).'), who: tr('Discharged soldiers up to 5 years after regular service who used over ₪8,000 of the personal deposit', 'חיילים משוחררים עד 5 שנים מהשחרור משירות החובה, שניצלו מעל 8,000 ₪ מהפיקדון האישי'), when: tr('1.9.2026–4.11.2026 (subject to quota)', '1.9.2026–4.11.2026 (בכפוף למכסה)'), elig: {withinYears: 5, needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'haifa', degree: ['ba'], name: tr('University of Haifa — Ron Adler fund for combat-unit veterans', 'אוניברסיטת חיפה — הקרן ע"ש רון אדלר ליוצאי יחידות קרביות'), url: 'https://dekanat.haifa.ac.il/%D7%94%D7%99%D7%97%D7%99%D7%93%D7%94-%D7%9C%D7%9E%D7%9C%D7%92%D7%95%D7%AA/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%A1%D7%99%D7%95%D7%A2-%D7%9B%D7%9C%D7%9B%D7%9C%D7%99/%D7%94%D7%A7%D7%A8%D7%9F-%D7%A2%D7%A9-%D7%A8%D7%95%D7%9F-%D7%90%D7%93%D7%9C%D7%A8-%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%94%D7%95%D7%A7%D7%A8%D7%94-%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99/', src: tr('University of Haifa Dean of Students', 'דיקנאט הסטודנטים, אוניברסיטת חיפה'),
        desc: tr('Recognition scholarships up to basic tuition. Priority to Paratroopers veterans and to those in financial need.', 'מלגות הוקרה עד גובה שכר לימוד בסיסי. עדיפות לבוגרי הצנחנים ולמי שמצבו הכלכלי מצריך סיוע.'), who: tr('BA students after full, proper service in the Paratroopers or another fighting unit (fighter or combat support)', 'סטודנטים לתואר ראשון אחרי שירות מלא ותקין בצנחנים או ביחידה לוחמת אחרת (לוחם/תומך לחימה)'), when: tr('Apply through the Dean of Students aid request, plus a letter to the fund', 'מגישים דרך בקשת מלגת הסיוע של הדיקנאט, בתוספת מכתב פנייה לקרן'), elig: {serviceType: ['combat', 'support'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'haifa', degree: ['ba', 'ma'], name: tr('University of Haifa — scholarship for new students who served 80+ reserve days', 'אוניברסיטת חיפה — מלגה לסטודנטים חדשים ששירתו 80+ ימי מילואים'), url: 'https://dekanat.haifa.ac.il/2024/03/11/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%9E%D7%A9%D7%A8%D7%AA%D7%99-%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9D/', src: tr('University of Haifa Dean of Students', 'דיקנאט הסטודנטים, אוניברסיטת חיפה'),
        desc: tr('₪10,000 for a bachelor degree, ₪15,000 for a master degree, paid in semester B of Tashpaz. Number of awards is limited.', '10,000 ₪ לתואר ראשון, 15,000 ₪ לתואר שני, משולם בסמסטר ב תשפ"ז. מספר המלגות מוגבל.'), who: tr('Regular students starting a full programme in Tashpaz semester A, with at least 80 reserve days during Tashpav', 'סטודנטים מן המניין שמתחילים תוכנית מלאה בתשפ"ז סמסטר א, עם 80 ימי מילואים לפחות בשנת תשפ"ו'), when: tr('12.7.2026–14.9.2026', '12.7.2026–14.9.2026'), elig: {reservist: true, needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money'], studyStage: ['accepted', 'applied']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'telhai', degree: ['ba'], name: tr('Tel-Hai — Gruss Foundation scholarship', 'תל-חי — מלגות קרן גרוס'), url: 'https://www.telhai.ac.il/node/203', src: tr('Tel-Hai University in Kiryat Shmona', 'תל-חי, אוניברסיטת קריית שמונה בגליל'),
        desc: tr('Gruss scholarship programme at Tel-Hai.', 'תוכנית מלגות קרן גרוס בתל-חי.'), who: tr('Discharged soldiers up to 5 years after regular service, first generation in higher education, from periphery localities; BA in Social Sciences & Humanities or Education', 'חיילים משוחררים עד 5 שנים מהשחרור, דור ראשון להשכלה גבוהה, מיישובי הפריפריה; תואר ראשון בפקולטה לחברה ורוח או לחינוך והוראה'), when: tr('See the page', 'לפי הדף'), elig: {withinYears: 5, needsCheck: 'firstgen', study: true}, tags: {goals: ['study'], fields: ['psych_social', 'education', 'law_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'telhai', degree: ['ba', 'ma'], name: tr('Tel-Hai — reservist student grant', 'תל-חי — מענק לסטודנטים משרתי מילואים'), url: 'https://www.telhai.ac.il/node/6409', src: tr('Tel-Hai University in Kiryat Shmona', 'תל-חי, אוניברסיטת קריית שמונה בגליל'),
        desc: tr('₪5,000 grant, paid at the end of semester B after full tuition is settled. Periphery and Mimadim (first-year) scholarship holders get a ₪3,000 college grant plus a reservist top-up.', 'מענק 5,000 ₪, משולם בסוף סמסטר ב אחרי הסדרת שכר הלימוד. זכאי מלגות פריפריה וממדים (שנה ראשונה) מקבלים מענק מכללתי של 3,000 ₪ ותוספת למשרתי מילואים.'), who: tr('BA/MA students with at least 30 reserve days in Tashpah or Tashpav (the published terms are for Tashpav)', 'סטודנטים לתואר ראשון/שני עם 30 ימי מילואים לפחות בתשפ"ה או בתשפ"ו (התקנון שפורסם הוא לתשפ"ו)'), when: tr('Published terms are for Tashpav — check whether renewed for Tashpaz', 'התקנון שפורסם הוא לתשפ"ו — לבדוק אם חודש לתשפ"ז'), elig: {reservist: true, needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'mta', degree: ['ba'], name: tr('Tel Aviv-Yafo Academic College — fighters scholarship', 'המכללה האקדמית תל אביב-יפו — מלגת לוחמות ולוחמים'), url: 'https://www.mta.ac.il/soldiers_scholarship', src: tr('Tel Aviv-Yafo Academic College', 'המכללה האקדמית תל אביב-יפו'),
        desc: tr('Exemption from payment for non-credit preparatory courses: computer literacy, maths and English up to exemption level. Valid throughout the bachelor degree.', 'פטור מתשלום על קורסי הכנה שאינם מקנים נקודות זכות: הכרת המחשב, מתמטיקה ואנגלית עד רמת פטור. תקף לאורך כל התואר הראשון.'), who: tr('Discharged fighters accepted to the college who started studying within 2 years of discharge (officers: 3 years)', 'לוחמות ולוחמים משוחררים שהתקבלו למכללה והחלו ללמוד עד שנתיים מהשחרור (קצינים: 3 שנים)'), when: tr('Contact the college to check eligibility', 'בדיקת זכאות מול המכללה'), elig: {serviceType: ['combat'], withinYears: 2, study: true}, tags: {goals: ['study'], studyStage: ['accepted', 'applied', 'not_yet']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'mechina', inst: 'huji', degree: ['mechina'], name: tr('Hebrew University pre-academic mechina — MOD-funded tuition and living stipend', 'המכינה האוניברסיטאית בעברית — מלגת שכר לימוד ומחיה במימון משרד הביטחון'), url: 'https://mechina.huji.ac.il/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%95%D7%AA%D7%9E%D7%99%D7%9B%D7%94-%D7%90%D7%A7%D7%93%D7%9E%D7%99%D7%AA', src: tr('Hebrew University mechina', 'המכינה האוניברסיטאית, האוניברסיטה העברית'),
        desc: tr('Discharged soldiers may apply for MOD-funded tuition and living scholarships. Gold fighter certificate = full tuition exemption. Haredi, Ethiopian-origin, lone soldiers, Druze who served, Muslim/Christian/Circassian, Bedouin and new immigrants (up to 7 years) get both automatically. Tuition excludes university side fees.', 'משוחררים רשאים להגיש בקשה למלגת שכר לימוד ומחיה במימון משרד הביטחון. תעודת לוחם זהב = פטור מלא משכר לימוד. חרדים, יוצאי אתיופיה, חיילים בודדים, דרוזים ששירתו, מוסלמים/נוצרים/צ\'רקסים, בדואים ועולים חדשים (עד 7 שנים) זכאים לשתיהן אוטומטית. שכר הלימוד אינו כולל תשלומים נלווים.'), who: tr('Discharged up to 5 years from compulsory service at registration; lone soldiers and active reservists up to 10 years; others by socio-economic status', 'משוחררים עד 5 שנים משירות החובה בתאריך ההרשמה; בודדים ומשרתי מילואים פעילים עד 10 שנים; אחרים לפי מצב סוציו-אקונומי'), when: tr('Tashpaz: pre-mechina 15.3.26–1.6.26; mechina 15.3.26–22.9.26 (after paying the deposit)', 'תשפ"ז: קדם מכינה 15.3.26–1.6.26; מכינה 15.3.26–22.9.26 (אחרי תשלום מקדמה)'), elig: {withinYears: 5, withinYearsExtended: 10}, tags: {goals: ['study', 'bagrut_psy'], nowStatus: ['mechina'], needs: ['money', 'direction']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'biu', degree: ['ba'], name: tr('Bar-Ilan University — "Yam shel Haskala" for Navy veterans', 'אוניברסיטת בר-אילן — מלגת "ים של השכלה" למשוחררי חיל הים'), url: 'https://www.biu.ac.il/article/11338', src: tr('Bar-Ilan University scholarship catalogue', 'קטלוג המלגות של אוניברסיטת בר-אילן'),
        desc: tr('Scholarships for fighters and combat-support veterans of the Navy; requires community or non-profit activity during studies.', 'מלגות ללוחמים ותומכי לחימה משוחררי חיל הים; מחייבת פעילות תרומה לקהילה או לעמותה במהלך הלימודים.'), who: tr('Navy fighters and combat-support veterans studying at Bar-Ilan', 'לוחמים ותומכי לחימה משוחררי חיל הים הלומדים בבר-אילן'), when: tr('See the Bar-Ilan scholarship catalogue', 'לפי קטלוג המלגות של בר-אילן'), elig: {serviceType: ['combat', 'support'], needsCheck: 'unit', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'ono', degree: ['ba'], name: tr('Ono Academic College — Tamir Atsami scholarship for fighters and combat support', 'הקריה האקדמית אונו — מלגות ע"ש סמ"ר תמיר עצאמי ללוחמים ותומכי לחימה'), url: 'https://scholarships.ono.ac.il/ono-lohamim/', src: tr('Ono Academic College', 'הקריה האקדמית אונו'),
        desc: tr('For fighters and combat-support students who excel academically, from the second year on.', 'ללוחמים ותומכי לחימה המצטיינים בלימודים, משנת הלימודים השנייה ומעלה.'), who: tr('Ono students, fighters or combat support, year 2+', 'סטודנטים באונו, לוחמים או תומכי לחימה, משנה ב ומעלה'), when: tr('Criteria and form on the college page', 'קריטריונים וטופס בדף המכללה'), elig: {serviceType: ['combat', 'support'], study: true}, tags: {goals: ['study'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'yvc', degree: ['ba', 'ma'], name: tr('Yezreel Valley College — "Salute" free registration for reservists, officers and gold-certificate fighters', 'המכללה האקדמית עמק יזרעאל — "מצדיעים לכם": דמי הרשמה וטיפול בחינם'), url: 'https://www.yvc.ac.il/iron-swords-war/%D7%9E%D7%A6%D7%93%D7%99%D7%A2%D7%99%D7%9D-%D7%9C%D7%9B%D7%9D-%D7%9F/', src: tr('Yezreel Valley College', 'המכללה האקדמית עמק יזרעאל'),
        desc: tr('A coupon for free registration and handling fees (BA/MA), plus an adapted admission track for reservists.', 'קופון לדמי טיפול והרשמה בחינם (תואר ראשון/שני), ומסלול קבלה מותאם למשרתי מילואים.'), who: tr('Reservists with 60+ days since 1.10.25 and/or 200 cumulative days since 7.10.23; officers in regular or reserve service; fighters with a gold certificate', 'משרתי מילואים עם 60 ימים לפחות מ-1.10.25 ו/או 200 ימים במצטבר מ-7.10.23; קצינים בסדיר ובמילואים; לוחמים בעלי תעודת זהב'), when: tr('When registering', 'בעת ההרשמה'), elig: {anyOf: [{reservist: true, needsCheck: 'terms'}, {certificate: ['gold'], serviceType: ['combat']}], study: true}, tags: {goals: ['study'], studyStage: ['not_yet', 'applied', 'later']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'yvc', degree: ['ba'], name: tr('Yezreel Valley College — financial aid scholarship', 'המכללה האקדמית עמק יזרעאל — מלגת סיוע כלכלי'), url: 'https://www.yvc.ac.il/iron-swords-war/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%95%D7%A1%D7%99%D7%95%D7%A2-%D7%9B%D7%9C%D7%9B%D7%9C%D7%99/', src: tr('Yezreel Valley College', 'המכללה האקדמית עמק יזרעאל'),
        desc: tr('Need-based aid for the first three years of a bachelor degree, with at least 25 credits that year.', 'סיוע לפי מצב כלכלי בשלוש השנים הראשונות לתואר בוגר, בהיקף 25 נ"ז לפחות באותה שנה.'), who: tr('Yezreel Valley College BA students, by need', 'סטודנטים לתואר ראשון בעמק יזרעאל, לפי מצב כלכלי'), when: tr('Tashpaz: 11.10.26 to 15.11.26 at 08:00', 'תשפ"ז: 11.10.26 עד 15.11.26 בשעה 8:00'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'aac', degree: ['ba'], name: tr('Ashkelon Academic College — first year free (Negev and Galilee)', 'המכללה האקדמית אשקלון — שנה ראשונה חינם (חוק עידוד השכלה בנגב ובגליל)'), url: 'https://www.aac.ac.il/tuition-dept/sample-page/%D7%A9%D7%A0%D7%94-%D7%A8%D7%90%D7%A9%D7%95%D7%A0%D7%94-%D7%97%D7%99%D7%A0%D7%9D/', src: tr('Ashkelon Academic College tuition office', 'מדור שכר לימוד, המכללה האקדמית אשקלון'),
        desc: tr('Tuition exemption for year 1; the year\'s tuition is refunded to the discharged-soldier deposit.', 'פטור משכר לימוד בשנה א; שכר הלימוד מוחזר לפיקדון לחיילים משוחררים.'), who: tr('Discharged soldiers with an honourable discharge (100%), national and civic service graduates, up to 5 years from end of compulsory service', 'משוחררים בעלי תעודת שחרור בכבוד (100%), בוגרי שירות לאומי ואזרחי, עד 5 שנים מסיום שירות החובה'), when: tr('Year 1 of studies', 'בשנה הראשונה ללימודים'), elig: {withinYears: 5, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'aac', degree: ['ba', 'ma'], name: tr('Ashkelon Academic College — scholarship for students called up on Tzav 8', 'המכללה האקדמית אשקלון — מלגה למגויסי צו 8'), url: 'https://www.aac.ac.il/%D7%9C%D7%9C%D7%90-%D7%A7%D7%98%D7%92%D7%95%D7%A8%D7%99%D7%94-2/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%9E%D7%99%D7%95%D7%97%D7%93%D7%95%D7%AA-%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D-%D7%9E%D7%92%D7%95%D7%99%D7%A1%D7%99-%D7%A6%D7%95-8/', src: tr('Ashkelon Academic College', 'המכללה האקדמית אשקלון'),
        desc: tr('₪2,000 for full-time students, ₪1,000 for part-time, from a ₪4 million college fund. Not for those fully funded by another body.', '2,000 ₪ ללומדים בתוכנית מלאה, 1,000 ₪ בתוכנית חלקית, מקרן מכללתית של 4 מיליון ₪. לא למי שממומן במלואו על ידי גוף אחר.'), who: tr('Ashkelon students called up on Tzav 8', 'סטודנטים באשקלון שגויסו בצו 8'), when: tr('See the college page', 'לפי דף המכללה'), elig: {reservist: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'aac', degree: ['ba'], name: tr('Ashkelon Academic College — college aid fund', 'המכללה האקדמית אשקלון — מלגת קרן הסיוע של המכללה'), url: 'https://www.aac.ac.il/dean/%D7%93%D7%99%D7%A7%D7%90%D7%9F-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%9C%D7%92%D7%95%D7%AA/%D7%9E%D7%9C%D7%92%D7%AA-%D7%A7%D7%A8%D7%9F-%D7%94%D7%A1%D7%99%D7%95%D7%A2-%D7%A9%D7%9C-%D7%94%D7%9E%D7%9B%D7%9C%D7%9C%D7%94/', src: tr('Ashkelon Academic College Dean of Students', 'דיקאן הסטודנטים, המכללה האקדמית אשקלון'),
        desc: tr('₪1,000–3,000. Students called up for reserves can apply after their release.', '1,000–3,000 ₪. סטודנטים שגויסו למילואים יכולים להגיש אחרי השחרור.'), who: tr('Ashkelon students, by need', 'סטודנטים באשקלון, לפי מצב כלכלי'), when: tr('See the page', 'לפי הדף'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'hit', degree: ['ba', 'ma'], name: tr('HIT Holon — financial aid (reservists exempt from volunteering)', 'מכון טכנולוגי חולון HIT — מלגת סיוע כלכלי (פטור מהתנדבות למילואים)'), url: 'https://www.hit.ac.il/students/deanofstudents/scholarships/financial-aid/', src: tr('HIT Dean of Students', 'דיקנאט הסטודנטים, HIT'),
        desc: tr('Institute scholarship for regular BA/MA students studying at least 60%. Those serving 30+ reserve days in Tashpaz are exempt from the volunteering hours.', 'מלגה מטעם המכון לסטודנטים מן המניין לתואר ראשון או שני בהיקף 60% לפחות. מי שישרת 30 ימי מילואים ומעלה בתשפ"ז פטור משעות ההתנדבות.'), who: tr('HIT students, by need (e.g. deposit balance over ₪100,000 excludes)', 'סטודנטים ב-HIT, לפי מצב כלכלי (למשל יתרת פיקדון מעל 100,000 ₪ שוללת)'), when: tr('25.10.2026–25.12.2026', '25.10.2026–25.12.2026'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], fields: ['engineering', 'tech_cs', 'design_media']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'afeka', degree: ['ba'], name: tr('Afeka College of Engineering — fighter benefit scholarship', 'מכללת אפקה להנדסה — מלגת הטבת לוחם'), url: 'https://www.afeka.ac.il/media/hdoncbik/%D7%9E%D7%9C%D7%92%D7%AA-%D7%94%D7%98%D7%91%D7%AA-%D7%9C%D7%95%D7%97%D7%9D-1.pdf', src: tr('Afeka College', 'מכללת אפקה'),
        desc: tr('For students holding a fighter certificate, in their first year. Show the certificate at the tuition office; not given before the end of semester B.', 'לסטודנטים בעלי תעודת לוחם בשנת הלימודים הראשונה. מציגים תעודת לוחם במדור שכר לימוד; ההטבה לא ניתנת לפני תום סמסטר ב.'), who: tr('First-year Afeka students with a fighter certificate', 'סטודנטים בשנה א באפקה בעלי תעודת לוחם'), when: tr('First year; amount not stated in the document', 'שנה ראשונה; הסכום לא מצוין במסמך'), elig: {serviceType: ['combat'], study: true}, tags: {goals: ['study'], fields: ['engineering', 'tech_cs']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'sce', degree: ['ba'], name: tr('SCE Shamoon College — Gruss scholarship for Swords of Iron reservists', 'SCE סמי שמעון — מלגת קרן גרוס להוקרת משרתי מילואים ב"חרבות ברזל"'), url: 'https://www.sce.ac.il/administration/dean-of-students1/forms/gruss', src: tr('SCE Dean of Students', 'דיקנאט הסטודנטים, SCE'),
        desc: tr('₪5,000 scholarship.', 'מלגה בגובה 5,000 ₪.'), who: tr('Discharged up to 5 years from end of service, with 30+ reserve days in the Swords of Iron war (or evacuated from home, north or south); no other scholarship over ₪8,000; at least 12 weekly hours of study', 'משוחררים עד 5 שנים מסיום השירות, עם 30 ימי מילואים לפחות ב"חרבות ברזל" (או מפונים מהבית, בצפון או בדרום); ללא מלגה אחרת מעל 8,000 ₪; לפחות 12 שעות לימוד שבועיות'), when: tr('Online form on the SCE site', 'טופס מקוון באתר SCE'), elig: {withinYears: 5, reservist: true, needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money'], fields: ['engineering', 'tech_cs']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'braude', degree: ['ba'], name: tr('Braude College — recognition grant for reservists (new students, Tashpaz)', 'מכללת בראודה — מענק הוקרה למשרתי מילואים (סטודנטים חדשים, תשפ"ז)'), url: 'https://w3.braude.ac.il/department/dean/scholarship/', src: tr('Braude College Dean of Students', 'דקנט הסטודנטים, בראודה'),
        desc: tr('₪5,000 in two payments (₪2,000 at the start of the year, ₪3,000 after semester B starts), credited to tuition. No volunteering.', '5,000 ₪ בשתי פעימות (2,000 ₪ בתחילת השנה, 3,000 ₪ אחרי תחילת סמסטר ב), לכרטסת שכר הלימוד. ללא התנדבות.'), who: tr('Regular BA students who started in semester A of Tashpaz with 16+ credits, after 50+ active reserve days from 26.10.2025 to 8.11.2026', 'סטודנטים מן המניין לתואר ראשון שהתחילו בסמסטר א תשפ"ז עם 16 נ"ז לפחות, אחרי 50 ימי מילואים פעיל לפחות מ-26.10.2025 עד 8.11.2026'), when: tr('8.11.2026 10:00 – 21.11.2026 12:00', '8.11.2026 בשעה 10:00 – 21.11.2026 בשעה 12:00'), elig: {reservist: true, needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money'], fields: ['engineering', 'tech_cs'], studyStage: ['accepted']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'achva', degree: ['ba'], name: tr('Achva Academic College — benefits for discharged fighters and reservists', 'האקדמית אחוה — הטבות ללוחמים משוחררים ולמשרתי מילואים'), url: 'https://www.achva.ac.il/%D7%93%D7%99%D7%A7%D7%9F-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%AA%D7%9E%D7%99%D7%9B%D7%94-%D7%91%D7%9E%D7%A9%D7%A8%D7%AA%D7%99-%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9D/', src: tr('Achva Academic College', 'האקדמית אחוה'),
        desc: tr('Fighters who register get a credit equal to the registration fee, a free pre-exam prep marathon and free dean workshops. Reservists get tutoring, help catching up, deadline extensions, special exam dates, a free repeat course and credit for reserve service as social activity.', 'לוחמים הנרשמים מקבלים זיכוי בגובה דמי ההרשמה, מרתון הכנה למבחן ללא עלות וסדנאות דיקן בחינם. משרתי מילואים מקבלים שיעורי עזר, סיוע בהשלמת חומר, דחיית עבודות, מועדי מבחן מיוחדים, קורס חוזר חינם והכרה בשירות כפעילות חברתית תמורת נ"ז.'), who: tr('Discharged fighters registering at Achva; reservist students', 'לוחמים משוחררים הנרשמים לאחוה; סטודנטים משרתי מילואים'), when: tr('Dean of Students coordinator: 08-8588015', 'רכזת דיקן הסטודנטים: 08-8588015'), elig: {anyOf: [{serviceType: ['combat']}, {reservist: true}], study: true}, tags: {goals: ['study'], studyStage: ['not_yet', 'applied', 'accepted']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'technion', degree: ['ba'], name: tr('Technion — benefits for reservist applicants', 'הטכניון — הטבות למועמדים משרתי מילואים'), url: 'https://lp.technion.ac.il/reserve/', src: tr('Technion', 'הטכניון'),
        desc: tr('A ₪6,000 grant (tuition, dorms and academic services), admission on a maths placement test instead of the psychometric, admission up to 2 points below the cut-off, late-exam approval with a saved place, 2 credit points, and a support centre for students returning from reserves. For those meeting the threshold requirements.', 'מענק 6,000 ₪ (שכר לימוד, מעונות ושירותים אקדמיים), קבלה על סמך בחינת סיווג במתמטיקה במקום פסיכומטרי, קבלה עם סכם נמוך עד 2 נקודות מהסף, אישור הבחנות מאוחרת עם שמירת מקום, 2 נקודות זיכוי, ומרכז ייעוץ לסטודנטים החוזרים ממילואים. לעומדים בדרישות הסף.'), who: tr('Reservist applicants and students meeting the Technion threshold requirements', 'מועמדים וסטודנטים משרתי מילואים העומדים בדרישות הסף של הטכניון'), when: tr('See the Technion reservists page', 'לפי דף המילואים של הטכניון'), elig: {reservist: true, study: true}, tags: {goals: ['study', 'bagrut_psy'], fields: ['engineering', 'tech_cs', 'health'], studyStage: ['not_yet', 'applied', 'later']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'bgu', degree: ['ba'], name: tr('Ben-Gurion University — BBK scholarship for first-generation students', 'אוניברסיטת בן-גוריון — מלגת BBK לדור ראשון להשכלה גבוהה'), url: 'https://www.bgu.ac.il/welcome/scholarship/bbk-scholarship/', src: tr('BGU Dean of Students', 'דיקנאט הסטודנטים, אוניברסיטת בן-גוריון'),
        desc: tr('A scholarship plus personal, group, academic and social support from the Dean of Students. No double scholarships.', 'מלגה בתוספת ליווי אישי, קבוצתי, אקדמי וחברתי מדיקנאט הסטודנטים. אין כפל מלגות.'), who: tr('New BA students starting in Tashpaz, first generation to academia, after full military or national service and up to 7 years from its end, from geographic/social periphery (priority to the Negev)', 'סטודנטים חדשים לתואר ראשון בתשפ"ז, דור ראשון לאקדמיה, אחרי שירות צבאי או לאומי מלא ועד 7 שנים מסיומו, מיישובי פריפריה גאוגרפית/חברתית (עדיפות לנגב)'), when: tr('Registration closed for Tashpaz; requires an online dean scholarship request', 'ההרשמה לתשפ"ז סגורה; מותנה בבקשה מקוונת למלגת דיקן'), elig: {withinYears: 7, study: true, needsCheck: 'firstgen'}, tags: {goals: ['study'], needs: ['money'], studyStage: ['accepted', 'later']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'runi', degree: ['ba'], name: tr('Reichman University — "Be Kind As Omer" scholarship for Golani / Alexandroni fighters', 'אוניברסיטת רייכמן — מלגת Be Kind As Omer ללוחמי גולני / אלכסנדרוני'), url: 'https://www.runi.ac.il/media/pijdru43/ba-brochure-2026_web.pdf', src: tr('Reichman University BA brochure 2026-27 (official PDF)', 'חוברת התואר הראשון תשפ"ז של אוניברסיטת רייכמן (PDF רשמי)'),
        desc: tr('₪28,000, given in each year of study, in memory of Omer Balva.', '28,000 ₪, בכל אחת משנות הלימוד, לזכרו של עומר בלוה ז"ל.'), who: tr('Golani or Alexandroni fighters accepted as regular students and in financial need by the scholarship committee criteria', 'לוחמי/ות גולני או אלכסנדרוני שהתקבלו מן המניין ונזקקים כלכלית לפי קריטריוני ועדת המלגות'), when: tr('Apply after acceptance, by 2 Aug 2026 (for 2026-27)', 'מגישים אחרי הקבלה, עד 2.8.2026 (לתשפ"ז)'), elig: {serviceType: ['combat'], needsCheck: 'unit', needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], studyStage: ['accepted', 'applied']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'foundation', inst: 'runi', degree: ['ba'], name: tr('Reichman University — aid for Navy veterans (Moka Limon & Rafael de Rothschild fund)', 'אוניברסיטת רייכמן — סיוע לבוגרי ובוגרות חיל הים (קרן מוקה לימון ורפאל דה רוטשילד)'), url: 'https://www.runi.ac.il/media/pijdru43/ba-brochure-2026_web.pdf', src: tr('Reichman University BA brochure 2026-27 (official PDF)', 'חוברת התואר הראשון תשפ"ז של אוניברסיטת רייכמן (PDF רשמי)'),
        desc: tr('Funds the first year of study; ₪10,000 and up, by the fund budget.', 'מימון שנת הלימודים הראשונה; 10,000 ₪ ומעלה, לפי תקציב הקרן.'), who: tr('Navy veterans in broad financial need; priority to the social, economic and geographic periphery and to personal excellence in service and community', 'בוגרי ובוגרות חיל הים הזקוקים לסיוע כלכלי נרחב; עדיפות לפריפריה החברתית, הכלכלית והגיאוגרפית ולמצוינות בשירות ובקהילה'), when: tr('After acceptance, by 2 Aug 2026 (for 2026-27)', 'אחרי הקבלה, עד 2.8.2026 (לתשפ"ז)'), elig: {needsCheck: 'unit', needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], studyStage: ['accepted', 'applied']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'runi', degree: ['ba'], name: tr('Reichman University — socio-economic scholarships', 'אוניברסיטת רייכמן — מלגות על רקע סוציו-אקונומי'), url: 'https://www.runi.ac.il/media/pijdru43/ba-brochure-2026_web.pdf', src: tr('Reichman University BA brochure 2026-27 (official PDF)', 'חוברת התואר הראשון תשפ"ז של אוניברסיטת רייכמן (PDF רשמי)'),
        desc: tr('25%–50% of tuition, for all years of study, but you must re-apply every year. Hundreds awarded each year. Full military or national service is a condition for scholarships at Reichman.', '25%–50% משכר הלימוד, לכל שנות הלימוד, אבל מגישים בקשה חדשה כל שנה. מאות מלגות בשנה. שירות צבאי או לאומי מלא הוא תנאי למלגות ברייכמן.'), who: tr('Accepted students who meet admission terms but struggle to pay tuition', 'מתקבלים שעומדים בתנאי הקבלה אבל מתקשים לשלם שכר לימוד'), when: tr('Early screening for those accepted by end of May 2026 (answer early July); accepted mid-May to 5 Aug 2026 — apply by 12 Aug 2026 (answer by mid-September). No financial-aid requests during year 1.', 'מיון מוקדם למי שהתקבלו עד סוף מאי 2026 (תשובה בתחילת יולי); מי שהתקבלו מאמצע מאי עד 5.8.2026 — מגישים עד 12.8.2026 (תשובה עד אמצע ספטמבר). אין הגשת בקשת סיוע במהלך שנה א\'.'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], studyStage: ['applied', 'accepted']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'runi', degree: ['ba'], name: tr('Reichman University — scholarships for those who left the Haredi community', 'אוניברסיטת רייכמן — מלגות ליוצאים בשאלה'), url: 'https://www.runi.ac.il/media/pijdru43/ba-brochure-2026_web.pdf', src: tr('Reichman University BA brochure 2026-27 (official PDF)', 'חוברת התואר הראשון תשפ"ז של אוניברסיטת רייכמן (PDF רשמי)'),
        desc: tr('"Generous scholarships" (per the brochure); emphasis on candidates without family backing who are accompanied by the NGOs.', '"מלגות נדיבות" (לפי החוברת); דגש על מועמדים חסרי עורף משפחתי שמלווים על ידי העמותות.'), who: tr('Former Haredim who completed army or full national / civic / volunteer service, active in Hillel / Yotzim LeShinui or similar NGOs, with a recommendation from the NGO', 'יוצאים בשאלה מהחברה החרדית, יוצאי צבא או שירות לאומי / אזרחי / התנדבותי מלא, הפעילים בעמותות הלל / יוצאים לשינוי ודומות, עם המלצה מהנהלת העמותה'), when: tr('See the brochure / the university site', 'לפי החוברת / אתר האוניברסיטה'), elig: {groups: ['haredi'], needsCheck: 'social', study: true}, tags: {goals: ['study'], needs: ['money', 'lonely']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'runi', degree: ['ba'], name: tr('Reichman University — "Israel SheBalev" leadership programme for the Ethiopian-Israeli community', 'אוניברסיטת רייכמן — תוכנית "ישראל שבלב" למנהיגות בקהילה האתיופית'), url: 'https://www.runi.ac.il/media/pijdru43/ba-brochure-2026_web.pdf', src: tr('Reichman University BA brochure 2026-27 (official PDF)', 'חוברת התואר הראשון תשפ"ז של אוניברסיטת רייכמן (PDF רשמי)'),
        desc: tr('A generous tuition scholarship plus a living stipend, with leadership training.', 'מלגה נדיבה ומלגת קיום, לצד הכשרה למנהיגות.'), who: tr('Candidates from the Ethiopian-Israeli community with leadership potential; full bagrut average of at least 90, including 4 units maths and English with a grade of 80+ (more terms in the brochure)', 'מועמדים מהקהילה האתיופית עם כישורי מנהיגות; בגרות מלאה בממוצע 90 לפחות, כולל 4 יח"ל מתמטיקה ואנגלית בציון 80 לפחות (תנאים נוספים בחוברת)'), when: tr('See the brochure', 'לפי החוברת'), elig: {groups: ['ethiopian'], needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'ariel', degree: ['cert'], name: tr('Ariel practical engineering — Ze\'ev and David Galal scholarship fund', 'הנדסאים אריאל — קרן המלגות ע"ש זאב ודוד גאלאל ז"ל'), url: 'https://handesaim.ariel.ac.il/%D7%9E%D7%99%D7%9E%D7%95%D7%9F-%D7%95%D7%9E%D7%9C%D7%92%D7%95%D7%AA/', src: tr('Ariel technological college — scholarships page', 'המכללה הטכנולוגית הנדסאים אריאל — דף המלגות'),
        desc: tr('Help for needy second-year practical-engineering students.', 'סיוע לסטודנטים נזקקים בשנה ב\' של לימודי הנדסאי.'), who: tr('Second-year practical-engineering students at Ariel, in financial need', 'סטודנטים להנדסאי שנה ב\' באריאל, במצב כלכלי קשה'), when: tr('Apply through the dean scholarship, semester A only', 'מגישים דרך מלגת הדיקן, בסמסטר א\' בלבד'), elig: {needBased: true, study: true}, tags: {goals: ['study'], fields: ['engineering'], needs: ['money'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'ariel', degree: ['cert', 'ba', 'mechina'], name: tr('Ariel — Dean of Students scholarship (practical engineering, academic and mechina)', 'אריאל — מלגת דיקן הסטודנטים (הנדסאים, אקדמי ומכינה)'), url: 'https://handesaim.ariel.ac.il/%D7%9E%D7%99%D7%9E%D7%95%D7%9F-%D7%95%D7%9E%D7%9C%D7%92%D7%95%D7%AA/', src: tr('Ariel technological college — scholarships page', 'המכללה הטכנולוגית הנדסאים אריאל — דף המלגות'),
        desc: tr('A socio-economic scholarship that also refers students to other scholarships.', 'מלגה לפי מצב סוציו-אקונומי, שמשמשת גם להפניה למלגות נוספות.'), who: tr('Ariel students — academic, practical engineering and mechina (if not eligible for mechina scholarships)', 'סטודנטים באריאל — אקדמי, הנדסאים ומכינה (אם אינם זכאים למלגות המכינה)'), when: tr('Once a year, per the page', 'פעם בשנה, לפי הדף'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], nowStatus: ['studying', 'mechina']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'netanya', degree: ['ba'], name: tr('Netanya Academic College — 15% tuition discount for 100+ reserve days', 'המכללה האקדמית נתניה — 15% הנחה בשכר הלימוד ל-100+ ימי מילואים'), url: 'https://www.netanya.ac.il/%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9E%D7%A0%D7%99%D7%A7-%D7%99%D7%AA-%D7%91%D7%95%D7%90%D7%95-%D7%9C%D7%92%D7%9C%D7%95%D7%AA-%D7%9E%D7%94-%D7%9E%D7%92%D7%99%D7%A2-%D7%9C%D7%9B%D7%9D-2/', src: tr('Netanya Academic College — reservists page', 'המכללה האקדמית נתניה — דף משרתי המילואים'),
        desc: tr('15% off degree tuition; with another scholarship you get the higher one, not both. The page refers to new BA students of 2025-26.', '15% הנחה בשכר הלימוד לתואר; עם מלגה נוספת מקבלים את הגבוהה מביניהן, בלי כפל. הדף מתייחס לנרשמים לתואר ראשון בתשפ"ו.'), who: tr('New BA students who served 100+ reserve days during the Iron Swords war', 'נרשמים לתואר ראשון ששירתו 100 ימי מילואים ומעלה במלחמת חרבות ברזל'), when: tr('Check with the college whether it continues for 2026-27; reservist coordinator 09-8607753', 'לבדוק במכללה אם ההטבה נמשכת בתשפ"ז; רכזת מילואים 09-8607753'), elig: {reservist: true, needsCheck: 'terms', study: true}, tags: {goals: ['study'], needs: ['money'], studyStage: ['applied', 'accepted', 'not_yet']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'netanya', degree: ['ba', 'ma'], name: tr('Netanya Academic College — Rachel Azaria emergency fund', 'המכללה האקדמית נתניה — קרן חירום ע"ש רחל עזריה ז"ל'), url: 'https://www.netanya.ac.il/%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9E%D7%A0%D7%99%D7%A7-%D7%99%D7%AA-%D7%91%D7%95%D7%90%D7%95-%D7%9C%D7%92%D7%9C%D7%95%D7%AA-%D7%9E%D7%94-%D7%9E%D7%92%D7%99%D7%A2-%D7%9C%D7%9B%D7%9D-2/', src: tr('Netanya Academic College — reservists page', 'המכללה האקדמית נתניה — דף משרתי המילואים'),
        desc: tr('Scholarships for reservist students in financial difficulty, and for students who or whose family were directly harmed by the fighting.', 'מלגות לסטודנטים משרתי מילואים שנקלעו לקשיים כלכליים, ולמי שהם או בני משפחתם נפגעו באופן ישיר מהלחימה.'), who: tr('Reservist students at the college in financial difficulty; students directly harmed by the fighting', 'סטודנטים במכללה המשרתים במילואים ונקלעו לקושי כלכלי; סטודנטים שנפגעו ישירות מהלחימה'), when: tr('Apply to the college scholarships office', 'פונים למדור המלגות במכללה'), elig: {anyOf: [{reservist: true}, {needsCheck: 'social'}], needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'shenkar', degree: ['ba', 'ma'], name: tr('Shenkar — need-based aid scholarship (reserve and IDF service count)', 'שנקר — מלגת סיוע כלכלי (שירות צבאי ומילואים נשקלים)'), url: 'https://www.shenkar.ac.il/student-services/dean-of-students/financial-aid/', src: tr('Shenkar Dean of Students — financial aid', 'שנקר — דיקנט הסטודנטים, מדור מלגות'),
        desc: tr('Usually ₪2,500 up to close to full tuition. Criteria include student and parent income, IDF service, year and department, place of residence and reserve service. Permanent residents with at least a 60% study load.', 'בדרך כלל בין 2,500 ₪ לסכום קרוב לשכר לימוד מלא. בקריטריונים: הכנסות הסטודנט וההורים, שירות בצה"ל, שנה ומחלקה, מקום מגורים ושירות מילואים. תושבי קבע בעומס לימודים של 60% לפחות.'), who: tr('Shenkar students with economic need', 'סטודנטים בשנקר במצב כלכלי מאתגר'), when: tr('2026-27: closed 12 Nov 2026, 22:00 — watch next year. Scholarships desk 03-6110172', 'תשפ"ז: נסגר 12.11.2026 ב-22:00 — לעקוב לשנה הבאה. רכזת מלגות 03-6110172'), elig: {needBased: true, study: true}, tags: {goals: ['study'], fields: ['design_media', 'engineering'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'kinneret', degree: ['ba'], name: tr('Kinneret College — Givati / Paratroopers and casualty-officer scholarships', 'מכללת כנרת — מלגות גבעתי / צנחנים וקציני נפגעים'), url: 'https://do.kinneret.ac.il/kinneret-college-scholarships/', src: tr('Kinneret College Dean of Students — college scholarships', 'מכללת כנרת — דיקנט, מלגות המכללה'),
        desc: tr('Givati scholarship: engineering students with a gold discharge certificate — ₪2,500 each year. Paratroopers scholarship: engineering / Land-of-Israel studies, gold certificate — ₪2,500. ₪2,500 (first year) for psychology students who served as casualty officers / NCOs.', 'מלגת גבעתי: סטודנטים להנדסה עם תעודת שחרור זהב — 2,500 ₪ בכל שנת לימוד. מלגת צנחנים: הנדסה / לימודי א"י, תעודת זהב — 2,500 ₪. 2,500 ₪ (שנה ראשונה) לסטודנטים לפסיכולוגיה ששירתו כקציני/משקי נפגעים.'), who: tr('Kinneret students from these units / roles', 'סטודנטים בכנרת יוצאי היחידות / התפקידים האלה'), when: tr('Page heading is 2025-26 — check the 2026-27 update. Scholarships 04-6653771', 'כותרת הדף תשפ"ו — לבדוק עדכון לתשפ"ז. אחראית מלגות 04-6653771'), elig: {needsCheck: 'unit', study: true}, tags: {goals: ['study'], fields: ['engineering', 'psych_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'foundation', inst: 'kinneret', degree: ['ba'], name: tr('Kinneret College — IDF Disabled Veterans Organization "Magen" scholarship', 'מכללת כנרת — ארגון נכי צה"ל, פרויקט מגן'), url: 'https://do.kinneret.ac.il/kinneret-college-scholarships/', src: tr('Kinneret College Dean of Students — college scholarships', 'מכללת כנרת — דיקנט, מלגות המכללה'),
        desc: tr('₪6,000 for engineering, ₪4,000 for social sciences and humanities, and 30% off the preparatory programmes.', '6,000 ₪ להנדסה, 4,000 ₪ לחברה ורוח ו-30% הנחה במכינות.'), who: tr('IDF disabled veterans studying at Kinneret', 'נכי צה"ל הלומדים בכנרת'), when: tr('Page heading is 2025-26 — check the 2026-27 update', 'כותרת הדף תשפ"ו — לבדוק עדכון לתשפ"ז'), elig: {groups: ['wounded'], study: true}, tags: {goals: ['study'], fields: ['engineering', 'psych_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'kinneret', degree: ['ba'], name: tr('Kinneret College — local authority + Mifal HaPais engineering scholarship', 'מכללת כנרת — מלגת הרשות המקומית ומפעל הפיס להנדסה'), url: 'https://do.kinneret.ac.il/kinneret-college-scholarships/', src: tr('Kinneret College Dean of Students — college scholarships', 'מכללת כנרת — דיקנט, מלגות המכללה'),
        desc: tr('₪10,000 for the first year only, for engineering students, in return for 140 hours. For residents of the Jordan Valley, Beit She\'an, Golan, Afula, Emek HaMaayanot and other listed authorities.', '10,000 ₪ לשנה ראשונה בלבד לסטודנטים להנדסה, תמורת 140 שעות. לתושבי עמק הירדן, בית שאן, גולן, עפולה, עמק המעיינות ורשויות נוספות שבדף.'), who: tr('First-year engineering students from the listed authorities', 'סטודנטים להנדסה בשנה א\' מהרשויות שבדף'), when: tr('Page heading is 2025-26 — check the 2026-27 update', 'כותרת הדף תשפ"ו — לבדוק עדכון לתשפ"ז'), elig: {region: ['north'], study: true, needsCheck: 'terms'}, tags: {goals: ['study'], fields: ['engineering'], needs: ['money'], studyStage: ['accepted', 'applied']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'kinneret', degree: ['ba'], name: tr('Kinneret College — scholarship for pre-tech course graduates', 'מכללת כנרת — מלגה לבוגרי קורסי פרי-טק'), url: 'https://do.kinneret.ac.il/kinneret-college-scholarships/', src: tr('Kinneret College Dean of Students — college scholarships', 'מכללת כנרת — דיקנט, מלגות המכללה'),
        desc: tr('First year: ₪4,000 for engineering, ₪2,000 for social sciences and humanities.', 'שנה ראשונה: 4,000 ₪ להנדסה, 2,000 ₪ לחברה ורוח.'), who: tr('Graduates of pre-tech courses starting at Kinneret', 'בוגרי קורסי פרי-טק שמתחילים בכנרת'), when: tr('Page heading is 2025-26 — check the 2026-27 update. 04-6653771', 'כותרת הדף תשפ"ו — לבדוק עדכון לתשפ"ז. 04-6653771'), elig: {study: true, needsCheck: 'terms'}, tags: {goals: ['study'], fields: ['engineering', 'tech_cs'], needs: ['money'], studyStage: ['accepted', 'applied', 'not_yet']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'bezalel', degree: ['ba', 'ma'], name: tr('Bezalel — tuition aid scholarship and interest-free loans (reservists get extra points)', 'בצלאל — מלגת סיוע בשכר לימוד והלוואות ללא ריבית (ניקוד נוסף למילואים)'), url: 'https://bezalel.ac.il/services/dean/financial_aid', src: tr('Bezalel Academy — Dean of Students, financial aid', 'בצלאל — דיקנט הסטודנטים, סיוע כלכלי'),
        desc: tr('Full or partial tuition for students with economic need taking 15+ credits and no other tuition scholarship. Reserve service earns points in the assessment and counts as the volunteer hours. Tuition-fund loans: up to ₪10,000 with no interest or linkage in 24 payments, or up to ₪20,000 in up to 60 payments.', 'שכר לימוד מלא או חלקי לסטודנטים בזכאות כלכלית, 15 נ"ז ומעלה וללא מלגת שכ"ל ממקור אחר. שירות מילואים מזכה בניקוד ונחשב כשעות ההתנדבות. הלוואות קרן שכ"ל: עד 10,000 ₪ ללא ריבית והצמדה ב-24 תשלומים, או עד 20,000 ₪ עד 60 תשלומים.'), who: tr('Bezalel students in all departments and degrees', 'סטודנטים בבצלאל בכל המחלקות והתארים'), when: tr('See the page for the 2026-27 dates. Loans 03-9635856', 'מועדי תשפ"ז לפי הדף. הלוואות 03-9635856'), elig: {needBased: true, study: true}, tags: {goals: ['study'], fields: ['design_media'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'foundation', inst: 'jce', degree: ['ba', 'ma'], name: tr('Azrieli College of Engineering — Gruss scholarship for combat reservists', 'עזריאלי ירושלים — מלגת גראס למשרתי מילואים לוחמים'), url: 'https://www.jce.ac.il/wp-content/uploads/2026/10/%D7%9E%D7%AA%D7%95%D7%A7%D7%9F-%D7%AA%D7%A7%D7%A0%D7%95%D7%9F-%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%AA%D7%A9%D7%A4%D7%96-%D7%90%D7%95%D7%A7%D7%98%D7%95%D7%91%D7%A8-2026.pdf', src: tr('Azrieli College scholarship regulations 2026-27 (official PDF, Oct 2026)', 'תקנון המלגות תשפ"ז של עזריאלי (PDF רשמי, אוקטובר 2026)'),
        desc: tr('Up to 100 scholarships of ₪7,000 (not above tuition), by economic situation and length of service. For BA/MA students called up under emergency order (Tzav 8) in a combat (forward-deployed) role for at least 18 days between the start of semester A and the end of semester B. Data comes from the MOD — no documents needed.', 'עד 100 מלגות של 7,000 ₪ (לא מעבר לשכר הלימוד), לפי מצב כלכלי ומשך השירות. לסטודנטים לתואר ראשון או שני ששירתו בצו 8 בתפקיד לחימה (ייעוד קדמי) לפחות 18 יום מפתיחת סמסטר א\' ועד סוף סמסטר ב\'. הנתונים מגיעים ממשרד הביטחון — אין צורך במסמכים.'), who: tr('Combat reservists studying at Azrieli Jerusalem', 'משרתי מילואים לוחמים הלומדים בעזריאלי ירושלים'), when: tr('2026-27 (regulations updated Oct 2026)', 'תשפ"ז (תקנון מעודכן אוקטובר 2026)'), elig: {reservist: true, study: true, needBased: true}, tags: {goals: ['study'], fields: ['engineering', 'tech_cs'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'foundation', inst: 'jce', degree: ['ba'], name: tr('Azrieli College of Engineering — Cross River excellence scholarship for reservists', 'עזריאלי ירושלים — מלגת הצטיינות קרוס ריבר למשרתי מילואים'), url: 'https://www.jce.ac.il/wp-content/uploads/2026/10/%D7%9E%D7%AA%D7%95%D7%A7%D7%9F-%D7%AA%D7%A7%D7%A0%D7%95%D7%9F-%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%AA%D7%A9%D7%A4%D7%96-%D7%90%D7%95%D7%A7%D7%98%D7%95%D7%91%D7%A8-2026.pdf', src: tr('Azrieli College scholarship regulations 2026-27 (official PDF, Oct 2026)', 'תקנון המלגות תשפ"ז של עזריאלי (PDF רשמי, אוקטובר 2026)'),
        desc: tr('Tuition scholarship for reservists in years 2–4 with an average of 85+ and no fails, in a full programme (36 credits). Priority to a difficult economic background.', 'מלגת שכר לימוד למשרתי מילואים בשנים ב\'–ד\' עם ממוצע 85+ בלי נכשלים, בתכנית מלאה (36 נ"ז). עדיפות לרקע כלכלי מאתגר.'), who: tr('Reservist students in years 2–4 at Azrieli Jerusalem', 'סטודנטים משרתי מילואים בשנים ב\'–ד\' בעזריאלי ירושלים'), when: tr('2026-27 regulations', 'תקנון תשפ"ז'), elig: {reservist: true, study: true}, tags: {goals: ['study'], fields: ['engineering', 'tech_cs'], needs: ['money'], studyStage: ['accepted']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'university', inst: 'openu', degree: ['ba'], name: tr('Open University — financial-aid scholarships (military / national service is a criterion)', 'האוניברסיטה הפתוחה — מלגות סיוע כלכלי (שירות צבאי או לאומי נשקל)'), url: 'https://www.openu.ac.il/dean-students/scholarships/pages/financialaidscholarship.aspx', src: tr('Open University Dean of Students — scholarships', 'האוניברסיטה הפתוחה — דיקנאט הסטודנטים, מלגות'),
        desc: tr('Need-based aid. Conditions: registered for a course in summer 2026 or autumn 2027, completed at least one course, failures up to 60%. Considerations include military or national service and place of residence. Under 30 — assessed on parents\' data.', 'סיוע לפי מצב כלכלי. תנאים: רישום לקורס בקיץ 2026ג או בסתיו 2027א, השלמת קורס אחד לפחות, כישלונות עד 60%. בשיקולים: שירות צבאי או לאומי ומקום מגורים. עד גיל 30 — לפי נתוני ההורים.'), who: tr('Open University students', 'סטודנטים באוניברסיטה הפתוחה'), when: tr('2026-27 round closed 15 Sep 2026 (answers by end of Dec 2026). *3500 / 09-7782222', 'סבב תשפ"ז נסגר 15.9.2026 (תשובות עד סוף דצמבר 2026). 3500* / 09-7782222'), elig: {needBased: true, study: true}, tags: {goals: ['study'], needs: ['money'], nowStatus: ['studying', 'work_full', 'work_part']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'jct', degree: ['ba'], name: tr('Jerusalem College of Technology (Lev) — reservist grant and dorm grant', 'המרכז האקדמי לב — מענק מילואים ומענק מעונות'), url: 'https://www.jct.ac.il/%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9D/', src: tr('JCT — reserve service page', 'המרכז האקדמי לב — דף המילואים'),
        desc: tr('A reservist grant and a dorm grant (amounts not listed on the page) and recognition of reserve service up to 4 credits. Questions: milgot@jct.ac.il.', 'מענק מילואים ומענק מעונות (הסכומים לא מופיעים בדף) והכרה בשירות מילואים עד 4 נ"ז. שאלות: milgot@jct.ac.il.'), who: tr('Reservist students at JCT', 'סטודנטים משרתי מילואים במרכז האקדמי לב'), when: tr('See the page', 'לפי הדף'), elig: {reservist: true, study: true}, tags: {goals: ['study'], fields: ['engineering', 'tech_cs'], needs: ['money', 'housing']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'achva', degree: ['ba'], name: tr('Achva — reserve encouragement scholarship (₪6,000–10,000)', 'האקדמית אחוה — מלגת עידוד למילואים (6,000–10,000 ₪)'), url: 'https://www.achva.ac.il/%D7%93%D7%99%D7%A7%D7%9F-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-2/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%94%D7%97%D7%95%D7%93%D7%A9/', src: tr('Achva Dean of Students — scholarships of the month', 'האקדמית אחוה — דיקן הסטודנטים, מלגות החודש'),
        desc: tr('₪6,000 for 50 cumulative reserve days, ₪10,000 for 90 days, ₪4,000 when a spouse served 70 days — between 1 Jan 2026 and 31 Oct 2027. Not for MA psychology, retraining or extensions.', '6,000 ₪ ל-50 ימי מילואים במצטבר, 10,000 ₪ ל-90 ימים, 4,000 ₪ למי שבן/בת הזוג שירתו 70 יום — בין 1.1.26 ל-31.10.27. לא לתואר שני בפסיכולוגיה, הסבות והרחבות.'), who: tr('Achva students who served (or whose spouse served) in the reserves', 'סטודנטים באחוה ששירתו במילואים (או שבן/בת הזוג שירתו)'), when: tr('Service counted 1 Jan 2026 – 31 Oct 2027. Scholarships 08-8588050', 'שירות בין 1.1.26 ל-31.10.27. ראש תחום המלגות 08-8588050'), elig: {reservist: true, study: true}, tags: {goals: ['study'], fields: ['education', 'psych_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'achva', degree: ['ba'], name: tr('Achva — security-forces scholarship (₪3,000, first year)', 'האקדמית אחוה — מלגת כוחות הביטחון (3,000 ₪, שנה א\')'), url: 'https://www.achva.ac.il/%D7%93%D7%99%D7%A7%D7%9F-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-2/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%94%D7%97%D7%95%D7%93%D7%A9/', src: tr('Achva Dean of Students — scholarships of the month', 'האקדמית אחוה — דיקן הסטודנטים, מלגות החודש'),
        desc: tr('₪3,000 for the first year for holders of a police officer, prison service or firefighter card, or a valid combat-soldier certificate.', '3,000 ₪ לשנה א\' למציגי תעודת שוטר, משרת שב"ס, לוחם אש או תעודת לוחם בתוקף.'), who: tr('First-year Achva students from the security forces or with a combat certificate', 'סטודנטים בשנה א\' באחוה מכוחות הביטחון או עם תעודת לוחם'), when: tr('See the page. 08-8588050', 'לפי הדף. 08-8588050'), elig: {serviceType: ['combat'], study: true}, tags: {goals: ['study'], fields: ['security', 'education'], needs: ['money'], studyStage: ['accepted', 'applied', 'not_yet']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'nonprofit', inst: 'achva', degree: ['ba'], name: tr('Perach at Achva — ₪8,000 mentoring scholarship + ₪2,600 reservist grant', 'פר"ח באחוה — 8,000 ₪ לחונכים + מענק 2,600 ₪ למשרתי מילואים'), url: 'https://www.achva.ac.il/%D7%93%D7%99%D7%A7%D7%9F-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-2/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%94%D7%97%D7%95%D7%93%D7%A9/', src: tr('Achva Dean of Students — scholarships of the month', 'האקדמית אחוה — דיקן הסטודנטים, מלגות החודש'),
        desc: tr('Perach mentoring scholarship of ₪8,000; mentors who did 10+ active reserve days in the year get an extra ₪2,600 grant. perach@achva.ac.il.', 'מלגת חונכות פר"ח של 8,000 ₪; חונכים שביצעו 10 ימי מילואים פעיל ומעלה בשנה מקבלים מענק נוסף של 2,600 ₪. perach@achva.ac.il.'), who: tr('Achva students mentoring children through Perach', 'סטודנטים באחוה שחונכים ילדים דרך פר"ח'), when: tr('See the page', 'לפי הדף'), elig: {study: true}, tags: {goals: ['study', 'fast_money'], fields: ['education', 'psych_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'foundation', inst: 'gordon', degree: ['ba'], name: tr('Gordon College — full tuition for Swords of Iron wounded fighters studying communications', 'האקדמית גורדון — שכר לימוד מלא לפצועי "חרבות ברזל" בלימודי תקשורת'), url: 'https://www.gordon.ac.il/contentpage/milga', src: tr('Gordon Academic College (with BioCatch and the IDF Disabled Veterans Organization)', 'האקדמית גורדון (עם ביוקאץ\' וארגון נכי צה"ל)'),
        desc: tr('Full tuition for every year of the degree (per the regulations) for combat and combat-support soldiers wounded in Swords of Iron who register for communications studies. Eligibility documents at registration.', 'שכר לימוד מלא בכל שנות התואר (לפי התקנון) ללוחמים ותומכי לחימה פצועי "חרבות ברזל" שנרשמים ללימודי תקשורת. מסמכי זכאות בהרשמה.'), who: tr('Wounded combat / combat-support soldiers', 'לוחמים ותומכי לחימה פצועים'), when: tr('See the page', 'לפי הדף'), elig: {groups: ['wounded'], study: true}, tags: {goals: ['study'], fields: ['design_media'], needs: ['money'], studyStage: ['not_yet', 'applied', 'accepted']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'ariel_pe', degree: ['cert'], name: tr('Ariel practical-engineering college — entry-excellence scholarship (₪1,500)', 'הנדסאים באריאל — מלגת נתוני כניסה והצטיינות (1,500 ₪)'), url: 'https://handesaim.ariel.ac.il/%D7%9E%D7%99%D7%9E%D7%95%D7%9F-%D7%95%D7%9E%D7%9C%D7%92%D7%95%D7%AA/', src: tr('Ariel Technological College (practical engineers) — funding and scholarships', 'המכללה הטכנולוגית הנדסאים באריאל — מימון ומלגות'),
        desc: tr('₪1,500 towards tuition only (up to 50% of the payment), first year. Matriculation average 90+ for engineering departments (building, electronics, biomedical, electrical, software, industrial, mechanical, water technology, biotech) or 95+ for architecture & interior design, sound, new media and industrial design.', '1,500 ₪ לשכר לימוד בלבד (עד 50% מהתשלום), בשנה הראשונה. ממוצע בגרות 90+ במחלקות ההנדסה (בניין, אלקטרוניקה, ביו-רפואית, חשמל, תוכנה, תעשייה וניהול, מכונות, טכנולוגיית מים, ביוטכנולוגיה) או 95+ באדריכלות ועיצוב פנים, סאונד, מדיה חדשה ועיצוב תעשייתי.'), who: tr('First-year practical-engineering students at Ariel', 'סטודנטים בשנה א\' בהנדסאים באריאל'), when: tr('See the page. *2205', 'לפי הדף. 2205*'), elig: {study: true, needsCheck: 'terms'}, tags: {goals: ['study', 'job'], fields: ['engineering', 'tech_cs', 'design_media'], needs: ['money'], studyStage: ['not_yet', 'applied', 'accepted']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'ariel_pe', degree: ['cert'], name: tr('Ariel practical-engineering college — tuition scholarship for victims of terror', 'הנדסאים באריאל — מלגת שכר לימוד לנפגעי פעולות איבה'), url: 'https://handesaim.ariel.ac.il/%D7%9E%D7%99%D7%9E%D7%95%D7%9F-%D7%95%D7%9E%D7%9C%D7%92%D7%95%D7%AA/', src: tr('Ariel Technological College (practical engineers) — funding and scholarships', 'המכללה הטכנולוגית הנדסאים באריאל — מימון ומלגות'),
        desc: tr('For students with a 19%+ terror-injury disability (or a first-degree relative with one), starting within 5 years of the event: the injured student gets tuition at the recognised disability percentage; a relative of an injured person — 50% of that percentage; a relative of someone murdered — 50% of tuition. National Insurance confirmation needed; no double scholarships.', 'לסטודנטים נפגעי פעולות איבה עם נכות 19%+ (או בן משפחה מדרגה ראשונה כזה) שמתחילים ללמוד תוך 5 שנים מהאירוע: הנפגע — שכר לימוד בגובה אחוז הנכות; בן משפחה של נפגע — 50% מאחוז הנכות; קרוב שנרצח — 50% משכר הלימוד. נדרש אישור ביטוח לאומי; אין כפל מלגות.'), who: tr('Terror victims and their first-degree relatives', 'נפגעי פעולות איבה ובני משפחה מדרגה ראשונה'), when: tr('Apply to the student service centre', 'פונים למרכז שירות לסטודנט'), elig: {study: true, needsCheck: 'terms'}, tags: {goals: ['study', 'job'], fields: ['engineering'], needs: ['money', 'rights']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'tcb', degree: ['cert'], name: tr('Technological College Be\'er Sheva — "Together to Success" scholarship (up to ₪6,000)', 'המכללה הטכנולוגית באר שבע — מלגת "ביחד להצלחה" (עד 6,000 ₪)'), url: 'https://tcb.ac.il/administration/%D7%93%D7%99%D7%A7%D7%A0%D7%90%D7%98-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%95%D7%A1%D7%99%D7%95%D7%A2-%D7%9B%D7%9C%D7%9B%D7%9C%D7%99/', src: tr('Technological College Be\'er Sheva — Dean of Students, scholarships and financial aid', 'המכללה הטכנולוגית באר שבע — דיקנאט הסטודנטים, מלגות וסיוע כלכלי'),
        desc: tr('For 2nd- and 3rd-year practical-engineering students who tutor 1st-year students or do community involvement: up to ₪6,000 for 100 hours a year. By economic situation, average above 80 and an interview. (2026-27 base tuition: ₪9,160 day track, ₪7,650 combined.)', 'לסטודנטים בשנה ב\' וג\' בהנדסאים שחונכים סטודנטים בשנה א\' או עושים מעורבות חברתית: עד 6,000 ₪ תמורת 100 שעות בשנה. לפי מצב כלכלי, ממוצע מעל 80 וראיון. (שכר לימוד יסוד תשפ"ז: 9,160 ₪ ביום, 7,650 ₪ במשולב.)'), who: tr('TCB practical-engineering students, years 2–3', 'סטודנטים בהנדסאים במכללה, שנה ב\'–ג\''), when: tr('Via the Dean of Students — see the page', 'דרך דיקנאט הסטודנטים — לפי הדף'), elig: {study: true, needBased: true, needsCheck: 'institution'}, tags: {goals: ['study'], fields: ['engineering'], needs: ['money'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'institution', kind: 'college', inst: 'tcb', degree: ['cert'], name: tr('TCB — Be\'er Sheva & Negev Builders Association scholarship (₪2,000)', 'המכללה הטכנולוגית באר שבע — מלגת ארגון הקבלנים והבונים (2,000 ₪)'), url: 'https://tcb.ac.il/administration/%D7%93%D7%99%D7%A7%D7%A0%D7%90%D7%98-%D7%94%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%95%D7%A1%D7%99%D7%95%D7%A2-%D7%9B%D7%9C%D7%9B%D7%9C%D7%99/', src: tr('Technological College Be\'er Sheva — Dean of Students, scholarships and financial aid', 'המכללה הטכנולוגית באר שבע — דיקנאט הסטודנטים, מלגות וסיוע כלכלי'),
        desc: tr('₪2,000 towards tuition for practical-engineering students in building, electrical, refrigeration & air-conditioning and natural-gas machinery (year 1 day track, year 2 combined) with financial difficulty; by financial documents and an application form.', '2,000 ₪ לשכר לימוד להנדסאים במגמות בניין, חשמל, קירור ומיזוג אוויר ומכונות גז טבעי (שנה א\' בוקר, שנה ב\' משולב) עם קושי כלכלי; לפי אישורים כלכליים וטופס בקשה.'), who: tr('TCB practical-engineering students in those tracks', 'הנדסאים במכללה במגמות האלה'), when: tr('See the page', 'לפי הדף'), elig: {study: true, needBased: true, needsCheck: 'institution'}, tags: {goals: ['study', 'job'], fields: ['engineering'], needs: ['money'], nowStatus: ['studying']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Your municipality / youth centre', 'העירייה / מרכז הצעירים'), url: '', src: '', desc: tr('Many local authorities give scholarships to young residents. The youth centre can help you apply.', 'הרבה רשויות נותנות מלגות לצעירים תושבי המקום. מרכז הצעירים עוזר להגיש.'), who: tr('Residents', 'תושבים'), when: tr('Each authority sets its own dates', 'כל רשות קובעת מועדים'), elig: {localityDependent: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Be\'er Sheva municipal scholarship (Mifal HaPais)', 'המלגה העירונית באר שבע (מפעל הפיס)'), url: 'https://www.yb7.org.il/%D7%9E%D7%90%D7%92%D7%A8-%D7%94%D7%9E%D7%9C%D7%92%D7%95%D7%AA', src: tr('Be\'er Sheva Youth', 'צעירים באר שבע'),
        desc: tr('₪10,000 for one academic year in return for at least 140 hours of community contribution; half from matching organisations, half from Mifal HaPais.', '10,000 ₪ לשנת לימודים אחת בתמורה ל-140 שעות תרומה לקהילה לפחות; מחצית מארגוני matching ומחצית ממפעל הפיס.'), who: tr('Students — conditions on the Be\'er Sheva Youth scholarships page', 'סטודנטים — התנאים בדף מאגר המלגות של צעירים באר שבע'), when: tr('See the page', 'לפי הדף'), elig: {localities: ['באר שבע'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Hof HaSharon Regional Council scholarship 2026–2027', 'מלגת מועצה אזורית חוף השרון 2026–2027'), url: 'https://www.hof-hasharon.co.il/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%A1%D7%99%D7%95%D7%A2-%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/', src: tr('Hof HaSharon Regional Council', 'מועצה אזורית חוף השרון'),
        desc: tr('₪10,000 a year for 140 hours of giving to the council community. Only 25 places this year.', '10,000 ₪ לשנה תמורת 140 שעות נתינה לקהילת המועצה. 25 תקנים בלבד השנה.'), who: tr('Students resident in the council for the last 5 years; a discharge certificate or national-service confirmation is required', 'סטודנטים תושבי המועצה בחמש השנים האחרונות; נדרשת תעודת שחרור או אישור שירות לאומי'), when: tr('See the council page', 'לפי דף המועצה'), elig: {region: ['center'], localityDependent: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'college', inst: 'ono', degree: ['ba'], name: tr('Ono Academic College — tuition benefit for Kiryat Ono and Or Yehuda residents', 'הקריה האקדמית אונו — הטבה בשכר לימוד לתושבי קריית אונו ואור יהודה'), url: 'https://www.ono.ac.il/scholarships/internal-scholarships/', src: tr('Ono Academic College', 'הקריה האקדמית אונו'),
        desc: tr('Tuition benefit for students registered as residents for the last 5 years and living in the city; renewing requires continued residence.', 'הטבה בשכר לימוד לסטודנטים הרשומים כתושבי העיר ב-5 השנים האחרונות ומתגוררים בה; בשנים מתקדמות מותנה בהמשך מגורים.'), who: tr('Ono students resident in Kiryat Ono or Or Yehuda', 'סטודנטים באונו תושבי קריית אונו או אור יהודה'), when: tr('Show a population-register extract when paying tuition', 'מציגים תמצית רישום אוכלוסין במדור שכר לימוד'), elig: {localities: ['קריית אונו', 'אור יהודה'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: 'gordon', degree: ['ba', 'ma'], name: tr('Hadera municipal scholarship (with Gordon College and Mifal HaPais)', 'מלגת עיריית חדרה (עם מכללת גורדון ומפעל הפיס)'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page', 'דף המלגות של מכללת גורדון'),
        desc: tr('₪10,000 for 140 hours of meaningful activity in Hadera education institutions.', '10,000 ₪ תמורת 140 שעות פעילות משמעותית במוסדות החינוך בחדרה.'), who: tr('BA/MA students resident in Hadera', 'סטודנטים לתואר ראשון או שני תושבי חדרה'), when: tr('Applications until 30.9 (per the page)', 'הגשה עד 30.9 (לפי הדף)'), elig: {localities: ['חדרה'], study: true}, tags: {goals: ['study'], needs: ['money'], fields: ['education']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Karmiel extended scholarship (municipality + Mifal HaPais)', 'המלגה המורחבת בכרמיאל (עירייה + מפעל הפיס)'), url: 'https://www.mzk.co.il/index.php?cs=5025&dir=site&page=content', src: tr('Karmiel youth centre', 'מרכז הצעירים כרמיאל'),
        desc: tr('At least ₪10,000 per scholarship: half from the municipality or its partners, half from Mifal HaPais (full matching). Registration is through one of 9 partners (e.g. Perach, Yedidim, Shaar Shivyon).', 'לפחות 10,000 ₪ לכל מלגה: מחצית מהרשות או שותפיה ומחצית ממפעל הפיס (matching מלא). ההרשמה דרך אחד מ-9 השותפים (למשל פר"ח, ידידים, שער שוויון).'), who: tr('Karmiel resident students', 'סטודנטים תושבי כרמיאל'), when: tr('The page shows the 2025 round (opened 8.9.25) — check for the current round', 'בדף מופיע סבב 2025 (נפתח 8.9.25) — לבדוק את הסבב הנוכחי'), elig: {localities: ['כרמיאל'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Yavne municipality + Mifal HaPais scholarship', 'מלגת עיריית יבנה בשיתוף מפעל הפיס'), url: 'https://yavne.muni.il/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%A2%D7%99%D7%A8%D7%99%D7%99%D7%94-%D7%91%D7%A9%D7%99%D7%AA%D7%95%D7%A3-%D7%9E%D7%A4%D7%A2%D7%9C-%D7%94%D7%A4%D7%99%D7%A1/', src: tr('Yavne municipality', 'עיריית יבנה'),
        desc: tr('₪10,000 for 140 volunteering hours. No double funding with another Yavne / Mifal HaPais scholarship.', '10,000 ₪ תמורת 140 שעות התנדבות. בלי כפל עם מלגה נוספת של עיריית יבנה / מפעל הפיס.'), who: tr('Yavne residents only, active students all of 2026-27', 'תושבי יבנה בלבד, סטודנטים פעילים לאורך כל תשפ"ז'), when: tr('2026-27: registration until 29 Oct 2026 — check the next round', 'תשפ"ז: הרשמה עד 29.10.26 — לבדוק את הסבב הבא'), elig: {localities: ['יבנה'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma', 'cert', 'mechina'], name: tr('Hod HaSharon social-involvement scholarship (with Mifal HaPais)', 'מלגת מעורבות חברתית — עיריית הוד השרון ומפעל הפיס'), url: 'https://hod-hasharon.muni.il/142/', src: tr('Hod HaSharon municipality', 'עיריית הוד השרון'),
        desc: tr('₪10,000 (two payments of ₪5,000) for 140 hours, Nov 2026 – Jul 2027. Active reservists: reserve days count towards the hours. Lottery among eligible applicants; a financial-need committee too.', '10,000 ₪ (שתי פעימות של 5,000) תמורת 140 שעות, נובמבר 2026 – יולי 2027. משרתי מילואים פעיל: ימי המילואים נחשבים חלק מהשעות או כולן. הגרלה בין הזכאים; יש גם ועדה על רקע כלכלי.'), who: tr('Residents aged 18–40 after full military or civic-national service, studying full-time (degree, teaching cert, practical engineering, vocational and more)', 'תושבים בני 18–40 אחרי שירות צבאי או אזרחי-לאומי מלא, בלימודים מלאים (תואר, תעודת הוראה, הנדסאים, הכשרות ועוד)'), when: tr('2026-27: 6 Sep – 8 Oct 2026 — check the next round', 'תשפ"ז: 6.9–8.10.2026 — לבדוק את הסבב הבא'), elig: {localities: ['הוד השרון'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Beit Shemesh municipal scholarship', 'מלגה עירונית — עיריית בית שמש'), url: 'https://www.betshemesh.muni.il/101775/', src: tr('Beit Shemesh municipality — young adults dept.', 'עיריית בית שמש — מחלקת צעירים'),
        desc: tr('₪10,000 for 140 hours of social activity; more city scholarships with NGOs. Personal interview; limited number.', '10,000 ₪ תמורת 140 שעות עשייה חברתית; מלגות עירוניות נוספות עם עמותות. ראיון אישי; מספר מוגבל.'), who: tr('Beit Shemesh residents only', 'תושבי בית שמש בלבד'), when: tr('2026-27: until 24 Oct 2026 (form closed) — check the next round', 'תשפ"ז: עד 24.10.26 (הטופס נסגר) — לבדוק את הסבב הבא'), elig: {localities: ['בית שמש'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Kiryat Yam student scholarship', 'מלגת סטודנטים — עיריית קריית ים'), url: 'https://www.kiryat-yam.muni.il/articles/%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D-%D7%91%D7%A7%D7%A8%D7%99%D7%99%D7%AA-%D7%99%D7%9D/', src: tr('Kiryat Yam municipality, community centres and youth centre', 'עיריית קריית ים, רשת המתנ"סים ומרכז הצעירים'),
        desc: tr('₪10,000 for 140 volunteering hours. Priority to combat service, first-year students and those without a scholarship two years running. Coordinator 04-8772825 ext. 4.', '10,000 ₪ תמורת 140 שעות התנדבות. עדיפות לשירות קרבי, לשנה ראשונה ולמי שלא קיבל מלגה שנתיים ברצף. רכז: 04-8772825 שלוחה 4.'), who: tr('Residents studying at a CHE-recognised institution, after full military or national service', 'תושבים הלומדים במוסד מוכר מל"ג, אחרי שירות צבאי או לאומי מלא'), when: tr('2026-27: until 8 Nov 2026, 20:00 — check the next round', 'תשפ"ז: עד 8.11.26 בשעה 20:00 — לבדוק את הסבב הבא'), elig: {localities: ['קריית ים'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Shoham local council — four scholarship tracks', 'מועצה מקומית שוהם — מלגות בארבעה מסלולים'), url: 'https://www.shoham.muni.il/articles/item/565/', src: tr('Shoham local council', 'מועצה מקומית שוהם'),
        desc: tr('₪10,000 / 140 h (with Mifal HaPais); ₪10,000 / 100 h with people with disabilities; ₪4,000 / 60 h; ₪2,000 / 30 h. Only one is awarded.', '10,000 ₪ / 140 ש\' (עם מפעל הפיס); 10,000 ₪ / 100 ש\' עם אנשים עם מוגבלויות; 4,000 ₪ / 60 ש\'; 2,000 ₪ / 30 ש\'. מוענקת רק מלגה אחת.'), who: tr('Residents now or in the last 5 years', 'תושבי שוהם בהווה או ב-5 השנים האחרונות'), when: tr('2026-27: until 31 Aug 2026 — check the next round', 'תשפ"ז: עד 31.8.2026 — לבדוק את הסבב הבא'), elig: {localities: ['שוהם'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma', 'cert'], name: tr('Ashdod municipality + Perach + Mifal HaPais extended scholarship', 'מלגה מורחבת — עיריית אשדוד, פר"ח ומפעל הפיס'), url: 'https://ashdod.smu.co.il/page/kivunimAshdod-perach/', src: tr('Ashdod municipality — Kivunim youth centre', 'עיריית אשדוד — מרכז הצעירים כיוונים'),
        desc: tr('₪10,000 (city+Perach ₪5,000 around April, Mifal HaPais ₪5,000 Aug–Oct) for 100 Perach mentoring hours in Ashdod + 20 hours at Kivunim. Perach only = the basic Perach scholarship.', '10,000 ₪ (עירייה+פר"ח 5,000 ₪ באפריל, מפעל הפיס 5,000 ₪ באוגוסט–אוקטובר) תמורת 100 שעות חונכות פר"ח באשדוד + 20 שעות בכיוונים. רק פר"ח = מלגת פר"ח הבסיסית.'), who: tr('Ashdod residents (by ID) studying for a BA, MA or practical-engineering diploma', 'תושבי אשדוד (לפי ת"ז) בתואר ראשון, שני או הנדסאים'), when: tr('2026-27: Perach from 3 Sep 2026, then the Kivunim form 1 Nov – 31 Dec 2026', 'תשפ"ז: פר"ח מ-3.9.26, ואז טופס כיוונים 1.11–31.12.2026'), elig: {localities: ['אשדוד'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Holon municipality scholarships for HIT students', 'מלגות עיריית חולון לסטודנטים ב-HIT'), url: 'https://www.hit.ac.il/students/deanofstudents/scholarships/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%97%D7%99%D7%A6%D7%95%D7%A0%D7%99%D7%95%D7%AA/', src: tr('HIT Holon — external scholarships page', 'HIT מכון טכנולוגי חולון — דף מלגות חיצוניות'),
        desc: tr('Track A: ₪10,000 for 140 hours in Holon education settings (with Mifal HaPais). Track B: ₪2,500 for 35 hours, on top of HIT financial aid. Rotary (city + HIT): ₪7,000 / 50 h or ₪10,000 / 80 h, BA, up to age 30, by need.', 'מסלול א: 10,000 ₪ תמורת 140 שעות במסגרות חינוך בחולון (עם מפעל הפיס). מסלול ב: 2,500 ₪ תמורת 35 שעות, בנוסף למלגת סיוע של HIT. רוטרי (עירייה + HIT): 7,000 ₪ / 50 ש\' או 10,000 ₪ / 80 ש\', תואר ראשון, עד גיל 30, לפי מצב כלכלי.'), who: tr('Holon residents (or HIT dorm tenants) studying at HIT', 'תושבי חולון (או שוכרי מעונות HIT) הלומדים ב-HIT'), when: tr('2026-27: track A from 1 Sep 2026; track B from 25 Oct 2026; Rotary 1 Sep – 31 Oct 2026', 'תשפ"ז: מסלול א מ-1.9.26; מסלול ב מ-25.10.26; רוטרי 1.9–31.10.2026'), elig: {localities: ['חולון'], needsCheck: 'institution', study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Rishon LeZion — "a scholarship for every student" and the youth-centre scholarship', 'ראשון לציון — "מלגה לכל סטודנט.ית" ומלגת מרכז הצעירים'), url: 'https://www.hit.ac.il/students/deanofstudents/scholarships/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%97%D7%99%D7%A6%D7%95%D7%A0%D7%99%D7%95%D7%AA/', src: tr('HIT Holon — external scholarships page (Rishon LeZion section)', 'HIT מכון טכנולוגי חולון — דף מלגות חיצוניות (סעיף ראשון לציון)'),
        desc: tr('"A scholarship for every student": at least ₪500, no volunteering, by number of eligible. Youth centre + Mifal HaPais: ₪10,000 for 140 hours in many programmes.', '"מלגה לכל סטודנט.ית": 500 ₪ לפחות, בלי התנדבות, לפי מספר הזכאים. מרכז הצעירים + מפעל הפיס: 10,000 ₪ תמורת 140 שעות במגוון תוכניות.'), who: tr('Rishon LeZion residents', 'תושבי ראשון לציון'), when: tr('2026-27: youth centre until 11 Oct 2026 10:00; "every student" until 1 Nov 2026 10:00 — check the next round', 'תשפ"ז: מרכז הצעירים עד 11.10.26 10:00; "מלגה לכל סטודנט" עד 1.11.26 10:00 — לבדוק את הסבב הבא'), elig: {localities: ['ראשון לציון'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Dimona youth centre — "Thinking and Doing" scholarship', 'מרכז צעירים דימונה — מלגת "חושבים עושים"'), url: 'https://ydimona.co.il/scholarships/icl-scholarship/', src: tr('Dimona youth centre', 'מרכז צעירים דימונה'),
        desc: tr('₪10,000 a year for 140 volunteering hours (4 a week), social entrepreneurship for community resilience in the south. You can register for several city scholarships but do only one.', '10,000 ₪ בשנה תמורת 140 שעות (4 בשבוע), יזמות חברתית לחוסן קהילתי בדרום. אפשר להירשם לכמה מלגות עירוניות אבל לבצע רק אחת.'), who: tr('Dimona residents', 'תושבי דימונה'), when: tr('No deadline published — leave details on the page', 'מועד אחרון לא צוין — משאירים פרטים בדף'), elig: {localities: ['דימונה'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma', 'cert', 'mechina'], name: tr('Kiryat Shmona — Mifal HaPais supplementary scholarship', 'קריית שמונה — מלגה משלימה של מפעל הפיס'), url: 'https://www.k-8.co.il/he/articles/item/7974/', src: tr('Kiryat Shmona municipality — young adults unit', 'עיריית קריית שמונה — יחידת הצעירים'),
        desc: tr('₪5,000 supplementary scholarship for 140 hours of social volunteering by 31 Jul 2027. Not with another Mifal HaPais scholarship.', '5,000 ₪ מלגה משלימה תמורת 140 שעות התנדבות חברתית עד 31.7.2027. לא יחד עם מלגת פיס אחרת.'), who: tr('Kiryat Shmona residents in a degree, teaching cert, practical engineering, vocational training or mechina', 'תושבי קריית שמונה בתואר, תעודת הוראה, הנדסאים, הכשרות מקצועיות או מכינה'), when: tr('2026-27: until 30 Nov 2026', 'תשפ"ז: עד 30.11.2026'), elig: {localities: ['קריית שמונה'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: 'gordon', degree: ['ba', 'ma'], name: tr('Beit She\'an — municipal + Mifal HaPais scholarship', 'בית שאן — מלגת העירייה ומפעל הפיס'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page (municipal list)', 'האקדמית גורדון — דף המלגות (רשימת הרשויות)'),
        desc: tr('₪10,000 for 140 hours, BA or MA. With Beit She\'an municipality, Gordon and Mifal HaPais.', '10,000 ₪ תמורת 140 שעות, תואר ראשון או שני. עיריית בית שאן, גורדון ומפעל הפיס.'), who: tr('Beit She\'an residents', 'תושבי בית שאן'), when: tr('2026-27: closed 1 Oct 2026 — watch next year', 'תשפ"ז: נסגר 01.10.26 — לעקוב לשנה הבאה'), elig: {localities: ['בית שאן'], study: true, needsCheck: 'institution'}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Yokneam — social-involvement scholarship', 'יקנעם — מלגת מעורבות חברתית'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page (municipal list)', 'האקדמית גורדון — דף המלגות (רשימת הרשויות)'),
        desc: tr('₪10,000 for 140 hours of community volunteering, 2026-27. Municipal scholarships coordinator 050-4901814.', '10,000 ₪ תמורת 140 שעות התנדבות בקהילה, תשפ"ז. רכזת המלגות בעיריית יקנעם 050-4901814.'), who: tr('Yokneam resident students', 'סטודנטים תושבי יקנעם'), when: tr('2026-27: closed 11 Oct 2026 — watch next year', 'תשפ"ז: נסגר 11.10.26 — לעקוב לשנה הבאה'), elig: {localities: ['יקנעם עילית'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: 'gordon', degree: ['ba', 'ma'], name: tr('Migdal HaEmek — "Involved in the community" scholarship', 'מגדל העמק — מלגת "מעורבים בקהילה"'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page (municipal list)', 'האקדמית גורדון — דף המלגות (רשימת הרשויות)'),
        desc: tr('₪10,000 for 140 hours a year (3–4 hours a week) in municipal departments. For BA/MA students with a social or educational orientation at Emek Yezreel, Oranim or Gordon. 04-6443025.', '10,000 ₪ תמורת 140 שעות בשנה (3–4 שעות בשבוע) במחלקות העירייה. לסטודנטים לתואר ראשון או שני עם אוריינטציה חברתית או חינוכית בעמק יזרעאל, אורנים או גורדון. 04-6443025.'), who: tr('Migdal HaEmek resident students', 'סטודנטים תושבי מגדל העמק'), when: tr('2026-27: closed 7 Sep — watch next year', 'תשפ"ז: נסגר 7/9 — לעקוב לשנה הבאה'), elig: {localities: ['מגדל העמק'], study: true, needsCheck: 'institution'}, tags: {goals: ['study'], fields: ['education', 'psych_social'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: 'gordon', degree: ['ba', 'ma'], name: tr('Nof HaGalil — community scholarship', 'נוף הגליל — מלגה תמורת מעורבות בקהילה'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page (municipal list)', 'האקדמית גורדון — דף המלגות (רשימת הרשויות)'),
        desc: tr('₪10,000 for 140 hours of community volunteering. With Gordon, the Nof HaGalil youth centre and Mifal HaPais. 04-6057598 (WhatsApp too).', '10,000 ₪ תמורת 140 שעות התנדבות בקהילה. בשיתוף גורדון, מרכז צעירים נוף הגליל ומפעל הפיס. 04-6057598 (גם וואטסאפ).'), who: tr('Nof HaGalil resident students', 'סטודנטים תושבי נוף הגליל'), when: tr('See the page for dates', 'מועדים לפי הדף'), elig: {localities: ['נוף הגליל'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Hof HaCarmel Regional Council — council scholarship programme', 'מועצה אזורית חוף הכרמל — תכנית המלגות המועצתית'), url: 'https://www.gordon.ac.il/contentpage/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%9B%D7%9C%D7%9B%D7%9C%D7%99', src: tr('Gordon College scholarships page (municipal list)', 'האקדמית גורדון — דף המלגות (רשימת הרשויות)'),
        desc: tr('One place for scholarships relevant to Hof HaCarmel students: council departments, youth villages, NGOs and schools in the council, plus links to more.', 'ריכוז המלגות לסטודנטים מחוף הכרמל: מחלקות המועצה, כפרי הנוער, עמותות ובתי ספר במועצה, וקישורים למלגות נוספות.'), who: tr('Students living in Hof HaCarmel council communities', 'סטודנטים מיישובי המועצה האזורית חוף הכרמל'), when: tr('2026-27: extended to 25 Jul 2026 (closed) — watch next year', 'תשפ"ז: הוארך עד 25.7.26 (נסגר) — לעקוב לשנה הבאה'), elig: {region: ['haifa'], study: true, needsCheck: 'terms'}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Modi\'in-Maccabim-Re\'ut — municipal scholarship tracks (special consideration for reservists)', 'מודיעין-מכבים-רעות — מסלולי מלגות עירוניים (התייחסות מיוחדת למילואים)'), url: 'https://www.modiin.muni.il/modiinwebsite/ChannelArticleNews.aspx?PageID=938_12336', src: tr('Modi\'in-Maccabim-Re\'ut municipality — news, 8 Sep 2026', 'עיריית מודיעין-מכבים-רעות — ידיעה מ-08/09/2026'),
        desc: tr('About ₪1.5 million to resident students. Municipal track: 30–50 hours, can grow up to ₪10,000. "Involved in the community" with Mifal HaPais: ₪10,000 for 140 hours. Youth-movement guiding track: ₪10,000. Reservists get special consideration (details in the terms).', 'כ-1.5 מיליון ₪ לסטודנטים תושבי העיר. מסלול עירוני: 30–50 שעות, אפשר להגדיל עד 10,000 ₪. "מעורבים בקהילה" עם מפעל הפיס: 10,000 ₪ תמורת 140 שעות. מסלול הדרכה בתנועות נוער: 10,000 ₪. התייחסות מיוחדת למשרתי מילואים (פירוט בתנאים).'), who: tr('Modi\'in-Maccabim-Re\'ut resident students', 'סטודנטים תושבי מודיעין-מכבים-רעות'), when: tr('2026-27: closed 11 Oct 2026 — watch next year', 'תשפ"ז: נסגר 11.10.26 — לעקוב לשנה הבאה'), elig: {localities: ['מודיעין מכבים רעות'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Ra\'anana — municipal social-involvement scholarship', 'רעננה — מלגת מעורבות חברתית עירונית'), url: 'https://www.raanana.muni.il/young-complex/young-students/cityscholarship/', src: tr('Ra\'anana municipality — young adults complex', 'עיריית רעננה — מתחם הצעירים'),
        desc: tr('₪10,000 with Mifal HaPais for 140 hours (Oct 2026 – Jul 2027), paid ₪5,000 in May after 90 hours and ₪5,000 in November. Residents for at least 2 years, full military or national service, BA/MA (CHE) or MAHAT. Lottery among eligible applicants. 09-7738968.', '10,000 ₪ עם מפעל הפיס תמורת 140 שעות (אוקטובר 2026 – יולי 2027), 5,000 ₪ במאי אחרי 90 שעות ו-5,000 ₪ בנובמבר. תושבים שנתיים לפחות, שירות צבאי או לאומי מלא, תואר ראשון/שני (מל"ג) או מה"ט. הגרלה בין הזכאים. 09-7738968.'), who: tr('Ra\'anana residents (2+ years) after full service', 'תושבי רעננה (שנתיים+) אחרי שירות מלא'), when: tr('2026-27: 1–31 Aug 2026 (closed) — watch next year', 'תשפ"ז: 1.8–31.8.2026 (נסגר) — לעקוב לשנה הבאה'), elig: {localities: ['רעננה'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'cert'], name: tr('Herzliya — municipal study scholarship (up to ₪5,000)', 'הרצליה — מלגת לימודים עירונית (עד 5,000 ₪)'), url: 'https://herzliya.muni.il/110/', src: tr('Herzliya municipality', 'עיריית הרצליה'),
        desc: tr('Up to ₪5,000 (scholarship committee) for up to about 50 hours in Herzliya. BA or practical-engineer/technician students after full military or national service (or exemption), with income per person up to the minimum wage + 20%.', 'עד 5,000 ₪ (ועדת מלגות) תמורת עד כ-50 שעות בהרצליה. תואר ראשון או הנדסאי/טכנאי, אחרי שירות צבאי או לאומי מלא (או פטור), הכנסה לנפש עד שכר מינימום + 20%.'), who: tr('Herzliya residents', 'תושבי הרצליה'), when: tr('Last round 16.12.25–16.01.26; page says registration opens at the end of 2026', 'סבב קודם 16.12.25–16.01.26; בדף: "הרישום ייפתח בסוף שנת 26"'), elig: {localities: ['הרצליה'], study: true, needBased: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma', 'cert'], name: tr('Kfar Saba — Shoshana & Pinchas Sapir Fund scholarship', 'כפר סבא — מלגת קרן שושנה ופנחס ספיר'), url: 'https://forms.kfar-saba.muni.il/3645/', src: tr('Kfar Saba municipality — Sapir scholarship 2026-27 form', 'עיריית כפר סבא — טופס מלגת ספיר תשפ"ז'),
        desc: tr('Up to ₪10,000 with Mifal HaPais for 140 hours (70 by 31 Mar 2027, 70 by 30 Jun 2027). BA/MA, teaching certificate or arts studies; personal interview.', 'עד 10,000 ₪ עם מפעל הפיס תמורת 140 שעות (70 עד 31.03.27, 70 עד 30.6.2027). תואר ראשון/שני, תעודת הוראה או לימודי אומנויות; ראיון אישי.'), who: tr('Kfar Saba resident students', 'סטודנטים תושבי כפר סבא'), when: tr('2026-27: 7 Sep – 11 Oct 2026 (closed) — watch next year', 'תשפ"ז: 07.09.26–11.10.26 (נסגר) — לעקוב לשנה הבאה'), elig: {localities: ['כפר סבא'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Rehovot — municipal scholarships (reserve days count as activity hours)', 'רחובות — מלגות עירוניות (ימי מילואים נחשבים כשעות פעילות)'), url: 'https://www.rehovot.muni.il/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%A2%D7%99%D7%A8%D7%95%D7%A0%D7%99%D7%95%D7%AA-%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%95%D7%AA-%D7%95%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D/', src: tr('Rehovot municipality', 'עיריית רחובות'),
        desc: tr('Reservists eligible for the community or municipal scholarship can have part of their reserve hours recognised as community-activity hours. Community scholarship: November–December. Municipal scholarship with Perach: September–November. Amounts not on the page.', 'משרתי מילואים הזכאים למלגה קהילתית או עירונית יכולים לקבל הכרה בחלק משעות המילואים כשעות פעילות. מלגה קהילתית: נובמבר–דצמבר. מלגה עירונית עם פר"ח: ספטמבר–נובמבר. הסכומים לא בדף.'), who: tr('Rehovot resident students', 'סטודנטים תושבי רחובות'), when: tr('Community scholarship: Nov–Dec (check the youth platform for exact dates)', 'מלגה קהילתית: נובמבר–דצמבר (תאריכים מדויקים בפלטפורמה לצעירי רחובות)'), elig: {localities: ['רחובות'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Petah Tikva — "Lions of the City" scholarship for combat reservists', 'פתח תקווה — מלגת "אריות העיר" למשרתי מילואים במערך הלוחם'), url: 'https://www.petah-tikva.muni.il/books/petah-tikva146/9/', src: tr('Petah Tikva municipality — scholarships booklet', 'עיריית פתח תקווה — חוברת מלגות'),
        desc: tr('₪2,000, no activity hours. Resident students who served in the combat array, activity level A or A+, at least 50 days in the last year. Same booklet: a ₪3,000 socio-economic city scholarship (income up to ₪4,000 per person, no hours).', '2,000 ₪ ללא שעות פעילות. סטודנטים תושבי העיר ששירתו במערך הלוחם, רמת פעילות א או א+, לפחות 50 יום בשנה האחרונה. באותה חוברת: מלגת העיר על בסיס סוציו-אקונומי 3,000 ₪ (הכנסה עד 4,000 ₪ לנפש, בלי שעות).'), who: tr('Petah Tikva resident students', 'סטודנטים תושבי פתח תקווה'), when: tr('2026-27: 15 Aug – 15 Oct 2026 (closed), paid 1 Apr 2027 — watch next year', 'תשפ"ז: 15.8.26–15.10.26 (נסגר), תשלום 1.4.27 — לעקוב לשנה הבאה'), elig: {localities: ['פתח תקווה'], reservist: true, study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Be\'er Sheva — "Re-Start" scholarship for Tzav 8 reservists', 'באר שבע — מלגת Re-Start למשרתי מילואים בצו 8'), url: 'https://www.yb7.org.il/%D7%9E%D7%9C%D7%92%D7%95%D7%AA-%D7%A1%D7%98%D7%90%D7%A8%D7%98-%D7%90%D7%A4/%D7%9E%D7%9C%D7%92%D7%AA-re-start-%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9E%D7%A0%D7%99%D7%A7%D7%99%D7%9D', src: tr('Be\'er Sheva Youth (municipal youth centre)', 'צעירים באר שבע'),
        desc: tr('For students who served or serve in the reserves under emergency order (Tzav 8) in Swords of Iron. Montreal Jewish federation with the city of Be\'er Sheva. Amount and full terms are behind the details link — not verified for 2026-27.', 'לסטודנטים ששירתו או משרתים במילואים בצו 8 ב"חרבות ברזל". פדרציית קנדה-מונטריאול יחד עם העיר באר שבע. הסכום והתנאים המלאים בקישור הפרטים — לא אומתו לתשפ"ז.'), who: tr('Be\'er Sheva resident reservist students', 'סטודנטים תושבי באר שבע משרתי מילואים'), when: tr('See the page', 'לפי הדף'), elig: {localities: ['באר שבע'], reservist: true, study: true, needsCheck: 'terms'}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'foundation', inst: null, degree: ['ba', 'ma', 'cert'], name: tr('Eilat — "Keren Eilat" tuition scholarship', 'אילת — מלגת "קרן אילת" לשכר לימוד'), url: 'https://yeilat.co.il/keilat2627/assets/docs/nohel-criteria-tshpz.pdf', src: tr('Keren Eilat 2026-27 procedure (official PDF, Eilat youth site)', 'נוהל קרן אילת תשפ"ז (PDF רשמי, אתר צעירי אילת)'),
        desc: tr('Funds tuition (with Mifal HaPais: a full study scholarship). Eilat residents after full military/national/civic service; a track taught in Eilat must be studied in Eilat; income test ₪8,000 per person (as a rule); community volunteering in Eilat by 31 Jul 2027; full degree. BGU Eilat campus students apply via the BGU dean (08-6304506).', 'מימון שכר לימוד (עם מפעל הפיס: מלגת לימודים מלאה). תושבי אילת אחרי שירות צבאי/לאומי/אזרחי מלא; מסלול שנלמד באילת — חובה ללמוד באילת; מבחן הכנסה 8,000 ₪ לנפש (ככלל); התנדבות בקהילה באילת עד 31.7.2027; תואר מלא. סטודנטים בקמפוס בן-גוריון באילת — דרך דיקנט BGU (08-6304506).'), who: tr('Eilat residents', 'תושבי אילת'), when: tr('2026-27 procedure — see the page for dates', 'נוהל תשפ"ז — מועדים לפי הדף'), elig: {localities: ['אילת'], study: true, needBased: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma', 'cert'], name: tr('Netivot — municipal scholarship for 2025-26 students (open now)', 'נתיבות — מלגה עירונית על שנה"ל תשפ"ו (פתוח עכשיו)'), url: 'https://www.netivot.muni.il/articles/item/9/', src: tr('Netivot municipality — education administration (published 28 Oct 2026)', 'עיריית נתיבות — מנהל החינוך (פורסם 28.10.2026)'),
        desc: tr('For students who studied in 2025-26 (university, college, seminary, hesder or higher yeshiva) at least 12 weekly hours. Average gross income in Jan–Mar 2026: single up to ₪4,000; married up to ₪8,000 together (₪10,000 if both study); with children up to ₪10,000 (₪12,000). Not for those who got an expanded scholarship above ₪9,000 in 2024-25. Medicine students get an increased ₪5,000 (the base amount is not stated).', 'לסטודנטים שלמדו בתשפ"ו (אוניברסיטה, מכללה, סמינר, ישיבת הסדר או ישיבה גבוהה) 12 ש"ש לפחות. הכנסה ממוצעת ברוטו 1-3/2026: רווק/ה עד 4,000 ₪; נשואים יחד עד 8,000 ₪ (10,000 ₪ אם שניהם סטודנטים); עם ילדים עד 10,000 ₪ (12,000 ₪). לא למי שקיבל בתשפ"ה מלגה מורחבת מעל 9,000 ₪. סטודנטים לרפואה — מלגה מוגדלת של 5,000 ₪ (סכום הבסיס לא מצוין).'), who: tr('Netivot residents', 'תושבי נתיבות'), when: tr('Apply 15 Oct 2026 – 15 Jan 2027 (online form; documents: study and tuition confirmations, Jan–Mar 2026 payslips and bank statements, ID with appendix)', 'הגשה 15.10.26–15.1.27 (טופס מקוון; מסמכים: אישור לימודים ותשלום שכ"ל, תלושים ודפי בנק 1-3/26, ת"ז עם ספח)'), elig: {localities: ['נתיבות'], study: true, needBased: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba', 'ma'], name: tr('Eshkol Regional Council — Eshkol, Mifal HaPais and "Tkuma" scholarships', 'מועצה אזורית אשכול — מלגות אשכול, מפעל הפיס ו"תקומה"'), url: 'https://eshkol.info/uploads/n/1785906108.8110.pdf', src: tr('Eshkol Regional Council — 2026-27 scholarships booklet (official PDF)', 'מועצה אזורית אשכול — חוברת מלגות תשפ"ז (PDF רשמי)'),
        desc: tr('Eshkol scholarship ₪5,000 for 70 hours; Mifal HaPais ₪10,000 for 140 hours; "Tkuma" ₪7,500 for 60 hours in community projects (ages 18–35 living within 7 km of the Gaza border fence). One scholarship only; residents since 2024; after army/national service; CHE institution; interview. Council reservist-affairs coordinator: 054-5437197.', 'מלגת אשכול 5,000 ₪ תמורת 70 שעות; מפעל הפיס 10,000 ₪ תמורת 140 שעות; "תקומה" 7,500 ₪ תמורת 60 שעות בפרויקטים קהילתיים (גילאי 18–35 שגרים עד 7 ק"מ מגדר הרצועה). מלגה אחת בלבד; תושבים משנת 2024; בוגרי צבא/שירות לאומי; מוסד מל"ג; ראיון. רכזת תחום מילואים במועצה: 054-5437197.'), who: tr('Residents of Eshkol council communities', 'תושבי יישובי המועצה האזורית אשכול'), when: tr('2026-27: closed 1 Sep 2026 — watch next year. Scholarships coordinator 0547-915447', 'תשפ"ז: נסגר 1.9.2026 — לעקוב לשנה הבאה. רכזת מלגות 0547-915447'), elig: {region: ['south'], periphery: true, study: true, needsCheck: 'terms'}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'},
      {group: 'city', kind: 'municipality', inst: null, degree: ['ba'], name: tr('Kiryat Malachi — municipal student scholarship 2026-27', 'קריית מלאכי — מלגה עירונית לסטודנטים תשפ"ז'), url: 'https://www.k-m.org.il/%D7%9E%D7%9C%D7%92%D7%94-%D7%A2%D7%99%D7%A8%D7%95%D7%A0%D7%99%D7%AA-%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D-%D7%99%D7%95%D7%AA-%D7%AA%D7%A9%D7%A4-%D7%94/', src: tr('Kiryat Malachi municipality — official page', 'עיריית קריית מלאכי — דף רשמי'),
        desc: tr('₪3,000 for 15 hours of community involvement (to finish by 6 Dec 2026). BA at a CHE institution, at least 12 weekly hours; no other funding above ₪8,000; not for those eligible for the free first year; reservists who got the Defense Ministry scholarship cannot get it at the same time. Priority to students living in the old neighborhoods.', '3,000 ש"ח תמורת 15 שעות מעורבות קהילתית (לסיים עד 6.12.26). תואר ראשון במוסד מל"ג, 12 ש"ע לפחות; ללא מימון אחר מעל 8,000 ש"ח; לא למי שזכאי לשנה ראשונה חינם; משרתי מילואים שקיבלו מלגה ממשרד הביטחון אינם זכאים במקביל. עדיפות לסטודנטים שגרים בשכונות הוותיקות.'), who: tr('Kiryat Malachi residents', 'תושבי קריית מלאכי'), when: tr('Registration 8 Oct – 5 Nov 2026; closed early when the quota filled — waiting list only', 'הרשמה 8.10–5.11.2026; נסגרה כשהתמלאה המכסה — רשימת המתנה בלבד'), elig: {localities: ['קריית מלאכי'], study: true}, tags: {goals: ['study'], needs: ['money']}, checked: '2026-12-02'}
    ];
    const SCH_GROUPS = () => [['gov', tr('Mimadim and government', 'ממדים וממשלה'), 'gift'], ['periphery', tr('Periphery', 'פריפריה'), 'home'], ['funds', tr('Foundations', 'קרנות'), 'star'], ['institution', tr('Your institution', 'מוסד הלימודים'), 'bulb'], ['city', tr('Municipality', 'עירייה'), 'person']];
    // "closes in N days" / "closed" from the last date in a scholarship's window text — always relative to today
    const MON = {jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11};
    function schEnd(when) {
      const t = String(when || '');
      if (/נסגר|closed/i.test(t)) return null; // already stated honestly in the text
      let last = null, m;
      const reHe = /(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)/g; while ((m = reHe.exec(t))) last = new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 23, 59);
      const reEn = /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})/gi; while ((m = reEn.exec(t))) last = new Date(+m[3], MON[m[2].slice(0, 3).toLowerCase()], +m[1], 23, 59);
      return last;
    }
    function schClock(when) {
      const end = schEnd(when); if (!end) return null;
      const days = Math.ceil((end - new Date()) / 864e5);
      if (days < 0) return h('span', {class: 'sch-clock is-closed'}, tr(' · window closed', ' · החלון נסגר'));
      if (days <= 45) return h('span', {class: 'sch-clock is-soon'}, days <= 1 ? tr(' · last day', ' · יום אחרון') : tr(' · closes in ' + days + ' days', ' · נסגר בעוד ' + days + ' ימים'));
      return null;
    }
    function scholarships() {
      const wrap = h('div');
      const q = h('input', {type: 'search', placeholder: tr('Search a scholarship…', 'חיפוש מלגה…'), 'aria-label': tr('Search scholarships', 'חיפוש מלגות')});
      const list = h('div');
      const fmt = d => new Date(d).toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', year: 'numeric'});
      // catalog v5 §ט.2: the engine decides (TCBenefits.evaluate on the row's elig). The old regex on the "who" line is only a
      // fallback for when the engine did not load, and no longer matches on the word "reserves" (build spec E8).
      const schEv = s => s.elig ? EV(s) : null;
      const why = s => { const r0 = schEv(s); if (r0) return r0.status === 'fit' ? (noteText(r0.notes).length ? noteText(r0.notes) : [tr('your details', 'הפרטים שלך')]) : [];
        if (!s.who) return []; if (/Yiud 44|ייעוד 44/.test(s.name)) return []; /* Yiud 44 depends on the institution being in a priority area, not on residence or reserves — do not auto-match. */ const w = s.who.toLowerCase(), r = [];
        if (P.service === 'combat' && /combat|לוחמ|קרבי/.test(w)) r.push(tr('combat service', 'שירות קרבי'));
        if (P.service === 'support' && /תומכי לחימה|combat support/.test(w)) r.push(tr('combat support', 'תומך לחימה'));
        if (P.lone && /בודד|lone/.test(w)) r.push(tr('lone soldier', 'חייל בודד'));
        if (P.periphery && (s.group === 'periphery' || /פריפריה|periphery/.test(w))) r.push(tr('periphery', 'פריפריה'));
        if (P.minority && /מיעוט|ערב|דרוז|בדוא|צ'רקס|צ׳רקס|minorit|arab|druze|bedouin|circassian/.test(w)) r.push(tr('minority communities', 'בני מיעוטים'));
        return r; };
      const schStatus = s => { const r0 = schEv(s); return r0 ? r0.status : (why(s).length ? 'fit' : 'check'); };
      const schScore = s => { const r0 = schEv(s); return r0 ? r0.score : 0; };
      const KIND_LABEL = {government: tr('Government', 'ממשלה'), university: tr('Universities', 'אוניברסיטאות'), college: tr('Colleges', 'מכללות'), municipality: tr('Municipalities', 'רשויות'),
        foundation: tr('Foundations', 'קרנות'), nonprofit: tr('Nonprofits', 'עמותות'), mechina: tr('Mechinot', 'מכינות'), corporate: tr('Companies', 'חברות')};
      // personal shortlist (on device), keyed by the scholarship's name
      const isSaved = s => Array.isArray(P.schSaved) && P.schSaved.includes(s.name);
      const toggleSaved = s => { P.schSaved = Array.isArray(P.schSaved) ? P.schSaved : []; const k = P.schSaved.indexOf(s.name); if (k >= 0) P.schSaved.splice(k, 1); else { P.schSaved.push(s.name); try { saveAction(tr('Check scholarship: ', 'לבדוק מלגה: ') + s.name, [s.desc, s.when, s.url].filter(Boolean).join('\n')); } catch (_) {} } store(); steady(paint, '.plus-sch-group:not(.sch-saved) [data-sch="' + String(s.name).replace(/["\\]/g, '') + '"]'); };
      const star = s => h('button', {type: 'button', class: 'sch-star' + (isSaved(s) ? ' on' : ''), 'aria-pressed': String(isSaved(s)), 'aria-label': isSaved(s) ? tr('Remove from my list', 'להסיר מהרשימה שלי') : tr('Save to my list', 'לשמור ברשימה שלי'), onclick: () => toggleSaved(s)}, isSaved(s) ? '★' : '☆');
      const card = s => { const st0 = schStatus(s); return h('article', {class: 'plus-sch' + (st0 === 'fit' ? ' plus-sch-match' : '') + (st0 === 'no' ? ' plus-sch-no' : ''), 'data-sch': String(s.name).replace(/["\\]/g, '')},
        st0 === 'fit' ? h('p', {class: 'plus-sch-why'}, tr('Fits your details: ', 'מתאים לפי הפרטים שלך: ') + why(s).join(', ')) : null,
        h('div', {class: 'plus-sch-top'}, star(s), h('strong', {}, s.name), s.url ? h('span', {class: 'plus-badge-ok'}, tr('Official link', 'קישור רשמי')) : ((s.group === 'institution' || s.group === 'city') ? null : h('span', {class: 'plus-badge-check'}, tr('To check', 'לבדיקה')))),
        // every card says where it stands for this person, and what kind of source it is (catalog v5 §ב.6)
        h('div', {class: 'sch-labels'}, h('span', {class: 'bn-badge bn-badge-' + st0}, st0 === 'fit' ? (s.elig && s.elig.maybe ? tr('May fit you · check', 'ייתכן שמתאים לך · לבדוק') : tr('Fits you', 'מתאים לך')) : st0 === 'no' ? tr('Not eligible', 'לא זכאי') : tr('Worth checking', 'כדאי לבדוק')),
          s.kind && KIND_LABEL[s.kind] ? h('span', {class: 'sch-kind-tag'}, KIND_LABEL[s.kind]) : null,
          st0 === 'check' && schEv(s) && checkText(schEv(s).notes) ? h('small', {class: 'plus-muted'}, checkText(schEv(s).notes)) : null),
        s.when ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('When: ', 'מתי: ')), s.when, schClock(s.when)) : null,
        (() => { const d = h('details', {class: 'plus-sch-more'}, h('summary', {}, tr('Details: what it is and who it is for', 'פרטים: מה זה ולמי'))); d.addEventListener('toggle', () => { if (d.open && d.children.length < 2) d.append(
          h('p', {}, s.desc), s.who ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Who: ', 'למי: ')), s.who) : '',
          h('p', {class: 'plus-sch-meta plus-muted'}, tr('Checked: ', 'נבדק: ') + fmt(s.checked || CHECKED) + (s.src ? ', ' + tr('Source: ', 'מקור: ') + s.src : ''))); }); return d; })(),
        h('div', {class: 'plus-row'}, s.url ? ext(tr('To the official page', 'לעמוד הרשמי'), s.url) : null)); };
      // long groups show their first few and a "show all" (the open ones are remembered while on the page)
      const SCH_SHOW = 4, schOpenGroups = new Set();
      const capList = (key, arr) => { if (arr.length <= SCH_SHOW || schOpenGroups.has(key)) return arr.map(card);
        const more = btn(tr('Show all ' + arr.length, 'להציג את כל ה-' + arr.length), () => { schOpenGroups.add(key); paint(); }, 'plus-link plus-sch-showall');
        return arr.slice(0, SCH_SHOW).map(card).concat([more]); };
      const toggle = (key, label) => { const c = h('input', {type: 'checkbox'}); c.checked = !!P[key]; c.addEventListener('change', () => { P[key] = c.checked; store(); paint(); }); return h('label', {class: 'plus-sch-tg'}, c, h('span', {}, label)); };
      const mine = h('div');
      const schChips = h('div', {class: 'plus-chips sch-filter', role: 'group', 'aria-label': tr('Filter scholarships', 'סינון מלגות')});
      const kindChips = h('div', {class: 'plus-chips sch-kind', role: 'group', 'aria-label': tr('Filter by source', 'סינון לפי סוג המקור')});
      const paint = () => {
        const t = q.value.trim().toLowerCase();
        const matches = SCH().filter(s => schStatus(s) === 'fit');
        const schGaps = (() => { try { return gapsCard(SCH().filter(s => s.elig && schStatus(s) === 'check'), tr('scholarships', 'מלגות')); } catch (_) { return null; } })();
        mine.replaceChildren(schGaps || '', h('section', {class: 'plus-card plus-sch-mine'},
          h('strong', {}, tr('Your details', 'הפרטים שלך')),
          h('p', {class: 'plus-muted'}, P.service ? tr('Service type: ', 'סוג שירות: ') + (KB && KB.SERVICE_LABEL ? (KB.SERVICE_LABEL[P.service] || P.service) : P.service) : tr('Service type not set, set it in "What am I entitled to".', 'סוג השירות לא הוגדר, אפשר להגדיר ב"מה מגיע לי".')),
          h('div', {class: 'plus-sch-tgs'}, toggle('lone', tr('Lone soldier', 'חייל/ת בודד/ה')), toggle('periphery', tr('I live in the periphery', 'מגורים בפריפריה / אזור סיוע')), toggle('minority', tr('Arab / Druze / Bedouin / Circassian', 'בני מיעוטים (ערבים, דרוזים, בדואים, צ\'רקסים)')), toggle('reservist', tr('Reservist', 'משרת/ת מילואים'))),
          matches.length ? h('p', {class: 'plus-sch-count'}, tr(matches.length + ' scholarships match your details (marked in green below).', matches.length + ' מלגות מתאימות לפרטים שלך (מסומנות בירוק למטה).'))
            : h('p', {class: 'plus-muted'}, tr('No scholarship is specifically for your details, the general ones below are open to many.', 'אין מלגה שמיועדת במיוחד לפרטים שלך, הכלליות למטה פתוחות לרבים.'))));
        const passK = s => !P.schKind || s.kind === P.schKind;
        const passF = s => { if (!passK(s)) return false; const f = P.schFilter || ''; if (f === 'mine') return schStatus(s) === 'fit'; if (f === 'check' || f === 'no') return schStatus(s) === f; if (f === 'saved') return isSaved(s); if (f === 'soon') { const e = schEnd(s.when); const d = e ? Math.ceil((e - new Date()) / 864e5) : -1; return d >= 0 && d <= 45; } return true; };
        const srch = s => (!t || (s.name + ' ' + s.desc + ' ' + s.who).toLowerCase().includes(t)) && passF(s);
        // filter chips with live counts
        const cnt = f => { const keep = P.schFilter; P.schFilter = f; const n = SCH().filter(passF).length; P.schFilter = keep; return n; };
        schChips.replaceChildren(...[['', tr('All', 'הכול')], ['mine', tr('Fits me', 'מתאים לי')], ['check', tr('Worth checking', 'כדאי לבדוק')], ['no', tr('Not eligible', 'לא זכאי')], ['soon', tr('Closing soon', 'נסגרות בקרוב')], ['saved', tr('Saved', 'שמורות')]].map(([f, label]) => [f, label, cnt(f)]).filter(([f, , n]) => n > 0 || f === '' || (P.schFilter || '') === f).map(([f, label, n]) =>
          h('button', {type: 'button', class: 'plus-chip' + ((P.schFilter || '') === f ? ' on' : ''), 'aria-pressed': String((P.schFilter || '') === f), onclick: () => { P.schFilter = f; store(); steady(paint, '.sch-filter'); }}, label + ' · ' + n)));
        // second row: the kind of source (government, universities, …); a chip with 0 is not shown
        const kindCnt = k => SCH().filter(s => !k || s.kind === k).length;
        kindChips.replaceChildren(...[['', tr('All sources', 'כל המקורות')]].concat(Object.keys(KIND_LABEL).map(k => [k, KIND_LABEL[k]])).map(([k, label]) => [k, label, kindCnt(k)]).filter(([k, , n]) => n > 0 || (P.schKind || '') === k).map(([k, label, n]) =>
          h('button', {type: 'button', class: 'plus-chip' + ((P.schKind || '') === k ? ' on' : ''), 'aria-pressed': String((P.schKind || '') === k), onclick: () => { P.schKind = k; store(); steady(paint, '.sch-kind'); }}, label + ' · ' + n)));
        const topMatches = SCH().filter(s => schStatus(s) === 'fit' && srch(s)).sort((a, b) => schScore(b) - schScore(a));
        const topSection = topMatches.length ? h('section', {class: 'plus-sch-group plus-sch-toppick'},
          h('h2', {class: 'plus-group-title'}, '' + tr('Matched to you', 'מותאם בשבילך')),
          h('p', {class: 'plus-muted'}, tr('These scholarships fit your details. Below are more that are open to many people.', 'המלגות האלה מתאימות לפרטים שלך. למטה יש עוד מלגות שפתוחות להרבה אנשים.')),
          ...capList('top', topMatches)) : null;
        // my shortlist first, soonest closing first
        const saved = SCH().filter(isSaved).sort((x, y) => { const ex = schEnd(x.when), ey = schEnd(y.when); return (ex ? ex.getTime() : Infinity) - (ey ? ey.getTime() : Infinity); });
        const savedSection = saved.length ? h('section', {class: 'plus-sch-group sch-saved'},
          h('h2', {class: 'plus-group-title'}, '★ ' + tr('My saved scholarships', 'המלגות השמורות שלי')),
          h('ul', {class: 'plus-contacts'}, saved.map(s => h('li', {}, h('div', {}, h('strong', {}, s.name), s.when ? h('small', {}, s.when, schClock(s.when)) : null), s.url ? ext(tr('Apply', 'להגשה'), s.url) : null)))) : null;
        // "not eligible by your details" stays visible but folded at the bottom — the profile may be wrong
        const noList = SCH().filter(s => srch(s) && schStatus(s) === 'no');
        const noSection = noList.length ? h('details', {class: 'plus-sch-group sch-no'}, h('summary', {}, tr('Not eligible by your details', 'לא זכאי לפי הפרטים שמילאת') + ' · ' + noList.length),
          h('p', {class: 'plus-muted'}, tr('Based on what you filled in. If something there is wrong, ', 'לפי מה שמילאת. אם משהו שם לא נכון, '), btn(tr('update your details', 'עדכון הפרטים'), () => showPage('onboarding'), 'plus-link'))) : null;
        // the folded "not eligible" list is built only when it is opened
        if (noSection) noSection.addEventListener('toggle', () => { if (noSection.open && !noSection.dataset.built) { noSection.dataset.built = '1'; noList.forEach(x => noSection.append(card(x))); } });;
        list.replaceChildren(...[savedSection, topSection].concat(SCH_GROUPS().map(([g, title, ic]) => {
          const items = SCH().filter(s => s.group === g && srch(s) && schStatus(s) === 'check');
          return items.length ? h('section', {class: 'plus-sch-group'}, h('h2', {class: 'plus-group-title'}, icon(ic, 'plus-ico-dot topic-study'), title), ...capList(g, items)) : null;
        })).concat([noSection]).filter(Boolean));
      };
      q.addEventListener('input', paint);
      put(wrap, section(tr('Scholarships for discharged soldiers', 'מלגות לחיילים משוחררים'),
        note(tr('Dates and amounts change every year. A scholarship marked "To check" has no official page we could find yet, so ask the college or a youth centre about it.', 'המועדים והסכומים משתנים כל שנה. מלגה עם התווית "לבדיקה" היא מלגה שעוד לא מצאנו לה עמוד רשמי, ולכן כדאי לברר עליה במוסד הלימודים או במרכז הצעירים.')), q),
        mine, schChips, kindChips, list, h('div', {class: 'plus-row'}, ctx.askButton ? ctx.askButton('study', tr('Which scholarships might fit me?', 'אילו מלגות אולי מתאימות לי?')) : null));
      paint();
      return wrap;
    }

    /* ================= PAYSLIP GUIDE ================= */
    const SLIP = [
      [tr('Base salary', 'שכר בסיס'), tr('Your agreed pay before additions. Check the hourly rate is not below minimum wage.', 'השכר המוסכם לפני תוספות. לבדוק שהתעריף לשעה לא נמוך משכר המינימום.')],
      [tr('Overtime', 'שעות נוספות'), tr('Hours beyond a normal day are paid extra.', 'שעות מעבר ליום רגיל משולמות בתוספת.')],
      [tr('Travel', 'נסיעות'), tr('Travel to work is usually reimbursed.', 'הוצאות נסיעה לעבודה בדרך כלל מוחזרות.')],
      [tr('Income tax', 'מס הכנסה'), tr('Check your discharge tax credit points appear. If not, form 101.', 'לבדוק שנקודות הזיכוי של השחרור מופיעות. אם לא, טופס 101.')],
      [tr('Credit points', 'נקודות זיכוי'), tr('The number of points; each one lowers your tax.', 'מספר הנקודות; כל נקודה מורידה מס.')],
      [tr('National Insurance + health tax', 'ביטוח לאומי + מס בריאות'), tr('Deducted automatically.', 'מנוכים אוטומטית.')],
      [tr('Pension', 'פנסיה'), tr('By law, pension contributions start after a set period at work. Make sure it appears when it should.', 'לפי החוק הפרשות לפנסיה מתחילות אחרי תקופה מסוימת בעבודה. לוודא שזה מופיע כשצריך.')],
      [tr('Vacation / sick balance', 'יתרת חופשה / מחלה'), tr('Days you have accumulated.', 'הימים שצברת.')],
      [tr('Gross and net', 'ברוטו ונטו'), tr('Gross = before deductions; net = what reaches your account.', 'ברוטו = לפני ניכויים; נטו = מה שנכנס לחשבון.')]
    ];
    function payslip() {
      const wrap = h('div');
      // personal check: how many credit points should show on THIS person's payslip
      (function expectedPoints() {
        const e = profileEstimate();
        const D = /^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null;
        const within = D ? new Date() < addMonths(D, 36) : null;
        const base = P.gender === 'f' ? 2.75 : P.gender === 'm' ? 2.25 : null; // resident points (+0.5 for women)
        const extra = e && e.points && within ? Math.max(e.points[0], e.points[1]) : 0;
        if (base == null && !extra) return;
        const fmt = n => String(Math.round(n * 100) / 100);
        const line = base != null
          ? tr('On your payslip look for about ' + fmt(base + extra) + ' credit points', gword('בתלוש שלך חפש בערך ', 'בתלוש שלך חפשי בערך ', 'בתלוש שלך כדאי לחפש בערך ') + fmt(base + extra) + ' נקודות זיכוי')
          : tr('Your discharge adds ' + extra + ' credit point(s) to the regular ones', 'השחרור מוסיף לך ' + extra + ' נקודות זיכוי על הרגילות');
        wrap.append(h('section', {class: 'plus-card slip-mine'},
          h('h3', {}, line),
          h('p', {class: 'plus-soft'}, (base != null ? tr('Regular resident points: ' + fmt(base) + '. ', 'נקודות רגילות לתושב/ת: ' + fmt(base) + '. ') : '') +
            (extra ? tr('Discharge points: ' + extra + ' (for 36 months from discharge, only if you asked on form 101).', 'נקודות שחרור: ' + extra + ' (ל-36 חודשים מהשחרור, רק אם ביקשת בטופס 101).') : '') +
            tr(' Fewer on the slip? Ask payroll — missed months come back as a tax refund.', ' פחות בתלוש? לפנות למחלקת השכר — חודשים שפוספסו חוזרים בהחזר מס.')),
          PAGES.taxcalc ? btn(tr('See what it\'s worth in shekels', 'לראות כמה זה שווה בשקלים'), () => showPage('taxcalc'), 'plus-link') : null));
      })();
      wrap.append(section(tr('Your first payslip, line by line', 'התלוש הראשון, שורה אחרי שורה'),
        h('dl', {class: 'plus-glossary'}, SLIP.flatMap(([t, d]) => [h('dt', {}, t), h('dd', {}, d)])),
        h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + ((R().tax_credit_points || {}).not_automatic || tr('Tax points are not automatic, ask on form 101.', 'נקודות הזיכוי לא אוטומטיות, מבקשים בטופס 101.'))),
        h('div', {class: 'plus-row'}, ext(tr('Workers\' rights (Kol Zchut)', 'זכויות עובדים (כל זכות)'), 'https://www.kolzchut.org.il/'), ext(tr('Tax Authority', 'רשות המסים'), (R().tax_credit_points || {}).official_url || 'https://www.gov.il/'))));
      if (!P.infoOnly) wrap.append(h('div', {class: 'plus-row'}, btn(tr('Something looks wrong, ask the Companion', 'משהו נראה לא תקין, לשאול את המלווה'), () => openTopic('money', tr('Help me check my payslip. ', 'תעזור לי לבדוק את התלוש שלי. ')), 'plus-btn')));
      wrap.append(verify());
      return wrap;
    }

    /* ================= GLOSSARY ================= */
    // [word, short meaning, other names (Hebrew + English, so both search), in-app page, official page] (brief P2-27)
    const HACH = 'https://www.hachvana.mod.gov.il', BTLU = 'https://www.btl.gov.il';
    const WORDS = [
      [tr('Grant (Ma\'anak)', 'מענק'), tr('Free money paid after discharge. Spend it as you like.', 'כסף חופשי שמשולם אחרי השחרור. משתמשים בו איך שרוצים.'), 'מענק שחרור grant discharge grant maanak', 'grantplan', HACH],
      [tr('Deposit (Pikadon)', 'פיקדון'), tr('Money saved for approved uses for 5 years; then released.', 'כסף שנשמר למטרות מאושרות במשך 5 שנים; אחרי זה משתחרר.'), 'פיקדון אישי deposit pikadon personal deposit', 'deposit', HACH],
      [tr('Unemployment benefit (Dmei avtala)', 'דמי אבטלה'), tr('A National Insurance payment for people looking for work who are not working, by conditions. In the first year after discharge part of the service counts towards the work period.', 'תשלום מביטוח לאומי למי שמחפש עבודה ולא עובד, לפי תנאים. בשנה הראשונה אחרי השחרור חלק מהשירות נספר לתקופת העבודה הנדרשת.'), 'אבטלה דמי אבטלה לשכת תעסוקה unemployment jobless avtala', 'total', BTLU],
      [tr('Preferred work', 'עבודה מועדפת'), tr('Work in approved sectors that earns a National Insurance grant.', 'עבודה בענפים מאושרים שמזכה במענק מביטוח לאומי.'), 'מועדפת עבודה מועדפת חקלאות מלונאות preferred work', 'total', BTLU],
      [tr('Mimadim', 'ממדים ללימודים'), tr('Tuition funding for eligible discharged soldiers.', 'מימון שכר לימוד לחיילים משוחררים זכאים.'), 'ממדים מימון לימודים שכר לימוד mimadim tuition', 'scholarships', HACH],
      [tr('Tax credit points', 'נקודות זיכוי'), tr('Lower your income tax. Ask on form 101.', 'מורידות את מס ההכנסה. מבקשים בטופס 101.'), 'נקודות זיכוי מס הכנסה tax credit points', 'taxcalc', ''],
      [tr('Form 101', 'טופס 101'), tr('The form you give an employer with your tax details.', 'הטופס שממלאים אצל המעסיק עם פרטי המס.'), '101 טופס מעסיק form 101 employer', 'taxcalc', ''],
      [tr('Tax coordination (Te\'um mas)', 'תיאום מס'), tr('Needed when you have two jobs, so tax is not overcharged.', 'נדרש כשיש שתי עבודות, כדי שלא ינכו יותר מדי מס.'), 'תיאום מס שתי עבודות tax coordination', 'taxcalc', ''],
      [tr('National Insurance exemption', 'פטור מביטוח לאומי'), tr('A limited period after discharge in which you may not need to pay National Insurance while not working.', 'תקופה מוגבלת אחרי השחרור שבה ייתכן שלא צריך לשלם ביטוח לאומי כשלא עובדים.'), 'ביטוח לאומי פטור דמי ביטוח national insurance exemption bituach leumi', 'deadlines', BTLU],
      [tr('Arnona exemption', 'פטור מארנונה'), tr('A municipal-tax exemption for a short time after discharge.', 'פטור ממסי העירייה (ארנונה) לתקופה קצרה אחרי השחרור.'), 'ארנונה עירייה arnona municipal tax', 'deadlines', ''],
      [tr('Personal area', 'אזור אישי'), tr('Your account on the Division site: amounts, requests, documents.', 'החשבון שלך באתר האגף: סכומים, בקשות, מסמכים.'), 'אזור אישי אגף personal area division', '', HACH],
      [tr('Eligibility (Zaka\'ut)', 'זכאות'), tr('Whether you meet the conditions for a right.', 'האם התנאים של זכות מסוימת מתקיימים אצלך.'), 'זכאות זכאי eligibility eligible', 'total', ''],
      [tr('Allowance (Kitzba)', 'קצבה'), tr('A regular payment, e.g. from National Insurance.', 'תשלום קבוע, למשל מביטוח לאומי.'), 'קצבה allowance benefit payment', '', BTLU]
    ];
    function glossary() {
      const wrap = h('div');
      const faq = (KB && KB.data && KB.data.faq) || [];
      // live search over words, other names (Hebrew + English) and questions (Hebrew-friendly: ignores quotes/geresh and case)
      const norm = x => String(x || '').toLowerCase().replace(/["'׳״]/g, '');
      const q = h('input', {type: 'search', placeholder: tr('Search a word or question (Hebrew or English)…', 'לחפש מילה או שאלה (בעברית או באנגלית)…'), 'aria-label': tr('Search the glossary', 'חיפוש במילון')});
      const dl = h('dl', {class: 'plus-glossary'}), faqBox = h('div'), empty = h('div', {'aria-live': 'polite'});
      const wordLinks = (go, url) => {
        const bits = [go && PAGES[go] ? btn(tr('Open the tool', 'לפתוח את הכלי') + (he() ? ' ‹' : ' ›'), () => showPage(go), 'plus-link') : null,
          url ? ext(tr('Official site', 'לאתר הרשמי'), url) : null].filter(Boolean);
        return bits.length ? h('div', {class: 'plus-row plus-glossary-links'}, ...bits) : null;
      };
      const paintG = () => {
        const words = norm(q.value).split(/\s+/).filter(Boolean), hit = t => words.every(w => norm(t).includes(w));
        const W = WORDS.filter(([t, d, syn]) => hit(t + ' ' + d + ' ' + (syn || ''))), F = faq.filter(f => hit(f.question + ' ' + f.answer));
        dl.replaceChildren(...W.flatMap(([t, d, , go, url]) => [h('dt', {}, t), h('dd', {}, d, wordLinks(go, url))]));
        faqBox.replaceChildren(...F.map(f => h('details', {class: 'plus-details', open: words.length ? true : null}, h('summary', {}, f.question), h('p', {}, f.answer))));
        empty.replaceChildren();
        if (words.length && !W.length && !F.length) empty.append(h('p', {class: 'plus-muted'}, tr('Nothing found — try another word.', 'לא נמצא — אפשר לנסות מילה אחרת.')),
          P.infoOnly ? null : btn(tr('Ask the Companion about "' + q.value.trim() + '"', 'לשאול את המלווה על "' + q.value.trim() + '"'), () => openTopic('rights', tr('What does "' + q.value.trim() + '" mean for a discharged soldier?', 'מה זה "' + q.value.trim() + '" ומה זה אומר לחייל משוחרר?')), 'plus-btn'));
      };
      q.addEventListener('input', paintG); paintG();
      wrap.append(h('div', {class: 'plus-search'}, q), empty);
      wrap.append(section(tr('Words that confuse everyone', 'מילים שמבלבלות את כולם'), dl));
      if (faq.length) wrap.append(section(tr('Common questions', 'שאלות נפוצות'), faqBox));
      return wrap;
    }


    /* ================= BATCH 2: life, work and progress tools ================= */
    function copyText(text) {
      try { navigator.clipboard.writeText(text).then(() => toast(tr('Copied ✓', 'הועתק ✓')), () => toast(tr('Could not copy', 'לא הצלחתי להעתיק'))); }
      catch (_) { toast(tr('Could not copy', 'לא הצלחתי להעתיק')); }
    }
    const steps = items => h('ol', {class: 'plus-list'}, items.map(x => h('li', {}, x)));

    /* First apartment */
    // a checklist you can tick during a real viewing / move (saved on device per list)
    function checkSteps(key, items) {
      P.aptChecks = P.aptChecks && typeof P.aptChecks === 'object' ? P.aptChecks : {};
      const done = () => P.aptChecks[key] || [];
      const ul = h('ul', {class: 'plus-check-list'});
      const paint = () => ul.replaceChildren(...items.map((t, n) => {
        const cb = h('input', {type: 'checkbox', checked: done().includes(n) || undefined, 'aria-label': t});
        cb.addEventListener('change', () => { const d = done().filter(x => x !== n); if (cb.checked) d.push(n); P.aptChecks[key] = d; store(); paint(); });
        return h('li', {class: done().includes(n) ? 'is-done' : ''}, h('label', {}, cb, h('span', {}, t)));
      }), h('li', {class: 'plus-muted'}, tr(done().length + ' of ' + items.length + ' done', done().length + ' מתוך ' + items.length + ' בוצעו')));
      paint();
      return ul;
    }
    function apartment() {
      const wrap = h('div');
      // 1) housing help that fits THIS person, straight from the registry (fits first, then worth checking)
      try {
        const M = window.TCBenefits ? window.TCBenefits.match() : null;
        // reservist-only help (e.g. the land discount) appears only for reservists (brief P1-19)
        const housing = M ? M.fits.concat(M.check).filter(x => x.item.cat === 'housing' && !(x.item.elig && (x.item.elig.reservist || x.item.elig.reserve) && !P.reservist)) : [];
        if (housing.length) {
          const fitIds = new Set(M.fits.map(x => x.item.id));
          wrap.append(section(tr('Housing help for you', 'סיוע בדיור בשבילך'),
            h('ul', {class: 'plus-contacts apt-help'}, housing.slice(0, 6).map(x => h('li', {},
              h('div', {}, h('strong', {}, bnL(x.item.title)), h('small', {}, fitIds.has(x.item.id) ? tr('Fits you', 'מתאים לך') : tr('Worth checking', 'כדאי לבדוק'))),
              x.item.source && x.item.source.url ? ext(tr('Details', 'פרטים'), x.item.source.url) : null))),
            PAGES.matches ? btn(tr('All my benefits', 'כל ההטבות שלי'), () => showPage('matches'), 'plus-link') : null));
        }
      } catch (_) {}
      // 2) quick affordability check — a common rule of thumb, stated as such
      (function rentCheck() {
        const inc = h('input', {type: 'number', inputmode: 'numeric', min: '0', step: '100', placeholder: '₪', 'aria-label': tr('Monthly net income', 'הכנסה חודשית נטו')});
        const out = h('p', {class: 'plus-soft', 'aria-live': 'polite'});
        const paint = () => {
          const v = Math.round(Number(inc.value) || 0);
          if (inc.value !== '' && v < 0) { out.textContent = tr('Income cannot be negative.', 'הכנסה לא יכולה להיות שלילית.'); return; }
          if (v > 200000) { out.textContent = tr('That is above what this rule of thumb is meant for (up to 200,000 ₪ a month).', 'זה מעבר למה שכלל האצבע הזה מיועד לו (עד 200,000 ₪ בחודש).'); return; }
          if (!v) { out.textContent = inc.value === '0' ? tr('With no income yet, start from the help options above and a shared apartment.', 'כשאין עדיין הכנסה, כדאי להתחיל מאפשרויות הסיוע למעלה ומדירת שותפים.') : tr('Type your monthly take-home pay (or what you expect).', 'כמה נכנס לך בחודש נטו (או כמה צפוי להיכנס)?'); return; }
          const lo = Math.round(v * 0.25 / 50) * 50, hi = Math.round(v * 0.33 / 50) * 50;
          out.textContent = tr('A common rule of thumb: rent of about ' + money(lo) + '–' + money(hi) + ' a month (25–33% of income), leaving room for bills, food and saving. Sharing an apartment lowers it a lot.',
            'כלל אצבע נפוץ: שכירות של בערך ' + money(lo) + '–' + money(hi) + ' בחודש (25%–33% מההכנסה), כדי שיישאר לחשבונות, אוכל וחיסכון. דירת שותפים מורידה את זה משמעותית.');
        };
        inc.addEventListener('input', paint); paint();
        wrap.append(section(tr('How much rent can I afford?', 'כמה שכירות מתאימה לתקציב שלי?'),
          h('label', {class: 'plus-field'}, h('span', {}, tr('Monthly net income', 'הכנסה חודשית נטו')), inc), out));
      })();
      wrap.append(
        note(tr('Paying rent: the personal deposit cannot pay rent — but the discharge grant (free money) can.', 'לתשלום שכירות: אי אפשר לשלם שכירות מהפיקדון האישי — אבל כן אפשר ממענק השחרור (כסף חופשי).')),
        section(tr('Before you sign', 'לפני שחותמים'), checkSteps('sign', [
          tr('Read the whole contract. Check rent, dates, who fixes what, and the exit/notice terms.', 'לקרוא את כל החוזה. לבדוק שכירות, תאריכים, מי מתקן מה, ותנאי יציאה והודעה מוקדמת.'),
          tr('Ask what guarantee is required: guarantors, bank guarantee, promissory note or cash deposit. Know the risk of each.', 'לשאול איזו ערבות נדרשת: ערבים, ערבות בנקאית, שטר חוב או פיקדון כספי. להבין את הסיכון בכל אחת.'),
          tr('The Fair Rent Law limits some demands (for example, the size of guarantees). Check on Kol Zchut.', 'חוק השכירות ההוגנת מגביל חלק מהדרישות (למשל גובה הערבויות). לבדוק ב"כל זכות".'),
          tr('Visit at different hours. Check water pressure, mould, noise, phone signal.', 'לבקר בשעות שונות. לבדוק לחץ מים, עובש, רעש, קליטה.')
        ]), ext(tr('Renting rights (Kol Zchut)', 'זכויות בשכירות (כל זכות)'), 'https://www.kolzchut.org.il/he/שכירות_דירה')),
        section(tr('Moving-in day', 'יום הכניסה'), checkSteps('movein', [
          tr('Photograph every room and existing damage; send the photos to the landlord.', 'לצלם כל חדר וכל נזק קיים, ולשלוח את התמונות לבעל הדירה.'),
          tr('Write down the electricity, water and gas meter readings.', 'לרשום את מוני החשמל, המים והגז.'),
          tr('Transfer arnona, electricity, water and gas to your name.', 'להעביר על שמך ארנונה, חשמל, מים וגז.'),
          tr('Ask the local authority for the arnona exemption if you are within 4 months of discharge.', 'לבקש ברשות המקומית פטור מארנונה, אם עוד לא עברו 4 חודשים מהשחרור.')
        ]), h('div', {class: 'plus-row'}, btn(tr('My dates', 'המועדים שלי'), () => showPage('deadlines'), 'plus-link'), btn(tr('Monthly budget', 'תקציב חודשי'), () => showPage('budgetplan'), 'plus-link'))),
        verify());
      return wrap;
    }

    /* Insurance */
    function insurance() {
      const rows = [
        [tr('Health fund (basic)', 'קופת חולים (בסיסי)'), tr('Required by law', 'חובה לפי חוק'), tr('Make sure you moved from IDF medical care to a health fund.', 'לוודא שעברת מהרפואה הצבאית לקופת חולים.')],
        [tr('Supplementary health', 'ביטוח משלים בקופה'), tr('Optional', 'לבחירה'), tr('Extra services at the health fund. Compare what you actually need.', 'שירותים נוספים בקופה. להשוות מה באמת צריך.')],
        [tr('Private health', 'ביטוח בריאות פרטי'), tr('Optional', 'לבחירה'), tr('Check for double coverage with the supplementary plan.', 'לבדוק כפל ביטוח מול המשלים.')],
        [tr('Car, compulsory', 'רכב, חובה'), tr('Required if you have a car', 'חובה אם יש רכב'), tr('Covers bodily injury only.', 'מכסה רק נזקי גוף.')],
        [tr('Car, third party / comprehensive', 'רכב, צד ג\' / מקיף'), tr('Recommended with a car', 'מומלץ עם רכב'), tr('Covers damage to others\' cars (third party) or also your own (comprehensive).', 'מכסה נזק לרכב של אחרים (צד ג\') או גם לרכב שלך (מקיף).')],
        [tr('Apartment contents', 'תכולת דירה'), tr('Optional', 'לבחירה'), tr('Covers your own belongings (theft, water damage, fire). Separate from third-party cover.', 'מכסה את החפצים שלך בדירה (גניבה, נזקי מים, שריפה). זה ביטוח נפרד מביטוח צד ג\'.')],
        [tr('Third-party liability (renters)', 'ביטוח צד ג\' לשוכרים'), tr('Sometimes required', 'לפעמים נדרש'), tr('Covers damage you cause to others or to the building. Some landlords ask for it in the lease — check the contract.', 'מכסה נזק שנגרם לאחרים או למבנה. יש בעלי דירות שדורשים אותו בחוזה — כדאי לבדוק בחוזה.')],
        [tr('Travel abroad', 'נסיעות לחו"ל'), tr('Strongly recommended', 'מומלץ מאוד'), tr('Check extreme sports and long-trip cover.', 'לבדוק כיסוי לספורט אתגרי ולטיול ארוך.')]
      ];
      // rows that matter for THIS person go first (by goals / living situation), marked
      let goals = [], living = ''; try { const p = window.TCProfile && window.TCProfile.get(); goals = (p && p.goals.selected) || []; living = (p && p.living.type) || ''; } catch (_) {}
      const rel = [false, false, false, goals.includes('driving'), goals.includes('driving'), goals.includes('own_place') || living === 'rent', goals.includes('big_trip')];
      rel[0] = true; // everyone must have a health fund
      const order = rows.map((r, k) => [r, k]).sort((x, y) => (rel[y[1]] ? 1 : 0) - (rel[x[1]] ? 1 : 0));
      return h('div', {}, section(tr('Which insurance do I need?', 'איזה ביטוח צריך?'),
        h('ul', {class: 'plus-contacts'}, order.map(([[n, need, d], k]) => h('li', {}, h('div', {}, h('strong', {}, n), rel[k] && k > 0 ? h('span', {class: 'bn-badge bn-badge-goal'}, tr('Relevant for you', 'רלוונטי לך')) : null, h('small', {}, d)), h('span', {class: 'plus-pill plus-soft'}, need)))),
        h('p', {}, tr('Check all your existing policies in one place on the Insurance Mountain ("Har HaBituach") site.', 'אפשר לראות את כל הביטוחים שלך במקום אחד באתר "הר הביטוח".')),
        ext(tr('Har HaBituach (Capital Market Authority)', 'הר הביטוח (רשות שוק ההון)'), 'https://harb.cma.gov.il/')), verify());
    }

    /* Ready-made letters */
    // Gendered verb for the writer's own voice: feminine/masculine by the saved gender, else a neutral slash form.
    const gv = (m, f, n) => P.gender === 'f' ? f : P.gender === 'm' ? m : (n || m);
    const LETTERS = () => [
      [tr('Short cover note', 'מכתב מקדים קצר'), tr('Hello [name],\nI am applying for the [role] position. I recently finished my ' + (P.service === 'national' ? 'national (civic) service' : 'military service') + '. During my service I worked as [role], where I [what you did / what you learned]. I would be glad to talk.\nThank you,\n[your name], [phone]',
        'שלום [שם],\nאני ' + gv('מגיש', 'מגישה', 'מגיש/ה') + ' מועמדות למשרת [תפקיד]. ' + (P.service === 'national' ? 'סיימתי לאחרונה שירות לאומי-אזרחי.' : 'סיימתי לאחרונה שירות צבאי.') + ' במהלך השירות ' + gv('שימשתי', 'שימשתי', 'שימשתי') + ' כ[תפקיד], ושם [מה עשית / מה למדת]. אשמח לשוחח.\nתודה,\n[השם שלך], [טלפון]')],
      [tr('Ask for form 106 / payslips', 'בקשת טופס 106 / תלושים'), tr('Hello,\nPlease send me form 106 for [year] and my payslips for [months], for a tax refund request.\nThank you,\n[your name], ID [number]',
        'שלום,\nאבקש לקבל טופס 106 לשנת [שנה] ותלושי שכר לחודשים [חודשים], לצורך בקשת החזר מס.\nתודה,\n[השם שלך], ת"ז [מספר]')],
      [tr('Ask for a preferred-work confirmation', 'בקשת אישור עבודה מועדפת'), tr('Hello,\nI worked at [workplace] from [date] to [date] as preferred work. Please give me the employer confirmation for National Insurance.\nThank you,\n[your name]',
        'שלום,\nעבדתי ב[מקום העבודה] מ-[תאריך] עד [תאריך] בעבודה מועדפת. אבקש אישור מעסיק עבור ביטוח לאומי.\nתודה,\n[השם שלך]')],
      [tr('Thank you after an interview', 'תודה אחרי ראיון'), tr('Hello [name],\nThank you for the interview today. I enjoyed hearing about [something from the interview] and I am still very interested in the role.\nBest,\n[your name]',
        'שלום [שם],\nתודה על הראיון היום. נהניתי לשמוע על [משהו מהראיון] ואני עדיין מאוד ' + gv('מעוניין', 'מעוניינת', 'מעוניין/ת') + ' בתפקיד.\nבברכה,\n[השם שלך]')],
      [tr('Arnona exemption request (local authority)', 'בקשה לפטור מארנונה (רשות מקומית)'), tr('Hello,\nI was discharged from regular service on [discharge date] and I live at [address] (rented / owned). I am requesting the arnona exemption for discharged soldiers (up to 4 months from discharge). Attached: my discharge certificate and the rental contract / ownership document.\nThank you,\n[your name], ID [number], phone [phone]',
        'שלום,\nהשתחררתי משירות סדיר בתאריך [תאריך שחרור] ואני ' + gv('גר', 'גרה', 'גר/ה') + ' בכתובת [כתובת] (בשכירות / בבעלות). אבקש פטור מארנונה לחיילים משוחררים (עד 4 חודשים מהשחרור). מצורפים תעודת השחרור וחוזה השכירות / מסמך בעלות.\nתודה,\n[השם שלך], ת"ז [מספר], טלפון [טלפון]')],
      [tr('Resignation notice', 'הודעה על סיום עבודה'), tr('Hello [name],\nI am giving notice that my last day of work will be [date]. Thank you for the opportunity.\n[your name]',
        'שלום [שם],\nאני ' + gv('מודיע', 'מודיעה', 'מודיע/ה') + ' שיום העבודה האחרון שלי יהיה [תאריך]. תודה על ההזדמנות.\n[השם שלך]')]
    ];
    function letters() {
      const wrap = h('div');
      wrap.append(note(tr('Replace the [brackets], then copy or share.', 'מחליפים את מה שבסוגריים [ ], ואז מעתיקים או משתפים.')));
      const phone = P.cv && P.cv.phone;
      const fill = t => { let x = t; if (P.name) x = x.replace(/\[השם שלך\]|\[Your name\]|\[your name\]/g, P.name);
        const cvRole = P.cv && P.cv.milRole; if (cvRole) x = x.replace(/\[תפקיד בשירות\]|\[role in service\]/g, cvRole);
        const tgt = P.cv && P.cv.headline; if (tgt) x = x.replace(/\[תפקיד\]|\[role\]/g, tgt);
        if (phone) x = x.replace(/\[טלפון\]|\[phone\]/g, phone);
        x = x.replace(/\[שנה\]|\[year\]/g, String(new Date().getFullYear() - 1)); // the last full tax year — the usual one to ask about
        const dd = /^\d{4}-\d{2}-\d{2}$/.test(P.dischargeDate || '') ? P.dischargeDate.split('-').reverse().join('.') : '';
        if (dd) x = x.replace(/\[תאריך שחרור\]|\[discharge date\]/g, dd);
        return x; };
      const leftToFill = t => (String(t).match(/\[[^\]\n]{1,40}\]/g) || []).length;
      if (P.name || phone || (P.cv && (P.cv.milRole || P.cv.headline))) wrap.append(h('p', {class: 'plus-sch-why'}, tr('Filled in from your details: ', 'מולא מהפרטים שלך: ') + [P.name && tr('name', 'שם'), P.cv && P.cv.milRole && tr('service role (CV)', 'תפקיד בשירות (מקורות החיים)'), P.cv && P.cv.headline && tr('target role (CV)', 'תפקיד מבוקש (מקורות החיים)'), phone && tr('phone', 'טלפון')].filter(Boolean).join(', ')));
      LETTERS().forEach(([title, text]) => {
        const ta = h('textarea', {class: 'plus-letter', rows: '6', 'aria-label': title}); ta.value = fill(text);
        const left = h('small', {class: 'plus-muted', 'aria-live': 'polite'});
        const paintLeft = () => { const n = leftToFill(ta.value); left.textContent = n ? tr(n + ' place(s) in [brackets] left to fill', 'נשארו ' + n + ' מקומות בסוגריים [ ] למלא') : tr('Ready to send ✓', 'מוכן לשליחה ✓'); };
        ta.addEventListener('input', paintLeft); paintLeft();
        wrap.append(h('details', {class: 'plus-details plus-card'}, h('summary', {}, title), ta, left,
          // the same check before copy and share as before email (brief P2-26): empty [brackets] are said out loud
          h('div', {class: 'plus-row'}, btn(tr('Copy', 'העתקה'), () => { const n = leftToFill(ta.value); if (n && !confirm(tr(n + ' place(s) in [brackets] are still empty. Copy anyway?', 'נשארו ' + n + ' מקומות ריקים בסוגריים [ ]. להעתיק בכל זאת?'))) { ta.focus(); return; } copyText(ta.value); }, 'plus-btn primary'),
            btn(tr('Share', 'שיתוף'), () => { const n = leftToFill(ta.value); if (n && !confirm(tr(n + ' place(s) in [brackets] are still empty. Share anyway?', 'נשארו ' + n + ' מקומות ריקים בסוגריים [ ]. לשתף בכל זאת?'))) { ta.focus(); return; } share(title, ta.value); }, 'plus-btn'),
            // a plain-text file to keep or attach (brief P3-19)
            btn(tr('Download', 'הורדה'), () => { const n = leftToFill(ta.value); if (n && !confirm(tr(n + ' place(s) in [brackets] are still empty. Download anyway?', 'נשארו ' + n + ' מקומות ריקים בסוגריים [ ]. להוריד בכל זאת?'))) { ta.focus(); return; }
              download('momentum-' + String(title).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) + '.txt', 'text/plain;charset=utf-8', '\ufeff' + ta.value); }, 'plus-btn'),
            h('a', {class: 'plus-btn', href: '#', onclick: e => { e.preventDefault(); const left = leftToFill(ta.value); if (left && !confirm(tr(left + ' place(s) in [brackets] are still empty. Open the email anyway?', 'נשארו ' + left + ' מקומות ריקים בסוגריים. לפתוח את המייל בכל זאת?'))) return; location.href = 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(ta.value); }}, tr('Open in email', 'לפתוח במייל')),
            P.infoOnly ? null : btn(tr('Improve with the Companion', 'לשפר עם המלווה'), () => openTopic('applications', tr('Help me improve this letter:\n', 'תעזור לי לשפר את המכתב הזה:\n') + ta.value), 'plus-link'))));
      });
      return wrap;
    }

    /* Explain an official letter */
    // hide identifying numbers before anything goes to the AI (the person still sees their original)
    function maskIds(text) {
      let n = 0;
      const sub = (re, label) => { text = text.replace(re, () => { n++; return label; }); };
      sub(/\bIL\d{2}(?:[ -]?\d{4}){4}[ -]?\d{3}\b/gi, tr('[IBAN hidden]', '[IBAN הוסתר]'));
      sub(/\b(?:\d[ -]?){13,19}\b/g, tr('[card/account no. hidden]', '[מספר כרטיס/חשבון הוסתר]'));
      sub(/(?:\+972[- ]?|\b0)5\d[- ]?\d{3}[- ]?\d{4}\b/g, tr('[phone hidden]', '[טלפון הוסתר]'));
      sub(/\b\d{9}\b/g, tr('[ID no. hidden]', '[ת"ז הוסתרה]'));
      sub(/\b\d{8}\b/g, tr('[number hidden]', '[מספר הוסתר]'));
      return {text, n};
    }
    function explainLetter() {
      const ta = h('textarea', {class: 'plus-letter', rows: '8', placeholder: tr('Paste the letter or message here (remove ID numbers first).', 'הדבק כאן את המכתב או ההודעה (רצוי למחוק קודם מספרי ת"ז).'), 'aria-label': tr('Official letter', 'מכתב רשמי')});
      const maskNote = h('p', {class: 'plus-muted', 'aria-live': 'polite'});
      ta.addEventListener('input', () => { const m = maskIds(ta.value); maskNote.textContent = m.n ? tr('Found ' + m.n + ' identifying number(s) — they will be hidden before sending.', 'נמצאו ' + m.n + ' מספרים מזהים — הם יוסתרו לפני השליחה.') : ''; });
      return h('div', {}, section(tr('Got an official letter you don\'t understand?', 'קיבלת מכתב רשמי ולא ברור מה כתוב בו?'),
        note(tr('Copy it from WhatsApp, email or a PDF and paste it here. The Companion explains it in simple words and what to do next. It is sent to the AI only after your approval.', 'מעתיקים מוואטסאפ, מייל או PDF ומדביקים כאן. המלווה מסביר במילים פשוטות ומה עושים עכשיו. נשלח ל-AI רק אחרי שאישרת.')),
        ta, maskNote, h('div', {class: 'plus-row'},
          P.infoOnly ? note(tr('Information-only mode is on.', 'מצב "מידע בלבד" פעיל.')) : btn(tr('Explain it to me', 'להסביר לי'), () => {
            const v0 = ta.value.trim(); if (!v0) { ta.focus({preventScroll: true}); return; }
            const v = maskIds(v0).text;
            openTopic('rights', tr('Explain this official letter in simple words: what it says, whether I need to do something, and by when. Do not guess facts that are not written.\n\n', 'אפשר להסביר לי את המכתב הרשמי הזה במילים פשוטות: מה כתוב, האם צריך לעשות משהו, ועד מתי. אל תנחש פרטים שלא כתובים.\n\n') + v.slice(0, 4000));
          }, 'plus-btn primary'),
          btn(tr('Glossary', 'מילון מונחים'), () => showPage('glossary'), 'plus-link'))));
    }

    /* Which field fits me — a light 6-question quiz */
    const FIELDS = {
      people: [tr('People & leadership', 'אנשים והובלה'), tr('Sales, customer success, team management, HR, entrepreneurship.', 'מכירות, שירות לקוחות, ניהול צוות, משאבי אנוש, יזמות.')],
      tech: [tr('Technical & hands-on', 'טכני ומעשי'), tr('Electrician, technician, practical engineer, maintenance, programming.', 'חשמלאי, טכנאי, הנדסאי, אחזקה, תכנות.')],
      data: [tr('Analysis & systems', 'ניתוח ומערכות'), tr('Data, accounting, cyber, research, logistics planning.', 'נתונים, הנהלת חשבונות, סייבר, מחקר, תכנון לוגיסטי.')],
      care: [tr('Care & education', 'טיפול וחינוך'), tr('Teaching, nursing, paramedic, social work, informal education.', 'הוראה, סיעוד, פרמדיק, עבודה סוציאלית, חינוך בלתי פורמלי.')],
      field: [tr('Field & action', 'שטח ואקשן'), tr('Security, agriculture, tourism and guiding, sport, fitness training.', 'ביטחון, חקלאות, תיירות והדרכה, ספורט, אימון כושר.')]
    };
    // Concrete directions per interest, split by how competitive admission usually is.
    // route: degree / handsai (practical engineer) / course / open (Open University) / mechina.
    // No exact cutoffs (they change yearly by institution) — honest, qualitative guidance only.
    const REC = {
      people: {
        reach: [['משפטים', 'degree', 'סף קבלה גבוה; דורש בדרך כלל בגרות טובה ופסיכומטרי חזק.'], ['מנהל עסקים (מוסד מבוקש)', 'degree', 'תוכניות מובילות תחרותיות; יש גם מסלולים נגישים יותר.']],
        solid: [['מנהל עסקים / שיווק', 'degree', 'מגוון מכללות עם סף קבלה סביר; מכין לניהול, שיווק ומכירות.'], ['תקשורת / משאבי אנוש', 'degree', 'מתאים לאנשים שאוהבים לעבוד עם אנשים ומסרים.'], ['ניהול במכללה / האוניברסיטה הפתוחה', 'open', 'אפשר להתחיל בלי פסיכומטרי ולצבור נקודות זכות.']],
        easy: [['קורס ניהול / מכירות / שיווק דיגיטלי', 'course', 'חודשים ספורים, כניסה מהירה לשוק העבודה.'], ['יזמות ועסק עצמאי', 'course', 'אפשר לממן פתיחת עסק מהפיקדון ולהתחיל בקטן.']]
      },
      tech: {
        reach: [['הנדסת חשמל / מכונות / תוכנה', 'degree', 'סף קבלה גבוה ומתמטיקה ברמה גבוהה; שכר ופתיחות גבוהים.']],
        solid: [['מדעי המחשב במכללה', 'degree', 'מסלולים עם סף מגוון; בסיס חזק לתעשיית ההייטק.'], ['הנדסאי (חשמל/מכונות/תוכנה)', 'handsai', 'כשנתיים, מעשי מאוד, לרוב במימון האגף; אפשר להמשיך לתואר.']],
        easy: [['חשמלאות / מכונאות / טכנאות', 'course', 'הסמכה מקצועית מבוקשת, חודשים עד כשנה.'], ['קורס תכנות / QA / סייבר', 'course', 'בוטקאמפ אינטנסיבי; מתאים למי שאוהב מסכים ולוגיקה.']]
      },
      data: {
        reach: [['מדעי המחשב / הנדסת תעשייה וניהול', 'degree', 'סף גבוה ומתמטיקה חזקה; ביקוש גבוה בשוק.'], ['כלכלה (מוסד מבוקש)', 'degree', 'תחרותי; פותח לפיננסים, ייעוץ וניתוח.']],
        solid: [['ראיית חשבון / הנהלת חשבונות', 'degree', 'מקצוע יציב ומבוקש; אפשר להתחיל מהנה״ח ולהמשיך.'], ['מערכות מידע / סטטיסטיקה', 'degree', 'שילוב של נתונים, עסקים וטכנולוגיה.'], ['כלכלה/ניהול באוניברסיטה הפתוחה', 'open', 'התחלה גמישה בלי פסיכומטרי.']],
        easy: [['קורס דאטה / אנליסט / QA', 'course', 'חודשים, כניסה מהירה לתפקידי נתונים.'], ['הנהלת חשבונות (סוג 1–3)', 'course', 'הסמכה מעשית ומבוקשת, לימודי ערב אפשריים.']]
      },
      care: {
        reach: [['רפואה / פסיכולוגיה', 'degree', 'מהמסלולים התחרותיים ביותר; דורש בגרות מצוינת ופסיכומטרי גבוה מאוד.'], ['סיעוד אקדמי', 'degree', 'ביקוש גבוה; סף קבלה בינוני-גבוה ומסלול תובעני.']],
        solid: [['עבודה סוציאלית / חינוך', 'degree', 'מתאים למי שרוצה לעזור לאנשים; סף קבלה סביר.'], ['ריפוי בעיסוק / בריאות', 'degree', 'מקצועות טיפול מבוקשים במגוון מכללות.']],
        easy: [['חובש / פרמדיק (המשך מהצבא)', 'course', 'אם היית חובש — אפשר להסמיך ולעבוד מהר.'], ['הסבה להוראה / חינוך בלתי פורמלי', 'course', 'תעודת הוראה או עבודה במסגרות חינוך.']]
      },
      field: {
        reach: [['מדעי הספורט / גאוגרפיה / ביולוגיה', 'degree', 'תואר למי שאוהב שטח, גוף או סביבה; סף משתנה.']],
        solid: [['הנדסאי / תחומים טכניים-שטחיים', 'handsai', 'שילוב של עשייה בשטח עם הסמכה מקצועית.'], ['לימודי תיירות / ניהול פנאי', 'degree', 'מתאים למי שאוהב אנשים, תנועה והדרכה.']],
        easy: [['הדרכת טיולים / מד״צ / אתגר', 'course', 'הסמכות קצרות שמתחברות לניסיון מהצבא.'], ['אימון כושר / חקלאות / ביטחון', 'course', 'כניסה מהירה לעבודה פעילה בשטח.']]
      }
    };
    const ROUTE_LABEL = {degree: tr('Bachelor\'s degree', 'תואר ראשון'), handsai: tr('Practical engineer', 'הנדסאי'), course: tr('Course / certificate', 'קורס / תעודה'), open: tr('Open University', 'האוניברסיטה הפתוחה'), mechina: tr('Mechina', 'מכינה')};
    function fieldQuiz() {
      const wrap = h('div');
      const st = {interest: {}, i1: '', i2: '', bagrut: '', bagrutAvg: '', psy: '', psyBand: '', length: '', style: ''};
      const box = h('div', {'aria-live': 'polite'});
      /* sync: if the shared profile already knows bagrut / psychometric (e.g. from
         onboarding or Personal guidance), don't ask them again here. */
      try {
        const sp = window.TCProfile && window.TCProfile.get();
        if (sp) {
          const bmap = {full: 'full', partial: 'partial', none: 'none', no12: 'none'};
          if (bmap[sp.education.bagrut]) st.bagrut = bmap[sp.education.bagrut];
          if (sp.education.psychometric === 'done') st.psy = 'done';
          else if (sp.education.psychometric === 'no') st.psy = 'no';
          // grades already given at sign-up or in "My details" (a number or a band) are not asked again
          const e = sp.education || {}, B = window.TCProfile;
          const bBand = e.bagrutAvgBand || (e.bagrutAvg !== '' && e.bagrutAvg != null && B.bagrutBand ? B.bagrutBand(Number(e.bagrutAvg)) : '');
          const pBand = e.psyBand || (e.psyScore !== '' && e.psyScore != null && B.psyBandOf ? B.psyBandOf(Number(e.psyScore)) : '');
          if (bBand && st.bagrut !== 'none') st.bagrutAvg = bBand;
          if (pBand && st.psy === 'done') st.psyBand = pBand;
        }
      } catch (_) {}
      // every answer here goes back to the profile, so no other screen asks it again (self-reported)
      const writeBack = (id, v) => { try {
        const T = window.TCProfile; if (!T) return; const e = T.get().education || {};
        if (id === 'bagrut') { const m = {full: 'full', partial: 'partial', none: 'none'}; if (m[v]) T.set('education.bagrut', m[v]); if (v === 'none') { T.set('education.bagrutAvg', ''); T.set('education.bagrutAvgBand', ''); } }
        if (id === 'psy') { if (v === 'done' || v === 'no') T.set('education.psychometric', v); if (v !== 'done') { T.set('education.psyScore', ''); T.set('education.psyBand', ''); } }
        if (id === 'bagrutAvg') { T.set('education.bagrutAvgBand', v); if (e.bagrutAvg !== '' && e.bagrutAvg != null && T.bagrutBand && T.bagrutBand(Number(e.bagrutAvg)) !== v) T.set('education.bagrutAvg', ''); }
        if (id === 'psyBand') { T.set('education.psyBand', v); if (e.psyScore !== '' && e.psyScore != null && T.psyBandOf && T.psyBandOf(Number(e.psyScore)) !== v) T.set('education.psyScore', ''); }
      } catch (_) {} };
      // the question slots are fixed when the quiz opens: pre-filled answers are skipped, and a
      // conditional question that turns out not to apply simply moves the counter on (brief P2-5)
      const SLOTS = ['i1', 'i2', 'bagrut', 'bagrutAvg', 'psy', 'psyBand', 'length', 'style'].filter(k =>
        !(k === 'bagrut' && st.bagrut) && !(k === 'bagrutAvg' && (st.bagrut === 'none' || st.bagrutAvg)) && !(k === 'psyBand' && st.psyBand) && !(k === 'psy' && st.psy) && !(k === 'psyBand' && st.psy && st.psy !== 'done'));
      // resuming: remember the answers in this session and say so when the person comes back
      const SAVE_KEY = 'momentum-fieldquiz-v1';
      let resumed = false;
      try { const sv = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null'); if (sv && typeof sv === 'object' && sv.i1) { Object.assign(st, sv); resumed = true; } } catch (_) {}
      const keep = () => { try { sessionStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (_) {} };
      const reset = () => { Object.assign(st, {interest: {}, i1: '', i2: '', bagrut: '', bagrutAvg: '', psy: '', psyBand: '', length: '', style: ''}); try { sessionStorage.removeItem(SAVE_KEY); } catch (_) {} resumed = false; paint(); };
      // build the next question from current answers (conditional branches)
      function nextQ() {
        if (!st.i1) return {id: 'i1', q: tr('What drew you most in service?', 'מה הכי משך אותך בשירות?'), opts: [[tr('Leading people', 'להוביל אנשים'), 'people'], [tr('Fixing / building things', 'לתקן ולבנות דברים'), 'tech'], [tr('Analysing information', 'לנתח מידע'), 'data'], [tr('Helping people', 'לעזור לאנשים'), 'care'], [tr('Action and outdoors', 'אקשן ושטח'), 'field']]};
        if (!st.i2) return {id: 'i2', q: tr('What would you most want to study?', 'מה הכי היית רוצה ללמוד?'), opts: [[tr('Management / sales', 'ניהול / מכירות'), 'people'], [tr('Engineering / code', 'הנדסה / קוד'), 'tech'], [tr('Economics / data', 'כלכלה / נתונים'), 'data'], [tr('Health / education / society', 'בריאות / חינוך / חברה'), 'care'], [tr('Sport / tourism / field', 'ספורט / תיירות / שטח'), 'field']]};
        if (!st.bagrut) return {id: 'bagrut', q: tr('Do you have a bagrut certificate?', 'יש לך תעודת בגרות?'), opts: [[tr('Full', 'מלאה'), 'full'], [tr('Partial', 'חלקית'), 'partial'], [tr('None', 'אין'), 'none']]};
        if ((st.bagrut === 'full' || st.bagrut === 'partial') && !st.bagrutAvg) return {id: 'bagrutAvg', q: tr('Roughly, your bagrut average?', 'בערך, מה ממוצע הבגרות שלך?'), opts: [[tr('Under 90', 'מתחת ל-90'), 'lo'], ['90–100', 'mid'], ['100–110', 'hi'], [tr('110+', '110 ומעלה'), 'top'], [tr('Not sure', gword('לא בטוח', 'לא בטוחה', 'לא בטוח')), 'na']]};
        if (!st.psy) return {id: 'psy', q: tr('Psychometric exam?', 'פסיכומטרי?'), opts: [[tr('Done it', 'עשיתי'), 'done'], [tr('Not yet', 'עדיין לא'), 'no'], [tr('Exempt / alternative', 'פטור / חלופה'), 'exempt']]};
        if (st.psy === 'done' && !st.psyBand) return {id: 'psyBand', q: tr('Roughly, your psychometric score?', 'בערך, מה הציון בפסיכומטרי?'), opts: [[tr('Under 550', 'מתחת ל-550'), 'lo'], ['550–620', 'mid'], ['620–680', 'hi'], [tr('680+', '680 ומעלה'), 'top'], [tr('Don\'t remember', gword('לא זוכר', 'לא זוכרת', 'לא זוכר')), 'na']]};
        if (!st.length) return {id: 'length', q: tr('How long are you willing to study?', 'כמה זמן אפשר להשקיע בלימודים?'), opts: [[tr('Months (a course)', 'חודשים (קורס)'), 'short'], [tr('About 2 years', 'כשנתיים'), 'mid'], [tr('3–4 years (a degree)', '3–4 שנים (תואר)'), 'long'], [tr('Flexible', 'גמיש'), 'any']]};
        if (!st.style) return {id: 'style', q: tr('How do you like to learn?', 'איך בא לך ללמוד?'), opts: [[tr('Academic / theory', 'עיוני / אקדמי'), 'academic'], [tr('Hands-on', 'מעשי / עם הידיים'), 'hands'], [tr('A mix', 'משולב'), 'mix']]};
        return null;
      }
      function countAsked() { return ['i1', 'i2', 'bagrut', 'bagrutAvg', 'psy', 'psyBand', 'length', 'style'].filter(k => st[k] !== '' && !((k === 'bagrutAvg' && st.bagrut === 'none') || (k === 'psyBand' && st.psy !== 'done'))).length; }
      function topInterest() { const s = st.interest; return Object.keys(s).sort((a, b) => s[b] - s[a])[0] || 'people'; }
      // academic readiness tier from bagrut + psychometric, honest and cautious
      function tier() {
        if (st.bagrut === 'none') return 'base';
        const strong = {top: 2, hi: 2, mid: 1, lo: 0, na: 0};
        let sc = 0, known = 0;
        if (st.bagrutAvg && st.bagrutAvg !== 'na') { sc += strong[st.bagrutAvg]; known++; }
        if (st.psy === 'done' && st.psyBand && st.psyBand !== 'na') { sc += strong[st.psyBand]; known++; }
        if (st.bagrut === 'partial') sc = Math.min(sc, 1);
        if (!known) return 'solid';
        const avg = sc / known;
        if (avg >= 1.8) return 'reach';
        if (avg >= 0.8) return 'solid';
        return 'easy';
      }
      function pick() {
        const tag = topInterest(), t = tier(), r = REC[tag];
        let out = [];
        if (t === 'reach') out = r.reach.concat(r.solid).slice(0, 3);
        else if (t === 'solid') out = r.solid.concat(r.easy).slice(0, 3);
        else out = r.easy.concat(r.solid).slice(0, 3);
        // style preference: if hands-on, bubble up practical routes
        if (st.style === 'hands') out.sort((a, b) => (/handsai|course/.test(b[1]) ? 1 : 0) - (/handsai|course/.test(a[1]) ? 1 : 0));
        if (st.style === 'academic') out.sort((a, b) => (/degree/.test(b[1]) ? 1 : 0) - (/degree/.test(a[1]) ? 1 : 0));
        if (st.length === 'short') out.sort((a, b) => (/course/.test(b[1]) ? 1 : 0) - (/course/.test(a[1]) ? 1 : 0));
        if (st.length === 'long') out.sort((a, b) => (/degree/.test(b[1]) ? 1 : 0) - (/degree/.test(a[1]) ? 1 : 0));
        return {tag: tag, tier: t, items: out.slice(0, 3)};
      }
      function readiness() {
        if (st.bagrut === 'none' || st.bagrut === 'partial') return tr('First step: a pre-academic mechina or bagrut completion opens most degree tracks — and it is usually funded for discharged soldiers.', 'צעד ראשון: מכינה קדם-אקדמית או השלמת בגרות פותחת את רוב מסלולי התואר — ולרוב במימון למשוחררים.');
        if (st.psy === 'no') return tr('You have a bagrut but no psychometric yet. Planning the exam now (prep can be funded from the deposit) will open more tracks.', 'יש לך בגרות אבל עדיין לא פסיכומטרי. תכנון המבחן עכשיו (אפשר לממן הכנה מהפיקדון) יפתח לך יותר מסלולים.');
        if (tier() === 'reach') return tr('Your profile fits competitive tracks — apply to a few, including one safer option.', 'הפרופיל שלך מתאים גם למסלולים תחרותיים — כדאי להגיש לכמה, כולל אחד בטוח יותר.');
        if (tier() === 'easy') return tr('Plenty of good tracks fit you now. If a specific competitive degree matters to you, improving the psychometric or starting at the Open University is a realistic route in.', 'יש הרבה מסלולים טובים שמתאימים לך עכשיו. אם תואר תחרותי מסוים חשוב לך, חיזוק הפסיכומטרי או התחלה באוניברסיטה הפתוחה הם דרך כניסה ריאלית.');
        return tr('You have a solid base. Pick 2–3 tracks and check each one\'s exact entry requirements.', 'יש לך בסיס טוב. כדאי לבחור 2–3 מסלולים ולבדוק לכל אחד את תנאי הקבלה המדויקים.');
      }
      const paint = () => {
        box.replaceChildren();
        // clear, self-standing wording + why we ask (same idea as the guided questionnaire)
        const FQ = {
          i1: [['In the army, which part of the job did you enjoy most?', 'בצבא, איזה חלק בתפקיד הכי נהנית ממנו?'], ['There\'s no right answer — it points to the kind of work that will suit you.', 'אין תשובה נכונה — זה מכוון לסוג העבודה שיתאים לך.'],
            {people: ['Leading and guiding people', 'להוביל ולהדריך אנשים'], tech: ['Fixing, building, working with equipment', 'לתקן, לבנות, לעבוד עם ציוד'], data: ['Analysing information and planning', 'לנתח מידע ולתכנן'], care: ['Helping and supporting people', 'לעזור ולתמוך באנשים'], field: ['Action and outdoor work', 'אקשן ועבודת שטח']}],
          i2: [['If you could study anything, which area?', gword('אם היית יכול ללמוד כל דבר — איזה תחום?', 'אם היית יכולה ללמוד כל דבר — איזה תחום?', 'אילו אפשר היה ללמוד כל דבר — איזה תחום?')], null, null],
          bagrut: [['Do you have a bagrut (matriculation) certificate?', 'יש לך תעודת בגרות?'], ['Most degrees need a full bagrut; without one there are other routes.', 'רוב התארים דורשים בגרות מלאה; בלעדיה יש מסלולים אחרים.'],
            {full: ['Yes, full bagrut', 'כן, בגרות מלאה'], partial: ['Partial — some exams missing', 'חלקית — חסרות לי בחינות'], none: ['No bagrut', 'אין לי בגרות']}],
          bagrutAvg: [['Roughly, what is your bagrut average?', 'בערך, מה ממוצע הבגרות שלך?'], ['With bonus points for advanced (5-unit) subjects. An estimate is fine.', 'כולל הבונוסים על מקצועות מוגברים (5 יחידות). מספיקה הערכה.'], null],
          psy: [['Have you taken the psychometric exam?', 'עשית את המבחן הפסיכומטרי?'], ['The university entrance exam. Some routes don\'t need it (practical engineer, courses, the Open University).', 'מבחן הכניסה לאוניברסיטאות. יש מסלולים שלא צריכים אותו (הנדסאי, קורסים, האוניברסיטה הפתוחה).'],
            {done: ['Yes, I took it', 'כן, עשיתי'], no: ['Not yet', 'עוד לא'], exempt: ['Exempt / using an alternative', 'יש לי פטור / מסלול בלי פסיכומטרי']}],
          psyBand: [['Roughly, what was your psychometric score?', 'בערך, מה היה הציון שלך בפסיכומטרי?'], ['Out of 800. An estimate is fine.', 'מתוך 800. מספיקה הערכה.'], null],
          length: [['How long are you willing to study?', 'כמה זמן אפשר להשקיע בלימודים?'], null, {short: ['A few months (a course)', 'כמה חודשים (קורס)'], mid: ['About 2 years', 'בערך שנתיים'], long: ['3–4 years (a degree)', '3–4 שנים (תואר)'], any: ['Flexible', 'גמיש — לא משנה לי']}],
          style: [['How do you prefer to learn?', 'איך נוח לך יותר ללמוד?'], null, {academic: ['Theory, lectures and reading', 'עיוני — הרצאות וקריאה'], hands: ['Hands-on, practical', 'מעשי — עם הידיים'], mix: ['A mix of both', 'שילוב של שניהם']}]
        };
        const q0 = nextQ(), f = q0 && FQ[q0.id];
        const q = !f ? q0 : Object.assign({}, q0, {q: tr(f[0][0], f[0][1]), hint: f[1] ? tr(f[1][0], f[1][1]) : '', opts: q0.opts.map(([l, v]) => f[2] && f[2][v] ? [tr(f[2][v][0], f[2][v][1]), v] : [l, v])});
        if (q) {
          const asked = countAsked();
          const pos = Math.max(0, SLOTS.indexOf(q.id)) + 1;
          box.append(section(tr('Question ' + pos + ' of ' + SLOTS.length, 'שאלה ' + pos + ' מתוך ' + SLOTS.length),
            resumed && asked > 0 ? h('p', {class: 'plus-muted'}, tr('Picking up where you stopped.', 'ממשיכים מאיפה שעצרת.')) : null,
            h('p', {class: 'gd-q'}, h('strong', {}, q.q)), q.hint ? h('p', {class: 'gd-hint'}, q.hint) : null,
            h('div', {class: 'plus-choices'}, q.opts.map(([label, v]) => btn(label, () => {
              if (q.id === 'i1' || q.id === 'i2') { st.interest[v] = (st.interest[v] || 0) + 1; }
              st[q.id] = v; writeBack(q.id, v); keep(); paint();
            }, 'plus-chip'))),
            asked > 0 ? h('div', {class: 'plus-row'}, btn(tr('Start over', 'להתחיל מחדש'), () => { reset(); }, 'plus-link')) : null));
          return;
        }
        const res = pick();
        // sync into the shared profile — only fills gaps, never overrides the person's own choices
        try {
          const T = window.TCProfile, sp = T && T.get();
          if (sp) {
            const TAG_FIELD = {people: 'business', tech: 'trades', data: 'tech_cs', care: 'education', field: 'security'};
            if (!(sp.goals.fields || []).length && TAG_FIELD[res.tag]) T.set('goals.fields', [TAG_FIELD[res.tag]]);
            if ((!sp.education.bagrut || sp.education.bagrut === 'unknown') && ['full', 'partial', 'none'].indexOf(st.bagrut) >= 0) T.set('education.bagrut', st.bagrut);
            if (!sp.education.psychometric && st.psy === 'done') T.set('education.psychometric', 'done');
          }
        } catch (_) {}
        try { const M = window.MomentumProfile; if (M) { const pr = M.read(); pr.quiz = {tags: [res.tag], score: st.interest, date: new Date().toISOString().slice(0, 10)}; M.write(pr); } } catch (_) {}
        const psyNote = st.psy === 'no';
        box.append(section(tr('Directions that fit you', 'כיוונים שמתאימים לך'),
          h('p', {class: 'plus-sch-why'}, tr('Based on your interest (', 'לפי התחום שמשך אותך (') + FIELDS[res.tag][0] + tr(') and your academic profile.', ') והפרופיל הלימודי שלך.')),
          h('div', {class: 'plus-pill'}, readiness()),
          ...res.items.map(([name, route, why]) => h('div', {class: 'plus-card plus-soft'},
            h('div', {class: 'fq-rec-top'}, h('strong', {}, name), h('span', {class: 'fq-route'}, ROUTE_LABEL[route] || '')),
            /degree/.test(route) && (st.bagrut === 'none' || st.bagrut === 'partial') ? h('p', {class: 'plus-pill'}, tr('After a mechina / completing your bagrut', 'אחרי מכינה / השלמת בגרות')) : null,
            h('p', {}, why),
            btn(tr('Save as a direction to check', 'לשמור ככיוון לבדיקה'), () => { saveAction(tr('Check a direction: ', 'לבדוק כיוון: ') + name, [ROUTE_LABEL[route] || '', why].filter(Boolean).join(' — ')); }, 'plus-link'))),
          h('div', {class: 'plus-row'},
            btn(tr('Compare study paths', 'השוואת מסלולי לימוד'), () => showPage('studypaths'), 'plus-btn primary'),
            psyNote && PAGES.psychometric ? btn(tr('Plan the psychometric', 'לתכנן פסיכומטרי'), () => showPage('psychometric'), 'plus-btn') : null,
            btn(tr('Scholarships', 'מלגות'), () => showPage('scholarships'), 'plus-btn'),
            h('a', {class: 'plus-btn', href: './skills-business.html?lang=' + (he() ? 'he' : 'en')}, tr('Strengths questionnaire', 'שאלון הכישורים'))),
          note(tr('A starting point, not a verdict — exact entry requirements change by institution and year, so check each track directly. A youth-centre adviser can go deeper.', 'נקודת התחלה, לא קביעה — תנאי הקבלה המדויקים משתנים לפי מוסד ושנה, ולכן כדאי לבדוק כל מסלול ישירות. יועץ במרכז צעירים יכול להעמיק.')),
          h('div', {class: 'plus-row'}, btn(tr('Start over', 'להתחיל מחדש'), () => { reset(); }, 'plus-link'),
            P.infoOnly ? null : btn(tr('Talk it through', 'לדבר על זה עם המלווה'), () => openTopic('career', tr('A quiz suggested studying: ', 'שאלון הציע לי ללמוד: ') + res.items.map(x => x[0]).join(', ') + tr('. Help me think it through.', '. תעזור לי לחשוב על זה.')), 'plus-btn'))));
      };
      paint(); wrap.append(box); return wrap;
    }

    /* Compare study paths */
    function studyPaths() {
      const rows = [
        [tr('Bachelor\'s degree', 'תואר ראשון'), tr('3–4 years', '3–4 שנים'), tr('Bagrut + psychometric (or alternatives)', 'בגרות + פסיכומטרי (או חלופות)'), tr('Deposit, Mimadim, scholarships', 'פיקדון, ממדים, מלגות')],
        [tr('Practical engineer (handasai)', 'הנדסאי'), tr('About 2 years', 'כשנתיים'), tr('Usually full bagrut in some subjects', 'בדרך כלל בגרות בחלק מהמקצועות'), tr('Deposit, Division funding', 'פיקדון, מימון האגף')],
        [tr('Vocational course', 'קורס מקצועי'), tr('Months', 'חודשים'), tr('Varies by course', 'משתנה לפי קורס'), tr('Deposit, Labor Ministry courses', 'פיקדון, קורסים של משרד העבודה')],
        [tr('Pre-academic mechina', 'מכינה קדם-אקדמית'), tr('Months to a year', 'חודשים עד שנה'), tr('For those without full bagrut', 'למי שאין בגרות מלאה'), tr('Often funded for discharged soldiers', 'לרוב במימון למשוחררים')],
        [tr('Open University', 'האוניברסיטה הפתוחה'), tr('Flexible', 'גמיש'), tr('No entry requirements at the start', 'בלי תנאי קבלה בהתחלה'), tr('Deposit, scholarships', 'פיקדון, מלגות')]
      ];
      const dirs = window.MomentumProfile ? window.MomentumProfile.studyDirections().join(' ') : '';
      const fits = n => dirs && ((/הנדסאי|Practical engineer/.test(n) && /הנדסאות|Practical engineering/.test(dirs)) || (/תואר|degree/i.test(n) && /הנדסה|כלכלה|מדעי|משפטים|פסיכולוגיה|מנהל|Engineering|Economics|science|Law|Psychology|Business/.test(dirs)) || (/קורס מקצועי|Vocational/.test(n) && /טכנאות|Technician|הכשרה|Vocational/.test(dirs)));
      const e = profileEstimate();
      // the bagrut situation from the profile → which routes open the door right now
      let bag = ''; try { bag = (window.TCProfile && window.TCProfile.get().education.bagrut) || ''; } catch (_) {}
      const noFull = ['partial', 'none', 'no12'].indexOf(bag) >= 0;
      const bagFit = n => noFull ? /מכינה|mechina|הפתוחה|Open University/i.test(n) : bag === 'full' ? /תואר|degree|הנדסאי|Practical/i.test(n) : false;
      const bagWhy = noFull ? tr('Fits your situation: no full bagrut needed to start', 'מתאים למצב שלך: לא צריך בגרות מלאה כדי להתחיל') : tr('Open to you with a full bagrut', 'פתוח בפניך עם בגרות מלאה');
      return h('div', {}, section(tr('Compare paths', 'השוואת מסלולים'),
        e && e.deposit ? h('p', {class: 'plus-sch-why'}, tr('Your deposit (≈ ' + money(e.deposit) + ') can fund studies, training and psychometric prep.', 'הפיקדון שלך (≈ ' + money(e.deposit) + ') יכול לממן לימודים, הכשרה והכנה לפסיכומטרי.')) : null,
        ...rows.slice().sort((x, y) => ((fits(y[0]) || bagFit(y[0])) ? 1 : 0) - ((fits(x[0]) || bagFit(x[0])) ? 1 : 0)).map(([n, len, req, fund]) => h('div', {class: 'plus-card plus-soft plus-compare' + ((fits(n) || bagFit(n)) ? ' plus-sch-match' : '')}, fits(n) ? h('p', {class: 'plus-sch-why'}, tr('Matches your profile', 'מתאים לפרופיל שלך')) : null, !fits(n) && bagFit(n) ? h('p', {class: 'plus-sch-why'}, bagWhy) : null, h('strong', {}, n),
          h('dl', {class: 'plus-glossary'}, h('dt', {}, tr('Length', 'משך')), h('dd', {}, len), h('dt', {}, tr('Entry', 'קבלה')), h('dd', {}, req), h('dt', {}, tr('Funding', 'מימון')), h('dd', {}, fund)))),
        note(tr('Typical, not exact. Costs change by institution, check before enrolling.', 'טיפוסי, לא מדויק. העלויות משתנות לפי מוסד, לבדוק לפני הרשמה.')),
        h('div', {class: 'plus-row'}, btn(tr('Scholarships', 'מלגות'), () => showPage('scholarships'), 'plus-link'), btn(tr('Studies page', 'עמוד הלימודים'), () => showPage('studies'), 'plus-link'))), verify());
    }

    /* ================= WHAT FITS ME (personalized registry match) ================= */
    function bnL(x) { return x ? (he() ? x.he : x.en) : ''; }
    // "handled it" tracking for matched benefits — on device only
    const bnDone = id => Array.isArray(P.bnDone) && P.bnDone.includes(id);
    function bnToggle(id) { P.bnDone = Array.isArray(P.bnDone) ? P.bnDone : []; const i = P.bnDone.indexOf(id); if (i >= 0) P.bnDone.splice(i, 1); else P.bnDone.push(id); store(); }
    const catName = id => { const c = window.TCBenefits && (window.TCBenefits.categories || []).find(x => x.id === id); return c ? bnL(c.title) : ''; };
    // labels: the engine's own "why" labels for a fit (catalog v5 §ב.5); checkLine: why a "worth checking" stays open
    function benefitCard(entry, reason, kind, labels, goalRelevant, onToggle, checkLine) {
      const done = bnDone(entry.id);
      // a "maybe" flag is never "you get it": always "may fit you · check" (build spec §8.4)
      const maybe = kind === 'fit' && entry.elig && entry.elig.maybe;
      return h('div', { class: 'plus-card bn-card bn-' + kind + (goalRelevant ? ' bn-goal' : '') + (done ? ' bn-done' : '') },
        h('div', { class: 'bn-top' }, h('strong', { class: 'bn-title' }, bnL(entry.title)),
          goalRelevant ? h('span', { class: 'bn-badge bn-badge-goal' }, tr('For your goal', 'למטרה שלך')) : null,
          h('span', { class: 'bn-badge bn-badge-' + kind }, kind === 'fit' ? (maybe ? tr('May fit you · check', 'ייתכן שמתאים לך · לבדוק') : tr('Fits you', 'מתאים לך')) : kind === 'no' ? tr('Not eligible', 'לא זכאי') : tr('Worth checking', 'כדאי לבדוק'))),
        catName(entry.cat) ? h('p', { class: 'bn-cat' }, catName(entry.cat)) : null,
        labels && labels.length ? h('p', { class: 'bn-you' }, labels.join('. ') + '.') : null,
        checkLine ? h('p', { class: 'plus-muted bn-checkwhy' }, checkLine) : null,
        reason ? h('p', { class: 'bn-why' }, bnL(reason)) : null,
        h('p', { class: 'bn-desc' }, bnL(entry.desc)),
        entry.timing ? h('p', { class: 'plus-muted bn-when' }, '' + bnL(entry.timing)) : null,
        !(entry.source && entry.source.url) && !(entry.tool && PAGES[entry.tool]) ? h('p', { class: 'plus-muted bn-where' }, tr('Where to check: ', 'איפה בודקים: ') + (entry.source && entry.source.name ? bnL(entry.source.name) : tr('your institution or the local youth centre', 'במוסד הלימודים או במרכז הצעירים המקומי'))) : null,
        h('div', { class: 'plus-row bn-actions' },
          entry.tool && PAGES[entry.tool] ? btn(tr('Open in the app', 'לפתוח באפליקציה') + (he() ? ' ‹' : ' ›'), function () { showPage(entry.tool); }, 'plus-link') : null,
          // a checked page is "the official site"; an unchecked general list is labelled as such (brief P2-25)
          entry.source && entry.source.url ? h('a', { class: 'plus-link', href: entry.source.url, target: '_blank', rel: 'noopener noreferrer' }, entry.verified ? tr('Official site ↗', 'לאתר הרשמי ↗') : tr('General information ↗', 'מידע כללי ↗')) : null,
          onToggle ? btn(done ? tr('Handled ✓ (undo)', 'טופל ✓ (לבטל)') : tr('I handled this', 'טיפלתי בזה'), function () { bnToggle(entry.id); onToggle(); }, done ? 'plus-chip on bn-done-btn' : 'plus-chip bn-done-btn') : null));
    }
    function matches() {
      const B = window.TCBenefits;
      const nm = (P.name || '').trim().split(/\s+/)[0] || '';
      const wrap = h('div', {}, h('h1', { class: 'plus-title' }, nm ? tr('What fits ', 'מה מתאים ל') + nm : tr('What fits me', 'מה מתאים לי')));
      if (!B || !B.match) { put(wrap, note(tr('Not available right now.', 'לא זמין כרגע.'))); return wrap; }
      const r = B.match();
      var pp = null, dd = null; try { if (window.TCProfile) { pp = window.TCProfile.get(); dd = window.TCProfile.derived(); } } catch (_) {}
      put(wrap, h('p', { class: 'plus-pill' }, tr('The list follows what you filled in, and it stays on your phone. Before you apply, confirm eligibility with the official body.', 'הרשימה מותאמת לפי מה שמילאת, והמידע נשאר בטלפון שלך. לפני שמגישים בקשה, כדאי לוודא את הזכאות מול הגוף הרשמי.')));
      // before discharge almost everything is "worth checking" — one banner says why (catalog v5 §ב.6)
      if (dd && dd.mode === 'pre') put(wrap, h('p', { class: 'plus-pill bn-pre' }, tr('Most benefits start on the day of discharge.', 'רוב ההטבות מתחילות ביום השחרור.')));
      put(wrap, h('div', { class: 'bn-summary' },
        h('div', { class: 'bn-stat bn-stat-fit' }, h('strong', {}, String(r.fits.length)), h('small', {}, tr('fit you', 'מתאימים לך'))),
        h('div', { class: 'bn-stat bn-stat-check' }, h('strong', {}, String(r.check.length)), h('small', {}, tr('worth checking', 'כדאי לבדוק'))),
        h('div', { class: 'bn-stat' }, h('strong', {}, String(r.total)), h('small', {}, tr('in the registry', 'במאגר')))));
      // what would sharpen the match for THIS person (only real gaps), and scholarships that fit and close soon
      try { const gc = gapsCard(r.check.map(x => x.item), tr('benefits', 'הטבות')); if (gc) put(wrap, gc); } catch (_) {}
      try {
        const soon = SCH().filter(s => s.elig).map(s => { const e = schEnd(s.when); const days = e ? Math.ceil((e - new Date()) / 864e5) : -1; return {s, days, ev: EV(s)}; })
          .filter(x => x.ev && x.ev.status === 'fit' && x.days >= 0 && x.days <= 30).sort((a, b) => a.days - b.days).slice(0, 3);
        if (soon.length) put(wrap, h('section', {class: 'plus-card bn-soon'},
          h('h2', {}, tr('Fits you and closes soon', 'מתאים לך ונסגר בקרוב')),
          h('ul', {class: 'plus-contacts'}, soon.map(x => h('li', {},
            h('div', {}, h('strong', {}, x.s.name), h('small', {}, x.days <= 1 ? tr('Last day', 'יום אחרון') : tr('Closes in ' + x.days + ' days', 'נסגר בעוד ' + x.days + ' ימים'))),
            x.s.url ? ext(tr('Apply', 'להגשה'), x.s.url) : btn(tr('Details', 'פרטים'), () => showPage('scholarships'), 'plus-link'))))));
      } catch (_) {}
      // the list repaints in place when something is marked handled: handled items sink, progress updates
      const listBox = h('div', {});
      const sinkDone = arr => arr.slice().sort(function (x, y) { return (bnDone(x.item.id) ? 1 : 0) - (bnDone(y.item.id) ? 1 : 0); });
      // row 1: status (all / fits / worth checking / not eligible). row 2: your goals first, then topics. Remembered on the device.
      let st = ['', 'fit', 'check', 'no'].indexOf(P.bnStatus || '') >= 0 ? (P.bnStatus || '') : '';
      let sel = P.bnCat || ''; // '' | 'goal:<goal>' | '<cat id>'
      const filt = () => sel.indexOf('goal:') === 0 ? {goal: sel.slice(5)} : sel ? {cat: sel} : null;
      const cur = () => filt() ? B.match({filter: filt()}) : r;
      const statusBox = h('div', {class: 'plus-chips bn-status', role: 'group', 'aria-label': tr('Filter by status', 'סינון לפי מצב')});
      const chipBox = h('div', {class: 'plus-chips bn-filter', role: 'group', 'aria-label': tr('Filter by goal or topic', 'סינון לפי מטרה או נושא')});
      const repaint = anchor => steady(() => { paintChips(); paintList(); }, anchor);
      const chip = (on, label, n, fn) => h('button', {type: 'button', class: 'plus-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: fn}, label + ' · ' + n);
      const paintChips = () => {
        const m = cur(), n = {'': m.fits.length + m.check.length + m.no.length, fit: m.fits.length, check: m.check.length, no: m.no.length};
        statusBox.replaceChildren(...[['', tr('All', 'הכול')], ['fit', tr('Fits you', 'מתאים לך')], ['check', tr('Worth checking', 'כדאי לבדוק')], ['no', tr('Not eligible', 'לא זכאי')]]
          .filter(([k]) => k === '' || n[k] > 0 || st === k)
          .map(([k, label]) => chip(st === k, label, n[k], () => { st = k; P.bnStatus = k; store(); repaint('.bn-status'); })));
        const F = B.facets ? B.facets() : {goals: {}, cat: {}};
        const myGoals = ((pp && pp.goals && pp.goals.selected) || []).filter(g => (F.goals || {})[g] > 0 && GOAL_CHIP[g]);
        const cats = (B.categories || []).map(c => [c.id, bnL(c.title), (F.cat || {})[c.id] || 0]).filter(c => c[2] > 0);
        chipBox.replaceChildren(
          chip(!sel, tr('All', 'הכול'), r.total, () => { sel = ''; P.bnCat = ''; store(); repaint('.bn-filter'); }),
          ...myGoals.map(g => chip(sel === 'goal:' + g, GOAL_CHIP[g], F.goals[g], () => { sel = 'goal:' + g; P.bnCat = sel; store(); repaint('.bn-filter'); })),
          ...cats.map(([id, label, k]) => chip(sel === id, label, k, () => { sel = id; P.bnCat = id; store(); repaint('.bn-filter'); })));
      };
      const paintList = function () {
        const m = cur(), L = [];
        const fitsIds = r.fits.map(function (x) { return x.item.id; });
        const handled = fitsIds.filter(bnDone).length;
        if (fitsIds.length) L.push(h('div', { class: 'bn-progress' },
          h('div', { class: 'gd-prog', 'aria-hidden': 'true' }, h('span', { style: '--p:' + ((Math.max(4, Math.round(handled / fitsIds.length * 100))) / 100) })),
          h('p', { class: 'plus-muted' }, handled ? tr('You handled ' + handled + ' of the ' + fitsIds.length + ' that fit you', 'טיפלת ב-' + handled + ' מתוך ' + fitsIds.length + ' שמתאימים לך') : tr('Once you have dealt with a benefit, mark it "Done". It moves to the end of the list, so you can see how many you have closed.', 'אחרי שטיפלת בהטבה, אפשר לסמן אותה כ"טיפלתי". היא עוברת לסוף הרשימה, וכך רואים כמה כבר סגרת.'))));
        const myG = (pp && pp.goals && pp.goals.selected) || [];
        const forGoal = x => ((x.item.tags && x.item.tags.goals) || []).some(g => myG.indexOf(g) >= 0);
        const card = function (x, kind) { return benefitCard(x.item, x.reason, kind, kind === 'fit' ? noteText(x.notes) : [], kind !== 'no' && forGoal(x), function () { steady(paintList); }, kind === 'check' ? checkText(x.notes) : ''); };
        const show = k => !st || st === k;
        // "most relevant for you": up to 5 that fit with a relevance score of 3 or more (catalog v5 §ט.5)
        const top = show('fit') ? m.fits.filter(function (x) { return x.score >= 3; }).slice(0, 5) : [];
        const topIds = top.map(function (x) { return x.item.id; });
        if (top.length) { L.push(h('h2', { class: 'plus-group-title plus-goal-title' }, tr('Most relevant for you', 'הכי רלוונטי לך'))); sinkDone(top).forEach(function (x) { L.push(card(x, 'fit', true)); }); }
        const restFits = show('fit') ? sinkDone(m.fits.filter(function (x) { return topIds.indexOf(x.item.id) < 0; })) : [];
        if (restFits.length) { L.push(h('h2', { class: 'plus-group-title' }, tr(top.length ? 'Also fits you' : 'Fits you', top.length ? 'עוד מתאים לך' : 'מתאים לך'))); restFits.forEach(function (x) { L.push(card(x, 'fit', false)); }); }
        const checks = show('check') ? sinkDone(m.check) : [];
        if (checks.length) { L.push(h('h2', { class: 'plus-group-title' }, tr('Worth checking', 'כדאי לבדוק'))); checks.forEach(function (x) { L.push(card(x, 'check', false)); }); }
        // "not eligible by your details" is never hidden completely — folded at the bottom, the profile may be wrong
        const nos = show('no') ? m.no : [];
        if (nos.length) {
          const det = h('details', { class: 'bn-nogroup' }, h('summary', {}, tr('Not eligible by your details', 'לא זכאי לפי הפרטים שמילאת') + ' · ' + nos.length),
            h('p', { class: 'plus-muted' }, tr('Based on what you filled in. If something there is wrong, ', 'לפי מה שמילאת. אם משהו שם לא נכון, '), btn(tr('update your details', 'עדכון הפרטים'), function () { showPage('onboarding'); }, 'plus-link')),
            ...nos.map(function (x) { return card(x, 'no', false); }));
          if (st === 'no') det.open = true;
          L.push(det);
        }
        if (!top.length && !restFits.length && !checks.length && !nos.length) L.push(note(tr('Nothing here with this filter.', 'אין כאן כלום בסינון הזה.')));
        listBox.replaceChildren.apply(listBox, L);
      };
      paintChips(); paintList();
      put(wrap, statusBox, chipBox, listBox);
      if (!r.fits.length && !r.check.length) put(wrap, note(tr('Fill in your details in the app so I can match benefits to you.', 'מלא את הפרטים שלך באפליקציה כדי שאוכל להתאים לך זכויות.')));
      put(wrap, h('p', { class: 'plus-muted' }, tr('Registry checked ', 'המאגר נבדק ') + (B.checkedDate || '') + tr('. Amounts and dates change — confirm on the official site.', '. סכומים ומועדים משתנים — לאמת באתר הרשמי.')));
      put(wrap, h('div', { class: 'plus-row' }, btn(tr('Everything I may get', 'כל מה שמגיע לי'), function () { showPage('total'); }, 'plus-link'),
        (P.infoOnly || !ctx.askButton) ? null : ctx.askButton('rights', tr('Go over what I\'m entitled to with me.', 'תעבור איתי על מה שמגיע לי.'))));
      return wrap;
    }
    /* ================= GUIDED: adaptive decision-tree that personalizes ================= */
    function guided(opts) {
      opts = opts || {}; const signup = !!opts.signup;   // signup = the tree that continues the sign-up questionnaire
      if (!opts.headless) try { window.MomentumStats && window.MomentumStats.track('guided', signup ? 'signup' : 'start', {once: true}); } catch (_) {}
      const wrap = h('div');
      const box = h('div', {'aria-live': 'polite'});
      const firstName = (P.name || '').trim().split(/\s+/)[0] || '';
      const prof = () => { try { return window.TCProfile ? window.TCProfile.get() : null; } catch (_) { return null; } };
      const der = () => { try { return window.TCProfile ? window.TCProfile.derived() : null; } catch (_) { return null; } };

      /* flow state. goals is an ARRAY — several goals at once. answers is keyed by question id. */
      const st = {status: '', goals: [], answers: {}, periphery: '', lone: '', editingGoals: false, note: ''};
      // the answers are kept on the phone: leaving the page (or the app) and coming back continues
      // where you were — or straight to your plan if you finished. Nothing is asked twice.
      try { if (P.guided && typeof P.guided === 'object') Object.assign(st, JSON.parse(JSON.stringify(P.guided))); } catch (_) {}
      const saveSt = () => { try { P.guided = {status: st.status, goals: st.goals, answers: st.answers, periphery: st.periphery, lone: st.lone, askedBy: st.askedBy || {}, qGoal: st.qGoal || {}, tired: !!st.tired, skipToPlan: !!st.skipToPlan, savedId: st.savedId || ''}; store(); } catch (_) {} };
      const resetSt = () => { Object.assign(st, {status: '', goals: [], answers: {}, periphery: '', lone: '', editingGoals: false, note: '', maxPct: 0, askedBy: {}, qGoal: {}, tired: false, idkRun: 0, skipToPlan: false, viewPlans: false, savedId: '', trail: [], base: null}); try { delete P.guided; store(); } catch (_) {} };
      const plans = () => { P.guidedPlans = Array.isArray(P.guidedPlans) ? P.guidedPlans : []; return P.guidedPlans; };
      const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const fmtDate = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };

      /* seed from the on-device profile so the flow CONTINUES from the onboarding (q12)
         and never re-asks something we already know. */
      (function seed() {
        const p = prof(); if (!p) return;
        const sm = {serving: 'pre', national_serving: 'pre', keva_serving: 'reserve', discharged: 'recent', national_done: 'recent'};
        if (!st.status && sm[p.service.status]) st.status = sm[p.service.status];
        if (!st.goals.length && (p.goals.selected || []).length) st.goals = p.goals.selected.slice();
        if (!st.periphery && p.home.priorityArea === true) st.periphery = 'yes';
        if (!st.periphery && p.home.priorityArea === false) st.periphery = 'no';
        if (!st.lone && p.groups.lone) st.lone = 'yes';
        // onboarding's groups question is multi-select: answered at all (a group, "none" or "prefer not to say") → not lone, don't ask again
        else if (!st.lone && ['oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan', 'none', 'undisclosed'].some(g => p.groups[g] === true)) st.lone = 'no';
      })();

      const GOAL_OPTS = [
        [tr('Study (degree / practical / course)', 'ללמוד (תואר, הנדסאי או קורס)'), 'study'],
        [tr('Find good work', 'למצוא עבודה טובה'), 'job'],
        [tr('Grant-earning work (fast money)', 'עבודה שמזכה במענק מדינה'), 'fast_money'],
        [tr('A big trip abroad', 'טיול גדול בחו"ל'), 'big_trip'],
        [tr('Open a business', 'לפתוח עסק'), 'business'],
        [tr('A driving licence', 'להוציא רישיון נהיגה'), 'driving'],
        [tr('A place of my own', 'דירה משלי'), 'own_place'],
        [tr('Finish bagrut / psychometric', 'בגרויות / פסיכומטרי'), 'bagrut_psy'],
        [tr('A wedding / building a home', 'חתונה / לבנות בית'), 'marriage'],
        [tr('Sort my money out', 'לסדר את הכסף'), 'money_order'],
        [tr('Rest and reset first', 'לנוח ולהתאפס קודם'), 'rest'],
        [tr('I really don\'t know yet', 'עדיין לא יודע/ת'), 'unsure']
      ];
      const goalLabel = k => { const o = GOAL_OPTS.find(x => x[1] === k); return o ? o[0] : k; };
      // the topic of a question, in plain words ("על הלימודים"), instead of the goal's long label
      const GOAL_TOPIC = {study: ['your studies', 'הלימודים'], bagrut_psy: ['bagrut and the psychometric', 'הבגרות והפסיכומטרי'], job: ['work', 'העבודה'], fast_money: ['preferred work', 'העבודה המועדפת'],
        big_trip: ['the trip', 'הטיול'], business: ['the business', 'העסק'], driving: ['the driving licence', 'רישיון הנהיגה'], own_place: ['your own place', 'הדירה'], marriage: ['the wedding', 'החתונה'],
        money_order: ['money', 'הכסף'], rest: ['rest', 'המנוחה'], unsure: ['finding a direction', 'מציאת כיוון']};
      const GOAL_ICON = {study: 'cap', bagrut_psy: 'book', job: 'briefcase', fast_money: 'banknote', big_trip: 'map', business: 'award', driving: 'bus', own_place: 'home', marriage: 'heart', money_order: 'wallet', rest: 'lifebuoy', unsure: 'compass'};
      Object.assign(GOAL_TOPIC, {life_job: ['work', 'העבודה'], life_money: ['money', 'הכסף'], life_housing: ['housing', 'הדיור'], life_rights: ['your rights', 'הזכויות'], life_reserve: ['reserve duty', 'המילואים'],
        life_lone: ['life as a lone soldier', 'החיים כבודד/ה'], life_oleh: ['settling in', 'ההתאקלמות'], life_lonely: ['feeling alone', 'הבדידות'], life_mood: ['how you feel', 'ההרגשה']});
      Object.assign(GOAL_ICON, {life_job: 'briefcase', life_money: 'banknote', life_housing: 'home', life_rights: 'bag', life_reserve: 'flag', life_lone: 'person', life_oleh: 'map', life_lonely: 'heart', life_mood: 'heart'});
      const goalTopic = k => { const t = GOAL_TOPIC[k]; return t ? tr('About ' + t[0], 'על ' + t[1]) : goalLabel(k); };

      /* shared broad-field options, reused by study/job/business follow-ups. */
      const FIELD_OPTS = [[tr('Tech / computers', 'הייטק / מחשבים'), 'tech'], [tr('Hands-on / building / field', 'עבודת כפיים / בנייה / שטח'), 'hands'], [tr('Business / sales / finance', 'עסקים / מכירות / כספים'), 'business'], [tr('People / care / education', 'אנשים / טיפול / חינוך'), 'people'], [tr('Design / media / creative', 'עיצוב / מדיה / יצירה'), 'creative'], [tr('Health / rescue / security', 'בריאות / הצלה / ביטחון'), 'safety'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']];
      /* the deepening questions each goal unlocks — a real tree. Only those the
         profile hasn't answered; later ones depend on earlier answers (a). */
      function questionsFor(g, p, a) {
        if (/^life_/.test(g)) return lifeQuestions(g, p, a);
        return questionsForRaw(g, p, a).map((q, i) => [q, QPRI[q.id] != null ? QPRI[q.id] : 20 + i]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
      }
      function questionsForRaw(g, p, a) {
        const Q = [], bag = p && p.education.bagrut, psy = p && p.education.psychometric, prior = p && p.education.prior;
        if (g === 'study' || g === 'bagrut_psy') {
          if (!bag) Q.push({id: 'study.bagrut', q: tr('Do you have a bagrut certificate?', 'יש לך תעודת בגרות?'), opts: [[tr('Full', 'מלאה'), 'full'], [tr('Partial', 'חלקית'), 'partial'], [tr('None / didn\'t finish 12th', 'אין / לא סיימתי י"ב'), 'none']]});
          if (!psy) Q.push({id: 'study.psy', q: tr('Psychometric exam?', 'פסיכומטרי?'), opts: [[tr('Done it', 'עשיתי'), 'done'], [tr('Want to', 'רוצה לעשות'), 'planning'], [tr('Not planned', 'לא בתוכנית'), 'no']]});
          if (g === 'study' && !prior) Q.push({id: 'study.type', q: tr('What pulls you most?', 'מה הכי מושך אותך ללמוד?'), opts: [[tr('Academic degree', 'תואר אקדמי'), 'degree'], [tr('Practical eng./technician', 'הנדסאי / טכנאי'), 'practical'], [tr('A short course', 'קורס מקצועי קצר'), 'course'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']]});
          if (g === 'study' && ['degree', 'practical', 'course'].indexOf(a['study.type']) >= 0 && !a['job.field']) Q.push({id: 'study.field', q: tr('Which area draws you?', 'איזה תחום מושך אותך?'), opts: FIELD_OPTS});
          // deeper study branches
          const bg = a['study.bagrut'] || bag;
          if (bg === 'none' || bg === 'partial' || bg === 'no12') Q.push({id: 'study.complete', q: tr('Want to complete bagrut or do a mechina?', 'רוצה להשלים בגרות או לעשות מכינה?'), opts: [[tr('Complete bagrut', 'להשלים בגרות'), 'bagrut'], [tr('Pre-academic mechina', 'מכינה קדם-אקדמית'), 'mechina'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']]});
          if ((a['study.psy'] || psy) === 'planning') Q.push({id: 'study.psy_prep', q: tr('How will you prep for the psychometric?', 'איך תתכונן לפסיכומטרי?'), opts: [[tr('A course', 'קורס'), 'course'], [tr('On my own', 'עצמאי'), 'self'], [tr('Not sure yet', 'עדיין לא יודע/ת'), 'unsure']]});
          if ((a['study.field'] || a['job.field']) && (a['study.field'] || a['job.field']) !== 'unsure') Q.push({id: 'study.sure', q: tr('How sure are you about this field?', 'עד כמה התחום הזה ברור לך?'), opts: [[tr('Pretty sure', 'די בטוח'), 'sure'], [tr('Leaning that way', 'נוטה לזה'), 'lean'], [tr('Still checking', 'עדיין בודק'), 'checking']]});
        }
        if (g === 'job') {
          Q.push({id: 'job.dir', q: tr('Do you have a work direction?', 'יש לך כיוון תעסוקתי?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Roughly', 'בערך'), 'some'], [tr('Not yet', 'עדיין לא'), 'no']]});
          if ((a['job.dir'] === 'yes' || a['job.dir'] === 'some') && !a['study.field']) Q.push({id: 'job.field', q: tr('Which area?', 'באיזה תחום?'), opts: FIELD_OPTS});
          if (a['job.dir'] === 'no') Q.push({id: 'job.explore', q: tr('How would you like to find a direction?', 'איך נוח לך למצוא כיוון?'), opts: [[tr('Talk it through', 'לדבר על זה'), 'talk'], [tr('A fit questionnaire', 'שאלון התאמה'), 'quiz'], [tr('Try a few jobs', 'לנסות כמה עבודות'), 'try']]});
          if ((a['job.field'] || a['study.field']) && (a['job.field'] || a['study.field']) !== 'unsure') Q.push({id: 'job.exp', q: tr('Any experience or training in that area?', 'יש לך ניסיון או הכשרה בתחום?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('A little', 'קצת'), 'some'], [tr('None yet', 'עדיין לא'), 'no']]});
          Q.push({id: 'job.need', q: tr('What matters most in your first job?', 'מה הכי חשוב לך בעבודה הראשונה?'), opts: [[tr('Money soon', 'כסף מהר'), 'money'], [tr('Learn & grow', 'ללמוד ולהתקדם'), 'grow'], [tr('Stability', 'יציבות'), 'stable'], [tr('Flexibility', 'גמישות'), 'flex']]});
          Q.push({id: 'job.train', q: tr('Does it need a course or training?', 'צריך קורס או הכשרה בשביל זה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No / not sure', 'לא / לא בטוח/ה'), 'no']]});
        }
        if (g === 'fast_money') {
          Q.push({id: 'fm.state', q: tr('Grant-earning work — where are you?', 'עבודה שמזכה במענק — איפה זה עומד אצלך?'), opts: [[tr('Already doing it', 'כבר עובד/ת בזה'), 'working'], [tr('Want to start', 'רוצה להתחיל'), 'start'], [tr('Don\'t know what counts', 'לא יודע/ת מה נחשב'), 'what']]});
          if (a['fm.state'] === 'start' || a['fm.state'] === 'what') Q.push({id: 'fm.area', q: tr('What kind of work suits you now?', 'איזו עבודה מתאימה לך עכשיו?'), opts: [[tr('Farming / outdoors', 'חקלאות / שטח'), 'agri'], [tr('Hotels / tourism', 'מלונאות / תיירות'), 'hotel'], [tr('Building / factory', 'בנייה / מפעל'), 'build'], [tr('Open to anything', 'פתוח להכול'), 'any']]});
          if (a['fm.area']) Q.push({id: 'fm.when', q: tr('When can you start?', 'מתי אפשר להתחיל?'), opts: [[tr('Right away', 'מיד'), 'now'], [tr('In a month or two', 'בחודש-חודשיים'), 'soon'], [tr('Later', 'בהמשך'), 'later']]});
        }
        if (g === 'big_trip') {
          Q.push({id: 'trip.when', q: tr('When are you thinking of flying?', 'מתי הטיסה בערך?'), opts: [[tr('Within months', 'בחודשים הקרובים'), 'soon'], [tr('Later this year', 'בהמשך השנה'), 'later'], [tr('Not sure', 'עדיין לא בטוח/ה'), 'unsure']]});
          Q.push({id: 'trip.fund', q: tr('How will you fund it?', 'איך תממן אותו?'), opts: [[tr('Work beforehand', 'אעבוד לפני'), 'work'], [tr('From the grant', 'מהמענק'), 'grant'], [tr('Not figured out', 'עוד לא סגור'), 'unsure']]});
          if (a['trip.fund'] === 'work') Q.push({id: 'trip.saved', q: tr('Started saving for it?', 'התחלת לחסוך לזה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עדיין לא'), 'no']]});
        }
        if (g === 'business') {
          Q.push({id: 'biz.stage', q: tr('Where is the business?', 'איפה העסק עומד?'), opts: [[tr('Just an idea', 'רעיון בלבד'), 'idea'], [tr('I have a plan', 'יש לי תוכנית'), 'plan'], [tr('Already started', 'כבר התחלתי'), 'started']]});
          Q.push({id: 'biz.need', q: tr('What\'s the biggest need?', 'מה הצורך הכי גדול?'), opts: [[tr('Money / funding', 'כסף / מימון'), 'money'], [tr('Know-how / guidance', 'ידע / ליווי'), 'know'], [tr('Customers', 'לקוחות'), 'customers']]});
          if (a['biz.need'] === 'money') Q.push({id: 'biz.fund', q: tr('Where would the funding come from?', 'מאיפה המימון יבוא?'), opts: [[tr('My deposit', 'מהפיקדון שלי'), 'deposit'], [tr('A loan', 'הלוואה'), 'loan'], [tr('Not sure', 'עדיין לא יודע/ת'), 'unsure']]});
        }
        if (g === 'driving') {
          Q.push({id: 'drive.stage', q: tr('Driving licence — where are you?', 'רישיון נהיגה — איפה זה עומד?'), opts: [[tr('Not started', 'עדיין לא התחלתי'), 'no'], [tr('Mid-lessons', 'באמצע שיעורים'), 'mid'], [tr('Need funding help', 'צריך עזרה במימון'), 'fund']]});
          if (a['drive.stage']) Q.push({id: 'drive.deposit', q: tr('Know the deposit can pay for lessons?', 'ידעת שהפיקדון יכול לממן שיעורים?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No, good to know', 'לא, טוב לדעת'), 'no']]});
        }
        if (g === 'own_place' && !(p && p.living.type === 'own')) {
          Q.push({id: 'place.mode', q: tr('A place — rent or buy?', 'דירה — שכירות או קנייה?'), opts: [[tr('Rent', 'שכירות'), 'rent'], [tr('Buy', 'קנייה'), 'buy'], [tr('Not sure', 'עדיין לא יודע/ת'), 'unsure']]});
          Q.push({id: 'place.who', q: tr('With whom?', 'עם מי?'), opts: [[tr('On my own', 'לבד'), 'solo'], [tr('With roommates', 'עם שותפים'), 'roommates'], [tr('With a partner', 'עם בן/בת זוג'), 'partner']]});
          Q.push({id: 'place.when', q: tr('When do you want to move?', 'מתי בא לך לעבור?'), opts: [[tr('Within 3 months', 'תוך 3 חודשים'), 'soon'], [tr('This year', 'השנה'), 'year'], [tr('Just exploring', 'רק בודק'), 'explore']]});
          // rent sub-tree
          if (a['place.mode'] === 'rent') {
            Q.push({id: 'rent.area', q: tr('Where do you want to rent?', 'איפה בא לך לשכור?'), opts: [[tr('Near family', 'קרוב למשפחה'), 'family'], [tr('Near work/studies', 'קרוב לעבודה/לימודים'), 'work'], [tr('Cheapest I can find', 'הכי זול שאפשר'), 'cheap'], [tr('Open', 'פתוח'), 'open']]});
            Q.push({id: 'rent.budget', q: tr('Do you know what rent you can afford?', 'ידוע לך כמה שכירות אפשר להרשות לעצמך?'), opts: [[tr('Yes, roughly', 'כן, בערך'), 'yes'], [tr('No idea', 'אין לי מושג'), 'no']]});
            Q.push({id: 'rent.guarantee', q: tr('Do you have a guarantor / deposit for the lease?', 'יש לך ערב / פיקדון לחוזה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עדיין לא'), 'no']]});
          }
          // buy sub-tree
          if (a['place.mode'] === 'buy') {
            Q.push({id: 'buy.first', q: tr('Is this a first home?', 'זו דירה ראשונה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]});
            Q.push({id: 'buy.savings', q: tr('Do you have starting savings for a down payment?', 'יש לך חיסכון התחלתי להון עצמי?'), opts: [[tr('Some', 'קצת'), 'some'], [tr('Not yet', 'עדיין לא'), 'no'], [tr('A fair amount', 'סכום לא רע'), 'yes']]});
            Q.push({id: 'buy.mortgage', q: tr('Have you checked mortgage eligibility?', 'בדקת זכאות למשכנתא?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עדיין לא'), 'no']]});
          }
        }
        if (g === 'money_order') {
          Q.push({id: 'money.issue', q: tr('What\'s the money issue?', 'מה העניין עם הכסף?'), opts: [[tr('Pressure / running out', 'לחץ / נגמר'), 'tight'], [tr('Debt / overdraft', 'חוב / אוברדרפט'), 'debt'], [tr('Just want order', 'סתם רוצה סדר'), 'order']]});
          Q.push({id: 'money.income', q: tr('Any income right now?', 'יש לך הכנסה כרגע?'), opts: [[tr('Yes, steady', 'כן, קבועה'), 'steady'], [tr('A bit / irregular', 'קצת / לא קבועה'), 'some'], [tr('None right now', 'אין כרגע'), 'none']]});
          if (a['money.issue'] === 'debt') Q.push({id: 'money.debt', q: tr('Does the debt feel manageable?', 'החוב מרגיש בשליטה?'), opts: [[tr('More or less', 'פחות או יותר'), 'ok'], [tr('Not really', 'לא ממש'), 'no'], [tr('No idea where to start', 'אין לי מושג מאיפה להתחיל'), 'lost']]});
          if (a['money.issue'] === 'tight' || a['money.income'] === 'none') Q.push({id: 'money.grant_in', q: tr('Did your discharge grant arrive yet?', 'מענק השחרור כבר נכנס?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עדיין לא'), 'no'], [tr('Don\'t know', 'לא יודע/ת'), 'unknown']]});
        }
        if (g === 'marriage') Q.push({id: 'marry.when', q: tr('When\'s the wedding?', 'מתי החתונה?'), opts: [[tr('This year', 'השנה'), 'soon'], [tr('Next year or so', 'בשנה הקרובה'), 'later'], [tr('Just starting to plan', 'רק מתחילים לתכנן'), 'early']]});
        if (g === 'rest') Q.push({id: 'rest.why', q: tr('This "rest" — where does it come from?', 'ה"לנוח" הזה — מאיפה זה בא?'), opts: [[tr('Just tired, I earned it', 'פשוט עייף, מגיע לי'), 'tired'], [tr('A bit low', 'קצת ברוח נמוכה'), 'low'], [tr('Everything feels like a lot', 'הכול מציף'), 'over']]});
        if (g === 'unsure') Q.push({id: 'unsure.lean', q: tr('If you had to lean one way?', 'אם היית צריך לנטות לכיוון?'), opts: [[tr('Toward working', 'לכיוון עבודה'), 'work'], [tr('Toward studying', 'לכיוון לימודים'), 'study'], [tr('Toward a break', 'לכיוון הפוגה'), 'rest'], [tr('Genuinely no idea', 'באמת אין לי מושג'), 'none']]});
        moreFor(g, p, a, Q);
        deeper(g, p, a, Q);
        tree2(g, p, a, Q);
        return Q;
      }

      /* Deeper levels (Dec 2026): each question here changes what the plan shows — a reserve-duty branch for
         students and workers, money with the bank/credit, a support branch inside "rest", and next steps for
         a course. Facts come from the catalogs (TCBenefits), never from this code. */
      const reservist = p => { try { const d = der(); return !!(d && d.reserveActive) || /^yes/.test((p && p.reserve && p.reserve.status) || ''); } catch (_) { return false; } };
      function deeper(g, p, a, Q) {
        const add = q => { if (q && !Q.some(x => x.id === q.id)) Q.push(q); };
        if (g === 'study' && reservist(p)) add({id: 'study.reserve', q: tr('You serve in the reserves: where do studies stand with it?', 'את/ה במילואים: איפה הלימודים עומדים מול זה?'),
          hint: tr('Reservist students have their own rights: adjustments, grants and easier admission. The plan will show the ones that fit.', 'לסטודנטים במילואים יש זכויות משלהם: התאמות, מענקים ומסלולי קבלה מקלים. התוכנית תראה את אלה שמתאימים.'),
          opts: [[tr('Already studying and serving', 'כבר לומד/ת ומשרת/ת'), 'both'], [tr('About to start studying', 'עומד/ת להתחיל ללמוד'), 'starting'], [tr('Not related right now', 'לא קשור כרגע'), 'no']]});
        if (g === 'study' && a['study.type'] === 'course') add({id: 'study.course', q: tr('What kind of course are you thinking of?', 'על איזה קורס את/ה חושב/ת?'),
          hint: tr('The Division funds many professional courses for discharged soldiers. This decides which ones to show first.', 'האגף מממן הרבה קורסים מקצועיים למשוחררים. זה קובע אילו להראות קודם.'),
          opts: [[tr('Hands-on trade (electricity, building, mechanics…)', 'מקצוע בידיים (חשמל, בנייה, מכונאות…)'), 'hands'], [tr('Computers & digital', 'מחשבים ודיגיטל'), 'tech'], [tr('Languages (English)', 'שפות (אנגלית)'), 'lang'], [tr('Not sure yet', 'עוד לא בטוח/ה'), 'unsure']]});
        if (g === 'job' && reservist(p)) add({id: 'job.reserve', q: tr('Does reserve duty affect your work?', 'המילואים משפיעים על העבודה שלך?'),
          hint: tr('A reservist may not be fired or hurt at work because of the service, and there is free legal help. Tell us only what fits.', 'אסור לפטר משרת מילואים או לפגוע בו בעבודה בגלל השירות, ויש ייצוג משפטי חינם. מספיק לסמן מה שמתאים.'),
          opts: [[tr('I was fired / hurt at work because of it', 'פוטרתי או נפגעתי בעבודה בגללו'), 'hurt'], [tr('Hard to combine', 'קשה לשלב'), 'hard'], [tr('No', 'לא'), 'no']]});
        if (g === 'money_order') add({id: 'money.bank', q: tr('How do things look with your bank account and credit?', 'איך נראה המצב בחשבון הבנק ובאשראי?'),
          hint: tr('There are free tools: a yearly credit report and a public-enquiries unit for problems with banks.', 'יש כלים בחינם: דוח נתוני אשראי שנתי, ויחידה לפניות הציבור על בעיות מול בנקים.'),
          opts: [[tr('All fine', 'הכול בסדר'), 'ok'], [tr('Overdraft / charges I don\'t understand', 'מינוס או חיובים שאני לא מבין/ה'), 'charges'], [tr('A problem with the bank', 'בעיה מול הבנק'), 'problem'], [tr('Don\'t really know', 'לא ממש יודע/ת'), 'unknown']]});
        if (g === 'rest' && (a['rest.why'] === 'low' || a['rest.why'] === 'over')) add({id: 'rest.someone', q: tr('Is there someone close you can talk to?', 'יש מישהו קרוב שאפשר לדבר איתו?'),
          hint: tr('No right answer. If not, the plan puts free, confidential lines first.', 'אין תשובה נכונה. אם לא, התוכנית תשים קודם קווים חינמיים ודיסקרטיים.'),
          opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not really', 'לא ממש'), 'no']]});
        if (g === 'big_trip' && a['trip.len'] === 'long') add({id: 'trip.ni', q: tr('On a long trip: did you know National Insurance must keep being paid while abroad?', 'בטיול ארוך: ידעת שצריך להמשיך לשלם ביטוח לאומי גם בחו"ל?'),
          hint: tr('Not paying can cost health-fund rights on return. The plan adds what to arrange before the flight.', 'אי תשלום עלול לעלות בזכויות בקופת החולים בחזרה. התוכנית תוסיף מה לסדר לפני הטיסה.'),
          opts: [[tr('Yes, arranged', 'כן, סידרתי'), 'yes'], [tr('No', 'לא'), 'no']]});
      }


      /* ===== the big tree (owner, Dec 2026): every goal and every life situation opens its own branches,
         and each answer opens the next level. Shared ids are asked once. Facts in hints are general and true;
         amounts, dates and eligibility always come from the catalogs, never from here. ===== */
      const q3 = (id, en, he_, hen, hhe, o) => ({id, q: tr(en, he_), hint: hen ? tr(hen, hhe) : '', opts: o.map(([e, hh, v]) => [tr(e, hh), v])});
      const fieldOf = a => a['study.field'] || a['job.field'] || (a['study.course'] === 'hands' ? 'hands' : a['study.course'] === 'tech' ? 'tech' : '') || (['hands', 'tech', 'people', 'creative'].includes(a['unsure.energy']) ? a['unsure.energy'] : '');
      const IDK_VALUES = ['idk', 'unsure', 'unknown', 'not_sure'];
      const withIdk = q => (q.opts || []).some(o => IDK_VALUES.includes(o[1])) ? q.opts : (q.opts || []).concat([[tr('I don\'t know', 'לא יודע/ת'), 'idk']]);
      function endSignup() { try { persist(); saveSt(); } catch (_) {} try { if (opts.onDone) opts.onDone(); } catch (_) {} }
      function tree2(g, p, a, Q) {
        const add = q => { if (q && !Q.some(x => x.id === q.id)) Q.push(q); };
        const f = fieldOf(a), work = g === 'study' || g === 'job';
        // —— the field branch, shared by studies and work ——
        if (work && f === 'hands') {
          add(q3('hands.physical', 'Physical work, sometimes outdoors — does that suit you?', 'עבודה פיזית, לפעמים בחוץ — זה מתאים לך?', 'Some trades are mostly outdoors and on your feet, others are in a workshop or indoors. It narrows the list.', 'יש מקצועות שרובם בחוץ ועל הרגליים, ויש עבודה בסדנה או בפנים. זה מצמצם את הרשימה.', [['Yes, I like that', 'כן, אוהב/ת את זה', 'yes'], ['Some of the time', 'חלק מהזמן', 'some'], ['I prefer indoors', 'מעדיף/ה בפנים', 'indoor']]));
          add(q3('hands.precision', 'What do you enjoy more?', 'מה יותר כיף לך?', 'Fine, precise work fits electronics or aircraft maintenance; big physical work fits building and metal.', 'עבודה עדינה ומדויקת מתאימה לאלקטרוניקה או לאחזקת מטוסים; עבודה גדולה ופיזית מתאימה לבנייה ולמתכת.', [['Small, precise work', 'עבודה קטנה ומדויקת', 'fine'], ['Big, physical work', 'עבודה גדולה ופיזית', 'big'], ['Fixing what broke', 'לתקן דברים שהתקלקלו', 'fix'], ['Building from scratch', 'לבנות משהו מאפס', 'build']]));
          add(q3('hands.license', 'A trade with a licensing exam (like an electrician) — OK for you?', 'מקצוע עם מבחן רישוי (כמו חשמלאי) — מתאים לך?', 'Licensed trades take longer to enter, and the licence is worth a lot later.', 'במקצועות עם רישיון לוקח יותר זמן להיכנס, והרישיון שווה הרבה אחר כך.', [['Yes', 'כן', 'yes'], ['Prefer something quicker', 'מעדיף/ה משהו מהיר יותר', 'quick']]));
          add(q3('hands.self', 'Later on — employee or your own business?', 'בהמשך — שכיר/ה או עסק משלך?', 'Many hands-on trades lead to self-employment. It changes which courses and tools come first.', 'הרבה מקצועות בידיים מובילים לעצמאות. זה משנה אילו קורסים וכלים יופיעו קודם.', [['Employee', 'שכיר/ה', 'emp'], ['My own business', 'עסק משלי', 'own'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
        }
        if (work && f === 'tech') {
          add(q3('tech.base', 'Any computer background?', 'יש לך רקע במחשבים?', 'From the army, a course or on your own. It decides whether to start with a basic course or a full track.', 'מהצבא, מקורס או לבד. זה קובע אם להתחיל בקורס בסיסי או במסלול מלא.', [['Yes, from my service', 'כן, מהשירות', 'army'], ['Self-taught', 'למדתי לבד', 'self'], ['Not really', 'לא ממש', 'none']]));
          add(q3('tech.math', 'How do you get on with maths?', 'איך את/ה עם מתמטיקה?', 'A computing degree needs a lot of maths; many practical courses need much less.', 'תואר במדעי המחשב דורש הרבה מתמטיקה; הרבה קורסים מעשיים דורשים הרבה פחות.', [['Strong', 'חזק/ה בזה', 'strong'], ['OK', 'בסדר', 'ok'], ['Hard for me', 'קשה לי', 'hard']]));
        }
        if (work && f === 'people') add(q3('people.who', 'Who would you most like to work with?', 'עם מי הכי בא לך לעבוד?', '', '', [['Children and youth', 'ילדים ונוער', 'youth'], ['Adults', 'מבוגרים', 'adults'], ['People going through a hard time', 'אנשים בתקופה קשה', 'care'], ['Customers and teams', 'לקוחות וצוותים', 'clients']]));
        if (work && f === 'creative') add(q3('creative.portfolio', 'Do you have things you made (a portfolio)?', 'יש לך דברים שעשית (תיק עבודות)?', 'In creative fields a portfolio often matters more than a certificate.', 'בתחומים יצירתיים תיק עבודות שווה הרבה פעמים יותר מתעודה.', [['Yes', 'כן', 'yes'], ['A little', 'קצת', 'some'], ['Not yet', 'עוד לא', 'no']]));
        if (work && f === 'safety') add(q3('safety.track', 'Which kind of security work?', 'איזה סוג עבודה בביטחון?', '', '', [['Police, fire or prison service', 'משטרה, כיבוי או שב"ס', 'state'], ['Security companies', 'חברות אבטחה', 'private'], ['Back to the army (career service)', 'חזרה לצבא (קבע)', 'keva'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
        if (work && f === 'business') add(q3('biz.kind', 'In business, what draws you?', 'בעולם העסקים, מה מושך אותך?', '', '', [['Numbers and money', 'מספרים וכסף', 'numbers'], ['Selling and people', 'מכירות ואנשים', 'sales'], ['Organising and managing', 'לארגן ולנהל', 'manage'], ['Marketing and online', 'שיווק ודיגיטל', 'marketing']]));
        if (work && f && f !== 'unsure' && f !== 'safety') {
          add(q3('work.where', 'Where would you like to work most of the day?', 'איפה בא לך לעבוד רוב היום?', 'It separates jobs on site, in an office, in a workshop or with people.', 'זה מבדיל בין עבודה בשטח, במשרד, בסדנה או מול אנשים.', [['On site / outdoors', 'בשטח או בחוץ', 'site'], ['In an office', 'במשרד', 'office'], ['In a workshop or lab', 'בסדנה או במעבדה', 'lab'], ['With people / customers', 'מול אנשים ולקוחות', 'people'], ['From home', 'מהבית', 'home']]));
          add(q3('study.travel', 'How far are you willing to travel to a course or work?', 'כמה רחוק מוכן/ה לנסוע לקורס או לעבודה?', 'Courses run in specific cities; this keeps the list close to you.', 'קורסים נפתחים בערים מסוימות; ככה הרשימה תישאר קרוב אליך.', [['Up to 30 minutes', 'עד חצי שעה', '30'], ['Up to an hour', 'עד שעה', '60'], ['Doesn\'t matter / can move', 'לא משנה, אפשר גם לעבור', 'any']]));
          add(q3('study.pay', 'How much are you willing to put into training?', 'כמה מוכן/ה להשקיע בהכשרה?', 'Many courses are funded for discharged soldiers, some with a small self-payment.', 'הרבה קורסים ממומנים למשוחררים, חלקם עם השתתפות עצמית קטנה.', [['Only free / fully funded', 'רק בחינם או במימון מלא', 'free'], ['A small self-payment is fine', 'השתתפות עצמית קטנה זה בסדר', 'small'], ['I can invest in it', 'אפשר להשקיע בזה', 'invest']]));
        }
        if (g === 'study') {
          add(q3('study.speed', 'How soon should studying lead to work?', 'כמה מהר הלימודים צריכים להוביל לעבודה?', 'A short course can get you working within months; a degree takes years and opens other doors.', 'קורס קצר יכול להביא לעבודה תוך חודשים; תואר לוקח שנים ופותח דלתות אחרות.', [['As soon as possible', 'כמה שיותר מהר', 'short'], ['Within about a year', 'תוך שנה בערך', 'year'], ['A long track is fine', 'מסלול ארוך זה בסדר', 'long']]));
          add(q3('study.time', 'When is it easier for you to study?', 'מתי נוח לך ללמוד?', '', '', [['Daytime', 'ביום', 'day'], ['Evenings', 'בערב', 'evening'], ['Online, from home', 'אונליין מהבית', 'online'], ['Doesn\'t matter', 'לא משנה', 'any']]));
          if (a['study.type'] === 'degree') {
            add(q3('study.english', 'How is your English?', 'איך האנגלית שלך?', 'Degrees need an English level (Amirnet or the psychometric). There are funded preparation courses.', 'לתואר צריך רמת אנגלית (אמירנט או פסיכומטרי). יש קורסי הכנה במימון.', [['Good', 'טובה', 'good'], ['Medium', 'בינונית', 'mid'], ['Weak', 'חלשה', 'weak']]));
            add(q3('degree.where', 'Where would you like to study?', 'איפה בא לך ללמוד?', '', '', [['A university', 'אוניברסיטה', 'uni'], ['A college', 'מכללה', 'college'], ['Close to home', 'קרוב לבית', 'near'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
            add(q3('degree.housing', 'Will you need housing near your studies?', 'תצטרך/י מגורים ליד הלימודים?', 'Some scholarships include housing or help with rent.', 'יש מלגות שכוללות מגורים או עזרה בשכר דירה.', [['Yes', 'כן', 'yes'], ['No', 'לא', 'no']]));
          }
          if (a['study.type'] === 'practical') add(q3('practical.field', 'Practical engineering — which area?', 'הנדסאי — באיזה תחום?', '', '', [['Electricity / electronics', 'חשמל / אלקטרוניקה', 'elec'], ['Mechanics', 'מכונות', 'mech'], ['Software', 'תוכנה', 'soft'], ['Architecture / construction', 'אדריכלות / בניין', 'arch'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
        }
        if (g === 'job') {
          add(q3('job.hours', 'Full time, part time or shifts?', 'משרה מלאה, חלקית או משמרות?', '', '', [['Full time', 'מלאה', 'full'], ['Part time', 'חלקית', 'part'], ['Shifts', 'משמרות', 'shifts'], ['Doesn\'t matter', 'לא משנה', 'any']]));
          add(q3('job.cv', 'Do you have a CV?', 'יש לך קורות חיים?', 'The CV builder turns your service into civilian language.', 'בונה קורות החיים מתרגם את השירות לשפה אזרחית.', [['Yes, ready', 'כן, מוכנים', 'ready'], ['An old one', 'ישנים', 'old'], ['No', 'אין', 'none']]));
          if (a['job.cv']) add(q3('job.interview', 'How do you feel about job interviews?', 'איך את/ה עם ראיונות עבודה?', 'You can practise out loud in the app and get feedback.', 'אפשר לתרגל באפליקציה בקול ולקבל משוב.', [['Confident', 'בטוח/ה בעצמי', 'ok'], ['So-so', 'ככה ככה', 'mid'], ['Stressed', 'מלחיץ אותי', 'stress']]));
          add(q3('job.search', 'Where have you looked so far?', 'איפה חיפשת עד עכשיו?', '', '', [['Not yet', 'עוד לא', 'none'], ['Job sites', 'אתרי דרושים', 'sites'], ['Through people I know', 'דרך מכרים', 'network'], ['The employment service', 'שירות התעסוקה', 'es']]));
          add(q3('job.salary', 'Do you know what pay to ask for?', 'יודע/ת כמה שכר לבקש?', '', '', [['Yes', 'כן', 'yes'], ['Roughly', 'בערך', 'some'], ['No idea', 'אין לי מושג', 'no']]));
          if (!(p && p.now && p.now.taxForm101)) add(q3('job.101', 'Heard of form 101 and the extra tax points for discharged soldiers?', 'שמעת על טופס 101 ועל נקודות הזיכוי למשוחררים?', 'Form 101 is filled in at work; it is how you get the tax discount.', 'טופס 101 ממלאים בעבודה, וכך מקבלים את ההנחה במס.', [['Yes, handled', 'כן, טיפלתי', 'yes'], ['Heard, not handled', 'שמעתי, לא טיפלתי', 'heard'], ['No', 'לא', 'no']]));
        }
        if (g === 'fast_money') {
          add(q3('fm.far', 'Would you work far from home for it?', 'מוכן/ה לעבוד רחוק מהבית בשביל זה?', 'Grant-earning work is in specific sectors and places, sometimes far away.', 'עבודה שמזכה במענק היא בענפים ובמקומות מסוימים, לפעמים רחוק.', [['Yes', 'כן', 'yes'], ['Only near home', 'רק קרוב לבית', 'near']]));
          add(q3('fm.check', 'Before starting, will you check the job is approved?', 'לפני שמתחילים, תבדוק/י שהעבודה מאושרת?', 'The grant is paid only for work in a sector and place approved as preferred work, so check first.', 'המענק מגיע רק על עבודה בענף ובמקום שמאושרים כעבודה מועדפת, אז כדאי לבדוק לפני.', [['I\'ll check', 'אבדוק', 'yes'], ['Already checked', 'כבר בדקתי', 'done']]));
        }
        if (g === 'big_trip') {
          add(q3('trip.where', 'Where to, roughly?', 'לאן בערך?', '', '', [['Asia', 'אסיה', 'asia'], ['South / Central America', 'דרום / מרכז אמריקה', 'latam'], ['Europe', 'אירופה', 'europe'], ['Not decided', 'עוד לא החלטתי', 'unsure']]));
          add(q3('trip.insurance', 'Travel insurance sorted?', 'ביטוח נסיעות מסודר?', '', '', [['Yes', 'כן', 'yes'], ['Not yet', 'עוד לא', 'no']]));
          add(q3('trip.after', 'And after the trip?', 'ומה אחרי הטיול?', 'Planning the return now makes coming back easier.', 'לתכנן עכשיו את החזרה עושה אותה קלה יותר.', [['Study', 'ללמוד', 'study'], ['Work', 'לעבוד', 'work'], ['Not decided', 'עוד לא החלטתי', 'unsure']]));
        }
        if (g === 'business') {
          if (a['biz.stage']) add(q3('biz.field', 'What field is the business in?', 'באיזה תחום העסק?', '', '', FIELD_OPTS.map(([l, v]) => [l, l, v])));
          add(q3('biz.course', 'Done a business course?', 'עשית קורס יזמות או ניהול עסק?', 'There are funded entrepreneurship courses for discharged soldiers.', 'יש קורסי יזמות במימון למשוחררים.', [['Yes', 'כן', 'yes'], ['Want to', 'רוצה', 'want'], ['No', 'לא', 'no']]));
          add(q3('biz.partner', 'On your own or with a partner?', 'לבד או עם שותף/ה?', '', '', [['On my own', 'לבד', 'solo'], ['With a partner', 'עם שותף/ה', 'partner']]));
        }
        if (g === 'driving') {
          add(q3('drive.type', 'Which licence?', 'איזה רישיון?', '', '', [['Private car', 'רכב פרטי', 'b'], ['Motorcycle', 'אופנוע', 'moto'], ['Truck (for work)', 'משאית (לעבודה)', 'truck']]));
          add(q3('drive.theory', 'Passed the theory test?', 'עברת תאוריה?', '', '', [['Yes', 'כן', 'yes'], ['No', 'לא', 'no']]));
        }
        if (g === 'own_place') add(q3('rent.contract', 'Ever signed a lease?', 'חתמת פעם על חוזה שכירות?', 'The first-apartment guide explains what to check in a contract.', 'המדריך לדירה ראשונה מסביר מה לבדוק בחוזה.', [['Yes', 'כן', 'yes'], ['No', 'לא', 'no']]));
        if (g === 'marriage') {
          add(q3('marry.home', 'Where will you live?', 'איפה תגורו?', '', '', [['Rent', 'בשכירות', 'rent'], ['Buy', 'נקנה דירה', 'buy'], ['With family for now', 'בינתיים עם המשפחה', 'family'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
          add(q3('marry.budget', 'Is there a budget for the wedding?', 'יש תקציב לחתונה?', 'The personal deposit can also be used for marriage.', 'את הפיקדון האישי אפשר לממש גם לחתונה.', [['Yes', 'כן', 'yes'], ['Partly', 'חלקית', 'some'], ['No', 'לא', 'no']]));
        }
        if (g === 'money_order') {
          add(q3('money.budget', 'Do you know where your money goes each month?', 'את/ה יודע/ת לאן הולך הכסף כל חודש?', '', '', [['Yes', 'כן', 'yes'], ['Roughly', 'בערך', 'some'], ['No', 'לא', 'no']]));
          add(q3('money.save', 'Any savings?', 'יש חיסכון?', '', '', [['Yes', 'כן', 'yes'], ['A little', 'קצת', 'some'], ['No', 'לא', 'no']]));
        }
        if (g === 'rest') {
          add(q3('rest.length', 'For how long, roughly?', 'לכמה זמן בערך?', '', '', [['A few weeks', 'כמה שבועות', 'weeks'], ['A few months', 'כמה חודשים', 'months'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
          add(q3('rest.after', 'And after the rest?', 'ואחרי המנוחה?', '', '', [['Work', 'לעבוד', 'work'], ['Study', 'ללמוד', 'study'], ['A trip', 'טיול', 'trip'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
        }
        if (g === 'unsure') {
          add(q3('unsure.energy', 'What gives you energy?', 'מה נותן לך אנרגיה?', 'No right answer. It points to fields worth trying.', 'אין תשובה נכונה. זה מכוון לתחומים ששווה לנסות.', [['Being with people', 'להיות עם אנשים', 'people'], ['Doing with my hands', 'לעשות עם הידיים', 'hands'], ['Solving problems', 'לפתור בעיות', 'tech'], ['Creating', 'ליצור', 'creative'], ['Being outdoors', 'להיות בחוץ', 'outdoors']]));
          add(q3('unsure.try', 'Want to try something short before deciding?', 'בא לך לנסות משהו קצר לפני שמחליטים?', '', '', [['A short course', 'קורס קצר', 'course'], ['A job for a while', 'עבודה לתקופה', 'work'], ['Volunteering', 'התנדבות', 'volunteer'], ['Not now', 'לא עכשיו', 'no']]));
        }
        if (g === 'bagrut_psy') {
          add(q3('bp.missing', 'How much of the bagrut is missing?', 'כמה חסר בבגרות?', '', '', [['One or two subjects', 'מקצוע או שניים', 'few'], ['Three or more', 'שלושה ויותר', 'many'], ['Nothing, just the psychometric', 'כלום, רק פסיכומטרי', 'none']]));
          add(q3('bp.when', 'When would you like to sit the exams?', 'מתי בא לך לגשת למבחנים?', '', '', [['Within months', 'בחודשים הקרובים', 'soon'], ['In a year or so', 'בעוד שנה בערך', 'later']]));
        }
      }
      /* life situations from the sign-up (what is hard, special situations, reserve duty) open their own branches */
      function lifeKeys() {
        const p = prof(); if (!p) return [];
        const n = (p.needs && p.needs.selected) || [], G = st.goals, out = [];
        if ((n.includes('job') || n.includes('direction')) && !G.some(g => ['job', 'fast_money', 'unsure', 'study'].includes(g))) out.push('life_job');
        if (n.includes('money') && !G.includes('money_order')) out.push('life_money');
        if ((n.includes('housing') || (p.living && p.living.type === 'unsettled')) && !G.includes('own_place')) out.push('life_housing');
        if (n.includes('rights')) out.push('life_rights');
        if (reservist(p)) out.push('life_reserve');
        if (p.groups && p.groups.lone) out.push('life_lone');
        if (p.groups && p.groups.oleh) out.push('life_oleh');
        if (n.includes('lonely')) out.push('life_lonely');
        if (n.includes('mood') && !G.includes('rest')) out.push('life_mood');
        return out;
      }
      const branchKeys = () => st.goals.concat(lifeKeys());
      // the order inside a branch: most telling first, so a small budget still asks the questions that matter
      const QPRI = {'job.dir': 1, 'job.field': 2, 'job.explore': 2.5, 'job.sub': 3, 'job.cv': 4, 'work.where': 4.5, 'job.need': 5, 'study.travel': 6.8, 'job.search': 6, 'job.reserve': 6.5, 'job.exp': 7, 'job.interview': 8, 'job.101': 9, 'job.train': 10, 'job.hours': 11, 'job.salary': 12,
        'study.type': 1, 'study.course': 1.5, 'study.field': 2, 'study.sub': 3, 'study.bagrut': 3.5, 'study.complete': 4, 'hands.physical': 4.2, 'hands.precision': 4.4, 'hands.license': 4.6, 'tech.base': 4.2, 'tech.math': 4.5,
        'study.speed': 5, 'work.where': 5.3, 'study.pay': 5.6, 'study.travel': 6.2, 'study.when': 6, 'study.fund': 7, 'study.english': 7.5, 'study.psy': 8, 'study.psy_prep': 8.5, 'study.reserve': 8.8, 'study.time': 9, 'hands.self': 9.5, 'study.sure': 10, 'study.work': 11, 'practical.field': 4, 'degree.where': 12, 'degree.housing': 13};
      const IDKISH = v => v === 'idk' || v === 'unsure' || v === 'none' || v === 'no' || v === 'what' || v === 'didnt';
      function branchBudget(g, a) {
        const BASE = {study: 6, job: 6, fast_money: 3, big_trip: 4, business: 4, driving: 3, own_place: 5, bagrut_psy: 4, marriage: 3, money_order: 4, rest: 3, unsure: 4,
          life_job: 2, life_money: 2, life_housing: 2, life_rights: 1, life_reserve: 2, life_lone: 2, life_oleh: 2, life_lonely: 2, life_mood: 1};
        let b = BASE[g] || 3;
        const f = fieldOf(a);
        // a chosen trade or field opens its own deeper level (what to study, which profession)
        if ((g === 'study' || g === 'job') && f && f !== 'unsure') b += 5;
        // uncertainty and real need earn more questions in that branch (up to +3)…
        const mine = Object.keys(a).filter(id => (st.qGoal || {})[id] === g);
        b += Math.min(3, mine.filter(id => IDKISH(a[id])).length);
        if (g === 'money_order' && (a['money.issue'] === 'debt' || a['money.issue'] === 'tight')) b += 1;
        if (g === 'life_housing' && (a['lh.now'] === 'none')) b += 1;
        // …and clarity needs fewer
        if (a['study.sure'] === 'sure' || a['job.dir'] === 'yes') b -= 1;
        return Math.max(1, b);
      }
      function lifeQuestions(k, p, a) {
        const Q = [], add = q => { if (q && !Q.some(x => x.id === q.id)) Q.push(q); };
        const living = p && p.living && p.living.type;
        if (k === 'life_job') {
          add(q3('lj.what', 'In the job search, what is missing most right now?', 'בחיפוש עבודה, מה הכי חסר עכשיו?', '', '', [['A direction', 'כיוון', 'dir'], ['A CV', 'קורות חיים', 'cv'], ['Experience', 'ניסיון', 'exp'], ['Jobs near home', 'עבודות קרוב לבית', 'near']]));
          if (a['lj.what'] === 'dir') add(q3('unsure.energy', 'What gives you energy?', 'מה נותן לך אנרגיה?', 'No right answer. It points to fields worth trying.', 'אין תשובה נכונה. זה מכוון לתחומים ששווה לנסות.', [['Being with people', 'להיות עם אנשים', 'people'], ['Doing with my hands', 'לעשות עם הידיים', 'hands'], ['Solving problems', 'לפתור בעיות', 'tech'], ['Creating', 'ליצור', 'creative'], ['Being outdoors', 'להיות בחוץ', 'outdoors']]));
          add(q3('lj.urgency', 'How urgent is it to start working?', 'כמה דחוף להתחיל לעבוד?', '', '', [['Right now', 'עכשיו', 'now'], ['Within a month', 'תוך חודש', 'month'], ['Not urgent', 'לא דחוף', 'later']]));
        }
        if (k === 'life_money') {
          add(q3('lm.what', 'What is the most pressing about money?', 'מה הכי לוחץ בכסף?', '', '', [['Everyday expenses', 'הוצאות יומיומיות', 'daily'], ['Debts', 'חובות', 'debt'], ['The bank / overdraft', 'הבנק או המינוס', 'bank'], ['Not sure', 'לא בטוח/ה', 'unsure']]));
          add(q3('lm.grant', 'Has the discharge grant arrived?', 'מענק השחרור כבר נכנס?', '', '', [['Yes', 'כן', 'yes'], ['Not yet', 'עוד לא', 'no'], ['Don\'t know', 'לא יודע/ת', 'idk']]));
          if (a['lm.what'] === 'debt' || a['lm.what'] === 'bank') add(q3('lm.help', 'Want to see where to get free financial guidance?', 'רוצה לראות איפה מקבלים ליווי כלכלי בחינם?', '', '', [['Yes', 'כן', 'yes'], ['Not now', 'לא עכשיו', 'no']]));
        }
        if (k === 'life_housing' || k === 'life_lone') {
          if (!living) add(q3('lh.now', 'Where do you live right now?', 'איפה את/ה גר/ה עכשיו?', '', '', [['With my parents', 'אצל ההורים', 'parents'], ['Renting', 'בשכירות', 'rent'], ['A soldiers\' home', 'בבית חיילים', 'home'], ['No stable place', 'אין לי מקום קבוע', 'none']]));
          if (a['lh.now'] === 'none' || living === 'unsettled') add(q3('lh.sleep', 'Do you have somewhere to sleep this week?', 'יש לך איפה לישון בשבוע הקרוב?', 'If not, there are people who help with this today. The plan puts them first.', 'אם לא, יש מי שעוזר בזה כבר היום. התוכנית תשים אותם ראשונים.', [['Yes', 'כן', 'yes'], ['Not sure', 'לא בטוח/ה', 'unsure']]));
          if (k === 'life_housing') add(q3('lh.next', 'What is the next step for housing?', 'מה הצעד הבא בדיור?', '', '', [['Renting on my own', 'לשכור לבד', 'rent'], ['Renting with roommates', 'לשכור עם שותפים', 'room'], ['Staying where I am for now', 'להישאר איפה שאני בינתיים', 'stay'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
        }
        if (k === 'life_lone') add(q3('llone.support', 'Is someone accompanying you after discharge?', 'יש מי שמלווה אותך אחרי השחרור?', 'There are organisations that keep accompanying lone soldiers after discharge.', 'יש גופים שממשיכים ללוות חיילים בודדים גם אחרי השחרור.', [['Yes', 'כן', 'yes'], ['No', 'לא', 'no'], ['Didn\'t know there was', 'לא ידעתי שיש', 'didnt']]));
        if (k === 'life_rights') add(q3('lr.checked', 'Have you checked your personal area for what you are owed?', 'בדקת כבר באזור האישי מה מגיע לך?', 'The binding amounts and dates are in the Division\'s personal area.', 'הסכומים והמועדים המחייבים נמצאים באזור האישי של האגף.', [['Yes', 'כן', 'yes'], ['No', 'לא', 'no'], ['What is that?', 'מה זה?', 'what']]));
        if (k === 'life_reserve') {
          add(q3('lres.affect', 'Where does reserve duty affect you most?', 'במה המילואים הכי משפיעים עליך?', '', '', [['Work', 'עבודה', 'work'], ['Studies', 'לימודים', 'study'], ['Money', 'כסף', 'money'], ['Family and home', 'משפחה ובית', 'family'], ['Not much', 'לא ממש', 'none']]));
          add(q3('lres.know', 'Do you know the benefits for reservists?', 'מכיר/ה את ההטבות למשרתי מילואים?', '', '', [['Yes', 'כן', 'yes'], ['A bit', 'קצת', 'some'], ['No', 'לא', 'no']]));
        }
        if (k === 'life_oleh') {
          add(q3('oleh.hebrew', 'How is your Hebrew?', 'איך העברית?', '', '', [['Good', 'טובה', 'good'], ['Medium', 'בינונית', 'mid'], ['Weak', 'חלשה', 'weak']]));
          add(q3('oleh.family', 'Is your family in Israel?', 'המשפחה בארץ?', '', '', [['Yes', 'כן', 'yes'], ['Abroad', 'בחו"ל', 'abroad'], ['Partly', 'חלק', 'some']]));
        }
        if (k === 'life_lonely') {
          add(q3('rest.someone', 'Is there someone close you can talk to?', 'יש מישהו קרוב שאפשר לדבר איתו?', 'No right answer. If not, the plan puts free, confidential lines first.', 'אין תשובה נכונה. אם לא, התוכנית תשים קודם קווים חינמיים ודיסקרטיים.', [['Yes', 'כן', 'yes'], ['Not really', 'לא ממש', 'no']]));
          add(q3('ly.want', 'What would help most?', 'מה הכי היה עוזר?', '', '', [['Meeting people my age', 'להכיר אנשים בגילי', 'meet'], ['Someone to guide me', 'מישהו שילווה אותי', 'mentor'], ['Talking to a professional', 'לדבר עם איש/אשת מקצוע', 'pro'], ['Not now', 'לא עכשיו', 'no']]));
        }
        if (k === 'life_mood') add(q3('lmo.lines', 'Would you like free, confidential support lines at hand?', 'רוצה שיהיו לך בהישג יד קווי תמיכה חינמיים ודיסקרטיים?', 'Nothing to explain. They will just be there if you need them.', 'לא צריך להסביר כלום. הם פשוט יהיו שם אם תצטרך/י.', [['Yes', 'כן', 'yes'], ['Not now', 'לא עכשיו', 'no']]));
        return Q;
      }
      /* deeper trees: the exact sub-field inside a broad field, and more questions per goal, so the plan
         is built for this person and not for "someone who wants to study". Each has a plain question + why. */
      const SUB = {
        tech: [['Software development', 'תכנות ופיתוח תוכנה', 'code'], ['Cyber / information security', 'סייבר ואבטחת מידע', 'cyber'], ['Data & AI', 'דאטה ובינה מלאכותית', 'data'], ['Software testing (QA)', 'בדיקות תוכנה (QA)', 'qa'], ['IT support & networks', 'תמיכה טכנית ורשתות (IT)', 'it'], ['Electronics & hardware', 'אלקטרוניקה וחומרה', 'hw']],
        hands: [['Electricity', 'חשמל', 'elec'], ['Mechanics & vehicles', 'מכונאות ורכב', 'mech'], ['Building & renovation', 'בנייה ושיפוצים', 'build'], ['Plumbing & air-conditioning', 'אינסטלציה ומיזוג אוויר', 'plumb'], ['Welding & metalwork', 'ריתוך ומסגרות', 'metal'], ['Carpentry', 'נגרות', 'wood']],
        business: [['Bookkeeping & accounting', 'הנהלת חשבונות וחשבונאות', 'acct'], ['Sales & service', 'מכירות ושירות', 'sales'], ['Marketing & digital', 'שיווק ודיגיטל', 'mkt'], ['Management, operations & logistics', 'ניהול, תפעול ולוגיסטיקה', 'ops'], ['Economics & finance', 'כלכלה ופיננסים', 'fin'], ['Real estate', 'נדל"ן', 'realestate']],
        people: [['Teaching & education', 'הוראה וחינוך', 'edu'], ['Psychology & social work', 'פסיכולוגיה ועבודה סוציאלית', 'social'], ['Nursing & medicine', 'סיעוד ורפואה', 'nurse'], ['Therapy professions (physio, OT)', 'מקצועות טיפוליים (פיזיותרפיה, ריפוי בעיסוק)', 'para'], ['Human resources', 'משאבי אנוש', 'hr'], ['Youth work & guiding', 'הדרכה ועבודה עם נוער', 'youth']],
        creative: [['Graphic design', 'עיצוב גרפי', 'graphic'], ['Video & editing', 'וידאו ועריכה', 'video'], ['Photography', 'צילום', 'photo'], ['Music & sound', 'מוזיקה וסאונד', 'music'], ['Architecture & interior design', 'אדריכלות ועיצוב פנים', 'arch'], ['Writing & content', 'כתיבה ותוכן', 'content']],
        safety: [['Security', 'אבטחה', 'security'], ['Police & prison service', 'משטרה ושב"ס', 'police'], ['Firefighting & rescue', 'כיבוי והצלה', 'fire'], ['Emergency medicine (paramedic / medic)', 'רפואת חירום (פרמדיק / חובש)', 'ems'], ['Defence industries', 'תעשיות ביטחוניות', 'defense']]
      };
      const fieldName = f => { const o = FIELD_OPTS.find(x => x[1] === f); return o ? o[0] : ''; };
      const subLabel = (f, v) => { const o = (SUB[f] || []).find(x => x[2] === v); return o ? tr(o[0], o[1]) : ''; };
      const subQ = (id, f) => SUB[f] ? {id, q: tr('Within ' + fieldName(f) + ' — what draws you most?', 'ובתוך ' + fieldName(f) + ' — מה הכי מושך אותך?'),
        hint: tr('So the plan points to the exact courses, studies and jobs of that profession, not a general field.', 'כדי שהתוכנית תכוון למסלולים, לקורסים ולמשרות של המקצוע המדויק — ולא לתחום כללי.'),
        opts: SUB[f].map(([en, he_, v]) => [tr(en, he_), v]).concat([[tr('Not sure yet', 'עוד לא בטוח/ה'), 'unsure']])} : null;
      function moreFor(g, p, a, Q) {
        const add = q => { if (q && !Q.some(x => x.id === q.id)) Q.push(q); };
        // the exact profession is asked right after the broad field, not at the end
        const addAfter = (afterIds, q) => { if (!q || Q.some(x => x.id === q.id)) return; let k = -1; afterIds.forEach(id => { const i = Q.findIndex(x => x.id === id); if (i > k) k = i; }); if (k >= 0) Q.splice(k + 1, 0, q); else Q.unshift(q); };
        if (g === 'study') {
          const f = a['study.field']; if (f && f !== 'unsure') addAfter(['study.field'], subQ('study.sub', f));
          add({id: 'study.when', q: tr('When would you like to start studying?', 'מתי מתחילים ללמוד?'), hint: tr('If it\'s soon, registration dates and the psychometric matter now.', 'אם זה בקרוב — מועדי ההרשמה והפסיכומטרי חשובים כבר עכשיו.'),
            opts: [[tr('Within the coming year', 'בשנה הקרובה'), 'now'], [tr('In about a year or more', 'בעוד שנה או יותר'), 'later'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'unsure']]});
          add({id: 'study.work', q: tr('Do you want to work while you study?', 'לעבוד במקביל ללימודים?'), hint: tr('It affects which track fits (day / evening) and the budget.', 'זה משפיע על איזה מסלול מתאים (בוקר / ערב) ועל התקציב.'),
            opts: [[tr('Yes, I\'ll need to', 'כן, אצטרך'), 'yes'], [tr('Maybe a little', 'אולי קצת'), 'maybe'], [tr('No, just study', 'לא, רק ללמוד'), 'no']]});
          add({id: 'study.fund', q: tr('How do you plan to pay for your studies?', 'איך מתוכנן לממן את הלימודים?'), hint: tr('The personal deposit can be used for studies, and there are scholarships for discharged soldiers.', 'את הפיקדון האישי אפשר לנצל ללימודים, ויש מלגות למשוחררים. נראה לך מה מתאים.'),
            opts: [[tr('From my personal deposit', 'מהפיקדון האישי'), 'deposit'], [tr('Scholarships', 'מלגות'), 'scholar'], [tr('From working', 'מעבודה'), 'work'], [tr('Family help', 'עזרה מהמשפחה'), 'family'], [tr('Haven\'t thought about it', 'עוד לא חשבתי על זה'), 'unsure']]});
        }
        if (g === 'job') {
          const f = a['job.field']; if (f && f !== 'unsure') addAfter(['job.field', 'job.dir'], subQ('job.sub', f));
          add({id: 'job.cv', q: tr('Do you have a CV ready?', 'יש לך קורות חיים מוכנים?'), hint: tr('A good CV is the first step; if not, we\'ll build one from your service.', 'קורות חיים טובים הם הצעד הראשון. אם אין — נבנה יחד מהשירות שלך.'),
            opts: [[tr('Yes, up to date', 'כן, מעודכנים'), 'yes'], [tr('Yes, but old', 'יש, אבל ישנים'), 'old'], [tr('No', 'אין לי'), 'no']]});
          add({id: 'job.search', q: tr('Where are you in the job search?', 'איפה עומד חיפוש העבודה?'), hint: tr('So we start from your stage — with interviews already, we\'ll practise interviewing.', 'כדי להתחיל מהשלב שלך — אם כבר יש ראיונות, נתרגל ראיון.'),
            opts: [[tr('Haven\'t started', 'עוד לא התחלתי'), 'not'], [tr('Sent a few CVs', 'שלחתי כמה קורות חיים'), 'sent'], [tr('Already had interviews', 'כבר הגעתי לראיונות'), 'inter']]});
          add({id: 'job.hours', q: tr('What kind of position suits you?', 'איזו משרה מתאימה לך?'), hint: tr('It helps pick jobs that fit your life (e.g. studying at the same time).', 'זה עוזר לבחור משרות שמתאימות לחיים שלך (למשל לימודים במקביל).'),
            opts: [[tr('Full time', 'משרה מלאה'), 'full'], [tr('Part time', 'משרה חלקית'), 'part'], [tr('Shifts', 'משמרות'), 'shifts'], [tr('Doesn\'t matter', 'לא משנה לי'), 'any']]});
        }
        if (g === 'fast_money' && a['fm.state'] !== 'working') add({id: 'fm.move', q: tr('Would you live near the job for a while (e.g. in Eilat, a kibbutz or a moshav)?', 'לגור ליד העבודה לתקופה (למשל באילת, בקיבוץ או במושב)?'), hint: tr('Some preferred-work jobs (hotels, farming) offer housing on site — it widens the options.', 'חלק מהעבודות המועדפות (מלונאות, חקלאות) מציעות מגורים במקום — זה מרחיב את האפשרויות.'),
          opts: [[tr('Yes', 'כן'), 'yes'], [tr('Maybe', 'אולי'), 'maybe'], [tr('No, only near home', 'לא, רק ליד הבית'), 'no']]});
        if (g === 'big_trip') {
          add({id: 'trip.len', q: tr('How long is the trip?', 'לכמה זמן הטיול?'), hint: tr('The length sets how much to save and what to arrange before (insurance, passport).', 'משך הטיול קובע כמה צריך לחסוך ומה לסדר לפני (ביטוח, דרכון).'),
            opts: [[tr('A few weeks', 'כמה שבועות'), 'short'], [tr('1–3 months', '1–3 חודשים'), 'mid'], [tr('More than 3 months', 'יותר מ-3 חודשים'), 'long']]});
          add({id: 'trip.where', q: tr('Roughly where to?', 'לאן בערך?'), hint: tr('Only to aim the money planning — the destination changes the cost a lot.', 'רק כדי לכוון את תכנון הכסף — היעד משנה מאוד את העלות.'),
            opts: [[tr('South America', 'דרום אמריקה'), 'sa'], [tr('East Asia / India', 'מזרח אסיה / הודו'), 'asia'], [tr('Europe', 'אירופה'), 'eu'], [tr('Not decided / other', 'עוד לא החלטתי / אחר'), 'other']]});
        }
        if (g === 'business') {
          add({id: 'biz.field', q: tr('In which field is the business?', 'באיזה תחום העסק?'), hint: tr('So the guidance and courses fit your kind of business.', 'כדי שהליווי והקורסים יתאימו לסוג העסק שלך.'), opts: FIELD_OPTS});
          add({id: 'biz.alone', q: tr('On your own or with a partner?', 'לבד או עם שותף?'), hint: tr('With a partner it\'s worth agreeing roles and money in writing early.', 'עם שותף שווה לסכם מראש בכתב תפקידים וכסף.'),
            opts: [[tr('On my own', 'לבד'), 'solo'], [tr('With a partner', 'עם שותף'), 'partner'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'unsure']]});
        }
        if (g === 'driving') add({id: 'drive.type', q: tr('Which licence?', 'איזה רישיון?'), hint: tr('A professional licence can also open a job — we\'ll show that in the plan.', 'רישיון מקצועי יכול גם לפתוח עבודה — נראה את זה בתוכנית.'),
          opts: [[tr('Private car (B)', 'רכב פרטי (B)'), 'car'], [tr('Motorcycle', 'אופנוע'), 'moto'], [tr('Heavy / professional (truck, bus)', 'רכב כבד / מקצועי (משאית, אוטובוס)'), 'pro']]});
        if (g === 'marriage') add({id: 'marry.home', q: tr('Where will you live after the wedding?', 'איפה תגורו אחרי החתונה?'), hint: tr('The deposit can go to the wedding or to a home — worth deciding in advance.', 'את הפיקדון אפשר לנצל לחתונה או לדירה — שווה להחליט מראש למה.'),
          opts: [[tr('Renting', 'בשכירות'), 'rent'], [tr('Buying', 'נקנה דירה'), 'buy'], [tr('With family for now', 'בינתיים אצל המשפחה'), 'family'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'unsure']]});
        if (g === 'money_order') add({id: 'money.track', q: tr('Do you know where your money goes each month?', 'ידוע לך לאן הולך הכסף שלך כל חודש?'), hint: tr('If not — the budget planner sorts it out in a few minutes.', 'אם לא — תכנון התקציב יעשה לך סדר בכמה דקות.'),
          opts: [[tr('Yes', 'כן'), 'yes'], [tr('Roughly', 'בערך'), 'rough'], [tr('No idea', 'אין לי מושג'), 'no']]});
        if (g === 'rest') add({id: 'rest.len', q: tr('How long do you want to give yourself?', 'כמה זמן לתת לעצמך?'), hint: tr('There\'s no wrong answer — the plan stays light and fits it.', 'אין תשובה לא נכונה — התוכנית תהיה קלה ותתאים לזה.'),
          opts: [[tr('A few weeks', 'כמה שבועות'), 'weeks'], [tr('A month or two', 'חודש-חודשיים'), 'months'], [tr('Not sure', 'לא יודע/ת'), 'unsure']]});
        if (g === 'unsure') add({id: 'unsure.likes', q: tr('What did you enjoy most — in service or before?', 'ממה הכי נהנית — בשירות או לפני?'), hint: tr('A first hint for a direction — we\'ll use it in the field quiz.', 'זה רמז ראשון לכיוון — נשתמש בו בשאלון התחומים.'),
          opts: [[tr('Working with people', 'לעבוד עם אנשים'), 'people'], [tr('Working with my hands', 'לעבוד עם הידיים'), 'hands'], [tr('Thinking and solving problems', 'לחשוב ולפתור בעיות'), 'think'], [tr('Being in the field, on the move', 'להיות בשטח ובתנועה'), 'out'], [tr('Creating and designing', 'ליצור ולעצב'), 'create']]});
      }
      // Every guided question in words that stand on their own: a clear question, why we ask / what a term means,
      // and answers that make sense without the question. [en, he] pairs; option labels keyed by value.
      const CLARIFY = {
        status: {q: ['Where are you in your service right now?', 'איפה זה עומד היום מבחינת השירות?'], hint: ['So the plan fits your stage — what matters before discharge is different from a year after.', 'כדי שהתוכנית תתאים לשלב שלך — מה שחשוב לפני השחרור שונה ממה שחשוב שנה אחריו.'],
          opts: {pre: ['Still serving — discharge is coming', 'עדיין בשירות — השחרור מתקרב'], recent: ['Discharged in the last year', 'השתחררתי בשנה האחרונה'], past: ['Discharged more than a year ago', 'השתחררתי לפני יותר משנה'], reserve: ['Discharged and doing reserve duty', 'השתחררתי ואני במילואים']}},
        goals: {q: ['What do you want to get done in the coming period? Pick everything that fits.', 'מה על הפרק בתקופה הקרובה? אפשר לבחור כמה.'], hint: ['Pick everything you\'re thinking about — the next questions will only be about what you chose.', 'בוחרים את כל מה שעל הפרק — השאלות הבאות יהיו רק על מה שבחרת.']},
        timeline: {q: ['When do you want to start working on these goals?', 'מתי להתחיל לפעול על המטרות האלה?'], hint: ['If it\'s soon, the plan starts with what is urgent.', 'אם זה בקרוב, התוכנית תתחיל ממה שדחוף.'],
          opts: {now: ['Right now', 'כבר עכשיו'], soon: ['In a month or two', 'בעוד חודש-חודשיים'], later: ['Later on', 'יותר מאוחר'], unsure: ['Not sure yet', 'עוד לא בטוח/ה']}},
        periphery: {q: ['Do you live in the periphery or a national-priority area?', 'מקום המגורים שלך בפריפריה או ביישוב בעדיפות לאומית?'], hint: ['For example the Negev, the Galilee, the Arava or the Golan. These areas have extra grants and scholarships.', 'למשל בנגב, בגליל, בערבה או ברמת הגולן. באזורים האלה יש מענקים ומלגות נוספים.'],
          opts: {yes: ['Yes', 'כן'], no: ['No', 'לא'], na: ['Not sure', 'לא בטוח/ה']}},
        lone: {q: ['Were you recognised as a lone soldier in the army?', 'היית מוכר בצבא כחייל בודד?'], hint: ['A lone soldier is a soldier without family support in Israel. They get extra rights after discharge (rent, grants).', 'חייל בודד הוא חייל בלי תמיכה של משפחה בארץ. מגיעות לו זכויות נוספות אחרי השחרור (שכירות, מענקים).'],
          opts: {yes: ['Yes, I was a lone soldier', 'כן, הייתי חייל בודד'], no: ['No', 'לא']}},

        'study.bagrut': {q: ['Do you have a bagrut (matriculation) certificate?', 'יש לך תעודת בגרות?'], hint: ['Most degrees require a full bagrut. Without one there are other routes (a mechina, completing exams).', 'רוב התארים דורשים בגרות מלאה. בלעדיה יש מסלולים אחרים (מכינה, השלמת בחינות).'],
          opts: {full: ['Yes, full bagrut', 'כן, בגרות מלאה'], partial: ['Partial — some exams missing', 'חלקית — חסרות לי בחינות'], none: ['No bagrut / didn\'t finish 12th grade', 'אין לי בגרות / לא סיימתי י"ב']}},
        'study.psy': {q: ['Have you taken the psychometric exam?', 'עשית את המבחן הפסיכומטרי?'], hint: ['The university entrance exam. Needed for most degrees (not for practical-engineer studies or courses).', 'מבחן הכניסה לאוניברסיטאות. צריך אותו לרוב התארים (לא להנדסאי ולא לקורסים).'],
          opts: {done: ['Yes, I took it', 'כן, עשיתי'], planning: ['Not yet, but I plan to', 'עוד לא, אבל אני מתכנן'], no: ['Not planning to', 'לא מתכנן לעשות']}},
        'study.type': {q: ['What kind of studies interests you?', 'איזה סוג לימודים מעניין אותך?'], hint: ['A degree takes 3–4 years, practical engineer about 2, a professional course a few months.', 'תואר לוקח 3–4 שנים, הנדסאי בערך שנתיים, קורס מקצועי כמה חודשים.'],
          opts: {degree: ['An academic degree (university / college)', 'תואר אקדמי (אוניברסיטה / מכללה)'], practical: ['Practical engineer / technician', 'הנדסאי / טכנאי'], course: ['A short professional course', 'קורס מקצועי קצר'], unsure: ['Don\'t know yet', 'עוד לא יודע/ת']}},
        'study.field': {q: ['Which field would you like to study?', 'באיזה תחום היית רוצה ללמוד?'], hint: ['A general direction is enough — it helps find scholarships and the right institutions.', 'מספיק כיוון כללי — זה עוזר למצוא מלגות ומוסדות מתאימים.']},
        'study.complete': {q: ['To start studying without a full bagrut — which route suits you?', 'כדי להתחיל ללמוד בלי בגרות מלאה — איזה מסלול מתאים לך?'], hint: ['A mechina is a preparatory year that replaces the bagrut for admission. Both are often funded for discharged soldiers.', 'מכינה היא שנת הכנה שמחליפה את הבגרות בקבלה ללימודים. שני המסלולים לרוב ממומנים לחיילים משוחררים.'],
          opts: {bagrut: ['Complete the missing bagrut exams', 'להשלים את בחינות הבגרות שחסרות'], mechina: ['A pre-academic mechina', 'מכינה קדם-אקדמית'], unsure: ['Don\'t know yet', 'עוד לא יודע/ת']}},
        'study.psy_prep': {q: ['How do you plan to prepare for the psychometric exam?', 'איך מתוכננת ההכנה לפסיכומטרי?'], hint: ['A prep course can be paid from the personal deposit.', 'קורס הכנה אפשר לממן מהפיקדון האישי.'],
          opts: {course: ['A prep course', 'קורס הכנה'], self: ['On my own (books, online)', 'לבד (ספרים, אונליין)'], unsure: ['Don\'t know yet', 'עוד לא יודע/ת']}},
        'study.sure': {q: ['How sure are you about the field you chose?', 'עד כמה התחום שבחרת ברור לך?'], hint: ['If you\'re still checking, we\'ll add a short questionnaire to sharpen it.', 'אם זה עוד בבדיקה, נוסיף שאלון קצר שיעזור לחדד.'],
          opts: {sure: ['Pretty sure', 'די בטוח'], lean: ['Leaning towards it', 'נוטה לזה'], checking: ['Still checking', 'עוד בודק']}},

        'job.dir': {q: ['Do you know what kind of job you\'re looking for?', 'יש לך כבר כיוון לעבודה מסוימת?'], hint: ['Even a rough direction helps — we\'ll match a CV and interview practice to it.', 'גם כיוון כללי עוזר — נתאים אליו קורות חיים ותרגול ראיון.'],
          opts: {yes: ['Yes, I know what I want', 'כן, אני יודע מה אני רוצה'], some: ['Roughly', 'בערך'], no: ['Not yet', 'עוד לא']}},
        'job.field': {q: ['In which field do you want to work?', 'באיזה תחום לעבוד?'], hint: ['A rough direction is enough (e.g. tech, logistics, security, sales). It decides which jobs and courses we show.', 'מספיק כיוון כללי (למשל הייטק, לוגיסטיקה, אבטחה, מכירות). לפי זה נראה לך משרות וקורסים מתאימים.']},
        'job.explore': {q: ['How would you like to find a work direction?', 'איך נוח לך למצוא כיוון לעבודה?'], hint: ['Everyone finds a direction differently — pick the way that feels easiest for you.', 'כל אחד מוצא כיוון בדרך אחרת — בוחרים את הדרך שהכי נוחה לך.'],
          opts: {talk: ['Talk it through with the Companion', 'לדבר על זה עם המלווה'], quiz: ['A short fit questionnaire', 'שאלון התאמה קצר'], try: ['Try a few jobs and see', 'לנסות כמה עבודות ולראות']}},
        'job.exp': {q: ['Do you have experience or training in this field?', 'יש לך ניסיון או הכשרה בתחום הזה?'], hint: ['Experience from the army counts too.', 'גם ניסיון מהצבא נחשב.'],
          opts: {yes: ['Yes', 'כן'], some: ['A little', 'קצת'], no: ['Not yet', 'עוד לא']}},
        'job.need': {q: ['What matters most to you in your first job?', 'מה הכי חשוב לך בעבודה הראשונה?'], hint: ['Pick the one thing you\'d least give up. The plan will put jobs that match it first.', 'בוחרים את הדבר שהכי פחות היית מוותר עליו. התוכנית תציג קודם עבודות שמתאימות לזה.'],
          opts: {money: ['Earning well, quickly', 'להרוויח טוב ומהר'], grow: ['Learning and moving up', 'ללמוד ולהתקדם'], stable: ['A stable, secure job', 'עבודה יציבה ובטוחה'], flex: ['Flexible hours', 'שעות גמישות']}},
        'job.train': {q: ['Does the job you want require a course or training?', 'העבודה שאתה רוצה דורשת קורס או הכשרה?'], hint: ['There are free / subsidised courses for discharged soldiers.', 'יש קורסים בחינם או במימון לחיילים משוחררים.'],
          opts: {yes: ['Yes', 'כן'], no: ['No / not sure', 'לא / לא בטוח/ה']}},

        'fm.state': {q: ['"Preferred work" (agriculture, hotels, construction…) pays an extra grant. Where are you with it?', '"עבודה מועדפת" (חקלאות, מלונאות, בנייה…) מזכה במענק נוסף. איפה זה עומד אצלך?'], hint: ['You need 6 months of work in an approved field, within 2 years of discharge.', 'צריך 6 חודשי עבודה בתחום מאושר, בתוך שנתיים מהשחרור.'],
          opts: {working: ['Already working in it', 'כבר עובד/ת בזה'], start: ['Want to start', 'רוצה להתחיל'], what: ['Not sure which jobs count', 'לא יודע/ת אילו עבודות נחשבות']}},
        'fm.area': {q: ['Which kind of preferred work would suit you?', 'איזה סוג עבודה מועדפת היה מתאים לך?'], hint: ['Preferred work is work in approved sectors after discharge that gives an extra state grant. Pick the kind of work you\'d be willing to do.', 'עבודה מועדפת היא עבודה בענפים מאושרים אחרי השחרור שמזכה במענק נוסף מהמדינה. בוחרים איזה סוג עבודה מתאים לך.'],
          opts: {agri: ['Agriculture / outdoors', 'חקלאות / עבודת שטח'], hotel: ['Hotels / tourism', 'מלונאות / תיירות'], build: ['Construction / a factory', 'בנייה / מפעל'], any: ['Open to anything', 'פתוח לכל אחד']}},
        'fm.when': {q: ['When could you start working?', 'מתי אפשר להתחיל לעבוד?'], hint: ['The time window for preferred work starts at discharge, so the start date matters.', 'החלון לעבודה מועדפת מתחיל מהשחרור, לכן חשוב מתי אפשר להתחיל.'], opts: {now: ['Right away', 'מיד'], soon: ['In a month or two', 'בעוד חודש-חודשיים'], later: ['Later on', 'יותר מאוחר']}},

        'trip.when': {q: ['About the trip abroad: when are you thinking of flying?', 'על הטיול לחו"ל: מתי הטיסה בערך?'], hint: ['It helps plan the money and the paperwork (passport, insurance) in time.', 'זה עוזר לתכנן בזמן את הכסף ואת הסידורים (דרכון, ביטוח).'], opts: {soon: ['In the next few months', 'בחודשים הקרובים'], later: ['Later this year', 'בהמשך השנה'], unsure: ['Not sure yet', 'עוד לא בטוח/ה']}},
        'trip.fund': {q: ['How will you pay for the trip?', 'איך תממן את הטיול?'], hint: ['A trip is paid from the discharge grant — the personal deposit can\'t be used for travel.', 'טיול משלמים מהמענק — את הפיקדון האישי אי אפשר להוציא על טיול.'],
          opts: {work: ['I\'ll work before the trip', 'אעבוד לפני הטיול'], grant: ['From the discharge grant', 'ממענק השחרור'], unsure: ['Not decided yet', 'עוד לא החלטתי']}},
        'trip.saved': {q: ['Have you started saving for the trip?', 'התחלת לחסוך לטיול?'], hint: ['If not yet, the plan will add a simple savings step before the trip.', 'אם עוד לא — התוכנית תוסיף צעד חיסכון פשוט לפני הטיול.'], opts: {yes: ['Yes', 'כן'], no: ['Not yet', 'עוד לא']}},

        'biz.stage': {q: ['About your business: how far along is it?', 'על העסק שלך: באיזה שלב הוא?'], hint: ['The first steps for an idea are different from those for a business that has already started.', 'הצעדים הראשונים לרעיון שונים מהצעדים לעסק שכבר התחיל.'], opts: {idea: ['Just an idea for now', 'בינתיים רק רעיון'], plan: ['I have a plan', 'יש לי תוכנית'], started: ['Already started', 'כבר התחלתי']}},
        'biz.need': {q: ['What does the business need most right now?', 'מה העסק הכי צריך עכשיו?'], hint: ['Pick the biggest gap right now — the plan will point you to the help for exactly that.', 'בוחרים מה הכי חסר עכשיו — התוכנית תכוון אותך לעזרה בדיוק בזה.'], opts: {money: ['Money / funding', 'כסף / מימון'], know: ['Knowledge and mentoring', 'ידע וליווי'], customers: ['Customers', 'לקוחות']}},
        'biz.fund': {q: ['Where would the money for the business come from?', 'מאיפה יבוא הכסף לעסק?'], hint: ['Opening a business is an approved use of the personal deposit. There are also state-guaranteed loans.', 'פתיחת עסק היא שימוש מאושר בפיקדון האישי. יש גם הלוואות בערבות המדינה.'],
          opts: {deposit: ['From my personal deposit', 'מהפיקדון האישי שלי'], loan: ['A loan', 'הלוואה'], unsure: ['Don\'t know yet', 'עוד לא יודע/ת']}},

        'drive.stage': {q: ['About the driving licence: where are you?', 'על רישיון הנהיגה: איפה זה עומד?'], hint: ['So the plan starts from where you actually are, not from the beginning.', 'כדי שהתוכנית תתחיל מהנקודה שבה דברים באמת עומדים, ולא מההתחלה.'], opts: {no: ['Haven\'t started lessons', 'עוד לא התחלתי שיעורים'], mid: ['In the middle of lessons', 'באמצע שיעורים'], fund: ['Need help paying for it', 'צריך עזרה במימון']}},
        'drive.deposit': {q: ['Did you know the personal deposit can pay for driving lessons?', 'ידעת שאפשר לממן שיעורי נהיגה מהפיקדון האישי?'], hint: ['The personal deposit can be used for a few approved goals, and a driving licence is one of them.', 'את הפיקדון האישי אפשר לנצל לכמה מטרות מאושרות, ורישיון נהיגה הוא אחת מהן.'], opts: {yes: ['Yes, I knew', 'כן, ידעתי'], no: ['No — good to know', 'לא — טוב לדעת']}},

        'place.mode': {q: ['About your own place: do you want to rent or buy?', 'על דירה משלך: לשכור או לקנות?'], hint: ['Renting and buying need very different steps and money, so the plan is built differently.', 'שכירות וקנייה דורשות צעדים וכסף שונים מאוד, לכן התוכנית נבנית אחרת.'], opts: {rent: ['Rent', 'לשכור'], buy: ['Buy', 'לקנות'], unsure: ['Don\'t know yet', 'עוד לא יודע/ת']}},
        'place.who': {q: ['Who are you planning to live with in the new apartment?', 'עם מי מתוכנן לגור בדירה החדשה?'], hint: ['It changes the budget: with roommates the rent splits, alone it costs more.', 'זה משנה את התקציב: עם שותפים השכירות מתחלקת, לבד זה יקר יותר.'],
          opts: {solo: ['Alone — a place just for me', 'לבד — דירה רק שלי'], roommates: ['With roommates (splitting rent)', 'עם שותפים (מתחלקים בשכירות)'], partner: ['With a partner', 'עם בן או בת זוג']}},
        'place.when': {q: ['When do you want to move into the new apartment?', 'מתי לעבור לדירה החדשה?'], hint: ['If it\'s soon, the plan starts with what has to be ready before moving (money, documents).', 'אם זה בקרוב, התוכנית תתחיל ממה שצריך להכין לפני המעבר (כסף, מסמכים).'], opts: {soon: ['Within 3 months', 'בתוך 3 חודשים'], year: ['Sometime this year', 'במהלך השנה'], explore: ['Just checking for now', 'בינתיים רק בודק']}},
        'rent.area': {q: ['What matters most in where you rent?', 'מה הכי חשוב לך במיקום של הדירה?'], hint: ['Pick what matters most — it helps choose where to look and what it will cost.', 'בוחרים מה הכי חשוב — זה עוזר להחליט איפה לחפש וכמה זה יעלה.'], opts: {family: ['Near my family', 'קרוב למשפחה'], work: ['Near work or studies', 'קרוב לעבודה או ללימודים'], cheap: ['As cheap as possible', 'כמה שיותר זול'], open: ['No preference', 'אין לי העדפה']}},
        'rent.budget': {q: ['Do you know how much rent you can afford each month?', 'ידוע לך כמה שכירות אפשר לשלם בחודש?'], hint: ['If not, the plan adds a quick check from your income.', 'אם לא, התוכנית תוסיף בדיקה מהירה לפי ההכנסה שלך.'], opts: {yes: ['Yes, roughly', 'כן, בערך'], no: ['No idea', 'אין לי מושג']}},
        'rent.guarantee': {q: ['Do you have a guarantor or a security deposit for the lease?', 'יש לך ערב או פיקדון בשביל חוזה השכירות?'], hint: ['Landlords usually ask for one: a guarantor is a person who signs that they\'ll pay if you don\'t; a security deposit is money (or a bank guarantee) left with the landlord.', 'בעלי דירות כמעט תמיד מבקשים: ערב הוא אדם שחותם שישלם אם השוכר לא ישלם; פיקדון הוא כסף (או ערבות בנקאית) שמשאירים אצל בעל הדירה.'],
          opts: {yes: ['Yes, I have one', 'כן, יש לי'], no: ['Not yet', 'עוד לא']}},
        'buy.first': {q: ['Would this be your first apartment (you\'ve never owned one)?', 'זו תהיה הדירה הראשונה שלך (אף פעם לא הייתה לך דירה)?'], hint: ['First-time buyers get state help — for example the Dira BeHanaha lotteries.', 'לרוכשי דירה ראשונה יש סיוע מהמדינה — למשל הגרלות "דירה בהנחה".'], opts: {yes: ['Yes, first apartment', 'כן, דירה ראשונה'], no: ['No', 'לא']}},
        'buy.savings': {q: ['Do you have savings for the down payment?', 'יש לך חסכונות להון העצמי?'], hint: ['The down payment ("equity") is the part you pay yourself; the bank lends the rest as a mortgage.', 'הון עצמי הוא החלק שמשלמים מהכסף שלך; את השאר הבנק מלווה כמשכנתא.'],
          opts: {some: ['A little', 'קצת'], no: ['Not yet', 'עוד לא'], yes: ['A decent amount', 'סכום רציני']}},
        'buy.mortgage': {q: ['Have you checked how big a mortgage you could get?', 'בדקת כמה משכנתא אפשר לקבל?'], hint: ['Banks give a free "approval in principle" — it shows what you can afford.', 'הבנקים נותנים "אישור עקרוני" בחינם — הוא מראה כמה אפשר להרשות.'], opts: {yes: ['Yes', 'כן'], no: ['Not yet', 'עוד לא']}},

        'money.issue': {q: ['What\'s going on with money right now?', 'מה המצב עם הכסף כרגע?'], hint: ['Pick what\'s closest to your situation — there\'s no wrong answer, and it stays on your phone.', 'בוחרים מה הכי קרוב למצב שלך — אין תשובה לא נכונה, וזה נשאר אצלך בטלפון.'], opts: {tight: ['Money is tight / runs out by month\'s end', 'הכסף לא מספיק / נגמר לפני סוף החודש'], debt: ['I have a debt or an overdraft', 'יש לי חוב או מינוס בבנק'], order: ['It\'s fine, I just want order', 'בסדר, פשוט רוצה סדר']}},
        'money.income': {q: ['Do you have an income right now?', 'יש לך הכנסה כרגע?'], hint: ['Knowing whether money comes in each month changes what the budget plan suggests.', 'אם נכנס כסף כל חודש או לא — זה משנה מה תכנון התקציב יציע.'], opts: {steady: ['Yes, a steady salary', 'כן, משכורת קבועה'], some: ['A little / not steady', 'קצת / לא קבועה'], none: ['No income right now', 'אין לי הכנסה כרגע']}},
        'money.debt': {q: ['Does the debt feel under control?', 'החוב מרגיש בשליטה?'], hint: ['There\'s free, confidential financial coaching for this — no judgement.', 'יש לזה ליווי כלכלי חינמי ודיסקרטי — בלי שיפוטיות.'], opts: {ok: ['More or less', 'פחות או יותר'], no: ['Not really', 'לא ממש'], lost: ['No idea where to start', 'אין לי מושג מאיפה להתחיל']}},
        'money.grant_in': {q: ['Has your discharge grant reached your bank account?', 'מענק השחרור כבר נכנס לחשבון הבנק?'], hint: ['It usually arrives within about two months of discharge.', 'בדרך כלל הוא נכנס תוך כחודשיים מהשחרור.'], opts: {yes: ['Yes', 'כן'], no: ['Not yet', 'עוד לא'], unknown: ['Not sure', 'לא בטוח/ה']}},

        'marry.when': {q: ['When is the wedding planned?', 'מתי מתוכננת החתונה?'], hint: ['A wedding is an approved use of the personal deposit.', 'חתונה היא שימוש מאושר בפיקדון האישי.'], opts: {soon: ['This year', 'השנה'], later: ['In the next year or so', 'בשנה-שנתיים הקרובות'], early: ['We\'re just starting to plan', 'רק מתחילים לתכנן']}},
        'rest.why': {q: ['You chose to rest a bit. How are you feeling?', 'בחרת לנוח קצת. איך ההרגשה?'], hint: ['There\'s no wrong answer — it only helps us suggest the right kind of support.', 'אין תשובה לא נכונה — זה רק עוזר להציע תמיכה מתאימה.'],
          opts: {tired: ['Just tired — I earned a break', 'פשוט עייף — מגיעה לי הפסקה'], low: ['A bit down', 'קצת במצב רוח ירוד'], over: ['Everything feels like too much', 'הכול מרגיש יותר מדי']}},
        'unsure.lean': {q: ['If you had to choose a direction now, which would it be?', 'אם היית צריך לבחור עכשיו כיוון, מה היית בוחר?'], hint: ['A first guess is enough — it isn\'t a commitment, and you can change it anytime.', 'מספיק ניחוש ראשון — זו לא התחייבות, ואפשר לשנות מתי שרוצים.'], opts: {work: ['Working', 'לעבוד'], study: ['Studying', 'ללמוד'], rest: ['Taking a break first', 'קודם הפסקה'], none: ['Honestly, no idea', 'באמת אין לי מושג']}}
      };
      const clarify = q => {
        const c = q && CLARIFY[q.id]; if (!c) return q;
        const out = Object.assign({}, q);
        if (c.q) out.q = tr(c.q[0], c.q[1]);
        // the topic line above the question already says "על הדירה" — don't repeat it inside the question
        if (q.goal && typeof out.q === 'string') out.q = out.q.replace(/^(?:על|לגבי) [^:?]{2,40}:\s*/, '').replace(/^About [^:?]{2,50}:\s*/i, '').replace(/^[a-z]/, ch => ch.toUpperCase());
        if (c.hint) out.hint = tr(c.hint[0], c.hint[1]);
        if (c.opts && Array.isArray(q.opts)) out.opts = q.opts.map(([label, v]) => c.opts[v] ? [tr(c.opts[v][0], c.opts[v][1]), v] : [label, v]);
        return out;
      };
      const GD_CAP = 44;   // a big tree (owner, Dec 2026) — only relevant branches open, and "enough" ends it any time   // deeper than before; the person can stop any time with "show me the plan"
      function nextQ() {
        const p = prof();
        if (!st.status) return {id: 'status', q: tr('Where are you right now?', 'איפה זה עומד עכשיו?'), opts: [[tr('Before discharge', 'לפני שחרור'), 'pre'], [tr('Discharged recently', 'השתחררתי לאחרונה'), 'recent'], [tr('Discharged a while ago', 'השתחררתי מזמן'), 'past'], [tr('In the reserves', 'במילואים'), 'reserve']]};
        if (!st.goals.length || st.editingGoals) return {id: 'goals', multi: true, q: tr('What do you want to do? Pick as many as you like.', 'מה בא לך לעשות? אפשר לבחור כמה שתרצה.'), opts: GOAL_OPTS};
        // keep it tailored but never overwhelming: cap the goal-deepening questions
        // (onboarding already asked 12). The most relevant branches, for the chosen
        // goals in order, come first; after the cap we move to the plan.
        const DEEP_CAP = GD_CAP;
        if (!st.skipToPlan && Object.keys(st.answers).length < DEEP_CAP) {
          // fair rotation: the goal asked least so far goes next (ties → the order the person picked),
          // so with several goals each one gets its most important questions within the budget.
          const by = st.askedBy || {};
          let best = null;
          branchKeys().forEach((g, idx) => {
            if (st.tired) return;
            const n = by[g] || 0;
            if (n >= branchBudget(g, st.answers)) return;
            const nq = questionsFor(g, p, st.answers).find(qq => !(qq.id in st.answers));
            if (!nq) return;
            if (!best || n < best.n || (n === best.n && idx < best.idx)) best = {g, q: nq, n, idx};
          });
          if (best) return Object.assign({goal: best.g}, best.q);
        }
        if (st.skipToPlan) return null;
        if (!('timeline' in st.answers)) return {id: 'timeline', q: tr('When do you want to get moving on this?', 'מתי בא לך להתחיל לזוז על זה?'), opts: [[tr('Now', 'עכשיו'), 'now'], [tr('In a month or two', 'בחודש-חודשיים'), 'soon'], [tr('Later', 'בהמשך'), 'later'], [tr('Not sure', 'עוד לא בטוח/ה'), 'unsure']]};
        if (!st.periphery) return {id: 'periphery', q: tr('Do you live in a periphery / national-priority area?', 'המגורים שלך באזור פריפריה / עדיפות לאומית?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no'], [tr('Not sure', gword('לא בטוח', 'לא בטוחה', 'לא בטוח')), 'na']]};
        if (!st.lone) return {id: 'lone', q: tr('Were you a lone soldier?', 'היית חייל בודד?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]};
        return null;
      }

      /* a short, warm reflection after each answer — so the flow feels like it
         actually listens. Never invents facts; just mirrors what was said. */
      function reflectionFor(qid, v) {
        const R = {
          'status': {pre: tr('Good that you\'re getting ready early.', 'יפה שאתה מתארגן מוקדם.'), recent: tr('Fresh out — let\'s make the first steps count.', 'טרי אחרי השחרור — נדייק יחד את הצעדים הראשונים.'), past: tr('Never too late to use what you\'re owed.', 'אף פעם לא מאוחר לממש את מה שמגיע.'), reserve: tr('Reservists keep rights longer — we\'ll use that.', 'למשרתי מילואים הזכויות בתוקף לזמן ארוך יותר — ננצל את זה.')},
          'study.bagrut': {full: tr('Full bagrut opens most doors.', 'בגרות מלאה פותחת כמעט כל דלת.'), partial: tr('Partial is fixable — there are completion routes.', 'חלקית זה פתיר — יש מסלולי השלמה.'), none: tr('No bagrut isn\'t a dead end — mechina is built for exactly this.', 'אין בגרות זה לא סוף הדרך — מכינה בנויה בדיוק בשביל זה.')},
          'study.psy': {done: tr('Great, that\'s a big step behind you.', 'מצוין, זה שלב גדול שכבר מאחוריך.'), planning: tr('Smart — and prep can come from your deposit.', 'חכם — ואפשר לממן הכנה מהפיקדון.'), no: tr('Many fields don\'t require it. We\'ll check your options.', 'הרבה מסלולים לא דורשים אותו. נבדוק את האפשרויות.')},
          'job.dir': {yes: tr('Having a direction makes everything faster.', 'כיוון ברור מזרז הכול.'), some: tr('A rough idea is plenty to start from.', 'כיוון בערך זה מספיק כדי להתחיל.'), no: tr('That\'s okay — finding one is a step we can do together.', 'זה בסדר — למצוא כיוון זה צעד שנעשה ביחד.')},
          'money.issue': {tight: tr('Let\'s get the month to breathe first.', 'קודם ניתן לחודש לנשום.'), debt: tr('Debt feels heavy — mapping it is how it shrinks.', 'חוב מרגיש כבד — למפות אותו זו הדרך להקטין אותו.'), order: tr('Good instinct to get ahead of it.', 'אינסטינקט טוב להקדים.')},
          'rest.why': {tired: tr('You earned the rest. No pressure here.', 'מגיע לך לנוח. אין כאן לחץ.'), low: tr('Thanks for being honest. We\'ll go gently.', 'תודה על הכנות. נתקדם בעדינות.'), over: tr('When it\'s a lot, one small thing at a time is enough.', 'כשהכול הרבה, דבר קטן אחד בכל פעם זה מספיק.')},
          'drive.stage': {fund: tr('Driving lessons are an approved deposit use — real help.', 'שיעורי נהיגה הם מטרה מאושרת לפיקדון — עזרה אמיתית.')},
          'biz.stage': {idea: tr('Every business starts as an idea.', 'כל עסק מתחיל כרעיון.'), started: tr('Already moving — respect.', 'כבר בתנועה — כל הכבוד.')},
          'periphery': {yes: tr('The periphery unlocks extra scholarships and grants.', 'הפריפריה פותחת מלגות ומענקים נוספים.')},
          'lone': {yes: tr('Lone soldiers get extra support for longer. Noted.', 'לחיילים בודדים מגיע סיוע נוסף ולזמן ארוך יותר. רשום.')},
          'job.need': {money: tr('Fair — fast income first, growth next.', 'הוגן — קודם הכנסה, אחר כך התקדמות.'), grow: tr('Choosing growth now pays off later.', 'לבחור התקדמות עכשיו משתלם בהמשך.'), stable: tr('Stability is a solid first anchor.', 'יציבות היא עוגן ראשון טוב.')},
          'money.income': {none: tr('No income yet — let\'s protect what you have and check unemployment/exemptions.', 'אין עדיין הכנסה — נשמור על מה שיש ונבדוק אבטלה/פטורים.'), steady: tr('Steady income — good base to build on.', 'הכנסה קבועה — בסיס טוב לבנות עליו.')},
          'timeline': {now: tr('Now it is — let\'s line up the first moves and dates.', 'אז עכשיו — נסדר את הצעדים הראשונים והמועדים.'), soon: tr('A month or two is a healthy runway.', 'חודש-חודשיים זה מרווח בריא.'), later: tr('No rush. We\'ll set it up so nothing expires on you.', 'אין לחץ. נסדר שכלום לא יפוג לך.')},
          'unsure.lean': {work: tr('Leaning toward work — that\'s a direction already.', 'נוטה לעבודה — זה כבר כיוון.'), study: tr('Leaning toward study — we can test it cheaply.', 'נוטה ללימודים — אפשר לבדוק את זה בזול.'), none: tr('No idea is okay. We\'ll find it one step at a time.', 'אין מושג זה בסדר. נמצא את זה צעד-צעד.')},
          'biz.need': {money: tr('Funding first — the deposit and state-guaranteed loans are built for this.', 'קודם מימון — הפיקדון וההלוואות בערבות מדינה בנויים לזה.'), know: tr('Know-how — Maof gives free guidance.', 'ידע — מעו"ף נותן ליווי חינם.')},
          'place.mode': {rent: tr('Renting first is the common path — let\'s make it affordable and safe.', 'שכירות היא הצעד הנפוץ — נדאג שתהיה אפשרית ובטוחה.'), buy: tr('Buying is big — the deposit is an approved use, and there are first-home routes.', 'קנייה זה גדול — הפיקדון הוא מטרה מאושרת, ויש מסלולי דירה ראשונה.')},
          'rent.guarantee': {no: tr('No guarantor yet is common — the renting checklist walks you through it.', 'עדיין בלי ערב זה שכיח — הצ\'קליסט מלווה אותך בזה.')},
          'buy.savings': {no: tr('No savings yet? the deposit and a budget plan are the place to start.', 'עדיין בלי חיסכון? הפיקדון ותוכנית תקציב הם נקודת ההתחלה.')},
          'buy.first': {yes: tr('First home opens extra state help — worth checking eligibility.', 'דירה ראשונה פותחת סיוע מדינה נוסף — שווה לבדוק זכאות.')},
          'study.complete': {bagrut: tr('Completing bagrut is very doable — and often funded.', 'להשלים בגרות זה בהחלט אפשרי — ולעיתים ממומן.'), mechina: tr('Mechina is built exactly for this path.', 'מכינה בנויה בדיוק למסלול הזה.')},
          'study.psy_prep': {course: tr('A prep course can be paid from your deposit.', 'קורס הכנה אפשר לממן מהפיקדון האישי.'), self: tr('Self-study works for many — we\'ll set a plan.', 'לימוד עצמי עובד לרבים — נסדר תוכנית.')},
          'study.sure': {checking: tr('Still checking is fine — the field quiz will sharpen it.', 'עדיין בודק זה בסדר — שאלון התחום יחדד.'), sure: tr('Clear on the field — that speeds everything up.', 'ברור לך התחום — זה מזרז הכול.')},
          'job.explore': {talk: tr('Talking it through is a great start.', 'לדבר על זה זו התחלה מצוינת.'), try: tr('Trying a few jobs is a legit way to learn what fits.', 'לנסות כמה עבודות זו דרך לגיטימית ללמוד מה מתאים.')},
          'job.exp': {no: tr('No experience yet? a short course can open the door.', 'אין עדיין ניסיון? קורס קצר יכול לפתוח דלת.')},
          'fm.when': {now: tr('Starting now gets the grant clock going.', 'להתחיל עכשיו מתניע את שעון המענק.')},
          'trip.saved': {no: tr('Not saving yet — fund it from the grant, keep the deposit for later.', 'עדיין לא חוסך — מממנים מהמענק, ושומרים את הפיקדון להמשך.')},
          'biz.fund': {deposit: tr('Smart — opening a business is an approved deposit use.', 'חכם — פתיחת עסק היא מטרה מאושרת לפיקדון.'), loan: tr('State-guaranteed loans via the SBA are built for this.', 'הלוואות בערבות מדינה דרך הסוכנות בנויות לזה.')},
          'drive.deposit': {no: tr('Good to know — driving lessons are an approved deposit use.', 'טוב לדעת — שיעורי נהיגה הם מטרה מאושרת לפיקדון.')},
          'money.debt': {lost: tr('No idea where to start is okay — free coaching will map it with you.', 'אין מושג מאיפה להתחיל זה בסדר — ליווי חינמי ימפה את זה איתך.'), no: tr('Feeling stuck is common — there\'s a way out, step by step.', 'התקיעות שכיחה — יש דרך החוצה, צעד-צעד.')},
          'money.grant_in': {no: tr('The grant usually arrives within ~2 months — let\'s make sure it did.', 'המענק בדרך כלל נכנס תוך כחודשיים — נוודא שזה קרה.')}
        };
        return (R[qid] && R[qid][v]) || '';
      }
      function answer(q, v) {
        // remember the step so "previous question" can undo exactly this answer (brief P2-14)
        st.trail = Array.isArray(st.trail) ? st.trail : [];
        st.trail.push({id: q.id, goal: q.goal || ''});
        if (q.id === 'status') st.status = v;
        else if (q.id === 'periphery') st.periphery = v;
        else if (q.id === 'lone') st.lone = v;
        else st.answers[q.id] = v;
        if (q.goal) { st.askedBy = st.askedBy || {}; st.askedBy[q.goal] = (st.askedBy[q.goal] || 0) + 1; st.qGoal = st.qGoal || {}; st.qGoal[q.id] = q.goal; }
        // three "don't know" in a row: enough for now — no point pressing on (adaptive stop rule)
        st.idkRun = v === 'idk' ? (st.idkRun || 0) + 1 : 0;
        if (st.idkRun >= 3) st.tired = true;
        st.note = reflectionFor(q.id, v);
        st.animNext = true;
        paint();
        // bring the next question into view smoothly — only if it isn't already comfortably on screen
        try { requestAnimationFrame(() => { const r = box.getBoundingClientRect(), vh = window.innerHeight || 700; if (r.top < 0 || r.top > vh * 0.55) box.scrollIntoView({block: 'start', behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth'}); }); } catch (_) {}
      }

      const NEED = {study: 'direction', bagrut_psy: 'direction', job: 'job', fast_money: 'money', big_trip: 'money', business: 'job', driving: 'money', own_place: 'housing', money_order: 'money', marriage: 'money', rest: 'mood', unsure: 'direction'};
      /* broad-field answers map to the profile's goals.fields enum, so the field
         quiz, scholarships and matcher all read the same choice. */
      const FIELD_MAP = {tech: 'tech_cs', hands: 'trades', business: 'business', people: 'psych_social', creative: 'design_media', safety: 'health', unsure: 'unsure'};
      function persist() {
        try {
          if (!window.TCProfile) return;
          const a = st.answers, set = (k, v) => { try { window.TCProfile.set(k, v); } catch (_) {} };
          let prevNeeds = []; try { prevNeeds = (window.TCProfile.get().needs.selected || []).slice(); } catch (_) {}
          const needs = Array.from(new Set(prevNeeds.concat(st.goals.map(g => NEED[g]).filter(Boolean))));
          if (st.lone === 'yes') needs.push('lonely');
          if (a['money.income'] === 'none' || a['money.issue'] === 'tight' || a['money.issue'] === 'debt') needs.push('money');
          if (needs.length) set('needs.selected', Array.from(new Set(needs)).slice(0, 8));
          if (st.goals.length) set('goals.selected', st.goals.slice());
          // cross-tool sync: write what we learned so every other tool benefits.
          if (a['study.bagrut'] && a['study.bagrut'] !== 'idk') set('education.bagrut', a['study.bagrut'] === 'none' ? 'none' : a['study.bagrut']);
          if (a['study.psy'] && a['study.psy'] !== 'idk') set('education.psychometric', a['study.psy'] === 'done' ? 'done' : a['study.psy'] === 'planning' ? 'planning' : 'no');
          const fieldPick = a['study.field'] || a['job.field'];
          if (fieldPick && FIELD_MAP[fieldPick]) set('goals.fields', [FIELD_MAP[fieldPick]]);
          if (st.periphery === 'yes') set('home.priorityArea', true);
          else if (st.periphery === 'no') set('home.priorityArea', false);
          if (st.lone === 'yes') set('groups.lone', true);
          set('goals.setAt', new Date().toISOString().slice(0, 10));
        } catch (_) {}
      }

      /* one tappable plan card — routes to an in-app page, an external html page, or runs an action. */
      function planCard(c) {
        const handler = c.action ? c.action : c.href ? null : () => showPage(c.page);
        const attrs = (c.href && !c.action) ? {class: 'plus-kit', href: c.href} : {type: 'button', class: 'plus-kit', onclick: handler};
        return h((c.href && !c.action) ? 'a' : 'button', attrs, illu(c.ill, 44), h('b', {}, c.title), h('small', {}, c.desc), h('span', {class: 'plus-btn primary', style: 'margin-top:auto;pointer-events:none'}, (c.label || tr('Open', 'פתח')) + (he() ? ' ‹' : ' ›')));
      }

      function cardsFor(g, p, a) {
        const C = [];
        const page = (prio, ill, pg, title, desc, label) => { if (PAGES[pg]) C.push({prio, ill, page: pg, title, desc, label}); };
        const link = (prio, ill, href, title, desc, label) => C.push({prio, ill, href, title, desc, label});
        const talk = (prio, ill, title, desc, label, topic, seed) => { if (!P.infoOnly) C.push({prio, ill, title, desc, label, topic, seed, action: () => openTopic(topic, seed)}); };
        // a page opened with a filter already set (e.g. "What fits me" on courses)
        const goPage = (prio, ill, pg, title, desc, label, before) => { if (PAGES[pg]) C.push({prio, ill, title, desc, label, page: pg + ':' + title, action: () => { try { if (before) before(); } catch (_) {} showPage(pg); }}); };
        const catOn = c => () => { P.bnCat = c; store(); };
        const O = tr('Open', 'פתח');
        // —— the big tree (Dec 2026) ——
        if (g === 'study') {
          if (a['study.speed'] === 'short' || a['unsure.try'] === 'course' || a['hands.license'] === 'quick') goPage(1.6, 'award', 'matches', tr('Short funded courses', 'קורסים קצרים במימון'), tr('The courses that fit you, from the catalog', 'הקורסים שמתאימים לך, מתוך המאגר'), O, catOn('course'));
          if (a['study.english'] === 'weak' || a['study.english'] === 'mid') goPage(2.2, 'book', 'matches', tr('English preparation', 'הכנה באנגלית'), tr('Funded English and Amirnet courses', 'קורסי אנגלית ואמירנט במימון'), O, catOn('course'));
          if (a['degree.housing'] === 'yes') page(2.4, 'home', 'scholarships', tr('Scholarships with housing', 'מלגות עם מגורים'), tr('Some include housing or rent help', 'חלקן כוללות מגורים או עזרה בשכר דירה'), O);
        }
        if (g === 'job') {
          if (a['job.cv'] === 'none' || a['job.cv'] === 'old') page(1.3, 'pen', 'cv', tr('Your CV first', 'קודם קורות חיים'), tr('Guided, from your service', 'מודרך, מתוך השירות שלך'), tr('Build', 'בנה'));
          if (a['job.interview'] === 'stress' || a['job.interview'] === 'mid') page(2.6, 'talk', 'interviewsim', tr('Practise an interview', 'לתרגל ראיון'), tr('Out loud, with feedback', 'בקול, עם משוב'), tr('Practise', 'תרגול'));
          if (a['job.101'] === 'no' || a['job.101'] === 'heard') page(1.9, 'calc', 'taxcalc', tr('Your tax points (form 101)', 'נקודות הזיכוי שלך (טופס 101)'), tr('How much they save you each month', 'כמה הן חוסכות לך בכל חודש'), O);
          if (a['job.salary'] === 'no' || a['job.salary'] === 'some') page(3.2, 'wallet', 'payslip', tr('Understand pay and the payslip', 'להבין שכר ותלוש'), tr('Line by line', 'שורה אחרי שורה'), O);
          if (a['job.search'] === 'none' || a['job.search'] === 'es') goPage(2.8, 'briefcase', 'matches', tr('Work programs that fit you', 'תוכניות תעסוקה שמתאימות לך'), tr('From the catalog, by your details', 'מתוך המאגר, לפי הפרטים שלך'), O, catOn('work'));
        }
        if (g === 'big_trip' && a['trip.insurance'] === 'no') page(2.1, 'bookmark', 'insurance', tr('Travel insurance', 'ביטוח נסיעות'), tr('What you really need', 'מה באמת צריך'), O);
        if (g === 'business' && a['biz.course'] === 'want') goPage(2, 'award', 'matches', tr('Entrepreneurship courses', 'קורסי יזמות'), tr('Funded courses from the catalog', 'קורסים במימון מתוך המאגר'), O, catOn('course'));
        if (g === 'own_place' && a['rent.contract'] === 'no') page(1.8, 'home', 'apartment', tr('Before you sign a lease', 'לפני שחותמים על חוזה'), tr('What to check, step by step', 'מה לבדוק, צעד אחרי צעד'), O);
        if (g === 'marriage') { if (a['marry.budget'] && a['marry.budget'] !== 'yes') page(2, 'calc', 'budgetplan', tr('A wedding budget', 'תקציב לחתונה'), tr('Plan the month and the event', 'לתכנן את החודש ואת האירוע'), O); page(2.5, 'piggy', 'deposit', tr('The deposit for marriage', 'הפיקדון לחתונה'), tr('What to prepare', 'מה להכין'), O); }
        if (g === 'money_order' && (a['money.budget'] === 'no' || a['money.budget'] === 'some')) page(1.4, 'calc', 'budgetplan', tr('A monthly budget', 'תקציב חודשי'), tr('See where the money goes', 'לראות לאן הכסף הולך'), O);
        if (g === 'life_job') { if (a['lj.what'] === 'cv') page(1.3, 'pen', 'cv', tr('Build my CV', 'בניית קורות חיים'), tr('Guided, from your service', 'מודרך, מתוך השירות שלך'), tr('Build', 'בנה')); if (a['lj.what'] === 'dir') page(1.5, 'compass', 'fieldquiz', tr('Find a direction', 'למצוא כיוון'), tr('Short and precise', 'קצר ומדויק'), O); goPage(2.4, 'briefcase', 'matches', tr('Work programs that fit you', 'תוכניות תעסוקה שמתאימות לך'), tr('From the catalog', 'מתוך המאגר'), O, catOn('work')); }
        if (g === 'life_money') { page(2, 'calc', 'budgetplan', tr('A monthly budget', 'תקציב חודשי'), tr('See where the money goes', 'לראות לאן הכסף הולך'), O); if (a['lm.grant'] === 'no' || a['lm.grant'] === 'idk') page(1.6, 'calendar', 'deadlines', tr('When the grant arrives', 'מתי המענק נכנס'), tr('Your personal dates', 'המועדים האישיים שלך'), O); if (a['lm.help'] === 'yes') page(1.4, 'phone', 'contacts', tr('Free financial guidance', 'ליווי כלכלי בחינם'), tr('Who to call', 'למי פונים'), O); }
        if (g === 'life_housing' || g === 'life_lone') { if (a['lh.sleep'] === 'unsure') page(0.5, 'phone', 'contacts', tr('Help with a place to sleep', 'עזרה עם מקום לישון'), tr('People who help with this today', 'מי שעוזר בזה כבר היום'), O); if (a['lh.next'] === 'rent' || a['lh.next'] === 'room') page(2, 'home', 'apartment', tr('Renting a first apartment', 'לשכור דירה ראשונה'), tr('Contract, guarantees, moving in', 'חוזה, ערבויות, כניסה'), O); goPage(2.6, 'home', 'matches', tr('Housing help that fits you', 'עזרה בדיור שמתאימה לך'), tr('From the catalog', 'מתוך המאגר'), O, catOn('housing')); }
        if (g === 'life_lone' && (a['llone.support'] === 'no' || a['llone.support'] === 'didnt')) page(1.2, 'person', 'contacts', tr('Support for lone soldiers', 'ליווי לחיילים בודדים'), tr('Who keeps helping after discharge', 'מי ממשיך לעזור אחרי השחרור'), O);
        if (g === 'life_rights') { page(1.2, 'bag', 'rights', tr('What am I entitled to', 'מה מגיע לי'), tr('Grant, deposit and tax points', 'מענק, פיקדון ונקודות זיכוי'), O); if (a['lr.checked'] !== 'yes') page(1.7, 'calendar', 'deadlines', tr('My dates', 'המועדים שלי'), tr('What to check and when', 'מה לבדוק ומתי'), O); }
        if (g === 'life_reserve') goPage(1.5, 'flag', 'matches', tr('Benefits for reservists', 'הטבות למשרתי מילואים'), tr('The ones that fit you', 'אלה שמתאימות לך'), O, catOn('goal:job'));
        if (g === 'life_oleh' && (a['oleh.hebrew'] === 'weak' || a['oleh.hebrew'] === 'mid') && !P.infoOnly) talk(2.2, 'talk', tr('Hebrew for work and studies', 'עברית לעבודה וללימודים'), tr('Ask the Companion for ways to improve', 'לשאול את המלווה על דרכים להשתפר'), tr('Ask', 'לשאול'), 'study', tr('I am a new immigrant after discharge and my Hebrew is not strong. What options are there to improve it for work or studies?', 'אני עולה חדש/ה אחרי השחרור והעברית שלי לא חזקה. אילו אפשרויות יש לשפר אותה לעבודה או ללימודים?'));
        if (g === 'life_lonely') { if (a['rest.someone'] === 'no' || a['ly.want'] === 'pro') page(1.1, 'heart', 'distress', tr('Someone to talk to', 'מישהו לדבר איתו'), tr('Free, confidential lines', 'קווים חינמיים ודיסקרטיים'), O); }
        if (g === 'life_mood' && a['lmo.lines'] === 'yes') page(0.8, 'heart', 'distress', tr('Support lines', 'קווי תמיכה'), tr('Free and confidential', 'חינמיים ודיסקרטיים'), O);
        if (g === 'study' || g === 'bagrut_psy') {
          page(2, 'compass', 'fieldquiz', tr('Which field fits me', 'איזה תחום מתאים לי'), (a['study.bagrut'] === 'none' || a['study.bagrut'] === 'partial') ? tr('Includes mechina / completion routes', 'כולל מכינה והשלמות') : tr('Degree directions from your strengths', 'כיווני תואר לפי החוזקות שלך'), tr('Start', 'להתחיל'));
          page(3, 'signpost', 'studypaths', tr('Study paths & funding', 'מסלולי לימוד ומימון'), tr('Degree / practical / course + scholarships', 'תואר / הנדסאי / קורס + מלגות'), tr('Compare', 'השווה'));
          if (((a['study.psy'] || (p && p.education && p.education.psychometric)) === 'planning' || (a['study.psy'] === 'no' && !['practical', 'course'].includes(a['study.type'])) || g === 'bagrut_psy')) page(4, 'pencil', 'psychometric', tr('Plan the psychometric', 'לתכנן פסיכומטרי'), a['study.psy_prep'] === 'course' ? tr('A course — fundable from the deposit', 'קורס — ניתן לממן מהפיקדון') : tr('Prep can be funded from the deposit', 'אפשר לממן הכנה מהפיקדון'), tr('Plan', 'תכנן'));
          if (a['study.complete'] === 'mechina' || a['study.complete'] === 'bagrut') page(2.5, 'book', 'studypaths', a['study.complete'] === 'mechina' ? tr('Pre-academic mechina', 'מכינה קדם-אקדמית') : tr('Completing bagrut', 'השלמת בגרות'), tr('Routes and funding to qualify', 'מסלולים ומימון כדי להתקבל'), tr('See', 'ראה'));
          page(6, 'award', 'scholarships', tr('Scholarships that fit you', 'מלגות שמתאימות לך'), tr('Filtered by your details', 'מסוננות לפי הפרטים שלך'), tr('Open', 'פתח'));
        }
        if (g === 'job') {
          page(2, 'pen', 'cv', tr('Build my CV', 'בניית קורות חיים'), tr('Turn service into a civilian CV', 'לתרגם את השירות לקורות חיים'), tr('Build', 'בנה'));
          if (a['job.dir'] !== 'yes') page(3, 'compass', 'fieldquiz', tr('Find a direction', 'למצוא כיוון'), a['job.explore'] === 'try' ? tr('Low-risk ways to test a field', 'דרכים בזול לנסות תחום') : tr('A precise fit questionnaire', 'שאלון התאמה מדויק'), tr('Start', 'להתחיל'));
          if (!P.infoOnly && a['job.explore'] === 'talk') talk(2.5, 'talk', tr('Talk it through', 'לדבר על זה'), tr('The companion helps you find a direction', 'המלווה עוזר לך למצוא כיוון'), tr('Start', 'להתחיל'), 'career', tr('I\'m looking for work but have no clear direction. Help me find one.', gword('אני מחפש עבודה אבל אין לי כיוון ברור. תעזור לי למצוא.', 'אני מחפשת עבודה אבל אין לי כיוון ברור. תעזור לי למצוא.', 'אני מחפש/ת עבודה אבל אין לי כיוון ברור. תעזור לי למצוא.')));
          page(4, 'talk', 'interviewsim', tr('Interview simulator', 'סימולטור ראיון'), tr('Practice with feedback', 'תרגול עם משוב'), tr('Practice', 'לתרגל'));
          if (a['job.train'] === 'yes' || a['job.exp'] === 'no') page(5, 'signpost', 'studypaths', tr('Courses & training', 'קורסים והכשרות'), tr('Short routes into the field + funding', 'מסלולים קצרים לתחום + מימון'), tr('Compare', 'השווה'));
        }
        if (g === 'fast_money') { page(2, 'banknote', 'total', tr('What I may get', 'מה מגיע לי'), tr('Preferred-work grant & more', 'מענק עבודה מועדפת ועוד'), tr('Open', 'פתח')); page(5, 'checklist', 'afterlist', tr('After-discharge list', 'רשימה אחרי השחרור'), tr('So you don\'t miss anything', 'כדי לא לפספס כלום'), tr('Open', 'פתח')); }
        if (g === 'big_trip') { page(2, 'calc', 'budgetplan', tr('Save for the trip', 'לחסוך לטיול'), tr('Fund it from the grant, not the deposit', 'מממנים מהמענק, לא מהפיקדון'), tr('Plan', 'תכנן')); page(4, 'banknote', 'total', tr('Money before you fly', 'הכסף לפני הטיסה'), tr('Grant, tax refund, exemptions', 'מענק, החזר מס, פטורים'), tr('Open', 'פתח')); }
        if (g === 'business') { link(2, 'briefcase', './skills-business.html?lang=' + (he() ? 'he' : 'en'), tr('Turn skills into a business', 'להפוך כישורים לעסק'), tr('Map your service strengths first', 'קודם למפות את החוזקות מהשירות'), tr('Open', 'פתח')); page(3, 'banknote', 'total', tr('The deposit funds a business', 'הפיקדון מממן עסק'), tr('Opening a business is an approved use', 'פתיחת עסק היא מטרה מאושרת'), tr('Open', 'פתח')); page(5, 'calc', 'budgetplan', tr('Plan the money side', 'לתכנן את הצד הכספי'), tr('See what you can put in', 'לראות כמה אפשר להכניס'), tr('Plan', 'תכנן')); }
        if (g === 'driving') { page(2, 'banknote', 'total', tr('The deposit funds lessons', 'הפיקדון מממן שיעורים'), tr('Driving lessons are an approved use', 'שיעורי נהיגה הם מטרה מאושרת'), tr('Open', 'פתח')); page(5, 'calc', 'budgetplan', tr('Budget the rest', 'לתקצב את השאר'), tr('Test, lessons, insurance', 'טסט, שיעורים, ביטוח'), tr('Plan', 'תכנן')); }
        if (g === 'own_place') {
          // answers shape the plan: urgency, affordability, cheap-area hunting, first-home lotteries
          if (a['place.when'] === 'soon' && PAGES.apartment) page(1.2, 'house', 'apartment', tr('Moving within 3 months — start now', 'עוברים תוך 3 חודשים — מתחילים עכשיו'), a['place.mode'] === 'buy' ? tr('Mortgage pre-approval and your down-payment first', 'קודם אישור עקרוני למשכנתא וההון העצמי') : tr('This month: set a rent ceiling, line up a guarantor, start viewing', 'החודש: לקבוע תקרת שכירות, לסדר ערב, להתחיל לראות דירות'), tr('Open', 'פתח'));
          if (a['rent.budget'] === 'no' && PAGES.apartment) page(1.5, 'calc', 'apartment', tr('How much rent can I afford?', 'כמה שכירות מתאימה לתקציב שלי?'), tr('A quick check from your monthly income', 'בדיקה מהירה לפי ההכנסה החודשית'), tr('Check', 'לבדוק'));
          if (a['rent.area'] === 'cheap') link(4.5, 'compass', 'https://www.kolzchut.org.il/he/%D7%9E%D7%97%D7%99%D7%A8_%D7%9E%D7%98%D7%A8%D7%94', tr('Cheaper housing tracks', 'מסלולי דיור זולים יותר'), tr('Reduced-price and long-term rent programs', 'דירה בהנחה ודירה להשכיר לטווח ארוך'), tr('Open', 'פתח'));
          if (a['place.mode'] === 'buy' && a['buy.first'] === 'yes') link(2.5, 'house', 'https://www.kolzchut.org.il/he/%D7%9E%D7%97%D7%99%D7%A8_%D7%9E%D7%98%D7%A8%D7%94', tr('Dira BeHanaha lotteries', 'הגרלות דירה בהנחה'), tr('First-home buyers; reservists got priority recently', 'לרוכשי דירה ראשונה; משרתי מילואים קיבלו עדיפות לאחרונה'), tr('Open', 'פתח'));
          page(3, 'calc', 'budgetplan', tr('Can I afford it?', 'האם זה אפשרי לי?'), a['place.mode'] === 'buy' ? tr('Mortgage and down-payment against your income', 'משכנתא והון עצמי מול ההכנסה') : tr('Rent against your income', 'שכירות מול ההכנסה'), tr('Plan', 'תכנן'));
          page(4, 'banknote', 'total', tr('Money toward a home', 'כסף לכיוון דירה'), a['place.mode'] === 'buy' ? tr('The deposit funds buying a home', 'הפיקדון מממן רכישת דירה') : tr('Lone-soldier rent help & exemptions', 'סיוע שכירות לבודדים ופטורים'), tr('Open', 'פתח'));
          if (a['place.mode'] === 'rent' && PAGES.apartment) page(2, 'house', 'apartment', tr('Renting checklist', 'צ\'קליסט שכירות'), a['rent.guarantee'] === 'no' ? tr('Contract, guarantor, deposit — what to prepare', 'חוזה, ערב, פיקדון — מה להכין') : tr('Contract and what to check', 'חוזה ומה לבדוק'), tr('Open', 'פתח'));
          else if (PAGES.apartment) page(5, 'house', 'apartment', tr('Housing checklist', 'צ\'קליסט דיור'), tr('What to check and prepare', 'מה לבדוק ולהכין'), tr('Open', 'פתח'));
        }
        if (g === 'money_order') {
          page(2, 'calc', 'budgetplan', tr('Monthly budget', 'תקציב חודשי'), a['money.issue'] === 'debt' ? tr('Map the debt and a way out', 'למפות את החוב ודרך החוצה') : tr('See if your month balances', 'לראות אם החודש מתאזן'), tr('Open', 'פתח'));
          page(a['money.grant_in'] === 'no' || a['money.grant_in'] === 'unknown' ? 1.6 : 3, 'banknote', 'total', a['money.grant_in'] === 'no' ? tr('Where\'s my grant?', 'איפה המענק שלי?') : tr('What I\'m entitled to', 'מה מגיע לי'), a['money.grant_in'] === 'no' ? tr('The grant usually arrives within ~2 months — check it', 'המענק בדרך כלל נכנס תוך כחודשיים — כדאי לבדוק') : tr('Grant, deposit, tax, exemptions', 'מענק, פיקדון, מס, פטורים'), tr('Open', 'פתח'));
          if (a['money.issue'] === 'debt' || a['money.income'] === 'none' || a['money.debt'] === 'no' || a['money.debt'] === 'lost') link(a['money.debt'] === 'lost' ? 1.7 : 4, 'lifebuoy', 'https://www.paamonim.org', tr('Free financial coaching', 'ליווי כלכלי חינמי'), tr('Paamonim: a plan to clear debt, at no cost', 'פעמונים: תוכנית לצאת מחובות, בחינם'), tr('Open', 'פתח'));
        }
        if (g === 'marriage') { page(3, 'banknote', 'total', tr('The deposit funds a wedding', 'הפיקדון מממן חתונה'), tr('Marriage is an approved use', 'נישואין הם מטרה מאושרת'), tr('Open', 'פתח')); page(5, 'calc', 'budgetplan', tr('Plan the budget', 'לתכנן תקציב'), tr('Set a number and save toward it', 'לקבוע סכום ולחסוך אליו'), tr('Plan', 'תכנן')); }
        if (g === 'rest') {
          if (a['rest.why'] === 'over' || a['rest.why'] === 'low') talk(2, 'talk', tr('Talk to the companion', 'לדבר עם המלווה'), tr('No pressure — just someone to listen and help you breathe', 'בלי לחץ — מישהו שיקשיב ויעזור לך לנשום'), tr('Start talking', 'להתחיל שיחה'), 'support', tr('Things feel like a lot right now after discharge. I just want to talk it through.', 'הכול מרגיש הרבה עכשיו אחרי השחרור. בא לי פשוט לדבר על זה.'));
          if (!P.infoOnly) page(3, 'heart', 'contacts', tr('Support & people', 'תמיכה ואנשים'), a['rest.why'] === 'over' || a['rest.why'] === 'low' ? tr('Free, confidential, whenever you want', 'חינם ודיסקרטי, מתי שבא לך') : tr('People who get the transition', 'אנשים שמכירים את המעבר'), tr('Open', 'פתח'));
          page(5, 'footsteps', 'lost', tr('One small step', 'צעד קטן אחד'), tr('No pressure, no big decisions', 'בלי לחץ, בלי החלטות גדולות'), tr('Open', 'פתח'));
        }
        if (g === 'unsure') {
          talk(1.8, 'talk', tr('Let the companion get to know you', 'שהמלווה יכיר אותך'), tr('It asks a few questions, listens, and finds a direction with you', 'שואל כמה שאלות, מקשיב ומוצא איתך כיוון'), tr('Start talking', 'להתחיל שיחה'), 'support', tr('I honestly have no direction after discharge and don\'t know what I want. Ask me questions, get to know me, and help me find something that fits.', gword('אין לי כיוון אחרי השחרור ואני לא יודע מה בא לי. תשאל אותי שאלות, תכיר אותי, ותעזור לי למצוא משהו שמתאים לי.', 'אין לי כיוון אחרי השחרור ואני לא יודעת מה בא לי. תשאל אותי שאלות, תכיר אותי, ותעזור לי למצוא משהו שמתאים לי.', 'אין לי כיוון אחרי השחרור ואני לא יודע/ת מה בא לי. תשאל אותי שאלות, תכיר אותי, ותעזור לי למצוא משהו שמתאים לי.')));
          page(2, 'heart', 'lost', tr('Find your footing', 'למצוא כיוון'), tr('Small steps + discover strengths', 'צעדים קטנים + לגלות חוזקות'), tr('Open', 'פתח'));
          page(3, 'compass', 'fieldquiz', tr('Which field fits me', 'איזה תחום מתאים לי'), tr('A short, precise questionnaire', 'שאלון קצר ומדויק'), tr('Start', 'להתחיל'));
          link(4, 'award', './skills-business.html?lang=' + (he() ? 'he' : 'en'), tr('Discover your strengths', 'לגלות את החוזקות'), tr('Turn your service into civilian strengths', 'להפוך את השירות לחוזקות אזרחיות'), tr('Open', 'פתח'));
        }
        // ---- the deeper answers reshape the plan (only routes into the app's real pages; no invented facts)
        const sub = (g === 'study' && a['study.sub'] && a['study.sub'] !== 'unsure') ? subLabel(a['study.field'], a['study.sub']) : (g === 'job' && a['job.sub'] && a['job.sub'] !== 'unsure') ? subLabel(a['job.field'], a['job.sub']) : '';
        if (sub) C.forEach(c => { if (c.page === 'studypaths') c.desc = tr('Routes and funding for ', 'מסלולים ומימון ל') + sub; if (c.page === 'cv') c.desc = tr('A CV aimed at ', 'קורות חיים שמכוונים ל') + sub; if (c.page === 'interviewsim') c.desc = tr('Practise an interview for ', 'תרגול ראיון ל') + sub; });
        if (g === 'study') {
          if (a['study.fund'] === 'scholar' || a['study.fund'] === 'unsure') C.forEach(c => { if (c.page === 'scholarships') c.prio = 2.2; });
          if (a['study.fund'] === 'deposit') page(2.4, 'banknote', 'deposit', tr('Studies from the deposit', 'לימודים מהפיקדון'), tr('Studies are an approved deposit use — plan the amount', 'לימודים הם מטרה מאושרת לפיקדון — לתכנן את הסכום'), tr('Plan', 'לתכנן'));
          if (a['study.work'] === 'yes' || a['study.fund'] === 'work') page(4.5, 'calc', 'budgetplan', tr('Study + work budget', 'תקציב ללימודים ועבודה'), tr('See that the month works with studies', 'לראות שהחודש מסתדר עם הלימודים'), tr('Plan', 'לתכנן'));
          if (sub && !C.some(c => c.page === 'studypaths')) page(2.6, 'signpost', 'studypaths', tr('Where to study ', 'איפה ללמוד ') + sub, tr('Degree / practical / course options', 'תואר / הנדסאי / קורס'), tr('Compare', 'להשוות'));
        }
        if (g === 'job') {
          if (a['job.cv'] === 'no' || a['job.cv'] === 'old') C.forEach(c => { if (c.page === 'cv') { c.prio = 1.3; c.title = a['job.cv'] === 'old' ? tr('Update my CV', 'לעדכן את קורות החיים') : c.title; } });
          if (a['job.search'] === 'inter') C.forEach(c => { if (c.page === 'interviewsim') c.prio = 1.4; });
          if (a['job.search'] === 'not' || a['job.search'] === 'sent') page(3.5, 'briefcase', 'work', tr('Where to look for work', 'איפה מחפשים עבודה'), tr('Job boards, employment centres and help for discharged soldiers', 'לוחות דרושים, מרכזי תעסוקה וסיוע למשוחררים'), tr('Open', 'לפתוח'));
        }
        if (g === 'big_trip' && PAGES.travel) page(3, 'compass', 'travel', tr('Before the trip', 'לפני הטיול'), a['trip.len'] === 'long' ? tr('A long trip: insurance, National Insurance and the health fund while abroad', 'טיול ארוך: ביטוח, ביטוח לאומי וקופת חולים בזמן השהייה בחו"ל') : tr('Passport, insurance and what to arrange', 'דרכון, ביטוח ומה לסדר'), tr('Open', 'לפתוח'));
        if (g === 'money_order' && a['money.track'] === 'no') C.forEach(c => { if (c.page === 'budgetplan') c.prio = 1.5; });
        if (g === 'marriage' && (a['marry.home'] === 'rent' || a['marry.home'] === 'buy') && PAGES.apartment) page(3.5, 'house', 'apartment', a['marry.home'] === 'buy' ? tr('Buying a home together', 'לקנות דירה יחד') : tr('Renting together', 'לשכור דירה יחד'), tr('What to check and prepare', 'מה לבדוק ולהכין'), tr('Open', 'לפתוח'));
        if (g === 'job' && a['job.reserve'] === 'hurt' && PAGES.contacts) page(1.2, 'lifebuoy', 'contacts', tr('Free legal help for reservists', 'ייצוג משפטי חינם למשרתי מילואים'), tr('The reserves hotline and the legal-representation requests line', 'מוקד המילואים וקו הבקשות לייצוג משפטי'), tr('Open', 'פתח'));
        if (g === 'money_order' && (a['money.bank'] === 'charges' || a['money.bank'] === 'problem') && PAGES.contacts) page(2.3, 'banknote', 'contacts', tr('Bank and credit help', 'עזרה מול הבנק והאשראי'), tr('Bank of Israel public enquiries and the free credit report', 'פניות הציבור של בנק ישראל ודוח אשראי חינם'), tr('Open', 'פתח'));
        if (g === 'big_trip' && a['trip.ni'] === 'no' && PAGES.travel) page(1.8, 'compass', 'travel', tr('Before you fly: National Insurance', 'לפני הטיסה: ביטוח לאומי'), tr('What to arrange so health-fund rights stay', 'מה לסדר כדי שהזכויות בקופת החולים יישמרו'), tr('Open', 'פתח'));
        if (g === 'rest' && a['rest.someone'] === 'no' && PAGES.contacts) C.forEach(c => { if (c.page === 'contacts') c.prio = 1.5; });
        if (g === 'unsure' && a['unsure.likes']) C.forEach(c => { if (c.page === 'fieldquiz') { c.prio = 1.9; c.desc = tr('Starts from what you enjoy', 'מתחיל ממה שאתה נהנה לעשות'); } });
        return C;
      }

      /* "What you have for this goal": the benefits, scholarships and lines that fit THIS person for each goal —
         from TCBenefits (fit first, by relevance), narrowed by the field and the deeper answers. Nothing invented. */
      const GOAL_HEAD = {study: ['For your studies', 'בשביל הלימודים'], bagrut_psy: ['For bagrut and the psychometric', 'בשביל הבגרות והפסיכומטרי'], job: ['For work', 'בשביל העבודה'],
        fast_money: ['For grant-earning work', 'בשביל עבודה שמזכה במענק'], life_job: ['For finding work', 'בשביל למצוא עבודה'], life_money: ['For money pressure', 'בשביל הלחץ בכסף'], life_housing: ['For housing', 'בשביל הדיור'],
        life_rights: ['For your rights', 'בשביל הזכויות'], life_reserve: ['For reserve duty', 'בשביל המילואים'], life_lone: ['For lone soldiers', 'בשביל חיילים בודדים'], life_oleh: ['For settling in', 'בשביל ההתאקלמות'], life_lonely: ['So you are not alone', 'כדי שלא תהיה/י לבד'], life_mood: ['For how you feel', 'בשביל ההרגשה'], big_trip: ['For the trip', 'בשביל הטיול'], business: ['For the business', 'בשביל העסק'], driving: ['For the licence', 'בשביל הרישיון'],
        own_place: ['For a place of your own', 'בשביל דירה משלך'], marriage: ['For the wedding and home', 'בשביל החתונה והבית'], money_order: ['For your money', 'בשביל הכסף'], rest: ['For a calm start', 'בשביל התחלה רגועה'], unsure: ['To find a direction', 'בשביל למצוא כיוון']};
      function goalMatches(g, a) {
        const B = window.TCBenefits; if (!B || !B.match) return null;
        const field = FIELD_MAP[a['study.field'] || a['job.field'] || (a['study.course'] === 'hands' ? 'hands' : a['study.course'] === 'tech' ? 'tech' : '')];
        let m = null;
        try { if (field && field !== 'unsure') { const mf = B.match({filter: {goal: g, field}}); if (mf.fits.length) m = mf; } } catch (_) {}
        const LIFE_NEED = {life_job: 'job', life_money: 'money', life_housing: 'housing', life_rights: 'rights', life_lonely: 'lonely', life_mood: 'mood', life_lone: 'lonely'};
        const LIFE_RE = {life_reserve: /reserv|miluim/, life_oleh: /oleh|olim|aliya|ulpan|immigr/, life_lone: /lone|boded/};
        const life = /^life_/.test(g);
        try { if (!m) m = B.match({filter: life ? (LIFE_NEED[g] ? {need: LIFE_NEED[g]} : {}) : {goal: g}}); } catch (_) { return null; }
        let fits = m.fits.slice();
        if (LIFE_RE[g]) { const only = fits.filter(x => LIFE_RE[g].test(x.item.id)); if (only.length || !LIFE_NEED[g]) fits = only; }
        // deeper answers move the exact items up (still only items the engine says fit)
        const boost = re => { fits = fits.filter(x => re.test(x.item.id)).concat(fits.filter(x => !re.test(x.item.id))); };
        if (a['study.reserve'] && a['study.reserve'] !== 'no') boost(/reserv|miluim/);
        if (a['job.reserve'] === 'hurt') boost(/legal|dismiss|committee|protect/);
        if (a['study.course'] === 'lang') boost(/english|amirnet|berlitz/);
        if (a['study.course'] === 'hands' || a['study.course'] === 'tech') boost(/course|practical|hightech|tracks|itq/);
        if (a['money.bank'] && a['money.bank'] !== 'ok') boost(/credit|bank|consumer|paamonim|ogen/);
        if (a['trip.ni'] === 'no') boost(/abroad|trip|btl/);
        if (a['study.speed'] === 'short' || a['hands.license'] === 'quick' || a['study.pay'] === 'free') boost(/course|division|employment_service|hitech|itq|ai_/);
        if (a['study.english'] === 'weak' || a['study.english'] === 'mid') boost(/english|amirnet/);
        if (a['degree.housing'] === 'yes') boost(/dorm|housing|meonot|rent/);
        if (a['tech.base'] === 'none') boost(/hitech|itq|ai_|data/);
        if (a['biz.course'] === 'want' || a['hands.self'] === 'own') boost(/entrepreneur|business|loan/);
        if (a['lm.what'] === 'debt' || a['lm.what'] === 'bank') boost(/credit|bank|debt|paamonim|ogen/);
        const L = x => x ? (he() ? x.he : x.en) : '';
        const rows = fits.slice(0, 4).map(x => {
          const why = noteText(x.notes);
          return h('button', {type: 'button', class: 'gd-match', onclick: () => { if (x.item.tool && PAGES[x.item.tool]) showPage(x.item.tool); else showPage('matches'); }},
            h('b', {}, L(x.item.title)), h('small', {}, L(x.reason || x.item.reason) || (why.length ? why[0] + '.' : L(x.item.desc).slice(0, 90))));
        });
        // scholarships for study goals; free, confidential lines for "rest" when the person said it's heavy
        const extra = [];
        if (g === 'study' || g === 'bagrut_psy') {
          const sf = SCH().filter(s => s.elig).map(s => ({s, ev: EV(s)})).filter(x => x.ev && x.ev.status === 'fit')
            .filter(x => !field || field === 'unsure' || !(x.s.tags && x.s.tags.fields && x.s.tags.fields.length) || x.s.tags.fields.includes(field)).sort((x, y) => y.ev.score - x.ev.score);
          if (sf.length) extra.push(h('button', {type: 'button', class: 'gd-match gd-match-sch', onclick: () => showPage('scholarships')},
            h('b', {}, tr(sf.length + ' scholarships fit you', sf.length + ' מלגות מתאימות לך')), h('small', {}, sf.slice(0, 2).map(x => x.s.name).join(' · '))));
        }
        if (g === 'rest' && (a['rest.someone'] === 'no' || a['rest.why'] === 'over')) {
          const lines = CONTACTS.filter(c => c.group === 'support' && c.tel && (c.needs || []).includes('mood')).slice(0, 3);
          lines.forEach(c => extra.push(h('a', {class: 'gd-match', href: window.TCSupport ? window.TCSupport.href(c.tel) : 'tel:' + c.tel, 'data-no-track': ''}, h('b', {}, c.name), h('small', {}, h('bdi', {dir: 'ltr'}, c.tel), c.note ? ' · ' + c.note : ''))));
        }
        if (!rows.length && !extra.length) return null;
        const more = m.fits.length + m.check.length - rows.length;
        return h('section', {class: 'gd-goal-matches'},
          h('h4', {}, icon(GOAL_ICON[g] || 'compass', 'gd-about-ico'), tr((GOAL_HEAD[g] || ['For this goal'])[0], (GOAL_HEAD[g] || ['', 'בשביל המטרה הזאת'])[1])),
          ...extra.concat(rows),
          more > 0 && PAGES.matches ? btn(tr('More for this goal · ' + more, 'עוד בשביל המטרה הזאת · ' + more), () => { P.bnCat = 'goal:' + g; store(); showPage('matches'); }, 'plus-link') : null);
      }

      function headerBits() {
        const d = der(), p = prof(), bits = [];
        if (st.status) bits.push({pre: tr('before discharge', 'לפני שחרור'), recent: tr('recently discharged', gword('משוחרר לאחרונה', 'משוחררת לאחרונה', 'השתחררות לאחרונה')), past: tr('discharged', gword('משוחרר', 'משוחררת', 'אחרי שחרור')), reserve: tr('in the reserves', 'במילואים')}[st.status]);
        const svc = p && {combat: tr('combat', 'לוחם'), support: tr('combat support', 'תומך לחימה'), other: tr('general', 'כללי')}[p.service.type];
        if (svc) bits.push(svc);
        if (st.lone === 'yes') bits.push(tr('lone soldier', 'חייל בודד'));
        if (st.periphery === 'yes') bits.push(tr('periphery', 'פריפריה'));
        if (d && d.grantEligibleByLength === false && st.status !== 'pre') bits.push(tr('under 12 months served', 'פחות מ-12 חודשי שירות'));
        return bits;
      }

      /* save the plan (into "My saved plans") — returns true when it was new */
      function savePlanNow() {
        const title = st.goals.map(goalLabel).join(' · ') || tr('My plan', 'התוכנית שלי');
        const snap = JSON.parse(JSON.stringify({status: st.status, goals: st.goals, answers: st.answers, periphery: st.periphery, lone: st.lone}));
        const L = plans();
        if (st.savedId) { const ex = L.find(x => x.id === st.savedId); if (ex) { Object.assign(ex, {at: todayISO(), title, snap}); store(); return false; } }
        st.savedId = 'gp' + Date.now().toString(36);
        L.unshift({id: st.savedId, at: todayISO(), title, snap}); if (L.length > 12) L.length = 12; store();
        return true;
      }
      /* the plan's steps become "My tasks" on the home screen (ticks kept for steps that stay) */
      function planToTasks(cards) {
        const old = Array.isArray(P.planTasks) ? P.planTasks : [];
        const key = c => c.page || c.href || ('talk:' + (c.topic || c.title));
        P.planTasks = cards.slice(0, 7).map(c => { const k = key(c), prev = old.find(t => t.key === k); return {key: k, title: c.title, desc: c.desc || '', page: c.page || '', href: c.href || '', topic: c.topic || '', seed: c.seed || '', done: !!(prev && prev.done)}; });
        P.planTasksAt = todayISO();
        store();
      }
      /* one clear way out: save everything and go home, where "My tasks" waits */
      function finishRow(cards, where) {
        const go = btn(tr('✓ Save and continue to the home screen', '✓ לשמור ולהמשיך למסך הבית'), () => {
          savePlanNow(); planToTasks(cards); saveSt();
          try { window.MomentumStats && window.MomentumStats.track('guided', 'tasks'); } catch (_) {}
          // end of the sign-up flow (questionnaire → guidance): land on Home and run the opening explanations
          // of the site once — even if the app was closed in the middle of the guidance
          try { const MP = window.MomentumPlus; if (MP && MP.armTour && (!MP.signupTourPending || MP.signupTourPending())) MP.armTour(true); } catch (_) {}
          toast(tr('Saved ✓ Your tasks are waiting on the home screen', 'נשמר ✓ המשימות שלך מחכות במסך הבית'));
          try { if (window.MomentumPlus && window.MomentumPlus.goHome) window.MomentumPlus.goHome(); } catch (_) {}
        }, 'plus-btn primary gd-save-big');
        if (where === 'bottom') return h('div', {class: 'gd-save-row gd-save-bottom'}, go);
        const plansB = plans().length ? btn(tr('My saved plans (', 'התוכניות השמורות שלי (') + plans().length + ')', () => { st.viewPlans = true; paint(); }, 'plus-link') : null;
        return h('div', {class: 'gd-save-row'}, go,
          h('p', {class: 'plus-muted gd-save-note'}, tr('The steps below will wait for you on the home screen as "My tasks", with a box to tick each one.', 'הצעדים למטה יחכו לך במסך הבית בתור "המשימות שלי", עם סימון לכל אחד.')),
          plansB);
      }
      function planCards() {
        const p = prof(), a = st.answers;
        const seen = {}, cards = [];
        if (PAGES.matches) cards.push({prio: 1, ill: 'bag', page: 'matches', title: tr('What fits me', 'מה מתאים לי'), desc: tr('Benefits & scholarships matched to you', 'זכויות ומלגות שמתאימים לך'), label: tr('Open', 'פתח')});
        // "I have no idea" that leaned toward work/study/rest → fold that lean in.
        const extraGoals = st.goals.slice().concat(lifeKeys());
        if (st.goals.includes('unsure') && a['unsure.lean'] && ['work', 'study', 'rest'].includes(a['unsure.lean']) && !extraGoals.includes(a['unsure.lean'] === 'work' ? 'job' : a['unsure.lean'])) extraGoals.push(a['unsure.lean'] === 'work' ? 'job' : a['unsure.lean']);
        extraGoals.forEach(g => cardsFor(g, p, a).forEach(c => { const key = c.href || c.page; if (!(key in seen) || c.prio < seen[key].prio) seen[key] = c; }));
        Object.values(seen).forEach(c => cards.push(c));
        // timeline: if they want to move now/soon, surface their dated deadlines.
        if ((a.timeline === 'now' || a.timeline === 'soon') && PAGES.deadlines && !seen.deadlines) cards.push({prio: 1.5, ill: 'calendar', page: 'deadlines', title: tr('My dates', 'המועדים שלי'), desc: tr('Deadlines that matter for you, to your calendar', 'מועדים שחשובים לך, ליומן'), label: tr('Open', 'פתח')});
        cards.sort((x, y) => x.prio - y.prio);
        return cards;
      }
      function finish() {
        persist();
        const p = prof(), a = st.answers, bits = headerBits();
        const cards = planCards(), seen = {}; cards.forEach(c => { seen[c.page || c.href] = c; });

        const goalsLine = st.goals.map(goalLabel).join(' · ');
        const companionSeed = tr('Based on a short guide I did (', 'לפי שאלון קצר שעשיתי (') + (bits.join(', ') || goalsLine) + tr('). My goals: ', '). המטרות שלי: ') + goalsLine + tr('. Help me plan the next step.', '. תעזור לי לתכנן את הצעד הבא.');
        const companionTopic = st.goals.includes('money_order') || st.goals.includes('fast_money') ? 'money' : st.goals.includes('study') || st.goals.includes('bagrut_psy') ? 'study' : st.goals.includes('job') || st.goals.includes('business') ? 'career' : st.goals.includes('rest') || st.goals.includes('unsure') ? 'support' : 'career';
        const G = st.goals;
        // a warm, human read-back built only from what we learned — no invented facts.
        const narrative = (() => {
          const d = der(), parts = [];
          const who = [];
          // the person's own grammatical gender; the companion itself stays neutral (brief P2-9)
          const svc = p && {combat: tr('a combat soldier', gword('לוחם', 'לוחמת', 'שירות קרבי')), support: tr('combat support', gword('תומך לחימה', 'תומכת לחימה', 'שירות תומך לחימה')), other: ''}[p.service.type];
          if (svc) who.push(svc);
          const region = p && {north: tr('from the north', 'מהצפון'), south: tr('from the south', 'מהדרום'), haifa: tr('from the Haifa area', 'מאזור חיפה'), jerusalem: tr('from the Jerusalem area', 'מאזור ירושלים'), center: tr('from the center', 'מהמרכז'), tel_aviv: tr('from the Tel Aviv area', 'מאזור תל אביב'), judea_samaria: tr('from Judea & Samaria', 'מיו"ש')}[p.home.region];
          if (region) who.push(region);
          if (st.lone === 'yes') who.push(tr('a lone soldier', gword('חייל בודד', 'חיילת בודדה', 'שירות כבודד/ה')));
          let s = (firstName ? firstName + ', ' : '') + tr('here is what I understood', 'הנה מה שהבנתי');
          if (who.length) s += ' — ' + who.join(', ');
          s += '. ';
          const gl = G.map(goalLabel);
          if (gl.length === 1) s += tr('You want: ', 'מה שחשוב לך עכשיו: ') + gl[0] + '. ';
          else if (gl.length > 1) s += tr('Your goals: ', 'המטרות שלך: ') + gl.slice(0, -1).join(', ') + tr(' and ', ' ו') + gl[gl.length - 1] + '. ';
          { const subs = [];
            if (a['study.sub'] && a['study.sub'] !== 'unsure') subs.push(subLabel(a['study.field'], a['study.sub']));
            if (a['job.sub'] && a['job.sub'] !== 'unsure') subs.push(subLabel(a['job.field'], a['job.sub']));
            if (subs.length) s += tr('The direction you picked: ', 'הכיוון שסימנת: ') + Array.from(new Set(subs.filter(Boolean))).join(tr(' and ', ' ו')) + '. ';
            if (a['job.search'] === 'inter') s += tr('You\'re already at interviews — let\'s sharpen them. ', 'כבר בשלב הראיונות — נחדד אותם יחד. ');
            if (a['study.when'] === 'now') s += tr('You want to start studying within the year, so the first steps come early. ', 'הלימודים מתוכננים לשנה הקרובה, אז הצעדים הראשונים מוקדמים. ');
          }
          if (st.periphery === 'yes') s += tr('Living in the periphery opens extra scholarships and grants for you. ', 'המגורים בפריפריה פותחים לך מלגות ומענקים נוספים. ');
          if (a.timeline === 'now') s += tr('You want to start now — so let\'s line up the first moves. ', 'בא לך להתחיל עכשיו — אז נסדר יחד את הצעדים הראשונים. ');
          return s.trim();
        })();
        // cross-goal insights — how one goal helps another (the deposit's approved uses, etc.).
        const insights = [];
        const has = k => G.includes(k);
        const depositGoal = has('study') || has('bagrut_psy') || has('driving') || has('business') || has('own_place') || has('marriage');
        if (depositGoal && (has('money_order') || has('big_trip') || has('fast_money'))) insights.push(tr('Your deposit can fund studies, training, driving, a business, a home or a wedding — using it for a goal eases the money side.', 'הפיקדון שלך יכול לממן לימודים, הכשרה, נהיגה, עסק, דירה או חתונה — לממש אותו למטרה מקל על הצד הכספי.'));
        if (has('study') && has('job')) insights.push(tr('You can start working in the field while you study — many do both.', 'אפשר להתחיל לעבוד בתחום תוך כדי הלימודים — הרבה עושים את שניהם.'));
        if (has('big_trip') && has('fast_money')) insights.push(tr('Grant-earning work before you fly can fund the trip — without touching the deposit.', 'עבודה שמזכה במענק לפני הטיסה יכולה לממן את הטיול — בלי לגעת בפיקדון.'));
        if (st.periphery === 'yes' && (has('study') || has('bagrut_psy'))) insights.push(tr('As a periphery student you qualify for extra scholarships — check "What fits me".', gword('כסטודנט מהפריפריה מגיעות לך מלגות נוספות — כדאי לבדוק ב"מה מתאים לי".', 'כסטודנטית מהפריפריה מגיעות לך מלגות נוספות — כדאי לבדוק ב"מה מתאים לי".', 'לסטודנטים מהפריפריה מגיעות מלגות נוספות — כדאי לבדוק ב"מה מתאים לי".')));
        if (st.lone === 'yes' && has('own_place')) insights.push(tr('As a lone soldier renting, extra rent help may apply.', 'כחייל בודד בשכירות, ייתכן סיוע נוסף בשכר דירה.'));
        if (has('money_order') && a['money.income'] === 'none') insights.push(tr('With no income now, check a National Insurance exemption and unemployment first.', 'כשאין הכנסה כרגע, כדאי לבדוק קודם פטור מביטוח לאומי ואבטלה.'));
        // urgency — time-sensitive rights worth doing first.
        const urgent = [];
        try { const d = der(); if (d && d.maybe) { if (d.maybe.niExemption) urgent.push(tr('National Insurance exemption — short window', 'פטור מביטוח לאומי — חלון קצר')); if (d.maybe.arnona) urgent.push(tr('Arnona discount — first months only', 'הנחת ארנונה — רק בחודשים הראשונים')); } } catch (_) {}
        try { window.MomentumStats && window.MomentumStats.track('guided', 'plan', {once: true}); } catch (_) {}
        box.replaceChildren(section((firstName ? firstName + ', ' : '') + tr('here\'s your personal plan', 'הנה התוכנית האישית שלך'),
          h('p', {class: 'gd-narrative'}, narrative),
          finishRow(cards, 'top'),
          h('p', {class: 'plus-pill'}, tr('Built from what you told me', 'נבנה ממה שסיפרת') + (bits.length ? ' (' + bits.join(', ') + ')' : '') + tr('. Everything stays on your device.', '. הכול נשאר במכשיר שלך.')),
          urgent.length ? h('p', {class: 'gd-urgent'}, '' + tr('Time-sensitive: ', 'דחוף מבחינת זמן: ') + urgent.join(' · ')) : null,
          goalsLine ? h('p', {class: 'plus-muted gd-goals'}, tr('Your goals: ', 'המטרות שלך: ') + goalsLine) : null,
          h('h3', {class: 'gd-steps-h'}, tr('Your first steps', 'הצעדים הראשונים שלך')),
          (() => { const wave = !!st.animNext; st.animNext = false; const grid = h('div', {class: 'plus-kits' + (wave ? ' gd-wave' : '')}); cards.slice(0, 4).forEach(c => grid.append(planCard(c))); return grid; })(),
          cards.length > 4 ? h('details', {class: 'plus-details gd-more-steps'}, h('summary', {}, tr('More steps in your plan (', 'עוד צעדים בתוכנית (') + (cards.length - 4) + ')'),
            (() => { const grid = h('div', {class: 'plus-kits'}); cards.slice(4).forEach(c => grid.append(planCard(c))); return grid; })()) : null,
          (() => { const secs = st.goals.concat(lifeKeys()).slice(0, 7).map(g => goalMatches(g, a)).filter(Boolean); return secs.length ? h('div', {class: 'gd-matches'}, h('h3', {class: 'gd-steps-h'}, tr('What you have for each goal', 'מה יש לך בשביל כל מטרה')), ...secs) : null; })(),
          insights.length ? section(tr('How your goals connect', 'איך המטרות שלך מתחברות'), h('ul', {class: 'plus-list gd-insights'}, insights.map(x => h('li', {}, x)))) : null,
          finishRow(cards, 'bottom'),
          // keep the plan: as steps in My Journey, or shared as text
          h('div', {class: 'plus-row gd-keep'},
            btn(tr('Save the plan as my steps', 'לשמור את התוכנית כצעדים שלי'), () => {
              let n = 0; cards.slice(0, 6).forEach(c => { try { saveAction(c.title, c.desc || ''); n++; } catch (_) {} });
              toast(tr(n + ' steps saved to My Journey ✓', n + ' צעדים נשמרו במסע שלי ✓'));
            }, 'plus-btn primary'),
            shareBtn(tr('My personal plan', 'התוכנית האישית שלי'), () => [narrative, '', ...cards.slice(0, 6).map(c => '• ' + c.title + (c.desc ? ' — ' + c.desc : '')), ...(urgent.length ? ['', '' + urgent.join(' · ')] : [])].join('\n'))),
          h('div', {class: 'plus-row'},
            btn(tr('Change my goals', 'לשנות מטרות'), () => { st.editingGoals = true; st.maxPct = 0; paint(); }, 'plus-link'),
            btn(tr('Start over', 'להתחיל מחדש'), () => { if (!confirm(tr('Start the guidance over? Your answers here will be cleared.', 'להתחיל את ההכוונה מחדש? התשובות כאן יימחקו.'))) return; resetSt(); paint(); }, 'plus-link'),
            P.infoOnly ? null : btn(tr('Talk it through with the companion', 'לדבר על זה עם המלווה'), () => openTopic(companionTopic, companionSeed), 'plus-btn'))));
      }

      function plansView() {
        const L = plans();
        const back = btn(tr('Back to my plan', 'חזרה לתוכנית'), () => { st.viewPlans = false; paint(); }, 'plus-btn');
        if (!L.length) { box.replaceChildren(section(tr('My saved plans', 'התוכניות השמורות שלי'), h('p', {class: 'plus-muted'}, tr('No saved plans yet. At the end of the questions, tap "Save this plan".', 'עדיין אין תוכניות שמורות. בסוף השאלות לוחצים "לשמור את התוכנית".')), back)); return; }
        box.replaceChildren(section(tr('My saved plans', 'התוכניות השמורות שלי'),
          h('p', {class: 'plus-muted'}, tr('Saved on this phone only. Open one to see it again, or delete what you don\'t need.', 'נשמרות רק בטלפון שלך. פותחים תוכנית כדי לראות אותה שוב, או מוחקים מה שלא צריך.')),
          h('ul', {class: 'gd-plans'}, L.map(pl => h('li', {class: 'gd-plan' + (pl.id === st.savedId ? ' is-current' : '')},
            h('div', {class: 'gd-plan-main'}, h('b', {}, pl.title), h('small', {}, tr('Saved ', 'נשמרה ב-') + fmtDate(pl.at) + (pl.id === st.savedId ? tr(' · open now', ' · פתוחה עכשיו') : ''))),
            h('div', {class: 'gd-plan-acts'},
              btn(tr('Open', 'לפתוח'), () => { Object.assign(st, JSON.parse(JSON.stringify(pl.snap)), {savedId: pl.id, viewPlans: false, skipToPlan: true, editingGoals: false, note: ''}); paint(); }, 'plus-btn primary'),
              btn(tr('Delete', 'למחוק'), () => { const k = plans().findIndex(x => x.id === pl.id); if (k >= 0) { plans().splice(k, 1); store(); } if (st.savedId === pl.id) st.savedId = ''; toast(tr('Plan deleted', 'התוכנית נמחקה')); paint(); }, 'plus-link'))))),
          h('div', {class: 'plus-row'}, back, btn(tr('Build a new plan', 'לבנות תוכנית חדשה'), () => { resetSt(); paint(); }, 'plus-link'))));
      }
      function paintMulti(q) {
        const chosen = st.goals.slice();
        const grid = h('div', {class: 'gd-tiles'});
        q.opts.forEach(([label, v]) => {
          const b = h('button', {type: 'button', class: 'gd-tile' + (chosen.includes(v) ? ' on' : ''), 'aria-pressed': String(chosen.includes(v)), onclick: () => {
            const k = chosen.indexOf(v); if (k >= 0) chosen.splice(k, 1); else chosen.push(v);
            const nowOn = chosen.includes(v); b.classList.toggle('on', nowOn); b.setAttribute('aria-pressed', String(nowOn));
            cont.disabled = !chosen.length; countEl.textContent = chosen.length ? tr(chosen.length + ' selected', 'נבחרו ' + chosen.length) : '';
          }}, h('span', {class: 'gd-tile-check', 'aria-hidden': 'true'}, icon('check')), h('span', {class: 'gd-tile-t'}, label));
          grid.append(b);
        });
        const countEl = h('span', {class: 'gd-count'}, chosen.length ? tr(chosen.length + ' selected', 'נבחרו ' + chosen.length) : '');
        const cont = btn(tr('Continue', 'להמשיך'), () => { st.goals = chosen.slice(); st.editingGoals = false; st.animNext = true; paint(); }, 'plus-btn primary gd-cont');
        cont.disabled = !chosen.length;
        const enterM = !!st.animNext; st.animNext = false;
        box.replaceChildren(h('section', {class: 'plus-card gd-card' + (enterM ? ' gd-enter' : '')},
          st.goals.length || st.status ? null : h('p', {class: 'gd-opener'}, opener()),
          h('h2', {class: 'gd-q'}, q.q),
          h('p', {class: 'gd-hint'}, q.hint || tr('Pick everything on your mind — the plan adapts to all of them.', 'אפשר לסמן כמה — התוכנית תתאים לכולם.')),
          grid,
          h('div', {class: 'gd-foot gd-foot-multi'}, cont, countEl,
            st.goals.length && st.editingGoals ? btn(tr('Cancel', 'ביטול'), () => { st.editingGoals = false; paint(); }, 'plus-link') : null)));
      }

      /* a personal opener built only from what the profile already knows. */
      function opener() {
        const p = prof(); if (!p) return tr('A few quick questions and I\'ll point you to exactly what fits you. On-device only.', 'כמה שאלות קצרות ואני אכוון אותך בדיוק למה שמתאים לך. הכול במכשיר בלבד.');
        const facts = [];
        const svc = {combat: tr('a combat soldier', gword('לוחם', 'לוחמת', 'שירות קרבי')), support: tr('combat support', gword('תומך לחימה', 'תומכת לחימה', 'שירות תומך לחימה')), other: tr('a soldier', gword('חייל', 'חיילת', 'שירות סדיר'))}[p.service.type];
        if (svc) facts.push(svc);
        const region = {north: tr('the north', 'הצפון'), south: tr('the south', 'הדרום'), haifa: tr('the Haifa area', 'אזור חיפה'), jerusalem: tr('the Jerusalem area', 'אזור ירושלים'), center: tr('the center', 'המרכז'), tel_aviv: tr('the Tel Aviv area', 'אזור תל אביב'), judea_samaria: tr('Judea & Samaria', 'יו"ש')}[p.home.region];
        if (region) facts.push(tr('from ', 'מ') + region);
        if (p.groups.lone) facts.push(tr('a lone soldier', gword('חייל בודד', 'חיילת בודדה', 'שירות כבודד/ה')));
        if (!facts.length) return tr('About 2 minutes: a few quick questions and I\'ll point you to exactly what fits you. On-device only.', 'בערך 2 דקות: כמה שאלות קצרות ואני אכוון אותך בדיוק למה שמתאים לך. הכול במכשיר בלבד.');
        return (firstName ? firstName + ', ' : '') + tr('I already know you\'re ', gword('אני כבר יודע שאתה ', 'אני כבר יודע שאת ', 'כבר ידוע לי: ')) + facts.join(', ') + tr('. A few more and I\'ll tailor everything to you.', '. עוד כמה שאלות ואתאים לך הכול אישית.');
      }
      const paint = () => {
        saveSt();
        if (st.viewPlans) return plansView();
        const q = clarify(nextQ());
        if (!q) return signup ? endSignup() : finish();
        if (q.multi) return paintMulti(q);
        const answered = (st.status ? 1 : 0) + Object.keys(st.answers).length + (st.periphery ? 1 : 0) + (st.lone ? 1 : 0);
        // honest progress: answered vs. answered + what's still ahead + the current one.
        let remaining = 0; const pp = prof();
        if (!st.tired) branchKeys().forEach(g => { const left = Math.max(0, branchBudget(g, st.answers) - ((st.askedBy || {})[g] || 0)); remaining += Math.min(left, questionsFor(g, pp, st.answers).filter(qq => !(qq.id in st.answers)).length); });
        remaining = st.skipToPlan ? 0 : Math.min(remaining, Math.max(0, GD_CAP - Object.keys(st.answers).length)); // same budget as nextQ's DEEP_CAP
        if (!('timeline' in st.answers)) remaining++;
        if (!st.periphery) remaining++;
        if (!st.lone) remaining++;
        const totalQ = answered + remaining; // current question is included in remaining
        // count from 1 in this guidance, with a total (answers already given at sign-up are not "question 3") — brief P1-1
        if (st.base == null) st.base = answered;
        const qNum = Math.max(1, answered - st.base + 1), qTotal = Math.max(qNum, totalQ - st.base);
        // the bar only moves forward, even when a new branch opens and the estimate grows
        const pct = st.maxPct = Math.max(st.maxPct || 0, totalQ > 0 ? Math.round(answered / totalQ * 100) : 0);
        const goalsLine = st.goals.map(goalLabel).join(' · ');
        // one calm card: progress, the topic in plain words, the question, why we ask, the answers as a list
        const enter = !!st.animNext; st.animNext = false;
        box.replaceChildren(h('section', {class: 'plus-card gd-card' + (enter ? ' gd-enter' : '')},
          st.goals.length ? h('div', {class: 'gd-top'},
            h('span', {class: 'gd-step'}, tr('Question ' + qNum + ' of ' + qTotal, 'שאלה ' + qNum + ' מתוך ' + qTotal) + (remaining <= 2 ? tr(' · almost done', ' · כמעט סיימנו') : '')),
            (() => { const sp = h('span', {style: '--p:' + ((st.lastPct != null ? st.lastPct : Math.max(6, pct)) / 100)}); const to = Math.max(6, pct); st.lastPct = to; requestAnimationFrame(() => requestAnimationFrame(() => sp.style.setProperty('--p', to / 100))); return h('div', {class: 'gd-prog', 'aria-hidden': 'true'}, sp); })()) : null,
          answered === 0 ? h('p', {class: 'gd-opener'}, opener()) : null,
          // the feedback line keeps its place even when empty, so the card doesn't jump (brief P2-14)
          answered > 0 ? h('p', {class: 'gd-reflect' + (st.note ? '' : ' is-empty'), 'aria-hidden': st.note ? null : 'true'}, icon('check', 'gd-reflect-ico'), h('span', {}, st.note || '\u00a0')) : null,
          q.goal ? h('p', {class: 'gd-about'}, icon(GOAL_ICON[q.goal] || 'compass', 'gd-about-ico'), h('span', {}, goalTopic(q.goal))) : null,
          h('h2', {class: 'gd-q'}, q.q),
          q.hint ? h('p', {class: 'gd-hint'}, q.hint) : null,
          h('div', {class: 'gd-opts'}, withIdk(q).map(([label, v]) => h('button', {type: 'button', class: 'gd-opt' + (v === 'idk' ? ' gd-opt-idk' : ''), onclick: () => answer(q, v)},
            h('span', {class: 'gd-opt-dot', 'aria-hidden': 'true'}), h('span', {class: 'gd-opt-t'}, label)))),
          answered > 0 || st.goals.length ? h('div', {class: 'gd-foot'},
            signup ? btn(tr('Skip the rest — take me Home', 'לדלג על השאר ולעבור לבית'), () => endSignup(), 'plus-link gd-enough') :
            Object.keys(st.answers).length >= 4 ? btn(tr('Enough questions — show me my plan', 'מספיק שאלות – להציג את התוכנית'), () => { st.skipToPlan = true; st.animNext = true; paint(); }, 'plus-btn gd-enough') : null,
            (st.trail || []).length ? btn((he() ? '› ' : '‹ ') + tr('Previous question', 'לשאלה הקודמת'), () => {
              const last = st.trail.pop(); if (!last) return;
              if (last.id === 'status') st.status = ''; else if (last.id === 'periphery') st.periphery = ''; else if (last.id === 'lone') st.lone = ''; else delete st.answers[last.id];
              if (last.goal && st.askedBy && st.askedBy[last.goal]) st.askedBy[last.goal]--;
              st.idkRun = 0; st.tired = false;
              st.note = ''; st.animNext = true; paint();
            }, 'plus-link gd-prev') : null,
            st.goals.length && !signup ? btn(tr('Change goals', 'לשנות מטרות'), () => { st.editingGoals = true; st.maxPct = 0; paint(); }, 'plus-link') : null,
            plans().length && !signup ? btn(tr('My saved plans (', 'התוכניות השמורות שלי (') + plans().length + ')', () => { st.viewPlans = true; paint(); }, 'plus-link') : null,
            signup ? null : btn(tr('Start over', 'להתחיל מחדש'), () => { if (!confirm(tr('Start the guidance over? Your answers here will be cleared.', 'להתחיל את ההכוונה מחדש? התשובות כאן יימחקו.'))) return; resetSt(); paint(); }, 'plus-link')) : null));
      };
      if (opts.headless) { try { return (st.goals.length || Object.keys(st.answers).length) ? planCards() : []; } catch (_) { return []; } }
      paint(); wrap.append(box); return wrap;
    }

    /* Lost direction — a warm, guiding hub for "I have no idea what to do" */
    function lostDirection() {
      const n = (KB && KB.data && KB.data.emotional_support && KB.data.emotional_support.normalization) || '';
      // the three real ways the app can guide someone with no direction
      const guideCard = (ill, title, desc, label, go, primary) => h('button', {type: 'button', class: 'plus-kit ld-card', onclick: go},
        illu(ill, 46), h('b', {}, title), h('small', {}, desc), h('span', {class: 'plus-btn' + (primary ? ' primary' : '') + ' ld-go'}, label + (he() ? ' ‹' : ' ›')));
      const talkSeed = tr('I honestly have no direction after discharge — I don\'t know what I want to do. Ask me a few questions, get to know me, and help me find something that could fit.', gword('האמת שאין לי כיוון אחרי השחרור — אני לא יודע מה בא לי לעשות. תשאל אותי כמה שאלות, תכיר אותי, ותעזור לי למצוא משהו שיכול להתאים לי.', 'האמת שאין לי כיוון אחרי השחרור — אני לא יודעת מה בא לי לעשות. תשאל אותי כמה שאלות, תכיר אותי, ותעזור לי למצוא משהו שיכול להתאים לי.', 'האמת שאין לי כיוון אחרי השחרור — אני לא יודע/ת מה בא לי לעשות. תשאל אותי כמה שאלות, תכיר אותי, ותעזור לי למצוא משהו שיכול להתאים לי.'));
      const S2 = [
        tr('Today: sleep, eat and get outside for 20 minutes. That counts.', 'היום: לישון, לאכול ולצאת החוצה ל-20 דקות. זה נחשב.'),
        tr('Write 3 things you liked doing — in service or before.', 'לכתוב 3 דברים שאהבת לעשות — בשירות או לפני.'),
        tr('Try one thing for a week (a job, a course, volunteering). It is allowed to change.', 'לנסות דבר אחד לשבוע (עבודה, קורס, התנדבות). מותר לשנות.')
      ];
      // a direct, calm line to a human — on the page itself, higher up when the person told us it's heavy
      let heavy = false; try { const p = window.TCProfile && window.TCProfile.get(); heavy = !!(p && (p.needs.selected || []).some(x => x === 'mood' || x === 'lonely')); } catch (_) {}
      const human = h('div', {class: 'plus-card ld-human'},
        h('p', {}, tr('If things feel heavy, you don\'t have to carry it alone. ERAN — free, anonymous, 24/7:', 'אם כבד לך, לא צריך להחזיק את זה לבד. ער"ן — חינם, אנונימי, 24/7:')),
        h('div', {class: 'plus-row'}, h('a', {class: 'plus-btn' + (heavy ? ' primary' : ''), href: (window.TCSupport ? window.TCSupport.href('1201') : 'tel:' + '1201'.replace(/[^\d*#+]/g, '')), 'data-no-track': ''}, tr('Call 1201', 'להתקשר 1201')),
          h('a', {class: 'plus-link', href: (window.TCSupport ? window.TCSupport.href('*8944') : 'tel:' + '*8944'.replace(/[^\d*#+]/g, '')), 'data-no-track': ''}, tr('Nefesh Achat for veterans ', 'נפש אחת ללוחמים ומשוחררים '), h('bdi', {dir: 'ltr'}, '*8944'))));
      return h('div', {}, heavy ? human : null,
        section(tr('No direction yet? That\'s completely normal.', 'אין עדיין כיוון? זה לגמרי נורמלי.'),
          h('p', {class: 'plus-pill'}, n || tr('Most people leave the army without a clear plan. You don\'t have to decide your whole life — just take the next small step. Here are three ways to start, pick whatever feels easiest.', 'רוב האנשים משתחררים בלי תוכנית ברורה. לא צריך להחליט על כל החיים — רק לעשות את הצעד הקטן הבא. הנה שלוש דרכים להתחיל, אפשר לבחור את מה שהכי קל לך עכשיו.'))),
        h('div', {class: 'plus-kits ld-kits'},
          P.infoOnly ? null : guideCard('talk', tr('Talk it through', 'לדבר על זה'), tr('The Companion asks, listens, and helps you find a direction.', 'המלווה שואל, מקשיב ועוזר לך למצוא כיוון.'), tr('Start a conversation', 'להתחיל שיחה'), () => openTopic('support', talkSeed), true),
          guideCard('compass', tr('Find a field that fits', 'למצוא תחום שמתאים'), tr('A short, precise questionnaire points you to realistic directions.', 'שאלון קצר ומדויק שמכוון אותך לכיוונים ריאליים.'), tr('Which field fits me?', 'איזה תחום מתאים לי?'), () => showPage('fieldquiz')),
          h('a', {class: 'plus-kit ld-card', href: './skills-business.html?lang=' + (he() ? 'he' : 'en')}, illu('award', 46), h('b', {}, tr('See your strengths', 'לגלות את החוזקות')), h('small', {}, tr('Turn what you did in service into civilian strengths and directions.', 'להפוך את מה שעשית בשירות לחוזקות וכיוונים אזרחיים.')), h('span', {class: 'plus-btn ld-go'}, tr('Strengths questionnaire', 'שאלון הכישורים') + (he() ? ' ‹' : ' ›')))),
        section(tr('If even that feels like a lot', 'ואם גם זה נשמע הרבה'),
          h('ol', {class: 'plus-list'}, S2.map(x => h('li', {}, x, ' ', h('button', {type: 'button', class: 'plus-link', 'aria-label': tr('Save as a step', 'לשמור כצעד'), onclick: () => saveAction(x, tr('Small steps', 'צעדים קטנים'))}, '＋')))),
          h('div', {class: 'plus-row'}, btn(tr('Discharge guide', 'מדריך השחרור'), () => showPage('guide'), 'plus-link'),
            P.infoOnly ? null : btn(tr('Talk to a person', 'לדבר עם אדם'), () => showPage('contacts'), 'plus-link'))), heavy ? null : human);
    }

    /* Monthly summary + calm badges */
    function summary() {
      const TODO = myTodo();
      const J = (() => { try { return window.MomentumJourney ? window.MomentumJourney.read() : null; } catch (_) { return null; } })();
      const now = new Date(), ym = now.toISOString().slice(0, 7);
      const acts = J ? J.actions || [] : [];
      const doneMonth = acts.filter(a => a.status === 'done' && String(a.updatedAt || a.dueDate || '').startsWith(ym)).length;
      const doneAll = acts.filter(a => a.status === 'done').length;
      const moods = (P.moods || []).filter(m => String(m.d).startsWith(ym));
      const checks = TODO.filter(t => (P.afterChecks || []).includes(t[0])).length; // only items that are on today's list
      const badges = [
        [J && J.cvs && J.cvs.length, tr('CV started', 'קורות חיים בדרך')],
        [(P.afterChecks || []).includes('tax'), tr('Tax points handled', 'נקודות זיכוי טופלו')],
        TODO.some(t => t[0] === 'deposit') ? [(P.afterChecks || []).includes('deposit'), tr('Deposit checked', 'הפיקדון נבדק')] : null,
        [!!P.datesSeen, tr('My dates reviewed', 'המועדים שלי נבדקו')],   // only after the person opened "My dates" (brief P2-4)
        [J && (J.skills || []).some(x => x.confirmed), tr('Skills confirmed', 'כישורים אושרו')],
        [doneAll >= 5, tr('5 steps done', '5 צעדים הושלמו')],
        [(() => { try { return window.TCVault && window.TCVault.status().on; } catch (_) { return false; } })(), tr('Backup is on', 'הגיבוי פעיל')],
        [Array.isArray(P.bnDone) && P.bnDone.length >= 3, tr('3 benefits handled', '3 הטבות טופלו')],
        [Array.isArray(P.schSaved) && P.schSaved.length > 0, tr('Scholarships on my list', 'מלגות ברשימה שלי')],
        [(P.simHistory || []).length >= 2, tr('Practised 2 interviews', 'תרגלתי 2 ראיונות')]
      ].filter(Boolean);
      const text = () => [tr('My month', 'החודש שלי') + ' (' + ym + ')', tr('Steps done this month: ', 'צעדים שהושלמו החודש: ') + doneMonth, tr('Steps done overall: ', 'צעדים שהושלמו בסך הכול: ') + doneAll,
        tr('After-discharge list: ', 'רשימה אחרי השחרור: ') + checks + '/' + TODO.length, tr('Achievements: ', 'הישגים: ') + badges.filter(b => b[0]).map(b => b[1]).join(', ')].join('\n');
      return h('div', {}, section(tr('This month', 'החודש הזה'),
        h('div', {class: 'plus-stats'},
          h('div', {}, h('strong', {}, String(doneMonth)), h('small', {}, tr('steps this month', 'צעדים החודש'))),
          h('div', {}, h('strong', {}, String(checks) + '/' + TODO.length), h('small', {}, tr('after-discharge list', 'רשימה אחרי השחרור'))),
          h('div', {}, h('strong', {}, String(moods.length)), h('small', {}, moods.length === 1 ? tr('mood check-in', 'בדיקת הרגשה') : tr('mood check-ins', 'בדיקות הרגשה')))),
        note(tr('Mood check-ins: on how many days this month you marked how you feel on the home screen. Kept only on this device.', 'בדיקות הרגשה: בכמה ימים החודש סימנת בבית איך את/ה מרגיש/ה. נשמר רק במכשיר הזה.')),
        h('h3', {}, tr('Calm achievements', 'הישגים שקטים')),
        h('div', {class: 'plus-badges'}, badges.map(([ok, label]) => h('span', {class: 'plus-badge' + (ok ? ' is-on' : '')}, (ok ? '✓ ' : '○ ') + label))),
        note(tr('No pressure, progress is not a race.', 'בלי לחץ, התקדמות היא לא מרוץ.')),
        h('div', {class: 'plus-row'}, shareBtn(tr('My monthly summary', 'הסיכום החודשי שלי'), text), btn(tr('My steps to calendar', 'הצעדים שלי ליומן'), journeyToCalendar, 'plus-btn'), btn(tr('Open My Journey', 'לפתוח את המסע שלי'), () => { location.href = './my-journey.html?lang=' + (he() ? 'he' : 'en') + '#overview'; }, 'plus-link'))));
    }

    /* Install as an app */
    let deferredInstall = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
    function install() {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
      const IOS = [tr('In Safari, tap the Share button (a square with an arrow).', 'בספארי, ללחוץ על כפתור השיתוף (ריבוע עם חץ למעלה).'), tr('Scroll and choose "Add to Home Screen".', 'לגלול ולבחור "הוספה למסך הבית" (Add to Home Screen).'), tr('Tap "Add". The Momentum icon appears on the home screen.', 'ללחוץ "הוספה". הסמל של מומנטום יופיע במסך הבית.')];
      const AND = [tr('Open the browser menu (⋮) in Chrome.', 'בכרום, לפתוח את תפריט הדפדפן (⋮).'), tr('Choose "Install app" or "Add to Home screen".', 'לבחור "התקנת אפליקציה" או "הוספה למסך הבית".'), tr('Confirm "Install".', 'לאשר "התקנה".')];
      return h('div', {}, section(tr('Put Momentum on your home screen', 'להוסיף את מומנטום למסך הבית'),
        standalone ? h('p', {}, tr('It is already installed ✓', 'כבר מותקן ✓')) :
          deferredInstall ? btn(tr('Install', 'התקנה'), () => { deferredInstall.prompt(); deferredInstall = null; }, 'plus-btn primary') :
          steps(ios ? IOS : AND),
        standalone ? null : h('details', {class: 'plus-details'}, h('summary', {}, ios ? tr('On Android instead', 'במכשיר אנדרואיד') : tr('On iPhone / iPad instead', 'באייפון / אייפד')), steps(ios ? AND : IOS)),
        note(tr('Information pages and My Journey also work offline. Reminders come through the calendar ("My dates").', 'עמודי המידע והמסע שלי עובדים גם בלי אינטרנט. תזכורות מגיעות דרך היומן ("המועדים שלי").'))));
    }


    /* ================= BATCH 3 ================= */
    /* Everything I may be entitled to — one total + rights not yet checked */
    function total() {
      const wrap = h('div');
      const r = R();
      // a single "most urgent for you right now" banner, from the on-device profile.
      (function priority() {
        let d = null, p = null; try { if (window.TCProfile) { d = window.TCProfile.derived(); p = window.TCProfile.get(); } } catch (_) {}
        if (!d || !d.maybe) return;
        const done = P.afterChecks || [];
        let msg = null, go = null;
        if (d.maybe.niExemption) { msg = tr('Most urgent for you: if you\'re not working, a National Insurance exemption has a short window — handle it now.', 'הכי דחוף בשבילך: אם אין לך עבודה כרגע, לפטור מביטוח לאומי יש חלון קצר — כדאי לטפל בזה עכשיו.'); go = 'afterlist'; }
        else if (d.maybe.arnona && !done.includes('arnona')) { msg = tr('Most urgent for you: the arnona discount is only for the first months — ask your city.', 'הכי דחוף בשבילך: הפטור מארנונה הוא רק לחודשים הראשונים — כדאי לבקש ברשות המקומית.'); go = 'afterlist'; }
        else if (d.maybe.taxRefund && !done.includes('tax')) { msg = tr('Worth doing soon: you may have a tax refund waiting — check form 101.', 'כדאי בקרוב: ייתכן שמחכה לך החזר מס — כדאי לבדוק את טופס 101.'); go = 'afterlist'; }
        if (msg) wrap.append(h('div', {class: 'plus-card gd-urgent tot-priority'}, h('p', {}, '' + msg), go && PAGES[go] ? btn(tr('Take care of it', 'לטפל בזה'), () => showPage(go), 'plus-btn primary') : null));
      })();
      const e = profileEstimate();
      if (!e) { wrap.append(section(tr('First, your service details', 'קודם, פרטי השירות'), note(tr('Enter service type and months to calculate.', 'צריך להזין סוג שירות וחודשים כדי לחשב.')), btn(tr('Enter details', 'להזין פרטים'), () => showPage('rights'), 'plus-btn primary'))); return wrap; }
      const taxMax = e.taxMonthly ? e.taxMonthly[1] * ((r.tax_credit_points || {}).duration_months || 36) : 0;
      const pw = (r.preferred_work_grant || {}).amount_2026_number || 0;
      // Preferred-work must be completed within 24 months of discharge; don't present it as available once the window has closed.
      const Dp = P.dischargeDate ? new Date(P.dischargeDate) : (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null);
      const prefClosed = Dp ? (new Date() > addMonths(Dp, 24)) : false;
      const rows = [
        [tr('Discharge grant', 'מענק שחרור'), e.grant, tr('Automatic', 'אוטומטי')],
        [tr('Personal deposit', 'פיקדון אישי'), e.deposit, tr('For approved uses', 'למטרות מאושרות')],
        [tr('Tax credit points (36 months, max)', 'נקודות זיכוי (36 חודשים, לכל היותר)'), taxMax, tr('Only if you work and ask on form 101', 'רק אם עובדים ומבקשים בטופס 101')],
        [tr('Preferred-work grant', 'מענק עבודה מועדפת'), prefClosed ? 0 : pw, prefClosed ? tr('The 24-month window has passed', 'החלון של 24 החודשים עבר') : tr('Only if you work in an approved sector, within 24 months of discharge', 'רק אם עובדים בענף מאושר, בתוך 24 חודשים מהשחרור')]
      ];
      const sure = (e.grant || 0) + (e.deposit || 0), maybe = taxMax + (prefClosed ? 0 : pw);
      wrap.append(section(tr('Everything together (estimate)', 'הכול ביחד (הערכה)'),
        h('ul', {class: 'plus-contacts'}, rows.map(([n, v, c]) => h('li', {}, h('div', {}, h('strong', {}, n), h('small', {}, c)), h('strong', {}, v ? '≈ ' + money(v) : '—')))),
        h('div', {class: 'plus-stats'}, h('div', {}, h('strong', {}, money(sure)), h('small', {}, tr('grant + deposit', 'מענק + פיקדון'))), h('div', {}, h('strong', {}, money(maybe)), h('small', {}, tr('possible if you work', 'אפשרי אם עובדים'))), h('div', {}, h('strong', {}, money(sure + maybe)), h('small', {}, tr('with preferred work + tax points, at most', 'כולל עבודה מועדפת ונקודות זיכוי, לכל היותר')))),
        note(tr('Plus free public transport for 12 months and an arnona exemption for 4 months. This is an estimate, not a promise — the combined total is a theoretical ceiling that few receive in full, and the "possible if you work" part depends on actually working and meeting the conditions. Exact amounts are in your personal area.', 'ובנוסף נסיעות חינם 12 חודשים ופטור מארנונה ל-4 חודשים. זו הערכה ולא הבטחה — הסכום הכולל הוא תקרה תיאורטית שרק מעטים מקבלים במלואה, והחלק "אפשרי אם עובדים" מותנה בעבודה בפועל ובעמידה בתנאים. הסכומים המדויקים באזור האישי.'))));
      // tie the money totals to the rest of the person's matched help (registry), so nothing stays hidden
      try {
        const M = window.TCBenefits ? window.TCBenefits.match() : null;
        const skip = {discharge_grant: 1, personal_deposit: 1, tax_credit_points: 1, preferred_work: 1};
        const more = M ? M.fits.filter(x => !skip[x.item.id]) : [];
        const goalMore = more.filter(x => x.boost > 0);
        if (more.length) {
          const names = (goalMore.length ? goalMore : more).slice(0, 3).map(x => bnL(x.item.title));
          wrap.append(h('section', {class: 'plus-card tot-more'},
            h('h3', {}, tr('Beyond the money: ' + more.length + ' more benefits fit you', 'מעבר לכסף: עוד ' + more.length + ' הטבות מתאימות לך')),
            h('p', {class: 'plus-soft'}, (goalMore.length ? tr('For your goals: ', 'למטרות שלך: ') : tr('For example: ', 'למשל: ')) + names.join(' · ')),
            PAGES.matches ? btn(tr('See all of them', 'לראות את כולן'), () => showPage('matches'), 'plus-btn primary') : null));
        }
      } catch (_) {}
      wrap.append(h('div', {class: 'plus-row'}, shareBtn(tr('What I may get after discharge', 'מה אולי מגיע לי אחרי השחרור'), () => rows.filter(([, v]) => v).map(([n, v, c]) => n + ': ≈ ' + money(v) + ' (' + c + ')').concat([tr('Estimate only — exact amounts in the personal area.', 'הערכה בלבד — הסכומים המדויקים באזור האישי.')]).join('\n'))));
      const missed = [['tax', tr('Tax credit points, did you give form 101?', 'נקודות זיכוי, מסרת טופס 101?')], ['ravkav', tr('Free travel, is your Rav-Kav profile updated?', 'נסיעות חינם, עדכנת פרופיל ברב-קו?')],
        ['arnona', tr('Arnona exemption, did you ask the local authority?', 'פטור מארנונה, ביקשת ברשות המקומית?')], ['deposit', tr('Deposit, did you look at it in the personal area?', 'פיקדון, הצצת באזור האישי?')],
        ['btl', tr('National Insurance, is your status right?', 'ביטוח לאומי, המצב שלך תקין?')]].filter(([k]) => !(P.afterChecks || []).includes(k));
      if (missed.length) wrap.append(section(tr('Rights you may have missed', 'זכויות שאולי פספסת'), h('ul', {class: 'plus-list'}, missed.map(([, t]) => h('li', {}, t))),
        btn(tr('Open the after-discharge list', 'לפתוח את הרשימה אחרי השחרור'), () => showPage('afterlist'), 'plus-btn')));
      else wrap.append(section(tr('Rights you may have missed', 'זכויות שאולי פספסת'), h('p', {}, tr('Nice, you have checked the main ones ✓', 'יפה, בדקת את העיקריות ✓'))));
      return wrap;
    }

    /* Psychometric planner */
    function psychometric() {
      const wrap = h('div');
      const today0 = new Date(), maxD = new Date(); maxD.setFullYear(maxD.getFullYear() + 2);
      const input = h('input', {type: 'date', id: 'plusPsyDate', value: P.psyDate || '', min: today0.toISOString().slice(0, 10), max: maxD.toISOString().slice(0, 10), 'aria-label': tr('Test date', 'תאריך המבחן')});
      const out = h('div', {'aria-live': 'polite'});
      const paint = () => {
        out.replaceChildren();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(input.value)) { out.append(note(tr('Pick the test date you registered for (dates are on the NITE site).', 'לבחור את תאריך המבחן שנרשמת אליו (המועדים באתר המרכז הארצי לבחינות).'))); return; }
        const [y, m, d] = input.value.split('-').map(Number); const T = new Date(y, m - 1, d);
        if (T > maxD) { out.append(note(tr('Tests are scheduled up to about two years ahead — check the year.', 'המבחנים נקבעים עד כשנתיים קדימה — כדאי לבדוק את השנה.'))); return; }
        const weeks = Math.max(0, Math.ceil((T - new Date()) / (7 * 864e5)));
        const plan = [
          [tr('Diagnostic test and choose a course or self-study', 'מבחן אבחון ובחירת קורס או לימוד עצמי'), 1],
          [tr('Basics: math formulas, vocabulary, English words', 'יסודות: נוסחאות במתמטיקה, אוצר מילים, מילים באנגלית'), 0.35],
          [tr('Practice by chapter, timing yourself', 'תרגול לפי פרקים, עם זמן'), 0.65],
          [tr('Full simulations each week and reviewing mistakes', 'סימולציות מלאות כל שבוע ולמידה מטעויות'), 0.9],
          [tr('Last week: rest, light review, logistics', 'שבוע אחרון: מנוחה, חזרה קלה, סידורים'), 1]
        ];
        const now = new Date();
        if (T < now) { out.append(note(tr('That date has passed. Pick your next test date — registration is on the NITE site.', 'התאריך הזה כבר עבר. אפשר לבחור את מועד המבחן הבא — ההרשמה באתר מאל"ו.'))); return; }
        // turn the stage weights into real dates between today and the test (first stage: the first week)
        const span = T - now, fmtD = x => x.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', year: 'numeric'});
        const byDate = (f, idx) => idx === 0 ? new Date(Math.min(now.getTime() + 7 * 864e5, T.getTime())) : idx === plan.length - 1 ? T : new Date(now.getTime() + span * f);
        const short = weeks < 6;
        out.append(section(tr(weeks + ' weeks to the test', weeks + ' שבועות עד המבחן'),
          short ? h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + tr('That\'s a short runway. Focus on full simulations and your weakest chapter — or consider the next test date.', 'זה זמן קצר. כדאי להתמקד בסימולציות מלאות ובפרק החלש — או לשקול את המועד הבא.')) : null,
          h('ol', {class: 'plus-list'}, plan.map(([t, f], idx) => h('li', {}, t, h('small', {class: 'plus-muted'}, ' · ' + (idx === plan.length - 1 ? tr('test day ', 'יום המבחן ') : tr('by ', 'עד ')) + fmtD(byDate(f, idx)))))),
          note(tr('Many people prepare about 2–4 months. Psychometric prep can be paid from the deposit.', 'הרבה מתכוננים בערך 2–4 חודשים. אפשר לממן הכנה לפסיכומטרי מהפיקדון.')),
          h('div', {class: 'plus-row'}, btn(tr('Plan + test date to calendar', 'התוכנית ותאריך המבחן ליומן'), () => download('momentum-psychometric.ics', 'text/calendar', ics(plan.slice(0, -1).map(([t, f], idx) => ({id: 'psy-' + idx, date: byDate(f, idx), title: tr('Psychometric prep: ', 'הכנה לפסיכומטרי: ') + t, text: tr('Stage ' + (idx + 1) + ' of your plan', 'שלב ' + (idx + 1) + ' בתוכנית שלך')}))
              .concat([{id: 'psy', date: T, title: tr('Psychometric test', 'מבחן פסיכומטרי'), text: tr('Good luck', 'בהצלחה')}]))), 'plus-btn primary'),
            btn(tr('Deposit planner', 'מתכנן פיקדון'), () => { P.depositGoal = 'studies'; store(); showPage('deposit'); }, 'plus-link'))));
      };
      input.addEventListener('change', () => { P.psyDate = input.value; store(); paint(); });
      put(wrap, section(tr('Psychometric planner', 'מתכנן פסיכומטרי'), input, ext(tr('Test dates and registration (NITE)', 'מועדים והרשמה (מאל"ו)'), 'https://www.nite.org.il/')), out);
      paint();
      return wrap;
    }

    /* Interview practice */
    function interview() {
      const Qs = [tr('Tell me about yourself.', 'ספר/י לי על עצמך.'), tr('What did you do in the army, and what did you learn?', 'מה עשית בצבא ומה למדת?'), tr('Tell me about a difficult situation and how you handled it.', 'ספר/י על מצב קשה ואיך התמודדת.'),
        tr('Why this job?', 'למה העבודה הזאת?'), tr('Where do you see yourself in a year?', gword('איפה אתה רואה את עצמך בעוד שנה?', 'איפה את רואה את עצמך בעוד שנה?', 'איפה היית רוצה להיות בעוד שנה?'))];
      let i = 0;
      const q = h('p', {class: 'plus-interview-q'});
      const ta = h('textarea', {class: 'plus-letter', rows: '5', 'aria-label': tr('Your answer', 'התשובה שלך')});
      const paint = () => { q.textContent = (i + 1) + '/' + Qs.length + ', ' + Qs[i]; ta.value = ''; };
      paint();
      return h('div', {}, section(tr('Practice an interview', 'תרגול ראיון עבודה'),
        note(tr('Answer in writing or out loud. Then the Companion can give feedback (sent only after your approval).', 'עונים בכתב או בקול. אחר כך המלווה יכול לתת משוב (נשלח רק אחרי אישור).')),
        q, ta, h('div', {class: 'plus-row'},
          P.infoOnly ? null : btn(tr('Get feedback', 'לקבל משוב'), () => { const a = ta.value.trim(); if (!a) { ta.focus({preventScroll: true}); return; } openTopic('applications', tr('Job interview practice. Question: "', 'תרגול ראיון עבודה. השאלה: "') + Qs[i] + tr('". My answer: "', '". התשובה שלי: "') + a + tr('". Give short, kind feedback and one improved version.', '". תן משוב קצר ועדין וגרסה משופרת אחת.')); }, 'plus-btn primary'),
          btn(tr('Next question', 'שאלה הבאה'), () => { i = (i + 1) % Qs.length; paint(); }, 'plus-btn'),
          btn(tr('Tips', 'טיפים'), () => showPage('interview'), 'plus-link'))));
    }

    /* Steps from My Journey → phone calendar */
    function journeyToCalendar() {
      let J = null; try { J = window.MomentumJourney ? window.MomentumJourney.read() : null; } catch (_) {}
      const acts = (J ? J.actions || [] : []).filter(a => a.status !== 'done' && /^\d{4}-\d{2}-\d{2}/.test(a.dueDate || ''));
      if (!acts.length) { toast(tr('No open steps with a date yet.', 'עדיין אין צעדים פתוחים עם תאריך.')); return; }
      download('momentum-my-steps.ics', 'text/calendar', ics(acts.map((a, k) => { const [y, m, d] = a.dueDate.slice(0, 10).split('-').map(Number); return {id: 'step' + k, date: new Date(y, m - 1, d), title: a.title, text: a.notes || ''}; })));
    }

    /* ================= OFFICIAL LINKS HUB ================= */
    function linksHub() {
      const OL = (KB && KB.data && KB.data.official_links) || {};
      const row = (ill, title, sub, href, tel) => (!href && !tel) ? null : h('a', Object.assign({class: 'lh-row', href: tel ? (window.TCSupport ? window.TCSupport.href(tel) : 'tel:' + tel.replace(/[^\d*#+]/g, '')) : href, target: tel ? undefined : '_blank', rel: tel ? undefined : 'noopener noreferrer'}, tel ? {'data-no-track': ''} : {}),
        illu(ill, 36), h('span', {class: 'lh-t'}, h('b', {}, title), h('small', {}, sub)), h('span', {class: 'lh-go', 'aria-hidden': 'true'}, tel ? h('bdi', {dir: 'ltr'}, tel) : '↗'));
      const group = (title, ...rows) => h('section', {class: 'lh-group'}, h('h2', {}, title), h('div', {class: 'lh-list'}, ...rows.filter(Boolean)));
      return h('div', {class: 'lh'},
        note(tr('Only official sites and verified numbers. Bookmark this page, it is the shortest way to the right place.', 'רק אתרים רשמיים ומספרים שנבדקו. כדאי לשמור את הדף, זו הדרך הקצרה למקום הנכון.')),
        group(tr('Rights and money', 'זכויות וכסף'),
          row('wallet', tr('Personal area, Division for Discharged Soldiers', 'האזור האישי, האגף לחיילים משוחררים'), tr('Grant, deposit, requests', 'מענק, פיקדון, בקשות'), OL.personal_area || HACHVANA),
          row('shield', tr('National Insurance (Bituach Leumi)', 'ביטוח לאומי'), tr('Exemption, unemployment, preferred work', 'פטור, אבטלה, עבודה מועדפת'), OL.bituach_leumi),
          row('briefcase', tr('Preferred work grant, official page', 'מענק עבודה מועדפת, העמוד הרשמי'), tr('Conditions and list of jobs', 'תנאים ורשימת עבודות'), OL.preferred_work),
          row('percent', tr('Israel Tax Authority', 'רשות המסים'), tr('Tax points and refunds', 'נקודות זיכוי והחזרי מס'), OL.taxes),
          row('bus', tr('Free public transport', 'נסיעות חינם בתחבורה ציבורית'), tr('How to update Rav-Kav', 'איך מעדכנים רב-קו'), OL.transport)),
        group(tr('Studies and work', 'לימודים ועבודה'),
          row('cap', tr('Mimadim, study funding', 'ממדים ללימודים'), tr('Eligibility and registration', 'זכאות והרשמה'), OL.mimadim),
          row('pencil', tr('Psychometric test, NITE', 'מבחן פסיכומטרי, מאל"ו'), tr('Dates and registration', 'מועדים והרשמה'), 'https://www.nite.org.il/'),
          row('compass', tr('Career assessment and guidance', 'אבחון תעסוקתי והכוונה'), tr('Through the Division (subsidised)', 'דרך האגף (בהשתתפות)'), OL.agaf_keren || HACHVANA),
          row('users', tr('Youth centres, map and list', 'מרכזי צעירים, מפה ורשימה'), tr('Free guidance near you (Kol Zchut)', 'ליווי חינם ליד הבית (כל זכות)'), 'https://www.kolzchut.org.il/he/%D7%9E%D7%A8%D7%9B%D7%96%D7%99_%D7%A6%D7%A2%D7%99%D7%A8%D7%99%D7%9D_%D7%91%D7%99%D7%A9%D7%A8%D7%90%D7%9C')),
        group(tr('Someone to talk to', 'מישהו לדבר איתו'),
          row('phone', tr('ERAN — emotional first aid', 'ער"ן, עזרה ראשונה נפשית'), tr('Free, anonymous, 24/7', 'חינם, אנונימי, 24/7'), null, '1201'),
          row('heart', tr('NATAL — trauma helpline', 'נט"ל, קו סיוע לטראומה'), tr('For soldiers and their families · also 1-800-363-363', 'לחיילים ולבני המשפחה · מספר נוסף: 1-800-363-363'), null, '*3362'),
          row('shield', tr('"Nefesh Achat", support line for veterans', '"נפש אחת", קו תמיכה ללוחמים ומשוחררים'), tr('24/7, Defense Ministry with NATAL', '24/7, משרד הביטחון בשיתוף נט"ל'), null, '*8944'),
          row('lifebuoy', tr('Rehabilitation Division, Ministry of Defense', 'אגף השיקום, משרד הביטחון'), tr('Recognition request, incl. the fast track for post-trauma', 'בקשת הכרה, כולל המסלול המהיר למתמודדים עם פוסט-טראומה'), 'https://shikum.mod.gov.il/recognition/request/fast'),
          row('users', tr('"Amit" programme, Ministry of Defence', 'תוכנית "עמית", משרד הביטחון'), tr('Support for those who served in the war, via the Division', 'תמיכה למי ששירת במלחמה, דרך האגף'), OL.agaf_keren || HACHVANA)),
        verify());
    }

    /* ================= TOOLS HUB ================= */
    /* Income-tax estimator — 2026 monthly brackets + credit points. INCOME TAX ONLY
       (not National Insurance, health or pension), so it's accurate for what it shows. */
    const TAX_BRACKETS_2026 = [[7010, 0.10], [10060, 0.14], [19000, 0.20], [25100, 0.31], [46690, 0.35], [60130, 0.47], [Infinity, 0.50]];
    const POINT_VALUE_2026 = 242; // ₪/month, frozen 2026
    function incomeTax2026(gross) {
      let tax = 0, prev = 0;
      for (const [cap, rate] of TAX_BRACKETS_2026) { if (gross <= prev) break; tax += (Math.min(gross, cap) - prev) * rate; prev = cap; }
      return tax;
    }
    function taxcalc() {
      const wrap = h('div');
      // resident points (2.25; women +0.5) PLUS discharge points (1–2, for 36 months from discharge) — they add up
      const base = P.gender === 'f' ? 2.75 : 2.25;
      let extra = 0, extraNote = '', missingService = false;
      try {
        // the questionnaire profile is the source; the older Home fields are the fallback (brief P0-6 / P1-19)
        let dv = null; try { dv = window.TCProfile && window.TCProfile.derived(); } catch (_) {}
        const e = (dv && dv.estimate) || (profileEstimate());
        missingService = !e;
        const D = /^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null;
        const within = D ? new Date() < addMonths(D, 36) : true; // unknown date: assume recent (that's who uses this)
        if (e && e.points && within) extra = Math.max(e.points[0], e.points[1]);
        if (extra && !D) extraNote = tr(' (assuming you were discharged in the last 3 years)', ' (בהנחה שהשחרור היה ב-3 השנים האחרונות)');
      } catch (_) {}
      const points = base + extra;
      const pointsWhy = h('div', {},
        h('p', {class: 'plus-muted'}, tr('Resident: ' + base + (P.gender ? '' : ' (2.75 for women)') + (extra ? ' + discharge: ' + extra : '') + ' = ' + points, gword('תושב: ', 'תושבת: ', 'תושב/ת: ') + base + (P.gender ? '' : ' (לאישה 2.75)') + (extra ? ' + שחרור: ' + extra : '') + ' = ' + points) + extraNote),
        missingService ? h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + tr('Service details are missing, so the discharged-soldier credit points (1–2) are not added yet.', 'חסרים פרטי שירות, ולכן נקודות הזיכוי של חייל/ת משוחרר/ת (1–2) עוד לא נוספו.'), ' ',
          btn(tr('Add service details', 'להוסיף פרטי שירות'), () => showPage('total'), 'plus-link')) : null);
      const salaryIn = h('input', {type: 'number', inputmode: 'numeric', min: '0', step: '100', placeholder: tr('e.g. 9000', 'למשל 9000'), 'aria-label': tr('Monthly gross salary', 'שכר ברוטו חודשי'), value: P.taxGross || ''});
      const ptsIn = h('input', {type: 'number', inputmode: 'decimal', min: '0', step: '0.25', 'aria-label': tr('Credit points', 'נקודות זיכוי'), value: String(points)});
      const out = h('div', {'aria-live': 'polite'});
      const paint = () => {
        const gRaw = Number(salaryIn.value), pRaw = Number(ptsIn.value);
        if (salaryIn.value !== '' && (!isFinite(gRaw) || gRaw < 0)) { out.replaceChildren(note(tr('A salary cannot be negative.', 'שכר לא יכול להיות שלילי.'))); return; }
        if (gRaw > 1000000) { out.replaceChildren(note(tr('That is above what this estimate covers (up to 1,000,000 ₪ a month).', 'הסכום גבוה ממה שההערכה מכסה (עד 1,000,000 ₪ בחודש).'))); return; }
        if (ptsIn.value !== '' && (!isFinite(pRaw) || pRaw < 0 || pRaw > 20)) { out.replaceChildren(note(tr('Credit points are between 0 and 20.', 'נקודות זיכוי הן בין 0 ל-20.'))); return; }
        const g = Math.max(0, gRaw || 0), p = Math.max(0, pRaw || 0);
        if (!g) { out.replaceChildren(note(tr('Enter a gross monthly salary to estimate income tax.', 'להזין שכר ברוטו חודשי כדי להעריך את מס ההכנסה.'))); return; }
        const raw = incomeTax2026(g), credit = p * POINT_VALUE_2026, tax = Math.max(0, raw - credit);
        out.replaceChildren(
          h('div', {class: 'plus-stats'},
            h('div', {}, h('strong', {}, money(Math.round(tax))), h('small', {}, tr('income tax / month', 'מס הכנסה / חודש'))),
            h('div', {}, h('strong', {}, money(Math.round(credit))), h('small', {}, tr('credit points save', 'נקודות הזיכוי חוסכות'))),
            h('div', {}, h('strong', {}, money(Math.round(g - tax))), h('small', {}, tr('after income tax', 'אחרי מס הכנסה')))),
          h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + tr('Income tax only — this is NOT your full net. It does not include National Insurance, health tax or pension. For full net use an official calculator.', 'מס הכנסה בלבד — זה לא הנטו המלא שלך. לא כולל ביטוח לאומי, מס בריאות ופנסיה. לנטו מלא אפשר להשתמש במחשבון רשמי.')),
          tax === 0 ? h('p', {class: 'plus-muted'}, tr('At this salary your credit points cover the income tax, so no income tax is due.', 'בשכר הזה נקודות הזיכוי מכסות את המס, כך שלא חל מס הכנסה.')) : null,
          // what the discharge points are actually worth at this salary (they can't save more than the tax itself)
          (() => {
            if (!extra) return null;
            const withoutExtra = Math.max(0, raw - Math.max(0, p - extra) * POINT_VALUE_2026);
            const saved = Math.round(withoutExtra - tax);
            if (saved <= 0) return null;
            return h('p', {class: 'plus-card plus-soft'}, h('b', {}, tr('Your discharge points save you ' + money(saved) + ' a month', 'נקודות השחרור חוסכות לך ' + money(saved) + ' בחודש')),
              ' ' + tr('(about ' + money(saved * 36) + ' over 3 years) — only if you ask for them on form 101.', '(בערך ' + money(saved * 36) + ' על פני 3 שנים) — רק אם מבקשים אותן בטופס 101.'));
          })());
      };
      salaryIn.addEventListener('input', () => { P.taxGross = salaryIn.value; try { store(); } catch (_) {} paint(); });
      ptsIn.addEventListener('input', paint);
      put(wrap, section(tr('Income-tax estimate (2026)', 'הערכת מס הכנסה (2026)'),
        note(tr('Discharged soldiers get extra credit points for 36 months — but only if you give form 101 at work. Each point lowers your tax.', 'למשוחררים יש נקודות זיכוי נוספות ל-36 חודשים — רק אם מוסרים טופס 101 בעבודה. כל נקודה מורידה מס.')),
        h('label', {class: 'plus-field'}, tr('Monthly gross salary (₪)', 'שכר ברוטו חודשי (₪)'), salaryIn),
        h('label', {class: 'plus-field'}, tr('Your credit points', 'נקודות הזיכוי שלך'), ptsIn), pointsWhy,
        out,
        h('div', {class: 'plus-row'}, ext(tr('Full net calculator (Kol Zchut)', 'מחשבון נטו מלא (כל זכות)'), 'https://www.kolzchut.org.il/he/%D7%9E%D7%97%D7%A9%D7%91%D7%95%D7%9F_%D7%A9%D7%9B%D7%A8_%D7%A0%D7%98%D7%95'),
          P.infoOnly ? null : btn(tr('Check my payslip', 'לבדוק את התלוש'), () => showPage('payslip'), 'plus-link'))));
      paint();
      return wrap;
    }
    /* One entry per family (testers, Dec 2026): 25 overlapping tools became one clear list. Related screens
       (grant / deposit / budget, payslip / tax, simulator / tips, field / no direction, dates / my month, fits / total)
       open together with a switch on top, and the backup and phone app moved to Settings. */
    const GROUPS = () => [
      [tr('Money and dates', 'כסף ומועדים'), [
        ['matches', 'bag', tr('What I\'m entitled to and what fits me', 'מה מגיע לי ומה מתאים לי'), tr('Benefits, courses, and the total', 'הטבות, קורסים והסכום הכולל')],
        ['grantplan', 'gift', tr('Plan the money', 'לתכנן את הכסף'), tr('Grant, deposit and a monthly budget', 'מענק, פיקדון ותקציב חודשי')],
        ['payslip', 'wallet', tr('Payslip and tax', 'תלוש ומס'), tr('Line by line, and your tax points', 'שורה אחרי שורה, ונקודות הזיכוי')],
        ['deadlines', 'calendar', tr('My dates', 'המועדים שלי'), tr('Your dates and your month', 'המועדים שלך והחודש שלך')]]],
      [tr('Arrangements and bureaucracy', 'סידורים ובירוקרטיה'), [
        ['guide', 'check', tr('Discharge guide', 'מדריך השחרור'), tr('Your list with dates, then step by step', 'הרשימה שלך עם מועדים, ואז צעד אחרי צעד')],
        ['contacts', 'person', tr('Phone numbers & places', 'טלפונים ומקומות'), tr('Call, save, navigate', 'חיוג, שמירה, ניווט')],
        ['explain', 'help', tr('Explain a letter', 'הסבר למכתב רשמי'), tr('Paste it, get plain words', 'מדביקים ומקבלים הסבר פשוט')],
        ['glossary', 'info', tr('Glossary & questions', 'מילון ושאלות נפוצות'), tr('Bureaucracy in plain words', 'בירוקרטיה במילים פשוטות')],
        ['links', 'linkic', tr('Official links', 'קישורים רשמיים'), tr('Every official site in one place', 'כל האתרים הרשמיים במקום אחד')]]],
      [tr('Work and studies', 'עבודה ולימודים'), [
        ['fieldquiz', 'compass', tr('Find a direction', 'למצוא כיוון'), tr('Which field fits, even with no direction yet', 'איזה תחום מתאים, גם בלי כיוון בכלל')],
        ['profile', 'award', tr('My strengths', 'החוזקות שלי'), tr('Profile and 12 skills from service', 'פרופיל ו-12 כישורים מהשירות')],
        ['cv', 'file', tr('Build my CV', 'בניית קורות חיים'), tr('Guided + clean PDF', 'מודרך + PDF נקי')],
        ['letters', 'send', tr('Ready letters', 'מכתבים מוכנים'), tr('Cover note, 106, thanks', 'מכתב מקדים, 106, תודה')],
        ['interviewsim', 'talk', tr('Interview practice', 'אימון לראיון'), tr('Simulator, questions and tips', 'סימולטור, שאלות וטיפים')],
        ['studypaths', 'bulb', tr('Compare study paths', 'השוואת מסלולי לימוד'), tr('Degree, practical engineering, course', 'תואר, הנדסאי, קורס')],
        ['scholarships', 'star', tr('Scholarships', 'מלגות'), tr('The ones that fit you first', 'קודם אלה שמתאימות לך')],
        ['psychometric', 'calendar', tr('Psychometric planner', 'מתכנן פסיכומטרי'), tr('Countdown + weekly plan', 'ספירה לאחור + תוכנית')]]],
      [tr('Home and life', 'בית וחיים עצמאיים'), [
        ['apartment', 'home', tr('First apartment', 'דירה ראשונה'), tr('Contract, guarantees, moving in', 'חוזה, ערבויות, כניסה')],
        ['insurance', 'bookmark', tr('Insurance', 'ביטוחים'), tr('What you really need', 'מה באמת צריך')]]]
    ];
    // older ids (from goals and the strengths profile) point to their family's single entry
    const TOOL_ALIAS = {total: 'matches', taxcalc: 'payslip', deposit: 'grantplan', budgetplan: 'grantplan', interviewprep: 'interviewsim', lost: 'fieldquiz', summary: 'deadlines', afterlist: 'guide'};
    const TOOL_ICON = {guide: 'listcheck', profile: 'award', matches: 'bag', interviewsim: 'talk', deadlines: 'calendar', deposit: 'piggy', grantplan: 'banknote', payslip: 'handcoins', total: 'bag', taxcalc: 'percent', budgetplan: 'wallet', backup: 'lock', explain: 'help', letters: 'send', cv: 'briefcase', afterlist: 'listcheck', contacts: 'phone', glossary: 'book', fieldquiz: 'compass', studypaths: 'cap', scholarships: 'award', psychometric: 'bulb', interviewprep: 'talk', apartment: 'building', insurance: 'shield', summary: 'flag', lost: 'heart', install: 'logo', links: 'linkic', start: 'map', prefcheck: 'briefcase', missing: 'listcheck', weekly: 'calendar', coach: 'talk', action: 'flag'};
    const TOOL_ILLU = {links: 'link', budgetplan: 'wallet', backup: 'shield', interviewsim: 'talk', cv: 'pen', deadlines: 'calendar', deposit: 'piggy', grantplan: 'banknote', payslip: 'receipt', taxcalc: 'calc', total: 'calc', afterlist: 'checklist', contacts: 'phone', explain: 'letter', glossary: 'book', letters: 'letter', fieldquiz: 'compass', studypaths: 'signpost', scholarships: 'cap', psychometric: 'pencil', interviewprep: 'talk', apartment: 'house', insurance: 'shield', summary: 'flag', lost: 'heart', install: 'phonecheck'};
    const illu = (name, size, cls) => { const sp = h('span', {class: 'plus-illu ' + (cls || ''), 'aria-hidden': 'true'}); sp.innerHTML = window.MomentumIllu ? window.MomentumIllu(name, size) : ''; return sp; };
    function tools() {
      const wrap = h('div');
      // goal-driven recommendations first (synced from the questionnaire), then strengths-based.
      const GOAL_TOOLS = {study: ['scholarships', 'fieldquiz', 'studypaths', 'psychometric'], bagrut_psy: ['psychometric', 'studypaths'], job: ['cv', 'interviewsim', 'payslip'], fast_money: ['total', 'deadlines', 'payslip'], big_trip: ['grantplan', 'budgetplan'], business: ['deposit', 'budgetplan'], driving: ['deposit'], own_place: ['apartment', 'budgetplan'], money_order: ['budgetplan', 'total'], marriage: ['deposit', 'grantplan'], rest: ['lost', 'contacts'], unsure: ['fieldquiz', 'lost']};
      let goalTools = [], hasGoals = false;
      try { const gp = window.TCProfile && window.TCProfile.get(); const gs = gp && gp.goals && gp.goals.selected || []; hasGoals = gs.length > 0; const lists = gs.map(g => (GOAL_TOOLS[g] || []).slice()); for (let r = 0; r < 4; r++) lists.forEach(L => { if (L[r]) goalTools.push(L[r]); }); /* interleave: each goal's best tool first */ } catch (_) {}
      const rec = window.MomentumProfile ? window.MomentumProfile.recommendedTools().filter(id => TOOL_ILLU[id] || id === 'cv' || id === 'interviewsim') : [];
      const allItems = GROUPS().flatMap(g => g[1]).filter(([id]) => PAGES[id]);
      const mergedIds = [...new Set([...goalTools, ...rec].map(id => TOOL_ALIAS[id] || id))];
      const recItems = mergedIds.map(id => allItems.find(x => x[0] === id)).filter(Boolean).slice(0, 4);
      if (recItems.length) wrap.append(h('section', {class: 'plus-tools-group plus-tools-rec'}, h('h2', {}, icon('star', 'plus-ico-dot'), tr('Recommended for you', 'מומלץ בשבילך'), h('small', {class: 'plus-rec-why'}, hasGoals ? tr('Based on your goals', 'לפי המטרות שלך') : tr('Based on your strengths profile', 'לפי פרופיל החוזקות שלך'))),
        h('div', {class: 'plus-tools-grid'}, recItems.map(([id, ic, name, why]) => h('button', {type: 'button', class: 'plus-tool plus-tool-rec', 'data-tool': id, onclick: () => showPage(id)}, icon(TOOL_ICON[id] || 'star', 'plus-tool-ico plus-tool-quiet'), h('strong', {}, name), h('small', {}, why))))));
      // quick search across every tool (name + what it does)
      const tq = h('input', {type: 'search', placeholder: tr('Find a tool… (budget, tax, CV)', 'חיפוש כלי… (תקציב, מס, קורות חיים)'), 'aria-label': tr('Find a tool', 'חיפוש כלי')});
      const tres = h('div', {class: 'plus-tools-grid', 'aria-live': 'polite'});
      tq.addEventListener('input', () => {
        const w = tq.value.trim().toLowerCase();
        if (!w) { tres.replaceChildren(); wrap.classList.remove('is-searching'); return; }
        wrap.classList.add('is-searching');
        const hits = GROUPS().flatMap(g => g[1]).filter(([id]) => PAGES[id]).filter(([id, ic, name, why]) => (name + ' ' + why).toLowerCase().includes(w));
        tres.replaceChildren(...(hits.length ? hits.map(([id, ic, name, why]) => h('button', {type: 'button', class: 'plus-tool', onclick: () => showPage(id)}, icon(TOOL_ICON[id] || 'star', 'plus-tool-ico plus-tool-quiet'), h('b', {}, name), h('small', {}, why)))
          : [h('p', {class: 'plus-muted'}, tr('No tool by that name — try another word, or ask the Companion.', 'אין כלי בשם הזה — לנסות מילה אחרת, או לשאול את המלווה.'))]));
      });
      wrap.prepend(h('div', {class: 'plus-search plus-tools-search'}, tq), tres);
      GROUPS().forEach(([title, items], gi) => {
        const topic = ['money', 'tasks', 'study', 'home'][gi] || 'tasks';
        const grid = h('div', {class: 'plus-tools-grid'});
        // a tool already shown under "Recommended for you" is not repeated in its category
        const recIds = recItems.map(x => x[0]);
        const shown = items.filter(([id]) => PAGES[id] && !recIds.includes(id));
        if (!shown.length) return;
        shown.forEach(([id, ic, name, why]) => grid.append(h('button', {type: 'button', class: 'plus-tool', 'data-tool': id, onclick: () => showPage(id)}, icon(TOOL_ICON[id] || ic, 'plus-tool-ico plus-tool-quiet'), h('strong', {}, name), h('small', {}, why))));
        wrap.append(h('section', {class: 'plus-tools-group'}, h('h2', {}, icon(['calc', 'listcheck', 'cap', 'building'][gi] || 'info', 'plus-ico-dot topic-' + topic), title), grid));
      });
      return wrap;
    }

    try { window.MomentumDeadlineItems = deadlineItems; } catch (_) {}
    try { window.MomentumTodoStats = () => { const L = myTodo(); return {done: L.filter(t => (P.afterChecks || []).includes(t[0])).length, total: L.length}; }; } catch (_) {}
    try { window.MomentumTodoLeft = () => { const L = myTodo(); return L.filter(t => !(P.afterChecks || []).includes(t[0])).length; }; } catch (_) {}
    try { window.MomentumGuidedEmbed = o => guided(o); } catch (_) {}
    // Home's "Your next steps": the same plan the tree builds, from the saved answers (no drawing, nothing sent)
    try { window.MomentumPlanCards = () => { try { return guided({headless: true}) || []; } catch (_) { return []; } }; } catch (_) {}
    /* for the home "For you now" card: scholarships the engine marks as fitting (how many, and which close soon) */
    try {
      window.MomentumSchFit = (maxDays) => SCH().filter(s => s.elig).map(s => { const ev = EV(s), e = schEnd(s.when); return {name: s.name, url: s.url || '', st: ev ? ev.status : 'check', score: ev ? ev.score : 0, days: e ? Math.ceil((e - new Date()) / 864e5) : null}; })
        .filter(x => x.st === 'fit').map(x => Object.assign(x, {soon: x.days != null && x.days >= 0 && x.days <= (maxDays || 30)}));
      window.MomentumNoteText = notes => noteText(notes);
    } catch (_) {}
    /* scholarships whose window closes soon (for the home tip) — soonest first */
    try { window.MomentumSchClosing = (maxDays) => SCH().map(x => { const e = schEnd(x.when); return e ? {name: x.name, days: Math.ceil((e - new Date()) / 864e5)} : null; })
      .filter(x => x && x.days >= 0 && x.days <= (maxDays || 30)).sort((a, b) => a.days - b.days); } catch (_) {} /* E6: let the pre-discharge card reuse the real deadline list */
    return {
      pages: {tools, deadlines, matches, guided, deposit: depositPlanner, grantplan: grantPlanner, budgetplan: budgetPlanner, taxcalc, afterlist: checklistPage, contacts, scholarships, payslip, glossary,
        total, psychometric, interviewprep: interview, links: linksHub, apartment, insurance, letters, explain: explainLetter, fieldquiz: fieldQuiz, studypaths: studyPaths, lost: lostDirection, summary, install},
      heads: {
        tools: {icon: 'bulb', title: ['My tools', 'הכלים שלי']}, deadlines: {icon: 'calendar', title: ['My dates', 'המועדים שלי']},
        matches: {icon: 'bag', title: ['What fits me', 'מה מתאים לי']},
        guided: {icon: 'compass', title: ['Personal guidance', 'הכוונה אישית']},
        deposit: {icon: 'coins', title: ['Deposit planner', 'מתכנן פיקדון']}, grantplan: {icon: 'gift', title: ['Grant planner', 'מתכנן מענק']}, budgetplan: {icon: 'calc', title: ['Monthly budget', 'תקציב חודשי']},
        afterlist: {icon: 'check', title: ['After-discharge list', 'רשימה אחרי השחרור']}, contacts: {icon: 'person', title: ['Phone numbers & places', 'טלפונים ומקומות']},
        scholarships: {icon: 'compass', title: ['Scholarships', 'מלגות']}, payslip: {icon: 'wallet', title: ['My payslip', 'התלוש שלי']},
        glossary: {icon: 'info', title: ['Glossary & questions', 'מילון ושאלות']},
        taxcalc: {icon: 'calc', title: ['Income-tax estimate', 'הערכת מס הכנסה']},
        total: {icon: 'bag', title: ['Everything I may get', 'כל מה שאולי מגיע לי']}, psychometric: {icon: 'calendar', title: ['Psychometric planner', 'מתכנן פסיכומטרי']}, interviewprep: {icon: 'talk', title: ['Interview practice', 'תרגול ראיון']}, links: {icon: 'linkic', title: ['Official links', 'קישורים רשמיים']},
        apartment: {icon: 'home', title: ['First apartment', 'דירה ראשונה']}, insurance: {icon: 'bookmark', title: ['Insurance', 'ביטוחים']},
        letters: {icon: 'send', title: ['Ready letters', 'מכתבים מוכנים']}, explain: {icon: 'help', title: ['Explain a letter', 'להסביר מכתב רשמי']},
        fieldquiz: {icon: 'compass', title: ['Which field fits me?', 'איזה תחום מתאים לי?']}, studypaths: {icon: 'bulb', title: ['Compare study paths', 'השוואת מסלולי לימוד']},
        lost: {icon: 'heart', title: ['Lost direction', 'איבדתי כיוון']}, summary: {icon: 'history', title: ['My month', 'החודש שלי']}, install: {icon: 'logo', title: ['App on my phone', 'אפליקציה בטלפון']}
      },
      // Compact, verified data for the AI chat context — so the companion offers real scholarships/contacts instead of inventing them.
      // with sharing on, the same engine marks each row for this person: fits first (most relevant), then worth checking, then names only
      aiScholarships: personal => {
        const row = (s, tag) => '- ' + s.name + (tag ? ' [' + tag + ']' : '') + (s.who ? ' | ' + s.who : '') + (s.when ? ' | ' + s.when : '') + (s.url ? ' | ' + s.url : '');
        if (!personal || !window.TCBenefits) return SCH().map(s => row(s)).join('\n');
        // "never your town": rows that depend on where the soldier lives go out without a personal status
        const LOC = ['periphery', 'region', 'localities', 'localityDependent'], locBound = el => !!el && (LOC.some(k => el[k]) || el.maybe === 'periphery45' || (el.anyOf || []).some(locBound));
        const ev = SCH().map((s, i) => { const r = s.elig && !locBound(s.elig) ? EV(s) : null; return {s, i, loc: !!(s.elig && locBound(s.elig)), st: r ? r.status : 'check', sc: r ? r.score : 0}; });
        const fit = ev.filter(x => !x.loc && x.st === 'fit').sort((a, b) => (b.sc - a.sc) || (a.i - b.i)), chk = ev.filter(x => !x.loc && x.st === 'check'), no = ev.filter(x => !x.loc && x.st === 'no'), loc = ev.filter(x => x.loc);
        return fit.map(x => row(x.s, 'fits by their details')).concat(chk.map(x => row(x.s, 'worth checking')), loc.map(x => row(x.s, 'depends on where they live'))).join('\n') +
          (no.length ? '\nNot eligible by their details (only if those details are right): ' + no.map(x => x.s.name).join('; ') : '');
      },
      aiContacts: () => CONTACTS.filter(c => c.tel).map(c => '- ' + c.name + ': ' + c.tel + (c.note ? ' (' + c.note + ')' : '')).join('\n')
    };
  };
})();

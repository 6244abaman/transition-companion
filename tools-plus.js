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
    /* A new question or a result opens from where it starts, right under the sticky header (owner, 3 Dec 2026:
       "after the questions the screen opens in the middle and I have to scroll"). `whole` = a result: the top of the screen. */
    function showFromTop(el, whole) {
      try {
        if (!el || !el.isConnected) return;
        let sc = el.parentElement; // the element's own scrolling box: the page sheet, or the window in the sign-up
        while (sc && sc !== document.body && sc !== document.documentElement) { const o = getComputedStyle(sc).overflowY; if ((o === 'auto' || o === 'scroll') && sc.scrollHeight > sc.clientHeight + 1) break; sc = sc.parentElement; }
        const win = !sc || sc === document.body || sc === document.documentElement; if (win) sc = document.scrollingElement || document.documentElement;
        const smooth = document.documentElement.getAttribute('data-motion') !== 'reduce' && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
        if (whole) { if (sc.scrollTop > 0) sc.scrollTo({top: 0, behavior: smooth ? 'smooth' : 'auto'}); return; }
        const head = el.closest('#plusPage') ? document.querySelector('#plusPage > .plus-head') : document.querySelector('.ob-tree-bar, .ob-bar');
        const hb = head ? head.getBoundingClientRect().bottom : (win ? 0 : sc.getBoundingClientRect().top);
        const r = el.getBoundingClientRect(), vh = window.innerHeight || 700;
        if (r.top >= hb - 2 && r.top <= vh * 0.55) return; // already comfortably in view
        sc.scrollTo({top: Math.max(0, sc.scrollTop + r.top - hb - 10), behavior: smooth ? 'smooth' : 'auto'});
      } catch (_) {}
    }
    const R = () => (KB && KB.data && KB.data.rights_and_benefits) || {};
    const HACHVANA = 'https://www.hachvana.mod.gov.il/';
    // a link from the data is a real web address or nothing (scan, 2 Dec 2026: "www.…" without https, or an address instead of a site)
    const webUrl = u => { u = String(u || '').trim(); if (/^https?:\/\//i.test(u)) return u; if (/^www\.[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u)) return 'https://' + u; return ''; };
    const ext = (label, url) => !webUrl(url) ? null : h('a', {class: 'plus-link', href: webUrl(url), target: '_blank', rel: 'noopener'}, label + ' ↗');
    const note = text => h('p', {class: 'plus-muted'}, text);
    const verify = () => note(tr('General information, checked November 2026. Always confirm in your personal area or on the official site.',
      'מידע כללי, נבדק בנובמבר 2026. תמיד לאמת באזור האישי או באתר הרשמי.'));

    /* ---------- the premium tool kit (owner, 3 Dec 2026: "every tool at the highest level, the tool itself and its design") ----------
       One language for every tool: your own answer first, on the night panel that My Path uses, then calm white cards;
       facts drawn only from your own numbers; the Companion and "save as a step" one tap away. */
    const txHero = o => h('section', {class: 'tx-hero' + (o.tone ? ' is-' + o.tone : ''), 'aria-live': o.live ? 'polite' : null},
      h('div', {class: 'tx-hero-top'}, o.icon ? h('span', {class: 'tx-hero-ico', 'aria-hidden': 'true'}, icon(o.icon)) : null, h('p', {class: 'tx-hero-label'}, o.label), o.corner || null),
      o.big != null ? h('p', {class: 'tx-hero-big'}, h('strong', {}, o.big), o.unit ? h('span', {}, o.unit) : null) : null,
      o.title ? h('h2', {class: 'tx-hero-title'}, o.title) : null,
      o.sub ? h('p', {class: 'tx-hero-sub'}, o.sub) : null,
      o.bar != null ? h('div', {class: 'tx-hero-bar', role: 'img', 'aria-label': o.barLabel || ''}, h('i', {style: 'width:' + Math.round(Math.max(0, Math.min(1, o.bar)) * 100) + '%'})) : null,
      o.stats && o.stats.length ? h('div', {class: 'tx-hero-stats'}, o.stats.map(([l, v]) => h('span', {}, h('small', {}, l), h('b', {}, v)))) : null,
      o.actions && o.actions.length ? h('div', {class: 'tx-hero-acts'}, ...o.actions) : null);
    const txCard = (title, ico, ...kids) => h('section', {class: 'tx-card'}, h('header', {class: 'tx-card-h'}, ico ? h('span', {class: 'tx-card-ico', 'aria-hidden': 'true'}, icon(ico)) : null, h('h3', {}, title)), ...kids);
    const txAsk = (topic, q, label) => P.infoOnly ? null : h('button', {type: 'button', class: 'tx-ask', onclick: () => openTopic(topic, q)}, icon('talk', 'tx-ask-ico'), h('span', {}, label || tr('Ask the Companion about this', 'לשאול את המלווה על זה')));
    const txField = (label, input, hint) => h('label', {class: 'tx-field'}, h('span', {class: 'tx-field-l'}, label), input, hint ? h('small', {}, hint) : null);
    const txNum = (value, label, opts) => h('input', Object.assign({type: 'number', inputmode: 'decimal', min: '0', class: 'tx-input', value: value == null ? '' : value, 'aria-label': label}, opts || {}));
    const txVerdict = (tone, title, ...kids) => h('div', {class: 'tx-verdict is-' + tone, role: tone === 'warn' ? 'alert' : null}, h('span', {class: 'tx-verdict-ico', 'aria-hidden': 'true'}, icon(tone === 'warn' ? 'warn' : tone === 'ok' ? 'check' : 'info')), h('div', {}, h('b', {}, title), ...kids));

    /* ---------- share (WhatsApp / phone share sheet) ---------- */
    function share(title, text) {
      if (navigator.share) { navigator.share({title, text}).catch(() => {}); return; }
      window.open('https://wa.me/?text=' + encodeURIComponent(title + '\n\n' + text), '_blank', 'noopener');
    }
    // a small share pill (owner, 3 Dec 2026: "too many big buttons"); the phone's share sheet offers WhatsApp and the rest
    const shareBtn = (title, textFn) => btn(tr('Share', 'שיתוף'), () => share(title, textFn()), 'mp-act mp-share');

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
        lines.push('BEGIN:VEVENT', 'UID:momentum-' + (e.id ? String(e.id).replace(/[^\w.-]/g, '') + '-' + ymd(e.date) : ymd(e.date) + '-' + i) + '@companion', 'DTSTAMP:' + stamp,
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
        {id: 'deposit-open', date: addDays(D, 14), title: tr('Personal deposit opens', 'הפיקדון האישי נפתח לשימוש'), text: tr('From about day 14 you can request deposit money for approved uses in the personal area.', 'מהיום ה-14 אפשר לבקש כסף מהפיקדון למטרות מאושרות, דרך האזור האישי.'), url: 'https://www.hachvana.mod.gov.il/GrantAndDeposit/Pages/default.aspx'},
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
      try { const M = window.TCProfile; if (M && M.derived) { const d = M.derived(); if (d && d.mode === 'pre') isPre = true; /* still serving without an expected date: the date typed here is the expected one (5 Dec 2026: it used to vanish) */ if (d && d.mode === 'pre' && d.baseDate) { preExpected = /^\d{4}-\d{2}$/.test(d.baseDate) ? d.baseDate + '-01' : (/^\d{4}-\d{2}-\d{2}$/.test(d.baseDate) ? d.baseDate : ''); } } } catch (_) {}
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
        // the calendar and share actions: small, together, after the dates (owner, 3 Dec 2026: "too many big buttons at the top")
        const dlActions = h('div', {class: 'mp-actions', role: 'group', 'aria-label': tr('Save or share', 'לשמור או לשתף')},
          h('span', {class: 'mp-actions-h'}, tr('Save or share:', 'לשמור או לשתף:')),
          btn(tr('Dates to my calendar', 'המועדים ליומן'), () => download('momentum-dates.ics', 'text/calendar', ics(items.filter(i => i.date >= now))), 'mp-act is-main'),
          btn(tr('+ goals and steps too', '+ גם מטרות וצעדים'), allToCalendar, 'mp-act'),
          shareBtn(tr('My dates after discharge', 'המועדים שלי אחרי השחרור'), () => items.map(i => fmtDate(i.date) + ', ' + i.title).join('\n')));

        const daysTo = x => Math.round((x - now) / 864e5);
        const soon = items.filter(i => i.date >= now && daysTo(i.date) <= 30);
        // the next date, large: how many days are left, what it is, and one tap to the calendar or to "handled"
        // (owner, 3 Dec 2026: "every tool at the highest level"); every date can now be marked handled, not only the passed ones
        const DONE = Array.isArray(P.dlDone) ? P.dlDone : [];
        const isDone = i => DONE.includes(i.id);
        const toggleDone = i => { P.dlDone = Array.isArray(P.dlDone) ? P.dlDone : []; const k = P.dlDone.indexOf(i.id); if (k >= 0) P.dlDone.splice(k, 1); else P.dlDone.push(i.id); store(); paint(); };
        const open = items.filter(i => i.date >= now && !isDone(i)), nx = open[0] || null, handled = items.filter(isDone).length;
        if (nx) {
          const dn = daysTo(nx.date);
          out.append(txHero({icon: 'calendar', label: tr('Your next date', 'המועד הבא שלך'), tone: dn <= 30 ? 'warn' : '',
            big: dn === 0 ? tr('Today', 'היום') : String(dn), unit: dn === 0 ? '' : dn === 1 ? tr('day left', 'יום נשאר') : tr('days left', 'ימים נשארו'),
            title: nx.title, sub: fmtDate(nx.date) + (nx.text ? ' · ' + nx.text : ''),
            stats: [[tr('Handled', 'טיפלת'), handled + tr(' of ', ' מתוך ') + items.length], [tr('In 30 days', 'ב-30 יום'), String(soon.filter(i => !isDone(i)).length)], [tr('Still open', 'עוד פתוחים'), String(open.length)]],
            actions: [btn(tr('To my calendar', 'ליומן שלי'), () => download('momentum-' + nx.id + '.ics', 'text/calendar', ics([nx])), 'plus-btn'), btn(tr('Handled ✓', 'טיפלתי ✓'), () => toggleDone(nx), 'plus-btn')]}));
        } else if (items.length) out.append(txHero({icon: 'calendar', label: tr('Your dates', 'המועדים שלך'), title: tr('Nothing open ahead', 'אין מועד פתוח'), sub: tr('Every date ahead is handled. Well done.', 'כל המועדים הבאים טופלו. כל הכבוד.'), stats: [[tr('Handled', 'טיפלת'), handled + tr(' of ', ' מתוך ') + items.length]]}));
        // the five years after discharge on one line: where you are today, and every date on it (owner, 3 Dec 2026: graphs)
        try {
          const SPAN = 60, mOf = x => (x.getFullYear() - D.getFullYear()) * 12 + (x.getMonth() - D.getMonth()) + (x.getDate() - D.getDate()) / 30;
          const pos = x => Math.max(0, Math.min(100, mOf(x) / SPAN * 100)), nowPos = pos(now);
          const dots = items.filter(i => mOf(i.date) >= 0 && mOf(i.date) <= SPAN).map(i => h('i', {class: 'dl-axis-dot' + (i.date < now ? ' is-past' : '') + (i === next ? ' is-next' : ''), style: 'inset-inline-start:' + pos(i.date).toFixed(1) + '%', title: i.title}));
          const fill = h('i', {class: 'dl-axis-fill'});
          out.append(h('section', {class: 'dl-axis', 'aria-label': tr('The five years after discharge', 'חמש השנים אחרי השחרור')},
            h('div', {class: 'dl-axis-head'}, h('b', {}, tr('Five years after discharge', 'חמש השנים אחרי השחרור')), next ? h('small', {}, tr('Next: ', 'הבא: ') + next.title + ', ' + (daysTo(next.date) === 0 ? tr('today', 'היום') : tr('in ' + daysTo(next.date) + ' days', 'בעוד ' + daysTo(next.date) + ' ימים'))) : null),
            h('div', {class: 'dl-axis-line'}, fill, ...dots, h('span', {class: 'dl-axis-now', style: 'inset-inline-start:' + nowPos.toFixed(1) + '%'}, h('em', {}, tr('Today', 'היום')))),
            h('div', {class: 'dl-axis-ticks', 'aria-hidden': 'true'}, ...[[0, tr('Discharge', 'שחרור')], [12, tr('1 yr', 'שנה')], [24, tr('2 yrs', 'שנתיים')], [36, tr('3 yrs', '3 שנים')], [60, tr('5 yrs', '5 שנים')]].map(([m0, l]) => h('span', {style: 'inset-inline-start:' + (m0 / SPAN * 100) + '%'}, l)))));
          requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = nowPos.toFixed(1) + '%'; }));
        } catch (_) {}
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
          (past ? olPast : ol).append(h('li', {class: 'plus-tl-item' + (past ? ' is-past' : '') + (i === next ? ' is-next' : '') + (!past && dd <= 30 ? ' is-soon' : '') + (isDone(i) ? ' is-handled' : '')},
            h('span', {class: 'plus-tl-date'}, fmtDate(i.date) + when + (i === next ? tr(' · next', ' · הבא') : '') + (isDone(i) ? tr(' · handled ✓', ' · טופל ✓') : '')),
            // a ring that empties as the date comes closer: a full year away is a full ring (owner, 6 Dec 2026: "make it beautiful")
            !past ? h('span', {class: 'dl-ring' + (dd <= 30 ? ' is-soon' : ''), style: '--p:' + Math.max(3, Math.min(100, Math.round(dd / 365 * 100))), 'aria-hidden': 'true'}, h('b', {}, dd > 999 ? Math.round(dd / 365) : String(dd)), h('small', {}, dd > 999 ? tr('yrs', 'שנים') : tr('days', 'ימים'))) : null,
            h('strong', {}, i.title), h('p', {}, i.text),
            // a passed date still has a next move (brief P3-22): mark it done, keep it as a step, and what to do if it didn't happen
            past && PAST_HELP[i.id] ? h('p', {class: 'plus-guide-late'}, h('b', {}, tr('Didn\'t happen? ', 'לא קרה? ')), tr(PAST_HELP[i.id][0], PAST_HELP[i.id][1])) : null,
            h('div', {class: 'plus-row'},
              past ? null : btn(tr('To calendar', 'ליומן'), () => download('momentum-' + i.id + '.ics', 'text/calendar', ics([i])), 'plus-link'),
              btn(isDone(i) ? tr('Handled ✓', 'טופל ✓') : tr('Mark as handled', 'לסמן שטיפלתי'), () => toggleDone(i), 'plus-link' + (isDone(i) ? ' is-saved' : '')),
              btn(tr('Save as a step', 'לשמור כצעד'), () => saveAction(i.title, i.text, past ? '' : localYMD(i.date)), 'plus-link'),
              i.url ? ext(tr('Official info', 'מידע רשמי'), i.url) : null)));
        });
        out.append(ol);
        if (olPast.children.length) out.append(h('details', {class: 'plus-details dl-past'}, h('summary', {}, tr(olPast.children.length + ' dates already passed', olPast.children.length + ' מועדים שכבר עברו')), olPast));
        out.append(dlActions);
      };
      input.addEventListener('change', () => {
        P.dischargeDate = input.value;
        if (/^\d{4}-\d{2}/.test(input.value)) P.dischargeMonth = input.value.slice(0, 7);
        try {
          const M = window.TCProfile;
          if (M && /^\d{4}-\d{2}-\d{2}$/.test(input.value)) {
            if (isPre) M.patch({'service.expectedDischarge': input.value, 'service.expectedPrecision': 'day'});
            else M.patch({'service.dischargeDate': input.value, 'service.datePrecision': 'day', 'service.status': (M.get().service.status || 'discharged')});
          }
        } catch (_) {}
        store(); paint();
      });
      put(wrap, section(isPre ? tr('When do you expect to be discharged?', 'מתי צפוי השחרור שלך?') : tr('When were you discharged?', 'מתי השתחררת?'), input,
        note(tr('Saved only on this device. The calendar file opens in Google Calendar or the iPhone calendar, with a reminder a week before.', 'נשמר רק במכשיר. קובץ היומן נפתח ביומן גוגל או ביומן של האייפון, עם תזכורת שבוע לפני.'))), out, verify());
      paint();
      // starred scholarships: their closing dates sit with the rest of the person's dates
      try { const now0 = new Date(); now0.setHours(0, 0, 0, 0); const mine = [...new Set(Array.isArray(P.schSaved) ? P.schSaved : [])].map(nm => { const sc = SCH().find(x => x.name === nm); const e = sc && schEnd(sc.when, sc.closes); return e && e >= now0 ? {nm, e} : null; }).filter(Boolean).sort((a, b) => a.e - b.e);
        if (mine.length) wrap.append(section(tr('Scholarships I starred', 'מלגות שסימנתי'), h('ul', {class: 'plus-list'}, mine.map(x => h('li', {}, h('b', {}, x.nm), ' · ' + tr('closes ', 'נסגרת ב-') + x.e.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'})))),
          btn(tr('To my scholarships', 'למלגות שלי'), () => showPage('scholarships'), 'plus-link'))); } catch (_) {}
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
      Object.keys(plan).forEach(k => { const v = Number(plan[k]); if (!isFinite(v) || v < 0 || v > 1000000) delete plan[k]; }); // P2-3: an amount from before the limit never breaks the sums

      // 2. my deposit + 5-year window, on the night panel like every tool's own answer (owner, 3 Dec 2026)
      const D = /^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null;
      let used = null, leftTxt = '', endTxt = '';
      if (D) {
        const end = new Date(D); end.setFullYear(end.getFullYear() + 5);
        const now = new Date(); used = Math.min(1, Math.max(0, (now - D) / (end - D)));
        const monthsLeft = Math.max(0, (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth());
        leftTxt = monthsLeft >= 12 ? tr(Math.floor(monthsLeft / 12) + ' yrs ' + (monthsLeft % 12 ? (monthsLeft % 12) + ' mo' : ''), Math.floor(monthsLeft / 12) + ' שנים' + (monthsLeft % 12 ? ' ו-' + (monthsLeft % 12) + ' חודשים' : '')) : tr(monthsLeft + ' months', monthsLeft + ' חודשים');
        endTxt = end.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'});
      }
      put(wrap, txHero({icon: 'piggy', label: tr('Your personal deposit', 'הפיקדון האישי שלך'),
        big: total ? money(total) : null,
        title: total ? null : tr('Work out your deposit in a minute', 'מחשבים את הפיקדון בדקה'),
        sub: total ? tr('By the official October 2026 rates and your months of service. It also appears in your personal area.', 'לפי התעריפים הרשמיים של אוקטובר 2026 וחודשי השירות שלך. הסכום מופיע גם באזור האישי.') : tr('With your months of service it shows here, with the time left to use it.', 'עם חודשי השירות שלך הוא יופיע כאן, עם הזמן שנשאר לשימוש בו.'),
        bar: used, barLabel: used != null ? tr(Math.round(used * 100) + '% of the five years have passed', 'עברו ' + Math.round(used * 100) + '% מחמש השנים') : '',
        stats: D ? [[tr('Time left for approved uses', 'זמן לשימוש במטרות מאושרות'), leftTxt], [tr('Then the balance goes to your bank', 'ואז היתרה עוברת לבנק'), endTxt]] : null,
        actions: !total ? [btn(tr('Calculate it', 'לחשב'), () => showPage('rights'), 'plus-btn')] : (!D ? [btn(tr('Add my discharge month', 'להוסיף חודש שחרור'), () => showPage('deadlines'), 'plus-btn')] : null)}));
      put(wrap, txCard(tr('Good to know', 'כדאי לדעת'), 'info',
        h('ul', {class: 'dp-facts'},
          h('li', {}, pd.timing || tr('Usable from day 14 after discharge.', 'אפשר לממש מהיום ה-14 אחרי השחרור.')),
          h('li', {}, tr('Only inside Israel, only for the 6 uses below.', 'רק בתוך ישראל, ורק ל-6 המטרות למטה.')),
          h('li', {}, tr('Rent and trips abroad are not approved uses (the grant can cover those).', 'שכירות וטיול לחו"ל אינם מהמטרות המאושרות (את אלה אפשר מהמענק).')),
          h('li', {}, pd.after_5_years || tr('After 5 years the balance moves to your bank account.', 'אחרי 5 שנים היתרה עוברת לחשבון הבנק.')))));

      // the scam warning, right under the person's own amount (owner, 3 Dec 2026: their number first)
      put(wrap, h('div', {class: 'dp-alert', role: 'note'}, h('strong', {}, tr('Important before anything else', 'חשוב לפני הכול')),
        h('p', {}, pd.scam_warning || tr('Never pay a company to "release" your deposit early. Using it is free, only through the personal area.', 'לא משלמים לאף חברה כדי "לשחרר" את הפיקדון. המימוש חינם, רק דרך האזור האישי.'))));

      // 3. the 6 uses as mini-cards + a personal split plan
      const DEP_COL = {studies: '#6E56CF', training: '#2F7D5B', driving: '#2F6FB3', business: '#C27C2C', housing: '#B4493A', wedding: '#C2507F'};
      const detail = h('div', {'aria-live': 'polite'});
      // the person's goals → which approved uses are "theirs" (shown first, marked)
      let myGoals = []; try { myGoals = (window.TCProfile && window.TCProfile.get().goals.selected) || []; } catch (_) {}
      const USE_GOAL = {studies: ['study', 'bagrut_psy'], training: ['job', 'fast_money'], driving: ['driving'], business: ['business'], housing: ['own_place'], wedding: ['marriage']};
      const mine = u => (USE_GOAL[u.id] || []).some(g => myGoals.includes(g));
      const ORDERED = USES.filter(mine).concat(USES.filter(u => !mine(u)));
      const cards = h('div', {class: 'dp-uses'}, ORDERED.map(u => {
        const [title, what] = he() ? u.he : u.en;
        return h('div', {class: 'dp-use' + (P.depositGoal === u.id ? ' on' : '') + (mine(u) ? ' dp-mine-goal' : ''), role: 'button', tabindex: '0', onclick: () => { P.depositGoal = P.depositGoal === u.id ? '' : u.id; store(); paintCards(); },
          onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.currentTarget.click(); } }},
          illu(USE_ILLU[u.id], 40), h('b', {}, title), mine(u) ? h('span', {class: 'bn-badge bn-badge-goal'}, tr('Your goal', 'המטרה שלך')) : null, h('small', {}, what),
          Number(plan[u.id]) > 0 ? h('span', {class: 'dp-use-amt'}, money(plan[u.id])) : null);
      }));
      // owner, 3 Dec 2026: "the deposit planner should have what the grant planner has" — a bar of how the deposit
      // splits, and a slider with an amount and its share for every approved use, the person's goals first.
      const sumPlan = () => USES.reduce((a, u) => a + (Number(plan[u.id]) || 0), 0);
      const clampAmt = v => Math.min(1000000, Math.max(0, Math.round(Number(v) || 0)));
      const stack = h('div', {class: 'gp2-stack dp2-stack', role: 'img'});
      const sPlanned = h('b', {}), sFree = h('b', {}), sCount = h('b', {}), freeLab = h('small', {}, tr('Still free', 'עוד פנוי'));
      const planNote = h('p', {class: 'gp2-sub dp2-note', 'aria-live': 'polite'});
      const rows = {};
      const planBox = h('section', {class: 'bud2-card gp2-card dp2-card'},
        h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico'}, icon('coins')), h('h3', {}, tr('How much of the deposit goes to each use', 'כמה מהפיקדון לכל מטרה'))),
        h('p', {class: 'gp2-sub'}, tr('Drag or type an amount for each use. Your goals are first. It is only a plan on this phone.', 'גוררים או כותבים סכום לכל מטרה. המטרות שלך ראשונות. זה רק תכנון בטלפון הזה.')),
        stack,
        h('div', {class: 'bud2-stats dp2-stats'}, h('span', {}, h('small', {}, tr('Planned', 'תוכנן')), sPlanned), h('span', {}, freeLab, sFree), h('span', {}, h('small', {}, tr('Uses', 'מטרות')), sCount)),
        planNote,
        ...ORDERED.map(u => {
          const label = (he() ? u.he : u.en)[0], col = DEP_COL[u.id] || '#6b7280';
          const range = h('input', {type: 'range', min: '0', step: '100', class: 'bud2-range gp2-range', 'aria-label': tr('Amount for ', 'סכום ל') + label, style: '--c:' + col});
          const inp = h('input', {type: 'number', min: '0', max: '1000000', inputmode: 'numeric', class: 'bud2-input dp-amt', placeholder: '0', value: plan[u.id] || '', 'aria-label': tr('Amount for ', 'סכום ל') + label});
          const pct = h('small', {class: 'bud2-pct'});
          const set = v => { const n = clampAmt(v); if (n) plan[u.id] = n; else delete plan[u.id]; store(); paintPlan(u.id); };
          range.addEventListener('input', () => { inp.value = range.value === '0' ? '' : range.value; set(range.value); });
          inp.addEventListener('input', () => { if (Number(inp.value) > 1000000) { inp.value = plan[u.id] || ''; toast(tr('Up to 1,000,000 ₪ per use.', 'עד 1,000,000 ₪ לכל מטרה.')); return; } set(inp.value); });
          rows[u.id] = {range, inp, pct};
          return h('div', {class: 'bud2-row gp2-row' + (mine(u) ? ' is-goal' : ''), style: '--c:' + col},
            h('span', {class: 'gp2-ill'}, illu(USE_ILLU[u.id], 34)),
            h('span', {class: 'bud2-main'}, h('span', {class: 'bud2-lab'}, label, mine(u) ? h('span', {class: 'bn-badge bn-badge-goal'}, tr('Your goal', 'המטרה שלך')) : null, pct), range),
            h('span', {class: 'bud2-amt'}, inp, h('span', {class: 'bud2-cur', 'aria-hidden': 'true'}, '₪')));
        }));
      function paintPlan(from) {
        const used = sumPlan(), left = total - used, base = Math.max(total, used) || 1;
        stack.replaceChildren(...ORDERED.filter(u => Number(plan[u.id]) > 0).map(u => h('i', {style: 'width:' + (plan[u.id] / base * 100).toFixed(2) + '%;background:' + (DEP_COL[u.id] || '#6b7280')})));
        stack.setAttribute('aria-label', tr('Planned ', 'תוכנן ') + money(used) + (total ? tr(' of ', ' מתוך ') + money(total) : ''));
        sPlanned.textContent = money(used);
        freeLab.textContent = total && left < 0 ? tr('Over by', 'חריגה של') : tr('Still free', 'עוד פנוי');
        sFree.textContent = total ? money(Math.abs(left)) : '—';
        sCount.textContent = String(USES.filter(u => Number(plan[u.id]) > 0).length);
        planBox.classList.toggle('is-minus', total > 0 && left < 0);
        planNote.textContent = !total ? tr('Work out your deposit above and the free part shows here.', 'מחשבים את הפיקדון למעלה, וכאן יופיע כמה נשאר פנוי.')
          : left < 0 ? tr('You planned more than the deposit. Lower one of the uses.', 'תכננת יותר מהפיקדון. כדאי להוריד באחת המטרות.')
          : used ? tr('Saved on this phone. Tap a use above to see how to request it.', 'נשמר בטלפון הזה. לוחצים על מטרה למעלה כדי לראות איך מגישים.') : '';
        ORDERED.forEach(u => {
          const r = rows[u.id], v = Number(plan[u.id]) || 0;
          r.range.max = String(Math.max(total, v, 1000));
          if (document.activeElement !== r.range) r.range.value = String(v);
          if (document.activeElement !== r.inp && from !== u.id) r.inp.value = v || '';
          r.pct.textContent = v && total ? Math.round(v / total * 100) + '%' : '';
          r.range.style.setProperty('--p', (Math.min(1, v / (Number(r.range.max) || 1)) * 100).toFixed(1) + '%');
        });
        [...cards.children].filter(c => c !== detail).forEach((c, i) => { const u = ORDERED[i]; if (!u) return; let tag = c.querySelector('.dp-use-amt'); const v = Number(plan[u.id]) || 0;
          if (v) { if (!tag) { tag = h('span', {class: 'dp-use-amt'}); c.append(tag); } tag.textContent = money(v); } else if (tag) tag.remove(); });
      }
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
        note(tr('Tap a use to see what it covers and how to request it. Below, plan how much goes to each. No request is sent.', 'לוחצים על מטרה כדי לראות מה היא כוללת ואיך מגישים. למטה מתכננים כמה הולך לכל אחת. שום בקשה לא נשלחת.')),
        cards, planBox, h('div', {class: 'plus-row'}, shareBtn(tr('My deposit plan', 'התוכנית שלי לפיקדון'), () => USES.filter(u => Number(plan[u.id]) > 0).map(u => (he() ? u.he : u.en)[0] + ': ' + money(plan[u.id])).concat(total ? [tr('Deposit: ', 'פיקדון: ') + money(total)] : []).join('\n') || tr('No amounts planned yet', 'עוד לא תוכננו סכומים')))), detail);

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
      // a new look (owner, 3 Dec 2026: "a revolution in every tool"): the grant at the top with how it splits so far,
      // a slider and an amount for each use (the person's own goals first), and facts drawn only from their own numbers.
      // Same data as before (P.grantPlan), no money advice and no rules of thumb (owner, 2 Dec 2026).
      const wrap = h('div', {class: 'bud2 gp2'});
      const e = profileEstimate();
      P.grantPlan = P.grantPlan || {total: '', parts: {}};
      const G = P.grantPlan; G.parts = G.parts || {};
      if (!G.totalEdited && e && e.grant) G.total = Math.round(e.grant);
      const BUCKETS = [['cushion', tr('Safety cushion', 'כרית ביטחון')], ['trip', tr('Trip', 'טיול')], ['studies', tr('Studies', 'לימודים')], ['home', tr('Rent / home', 'שכירות / בית')], ['car', tr('Licence / car', 'רישיון / רכב')], ['other', tr('Other', 'אחר')]];
      const GP_ILLU = {cushion: 'shield', trip: 'map', studies: 'cap', home: 'house', car: 'bus', other: 'coins'};
      const GP_GOAL = {cushion: ['money_order', 'rest'], trip: ['big_trip'], studies: ['study', 'bagrut_psy'], home: ['own_place', 'marriage'], car: ['driving'], other: []};
      const GP_COL = {cushion: '#2F7D5B', trip: '#2F6FB3', studies: '#6E56CF', home: '#C27C2C', car: '#B4493A', other: '#6b7280'};
      let gpGoals = []; try { gpGoals = (window.TCProfile && window.TCProfile.get().goals.selected) || []; } catch (_) {}
      const gpMine = k => (GP_GOAL[k] || []).some(g => gpGoals.includes(g));
      const order = BUCKETS.filter(([k]) => gpMine(k)).concat(BUCKETS.filter(([k]) => !gpMine(k)));
      const clampAmt = v => Math.min(1000000, Math.max(0, Math.round(Number(v) || 0)));
      const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } })();
      // the hero: the grant, the bar of how it splits, planned / still free
      const num = h('b', {class: 'bud2-hero-num gp2-num', 'aria-live': 'polite'});
      const total = h('input', {type: 'number', min: '0', max: '1000000', inputmode: 'numeric', class: 'gp2-total', value: G.total, 'aria-label': tr('Grant amount', 'סכום המענק')});
      const editBtn = btn(tr('Change the amount', 'לשנות את הסכום'), () => { editRow.hidden = !editRow.hidden; if (!editRow.hidden) total.focus(); }, 'gp2-edit');
      const editRow = h('label', {class: 'gp2-edit-row', hidden: true}, h('span', {}, tr('Grant amount (₪)', 'סכום המענק (₪)')), total);
      const stack = h('div', {class: 'gp2-stack', role: 'img'});
      const sPlanned = h('b', {}), sFree = h('b', {}), sCount = h('b', {});
      const freeLab = h('small', {}, tr('Still free', 'עוד פנוי'));
      const heroNote = h('p', {class: 'bud2-hero-note'});
      const hero = h('section', {class: 'bud2-hero gp2-hero'},
        h('div', {class: 'gp2-hero-top'}, h('p', {class: 'bud2-hero-label'}, tr('Your discharge grant', 'מענק השחרור שלך')), editBtn),
        num, editRow, stack,
        h('div', {class: 'bud2-stats'},
          h('span', {}, h('small', {}, tr('Planned', 'תוכנן')), sPlanned),
          h('span', {}, freeLab, sFree),
          h('span', {}, h('small', {}, tr('Uses', 'שימושים')), sCount)),
        heroNote);
      // one row per use: icon, name, its share, a slider and the amount
      const rows = {};
      const list = h('section', {class: 'bud2-card gp2-card'},
        h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico'}, icon('coins')), h('h3', {}, tr('What the grant goes to', 'למה המענק ילך'))),
        h('p', {class: 'gp2-sub'}, tr('Drag or type an amount for each use. Your goals are first.', 'גוררים או כותבים סכום לכל שימוש. המטרות שלך ראשונות.')),
        ...order.map(([k, label]) => {
          const range = h('input', {type: 'range', min: '0', step: '100', class: 'bud2-range gp2-range', 'aria-label': tr('Amount for ', 'סכום ל') + label, style: '--c:' + GP_COL[k]});
          const inp = h('input', {type: 'number', min: '0', max: '1000000', inputmode: 'numeric', class: 'bud2-input dp-amt', placeholder: '0', value: G.parts[k] || '', 'aria-label': tr('Amount for ', 'סכום ל') + label});
          const pct = h('small', {class: 'bud2-pct'});
          const set = v => { G.parts[k] = clampAmt(v); if (!G.parts[k]) delete G.parts[k]; store(); calc(k); };
          range.addEventListener('input', () => { inp.value = range.value === '0' ? '' : range.value; set(range.value); });
          inp.addEventListener('input', () => set(inp.value));
          rows[k] = {range, inp, pct};
          return h('div', {class: 'bud2-row gp2-row' + (gpMine(k) ? ' is-goal' : ''), style: '--c:' + GP_COL[k]},
            h('span', {class: 'gp2-ill'}, illu(GP_ILLU[k] || 'coins', 34)),
            h('span', {class: 'bud2-main'},
              h('span', {class: 'bud2-lab'}, label, gpMine(k) ? h('span', {class: 'bn-badge bn-badge-goal'}, tr('Your goal', 'המטרה שלך')) : null, pct),
              range),
            h('span', {class: 'bud2-amt'}, inp, h('span', {class: 'bud2-cur', 'aria-hidden': 'true'}, '₪')));
        }));
      const facts = h('div', {class: 'gp2-facts', 'aria-live': 'polite'});
      let shown = 0;
      const countTo = to => {
        if (reduce || !shown) { num.textContent = money(to); shown = to; return; }
        const from = shown, t0 = performance.now(), d = 420;
        const step = t => { const q = Math.min(1, (t - t0) / d), v = from + (to - from) * (1 - Math.pow(1 - q, 3)); num.textContent = money(Math.round(v)); if (q < 1) requestAnimationFrame(step); else shown = to; };
        requestAnimationFrame(step);
      };
      function calc(from) {
        const gTot = Number(G.total) || 0;
        const used = Object.values(G.parts).reduce((a, b) => a + (Number(b) || 0), 0), rest = gTot - used;
        hero.classList.toggle('is-empty-total', !gTot);
        hero.classList.toggle('is-minus', gTot > 0 && rest < 0);
        if (gTot) countTo(gTot); else { num.textContent = tr('No amount yet', 'עוד אין סכום'); shown = 0; }
        // the bar: each use in its colour, the free part left plain
        const base = Math.max(gTot, used) || 1;
        stack.replaceChildren(...order.filter(([k]) => Number(G.parts[k]) > 0).map(([k]) => h('i', {style: 'width:' + (G.parts[k] / base * 100).toFixed(2) + '%;background:' + GP_COL[k]})));
        stack.setAttribute('aria-label', tr('Planned ', 'תוכנן ') + money(used) + tr(' of ', ' מתוך ') + money(gTot));
        sPlanned.textContent = money(used);
        freeLab.textContent = rest < 0 ? tr('Over by', 'חריגה של') : tr('Still free', 'עוד פנוי');
        sFree.textContent = money(Math.abs(rest));
        sCount.textContent = String(Object.keys(G.parts).length);
        heroNote.textContent = !gTot ? tr('Enter the grant amount to plan it. The exact amount is in your personal area.', 'מכניסים את סכום המענק כדי לתכנן אותו. הסכום המדויק נמצא באזור האישי.')
          : rest < 0 ? tr('You planned more than the grant. Lower one of the uses.', 'תכננת יותר מהמענק. כדאי להוריד באחד השימושים.')
          : (e && e.grant && !G.totalEdited ? tr('Filled from your months of service and the official rate.', 'מולא לפי חודשי השירות שלך והתעריף הרשמי.') : tr('The grant is free money: you decide how it splits.', 'המענק הוא כסף חופשי: את/ה מחליט/ה איך הוא מתחלק.'));
        order.forEach(([k]) => {
          const r = rows[k], v = Number(G.parts[k]) || 0;
          r.range.max = String(Math.max(gTot, v, 1000));
          if (document.activeElement !== r.range) r.range.value = String(v);   // typed amounts move the slider too
          if (document.activeElement !== r.inp && from !== k) r.inp.value = v || '';
          r.pct.textContent = v && gTot ? Math.round(v / gTot * 100) + '%' : '';
          r.range.style.setProperty('--p', (Math.min(1, v / (Number(r.range.max) || 1)) * 100).toFixed(1) + '%');
        });
        paintFacts();
      }
      // facts only, from what the person typed here and in the monthly budget
      function paintFacts() {
        const bits = [], B = P.budgetPlan || {};
        const spend = ['rent', 'food', 'transport', 'bills', 'health', 'fun', 'misc'].reduce((a, k) => a + (Number(B[k]) || 0), 0);
        const cushion = Number(G.parts.cushion) || 0;
        if (cushion && spend) bits.push(h('p', {}, h('b', {}, tr('Safety cushion: ', 'כרית הביטחון: ')),
          tr('about ' + (Math.round(cushion / spend * 10) / 10) + ' months of the expenses in your monthly budget (' + money(spend) + ' a month).', '' + (Math.round(cushion / spend * 10) / 10) + ' חודשים של ההוצאות שבתקציב החודשי שלך (' + money(spend) + ' בחודש).')));
        else if (cushion) bits.push(h('p', {}, tr('Fill in the monthly budget and you will see how many months the cushion covers.', 'ממלאים את התקציב החודשי, ורואים לכמה חודשים כרית הביטחון מספיקה.'), ' ', h('button', {type: 'button', class: 'plus-link gp2-link', onclick: () => showPage('budgetplan')}, tr('To the budget', 'לתקציב'))));
        const viaDeposit = [['study', tr('studies', 'לימודים')], ['bagrut_psy', tr('bagrut / psychometric prep', 'בגרות / הכנה לפסיכומטרי')], ['driving', tr('driving lessons', 'שיעורי נהיגה')], ['business', tr('opening a business', 'פתיחת עסק')], ['marriage', tr('a wedding', 'חתונה')], ['own_place', tr('housing', 'דיור')]]
          .filter(([g]) => gpGoals.includes(g)).map(([, l]) => l);
        if (viaDeposit.length) bits.push(h('p', {}, h('b', {}, tr('Good to know: ', 'כדאי לדעת: ')), tr(viaDeposit.join(', ') + ' can also be paid from your personal deposit (approved uses), not only from the grant.', viaDeposit.join(', ') + ' אפשר לממן גם מהפיקדון האישי (מטרות מאושרות), לא רק מהמענק.'), ' ',
          h('button', {type: 'button', class: 'plus-link gp2-link', onclick: () => showPage('deposit')}, tr('To the deposit', 'לפיקדון'))));
        facts.replaceChildren(...(bits.length ? [h('section', {class: 'bud2-card gp2-facts-card'}, h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico is-warm'}, icon('info')), h('h3', {}, tr('From your own numbers', 'מהמספרים שלך'))), ...bits)] : []));
      }
      total.addEventListener('input', () => { G.total = total.value === '' ? '' : clampAmt(total.value); G.totalEdited = !!total.value; store(); calc(); });
      put(wrap, hero, list, facts,
        h('p', {class: 'bud2-intro'}, tr('A planning aid, not financial advice. Saved only on this phone.', 'כלי תכנון, לא ייעוץ פיננסי. נשמר רק בטלפון הזה.')),
        h('div', {class: 'plus-row'}, shareBtn(tr('My grant plan', 'התוכנית שלי למענק'), () => order.filter(([k]) => G.parts[k]).map(([k, l]) => l + ': ' + money(G.parts[k])).join('\n'))));
      calc();
      return wrap;
    }

    /* ================= MONTHLY BUDGET PLANNER ================= */
    function budgetPlanner() {
      // a new look (owner, 3 Dec 2026: "take the design several levels up"): one live balance at the top,
      // income and expenses as clear rows with icons and their share, the grant spread with a slider,
      // a savings goal with progress. Same data and the same rules as before.
      const wrap = h('div', {class: 'bud2'});
      const e = profileEstimate();
      if (!P.budgetPlan || typeof P.budgetPlan !== 'object') P.budgetPlan = {};
      const B = P.budgetPlan;
      // the grant is NOT added as income by itself (brief P2-4) — the person chooses to add it
      if (B.grantMonths == null) B.grantMonths = 12;
      const INCOME = [['work', tr('Pay from work', 'משכורת מעבודה'), 'briefcase'], ['other', tr('Other income', 'הכנסה נוספת'), 'coins']];
      const EXP = [['rent', tr('Rent / home', 'שכירות / בית'), 'home'], ['food', tr('Food', 'אוכל'), 'listcheck'], ['transport', tr('Transport', 'תחבורה'), 'bus'],
        ['bills', tr('Phone, internet, bills', 'טלפון, אינטרנט, חשבונות'), 'phone'], ['health', tr('Health fund / insurance', 'קופ״ח / ביטוח'), 'heart'],
        ['fun', tr('Going out, fun', 'בילויים, כיף'), 'star'], ['misc', tr('Other', 'אחר'), 'clip']];
      const BUD_COL = ['#2F7D5B', '#2F6FB3', '#C27C2C', '#6E56CF', '#B4493A', '#C2507F', '#6b7280', '#3A8F8F'];
      const grantMonthly = () => Math.round((Number(B.grantTotal) || 0) / Math.max(1, Number(B.grantMonths) || 1));
      const hero = h('section', {class: 'bud2-hero', 'aria-live': 'polite'});
      const budChart = h('div', {class: 'bud-chart', 'aria-live': 'polite'});
      const helpBox = h('div', {'aria-live': 'polite'});
      const insightBox = h('div', {'aria-live': 'polite'});
      const goalOut = h('p', {class: 'bud2-goal-out', 'aria-live': 'polite'});
      const goalBar = h('i', {class: 'bud2-goal-fill'});
      const inSum = h('b', {class: 'bud2-card-sum'}), outSum = h('b', {class: 'bud2-card-sum'});
      const shares = {};
      const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } })();
      // the big number counts to its new value (a quick, calm movement)
      let shown = 0;
      const countTo = (el, to, fmt) => {
        if (reduce) { el.textContent = fmt(to); shown = to; return; }
        const from = shown, t0 = performance.now(), d = 420;
        const step = t => { const k = Math.min(1, (t - t0) / d), v = from + (to - from) * (1 - Math.pow(1 - k, 3)); el.textContent = fmt(Math.round(v)); if (k < 1) requestAnimationFrame(step); else shown = to; };
        requestAnimationFrame(step);
      };
      const row = (key, label, ico, withShare) => {
        if (B[key] !== '' && B[key] != null && (!isFinite(Number(B[key])) || Number(B[key]) < 0 || Number(B[key]) > 10000000)) B[key] = ''; // P2-3: an old out-of-range value is dropped
        const inp = h('input', {type: 'number', min: '0', max: '10000000', step: 'any', inputmode: 'decimal', class: 'bud2-input', placeholder: '0', value: B[key] != null ? B[key] : '', 'aria-label': label});
        const why = h('small', {class: 'bud-field-err', 'aria-live': 'polite'});
        inp.addEventListener('input', () => {
          const v = Number(inp.value);
          why.textContent = inp.value === '' ? '' : (!isFinite(v) ? tr('Numbers only.', 'רק מספרים.') : v < 0 ? tr('An amount cannot be negative.', 'סכום לא יכול להיות שלילי.') : v > 10000000 ? tr('That is more than this planner handles (10,000,000 ₪).', 'הסכום גדול ממה שהמתכנן מחשב (10,000,000 ₪).') : '');
          if (why.textContent) return;                        // keep the last valid value; say why
          B[key] = inp.value === '' ? '' : v;                 // sums first, rounded once on display (brief P3-15)
          // the first-apartment rent check uses the same pay and rent
          if ((key === 'work' || key === 'rent') && P.rentCheck) P.rentCheck[key === 'work' ? 'inc' : 'rent'] = inp.value;
          store(); paint();
        });
        const fill = h('i', {class: 'bud2-share-fill'}), pct = h('small', {class: 'bud2-pct'});
        if (withShare) shares[key] = {fill, pct};
        return h('label', {class: 'bud2-row'},
          h('span', {class: 'bud2-ico'}, icon(ico)),
          h('span', {class: 'bud2-main'}, h('span', {class: 'bud2-lab'}, label, withShare ? pct : null), withShare ? h('span', {class: 'bud2-share', 'aria-hidden': 'true'}, fill) : null),
          h('span', {class: 'bud2-amt'}, inp, h('span', {class: 'bud2-cur', 'aria-hidden': 'true'}, '₪')),
          why);
      };
      const card = (ico, title, sum, ...kids) => h('section', {class: 'bud2-card'},
        h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico'}, icon(ico)), h('h3', {}, title), sum || null), ...kids);
      function paint() {
        const gm = grantMonthly();
        gmOut.textContent = money(gm) + tr(' / month', ' לחודש'); gmOut.hidden = !gm;
        monthsLbl.textContent = tr('Over ' + (Number(B.grantMonths) || 1) + ' months', 'על ' + (Number(B.grantMonths) || 1) + ' חודשים');
        const income = INCOME.reduce((a, [k]) => a + (Number(B[k]) || 0), 0) + gm;
        const spend = EXP.reduce((a, [k]) => a + (Number(B[k]) || 0), 0);
        const bal = income - spend, savings = Number(B.savings) || 0;
        inSum.textContent = income ? money(income) : ''; outSum.textContent = spend ? money(spend) : '';
        EXP.forEach(([k]) => { const s = shares[k]; if (!s) return; const v = Number(B[k]) || 0, p = spend ? Math.round(v / spend * 100) : 0; s.fill.style.width = p + '%'; s.pct.textContent = v ? p + '%' : ''; });
        if (!income && !spend) {   // nothing typed yet: a neutral start, not a celebrated "+0" (brief P2-4)
          hero.className = 'bud2-hero is-empty';
          hero.replaceChildren(h('span', {class: 'bud2-hero-ico'}, icon('wallet')), h('p', {class: 'bud2-hero-label'}, tr('Your month at a glance', 'החודש שלך במבט אחד')),
            h('p', {class: 'bud2-hero-note'}, tr('Fill in income and expenses to see your monthly balance.', 'מלאו הכנסות והוצאות כדי לראות את המאזן החודשי.')));
          helpBox.replaceChildren(); insightBox.replaceChildren(); budChart.replaceChildren(); shown = 0;
          paintGoal(bal); return;
        }
        const plus = bal >= 0;
        hero.className = 'bud2-hero ' + (plus ? 'is-plus' : 'is-minus');
        const lastTxt = !plus
          ? (savings > 0 ? tr('At this pace your savings last ', 'בקצב הזה החיסכון מחזיק ') + Math.max(0, Math.floor(savings / -bal)) + tr(' months.', ' חודשים.') : tr('Add your current savings below to see how long they would last.', 'הוסיפו למטה כמה חיסכון יש, כדי לראות לכמה זמן הוא מספיק.'))
          : tr('You are in surplus — your savings grow by about ', gword('אתה בעודף — החיסכון גדל בכ-', 'את בעודף — החיסכון גדל בכ-', 'יש עודף — החיסכון גדל בכ-')) + money(bal) + tr(' a month.', ' בחודש.');
        const num0 = h('strong', {class: 'bud2-hero-num'});
        const outPct = income ? Math.min(100, Math.round(spend / income * 100)) : 100;
        hero.replaceChildren(
          h('p', {class: 'bud2-hero-label'}, plus ? tr('Left each month', 'נשאר לך כל חודש') : tr('Missing each month', 'חסר לך כל חודש')),
          num0,
          h('div', {class: 'bud2-flow', role: 'img', 'aria-label': tr(outPct + '% of income goes out', outPct + '% מההכנסה יוצא')}, h('i', {class: 'bud2-flow-out', style: 'width:' + outPct + '%'})),
          h('div', {class: 'bud2-stats'},
            h('span', {}, h('small', {}, tr('In', 'נכנס')), h('b', {}, money(income))),
            h('span', {}, h('small', {}, tr('Out', 'יוצא')), h('b', {}, money(spend))),
            h('span', {}, h('small', {}, tr('Spent of income', 'הוצאות מההכנסה')), h('b', {}, income ? Math.round(spend / income * 100) + '%' : '—'))),
          h('p', {class: 'bud2-hero-note'}, lastTxt));
        countTo(num0, Math.abs(bal), v => (plus ? '+' : '−') + money(v));
        // where the money goes, as a donut (the biggest slice first)
        const expSegs = EXP.map(([k, l], i) => ({label: l, value: Number(B[k]) || 0, color: BUD_COL[i % BUD_COL.length]})).filter(x => x.value > 0).sort((x, y) => y.value - x.value);
        budChart.replaceChildren(expSegs.length ? h('section', {class: 'bud2-card bud-chart-card'}, h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico'}, icon('percent')), h('h3', {}, tr('Where the money goes each month', 'לאן הכסף הולך כל חודש'))),
          donut(expSegs, {total: Math.max(spend, income), label: tr('Monthly expenses', 'ההוצאות החודשיות'), top: tr('Out each month', 'יוצא בחודש'), value: money(spend), sub: income ? tr('of ' + money(income) + ' in', 'מתוך ' + money(income) + ' שנכנס') : '', restLabel: income > spend ? tr('Left', 'נשאר') : ''})) : '');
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
          helpBox.append(h('section', {class: 'bud2-card bud-help'},
            h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico is-warm'}, icon('lifebuoy')), h('h3', {}, tr('Closing the gap', 'איך סוגרים את הפער'))),
            top && top[1] ? h('p', {}, tr('Your biggest expense is ', 'ההוצאה הגדולה שלך היא ') + top[0] + ' (' + money(top[1]) + tr('). Cutting it by 10% saves ', '). הורדה של 10% חוסכת ') + money(Math.round(top[1] * 0.1)) + tr(' a month.', ' בחודש.')) : null,
            help.length ? h('ul', {class: 'plus-contacts'}, help.map(x => h('li', {}, h('div', {}, h('strong', {}, bnL(x.item.title)), h('small', {}, bnL(x.item.reason))), x.item.source && x.item.source.url ? ext(tr('Details', 'פרטים'), x.item.source.url) : null))) : null));
        }
        // when the grant runs out: the month without it, and roughly when that happens
        insightBox.replaceChildren();
        const months = Number(B.grantMonths) || 0;
        if (gm > 0 && months > 0) {
          const noGrant = bal - gm, endDate = new Date(); endDate.setMonth(endDate.getMonth() + months);
          const endLbl = endDate.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'});
          insightBox.append(h('section', {class: 'bud2-card bud-after ' + (noGrant < 0 ? 'is-warn' : 'is-ok')},
            h('header', {class: 'bud2-card-h'}, h('span', {class: 'bud2-card-ico' + (noGrant < 0 ? ' is-warm' : '')}, icon('calendar')), h('h3', {}, tr('After the grant ends (' + endLbl + ')', 'אחרי שהמענק נגמר (' + endLbl + ')'))),
            h('p', {}, noGrant >= 0
              ? tr('Your month still balances: ' + '+' + money(noGrant) + ' a month without the grant.', 'החודש עדיין מתאזן: ' + '+' + money(noGrant) + ' בחודש גם בלי המענק.')
              : tr('Without the grant you\'d be ' + money(-noGrant) + ' short each month.', 'בלי המענק יחסרו ' + money(-noGrant) + ' בכל חודש.'))));
        }
        paintGoal(bal);
      }
      // savings goal: how much a month, and when at the current pace
      function paintGoal(bal) {
        const ga = Number(B.goalAmount) || 0, gmo = Number(B.goalMonths) || 0;
        const have = Number(B.savings) || 0;
        goalBar.style.width = ga > 0 ? Math.min(100, Math.round(have / ga * 100)) + '%' : '0%';
        if (ga > 0) {
          const need = Math.max(0, ga - have);
          const perMonth = gmo > 0 ? Math.ceil(need / gmo) : 0;
          const pace = bal > 0 ? Math.ceil(need / bal) : null;
          goalOut.textContent = need === 0 ? tr('You already have it ✓', 'יש לך את זה כבר ✓') :
            (gmo > 0 ? tr('To get there in ' + gmo + ' months: about ' + money(perMonth) + ' a month. ', 'כדי להגיע בעוד ' + gmo + ' חודשים: ' + money(perMonth) + ' בחודש. ') : '') +
            (pace != null ? tr('At your current surplus you\'d reach it in about ' + pace + ' months.', 'בעודף הנוכחי שלך תגיע ליעד בעוד כ-' + pace + ' חודשים.') : tr('Right now there\'s no monthly surplus to save from — the gap comes first.', 'כרגע אין עודף חודשי לחסוך ממנו, קודם סוגרים את הפער.'));
        } else goalOut.textContent = tr('A trip, a car, a cushion — type an amount and see the monthly saving.', 'טיול, רכב, כרית ביטחון — מקלידים סכום ורואים כמה לחסוך בחודש.');
      }
      // the grant, spread over the months the person picks (a slider)
      const gmOut = h('b', {class: 'bud2-grant-out'});
      const monthsLbl = h('span', {class: 'bud2-months'});
      const gTotal = h('input', {type: 'number', min: '0', inputmode: 'numeric', class: 'bud2-input', placeholder: '0', value: B.grantTotal != null ? B.grantTotal : '', 'aria-label': tr('Grant amount', 'סכום המענק')});
      gTotal.addEventListener('input', () => { if (Number(gTotal.value) < 0) { gTotal.value = ''; toast(tr('An amount cannot be negative.', 'סכום לא יכול להיות שלילי.')); return; } B.grantTotal = gTotal.value === '' ? '' : Math.max(0, Math.round(Number(gTotal.value) || 0)); store(); paint(); });
      const gMonths = h('input', {type: 'range', min: '1', max: '36', step: '1', class: 'bud2-range', value: Math.min(36, Math.max(1, Number(B.grantMonths) || 12)), 'aria-label': tr('Over how many months', 'על כמה חודשים')});
      gMonths.addEventListener('input', () => { B.grantMonths = Math.round(Number(gMonths.value) || 1); store(); paint(); });
      const addGrant = e && e.grant && !B.grantTotal ? btn(tr('Add the grant (' + money(Math.round(e.grant)) + ') as income?', 'להוסיף את המענק (' + money(Math.round(e.grant)) + ') כהכנסה?'), () => { B.grantTotal = Math.round(e.grant); gTotal.value = B.grantTotal; store(); paint(); addGrant.remove(); }, 'plus-btn bud2-add-grant') : null;
      put(wrap,
        h('p', {class: 'bud2-intro'}, tr('See whether your month balances. Saved only on this device — a planning aid, not financial advice.', 'לראות אם החודש מתאזן. נשמר רק במכשיר — כלי תכנון, לא ייעוץ פיננסי.')),
        hero,
        card('banknote', tr('Money coming in each month', 'כמה כסף נכנס לך בחודש?'), inSum,
          ...INCOME.map(([k, l, ic]) => row(k, l, ic, false)),
          h('div', {class: 'bud2-grant'},
            h('div', {class: 'bud2-grant-h'}, h('span', {class: 'bud2-ico'}, icon('gift')), h('span', {}, h('b', {}, tr('Spread the discharge grant', 'לפרוס את מענק השחרור')), h('small', {}, tr('Free money you can use now — split it across the months.', 'כסף חופשי שאפשר להשתמש בו עכשיו, מחולק על פני החודשים.')))),
            h('label', {class: 'bud2-row bud2-row-flat'}, h('span', {class: 'bud2-main'}, h('span', {class: 'bud2-lab'}, tr('Grant amount', 'סכום המענק'))), h('span', {class: 'bud2-amt'}, gTotal, h('span', {class: 'bud2-cur', 'aria-hidden': 'true'}, '₪'))),
            h('div', {class: 'bud2-slider'}, monthsLbl, gMonths),
            h('div', {class: 'bud2-grant-res'}, gmOut),
            addGrant)),
        card('wallet', tr('Money going out each month', 'כמה כסף יוצא לך בחודש? (בערך)'), outSum,
          ...EXP.map(([k, l, ic]) => row(k, l, ic, true))),
        budChart,
        card('piggy', tr('How long will my money last?', 'לכמה זמן הכסף מחזיק?'), null,
          row('savings', tr('Money I have now (savings)', 'כמה כסף יש לי עכשיו (חיסכון)'), 'piggy', false)),
        helpBox, insightBox,
        card('flag', tr('A savings goal', 'יעד חיסכון'), null,
          row('goalAmount', tr('How much (₪)', 'כמה (₪)'), 'star', false),
          row('goalMonths', tr('In how many months', 'בעוד כמה חודשים'), 'calendar', false),
          h('div', {class: 'bud2-goal-bar', 'aria-hidden': 'true'}, goalBar), goalOut),
        h('div', {class: 'plus-row bud2-links'},
          shareBtn(tr('My monthly budget', 'התקציב החודשי שלי'), () => INCOME.concat(EXP).filter(([k]) => B[k]).map(([k, l]) => l + ': ' + money(B[k])).join('\n')),
          btn(tr('Grant planner', 'מתכנן מענק'), () => showPage('grantplan'), 'plus-link'),
          btn(tr('Deposit planner', 'מתכנן פיקדון'), () => showPage('deposit'), 'plus-link')));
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
        // the progress as a ring, with what is waiting now and what passed (owner, 3 Dec 2026: graphs and motion)
        try {
          const C = 2 * Math.PI * 26, late = items.filter(([id]) => paint.groupOf[id] === 'late' && !P.afterChecks.includes(id)).length, nowN = items.filter(([id]) => paint.groupOf[id] === 'now' && !P.afterChecks.includes(id)).length;
          ringArc.setAttribute('stroke-dasharray', C.toFixed(1)); ringArc.style.strokeDashoffset = (C * (1 - n / TODO.length)).toFixed(1);
          ringNum.textContent = String(n); ringOf.textContent = tr('of ' + TODO.length, 'מתוך ' + TODO.length);
          ringChips.replaceChildren(...[late ? h('span', {class: 'chk-chip is-late'}, tr(late + ' passed', late + ' שהמועד עבר')) : null, nowN ? h('span', {class: 'chk-chip is-now'}, tr(nowN + ' for now', nowN + ' לעכשיו')) : null, h('span', {class: 'chk-chip'}, tr(n + ' done', n + ' בוצעו'))].filter(Boolean));
        } catch (_) {}
      };
      const SVGNS = 'http://www.w3.org/2000/svg';
      const ringSvg = document.createElementNS(SVGNS, 'svg'); ringSvg.setAttribute('viewBox', '0 0 64 64'); ringSvg.setAttribute('class', 'chk-ring-svg'); ringSvg.setAttribute('aria-hidden', 'true');
      const ringBg = document.createElementNS(SVGNS, 'circle'), ringArc = document.createElementNS(SVGNS, 'circle');
      [ringBg, ringArc].forEach(c0 => { c0.setAttribute('cx', '32'); c0.setAttribute('cy', '32'); c0.setAttribute('r', '26'); c0.setAttribute('fill', 'none'); c0.setAttribute('stroke-width', '7'); });
      ringBg.setAttribute('class', 'chk-ring-bg'); ringArc.setAttribute('class', 'chk-ring-arc'); ringArc.setAttribute('stroke-linecap', 'round'); ringArc.setAttribute('transform', 'rotate(-90 32 32)');
      ringSvg.append(ringBg, ringArc);
      const ringNum = h('strong', {}), ringOf = h('small', {}), ringChips = h('div', {class: 'chk-chips'});
      const ring = h('div', {class: 'chk-ring'}, h('div', {class: 'chk-ring-fig'}, ringSvg, h('div', {class: 'chk-ring-c'}, ringNum, ringOf)),
        h('div', {class: 'chk-ring-side'}, h('b', {}, tr('Your after-discharge list', 'הרשימה שלך אחרי השחרור')), ringChips));
      bar.hidden = true; count.hidden = true; // the ring shows the progress now
      put(wrap, section(tr('After discharge, one list', 'אחרי השחרור, רשימה אחת'),
        ring, personalLine ? h('p', {class: 'plus-pill gd-reflect'}, personalLine) : null, bar, count, ul,
        h('div', {class: 'plus-row'}, shareBtn(tr('My after-discharge list', 'הרשימה שלי אחרי השחרור'), () => TODO.map(([id, l]) => (P.afterChecks.includes(id) ? '✓ ' : '○ ') + l).join('\n')))));
      paint();
      return wrap;
    }

    // round-3: one engine for every catalog (benefits-registry.js → TCBenefits.evaluate)
    const EV = rec => { try { return window.TCBenefits && window.TCBenefits.evaluate ? window.TCBenefits.evaluate(rec) : null; } catch (_) { return null; } };
    // why something fits, in plain words (owner, Dec 2026: "לפי: חלון מורחב" was not understandable)
    const NOTE_LABEL = {serviceType: tr('Your type of service qualifies for it', 'סוג השירות שלך מזכה בזה'), certificate: tr('Your discharge certificate qualifies for it', 'תעודת השחרור שלך מזכה בזה'),
      groups: tr('It is meant for a situation you marked (like lone soldier or new immigrant)', 'זה מיועד למצב שסימנת (כמו חיילים בודדים או עולים)'), periphery: tr('Your town is in a national-priority area', 'היישוב שלך באזור עדיפות לאומית'),
      reservist: tr('You serve in the reserves', 'את/ה משרת/ת במילואים'), window: tr('You are still within the time it can be used', 'עוד לא עבר הזמן שבו אפשר לממש את זה'),
      window_extended: tr('It can be used up to 10 years after discharge', 'אפשר לממש את זה עד 10 שנים אחרי השחרור'), living: tr('It fits where you live now', 'זה מתאים למצב המגורים שלך'),
      region: tr('It fits the area you live in', 'זה מתאים לאזור המגורים שלך'), locality: tr('It fits your town', 'זה מתאים ליישוב שלך'), maybe: tr('From what you told us, it may fit', 'לפי מה שסיפרת, ייתכן שזה מתאים'),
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
      certificate: [tr('Discharge certificate', 'תעודת השחרור'), p => !p.service.certificate],
      date: [tr('Discharge date', 'תאריך השחרור'), (p, d) => d.mode !== 'pre' && d.monthsSinceDischarge == null],
      groups: [tr('Groups (lone soldier, oleh…)', 'קבוצות (בודד, עולה…)'), p => !Object.keys(p.groups || {}).some(k => k !== 'woundedRecognized' && p.groups[k] === true)],
      home: [tr('Locality (from the list)', 'יישוב מגורים (מהרשימה)'), p => p.home.priorityArea == null && !p.home.locality && !p.home.region],
      reserve: [tr('Reserve duty', 'מילואים'), p => !p.reserve.status || (/^yes/.test(p.reserve.status) && !p.reserve.daysSinceOct23)],
      living: [tr('Housing', 'מגורים'), p => !p.living.type]
    };
    const ELIG_GAP = {mode: 'status', serviceType: 'service', certificate: 'certificate', withinYears: 'date', groups: 'groups', periphery: 'home', region: 'home', localities: 'home', reservist: 'reserve', living: 'living'};
    const eligGaps = (el, out) => { Object.keys(el || {}).forEach(k => { if (k === 'anyOf') (el.anyOf || []).forEach(b => eligGaps(b, out)); else if (ELIG_GAP[k]) out.add(ELIG_GAP[k]); }); return out; };
    // rows: records with elig whose status is "check"; returns [[gapId, label, count], …] most useful first
    function profileGaps(rows) {
      let p = null, d = {}; try { p = window.TCProfile && window.TCProfile.get(); d = (window.TCProfile && window.TCProfile.derived()) || {}; } catch (_) {}
      if (!p) return [];
      // a detail counts as missing only while its sign-up question was never answered: an answer of
      // "don't know", "prefer not to say" or a skipped field is the person's choice and is never asked again (owner, 3 Dec 2026)
      const Q4 = {status: 'q2', date: 'q2', service: 'q3', certificate: 'q4', reserve: 'q5', home: 'q8', living: 'q9', groups: 'q10'};
      const asked = id => { try { return !!(window.TCOnboardingAnswered && window.TCOnboardingAnswered(id, p)); } catch (_) { return false; } };
      const n = {};
      rows.forEach((e, i) => eligGaps(e.elig, new Set()).forEach(g => { if (GAP[g] && !asked(Q4[g]) && GAP[g][1](p, d)) (n[g] = n[g] || new Set()).add(i); }));
      return Object.keys(n).map(g => [g, GAP[g][0], n[g].size, n[g]]).sort((a, b) => b[2] - a[2]);
    }
    function gapsCard(rows, what) {
      const g = profileGaps(rows).slice(0, 3); if (!g.length) return null;
      const total = new Set([].concat(...g.map(x => [...x[3]]))).size; // each item counted once
      return h('section', {class: 'plus-card bn-gaps'},
        h('h2', {}, tr('Make your match sharper', 'לדייק את ההתאמה')),
        h('p', {class: 'plus-muted'}, tr('Some ' + what + ' are still marked "worth checking" because a detail about you is missing. To find out if they fit, answer these questions:', 'חלק מה' + what + ' עדיין מסומנות "כדאי לבדוק", כי חסר לנו פרט עליך. כדי לדעת אם הן מתאימות לך, אפשר לענות על השאלות האלה:')),
        h('div', {class: 'bn-gap-list'}, ...g.map(x => h('span', {class: 'bn-gap'}, x[1] + ' · ' + x[2]))),
        // opens exactly the missing questions, one after another, and comes back here (owner, 3 Dec 2026)
        btn(tr('Answer these questions', 'לענות על השאלות האלה'), () => {
          const Q = {status: 'q2', date: 'q2', service: 'q3', certificate: 'q4', reserve: 'q5', home: 'q8', living: 'q9', groups: 'q10'};
          const back = /מלג|cholarship/.test(what) ? 'scholarships' : 'matches';
          const ids = profileGaps(rows).map(x => Q[x[0]]).filter(Boolean);
          if (!(window.TCOnboardingAsk && window.TCOnboardingAsk(ids, back))) showPage('onboarding');
        }, 'plus-btn primary'),
        h('p', {class: 'plus-muted bn-gap-note'}, tr('Up to ' + total + ' of them will get a clear answer: fits or does not fit. Your answers stay on your phone.', 'עד ' + total + ' מהן יקבלו תשובה ברורה, מתאים או לא מתאים. התשובות נשארות בטלפון שלך.')));
    }
    const checkText = notes => { const r = (notes || []).filter(n => /^check_/.test(n)).map(n => CHECK_LABEL[n.slice(6)]).filter(Boolean); return r.length ? tr('Depends on a detail we don\'t have: ', 'תלוי בפרט שאין לנו: ') + r.join(', ') : ''; };

    /* ================= CONTACTS (verified 26 Nov 2026) ================= */
    /* Phone lines and places — the v6 contacts database (maagarim-v6/existing/contacts.v6.json → data/contacts.v6.js):
       153 lines with hours, channels, branches, region and the benefits each one handles (handlesIds). */
    const C6 = o => o ? (typeof o === 'string' ? o : tr(o.en || o.he || '', o.he || o.en || '')) : '';
    const DAYS = {'sun-thu': tr('Sun–Thu', 'א׳–ה׳'), 'sun-fri': tr('Sun–Fri', 'א׳–ו׳'), 'sun-wed': tr('Sun–Wed', 'א׳–ד׳'), 'fri': tr('Fri', 'ו׳'), 'sat': tr('Sat', 'שבת'), 'thu': tr('Thu', 'ה׳'),
      'sun': tr('Sun', 'א׳'), 'mon': tr('Mon', 'ב׳'), 'tue': tr('Tue', 'ג׳'), 'wed': tr('Wed', 'ד׳'), 'daily': tr('Every day', 'כל יום'), 'all': tr('Every day', 'כל יום'), '24/7': tr('24/7', '24/7')};
    const hourRange = x => x.from === '00:00' && (x.to === '24:00' || x.to === '23:59') ? tr('24 hours', '24 שעות') : x.from + '–' + x.to;
    const hoursText = hs => (Array.isArray(hs) ? hs : []).filter(x => x && x.from && x.to).map(x => (DAYS[x.days] || '') + ' ' + hourRange(x)).join(', ').trim();
    const CONTACTS = ((window.TC_V6_CONTACTS && window.TC_V6_CONTACTS.contacts) || []).map(c => {
      const hrs = hoursText(c.hours), ch = c.channels || {};
      const extras = [ch.whatsapp && ch.whatsapp !== c.tel ? tr('WhatsApp ', 'וואטסאפ ') + ch.whatsapp : '', ch.ext ? tr('ext. ', 'שלוחה ') + ch.ext : '', ch.email ? ch.email : ''].filter(Boolean);
      const extra = [hrs].concat(extras).filter(Boolean).join(' · ');
      return {id: c.id, group: c.group, type: c.type, name: C6(c.name), tel: c.tel || ch.phone || '', note: [C6(c.note), extra].filter(Boolean).join(' · '),
        about: C6(c.note), hoursTxt: hrs, extras, hours: Array.isArray(c.hours) ? c.hours : [],
        url: c.url || ch.web || ch.form || ch.chat || '', isChat: !!ch.chat && (c.url || ch.web || ch.form || ch.chat) === ch.chat, elig: c.elig || {}, needs: c.needs || [], region: c.region || [], handlesIds: c.handlesIds || [],
        city: C6(c.branches && c.branches[0] && c.branches[0].city) || '', address: C6(c.branches && c.branches[0] && c.branches[0].address) || '', localityId: c.localityId || ''};
    });
    const PLACES = ((window.TC_V6_CONTACTS && window.TC_V6_CONTACTS.placeTypes) || []).map(p => [C6(p.label), p.mapQuery]);
    function vcf() {
      return CONTACTS.filter(c => c.tel).map(c => ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + c.name, 'ORG:Momentum Companion', 'TEL;TYPE=VOICE:' + c.tel, c.url ? 'URL:' + c.url : '', 'END:VCARD'].filter(Boolean).join('\r\n')).join('\r\n');
    }
    /* "Open now" comes only from a line's published hours, in Israel time and for a regular week (owner, 3 Dec 2026:
       the phone book should feel alive). A line without published hours shows nothing; holidays are not known. */
    const DAYSET = {'sun-thu': [0, 1, 2, 3, 4], 'sun-fri': [0, 1, 2, 3, 4, 5], 'sun-wed': [0, 1, 2, 3], fri: [5], sat: [6], thu: [4], sun: [0], mon: [1], tue: [2], wed: [3], daily: [0, 1, 2, 3, 4, 5, 6], all: [0, 1, 2, 3, 4, 5, 6], '24/7': [0, 1, 2, 3, 4, 5, 6]};
    const hmOf = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : null; };
    function ilNow() {
      try {
        const p = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Jerusalem', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(new Date());
        const g = t => (p.find(x => x.type === t) || {}).value, d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
        if (d >= 0) return {d, m: (+g('hour') % 24) * 60 + +g('minute')};
      } catch (_) {}
      const n = new Date(); return {d: n.getDay(), m: n.getHours() * 60 + n.getMinutes()};
    }
    const hoursOf = c => (c.hours || []).filter(x => x && DAYSET[x.days] && hmOf(x.from) != null && hmOf(x.to) != null);
    function openState(c) {
      const hs = hoursOf(c); if (!hs.length) return null;
      if (hs.some(x => DAYSET[x.days].length === 7 && hmOf(x.from) === 0 && hmOf(x.to) >= 1439)) return {open: true, always: true};
      const now = ilNow(), on = hs.find(x => DAYSET[x.days].indexOf(now.d) >= 0 && now.m >= hmOf(x.from) && now.m < hmOf(x.to));
      if (on) return {open: true, until: on.to, soon: hmOf(on.to) - now.m <= 45};
      for (let k = 0; k < 8; k++) {
        const d = (now.d + k) % 7, nx = hs.filter(x => DAYSET[x.days].indexOf(d) >= 0 && (k > 0 || hmOf(x.from) > now.m)).sort((a, b) => hmOf(a.from) - hmOf(b.from))[0];
        if (nx) return {open: false, inDays: k, day: d, at: nx.from};
      }
      return {open: false};
    }
    const DAYNAME = d => tr(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d], ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][d]);
    function openLabel(s) {
      if (!s) return '';
      if (s.always) return tr('Open 24 hours', 'זמין 24 שעות');
      if (s.open) return tr('Open now, until ' + s.until, 'פתוח עכשיו, עד ' + s.until);
      if (s.at == null) return tr('Closed now', 'סגור עכשיו');
      if (s.inDays === 0) return tr('Closed, opens today at ' + s.at, 'סגור, נפתח היום ב-' + s.at);
      if (s.inDays === 1) return tr('Closed, opens tomorrow at ' + s.at, 'סגור, נפתח מחר ב-' + s.at);
      return tr('Closed, opens on ' + DAYNAME(s.day) + ' at ' + s.at, 'סגור, נפתח ביום ' + DAYNAME(s.day) + ' ב-' + s.at);
    }
    const CT_ICON = {hotline: 'phone', district_office: 'building', branch: 'building', authority: 'shield', gov: 'shield', ngo: 'heart', youth_center: 'users', emergency: 'lifebuoy'};
    const ctFam = c => c.group === 'emergency' ? 'sos' : c.type === 'youth_center' ? 'local' : c.group === 'support' ? 'support' : 'rights';
    const telHref = t => window.TCSupport ? window.TCSupport.href(t) : 'tel:' + String(t).replace(/[^\d*#+]/g, '');
    const NEED_WORD = {rights: tr('rights', 'זכויות'), money: tr('money', 'כסף'), direction: tr('direction', 'כיוון'), lonely: tr('loneliness', 'בדידות'), job: tr('work', 'עבודה'), mood: tr('mood', 'מצב רוח'), housing: tr('housing', 'דיור')};

    function contacts() {
      const wrap = h('div', {class: 'ph'});
      P.myContacts = Array.isArray(P.myContacts) ? P.myContacts : [];
      // catalog v5 §ט.3: lines that are "no" for this person move to "More lines" at the end; emergency is never filtered or sorted
      const conStatus = c => (c.group === 'emergency' || !c.elig) ? 'fit' : ((EV({elig: c.elig}) || {}).status || 'check');
      const myNeeds = (() => { try { return (window.TCProfile.get().needs.selected) || []; } catch (_) { return []; } })();
      // lone-hesder: for lone soldiers, olim and hesder students their own lines come first, in the order the brief sets
      let LH_WHO = '';
      const LH_ORDER = (() => { try { const pp = window.TCProfile.get(), dd = window.TCProfile.derived(), lone = !!pp.groups.lone, oleh = !!pp.groups.oleh, hes = pp.service.track === 'hesder', ds = dd.daysSinceDischarge;
        LH_WHO = lone ? tr('For lone soldiers', 'לחיילים בודדים') : hes ? tr('For hesder students', 'לבני ישיבות ההסדר') : '';
        return [].concat(lone ? ['ct_agaf_lone', 'ct_idf_lone_center'] : [], lone && oleh ? ['ct_nbn_lone', 'ct_kenafayim', 'ct_aliyah_ministry', 'ct_moia_students'] : [],
          lone && !oleh ? ['ct_yated', 'ct_yated_army_society'] : [], lone && ds != null && ds >= 31 && ds <= 60 ? ['ct_mofet_grant_whatsapp'] : [], hes ? ['ct_hesder_association', 'ct_shaar_laatid'] : []); } catch (_) { return []; } })();
      const lhRank = c => { const i = LH_ORDER.indexOf(c.id); return i < 0 ? 0 : 100 - i; };
      const needHits = c => (c.needs || []).filter(n => myNeeds.includes(n));
      const conScore = c => lhRank(c) * 10 + needHits(c).length;
      // where the person lives decides which youth centre and which branches come first (the rest are folded below)
      const place = (window.MomentumV6 && window.MomentumV6.myPlace) ? window.MomentumV6.myPlace() : {name: '', loc: null, region: ''};
      const myYouth = place.loc && place.loc.youth;
      const nm = x => String(x || '').replace(/[-־\s"'׳״]/g, '');
      const local = c => c.type === 'youth_center' || c.type === 'branch' || c.type === 'district_office';
      const mineLocal = c => (c.type === 'youth_center' && myYouth && c.id === myYouth) || (c.type !== 'youth_center' && place.name && c.city && nm(c.city) === nm(place.name));
      const inArea = c => !place.region || !c.region.length || c.region.indexOf('all') >= 0 || c.region.indexOf(place.region) >= 0;
      const shownHere = c => !local(c) ? inArea(c) : (mineLocal(c) || (c.type !== 'youth_center' && inArea(c) && !CONTACTS.some(x => x.type === c.type && mineLocal(x))));
      const nearMe = CONTACTS.filter(c => local(c) && mineLocal(c));
      const groupRows = g => CONTACTS.filter(c => c.group === g && conStatus(c) !== 'no' && shownHere(c) && !nearMe.includes(c)).map((c, i) => [c, i])
        .sort((a, b) => (local(a[0]) - local(b[0])) || (conScore(b[0]) - conScore(a[0])) || (a[1] - b[1])).map(x => x[0]);
      const supportRows = groupRows('support'), rightsRows = groupRows('rights');
      const sos = CONTACTS.filter(c => c.group === 'emergency' && c.tel);
      const moreLines = CONTACTS.filter(c => c.group !== 'emergency' && conStatus(c) === 'no');
      const otherPlaces = CONTACTS.filter(c => c.group !== 'emergency' && conStatus(c) !== 'no' && !shownHere(c) && !nearMe.includes(c));
      const town = (() => { let t = ''; try { const hm = window.TCProfile && window.TCProfile.get().home; t = (hm && (hm.livesElsewhere && hm.actualLocality ? hm.actualLocality : hm.locality)) || ''; if (t && !he() && window.TC_LOCALITY_EN) t = window.TC_LOCALITY_EN(t); } catch (_) {} return t; })();
      const placeName = place.name ? (he() ? place.name : (window.TC_LOCALITY_EN ? window.TC_LOCALITY_EN(place.name) : place.name)) : '';
      const focus = window.__xFocus && CONTACTS.some(c => c.id === window.__xFocus) ? window.__xFocus : '';
      const S = {f: 'all', q: '', open: {}};
      if (focus) S.open[focus] = true;

      // one row: the name opens the details, the number calls straight away
      const ctRow = (c, opt) => {
        opt = opt || {};
        const id = opt.mine ? 'mine-' + opt.idx : c.id, st = opt.mine ? null : openState(c), fam = opt.mine ? 'mine' : ctFam(c);
        const pad = h('div', {class: 'ph-pad'}), more = h('div', {class: 'ph-more', inert: ''}, h('div', {class: 'ph-more-in'}, pad));
        const head = h('button', {type: 'button', class: 'ph-open', 'aria-expanded': 'false'},
          h('span', {class: 'ph-ico', 'aria-hidden': 'true'}, icon(opt.mine ? 'person' : (CT_ICON[c.type] || 'phone'))),
          h('span', {class: 'ph-txt'}, h('span', {class: 'ph-name'}, c.name),
            c.about ? h('span', {class: 'ph-sub'}, c.about) : (c.address ? h('span', {class: 'ph-sub'}, c.address) : null),
            st ? h('span', {class: 'ph-st' + (st.open ? ' is-open' : '') + (st.soon ? ' is-soon' : '')}, openLabel(st)) : null,
            opt.no ? h('span', {class: 'ph-st is-no'}, tr('Probably not for you', 'כנראה לא בשבילך')) : null),
          h('span', {class: 'ph-chev', 'aria-hidden': 'true'}));
        const url = webUrl(c.url);
        const callA = c.tel ? h('a', Object.assign({class: 'ph-call', href: telHref(c.tel), 'aria-label': tr('Call ', 'להתקשר: ') + c.name + ', ' + c.tel}, c.group === 'support' ? {'data-no-track': ''} : {}), icon('phone'), h('bdi', {dir: 'ltr'}, c.tel))
          : url ? h('a', {class: 'ph-call is-web', href: url, target: '_blank', rel: 'noopener', 'aria-label': (c.isChat ? tr('Open the chat: ', 'לפתוח את הצ\'אט: ') : tr('Open the site: ', 'לפתוח את האתר: ')) + c.name}, icon(c.isChat ? 'chat' : 'linkic'), h('span', {}, c.isChat ? tr('Chat', 'צ\'אט') : tr('Site', 'אתר'))) : null;
        const row = h('li', {class: 'ph-row ph-f-' + fam, 'data-xid': opt.mine ? null : c.id}, h('div', {class: 'ph-line'}, head, callA), more);
        const fill = () => {
          if (pad.firstChild) return;
          if (c.about && c.about.length > 70) pad.append(h('p', {class: 'ph-about'}, c.about));
          const bar = opt.mine ? null : dayBar(c);
          if (bar) pad.append(bar);
          const facts = [c.hoursTxt ? [tr('Hours', 'שעות'), c.hoursTxt] : null, (c.extras || []).length ? [tr('Also', 'עוד'), c.extras.join(', ')] : null,
            c.address ? [tr('Address', 'כתובת'), c.address + (c.city && c.address.indexOf(c.city) < 0 ? ', ' + c.city : '')] : null].filter(Boolean);
          if (facts.length) pad.append(h('dl', {class: 'ph-facts'}, ...facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));
          const acts = h('div', {class: 'ph-acts'});
          if (c.tel && url) acts.append(h('a', {class: 'mp-act', href: url, target: '_blank', rel: 'noopener'}, icon(c.isChat ? 'chat' : 'linkic'), c.isChat ? tr('Open the chat', 'לפתוח צ\'אט') : tr('Website', 'לאתר')));
          if (c.address) { const q = c.address + (c.city && c.address.indexOf(c.city) < 0 ? ' ' + c.city : ''); acts.append(h('a', {class: 'mp-act', href: 'https://waze.com/ul?q=' + encodeURIComponent(q), target: '_blank', rel: 'noopener'}, icon('map'), tr('Navigate', 'ניווט'))); }
          if (c.tel) acts.append(h('button', {type: 'button', class: 'mp-act', onclick: () => { try { navigator.clipboard.writeText(c.tel).then(() => toast(tr('Number copied', 'המספר הועתק')), () => toast(tr('Could not copy', 'לא הצלחתי להעתיק'))); } catch (_) { toast(tr('Could not copy', 'לא הצלחתי להעתיק')); } }}, icon('clip'), tr('Copy the number', 'העתקת המספר')));
          if (opt.mine) acts.append(h('button', {type: 'button', class: 'mp-act', onclick: () => { P.myContacts.splice(opt.idx, 1); store(); Object.keys(S.open).forEach(k => { if (/^mine-/.test(k)) delete S.open[k]; }); paint(); }}, tr('Remove from my list', 'להסיר מהרשימה')));
          if (!opt.mine && !P.infoOnly && typeof openTopic === 'function') acts.append(h('button', {type: 'button', class: 'mp-act is-main', onclick: () => openTopic(c.group === 'support' ? 'support' : 'rights',
            tr('How can "' + c.name + '" help me, and what should I have ready before I call?', 'במה "' + c.name + '" יכולים לעזור לי, ומה כדאי להכין לפני שמתקשרים?'))}, icon('chat'), tr('Ask the Companion about this', 'לשאול את המלווה על זה')));
          pad.append(acts);
        };
        const setOpen = open => {
          if (open) fill();
          row.classList.toggle('is-open', open); head.setAttribute('aria-expanded', String(open)); S.open[id] = open;
          if (open) more.removeAttribute('inert'); else more.setAttribute('inert', '');
        };
        head.addEventListener('click', () => setOpen(!row.classList.contains('is-open')));
        if (S.open[id]) setOpen(true);
        return row;
      };

      // today's opening hours on a 24-hour line, with a mark for now
      function dayBar(c) {
        const hs = hoursOf(c); if (!hs.length) return null;
        const now = ilNow(), today = hs.filter(x => DAYSET[x.days].indexOf(now.d) >= 0);
        const st = openState(c);
        const track = h('div', {class: 'ph-day-track'});
        today.forEach(x => { const a = hmOf(x.from) / 14.4, b = Math.min(1440, hmOf(x.to)) / 14.4, s = h('i', {}); s.style.insetInlineStart = a + '%'; s.style.width = Math.max(0, b - a) + '%'; track.append(s); });
        const mark = h('b', {class: 'ph-day-now'}); mark.style.insetInlineStart = (now.m / 14.4) + '%'; track.append(mark);
        const said = today.length ? today.map(x => x.from + '–' + x.to).join(', ') : tr('closed today', 'סגור היום');
        return h('div', {class: 'ph-day', role: 'img', 'aria-label': tr('Hours today: ', 'שעות היום: ') + said + (st ? '. ' + openLabel(st) : '')},
          h('div', {class: 'ph-day-h', 'aria-hidden': 'true'}, h('span', {}, tr('Today', 'היום')), h('span', {}, said)), track,
          h('div', {class: 'ph-day-ticks', 'aria-hidden': 'true'}, ...['00', '06', '12', '18', '24'].map(t => h('span', {}, t))));
      }

      // the speed dial: a balanced handful for this person, one tap to call (owner, 3 Dec 2026: personal and focused).
      // Their own group's lines first, then the Division's district office and the youth centre where they live,
      // then one general line for each need they named. Each tile says why it is there.
      const why = new Map(), dial = [];
      const openToAll = c => !c.elig || !Object.keys(c.elig).length;
      const fitOk = c => !!(c && c.tel && (openToAll(c) || conStatus(c) === 'fit'));
      const push = (c, reason) => { if (!fitOk(c) || dial.length >= 4 || dial.indexOf(c) >= 0 || dial.some(d => d.tel === c.tel)) return; dial.push(c); if (reason) why.set(c, reason); };
      [].concat(supportRows, rightsRows).filter(c => lhRank(c) > 0).sort((a, b) => lhRank(b) - lhRank(a)).slice(0, 2).forEach(c => push(c, LH_WHO));
      const here = placeName ? tr('In ' + placeName, 'ב' + placeName) : tr('Near you', 'קרוב אליך');
      push(nearMe.find(c => c.type === 'district_office'), here);
      push(nearMe.find(c => c.type === 'youth_center'), here);
      const GENERAL = {mood: 'ct_eran', lonely: 'ct_eran', money: 'ct_agaf', rights: 'ct_agaf', direction: 'ct_agaf', job: 'ct_employment_service', housing: 'ct_housing_line'};
      const pool = CONTACTS.filter(c => (c.group === 'support' || c.group === 'rights') && !local(c) && fitOk(c) && shownHere(c));
      myNeeds.forEach(n => { const g = pool.find(c => c.id === GENERAL[n]); const c = g && dial.indexOf(g) < 0 && !dial.some(d => d.tel === g.tel) ? g : pool.find(c1 => (c1.needs || []).indexOf(n) >= 0 && c1.tel && dial.indexOf(c1) < 0 && !dial.some(d => d.tel === c1.tel));
        push(c, tr('Helps with ', 'עוזרים ב') + (NEED_WORD[n] || n)); });
      const dialPersonal = dial.length >= 2;
      if (!dialPersonal) { dial.length = 0; why.clear(); rightsRows.filter(c => c.tel && c.type === 'hotline').slice(0, 4).forEach(c => dial.push(c)); }
      // the number calls; the name opens the line's details in its own list
      const homeOf = c => nearMe.includes(c) ? 'near' : c.group === 'support' ? 'support' : 'rights';
      const tile = c => { const st = openState(c), reason = why.get(c) || '';
        return h('div', {class: 'ph-dial ph-f-' + ctFam(c)},
          h('a', Object.assign({class: 'ph-dial-call', href: telHref(c.tel), 'aria-label': tr('Call ', 'להתקשר: ') + c.name + ', ' + c.tel}, c.group === 'support' ? {'data-no-track': ''} : {}),
            icon('phone'), h('bdi', {class: 'ph-dial-num', dir: 'ltr'}, c.tel)),
          h('button', {type: 'button', class: 'ph-dial-info', 'aria-label': tr('Details: ', 'פרטים: ') + c.name, onclick: () => {
            S.f = homeOf(c); S.q = ''; input.value = ''; S.open[c.id] = true; paint();
            const r = listBox.querySelector('[data-xid="' + c.id + '"]'); if (r) try { r.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (_) {} }},
            h('span', {class: 'ph-dial-name'}, c.name),
            h('span', {class: 'ph-dial-foot'}, h('span', {class: 'ph-dial-meta'}, reason ? h('span', {class: 'ph-dial-why'}, reason) : null, st ? h('span', {class: 'ph-st' + (st.open ? ' is-open' : '')}, openLabel(st)) : null),
              h('span', {class: 'ph-chev ph-chev-side', 'aria-hidden': 'true'})))); };

      // controls
      const input = h('input', {type: 'search', class: 'xp-q ph-q', placeholder: tr('Search: a name, a subject or a town', 'חיפוש: שם, נושא או עיר'), 'aria-label': tr('Search the numbers', 'חיפוש במספרים'), enterkeyhint: 'search', autocomplete: 'off'});
      const chips = h('div', {class: 'ph-chips', role: 'group', 'aria-label': tr('Show', 'להציג')});
      const listBox = h('div', {class: 'ph-list', 'aria-live': 'polite'});
      const ul = (rows, o) => h('ul', {class: 'ph-ul'}, rows.map((c, i) => ctRow(c, typeof o === 'function' ? o(c, i) : o)));
      // a long list opens with its first few; the rest is one tap away (owner, 3 Dec 2026: organized, not flooded)
      const SHORT = 6; S.all = {};
      const capped = (key, rows) => { if (S.all[key] || rows.length <= SHORT + 2 || (focus && rows.some(c => c.id === focus))) return [ul(rows)];
        const box = ul(rows.slice(0, SHORT));
        return [box, h('button', {type: 'button', class: 'ph-showall', onclick: () => { S.all[key] = true; paint(); }}, tr('Show all ' + rows.length, 'להציג את כל ה-' + rows.length))]; };
      const notDial = rows => focus ? rows : rows.filter(c => dial.indexOf(c) < 0); // a line opened from elsewhere is shown in its own list
      const sec = (title, ...body) => h('section', {class: 'ph-sec'}, h('h3', {class: 'ph-h'}, title), ...body.filter(Boolean));
      const openNow = () => [].concat(nearMe, supportRows, rightsRows).filter(c => { const s = openState(c); return s && s.open; });
      const hay = c => [c.name, c.about, c.city, c.address, (c.extras || []).join(' ')].join(' ');
      const findIt = (text, q) => { try { if (window.MomentumSearch && window.MomentumSearch.match) return window.MomentumSearch.match(text, q); } catch (_) {} return String(text).toLowerCase().indexOf(String(q).toLowerCase()) >= 0; };

      const mineSec = () => {
        const nmIn = h('input', {type: 'text', maxlength: '40', placeholder: tr('Who (e.g. youth-centre counsellor)', 'מי (למשל: רכזת במרכז הצעירים)'), 'aria-label': tr('Name', 'שם')});
        const phIn = h('input', {type: 'tel', maxlength: '20', inputmode: 'tel', dir: 'ltr', placeholder: '05X-XXXXXXX', 'aria-label': tr('Phone', 'טלפון')});
        const msg = h('small', {class: 'plus-muted', 'aria-live': 'polite'});
        // what was typed but not added yet stays (QA, 3 Dec 2026: leaving the screen lost it)
        const dr = P.myContactDraft || {}; nmIn.value = dr.name || ''; phIn.value = dr.tel || '';
        const keepDraft = () => { P.myContactDraft = {name: nmIn.value.slice(0, 40), tel: phIn.value.slice(0, 20)}; store(); };
        nmIn.addEventListener('input', keepDraft); phIn.addEventListener('input', keepDraft);
        const startOpen = !!(dr.name || dr.tel) || !P.myContacts.length && S.f === 'mine';
        const form = h('div', {class: 'ph-add-form', hidden: !startOpen}, nmIn, phIn, btn(tr('Add', 'להוסיף'), () => {
          const name = nmIn.value.trim(), tel = phIn.value.trim();
          if (!name || !/^[+\d][\d\s*#-]{2,19}$/.test(tel)) { msg.textContent = tr('Add a name and a phone number.', 'להוסיף שם ומספר טלפון.'); return; }
          P.myContacts.push({name: name.slice(0, 40), tel: tel.slice(0, 20)}); P.myContactDraft = null; store(); paint();
        }, 'plus-btn primary'), msg);
        const addBtn = h('button', {type: 'button', class: 'ph-add-btn', 'aria-expanded': String(startOpen), onclick: () => { form.hidden = !form.hidden; addBtn.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) nmIn.focus(); }}, h('span', {class: 'ph-plus', 'aria-hidden': 'true'}), tr('Add a number', 'להוסיף מספר'));
        return sec(tr('My personal numbers', 'המספרים האישיים שלי'),
          P.myContacts.length ? ul(P.myContacts, (c, i) => ({mine: true, idx: i})) : h('p', {class: 'ph-empty'}, tr('The people who help you, a counsellor, an employer, a fund coordinator. Saved only on this phone.', 'האנשים שעוזרים לך: רכזת, מעסיק, רכז מלגה. נשמר רק בטלפון הזה.')),
          h('div', {class: 'ph-add'}, addBtn, form));
      };
      const placesSec = () => sec(town ? tr('Find a place near me, ' + town, 'למצוא מקום קרוב אליי, ' + town) : tr('Find a place near me', 'למצוא מקום קרוב אליי'),
        h('ul', {class: 'ph-ul ph-places'}, PLACES.map(([label, q0]) => { const q = town ? q0 + ' ' + town : q0;
          return h('li', {class: 'ph-place'}, h('span', {class: 'ph-ico', 'aria-hidden': 'true'}, icon('map')), h('span', {class: 'ph-name'}, label),
            h('span', {class: 'ph-place-go'}, h('a', {class: 'ph-go', href: 'https://waze.com/ul?q=' + encodeURIComponent(q), target: '_blank', rel: 'noopener'}, 'Waze'),
              h('a', {class: 'ph-go', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q), target: '_blank', rel: 'noopener'}, tr('Maps', 'מפות')))); })),
        h('p', {class: 'ph-fine'}, tr('Maps open with a search; your location is used only by the maps app, not by us.', 'המפות נפתחות עם חיפוש. המיקום שלך משמש רק את אפליקציית המפות, לא אותנו.')));
      const folded = (title, rows, o) => rows.length ? h('details', {class: 'ph-fold'}, h('summary', {}, h('span', {}, title), h('span', {class: 'ph-n'}, String(rows.length))), ul(rows, o)) : null;

      const FILTERS = () => [['all', tr('All', 'הכול'), 0], nearMe.length ? ['near', tr('Near you', 'קרוב אליך'), nearMe.length] : null,
        ['support', tr('Emotional support', 'תמיכה רגשית'), supportRows.length], ['rights', tr('Rights and money', 'זכויות וכסף'), rightsRows.length],
        ['open', tr('Open now', 'פתוח עכשיו'), openNow().length], ['mine', tr('Mine', 'שלי'), P.myContacts.length]].filter(f => f && (f[0] === 'all' || f[0] === 'mine' || f[2] > 0));
      const paint = () => {
        const q = S.q.trim(), out = [];
        chips.replaceChildren(...FILTERS().map(([k, label, n]) => h('button', {type: 'button', class: 'ph-chip' + (S.f === k && !q ? ' on' : ''), 'aria-pressed': String(S.f === k && !q),
          onclick: () => { S.f = k; if (q) { S.q = ''; input.value = ''; } paint(); }}, h('span', {}, label), k === 'all' ? null : h('span', {class: 'ph-n'}, String(n)))));
        if (q) {
          const hits = CONTACTS.filter(c => findIt(hay(c), q)), mine = P.myContacts.map((c, i) => [c, i]).filter(([c]) => findIt(c.name + ' ' + c.tel, q));
          out.push(h('p', {class: 'ph-count'}, hits.length + mine.length ? tr((hits.length + mine.length) + ' results', (hits.length + mine.length) + ' תוצאות') : tr('Nothing found for "' + q + '". Try another word, or a town.', 'לא נמצא משהו עבור "' + q + '". אפשר לנסות מילה אחרת, או שם של עיר.')));
          if (mine.length) out.push(h('ul', {class: 'ph-ul'}, mine.map(([c, i]) => ctRow(c, {mine: true, idx: i}))));
          if (hits.length) out.push(ul(hits, c => ({no: moreLines.includes(c)})));
        } else if (S.f === 'near') out.push(sec(tr('Near you', 'קרוב אליך') + (placeName ? ', ' + placeName : ''), ul(nearMe)));
        else if (S.f === 'support') out.push(sec(tr('Emotional support', 'תמיכה רגשית'), ul(supportRows)));
        else if (S.f === 'rights') out.push(sec(tr('Rights and money', 'זכויות וכסף'), ul(rightsRows)));
        else if (S.f === 'open') { const rows = openNow(); out.push(sec(tr('Open now', 'פתוח עכשיו'), rows.length ? ul(rows) : h('p', {class: 'ph-empty'}, tr('No line with published hours is open right now.', 'אין כרגע קו פתוח מבין אלה שפרסמו שעות.')),
          h('p', {class: 'ph-fine'}, tr('By the published hours of a regular week, in Israel time. Holidays may differ.', 'לפי שעות הפעילות שפורסמו לשבוע רגיל, בשעון ישראל. בחגים זה עשוי להיות שונה.')))); }
        else if (S.f === 'mine') out.push(mineSec());
        else {
          const nr = notDial(nearMe), sr = notDial(supportRows), rr = notDial(rightsRows);
          if (nr.length) out.push(sec(tr('Near you', 'קרוב אליך') + (placeName ? ', ' + placeName : ''), ul(nr)));
          if (sr.length) out.push(sec(tr('Emotional support', 'תמיכה רגשית'), ...capped('support', sr)));
          if (rr.length) out.push(sec(tr('Rights and money', 'זכויות וכסף'), ...capped('rights', rr)));
          out.push(mineSec(), placesSec());
          out.push(folded(tr('Youth centres and branches in other places', 'מרכזי צעירים וסניפים במקומות אחרים'), otherPlaces), folded(tr('More lines', 'עוד קווים'), moreLines, {no: true}));
        }
        listBox.replaceChildren(...out.filter(Boolean));
      };
      let qt = 0;
      input.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { S.q = input.value; paint(); }, 160); });

      if (sos.length) wrap.append(h('div', {class: 'ph-sos', role: 'group', 'aria-label': tr('Emergency', 'חירום')},
        h('span', {class: 'ph-sos-h'}, icon('lifebuoy'), tr('Emergency', 'חירום')),
        ...sos.map(c => h('a', {class: 'ph-sos-a', href: telHref(c.tel), 'aria-label': tr('Call ', 'להתקשר: ') + c.name + ', ' + c.tel}, h('bdi', {dir: 'ltr'}, c.tel), h('span', {}, c.name)))));
      // "what do you need right now?" (owner, 3 Dec 2026: "upgrade the tools themselves"): pick the problem, get the
      // right lines for it (from what each line handles), open now or not, and what to have ready before calling
      const PROBS = [
        ['grant', tr('Grant or deposit', 'המענק או הפיקדון'), {ids: ['discharge_grant', 'personal_deposit', 'deposit_after_5y', 'hesder_grant_deposit']}, [tr('ID number', 'מספר תעודת זהות'), tr('Your personal (army) number', 'המספר האישי מהצבא'), tr('Access to the personal area on the Division site', 'גישה לאזור האישי באתר האגף')]],
        ['btl', tr('National Insurance, unemployment', 'ביטוח לאומי ודמי אבטלה'), {ids: ['unemployment', 'bituach_leumi_exemption', 'income_support_discharged', 'work_injury_btl']}, [tr('ID number', 'מספר תעודת זהות'), tr('Your discharge date', 'תאריך השחרור'), tr('A letter or confirmation from the employer, if there is one', 'מכתב או אישור מהמעסיק, אם יש')]],
        ['pref', tr('Preferred work', 'עבודה מועדפת'), {ids: ['preferred_work']}, [tr('The employer and the dates you worked', 'שם המעסיק ותאריכי העבודה'), tr('Your payslips', 'תלושי השכר')]],
        ['tax', tr('Tax and credit points', 'מס ונקודות זיכוי'), {ids: ['tax_credit_points']}, [tr('Your latest payslip', 'התלוש האחרון'), tr('The discharge certificate', 'תעודת השחרור')]],
        ['job', tr('Finding work', 'למצוא עבודה'), {needs: ['job']}, [tr('A CV (you can build one in the app)', 'קורות חיים (אפשר לבנות באפליקציה)')]],
        ['dir', tr('Studies and direction', 'לימודים וכיוון'), {needs: ['direction']}, [tr('What interests you (the "find a direction" tool helps)', 'מה מעניין אותך (הכלי "למצוא כיוון" עוזר)')]],
        ['home', tr('Housing', 'דיור'), {needs: ['housing'], ids: ['lone_rent', 'lone_yated_apartments', 'lone_soldier_lodging']}, [tr('The rental contract, if there is one', 'חוזה השכירות, אם יש')]],
        ['talk', tr('It is hard, I want to talk', 'קשה לי, רוצה לדבר'), {needs: ['mood', 'lonely']}, []]
      ];
      const forProb = pr => { const q = pr[2];
        return CONTACTS.filter(c => c.group !== 'emergency' && fitOk(c) && (shownHere(c) || nearMe.includes(c)) && (((q.ids || []).some(id => (c.handlesIds || []).indexOf(id) >= 0)) || ((q.needs || []).some(n => (c.needs || []).indexOf(n) >= 0))))
          .map((c, i) => [c, i]).sort((a, b) => (conScore(b[0]) - conScore(a[0])) || (a[1] - b[1])).map(x => x[0]).filter((c, i, arr) => arr.findIndex(d => d.tel === c.tel) === i).slice(0, 3); };
      const probs = PROBS.filter(pr => forProb(pr).length);
      if (probs.length && !focus) {
        const res = h('div', {class: 'ph-prob-res', 'aria-live': 'polite'});
        const pick = h('div', {class: 'ph-prob-chips', role: 'group', 'aria-label': tr('What do you need?', 'במה צריך עזרה?')});
        const show = key => {
          [...pick.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === key)));
          const pr = probs.find(x => x[0] === key); if (!pr) { res.replaceChildren(); return; }
          const rows = forProb(pr);
          res.replaceChildren(h('div', {class: 'ph-dials'}, rows.map(tile)),
            pr[3].length ? h('div', {class: 'ph-prep'}, h('b', {}, tr('Have this ready before you call:', 'כדאי שיהיה מוכן לפני השיחה:')), h('ul', {}, pr[3].map(x => h('li', {}, x))))
              : h('p', {class: 'ph-prep'}, tr('Nothing to prepare. You can simply call.', 'לא צריך להכין כלום. אפשר פשוט להתקשר.')));
        };
        probs.forEach(pr => pick.append(h('button', {type: 'button', class: 'ph-prob', 'data-k': pr[0], 'aria-pressed': 'false', onclick: e => { const on = e.currentTarget.getAttribute('aria-pressed') === 'true'; show(on ? '' : pr[0]); }}, pr[1])));
        wrap.append(txCard(tr('What do you need help with?', 'במה צריך עזרה עכשיו?'), 'help', h('p', {class: 'tx-lead'}, tr('Pick the subject, and see who handles it, whether they are open now, and what to have ready.', 'בוחרים נושא, ורואים מי מטפל בזה, אם פתוח עכשיו ומה להכין.')), pick, res));
      }
      if (dial.length && !focus) wrap.append(h('section', {class: 'ph-sec ph-dialsec'}, h('h3', {class: 'ph-h'}, dialPersonal ? tr('Most relevant to you', 'הכי רלוונטיים לך') : tr('The most useful numbers', 'המספרים הכי שימושיים')),
        h('div', {class: 'ph-dials'}, ...dial.map(tile))));
      wrap.append(h('div', {class: 'ph-tools'}, input, chips), listBox);
      paint();
      wrap.append(h('div', {class: 'mp-actions'}, h('button', {type: 'button', class: 'mp-act', onclick: () => download('momentum-contacts.vcf', 'text/vcard', vcf())}, icon('person'), tr('Save all the numbers to my contacts', 'לשמור את כל המספרים באנשי הקשר'))));
      wrap.append(verify());
      return wrap;
    }

    /* ================= SCHOLARSHIPS (checked 27 Nov 2026) =================
       Only an official page counts as a link. Anything not yet confirmed is shown as "To check" — never a Google search. */
    const CHECKED = '2026-11-27';
    /* The scholarships come from the v6 database (maagarim-v6/existing/scholarships.v6.json → data/scholarships.v6.js).
       Each row keeps the shape this page always used (group, kind, inst, degree, name, url, src, desc, who, when, elig,
       tags, checked) plus the v6 facts: opens/closes, amount, volunteering, documents, residency, how many are granted.
       A fact without a source stays null and is never shown as known. */
    const L6 = o => o ? (typeof o === 'string' ? o : tr(o.en || o.he || '', o.he || o.en || '')) : '';
    let SCH_CACHE = null, SCH_LANG = '';
    const SCH = () => SCH_ALL().filter(x => { try { return !(window.TCBenefits && window.TCBenefits.hidden && window.TCBenefits.hidden(x)); } catch (_) { return true; } }); // lone-hesder
    const SCH_ALL = () => {
      const lang = he() ? 'he' : 'en';
      if (SCH_CACHE && SCH_LANG === lang) return SCH_CACHE;
      const V = window.TC_V6_SCHOLARSHIPS;
      SCH_CACHE = (V && Array.isArray(V.items) ? V.items : []).map(x => ({
        id: x.id, registryId: x.registryId || null, group: x.group, kind: x.kind,
        inst: (x.institutions && x.institutions[0] && x.institutions[0].code) || null,
        instName: x.institutions && x.institutions[0] && x.institutions[0].code ? L6(x.institutions[0].name) : '',
        degree: Array.isArray(x.levels) ? x.levels : [], name: L6(x.name), url: x.url || '', src: L6(x.provider),
        desc: L6(x.desc), who: L6(x.who), when: L6(x.when), elig: x.elig || {}, tags: x.tags || {}, checked: x.checked || '',
        opens: x.opens || null, closes: x.closes || null, renewsYearly: x.renewsYearly === true, amount: x.amount || null,
        volunteerHours: x.volunteerHours, volunteerRequired: x.volunteerRequired, servicePeriod: x.servicePeriod || null,
        status: x.status || null, studyFields: x.studyFields || [], fieldsAny: x.fieldsAny === true,
        documents: Array.isArray(x.documents) ? x.documents.map(L6).filter(Boolean) : [], documentsNeedsCheck: x.documentsNeedsCheck === true,
        howManyGranted: x.howManyGranted || null, residency: x.residency || null, audienceDetail: x.audienceDetail || null, eligNote: x.eligNote || null, needsCheck: x.needsCheck, duplicateOf: x.duplicateOf || null
      }));
      SCH_LANG = lang;
      return SCH_CACHE;
    };
    const SCH_GROUPS = () => [['gov', tr('Mimadim and government', 'ממדים וממשלה'), 'gift'], ['periphery', tr('Periphery', 'פריפריה'), 'home'], ['funds', tr('Foundations', 'קרנות'), 'star'], ['institution', tr('Your institution', 'מוסד הלימודים'), 'bulb'], ['city', tr('Municipality', 'עירייה'), 'person']];
    // bug #19: one wording — closes today / tomorrow / in N days
    function closesIn(days) { return days <= 0 ? tr('closes today', 'נסגרת היום') : days === 1 ? tr('closes tomorrow', 'נסגרת מחר') : tr('closes in ' + days + ' days', 'נסגרת בעוד ' + days + ' ימים'); }
    // "closes in N days" / "closed" from the last date in a scholarship's window text — always relative to today
    const MON = {jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11};
    function schEnd(when, closes) {
      if (closes && /^\d{4}-\d{2}-\d{2}$/.test(closes)) { const d = new Date(closes + 'T23:59:00'); if (!isNaN(d)) return d; }
      const t = String(when || '');
      if (/נסגר|closed/i.test(t)) return null; // already stated honestly in the text
      let last = null, m;
      const reHe = /(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)/g; while ((m = reHe.exec(t))) last = new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 23, 59);
      const reEn = /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})/gi; while ((m = reEn.exec(t))) last = new Date(+m[3], MON[m[2].slice(0, 3).toLowerCase()], +m[1], 23, 59);
      return last;
    }
    function schClock(when, closes) {
      const end = schEnd(when, closes); if (!end) return null;
      const days = Math.ceil((end - new Date()) / 864e5);
      if (days < 0) return h('span', {class: 'sch-clock is-closed'}, tr(' · window closed', ' · החלון נסגר'));
      if (days <= 45) return h('span', {class: 'sch-clock is-soon'}, ' · ' + closesIn(days));
      return null;
    }
    // before discharge, the scholarships are for later: keep the ones you like, Home reminds you before they close (owner, 3 Dec 2026)
    function schStageNote() {
      let g = ''; try { g = window.TCProfile.stage().group; } catch (_) {}
      if (g !== 'pre') return null;
      return h('p', {class: 'plus-pill bn-pre bn-stage'}, tr('Before discharge: save the scholarships that interest you to your list, and Home will remind you when one is about to close.', 'לפני השחרור: כדאי לשמור לרשימה שלך את המלגות שמעניינות אותך, והבית יזכיר לך כשמלגה עומדת להיסגר.'));
    }
    function scholarships() {
      const wrap = h('div');
      const q = h('input', {type: 'search', placeholder: tr('Search a scholarship…', 'חיפוש מלגה…'), 'aria-label': tr('Search scholarships', 'חיפוש מלגות')});
      const list = h('div');
      const fmt = d => new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? d + 'T12:00:00' : d).toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', year: 'numeric'});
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
      const toggleSaved = s => { P.schSaved = Array.isArray(P.schSaved) ? P.schSaved : []; const k = P.schSaved.indexOf(s.name); if (k >= 0) P.schSaved.splice(k, 1); else { P.schSaved.push(s.name); try { saveAction(tr('Check scholarship: ', 'לבדוק מלגה: ') + s.name, [s.desc, s.when, s.url].filter(Boolean).join('\n')); } catch (_) {} } store(); try { paintSaved(); } catch (_) {} };
      const star = s => h('button', {type: 'button', class: 'sch-star' + (isSaved(s) ? ' on' : ''), 'aria-pressed': String(isSaved(s)), 'aria-label': isSaved(s) ? tr('Remove from my list', 'להסיר מהרשימה שלי') : tr('Save to my list', 'לשמור ברשימה שלי'), onclick: () => toggleSaved(s)}, isSaved(s) ? '★' : '☆');
      // the full details of one scholarship (opened in place)
      const schDetail = s => {
        const saveBtn = h('button', {type: 'button', class: 'plus-chip sch-save' + (isSaved(s) ? ' on' : ''), 'aria-pressed': String(isSaved(s)),
          onclick: () => { toggleSaved(s); const on = isSaved(s); saveBtn.classList.toggle('on', on); saveBtn.setAttribute('aria-pressed', String(on)); saveBtn.textContent = on ? tr('★ Saved to my list', '★ שמורה ברשימה שלי') : tr('☆ Save to my list', '☆ לשמור ברשימה שלי'); }},
          isSaved(s) ? tr('★ Saved to my list', '★ שמורה ברשימה שלי') : tr('☆ Save to my list', '☆ לשמור ברשימה שלי'));
        const st0 = schStatus(s);
        return [
          st0 === 'check' && schEv(s) && checkText(schEv(s).notes) ? h('p', {class: 'v6-check'}, checkText(schEv(s).notes)) : null,
          s.when ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('When: ', 'מתי: ')), s.when, schClock(s.when, s.closes)) : null,
          h('p', {}, s.desc), s.who ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Who: ', 'למי: ')), s.who) : '',
          (() => { const V = window.MomentumV6; const a = V && s.amount ? V.amountText(s.amount) : '';
            return a ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Amount: ', 'סכום: ')), a, s.amount.note ? ' · ' + V.L(s.amount.note) : '') : (s.amount && s.amount.needsCheck ? h('p', {class: 'plus-sch-meta v6-check'}, tr('Amount: not published — worth checking', 'סכום: לא פורסם — כדאי לבדוק')) : ''); })(),
          s.volunteerHours ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Volunteering: ', 'התנדבות: ')), tr(s.volunteerHours + ' hours', s.volunteerHours + ' שעות')) : (s.volunteerRequired === true ? h('p', {class: 'plus-sch-meta'}, tr('Includes volunteering', 'כולל התנדבות')) : ''),
          s.servicePeriod && s.servicePeriod.from ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Service period: ', 'תקופת שירות: ')), window.MomentumV6.fmtDate(s.servicePeriod.from) + (s.servicePeriod.to ? '–' + window.MomentumV6.fmtDate(s.servicePeriod.to) : '')) : '',
          s.opens ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Opens: ', 'נפתח: ')), window.MomentumV6.fmtDate(s.opens) + (s.renewsYearly ? tr(' · every year', ' · כל שנה') : '')) : '',
          s.instName ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Institution: ', 'מוסד: ')), s.instName) : '',
          s.residency && s.residency.note ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Residence: ', 'מגורים: ')), window.MomentumV6.L(s.residency.note) + (s.residency.localities && s.residency.localities.length ? ' (' + s.residency.localities.join(', ') + ')' : '')) : '',
          s.documents.length ? h('p', {class: 'plus-sch-meta'}, h('b', {}, tr('Documents: ', 'מסמכים: ')), s.documents.join(' · ')) : '',
          h('p', {class: 'plus-sch-meta plus-muted'}, tr('Checked: ', 'נבדק: ') + fmt(s.checked || CHECKED) + (s.src ? ', ' + tr('Source: ', 'מקור: ') + s.src : '')),
          h('div', {class: 'plus-row sch-acts'}, s.url ? ext(tr('To the official page', 'לעמוד הרשמי'), s.url) : h('span', {class: 'plus-badge-check'}, tr('No official page found yet — ask the institution', 'עוד לא נמצא עמוד רשמי, כדאי לשאול את המוסד')), saveBtn)];
      };
      // a few words on why it fits (the full reasons are in the details)
      const SCH_SHORT = {serviceType: tr('Your service type', 'סוג השירות שלך'), certificate: tr('Your certificate', 'תעודת השחרור'), groups: tr('A group you marked', 'קבוצה שסימנת'), periphery: tr('Priority area', 'אזור עדיפות'),
        reservist: tr('Reserves', 'מילואים'), living: tr('Your housing', 'המגורים שלך'), region: tr('Your area', 'האזור שלך'), locality: tr('Your town', 'היישוב שלך')};
      const FL = (window.TCBenefits && window.TCBenefits.tagLabels && window.TCBenefits.tagLabels.fields) || {};
      const daysLeft = s => { const e = schEnd(s.when, s.closes); return e ? Math.ceil((e - new Date()) / 864e5) : null; };
      const schWhy = s => { const out = [], r0 = schEv(s), sf = (() => { try { return (window.TCProfile.get().goals.fields || []).filter(f => f !== 'unsure'); } catch (_) { return []; } })();
        if (r0 && r0.status === 'fit') (r0.notes || []).forEach(n => { if (SCH_SHORT[n] && out.indexOf(SCH_SHORT[n]) < 0) out.push(SCH_SHORT[n]); });
        else if (!r0 && schStatus(s) === 'fit') why(s).slice(0, 2).forEach(w => out.push(w));
        ((s.tags && s.tags.fields) || []).filter(f => sf.indexOf(f) >= 0).slice(0, 1).forEach(f => { if (FL[f]) out.push(tr(FL[f][1], FL[f][0])); });
        const d = daysLeft(s); if (d != null && d >= 0 && d <= 30) out.unshift(closesIn(d));
        return out; };
      const schMeta = s => { const V = window.MomentumV6, a = V && s.amount ? V.amountText(s.amount) : '', d = daysLeft(s);
        const when = d != null && d >= 0 && d <= 90 ? '' : (s.when ? String(s.when).replace(/\s+/g, ' ').slice(0, 48) + (String(s.when).length > 48 ? '…' : '') : '');
        return [a, when, s.kind && KIND_LABEL[s.kind] ? KIND_LABEL[s.kind] : '', s.instName && String(s.name).indexOf(s.instName) < 0 ? s.instName : ''].filter(Boolean).join(' · '); };
      const ORDER = {fit: 0, check: 1, no: 2};
      const toggle = (key, label) => { const c = h('input', {type: 'checkbox'}); c.checked = !!P[key]; c.addEventListener('change', () => { P[key] = c.checked; store(); paint(); }); return h('label', {class: 'plus-sch-tg'}, c, h('span', {}, label)); };
      let schDetOpen = false;
      const body = h('div');
      // my saved scholarships, soonest closing first (updated in place when one is saved or removed)
      const savedHolder = h('div');
      const paintSaved = () => {
        const saved = SCH().filter(isSaved).sort((x, y) => { const ex = schEnd(x.when, x.closes), ey = schEnd(y.when, y.closes); return (ex ? ex.getTime() : Infinity) - (ey ? ey.getTime() : Infinity); });
        savedHolder.replaceChildren(...(saved.length ? [h('section', {class: 'plus-card sch-saved'}, h('h2', {class: 'plus-group-title'}, '★ ' + tr('My saved scholarships', 'המלגות השמורות שלי') + ' · ' + saved.length),
          h('ul', {class: 'plus-contacts'}, saved.map(s => h('li', {}, h('div', {}, h('strong', {}, s.name), s.when ? h('small', {}, s.when, schClock(s.when, s.closes)) : null), s.url ? ext(tr('Apply', 'להגשה'), s.url) : null))))] : []));
      };
      const paint = () => {
        const all = SCH().slice().sort((a, b) => (ORDER[schStatus(a)] - ORDER[schStatus(b)]) || (schScore(b) - schScore(a)) || ((daysLeft(a) == null ? 9999 : daysLeft(a) < 0 ? 9998 : daysLeft(a)) - (daysLeft(b) == null ? 9999 : daysLeft(b) < 0 ? 9998 : daysLeft(b))));
        const schGaps = (() => { try { return gapsCard(all.filter(s => s.elig && schStatus(s) === 'check'), tr('scholarships', 'מלגות')); } catch (_) { return null; } })();
        // the details the matching uses (already filled in the sign-up), folded: only to correct them
        const det = h('details', {class: 'plus-sch-details'}, h('summary', {}, tr('Matched by your details · change', 'מותאם לפי הפרטים שלך · לשינוי')),
          h('p', {class: 'plus-muted'}, P.service ? tr('Service type: ', 'סוג שירות: ') + (KB && KB.SERVICE_LABEL ? (KB.SERVICE_LABEL[P.service] || P.service) : P.service) : tr('Service type not set, set it in "What am I entitled to".', 'סוג השירות לא הוגדר, אפשר להגדיר ב"מה מגיע לי".')),
          h('div', {class: 'plus-sch-tgs'}, toggle('lone', tr('Lone soldier', 'חייל/ת בודד/ה')), toggle('periphery', tr('I live in the periphery', 'מגורים בפריפריה / אזור סיוע')), toggle('minority', tr('Arab / Druze / Bedouin / Circassian', 'בני מיעוטים (ערבים, דרוזים, בדואים, צ\'רקסים)')), toggle('reservist', tr('Reservist', 'משרת/ת מילואים'))));
        if (schDetOpen) det.open = true; det.addEventListener('toggle', () => { schDetOpen = det.open; });
        paintSaved();
        const sf = (() => { try { return (window.TCProfile.get().goals.fields || []).filter(f => f !== 'unsure'); } catch (_) { return []; } })();
        const fieldsHere = Object.keys(FL).filter(f => all.some(s => ((s.tags && s.tags.fields) || []).indexOf(f) >= 0));
        const X = window.MomentumExplorer;
        if (!X) { body.replaceChildren(note(tr('Loading…', 'טוען…'))); return; }
        body.replaceChildren(X({
          items: all, id: s => s.id || s.name, title: s => s.name, status: schStatus, meta: schMeta, why: schWhy,
          hay: s => [s.name, s.desc, s.who, s.inst || '', s.instName || '', s.kind && KIND_LABEL[s.kind] ? KIND_LABEL[s.kind] : ''].join(' '),
          detail: schDetail,
          ask: s => tr('I am looking at the scholarship "' + s.name + '". Does it fit me, and what do I need to apply?', 'רציתי לשאול על המלגה "' + s.name + '": האם היא מתאימה לי, ומה צריך כדי להגיש?'), askTopic: 'study',
          statuses: ['fit', 'also', 'check', 'all'], statusLabels: {fit: tr('Best for you', 'הכי מתאימות לך'), also: tr('More that fit', 'עוד שמתאימות'), check: tr('Worth checking', 'כדאי לבדוק'), no: tr('Not eligible', 'לא זכאי')},
          filters: [
            {key: 'soon', label: tr('Deadline', 'מועד'), options: [['30', tr('Closes within a month', 'נסגרת בחודש הקרוב')], ['90', tr('Within 3 months', 'בשלושה חודשים')]], test: (s, v) => { const d = daysLeft(s); return d != null && d >= 0 && d <= Number(v); }},
            {key: 'kind', label: tr('Who gives it', 'מי נותן'), options: Object.keys(KIND_LABEL).filter(k => all.some(s => s.kind === k)).map(k => [k, KIND_LABEL[k]]), test: (s, v) => s.kind === v},
            {key: 'field', label: tr('Field of study', 'תחום לימוד'), options: fieldsHere.map(f => [f, tr(FL[f][1], FL[f][0]) + (sf.indexOf(f) >= 0 ? ' ★' : '')]), test: (s, v) => ((s.tags && s.tags.fields) || []).indexOf(v) >= 0},
            {key: 'saved', label: tr('My list', 'הרשימה שלי'), options: [['1', tr('Saved only', 'רק שמורות')]], test: s => isSaved(s)}
          ],
          placeholder: tr('Search a scholarship, institution or field…', 'חיפוש מלגה, מוסד או תחום…'), searchLabel: tr('Search scholarships', 'חיפוש מלגות'),
          sortNote: tr('best for you first', 'הכי מתאימות קודם'), featured: 3, featuredTitle: tr('Best for you', 'הכי מתאימות לך'), restTitle: tr('More scholarships', 'עוד מלגות'), pageSize: 10,
          top: h('div', {}, schStageNote(), schGaps || null, savedHolder, h('div', {class: 'plus-card plus-sch-mine'}, det)),
          after: [h('div', {class: 'plus-row'}, ctx.askButton ? ctx.askButton('study', tr('Which scholarships might fit me?', 'אילו מלגות אולי מתאימות לי?')) : null)]
        }));
      };
      // your answer first (owner, 3 Dec 2026): how many fit you, how many close within a month, and your own list
      try {
        const F = window.MomentumSchFit ? window.MomentumSchFit(30) : [], soon = F.filter(x => x.soon).sort((x, y) => x.days - y.days), mine = Array.isArray(P.schSaved) ? P.schSaved.length : 0;
        if (F.length) put(wrap, txHero({icon: 'cap', label: tr('Scholarships for you', 'מלגות בשבילך'), tone: soon.length ? 'warn' : '',
          big: String(F.length), unit: tr('fit your details', 'מתאימות לפרטים שלך'),
          sub: soon.length ? tr('Closing first: ' + soon[0].name + (soon[0].days === 0 ? ', today' : ', in ' + soon[0].days + ' days') + '.', 'הראשונה שנסגרת: ' + soon[0].name + (soon[0].days === 0 ? ', היום' : ', בעוד ' + soon[0].days + ' ימים') + '.') : tr('None of them closes within a month.', 'אף אחת מהן לא נסגרת בחודש הקרוב.'),
          stats: [[tr('Close within a month', 'נסגרות בחודש'), String(soon.length)], [tr('On my list', 'ברשימה שלי'), String(mine)]],
          actions: soon.length && webUrl(soon[0].url) ? [h('a', {class: 'plus-btn', href: webUrl(soon[0].url), target: '_blank', rel: 'noopener'}, tr('To the application', 'להגשה') + ' ↗')] : null}));
      } catch (_) {}
      put(wrap, section(tr('Scholarships for discharged soldiers', 'מלגות לחיילים משוחררים'),
        note(tr('Dates and amounts change every year. A scholarship marked "To check" has no official page we could find yet, so ask the college or a youth centre about it.', 'המועדים והסכומים משתנים כל שנה. מלגה בלי עמוד רשמי עוד לא נמצאה במקור רשמי, ולכן כדאי לברר עליה במוסד הלימודים או במרכז הצעירים.'))), body);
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
      // a new tool inside the page (owner, 3 Dec 2026: "upgrade the tools themselves, not only their look"):
      // check YOUR payslip — the credit points it shows against the ones you should have, and the income tax it took
      // against the 2026 brackets. Income tax only, from the same verified 2026 numbers as the tax estimator.
      const wrap = h('div', {class: 'tx'});
      const e = profileEstimate();
      const D = /^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null;
      const within = D ? new Date() < addMonths(D, 36) : true;
      const base = P.gender === 'f' ? 2.75 : P.gender === 'm' ? 2.25 : null; // resident points (+0.5 for women)
      const extra = e && e.points && within ? Math.max(e.points[0], e.points[1]) : 0;
      const expected = base != null ? base + extra : null;
      const fmtP = n => String(Math.round(n * 100) / 100);
      const until = D && extra ? addMonths(D, 36).toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'}) : '';
      put(wrap, txHero({icon: 'percent', label: tr('Your payslip', 'התלוש שלך'),
        big: expected != null ? fmtP(expected) : (extra ? '+' + extra : '?'), unit: tr('credit points', 'נקודות זיכוי'),
        sub: expected != null ? tr('About what should appear on your payslip' + (until ? ', with the discharge points until ' + until : '') + '.', 'זה מה שצריך להופיע בתלוש שלך' + (until ? ', עם נקודות השחרור עד ' + until : '') + '.')
          : tr('Your discharge adds ' + extra + ' point(s) to the regular ones. Add your gender in My details to see the full number.', 'השחרור מוסיף ' + extra + ' נקודות על הרגילות. מוסיפים מגדר ב"הפרטים שלי" כדי לראות את המספר המלא.'),
        stats: [[tr('Resident', gword('תושב', 'תושבת', 'תושב/ת')), base != null ? fmtP(base) : '—'], [tr('Discharge points', 'נקודות שחרור'), String(extra || 0)], [tr('One point, a month', 'נקודה אחת בחודש'), money(POINT_VALUE_2026)]]}));
      // the check
      P.slipCheck = P.slipCheck && typeof P.slipCheck === 'object' ? P.slipCheck : {};
      const C = P.slipCheck;
      if (C.gross == null && P.taxGross) C.gross = P.taxGross;
      const gIn = txNum(C.gross, tr('Gross pay on the slip', 'ברוטו בתלוש'), {step: '100', placeholder: '8500'});
      const pIn = txNum(C.pts, tr('Credit points on the slip', 'נקודות זיכוי בתלוש'), {step: '0.25', placeholder: expected != null ? fmtP(expected) : '2.25'});
      const tIn = txNum(C.tax, tr('Income tax on the slip', 'מס הכנסה בתלוש'), {step: '10', placeholder: '310'});
      const out = h('div', {class: 'tx-out', 'aria-live': 'polite'});
      const read = (el, max) => { if (el.value === '') return null; const v = Number(el.value); return isFinite(v) && v >= 0 && v <= max ? v : NaN; };
      function check() {
        const g = read(gIn, 1000000), pts = read(pIn, 20), tax = read(tIn, 1000000);
        C.gross = gIn.value === '' ? '' : g; C.pts = pIn.value === '' ? '' : pts; C.tax = tIn.value === '' ? '' : tax; store();
        const bits = [];
        if ([g, pts, tax].some(Number.isNaN)) { out.replaceChildren(note(tr('Use numbers as they appear on the slip.', 'כותבים את המספרים כמו שהם מופיעים בתלוש.'))); return; }
        if (g == null && pts == null && tax == null) { out.replaceChildren(note(tr('Fill in what you see on your slip, and the check runs as you type.', 'ממלאים את מה שרואים בתלוש, והבדיקה רצה תוך כדי הקלדה.'))); return; }
        // points
        let missing = 0;
        if (pts != null && expected != null) {
          const diff = expected - pts;
          if (diff > 0.24) { missing = diff;
            bits.push(txVerdict('warn', tr('Missing ' + fmtP(diff) + ' credit points', 'חסרות ' + fmtP(diff) + ' נקודות זיכוי'),
              h('p', {}, tr('The slip shows ' + fmtP(pts) + ' and you should have about ' + fmtP(expected) + '. That is worth about ' + money(Math.round(diff * POINT_VALUE_2026)) + ' a month.', 'בתלוש מופיעות ' + fmtP(pts) + ' ומגיעות לך ' + fmtP(expected) + '. זה שווה ' + money(Math.round(diff * POINT_VALUE_2026)) + ' בחודש.')),
              h('p', {}, tr('Ask payroll to update them on form 101 (with the discharge certificate). Months that were missed come back as a tax refund.', 'מבקשים ממחלקת השכר לעדכן בטופס 101 (עם תעודת השחרור). חודשים שפוספסו חוזרים בהחזר מס.'))));
          } else if (diff < -0.24) bits.push(txVerdict('info', tr('More points than expected', 'יותר נקודות מהצפוי'), h('p', {}, tr('You may have other points too (for example a degree or children). That is fine.', 'ייתכן שמגיעות לך נקודות נוספות (למשל על תואר או ילדים). זה בסדר.'))));
          else bits.push(txVerdict('ok', tr('The points match', 'הנקודות תואמות'), h('p', {}, tr(fmtP(pts) + ' points, as expected.', fmtP(pts) + ' נקודות, כמו שצריך.'))));
        } else if (pts != null && expected == null) bits.push(txVerdict('info', tr('Add your gender in My details', 'מוסיפים מגדר ב"הפרטים שלי"'), h('p', {}, tr('Then the check can compare the points.', 'ואז הבדיקה יכולה להשוות את הנקודות.'))));
        // income tax
        if (g != null && g > 0) {
          const usePts = expected != null ? expected : (pts != null ? pts : 2.25);
          const est = Math.max(0, Math.round(incomeTax2026(g) - usePts * POINT_VALUE_2026));
          if (tax != null) {
            const d = tax - est, gap = Math.max(80, est * 0.08);
            if (d > gap) bits.push(txVerdict('warn', tr('About ' + money(Math.round(d)) + ' more income tax than expected', 'נוכה ' + money(Math.round(d)) + ' יותר מס הכנסה מהצפוי'),
              h('p', {}, tr('With ' + fmtP(usePts) + ' points, the tax on ' + money(g) + ' should be about ' + money(est) + ' a month.', 'עם ' + fmtP(usePts) + ' נקודות, המס על ' + money(g) + ' לפי מדרגות המס של 2026 צריך להיות ' + money(est) + ' בחודש.')),
              h('p', {}, missing ? tr('The missing points explain most of it.', 'הנקודות החסרות מסבירות את רוב ההפרש.') : tr('Check the points on form 101, and if you have a second job, ask about tax coordination.', 'כדאי לבדוק את הנקודות בטופס 101, ואם יש עבודה נוספת, לשאול על תיאום מס.'))));
            else if (d < -gap) bits.push(txVerdict('info', tr('Less income tax than expected', 'נוכה פחות מס הכנסה מהצפוי'), h('p', {}, tr('The estimate is ' + money(est) + '. The slip may include other credits, or pay that is taxed differently.', 'ההערכה היא ' + money(est) + '. ייתכן שבתלוש יש זיכויים נוספים, או רכיבי שכר שממוסים אחרת.'))));
            else bits.push(txVerdict('ok', tr('The income tax looks right', 'מס ההכנסה נראה תקין'), h('p', {}, tr('Expected about ' + money(est) + ', the slip shows ' + money(tax) + '.', 'הצפוי ' + money(est) + ', ובתלוש ' + money(tax) + '.'))));
          } else bits.push(txVerdict('info', tr('Expected income tax: about ' + money(est) + ' a month', 'מס הכנסה צפוי: ' + money(est) + ' בחודש'), h('p', {}, tr('Add the income tax from the slip to compare.', 'מוסיפים את מס ההכנסה מהתלוש כדי להשוות.'))));
        }
        const warn = bits.some(b => b.classList.contains('is-warn'));
        out.replaceChildren(...bits,
          h('p', {class: 'tx-fine'}, tr('Income tax only, by the 2026 monthly brackets; not National Insurance, health tax or pension. A check, not tax advice.', 'מס הכנסה בלבד, לפי מדרגות 2026 החודשיות; בלי ביטוח לאומי, מס בריאות ופנסיה. בדיקה, לא ייעוץ מס.')),
          warn ? h('div', {class: 'tx-row'},
            btn(tr('Save as a step', 'לשמור כצעד'), () => { saveAction(tr('Ask payroll to fix my credit points (form 101)', 'לבקש ממחלקת השכר לתקן את נקודות הזיכוי (טופס 101)'), tr('From the payslip check', 'מבדיקת התלוש')); toast(tr('Saved as a step ✓', 'נשמר כצעד ✓')); }, 'plus-btn'),
            txAsk('money', tr('My payslip shows ' + (pts != null ? fmtP(pts) + ' credit points' : '') + (tax != null ? ' and ' + tax + ' ₪ income tax on ' + g + ' ₪ gross' : '') + '. Help me understand what to ask payroll.', 'בתלוש שלי מופיעות ' + (pts != null ? fmtP(pts) + ' נקודות זיכוי' : '') + (tax != null ? ' ומס הכנסה של ' + tax + ' ₪ על ברוטו של ' + g + ' ₪' : '') + '. תעזור לי להבין מה לבקש ממחלקת השכר.'), tr('Go over it with the Companion', 'לעבור על זה עם המלווה'))) : null);
      }
      [gIn, pIn, tIn].forEach(el => el.addEventListener('input', check));
      put(wrap, txCard(tr('Check my payslip', 'בדיקת התלוש שלי'), 'check',
        h('p', {class: 'tx-lead'}, tr('Three numbers from your slip, and you see at once whether the points and the income tax are right.', 'שלושה מספרים מהתלוש, ורואים מיד אם הנקודות ומס ההכנסה נכונים.')),
        h('div', {class: 'tx-fields'}, txField(tr('Gross (₪)', 'ברוטו (₪)'), gIn), txField(tr('Credit points', 'נקודות זיכוי'), pIn), txField(tr('Income tax (₪)', 'מס הכנסה (₪)'), tIn)),
        out));
      check();
      // the payslip as it looks: payments, deductions, balances and the bottom line; a tap on a line explains it (owner, 3 Dec 2026)
      const slipRow = i => { const [t, d] = SLIP[i]; const exp = h('p', {class: 'slip2-exp', hidden: true}, d);
        const b0 = h('button', {type: 'button', class: 'slip2-row', 'aria-expanded': 'false'}, h('span', {class: 'slip2-l'}, t), h('span', {class: 'slip2-dots', 'aria-hidden': 'true'}), h('span', {class: 'slip2-q', 'aria-hidden': 'true'}, '?'));
        b0.addEventListener('click', () => { const o = exp.hidden; exp.hidden = !o; b0.setAttribute('aria-expanded', String(o)); b0.classList.toggle('is-open', o); });
        return [b0, exp]; };
      const slipGroup = (title, idx, cls) => h('div', {class: 'slip2-group ' + cls}, h('p', {class: 'slip2-gh'}, title), ...idx.flatMap(slipRow));
      put(wrap, txCard(tr('Your payslip, line by line', 'התלוש, שורה אחרי שורה'), 'file',
        h('div', {class: 'slip2-paper'},
          h('div', {class: 'slip2-head'}, h('b', {}, tr('Payslip', 'תלוש שכר')), h('small', {}, tr('How it is built. Tap a line to understand it.', 'כך הוא בנוי. נוגעים בשורה כדי להבין אותה.'))),
          slipGroup(tr('Payments', 'תשלומים'), [0, 1, 2], 'is-pay'),
          slipGroup(tr('Deductions', 'ניכויים'), [3, 4, 5, 6], 'is-ded'),
          slipGroup(tr('Balances', 'יתרות'), [7], 'is-info'),
          slipGroup(tr('The bottom line', 'השורה התחתונה'), [8], 'is-net')),
        h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + ((R().tax_credit_points || {}).not_automatic || tr('Tax points are not automatic, ask on form 101.', 'נקודות הזיכוי לא אוטומטיות, מבקשים בטופס 101.'))),
        h('div', {class: 'plus-row'}, ext(tr('Workers\' rights (Kol Zchut)', 'זכויות עובדים (כל זכות)'), 'https://www.kolzchut.org.il/'), ext(tr('Tax Authority', 'רשות המסים'), (R().tax_credit_points || {}).official_url || 'https://www.gov.il/'))));
      if (!P.infoOnly) put(wrap, txAsk('money', tr('Help me check my payslip. ', 'תעזור לי לבדוק את התלוש שלי. '), tr('Something looks wrong? Ask the Companion', 'משהו נראה לא תקין? לשאול את המלווה')));
      put(wrap, verify());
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
    // + the v6 glossary (122 terms, he + en): words already above keep their wording; the rest are added
    const ALLWORDS = (() => {
      const nrm = x => String(x || '').toLowerCase().replace(/["'׳״\s-]/g, '');
      const have = new Set(WORDS.map(w => nrm(w[0])));
      const G = (KB && KB.data && KB.data.glossary) || [];
      const extra = G.filter(g => !have.has(nrm(g.term))).map(g => { const it = g.relatedId && window.TCBenefits && window.TCBenefits.byId ? window.TCBenefits.byId(g.relatedId) : null;
        return [g.term, g.definition, g.other || '', it && it.tool ? it.tool : null, g.url || null]; });
      return WORDS.concat(extra);
    })();
    function glossary() {
      const wrap = h('div');
      const faq = (KB && KB.data && (KB.data.faq_all || KB.data.faq)) || [];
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
        const W = ALLWORDS.filter(([t, d, syn]) => hit(t + ' ' + d + ' ' + (syn || ''))), F = faq.filter(f => hit(f.question + ' ' + f.answer));
        dl.replaceChildren(...W.flatMap(([t, d, , go, url]) => [h('dt', {}, t), h('dd', {}, d, wordLinks(go, url))]));
        faqBox.replaceChildren(...F.map(f => h('details', {class: 'plus-details', open: words.length ? true : null}, h('summary', {}, f.question), h('p', {}, f.answer))));
        empty.replaceChildren();
        if (words.length && !W.length && !F.length) empty.append(h('p', {class: 'plus-muted'}, tr('Nothing found — try another word.', 'לא נמצא — אפשר לנסות מילה אחרת.')),
          P.infoOnly ? null : btn(tr('Ask the Companion about "' + q.value.trim() + '"', 'לשאול את המלווה על "' + q.value.trim() + '"'), () => openTopic('rights', tr('What does "' + q.value.trim() + '" mean for a discharged soldier?', 'מה זה "' + q.value.trim() + '" ומה זה אומר לחייל משוחרר?')), 'plus-btn'));
      };
      q.addEventListener('input', paintG);
      // the words of YOUR stage first (owner, 3 Dec 2026: "every tool personal"): five words you will meet now, in plain language
      try {
        let stK = ''; try { const dv = window.TCProfile && window.TCProfile.derived(); stK = (dv && dv.stage && dv.stage.key) || ''; } catch (_) {}
        const EN = {'מענק': 'Grant', 'פיקדון': 'Deposit', 'אזור אישי': 'Personal area', 'נקודות זיכוי': 'Tax credit points', 'עבודה מועדפת': 'Preferred work', 'פטור מביטוח לאומי': 'National Insurance exemption',
          'טופס 101': 'Form 101', 'דמי אבטלה': 'Unemployment', 'פטור מארנונה': 'Arnona', 'תיאום מס': 'Tax coordination', 'ממדים ללימודים': 'Mimadim', 'זכאות': 'Eligibility'};
        const SET = /^pre/.test(stK) ? ['מענק', 'פיקדון', 'אזור אישי', 'נקודות זיכוי', 'עבודה מועדפת']
          : (stK === 'first_month' || stK === 'early') ? ['פטור מביטוח לאומי', 'טופס 101', 'דמי אבטלה', 'פטור מארנונה', 'מענק']
          : stK ? ['תיאום מס', 'נקודות זיכוי', 'ממדים ללימודים', 'דמי אבטלה', 'זכאות'] : [];
        const picked = SET.map(k => ALLWORDS.find(([t, , syn]) => String(t).indexOf(k) >= 0 || String(t).indexOf(EN[k]) === 0 || String(syn || '').indexOf(k) >= 0)).filter((x, i, arr) => x && arr.indexOf(x) === i);
        const stName = window.TCStageText && window.TCStageText.name ? window.TCStageText.name(stK) : '';
        if (picked.length) wrap.append(txCard(tr('The words of your stage', 'המילים של השלב שלך'), 'book',
          stName ? h('p', {class: 'tx-lead'}, tr('What you are likely to meet now', 'מה שסביר שתפגשו עכשיו') + ' · ' + stName) : null,
          h('dl', {class: 'gl-stage'}, ...picked.flatMap(([t, d, , go, url]) => [h('dt', {}, t), h('dd', {}, d, wordLinks(go, url))]))));
      } catch (_) {}
      const guides = (KB && KB.data && KB.data.guides_v6) || [];
      // words and questions on the explorer: one search, short rows that open in place (owner, 3 Dec 2026: "not a library")
      const X = window.MomentumExplorer;
      if (X) {
        const items = ALLWORDS.map(([t, d, syn, go, url], i) => ({k: 'w', id: 'w' + i, t, d, syn, go, url})).concat(faq.map((f, i) => ({k: 'q', id: 'q' + i, t: f.question, d: f.answer})));
        const clip = x => { x = String(x || '').replace(/\s+/g, ' ').trim(); return x.length > 90 ? x.slice(0, 89) + '…' : x; };
        wrap.append(X({
          items, id: x => x.id, title: x => x.t, status: () => 'all', statuses: ['all'], fitCap: 0, side: () => null,
          meta: x => x.k === 'w' ? clip(x.d) : '',
          hay: x => x.t + ' ' + x.d + ' ' + (x.syn || ''),
          detail: x => x.k === 'w' ? [h('p', {}, x.d), wordLinks(x.go, x.url)] : [h('p', {}, x.d)],
          ask: x => tr('What does "' + x.t + '" mean for a discharged soldier, and what do I do with it?', 'מה זה "' + x.t + '" בשביל ' + gword('משוחרר', 'משוחררת', 'מי שהשתחרר') + ', ומה עושים עם זה?'), askTopic: 'rights',
          filters: faq.length ? [{key: 'k', label: tr('Show', 'להציג'), options: [['w', tr('Words', 'מילים')], ['q', tr('Questions', 'שאלות')]], test: (x, v) => x.k === v}] : [],
          placeholder: tr('Search a word or question (Hebrew or English)…', 'לחפש מילה או שאלה (בעברית או באנגלית)…'), searchLabel: tr('Search the glossary', 'חיפוש במילון'), pageSize: 15
        }));
      } else {
        paintG();
        wrap.append(h('div', {class: 'plus-search'}, q), empty);
        wrap.append(section(tr('Words that confuse everyone', 'מילים שמבלבלות את כולם'), dl));
        if (faq.length) wrap.append(section(tr('Common questions', 'שאלות נפוצות') + ' · ' + faq.length, faqBox));
      }
      if (guides.length) wrap.append(section(tr('Short guides', 'מדריכים קצרים'), ...guides.map(g => h('details', {class: 'plus-details'}, h('summary', {}, g.title),
        h('ol', {class: 'v6-steps'}, g.steps.map(t => h('li', {}, t))), g.sources[0] ? ext(tr('Official source', 'מקור רשמי'), g.sources[0]) : null))));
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
    function checkSteps(key, items, onChange) {
      P.aptChecks = P.aptChecks && typeof P.aptChecks === 'object' ? P.aptChecks : {};
      const done = () => P.aptChecks[key] || [];
      const ul = h('ul', {class: 'plus-check-list'});
      const paint = () => ul.replaceChildren(...items.map((t, n) => {
        const cb = h('input', {type: 'checkbox', checked: done().includes(n) || undefined, 'aria-label': t});
        cb.addEventListener('change', () => { const d = done().filter(x => x !== n); if (cb.checked) d.push(n); P.aptChecks[key] = d; store(); paint(); if (onChange) try { onChange(); } catch (_) {} });
        return h('li', {class: done().includes(n) ? 'is-done' : ''}, h('label', {}, cb, h('span', {}, t)));
      }), h('li', {class: 'plus-muted'}, tr(done().length + ' of ' + items.length + ' done', done().length + ' מתוך ' + items.length + ' בוצעו')));
      paint();
      return ul;
    }
    function apartment() {
      const wrap = h('div', {class: 'apt2'});
      /* the move in three stops (3 Dec 2026): can I pay it, before signing, moving-in day — each with how much is done.
         Tapping a stop goes to it. */
      const stopsBox = h('nav', {class: 'apt-stops', 'aria-label': tr('The move, step by step', 'המעבר, שלב אחרי שלב')});
      const STOPS = [['afford', 'calc', tr('Can I pay it?', 'אפשר לעמוד בזה?')], ['sign', 'file', tr('Before signing', 'לפני שחותמים')], ['movein', 'home', tr('Moving-in day', 'יום הכניסה')]];
      const stopDone = k => { if (k === 'afford') { const RC0 = P.rentCheck || {}; return [Number(RC0.inc) > 0 && Number(RC0.rent) > 0 ? 1 : 0, 1]; } return [((P.aptChecks || {})[k] || []).length, 4]; };
      const ringSvg = (a, b) => { const R0 = 13, C = 2 * Math.PI * R0, pct = b ? Math.min(1, a / b) : 0;
        return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="' + R0 + '" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="3"/><circle cx="16" cy="16" r="' + R0 + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 16 16)" class="apt-arc"/></svg>'; };
      const paintStops = () => stopsBox.replaceChildren(...STOPS.map(([k, ico, label], i) => { const [a, b] = stopDone(k), full = b && a >= b;
        const ring = h('span', {class: 'apt-ring'}); ring.innerHTML = ringSvg(a, b); ring.append(h('span', {class: 'apt-ring-ico'}, full ? icon('check') : icon(ico)));
        return h('button', {type: 'button', class: 'apt-stop' + (full ? ' is-done' : ''), onclick: () => { const el = document.getElementById('apt-' + k); if (el) try { el.scrollIntoView({block: 'start', behavior: 'smooth'}); } catch (_) {} }},
          ring, h('span', {class: 'apt-stop-t'}, label), h('span', {class: 'apt-stop-n'}, k === 'afford' ? (full ? tr('Checked', 'נבדק') : tr('Not yet', 'עוד לא')) : a + '/' + b)); }));
      paintStops();
      wrap.append(stopsBox);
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
      // 2) what is left after rent: plain arithmetic on the person's own numbers, no rule of thumb (owner, 2 Dec 2026)
      (function rentCheck() {
        const num = label => h('input', {type: 'number', inputmode: 'numeric', min: '0', step: '100', placeholder: '₪', 'aria-label': label});
        const inc = num(tr('Monthly net income', 'הכנסה חודשית נטו')), rent = num(tr('Monthly rent', 'שכירות חודשית'));
        const out = h('p', {class: 'plus-soft', 'aria-live': 'polite'});
        const rentBar = h('div', {class: 'apt-split', hidden: true, 'aria-hidden': 'true'}, h('i', {class: 'apt-split-rent'}), h('i', {class: 'apt-split-left'}));
        const rentKey = h('div', {class: 'apt-key', hidden: true}, h('span', {class: 'is-rent'}), h('span', {class: 'is-left'}));
        const paint = () => {
          const v = Math.round(Number(inc.value) || 0), r = Math.round(Number(rent.value) || 0);
          if (!v || !r) { try { rentBar.hidden = true; rentKey.hidden = true; } catch (_) {} }
          if ((inc.value !== '' && v < 0) || (rent.value !== '' && r < 0)) { out.textContent = tr('Amounts cannot be negative.', 'סכום לא יכול להיות שלילי.'); return; }
          if (v > 200000 || r > 200000) { out.textContent = tr('Please type an amount up to 200,000 ₪ a month.', 'אפשר להקליד סכום עד 200,000 ₪ בחודש.'); return; }
          if (!v || !r) { out.textContent = tr('Type your monthly take-home pay and the rent, and see what is left for everything else.', 'כותבים כמה נכנס בחודש נטו וכמה השכירות, ורואים כמה נשאר לכל השאר.'); return; }
          const left = v - r, pct = Math.round(r / v * 100);
          // the rent's share of the income on a bar (owner, 3 Dec 2026: graphs)
          // plain arithmetic, no rule of thumb (owner, 2 Dec 2026): the rent's part and what is left, on one bar
          try { rentBar.hidden = false; rentKey.hidden = false; rentBar.firstChild.style.flexBasis = Math.min(100, pct) + '%'; rentBar.lastChild.style.flexBasis = Math.max(0, 100 - pct) + '%';
            rentKey.firstChild.textContent = tr('Rent ', 'שכירות ') + money(r) + ' (' + pct + '%)'; rentKey.lastChild.textContent = left >= 0 ? tr('Left ', 'נשאר ') + money(left) : tr('Short by ', 'חסר ') + money(-left); rentKey.lastChild.classList.toggle('is-short', left < 0); } catch (_) {}
          out.textContent = left >= 0
            ? tr('Rent is ' + pct + '% of your income. ' + money(left) + ' a month is left for bills, food and everything else.', 'השכירות היא ' + pct + '% מההכנסה. נשארים ' + money(left) + ' בחודש לחשבונות, אוכל וכל השאר.')
            : tr('The rent is ' + money(-left) + ' more than your monthly income.', 'השכירות גבוהה ב-' + money(-left) + ' מההכנסה החודשית.');
        };
        // the same numbers as the monthly budget: whichever was typed last, here or there
        const RC = P.rentCheck || {}, BP = P.budgetPlan || {};
        inc.value = RC.inc || (BP.work ? String(BP.work) : ''); rent.value = RC.rent || (BP.rent ? String(BP.rent) : '');
        const keep = () => {
          P.rentCheck = {inc: inc.value, rent: rent.value};
          P.budgetPlan = P.budgetPlan && typeof P.budgetPlan === 'object' ? P.budgetPlan : {};
          if (inc.value !== '' && Number(inc.value) >= 0) P.budgetPlan.work = Number(inc.value);
          if (rent.value !== '' && Number(rent.value) >= 0) P.budgetPlan.rent = Number(rent.value);
          try { store(); } catch (_) {}
        };
        inc.addEventListener('input', () => { keep(); paint(); paintStops(); }); rent.addEventListener('input', () => { keep(); paint(); paintStops(); }); paint();
        const sec = section(tr('What is left after rent?', 'כמה נשאר אחרי השכירות?'),
          h('div', {class: 'apt-ins'}, h('label', {class: 'plus-field'}, h('span', {}, tr('Monthly net income', 'הכנסה חודשית נטו')), inc),
            h('label', {class: 'plus-field'}, h('span', {}, tr('Monthly rent', 'שכירות חודשית')), rent)), rentBar, rentKey, out);
        sec.id = 'apt-afford'; wrap.append(sec);
      })();
      wrap.append(
        note(tr('Paying rent: the personal deposit cannot pay rent — but the discharge grant (free money) can.', 'לתשלום שכירות: אי אפשר לשלם שכירות מהפיקדון האישי — אבל כן אפשר ממענק השחרור (כסף חופשי).')),
        (sec2 => { sec2.id = 'apt-sign'; return sec2; })(section(tr('Before you sign', 'לפני שחותמים'), checkSteps('sign', [
          tr('Read the whole contract. Check rent, dates, who fixes what, and the exit/notice terms.', 'לקרוא את כל החוזה. לבדוק שכירות, תאריכים, מי מתקן מה, ותנאי יציאה והודעה מוקדמת.'),
          tr('Ask what guarantee is required: guarantors, bank guarantee, promissory note or cash deposit. Know the risk of each.', 'לשאול איזו ערבות נדרשת: ערבים, ערבות בנקאית, שטר חוב או פיקדון כספי. להבין את הסיכון בכל אחת.'),
          tr('The Fair Rent Law limits some demands (for example, the size of guarantees). Check on Kol Zchut.', 'חוק השכירות ההוגנת מגביל חלק מהדרישות (למשל גובה הערבויות). לבדוק ב"כל זכות".'),
          tr('Visit at different hours. Check water pressure, mould, noise, phone signal.', 'לבקר בשעות שונות. לבדוק לחץ מים, עובש, רעש, קליטה.')
        ], paintStops), ext(tr('Renting rights (Kol Zchut)', 'זכויות בשכירות (כל זכות)'), 'https://www.kolzchut.org.il/he/שכירות_דירה'))),
        (sec3 => { sec3.id = 'apt-movein'; return sec3; })(section(tr('Moving-in day', 'יום הכניסה'), checkSteps('movein', [
          tr('Photograph every room and existing damage; send the photos to the landlord.', 'לצלם כל חדר וכל נזק קיים, ולשלוח את התמונות לבעל הדירה.'),
          tr('Write down the electricity, water and gas meter readings.', 'לרשום את מוני החשמל, המים והגז.'),
          tr('Transfer arnona, electricity, water and gas to your name.', 'להעביר על שמך ארנונה, חשמל, מים וגז.'),
          tr('Ask the local authority for the arnona exemption if you are within 4 months of discharge.', 'לבקש ברשות המקומית פטור מארנונה, אם עוד לא עברו 4 חודשים מהשחרור.')
        ], paintStops), moveInCost(), h('div', {class: 'plus-row'}, btn(tr('My dates', 'המועדים שלי'), () => showPage('deadlines'), 'plus-link'), btn(tr('Monthly budget', 'תקציב חודשי'), () => showPage('budgetplan'), 'plus-link')))),
        verify());
      return wrap;
    }
    /* how much the move costs on the day (owner, 3 Dec 2026: "upgrade the tools themselves"): the person's own amounts added up,
       and how much of it the "rent / home" part of their grant plan covers. Arithmetic on their numbers only, no rule of thumb. */
    function moveInCost() {
      P.moveIn = P.moveIn && typeof P.moveIn === 'object' ? P.moveIn : {};
      const M = P.moveIn;
      if (M.rent == null && P.rentCheck && Number(P.rentCheck.rent) > 0) M.rent = Number(P.rentCheck.rent);
      const ROWS = [['rent', tr('First month\'s rent', 'שכר דירה לחודש הראשון')], ['deposit', tr('Security deposit or guarantee', 'פיקדון או ערבות לבעל הדירה')], ['broker', tr('Broker fee (if any)', 'דמי תיווך (אם יש)')],
        ['moving', tr('Moving (truck, helpers)', 'הובלה')], ['stuff', tr('Furniture and things for the home', 'ריהוט ודברים לבית')]];
      const total = h('b', {class: 'mi-total'}), cover = h('p', {class: 'mi-cover', 'aria-live': 'polite'});
      const calc = () => {
        const t = ROWS.reduce((a0, [k]) => a0 + (Number(M[k]) || 0), 0);
        total.textContent = money(t);
        const home = Number(((P.grantPlan || {}).parts || {}).home) || 0;
        cover.textContent = !t ? tr('Fill in your amounts to see the total on the day.', 'ממלאים את הסכומים שלך ורואים כמה צריך ביום הכניסה.')
          : home ? (home >= t ? tr('The "rent / home" part of your grant plan (' + money(home) + ') covers all of it.', 'החלק "שכירות / בית" בתוכנית המענק שלך (' + money(home) + ') מכסה את כל זה.') : tr('The "rent / home" part of your grant plan covers ' + money(home) + '; ' + money(t - home) + ' are still open.', 'החלק "שכירות / בית" בתוכנית המענק מכסה ' + money(home) + ', ועוד ' + money(t - home) + ' פתוחים.'))
          : tr('Your grant plan has no "rent / home" part yet.', 'בתוכנית המענק שלך עוד אין חלק "שכירות / בית".');
      };
      const fields = ROWS.map(([k, l]) => { const inp = txNum(M[k], l, {step: '100', placeholder: '0'}); inp.addEventListener('input', () => { const v = Number(inp.value); M[k] = inp.value === '' || !isFinite(v) || v < 0 ? '' : Math.min(1000000, Math.round(v)); store(); calc(); }); return txField(l, inp); });
      calc();
      return txCard(tr('How much the move costs on the day', 'כמה עולה המעבר ביום הכניסה'), 'calc',
        h('div', {class: 'mi-fields'}, ...fields),
        h('div', {class: 'mi-sum'}, h('span', {}, tr('Total on the day', 'סך הכול ביום הכניסה')), total), cover,
        btn(tr('Plan it in the grant', 'לתכנן את זה במענק'), () => showPage('grantplan'), 'plus-link'));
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
      // the same rows, as clear cards: an icon, how needed it is (colour), and "relevant for you" first (owner, 3 Dec 2026)
      const ICO = ['heart', 'heart', 'shield', 'bus', 'bus', 'home', 'home', 'map'];
      const LEVEL = k => k === 0 || k === 3 ? 'must' : k === 4 || k === 7 ? 'rec' : k === 6 ? 'some' : 'opt';
      const mineN = order.filter(([, k]) => rel[k]).length;
      return h('div', {class: 'ins2'},
        h('section', {class: 'ins2-hero'},
          h('div', {class: 'ins2-hero-ico'}, icon('shield')),
          h('div', {}, h('b', {}, tr('Which insurance do I need?', 'איזה ביטוח צריך?')),
            h('small', {}, tr(mineN + ' are relevant for you now, the rest are for later or by choice.', mineN + ' רלוונטיים לך עכשיו, והשאר לבחירה או להמשך.')))),
        h('div', {class: 'ins2-legend'}, h('span', {class: 'ins2-lv is-must'}, tr('Required', 'חובה')), h('span', {class: 'ins2-lv is-rec'}, tr('Recommended', 'מומלץ')), h('span', {class: 'ins2-lv is-opt'}, tr('By choice', 'לבחירה'))),
        h('div', {class: 'ins2-list'}, order.map(([[n, need, d], k]) => h('article', {class: 'ins2-card' + (rel[k] ? ' is-mine' : '')},
          h('span', {class: 'ins2-ico is-' + LEVEL(k)}, icon(ICO[k] || 'shield')),
          h('div', {class: 'ins2-body'},
            h('div', {class: 'ins2-top'}, h('strong', {}, n), rel[k] && k > 0 ? h('span', {class: 'bn-badge bn-badge-goal'}, tr('Relevant for you', 'רלוונטי לך')) : null),
            h('span', {class: 'ins2-lv is-' + LEVEL(k)}, need),
            h('p', {}, d))))),
        h('section', {class: 'ins2-tip'}, h('p', {}, tr('Check all your existing policies in one place on the Insurance Mountain ("Har HaBituach") site.', 'אפשר לראות את כל הביטוחים שלך במקום אחד באתר "הר הביטוח".')),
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
    /* Ready letters, 3 Dec 2026: a sheet of paper with the missing details as blanks in the text.
       Tap a blank, type, and the next one is ready; a free-edit mode keeps the old full-text editing.
       What is typed stays on this phone (P.letterDrafts, as before). */
    const LT_META = () => [
      ['cover', 'send', tr('With a CV, to any employer', 'מצרפים לקורות חיים, לכל מעסיק'), ['job', 'fast_money']],
      ['f106', 'file', tr('For a tax refund, to a past employer', 'להחזר מס, למעסיק קודם'), ['money_order', 'fast_money']],
      ['prefwork', 'briefcase', tr('For the preferred-work grant, to your employer', 'למענק עבודה מועדפת, למעסיק'), ['fast_money']],
      ['thanks', 'heart', tr('The same day as an interview', 'באותו יום של הראיון'), ['job']],
      ['arnona', 'home', tr('To the local authority, within 4 months of discharge', 'לרשות המקומית, עד 4 חודשים מהשחרור'), ['own_place']],
      ['resign', 'flag', tr('To your manager, before you leave', 'למנהל, לפני שעוזבים'), []]
    ];
    function letters() {
      const wrap = h('div', {class: 'lt'});
      P.letterDrafts = P.letterDrafts && typeof P.letterDrafts === 'object' ? P.letterDrafts : {};
      const phone = P.cv && P.cv.phone;
      const fill = t => { let x = t; if (P.name) x = x.replace(/\[השם שלך\]|\[Your name\]|\[your name\]/g, P.name);
        const cvRole = P.cv && P.cv.milRole; if (cvRole) x = x.replace(/\[תפקיד בשירות\]|\[role in service\]/g, cvRole);
        const tgt = P.cv && P.cv.headline; if (tgt) x = x.replace(/\[תפקיד\]|\[role\]/g, tgt);
        if (phone) x = x.replace(/\[טלפון\]|\[phone\]/g, phone);
        x = x.replace(/\[שנה\]|\[year\]/g, String(new Date().getFullYear() - 1)); // the last full tax year — the usual one to ask about
        const dd = /^\d{4}-\d{2}-\d{2}$/.test(P.dischargeDate || '') ? P.dischargeDate.split('-').reverse().join('.') : '';
        if (dd) x = x.replace(/\[תאריך שחרור\]|\[discharge date\]/g, dd);
        return x; };
      const BLANK = /\[([^\]\n]{1,40})\]/g;
      const leftToFill = t => (String(t).match(BLANK) || []).length;
      let goals = [], living = '', days = null;
      try { const pp = window.TCProfile.get(), dd = window.TCProfile.derived(); goals = pp.goals.selected || []; living = pp.living.type || ''; days = dd.daysSinceDischarge; } catch (_) {}
      const L = LETTERS().map(([title, text], i) => { const m = LT_META()[i] || ['l' + i, 'file', '', []];
        const mine = m[3].some(g => goals.includes(g)) || (m[0] === 'arnona' && (living === 'rent' || living === 'own') && (days == null || days <= 122));
        return {id: m[0], ico: m[1], use: m[2], mine, title, text}; });
      const order = L.map((x, i) => [x, i]).sort((a, b) => (b[0].mine - a[0].mine) || (a[1] - b[1])).map(x => x[0]);
      const S = {id: P.letterPick && L.some(x => x.id === P.letterPick) ? P.letterPick : order[0].id, k: -1, free: false, flash: null, warn: ''};
      const cur = () => L.find(x => x.id === S.id);
      const textOf = x => P.letterDrafts[x.title] != null ? P.letterDrafts[x.title] : fill(x.text);
      const save = (x, t) => { if (t === fill(x.text)) delete P.letterDrafts[x.title]; else P.letterDrafts[x.title] = t; try { store(); } catch (_) {} };

      const filledFrom = [P.name && tr('name', 'שם'), P.cv && P.cv.milRole && tr('service role', 'תפקיד בשירות'), P.cv && P.cv.headline && tr('target role', 'תפקיד מבוקש'), phone && tr('phone', 'טלפון')].filter(Boolean);
      const picker = h('div', {class: 'lt-pick', role: 'tablist', 'aria-label': tr('Which letter', 'איזה מכתב')});
      const editor = h('section', {class: 'lt-ed', 'aria-live': 'polite'});
      const paintPicker = () => picker.replaceChildren(...order.map(x => { const t = textOf(x), n = leftToFill(t), edited = P.letterDrafts[x.title] != null;
        return h('button', {type: 'button', role: 'tab', class: 'lt-tile' + (x.id === S.id ? ' on' : ''), 'aria-selected': String(x.id === S.id), 'data-lt': x.id, onclick: () => { S.id = x.id; P.letterPick = x.id; try { store(); } catch (_) {} S.k = -1; S.free = false; S.warn = ''; paintPicker(); paintEditor(); }},
          h('span', {class: 'lt-tile-top'}, h('span', {class: 'lt-ico', 'aria-hidden': 'true'}, icon(x.ico)), x.mine ? h('span', {class: 'lt-mine'}, tr('For you', 'בשבילך')) : null),
          h('span', {class: 'lt-tile-name'}, x.title), h('span', {class: 'lt-tile-use'}, x.use),
          edited ? h('span', {class: 'lt-tile-st' + (n ? '' : ' is-ready')}, n ? tr(n + ' left to fill', 'נשארו ' + n + ' פרטים') : tr('Ready to send', 'מוכן לשליחה')) : null); }));

      const isDate = lb => /תאריך|date/i.test(lb), isTel = lb => /טלפון|phone/i.test(lb), isNum = lb => /^(מספר|number)$/i.test(lb);
      const paintEditor = () => {
        const x = cur(), text = textOf(x), total = leftToFill(fill(x.text)), left = leftToFill(text);
        if (S.k >= left) S.k = left ? 0 : -1;
        // the sheet: the text with each [blank] as a button
        const paper = h('div', {class: 'lt-paper', dir: he() ? 'rtl' : 'ltr'});
        const putText = (to0, from, to) => { if (to <= from) return; const f = S.flash;
          if (f && f.at < to && f.at + f.len > from) { const a = Math.max(from, f.at), b = Math.min(to, f.at + f.len);
            if (a > from) to0.append(text.slice(from, a)); to0.append(h('mark', {class: 'lt-new'}, text.slice(a, b))); if (to > b) to0.append(text.slice(b, to)); }
          else to0.append(text.slice(from, to)); };
        const spots = []; let m; BLANK.lastIndex = 0;
        while ((m = BLANK.exec(text))) spots.push({at: m.index, end: m.index + m[0].length, lb: m[1]});
        // a blank stays on one line with the letters touching it ("כ[role]," never breaks apart)
        let last = 0;
        spots.forEach((sp, kk) => {
          let a = sp.at; while (a > last && !/\s/.test(text[a - 1])) a--;
          const nextAt = kk + 1 < spots.length ? spots[kk + 1].at : text.length;
          let b = sp.end; while (b < nextAt && !/\s/.test(text[b])) b++;
          putText(paper, last, a);
          const glue = h('span', {class: 'lt-glue'}); putText(glue, a, sp.at);
          glue.append(h('button', {type: 'button', class: 'lt-blank' + (kk === S.k ? ' on' : ''), 'aria-label': tr('Fill in: ', 'למלא: ') + sp.lb, onclick: () => { S.k = kk; S.flash = null; S.warn = ''; paintEditor(); }}, sp.lb));
          putText(glue, sp.end, b); paper.append(glue); last = b; });
        putText(paper, last, text.length); S.flash = null;
        // progress: one mark per blank of the original letter
        const doneN = Math.max(0, total - left);
        const prog = h('div', {class: 'lt-prog'}, h('div', {class: 'lt-prog-bar', 'aria-hidden': 'true'}, ...Array.from({length: Math.max(total, 1)}, (_, i) => h('i', {class: i < doneN || !total ? 'on' : ''}))),
          h('span', {class: 'lt-prog-t' + (left ? '' : ' is-ready')}, left ? tr(left + ' detail(s) left: tap a highlighted word', 'נשארו ' + left + ' פרטים: נוגעים במילה המסומנת') : tr('Ready to send', 'מוכן לשליחה')));
        // the fill-in box for the chosen blank
        let box = null;
        if (S.k >= 0 && !S.free) { BLANK.lastIndex = 0; let j = 0, mm; while ((mm = BLANK.exec(text)) && j < S.k) j++;
          if (mm) { const lb = mm[1], at = mm.index, len = mm[0].length;
            const inp = h('input', {type: isDate(lb) ? 'date' : isTel(lb) ? 'tel' : 'text', class: 'lt-in', 'aria-label': lb, maxlength: '120', dir: isTel(lb) || isNum(lb) ? 'ltr' : null, inputmode: isNum(lb) ? 'numeric' : null, enterkeyhint: 'next', placeholder: isDate(lb) ? '' : lb});
            const apply = () => { let v = inp.value.trim(); if (!v) { inp.focus(); return; }
              if (inp.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) v = v.split('-').reverse().join('.');
              save(x, text.slice(0, at) + v + text.slice(at + len)); S.flash = {at, len: v.length}; S.warn = ''; paintPicker(); paintEditor(); };
            inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
            box = h('div', {class: 'lt-fill'}, h('label', {class: 'lt-fill-h'}, tr('Instead of "' + lb + '"', 'במקום "' + lb + '"')), inp,
              h('div', {class: 'lt-fill-row'}, btn(left > 1 ? tr('Put it in, next', 'להכניס ולהמשיך') : tr('Put it in', 'להכניס'), apply, 'plus-btn primary'),
                left > 1 ? btn(tr('Skip', 'לדלג'), () => { S.k = (S.k + 1) % left; paintEditor(); }, 'plus-link') : null));
            setTimeout(() => { try { inp.focus({preventScroll: true}); } catch (_) {} }, 30); } }
        // free editing of the whole text (as before)
        let ta = null;
        if (S.free) { ta = h('textarea', {class: 'plus-letter lt-ta', rows: '9', 'aria-label': x.title}); ta.value = text;
          ta.addEventListener('input', () => { save(x, ta.value); paintPicker(); }); }
        // the actions, checked once more when details are still empty (a second tap goes ahead)
        const guard = (what, go) => () => { const n = leftToFill(textOf(x)); if (n && S.warn !== what) { S.warn = what; paintEditor(); return; } S.warn = ''; go(textOf(x)); };
        const warnLine = S.warn ? h('p', {class: 'lt-warn', role: 'status'}, tr(leftToFill(text) + ' detail(s) are still empty. Tap again to go ahead anyway.', 'נשארו ' + leftToFill(text) + ' פרטים ריקים. לחיצה נוספת תמשיך בכל זאת.')) : null;
        const fileName = 'momentum-' + String(x.title).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) + '.txt';
        const acts = h('div', {class: 'mp-actions lt-acts'},
          h('button', {type: 'button', class: 'mp-act is-main', onclick: guard('copy', t => copyText(t))}, icon('clip'), tr('Copy', 'העתקה')),
          h('button', {type: 'button', class: 'mp-act', onclick: guard('share', t => share(x.title, t))}, icon('send'), tr('Share', 'שיתוף')),
          h('button', {type: 'button', class: 'mp-act', onclick: guard('mail', t => { location.href = 'mailto:?subject=' + encodeURIComponent(x.title) + '&body=' + encodeURIComponent(t); })}, icon('chat'), tr('Email', 'מייל')),
          h('button', {type: 'button', class: 'mp-act', onclick: guard('file', t => download(fileName, 'text/plain;charset=utf-8', '﻿' + t))}, icon('file'), tr('Download', 'הורדה')),
          P.infoOnly ? null : h('button', {type: 'button', class: 'mp-act', onclick: () => openTopic('applications', tr('Help me improve this letter:\n', 'תעזור לי לשפר את המכתב הזה:\n') + textOf(x))}, icon('bulb'), tr('Improve with the Companion', 'לשפר עם המלווה')));
        const edited = P.letterDrafts[x.title] != null;
        const tools = h('div', {class: 'lt-tools'},
          h('button', {type: 'button', class: 'plus-link', 'aria-pressed': String(S.free), onclick: () => { S.free = !S.free; S.k = -1; paintEditor(); }}, S.free ? tr('Back to the sheet', 'חזרה לדף') : tr('Edit the whole text', 'עריכה חופשית של כל הטקסט')),
          edited ? h('button', {type: 'button', class: 'plus-link', onclick: () => { delete P.letterDrafts[x.title]; try { store(); } catch (_) {} S.k = -1; S.free = false; paintPicker(); paintEditor(); }}, tr('Back to the template', 'חזרה לנוסח המקורי')) : null);
        editor.replaceChildren(h('div', {class: 'lt-ed-h'}, h('h3', {}, x.title), prog),
          S.free ? ta : paper, box, warnLine, acts, tools);
        if (S.free && ta) setTimeout(() => { try { ta.focus({preventScroll: true}); } catch (_) {} }, 30);
      };
      wrap.append(h('p', {class: 'lt-lead'}, tr('Choose a letter, fill in what is missing, and send it.', 'בוחרים מכתב, ממלאים את מה שחסר, ושולחים.') + (filledFrom.length ? ' ' + tr('Already filled in from your details: ', 'כבר מולא מהפרטים שלך: ') + filledFrom.join(', ') + '.' : '')));
      wrap.append(picker, editor);
      paintPicker(); paintEditor();
      setTimeout(() => { try { const t = picker.querySelector('.lt-tile.on'); if (t && picker.scrollWidth > picker.clientWidth) picker.scrollLeft += t.getBoundingClientRect().left - picker.getBoundingClientRect().left - (he() ? picker.clientWidth - t.offsetWidth : 0); } catch (_) {} }, 60);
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
    /* Explain an official letter, 3 Dec 2026: before anything is sent, the phone itself marks what is in the letter —
       who sent it, the dates (with how many days are left), deadlines, amounts and words that ask for action.
       All of it is read from the pasted text only; nothing is guessed and nothing leaves the phone until "Explain". */
    const XR_SENDERS = () => [
      [/ביטוח לאומי|המוסד לביטוח|national insurance|bituach leumi/i, tr('National Insurance', 'ביטוח לאומי')],
      [/רשות המסים|מס הכנסה|פקיד השומה|tax authority|income tax/i, tr('Tax Authority', 'רשות המסים')],
      [/האגף לחיילים משוחררים|הקרן לחיילים משוחררים|משרד הביטחון|ministry of defen[cs]e|discharged soldiers/i, tr('Ministry of Defense, Division for Discharged Soldiers', 'משרד הביטחון, האגף לחיילים משוחררים')],
      [/צה"ל|צבא ההגנה|idf|קצין העיר|יחידת מילואים/i, tr('IDF', 'צה"ל')],
      [/עיריי?ה|מועצה מקומית|מועצה אזורית|ארנונה|municipality|local council|arnona/i, tr('Local authority', 'הרשות המקומית')],
      [/הוצאה לפועל|רשות האכיפה והגבייה|enforcement and collection/i, tr('Enforcement and Collection Authority', 'רשות האכיפה והגבייה')],
      [/בנק |חשבון הבנק|bank /i, tr('A bank', 'בנק')],
      [/קופת חולים|כללית|מכבי|מאוחדת|לאומית|health fund/i, tr('A health fund', 'קופת חולים')],
      [/חברת החשמל|תאגיד המים|electric company/i, tr('Electricity or water', 'חשמל או מים')],
      [/שירות התעסוקה|employment service/i, tr('Employment Service', 'שירות התעסוקה')]];
    const XR_ACT = /יש להגיש|יש לשלם|עליך|עלייך|נדרש|נדרשת|נבקשך|הנך מתבקש|הינך מתבקש|חובה|ערעור|השגה|קנס|פיגור|תשלום|חוב |לשלם|להגיש|להמציא|להשלים|please (submit|pay|send)|you must|required|appeal|fine|overdue|payment due/i;
    const XR_DEADLINE = /(עד|לא יאוחר מ|לא יאוחר|תוך|עד ליום|until|by|no later than|before)\s*(ה|ל|יום|תאריך|-)?\s*$/i;
    function xray(text) {
      const t = String(text || ''), out = {senders: [], dates: [], amounts: [], act: false, actWord: ''};
      XR_SENDERS().forEach(([re, name]) => { if (re.test(t) && out.senders.indexOf(name) < 0) out.senders.push(name); });
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const seen = {};
      const reD = /(?<![\d.\/])(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})(?![\d.\/]?\d)/g; let m;
      while ((m = reD.exec(t))) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], mo = +m[2] - 1, d = +m[1];
        const dt = new Date(y, mo, d); if (isNaN(dt) || dt.getMonth() !== mo || dt.getDate() !== d || y < 2000 || y > 2100) continue;
        const key = dt.toISOString().slice(0, 10); const days = Math.round((dt - today) / 864e5);
        const deadline = XR_DEADLINE.test(t.slice(Math.max(0, m.index - 24), m.index));
        if (seen[key]) { if (deadline) seen[key].deadline = true; continue; }
        seen[key] = {at: m.index, len: m[0].length, text: m[0], days, deadline}; out.dates.push(seen[key]); }
      const reA = /(?:₪\s?[\d,]+(?:\.\d{1,2})?|[\d,]+(?:\.\d{1,2})?\s?(?:₪|ש"ח|ש״ח|שקלים|שקל|NIS|ILS))/g;
      while ((m = reA.exec(t))) { if (/\d/.test(m[0])) out.amounts.push({at: m.index, len: m[0].length, text: m[0].trim()}); }
      const am = XR_ACT.exec(t); if (am) { out.act = true; out.actWord = am[0].trim(); }
      out.dates.sort((a, b) => a.days - b.days);
      return out;
    }
    const daysWord = n => n === 0 ? tr('today', 'היום') : n === 1 ? tr('tomorrow', 'מחר') : n === -1 ? tr('yesterday', 'אתמול') : n > 0 ? tr('in ' + n + ' days', 'בעוד ' + n + ' ימים') : tr(-n + ' days ago', 'לפני ' + (-n) + ' ימים');
    function explainLetter() {
      const wrap = h('div', {class: 'xr'});
      const ta = h('textarea', {class: 'plus-letter xr-ta', rows: '7', placeholder: tr('Paste the letter or message here.', 'מדביקים כאן את המכתב או ההודעה.'), 'aria-label': tr('Official letter', 'מכתב רשמי')});
      // the letter survives moving between screens, for this visit only — never kept on the phone (it can hold personal details)
      try { ta.value = sessionStorage.getItem('tc-explain-draft') || ''; } catch (_) {}
      const keep = () => { try { sessionStorage.setItem('tc-explain-draft', ta.value); } catch (_) {} };
      const S = {edit: !ta.value.trim()};
      const body = h('div', {class: 'xr-body'});
      const paint = () => {
        const v = ta.value, has = !!v.trim(), x = xray(v), mk = maskIds(v);
        const out = [];
        if (!has || S.edit) {
          const paste = navigator.clipboard && navigator.clipboard.readText ? h('button', {type: 'button', class: 'mp-act', onclick: () => {
            navigator.clipboard.readText().then(t => { if (t && t.trim()) { ta.value = t; keep(); S.edit = false; paint(); } else toast(tr('Nothing to paste. Copy the letter first.', 'אין מה להדביק. קודם מעתיקים את המכתב.')); },
              () => { toast(tr('Paste it by hand: long-press in the box.', 'אפשר להדביק ידנית: לחיצה ארוכה בתיבה.')); ta.focus(); }); }}, icon('clip'), tr('Paste', 'הדבקה')) : null;
          out.push(h('div', {class: 'xr-in'}, ta, h('div', {class: 'xr-in-row'}, paste, has ? h('button', {type: 'button', class: 'mp-act is-main', onclick: () => { S.edit = false; paint(); }}, icon('check'), tr('Done', 'סיום')) : null)));
        }
        if (has && !S.edit) {
          // the letter with marks: dates, amounts and the words that ask for action
          const marks = [].concat(x.dates.map(d => ({at: d.at, len: d.len, cls: d.deadline ? 'is-due' : 'is-date'})), x.amounts.map(a => ({at: a.at, len: a.len, cls: 'is-money'})));
          const reAct = new RegExp(XR_ACT.source, 'gi'); let am, nAct = 0;
          while ((am = reAct.exec(v)) && nAct < 6) { marks.push({at: am.index, len: am[0].length, cls: 'is-act'}); nAct++; }
          marks.sort((a, b) => a.at - b.at);
          const sheet = h('div', {class: 'xr-sheet', dir: 'auto'}); let last = 0;
          let mi = 0;
          marks.forEach(mm => { if (mm.at < last) return; const mEl = h('mark', {class: 'xr-m ' + mm.cls}, v.slice(mm.at, mm.at + mm.len)); mEl.style.setProperty('--i', String(Math.min(mi++, 12))); sheet.append(v.slice(last, mm.at), mEl); last = mm.at + mm.len; });
          sheet.append(v.slice(last));
          // the dates on a line around today
          let line = null;
          if (x.dates.length) {
            const lo = Math.min(-14, ...x.dates.map(d => d.days)), hi = Math.max(30, ...x.dates.map(d => d.days)), span = hi - lo || 1;
            const pos = n => ((n - lo) / span * 100);
            const track = h('div', {class: 'xr-track'}, h('span', {class: 'xr-today'}, h('b', {}), h('small', {}, tr('Today', 'היום'))));
            track.firstChild.style.insetInlineStart = pos(0) + '%';
            x.dates.forEach((d, i) => { const dot = h('span', {class: 'xr-dot' + (d.deadline ? ' is-due' : '') + (d.days < 0 ? ' is-past' : '')}); dot.style.insetInlineStart = pos(d.days) + '%'; dot.style.setProperty('--i', String(Math.min(i, 8))); track.append(dot); });
            line = h('div', {class: 'xr-line', role: 'img', 'aria-label': tr('Dates in the letter: ', 'התאריכים במכתב: ') + x.dates.map(d => d.text + ' ' + daysWord(d.days)).join(', ')}, track);
          }
          const due = x.dates.filter(d => d.deadline && d.days >= 0)[0];
          const facts = h('div', {class: 'xr-facts'},
            x.senders.length ? h('div', {class: 'xr-fact'}, h('span', {class: 'xr-k'}, tr('From', 'מאת')), h('span', {class: 'xr-v'}, x.senders.slice(0, 2).join(', '))) : null,
            due ? h('div', {class: 'xr-fact is-due'}, h('span', {class: 'xr-k'}, tr('Deadline', 'עד מתי')), h('span', {class: 'xr-v'}, h('span', {}, h('bdi', {}, due.text), ', ' + daysWord(due.days)))) : null,
            x.dates.length ? h('div', {class: 'xr-fact'}, h('span', {class: 'xr-k'}, tr('Dates', 'תאריכים')), h('span', {class: 'xr-v'}, ...x.dates.slice(0, 6).map((d, i) => h('span', {class: 'xr-chip' + (d.deadline ? ' is-due' : '') + (d.days < 0 ? ' is-past' : '')}, h('bdi', {}, d.text), h('small', {}, daysWord(d.days)))))) : null,
            x.amounts.length ? h('div', {class: 'xr-fact'}, h('span', {class: 'xr-k'}, tr('Amounts', 'סכומים')), h('span', {class: 'xr-v'}, ...x.amounts.slice(0, 6).map(a => h('span', {class: 'xr-chip is-money'}, h('bdi', {}, a.text))))) : null,
            x.act ? h('div', {class: 'xr-fact is-act'}, h('span', {class: 'xr-k'}, tr('Action', 'פעולה')), h('span', {class: 'xr-v'}, tr('The letter seems to ask you to do something ("' + x.actWord + '").', 'נראה שהמכתב מבקש ממך לעשות משהו ("' + x.actWord + '")'))) : null,
            mk.n ? h('div', {class: 'xr-fact'}, h('span', {class: 'xr-k'}, tr('Privacy', 'פרטיות')), h('span', {class: 'xr-v'}, tr(mk.n + ' identifying number(s) will be hidden before sending.', mk.n + ' מספרים מזהים יוסתרו לפני השליחה.'))) : null);
          const found = facts.children.length;
          out.push(h('section', {class: 'xr-card'},
            h('div', {class: 'xr-card-h'}, h('h3', {}, tr('What is in the letter', 'מה יש במכתב')), h('button', {type: 'button', class: 'plus-link', onclick: () => { S.edit = true; paint(); setTimeout(() => { try { ta.focus({preventScroll: true}); } catch (_) {} }, 30); }}, tr('Edit', 'עריכה'))),
            found ? null : h('p', {class: 'xr-none'}, tr('No dates, amounts or known senders were found in the text. The Companion can still explain it.', 'לא נמצאו בטקסט תאריכים, סכומים או שולח מוכר. המלווה עדיין יכול להסביר.')),
            line, facts, sheet,
            h('p', {class: 'xr-fine'}, tr('Marked automatically from the text, to help you read. The letter itself is what counts.', 'סומן אוטומטית מתוך הטקסט, כדי לעזור לקרוא. מה שקובע הוא המכתב עצמו.'))));
        }
        const go = P.infoOnly ? h('p', {class: 'plus-muted'}, tr('Information-only mode is on.', 'מצב "מידע בלבד" פעיל.')) : h('button', {type: 'button', class: 'plus-btn primary xr-go', disabled: !has, onclick: () => {
          const v0 = ta.value.trim(); if (!v0) { S.edit = true; paint(); return; }
          openTopic('rights', tr('Explain this official letter in simple words: what it says, whether I need to do something, and by when. Do not guess facts that are not written.\n\n', 'אפשר להסביר לי את המכתב הרשמי הזה במילים פשוטות: מה כתוב, האם צריך לעשות משהו, ועד מתי. אל תנחש פרטים שלא כתובים.\n\n') + maskIds(v0).text.slice(0, 4000)); }},
          tr('Explain it to me', 'להסביר לי'));
        out.push(h('div', {class: 'xr-go-row'}, go, has ? h('button', {type: 'button', class: 'plus-link', onclick: () => { ta.value = ''; keep(); S.edit = true; paint(); }}, tr('Clear', 'לנקות')) : null,
          h('button', {type: 'button', class: 'plus-link', onclick: () => showPage('glossary')}, tr('Glossary', 'מילון מונחים'))));
        body.replaceChildren(...out.filter(Boolean));
      };
      let t0 = 0;
      ta.addEventListener('input', () => { keep(); clearTimeout(t0); t0 = setTimeout(() => { const btnGo = body.querySelector('.xr-go'); if (btnGo) btnGo.disabled = !ta.value.trim(); }, 120); });
      ta.addEventListener('paste', () => setTimeout(() => { keep(); if (ta.value.trim()) { S.edit = false; paint(); } }, 0));
      wrap.append(h('div', {class: 'xr-head'}, h('h2', {class: 'xr-title'}, tr('Got an official letter you don\'t understand?', 'קיבלת מכתב רשמי ולא ברור מה כתוב בו?')),
        h('p', {class: 'xr-lead'}, tr('Paste it from WhatsApp, email or a PDF. The phone marks the dates, the amounts and what is asked of you; the Companion explains it in simple words, only after you tap.', 'מדביקים מוואטסאפ, מייל או PDF. הטלפון מסמן את התאריכים, הסכומים ומה מבקשים ממך, והמלווה מסביר במילים פשוטות, רק אחרי שלוחצים.'))), body);
      paint();
      return wrap;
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
    const REC_HE = {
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
    // the same directions in English (5 Dec 2026: an English reader saw them in Hebrew)
    const REC_EN = {
      people: {
        reach: [['Law', 'degree', 'High entry bar; usually needs a good bagrut and a strong psychometric.'], ['Business administration (sought-after school)', 'degree', 'Top programmes are competitive; there are more accessible tracks too.']],
        solid: [['Business administration / marketing', 'degree', 'Many colleges with a reasonable entry bar; leads to management, marketing and sales.'], ['Communications / human resources', 'degree', 'Fits people who like working with people and messages.'], ['Management at a college / the Open University', 'open', 'You can start without a psychometric and build up credits.']],
        easy: [['Management / sales / digital marketing course', 'course', 'A few months, a quick way into the job market.'], ['Entrepreneurship and your own business', 'course', 'The deposit can fund opening a business, and you can start small.']]
      },
      tech: {
        reach: [['Electrical / mechanical / software engineering', 'degree', 'High entry bar and advanced maths; high pay and many openings.']],
        solid: [['Computer science at a college', 'degree', 'Tracks with varied entry bars; a strong base for the tech industry.'], ['Practical engineer (electrical/mechanical/software)', 'handsai', 'About two years, very hands-on, usually funded by the Division; you can go on to a degree.']],
        easy: [['Electrician / mechanic / technician', 'course', 'A sought-after professional certificate, months to about a year.'], ['Programming / QA / cyber course', 'course', 'An intensive bootcamp; fits whoever likes screens and logic.']]
      },
      data: {
        reach: [['Computer science / industrial engineering and management', 'degree', 'High bar and strong maths; high demand in the market.'], ['Economics (sought-after school)', 'degree', 'Competitive; opens finance, consulting and analysis.']],
        solid: [['Accounting / bookkeeping', 'degree', 'A stable, sought-after profession; you can start with bookkeeping and go on.'], ['Information systems / statistics', 'degree', 'A mix of data, business and technology.'], ['Economics/management at the Open University', 'open', 'A flexible start without a psychometric.']],
        easy: [['Data / analyst / QA course', 'course', 'Months, a quick way into data roles.'], ['Bookkeeping (levels 1–3)', 'course', 'A practical, sought-after certificate; evening classes are possible.']]
      },
      care: {
        reach: [['Medicine / psychology', 'degree', 'Among the most competitive tracks; needs an excellent bagrut and a very high psychometric.'], ['Academic nursing', 'degree', 'High demand; a medium-to-high entry bar and a demanding track.']],
        solid: [['Social work / education', 'degree', 'Fits whoever wants to help people; a reasonable entry bar.'], ['Occupational therapy / health professions', 'degree', 'Sought-after care professions at many colleges.']],
        easy: [['Medic / paramedic (continuing from the army)', 'course', 'If you were a medic, you can certify and work quickly.'], ['Retraining for teaching / informal education', 'course', 'A teaching certificate or work in education settings.']]
      },
      field: {
        reach: [['Sports science / geography / biology', 'degree', 'A degree for whoever loves the outdoors, the body or the environment; the entry bar varies.']],
        solid: [['Practical engineer / technical field professions', 'handsai', 'Work in the field together with a professional certificate.'], ['Tourism / leisure management', 'degree', 'Fits whoever likes people, movement and guiding.']],
        easy: [['Tour guiding / field-school guide / adventure', 'course', 'Short certificates that build on your army experience.'], ['Fitness coaching / agriculture / security', 'course', 'A quick way into active work in the field.']]
      }
    };
    const REC = new Proxy({}, {get: (_, k) => (he() ? REC_HE : REC_EN)[k]});
    const ROUTE_LABEL = {degree: tr('Bachelor\'s degree', 'תואר ראשון'), handsai: tr('Practical engineer', 'הנדסאי'), course: tr('Course / certificate', 'קורס / תעודה'), open: tr('Open University', 'האוניברסיטה הפתוחה'), mechina: tr('Mechina', 'מכינה')};
    /* ================= Study & career compass (6 Dec 2026) =================
       Owner: "the guidance on what to study is not sharp — research it deeply, nothing without a basis".
       Built on three evidence lines, all named on the result screen:
       1. Interests: 30 short work activities, 5 per Holland RIASEC type, rated like / not sure / not for me — the
          activity-preference format of the O*NET Interest Profiler. The person's six scores are compared with the
          O*NET 30.0 interest profile (scale OI) of each profession and degree field by profile correlation; congruence
          between interests and environment predicts performance and persistence better than interest alone
          (Nye, Su, Rounds & Drasgow, 2012, Perspectives on Psychological Science 7(4):384-403).
       2. The decision process: Gati & Asher's PIC model (Prescreening, In-depth exploration, Choice), Hebrew University —
          the result ends with a short list, a check per option and a choice with a second best.
       3. Israeli facts only from the app's own sourced data: Avodata pay per profession, Labor/MOD courses, the CHE list of
          recognised programmes. Nothing is invented: what we have no data for does not move the ranking, and says so. */
    const cmpArr = x => Array.isArray(x) ? x : [];
    const CMP_T = ['R', 'I', 'A', 'S', 'E', 'C'];
    const CMP_TYPE = {
      R: [['Hands-on', 'מעשי'], ['Fixing, building, tools, outdoors', 'לתקן, לבנות, כלים, שטח']],
      I: [['Investigating', 'חוקר'], ['Figuring out why, numbers, science', 'להבין למה, מספרים, מדע']],
      A: [['Creative', 'יוצר'], ['Design, words, image, sound', 'עיצוב, מילים, תמונה, צליל']],
      S: [['People-helping', 'אנשים ועזרה'], ['Teaching, care, support', 'ללמד, לטפל, לתמוך']],
      E: [['Leading', 'מוביל'], ['Leading, persuading, starting things', 'להוביל, לשכנע, להקים']],
      C: [['Organising', 'מסדר'], ['Order, data, accuracy', 'סדר, נתונים, דיוק']]
    };
    // 30 activities, written for this app (not copied from any instrument): 5 per type, one of each type per screen
    const CMP_ITEMS = {
      R: [['Fix an engine or a device that broke', 'לתקן מנוע או מכשיר שהתקלקל'], ['Build or assemble something with your hands', 'לבנות או להרכיב משהו בידיים'], ['Work outside, in the field', 'לעבוד בחוץ, בשטח'], ['Operate a machine or heavy tool', 'להפעיל מכונה או כלי עבודה כבד'], ['Install electrical or communication systems', 'להתקין מערכות חשמל או תקשורת']],
      I: [['Find out why something happens', 'לחקור למה משהו קורה ולמצוא את הסיבה'], ['Solve a maths or logic problem', 'לפתור בעיה מתמטית או לוגית'], ['Analyse data and find patterns in it', 'לנתח נתונים ולמצוא בהם דפוסים'], ['Run an experiment in a lab', 'לערוך ניסוי במעבדה'], ['Learn how the body or nature works', 'ללמוד איך הגוף או הטבע עובדים']],
      A: [['Design something: graphics, a space or a product', 'לעצב משהו: גרפיקה, חלל או מוצר'], ['Write a story, content or a script', 'לכתוב סיפור, תוכן או תסריט'], ['Film or edit a video', 'לצלם או לערוך סרטון'], ['Play, sing or produce music', 'לנגן, לשיר או להפיק מוזיקה'], ['Come up with an original idea for something new', 'להמציא רעיון מקורי למשהו חדש']],
      S: [['Teach or guide others', 'ללמד או להדריך אחרים'], ['Help someone going through a hard time', 'לעזור למישהו שעובר תקופה קשה'], ['Care for people\'s health', 'לטפל באנשים ובבריאות שלהם'], ['Work with children or teenagers', 'לעבוד עם ילדים או בני נוער'], ['Listen and give advice', 'להקשיב ולתת עצה']],
      E: [['Lead a team and make decisions', 'להוביל צוות ולקבל החלטות'], ['Persuade people or sell', 'לשכנע אנשים או למכור'], ['Start something of your own: a business, a project', 'להקים משהו משלך: עסק או מיזם'], ['Run a project to the end', 'לנהל פרויקט עד הסוף'], ['Negotiate a deal', 'לנהל משא ומתן']],
      C: [['Organise information in tables and systems', 'לארגן מידע בטבלאות ובמערכות'], ['Work by clear, exact procedures', 'לעבוד לפי נהלים מסודרים ומדויקים'], ['Manage a budget, accounts or stock', 'לנהל תקציב, חשבונות או מלאי'], ['Check details and catch mistakes', 'לבדוק פרטים ולמצוא טעויות'], ['Plan schedules and rosters', 'לתכנן לוחות זמנים ושיבוצים']]
    };
    const CMP_VALUES = {
      pay: [['Earning well', 'להרוויח טוב'], 'Avodata'],
      fast: [['Starting work soon', 'להתחיל לעבוד מהר'], 'paths'],
      help: [['Helping people', 'לעזור לאנשים'], 'onet'],
      create: [['Creating', 'ליצור'], 'onet'],
      own: [['Being my own boss', 'להיות עצמאי/ת'], 'onet'],
      outdoors: [['Moving, outdoors', 'בתנועה ובחוץ'], 'catalog'],
      balance: [['Reasonable hours', 'שעות סבירות'], 'Avodata'],
      stable: [['Stability', 'יציבות'], 'none']
    };
    const CMP_SRC = [
      [['Nye, Su, Rounds & Drasgow (2012): interests, fit and performance — a meta-analysis of 60 years', 'ניי, סו, ראונדס ודרסגו (2012): תחומי עניין, התאמה והצלחה — מטא-אנליזה של 60 שנה'], 'https://pubmed.ncbi.nlm.nih.gov/26168474/'],
      [['O*NET 30.0: career interest types (RIASEC) for 923 occupations, CC BY 4.0', 'O*NET 30.0: סוגי תחומי עניין (RIASEC) ל-923 מקצועות, CC BY 4.0'], 'https://www.onetcenter.org/dictionary/30.3/text/career_interest_types.html'],
      [['Gati & Asher: the PIC model — prescreening, in-depth exploration, choice (Hebrew University)', 'גתי ואשר: מודל PIC — צמצום, בדיקה לעומק, בחירה (האוניברסיטה העברית)'], 'https://kivunim.huji.ac.il/cddq/pic2.htm'],
      [['Avodata (Ministry of Labor): pay and hours per occupation', 'עבודאטה (משרד העבודה): שכר ושעות לפי מקצוע'], 'https://avodata.labor.gov.il/'],
      [['Council for Higher Education: recognised institutions and programmes', 'המועצה להשכלה גבוהה: מוסדות ותוכניות מוכרים'], 'https://che.org.il/']
    ];
    const cmpCorr = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
      let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; sa += da * da; sb += db * db; }
      return sa && sb ? sab / Math.sqrt(sa * sb) : null; };
    const cmpCode = sc => CMP_T.slice().sort((x, y) => sc[y] - sc[x]).slice(0, 3);
    const cmpFitLabel = r => r >= 0.7 ? tr('Strong fit', 'התאמה גבוהה') : r >= 0.45 ? tr('Good fit', 'התאמה טובה') : tr('Partial fit', 'התאמה חלקית');
    // a small hexagon: the person's six scores on Holland's circle, in RIASEC order
    function cmpHex(sc) {
      const ns = 'http://www.w3.org/2000/svg', S = 220, c = S / 2, R = 78;
      const pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [c + Math.cos(a) * r, c + Math.sin(a) * r]; };
      const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 ' + S + ' ' + S); svg.setAttribute('class', 'cmp-hex'); svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', CMP_T.map(t => tr(CMP_TYPE[t][0][0], CMP_TYPE[t][0][1]) + ' ' + Math.round(sc[t] * 100) + '%').join(', '));
      const poly = (pts, cls) => { const p = document.createElementNS(ns, 'polygon'); p.setAttribute('points', pts.map(x => x.join(',')).join(' ')); p.setAttribute('class', cls); svg.append(p); };
      [1, 0.66, 0.33].forEach(f => poly(CMP_T.map((_, i) => pt(i, R * f)), 'cmp-hex-grid'));
      poly(CMP_T.map((t, i) => pt(i, R * Math.max(0.06, sc[t]))), 'cmp-hex-me');
      CMP_T.forEach((t, i) => { const [x, y] = pt(i, R + 20); const tx = document.createElementNS(ns, 'text'); tx.setAttribute('x', x); tx.setAttribute('y', y + 4); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('class', 'cmp-hex-l'); tx.textContent = tr(CMP_TYPE[t][0][0], CMP_TYPE[t][0][1]); svg.append(tx); });
      return svg;
    }
    function fieldQuiz() {
      const wrap = h('div', {class: 'cmp'});
      const box = h('div', {'aria-live': 'polite'});
      const SAVE_KEY = 'momentum-compass-v1';
      const blank = () => ({stage: '', it: {}, values: [], valuesDone: false, bagrut: '', bagrutAvg: '', psy: '', psyBand: '', length: '', style: '', hist: [], page: 0});
      const st = blank();
      // what the shared profile already knows is not asked again (bagrut, grades, psychometric)
      const fromProfile = () => { try {
        const sp = window.TCProfile && window.TCProfile.get(); if (!sp) return;
        const bmap = {full: 'full', partial: 'partial', none: 'none', no12: 'none'}, e = sp.education || {}, B = window.TCProfile;
        if (!st.bagrut && bmap[e.bagrut]) st.bagrut = bmap[e.bagrut];
        if (!st.psy && (e.psychometric === 'done' || e.psychometric === 'no')) st.psy = e.psychometric;
        const bBand = e.bagrutAvgBand || (e.bagrutAvg !== '' && e.bagrutAvg != null && B.bagrutBand ? B.bagrutBand(Number(e.bagrutAvg)) : '');
        const pBand = e.psyBand || (e.psyScore !== '' && e.psyScore != null && B.psyBandOf ? B.psyBandOf(Number(e.psyScore)) : '');
        if (!st.bagrutAvg && bBand && st.bagrut !== 'none') st.bagrutAvg = bBand;
        if (!st.psyBand && pBand && st.psy === 'done') st.psyBand = pBand;
      } catch (_) {} };
      const writeBack = (id, v) => { try {
        const T = window.TCProfile; if (!T) return; const e = T.get().education || {};
        if (id === 'bagrut') { const m = {full: 'full', partial: 'partial', none: 'none'}; if (m[v]) T.set('education.bagrut', m[v]); if (v === 'none') { T.set('education.bagrutAvg', ''); T.set('education.bagrutAvgBand', ''); } }
        if (id === 'psy') { if (v === 'done' || v === 'no') T.set('education.psychometric', v); if (v !== 'done') { T.set('education.psyScore', ''); T.set('education.psyBand', ''); } }
        if (id === 'bagrutAvg') { T.set('education.bagrutAvgBand', v); if (e.bagrutAvg !== '' && e.bagrutAvg != null && T.bagrutBand && T.bagrutBand(Number(e.bagrutAvg)) !== v) T.set('education.bagrutAvg', ''); }
        if (id === 'psyBand') { T.set('education.psyBand', v); if (e.psyScore !== '' && e.psyScore != null && T.psyBandOf && T.psyBandOf(Number(e.psyScore)) !== v) T.set('education.psyScore', ''); }
      } catch (_) {} };
      let resumed = false;
      try { const sv = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null'); if (sv && typeof sv === 'object' && sv.stage) { Object.assign(st, sv); resumed = true; } } catch (_) {}
      // a finished compass opens on its result the next day too; the answers live with the result in the on-device profile
      if (!resumed) { try { const M = window.MomentumProfile, q = M && M.read().quiz; if (q && q.v === 2 && q.answers && typeof q.answers === 'object' && q.answers.stage) { Object.assign(st, q.answers); st.hist = []; } } catch (_) {} }
      fromProfile();
      const keep = () => { try { sessionStorage.setItem(SAVE_KEY, JSON.stringify(st)); } catch (_) {} };
      const reset = () => { Object.assign(st, blank()); try { sessionStorage.removeItem(SAVE_KEY); } catch (_) {} resumed = false; fromProfile(); paint(); };
      const itemsDone = () => CMP_T.every(t => [0, 1, 2, 3, 4].every(i => st.it[t + i] != null));
      const scores = () => { const o = {}; CMP_T.forEach(t => { let s = 0; for (let i = 0; i < 5; i++) s += Number(st.it[t + i] || 0); o[t] = s / 10; }); return o; };
      // the steps in order; already-known answers are skipped
      function nextStep() {
        if (!st.stage) return 'stage';
        if (!itemsDone()) return 'items';
        if (!st.valuesDone) return 'values';
        if (!st.bagrut) return 'bagrut';
        if ((st.bagrut === 'full' || st.bagrut === 'partial') && !st.bagrutAvg) return 'bagrutAvg';
        if (!st.psy) return 'psy';
        if (st.psy === 'done' && !st.psyBand) return 'psyBand';
        if (!st.length) return 'length';
        if (!st.style) return 'style';
        return null;
      }
      const STEPS_ALL = ['stage', 'items', 'values', 'bagrut', 'bagrutAvg', 'psy', 'psyBand', 'length', 'style'];
      const ONE = {
        stage: [['Where are you with the decision?', 'איפה ' + gword('אתה', 'את', 'את/ה') + ' עם ההחלטה?'], ['So the result starts from the right stage.', 'כדי שהתוצאה תתחיל מהשלב הנכון.'],
          [['No idea yet', 'אין לי מושג עדיין', 'none'], ['A few ideas', 'יש לי כמה רעיונות', 'some'], ['Torn between 2–3 options', 'מתלבט/ת בין 2–3 אפשרויות', 'few'], ['Already chose, want to check', 'כבר בחרתי ורוצה לבדוק', 'chose']]],
        bagrut: [['Do you have a bagrut (matriculation) certificate?', 'יש לך תעודת בגרות?'], ['Most degrees need a full bagrut; without one there are other routes.', 'רוב התארים דורשים בגרות מלאה; בלעדיה יש מסלולים אחרים.'],
          [['Yes, full bagrut', 'כן, בגרות מלאה', 'full'], ['Partial: some exams missing', 'חלקית: חסרות לי בחינות', 'partial'], ['No bagrut', 'אין לי בגרות', 'none']]],
        bagrutAvg: [['Roughly, your bagrut average?', 'בערך, מה ממוצע הבגרות שלך?'], ['With the bonus for 5-unit subjects. An estimate is fine.', 'כולל הבונוס על 5 יחידות. מספיקה הערכה.'],
          [['Under 90', 'מתחת ל-90', 'lo'], ['90–100', '90–100', 'mid'], ['100–110', '100–110', 'hi'], ['110+', '110 ומעלה', 'top'], ['Not sure', gword('לא בטוח', 'לא בטוחה', 'לא בטוח/ה'), 'na']]],
        psy: [['Have you taken the psychometric exam?', 'עשית את המבחן הפסיכומטרי?'], ['Some routes don\'t need it: practical engineering, courses, the Open University.', 'יש מסלולים שלא צריכים אותו: הנדסאות, קורסים, האוניברסיטה הפתוחה.'],
          [['Yes', 'כן, עשיתי', 'done'], ['Not yet', 'עוד לא', 'no'], ['Exempt / an alternative route', 'פטור / מסלול בלי פסיכומטרי', 'exempt']]],
        psyBand: [['Roughly, your psychometric score?', 'בערך, מה הציון בפסיכומטרי?'], ['Out of 800. An estimate is fine.', 'מתוך 800. מספיקה הערכה.'],
          [['Under 550', 'מתחת ל-550', 'lo'], ['550–620', '550–620', 'mid'], ['620–680', '620–680', 'hi'], ['680+', '680 ומעלה', 'top'], ['Don\'t remember', gword('לא זוכר', 'לא זוכרת', 'לא זוכר/ת'), 'na']]],
        length: [['How long are you willing to study?', 'כמה זמן אפשר להשקיע בלימודים?'], null,
          [['A few months (a course)', 'כמה חודשים (קורס)', 'short'], ['About 2 years', 'בערך שנתיים', 'mid'], ['3–4 years (a degree)', '3–4 שנים (תואר)', 'long'], ['Flexible', 'גמיש — לא משנה לי', 'any']]],
        style: [['How do you prefer to learn?', 'איך נוח לך יותר ללמוד?'], null,
          [['Theory, lectures and reading', 'עיוני: הרצאות וקריאה', 'academic'], ['Hands-on, practical', 'מעשי: עם הידיים', 'hands'], ['A mix of both', 'שילוב של שניהם', 'mix']]]
      };
      let S_DIR = 0;
      const motionOff = () => document.documentElement.getAttribute('data-motion') === 'reduce';
      const goBack = () => {
        const id = st.hist.pop(); if (!id) return;
        if (id === 'items') { st.page = Math.max(0, st.page - 1); if (st.page === 0 && !CMP_T.some(t => st.it[t + '0'] != null)) st.stage = ''; }
        else if (id === 'values') { st.valuesDone = false; }
        else { st[id] = ''; if (id === 'bagrut') st.bagrutAvg = ''; if (id === 'psy') st.psyBand = ''; }
        keep(); S_DIR = -1; paint();
      };
      const progress = cur => { const shown = STEPS_ALL.filter(k => k === 'items' || k === 'stage' || k === 'values' || ONE[k]);
        const pos = Math.max(0, shown.indexOf(cur));
        return h('div', {class: 'fq-prog', 'aria-hidden': 'true'}, ...shown.map((k, i) => h('i', {class: i < pos ? 'on' : i === pos ? 'now' : ''}))); };
      const top = (cur, label) => h('div', {class: 'fq-q-top'}, h('span', {class: 'fq-count'}, label),
        st.hist.length ? h('button', {type: 'button', class: 'plus-link fq-back', onclick: goBack}, tr('Back', 'חזרה')) : null);
      function oneQuestion(id) {
        const q = ONE[id];
        return h('section', {class: 'fq-q' + (S_DIR > 0 ? ' in-next' : S_DIR < 0 ? ' in-back' : '')},
          top(id, id === 'stage' ? tr('Before we start', 'לפני שמתחילים') : tr('A few facts', 'כמה עובדות')), progress(id),
          resumed ? h('p', {class: 'fq-resume'}, tr('Picking up where you stopped.', 'ממשיכים מאיפה שעצרת.')) : null,
          h('h3', {class: 'fq-title'}, tr(q[0][0], q[0][1])), q[1] ? h('p', {class: 'fq-hint'}, tr(q[1][0], q[1][1])) : null,
          h('div', {class: 'fq-opts', role: 'group', 'aria-label': tr(q[0][0], q[0][1])}, q[2].map(([en, hb, v]) => h('button', {type: 'button', class: 'fq-opt' + (st[id] === v ? ' is-picked' : ''), onclick: e => {
            e.currentTarget.classList.add('is-picked'); st[id] = v; st.hist.push(id); if (id !== 'stage') writeBack(id, v); keep(); S_DIR = 1;
            setTimeout(paint, motionOff() ? 0 : 160);
          }}, h('span', {class: 'fq-opt-t'}, tr(en, hb)), h('span', {class: 'fq-opt-dot', 'aria-hidden': 'true'})))));
      }
      // six activities a screen, one of each type; three answers each — like it / not sure / not for me
      function itemsScreen() {
        const p = Math.min(4, st.page || 0), keys = CMP_T.map(t => t + p);
        const ANS = [[2, tr('Like it', 'כיף לי'), 'is-yes'], [1, tr('Not sure', 'ככה-ככה'), 'is-mid'], [0, tr('Not for me', 'לא בשבילי'), 'is-no']];
        const next = h('button', {type: 'button', class: 'plus-btn primary cmp-next', disabled: !keys.every(k => st.it[k] != null), onclick: () => {
          st.hist.push('items'); if (p < 4) st.page = p + 1; keep(); S_DIR = 1; paint(); }}, p < 4 ? tr('Next', 'הבא') : tr('Continue', 'להמשיך'));
        const rows = keys.map((k, i) => { const t = k[0], n = Number(k.slice(1)), txt = CMP_ITEMS[t][n];
          return h('div', {class: 'cmp-item', role: 'group', 'aria-label': tr(txt[0], txt[1])},
            h('p', {class: 'cmp-item-t'}, tr(txt[0], txt[1])),
            h('div', {class: 'cmp-ans'}, ANS.map(([v, l, cls]) => h('button', {type: 'button', class: 'cmp-a ' + cls + (st.it[k] === v ? ' is-on' : ''), 'aria-pressed': st.it[k] === v ? 'true' : 'false', onclick: e => {
              st.it[k] = v; keep(); const row = e.currentTarget.parentNode; row.querySelectorAll('.cmp-a').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
              next.disabled = !keys.every(x => st.it[x] != null); }}, l)))); });
        return h('section', {class: 'fq-q cmp-items' + (S_DIR > 0 ? ' in-next' : S_DIR < 0 ? ' in-back' : '')},
          top('items', tr('Activities ' + (p + 1) + ' of 5', 'פעילויות ' + (p + 1) + ' מתוך 5')), progress('items'),
          h('h3', {class: 'fq-title'}, tr('How much would you enjoy doing this?', 'כמה היה כיף לך לעשות את זה?')),
          h('p', {class: 'fq-hint'}, tr('Not whether you know how, and not the pay — only whether you\'d like it.', 'לא אם ' + gword('אתה יודע', 'את יודעת', 'יודעים') + ' איך, ולא כמה זה משלם — רק אם זה היה ' + gword('מעניין אותך', 'מעניין אותך', 'מעניין') + '.')),
          h('div', {class: 'cmp-list'}, ...rows), next);
      }
      function valuesScreen() {
        const chosen = new Set(st.values || []);
        const go = h('button', {type: 'button', class: 'plus-btn primary cmp-next', onclick: () => { st.values = Array.from(chosen); st.valuesDone = true; st.hist.push('values'); keep(); S_DIR = 1; paint(); }}, tr('Continue', 'להמשיך'));
        return h('section', {class: 'fq-q' + (S_DIR > 0 ? ' in-next' : S_DIR < 0 ? ' in-back' : '')},
          top('values', tr('What matters to you', 'מה חשוב לך')), progress('values'),
          h('h3', {class: 'fq-title'}, tr('What matters most in your work? Up to 3', 'מה הכי חשוב לך בעבודה? עד 3')),
          h('p', {class: 'fq-hint'}, tr('It only changes the order where we have real data for it.', 'זה משנה את הסדר רק איפה שיש לנו נתונים אמיתיים.')),
          h('div', {class: 'cmp-vals', role: 'group'}, Object.keys(CMP_VALUES).map(v => h('button', {type: 'button', class: 'plus-chip cmp-val' + (chosen.has(v) ? ' on' : ''), 'aria-pressed': chosen.has(v) ? 'true' : 'false', onclick: e => {
            if (chosen.has(v)) chosen.delete(v); else { if (chosen.size >= 3) return toast(tr('Up to 3', 'עד 3')); chosen.add(v); }
            e.currentTarget.classList.toggle('on', chosen.has(v)); e.currentTarget.setAttribute('aria-pressed', chosen.has(v) ? 'true' : 'false'); }}, tr(CMP_VALUES[v][0][0], CMP_VALUES[v][0][1])))),
          go);
      }
      // academic readiness, honest and cautious: from the bands the person gave, never a promise of admission
      function tier() {
        if (st.bagrut === 'none') return 'base';
        const strong = {top: 2, hi: 2, mid: 1, lo: 0, na: 0}; let sc = 0, known = 0;
        if (st.bagrutAvg && st.bagrutAvg !== 'na') { sc += strong[st.bagrutAvg]; known++; }
        if (st.psy === 'done' && st.psyBand && st.psyBand !== 'na') { sc += strong[st.psyBand]; known++; }
        if (st.bagrut === 'partial') sc = Math.min(sc, 1);
        if (!known) return 'solid'; const avg = sc / known; return avg >= 1.8 ? 'reach' : avg >= 0.8 ? 'solid' : 'easy';
      }
      function readiness() {
        if (st.bagrut === 'none' || st.bagrut === 'partial') return tr('First step for a degree: a pre-academic mechina or completing the bagrut. The MOD Division helps fund dedicated mechinot for discharged soldiers, by its criteria. Most Open University programmes accept you without a bagrut.', 'צעד ראשון לתואר: מכינה קדם-אקדמית או השלמת בגרות. האגף לחיילים משוחררים מסייע במימון מכינות ייעודיות, לפי הקריטריונים שלו. באוניברסיטה הפתוחה רוב המסלולים מקבלים גם בלי בגרות.');
        if (st.psy === 'no') return tr('You have a bagrut but no psychometric yet. Many programmes also have a bagrut-only route, with a threshold per programme; the psychometric opens more of them. The personal deposit can fund a prep course.', 'יש לך בגרות ועוד אין פסיכומטרי. להרבה תוכניות יש גם מסלול קבלה לפי בגרות בלבד, עם סף לכל תוכנית; הפסיכומטרי פותח עוד. הפיקדון האישי יכול לממן קורס הכנה.');
        const t = tier();
        if (t === 'reach') return tr('Your grades fit competitive programmes too. Apply to a few, including one you are sure to get into.', 'הציונים שלך מתאימים גם לתוכניות תחרותיות. כדאי להגיש לכמה, כולל אחת שבטוח מתקבלים אליה.');
        if (t === 'easy') return tr('Many good programmes are open to you now. For a specific competitive one, raising the psychometric or starting at the Open University and transferring are realistic routes.', 'הרבה תוכניות טובות פתוחות בפניך עכשיו. לתוכנית תחרותית מסוימת, שיפור הפסיכומטרי או התחלה באוניברסיטה הפתוחה ומעבר הם דרכים מציאותיות.');
        return tr('A good base. Check each programme\'s exact threshold with the institution — most have an admission-chances calculator on their site.', 'בסיס טוב. את הסף המדויק של כל תוכנית בודקים מול המוסד — לרובם יש מחשבון סיכויי קבלה באתר.');
      }
      const hasRoute = (p, type) => cmpArr(p.paths).some(x => x.type === type);
      const shortRoute = p => cmpArr(p.paths).some(x => x.type === 'course' || x.type === 'apprenticeship');
      // the profession ranking: interest fit first; values move it only where the catalogue has the data
      function rankProfessions(sc, profs) {
        const me = CMP_T.map(t => sc[t]), C = window.TCCompass || {}, pay = profs.map(p => p.earnings && p.earnings.averageMonthly).filter(Boolean).sort((a, b) => a - b);
        const payRank = v => { if (!v || !pay.length) return null; let i = 0; while (i < pay.length && pay[i] < v) i++; return i / pay.length; };
        const V = new Set(st.values || []);
        return profs.filter(p => C.prof && C.prof[p.id]).map(p => {
          const oi = C.prof[p.id].slice(1), r = cmpCorr(me, oi); if (r == null) return null;
          let bonus = 0; const why = [];
          if (V.has('pay')) { const pr = payRank(p.earnings && p.earnings.averageMonthly); if (pr != null) { bonus += 0.15 * pr; if (pr >= 0.66) why.push(tr('Higher pay (Avodata)', 'שכר גבוה יחסית (עבודאטה)')); } }
          if (V.has('fast') && shortRoute(p)) { bonus += 0.08; why.push(tr('A course gets you in', 'נכנסים דרך קורס')); }
          if (V.has('outdoors') && p.environment && /outdoor|mixed/.test(p.environment.indoorOutdoor || '')) { bonus += 0.06; why.push(tr('Work outside or on the move', 'עבודה בחוץ או בתנועה')); }
          const wh = p.environment && p.environment.weeklyHours && p.environment.weeklyHours.value;
          if (V.has('balance') && wh) { if (wh <= 42) { bonus += 0.06; why.push(tr('About ' + Math.round(wh) + ' h a week (Avodata)', 'כ-' + Math.round(wh) + ' שעות בשבוע (עבודאטה)')); } }
          if (V.has('help') && oi[3] >= 5) { bonus += 0.05; why.push(tr('Helping people is the core', 'עזרה לאנשים בלב העבודה')); }
          if (V.has('create') && oi[2] >= 5) { bonus += 0.05; why.push(tr('Creative work', 'עבודה יצירתית')); }
          if (V.has('own') && oi[4] >= 5) { bonus += 0.05; why.push(tr('Room to lead and initiate', 'מקום להוביל וליזום')); }
          // the time the person can invest and how they like to learn: a fit, not a filter
          if (st.length === 'short' && shortRoute(p)) bonus += 0.05;
          if (st.style === 'hands' && shortRoute(p)) bonus += 0.03;
          return {p, r, score: r + bonus, why, soc: C.prof[p.id][0]};
        }).filter(Boolean).sort((a, b) => b.score - a.score);
      }
      function rankDegrees(sc) {
        const me = CMP_T.map(t => sc[t]), C = window.TCCompass || {};
        return cmpArr(C.degrees).map(d => ({d, r: cmpCorr(me, d.oi)})).filter(x => x.r != null).sort((a, b) => b.r - a.r);
      }
      const why2 = (sc, oi) => { const mine = cmpCode(sc).slice(0, 2), job = CMP_T.slice().sort((x, y) => oi[CMP_T.indexOf(y)] - oi[CMP_T.indexOf(x)]).slice(0, 2);
        const both = mine.filter(t => job.indexOf(t) >= 0); return both.length ? tr('What you and this work share: ', 'משותף לך ולעבודה הזו: ') + both.map(t => tr(CMP_TYPE[t][0][0], CMP_TYPE[t][0][1])).join(tr(' and ', ', ')) : ''; };
      const fmtPay = e => { if (!e) return ''; const st0 = e.startMonthly, n = x => Number(x).toLocaleString(he() ? 'he-IL' : 'en-US');
        if (st0 && st0.min != null) return tr('Ages 25–34: ', 'בגילאי 25–34: ') + n(st0.min) + ' ₪'; if (e.averageMonthly) return tr('Average ', 'ממוצע ') + n(e.averageMonthly) + ' ₪'; return ''; };
      const openProf = id => { if (window.__mpOpenProf) window.__mpOpenProf(id); else showPage('professions'); };
      const openDegrees = f => { window.__xField = f || ''; showPage('degrees'); };
      function result() {
        const sc = scores(), code = cmpCode(sc), flat = Math.max(...CMP_T.map(t => sc[t])) - Math.min(...CMP_T.map(t => sc[t])) < 0.15;
        const out = h('section', {class: 'fq-res cmp-res'});
        // keep the result: v2 marks the compass; tags keep the older field words other screens read
        const LEG = {R: 'tech', I: 'data', A: 'people', S: 'care', E: 'people', C: 'data'};
        try { const M = window.MomentumProfile; if (M) { const pr = M.read(), keepA = JSON.parse(JSON.stringify(st)); delete keepA.hist;
          const same = pr.quiz && pr.quiz.v === 2 && JSON.stringify(pr.quiz.answers || null) === JSON.stringify(keepA);
          if (!same) { pr.quiz = {v: 2, tags: [LEG[code[0]]], code: code.join(''), scores: sc, values: st.values, stage: st.stage, date: localYMD(), answers: keepA}; M.write(pr); } } } catch (_) {}
        try { const T = window.TCProfile, sp = T && T.get(); if (sp) {
          if ((!sp.education.bagrut || sp.education.bagrut === 'unknown') && ['full', 'partial', 'none'].indexOf(st.bagrut) >= 0) T.set('education.bagrut', st.bagrut);
          if (!sp.education.psychometric && st.psy === 'done') T.set('education.psychometric', 'done'); } } catch (_) {}
        out.append(h('div', {class: 'cmp-hero'},
          h('div', {class: 'cmp-hero-t'}, h('small', {}, tr('Your interest profile', 'פרופיל תחומי העניין שלך')),
            h('strong', {}, code.slice(0, 2).map(t => tr(CMP_TYPE[t][0][0], CMP_TYPE[t][0][1])).join(' · ')),
            h('span', {}, code.slice(0, 2).map(t => tr(CMP_TYPE[t][1][0], CMP_TYPE[t][1][1])).join('. ') + '.'),
            flat ? h('p', {class: 'cmp-flat'}, tr('Your answers came out fairly even, so the ranking below is less sharp. That is common — the in-depth check in step 2 matters more for you.', 'התשובות שלך יצאו די אחידות, ולכן הדירוג פחות חד. זה נפוץ — הבדיקה המעמיקה בשלב 2 חשובה לך יותר.')) : null),
          cmpHex(sc)));
        out.append(h('p', {class: 'fq-ready'}, readiness()));
        const list = h('div', {class: 'cmp-list-res'}, h('p', {class: 'plus-muted'}, tr('Loading professions…', 'טוען מקצועות…')));
        const deg = h('div', {class: 'cmp-deg'});
        out.append(h('h3', {class: 'fq-h'}, tr('Professions that fit your profile', 'מקצועות שמתאימים לפרופיל שלך')), list);
        out.append(h('h3', {class: 'fq-h'}, tr('Degrees worth checking', 'תארים ששווה לבדוק')), deg);
        // degrees: fit, the route that fits the person's situation, and the recognised programmes in the CHE list
        const noFull = st.bagrut === 'none' || st.bagrut === 'partial';
        rankDegrees(sc).slice(0, 4).forEach(({d, r}) => {
          deg.append(h('article', {class: 'cmp-card'},
            h('div', {class: 'cmp-card-top'}, h('strong', {}, he() ? d.he : d.en), h('span', {class: 'cmp-fit'}, h('b', {}, Math.round(Math.max(0, r) * 100) + '%'), h('small', {}, cmpFitLabel(r)))),
            why2(sc, d.oi) ? h('p', {class: 'cmp-why'}, why2(sc, d.oi)) : null,
            noFull ? h('p', {class: 'fq-pre'}, tr('After a mechina or completing the bagrut — or start at the Open University', 'אחרי מכינה או השלמת בגרות — או להתחיל באוניברסיטה הפתוחה')) : null,
            h('div', {class: 'plus-row'}, btn(tr('Where to study it', 'איפה לומדים את זה') + (he() ? ' ‹' : ' ›'), () => openDegrees(d.field), 'plus-link'),
              cmpArr(d.rel).length ? btn(tr('Related professions', 'מקצועות קרובים'), () => openProf(d.rel[0]), 'plus-link') : null)));
        });
        const MV = window.MomentumV6;
        (MV && MV.load ? MV.load('professions') : Promise.reject()).then(D => {
          const ranked = rankProfessions(sc, D.professions || []);
          list.replaceChildren(...ranked.slice(0, 6).map(({p, r, why, soc}) => {
            const pay = fmtPay(p.earnings), routes = [hasRoute(p, 'course') ? tr('Course', 'קורס') : '', hasRoute(p, 'apprenticeship') ? tr('Apprenticeship', 'התלמדות') : '', hasRoute(p, 'degree') ? tr('Degree', 'תואר') : ''].filter(Boolean);
            const w = why2(sc, window.TCCompass.prof[p.id].slice(1));
            return h('article', {class: 'cmp-card'},
              h('div', {class: 'cmp-card-top'}, h('strong', {}, (he() ? p.title.he : p.title.en) || p.id), h('span', {class: 'cmp-fit'}, h('b', {}, Math.round(Math.max(0, r) * 100) + '%'), h('small', {}, cmpFitLabel(r)))),
              w ? h('p', {class: 'cmp-why'}, w) : null,
              h('div', {class: 'cmp-facts'}, pay ? h('span', {}, pay) : null, routes.length ? h('span', {}, tr('Way in: ', 'הדרך פנימה: ') + routes.join(' / ')) : null, ...why.map(x => h('span', {class: 'is-val'}, x))),
              h('div', {class: 'plus-row'}, btn(tr('The profession', 'למקצוע') + (he() ? ' ‹' : ' ›'), () => openProf(p.id), 'plus-link'),
                btn(tr('Save to check', 'לשמור לבדיקה'), () => saveAction(tr('Check the profession: ', 'לבדוק את המקצוע: ') + (he() ? p.title.he : p.title.en), [pay, tr('Talk to 2 people who work in it; read the Avodata page', 'לדבר עם 2 אנשים שעובדים בזה; לקרוא את עמוד עבודאטה')].filter(Boolean).join('\n')), 'plus-link')),
              h('small', {class: 'cmp-src'}, tr('Interest profile: ', 'פרופיל עניין: '), h('bdi', {dir: 'ltr'}, 'O*NET ' + soc), p.earnings && p.earnings.year ? tr(' · pay: Avodata ' + p.earnings.year, ' · שכר: עבודאטה ' + p.earnings.year) : ''));
          }));
          if (!ranked.length) list.replaceChildren(note(tr('No professions to rank right now.', 'אין כרגע מקצועות לדירוג.')));
        }).catch(() => list.replaceChildren(note(tr('The professions list did not load. Check the connection and open the page again.', 'רשימת המקצועות לא נטענה. כדאי לבדוק את החיבור ולפתוח שוב.'))));
        // PIC: shortlist → check in depth → choose with a second best (Gati & Asher)
        const STAGE_LEAD = {none: tr('You start at step 1: the list above is your first shortlist.', 'מתחילים בשלב 1: הרשימה למעלה היא רשימה ראשונה.'),
          some: tr('Compare your own ideas with the list above, and keep 3–5.', 'כדאי להשוות את הרעיונות שלך לרשימה למעלה, ולהשאיר 3–5.'),
          few: tr('You are at step 2–3: check each option in depth, then choose with a second best.', 'את/ה בשלב 2–3: לבדוק כל אפשרות לעומק, ואז לבחור עם אפשרות שנייה.'),
          chose: tr('Use step 2 to check your choice — and keep a second best in case.', 'שלב 2 יעזור לבדוק את הבחירה — וכדאי להחזיק גם אפשרות שנייה.')};
        out.append(h('section', {class: 'cmp-steps'},
          h('h3', {class: 'fq-h'}, tr('How to decide, in 3 steps', 'איך מחליטים, ב-3 שלבים')),
          st.stage && STAGE_LEAD[st.stage] ? h('p', {class: 'cmp-lead'}, STAGE_LEAD[st.stage]) : null,
          h('ol', {class: 'cmp-ol'},
            h('li', {}, h('strong', {}, tr('Narrow down', 'לצמצם')), h('span', {}, tr('Keep 3–5 options: the ones that fit your interests and are realistic for you now.', 'להשאיר 3–5 אפשרויות: מה שמתאים לתחומי העניין שלך ומציאותי עבורך עכשיו.'))),
            h('li', {}, h('strong', {}, tr('Check each one in depth', 'לבדוק כל אחת לעומק')), h('span', {}, tr('Talk to 2 people who work in it. Read its Avodata page. For a degree: an open day, a trial lecture, and the programme\'s threshold on the institution\'s site.', 'לדבר עם 2 אנשים שעובדים בזה. לקרוא את עמוד עבודאטה. לתואר: יום פתוח, הרצאה לדוגמה והסף של התוכנית באתר המוסד.'))),
            h('li', {}, h('strong', {}, tr('Choose — and keep a second best', 'לבחור — ולהחזיק אפשרות שנייה')), h('span', {}, tr('Pick the best fit for what matters to you, and a second option in case admission or the plan changes.', 'לבחור את מה שהכי מתאים למה שחשוב לך, ואפשרות שנייה למקרה שהקבלה או התוכנית משתנות.')))),
          h('p', {class: 'plus-muted'}, tr('Changing course is common: in one CBS count, about 10% of first-year students switched subject and 7.5% stopped. Checking before you enrol is what lowers the risk.', 'שינוי כיוון הוא נפוץ: בספירה של הלמ"ס כ-10% מהסטודנטים בשנה הראשונה החליפו מקצוע לימוד ו-7.5% הפסיקו. הבדיקה לפני ההרשמה היא מה שמקטין את הסיכון.'))));
        // choosing the place: only checks the person can do, with where to do them
        out.append(h('details', {class: 'cmp-place'},
          h('summary', {}, tr('How to choose where to study', 'איך בוחרים איפה ללמוד')),
          h('ul', {class: 'cmp-ul'},
            h('li', {}, tr('Recognised: the programme is on the Council for Higher Education list (the "Degrees & institutions" page here is built from it).', 'מוכר: התוכנית ברשימת המועצה להשכלה גבוהה (העמוד "תארים ומוסדות" כאן בנוי ממנה).')),
            h('li', {}, tr('Entry: each programme sets its own threshold, and many have a bagrut-only route. Check the programme page and the institution\'s admission-chances calculator.', 'קבלה: לכל תוכנית סף משלה, ולהרבה יש מסלול לפי בגרות בלבד. בודקים בעמוד התוכנית ובמחשבון סיכויי הקבלה של המוסד.')),
            h('li', {}, tr('Money: tuition differs between public and private institutions. The personal deposit, Mimadim and periphery scholarships can cover part — see Scholarships.', 'כסף: שכר הלימוד שונה בין מוסד ציבורי לפרטי. הפיקדון האישי, ממדים ומלגות פריפריה יכולים לכסות חלק — ראו מלגות.')),
            h('li', {}, tr('Life: travel time, housing and dorms, and whether you can work alongside.', 'חיים: זמן נסיעה, מגורים ומעונות, והאם אפשר לעבוד לצד הלימודים.')),
            h('li', {}, tr('Support: ask about help for discharged soldiers and reservists, and what support there is in the first year.', 'תמיכה: לשאול על עזרה למשוחררים ולמשרתי מילואים, ואיזו תמיכה יש בשנה הראשונה.')),
            h('li', {}, tr('See it: an open day, a trial lecture, and 15 minutes with a student from the programme.', 'לראות בעיניים: יום פתוח, הרצאה לדוגמה ו-15 דקות עם סטודנט/ית מהתוכנית.'))),
          h('div', {class: 'plus-row'}, btn(tr('Degrees & institutions', 'תארים ומוסדות'), () => openDegrees(''), 'plus-link'), btn(tr('Scholarships', 'מלגות'), () => showPage('scholarships'), 'plus-link'), btn(tr('Compare study paths', 'השוואת מסלולי לימוד'), () => showPage('studypaths'), 'plus-link'))));
        out.append(h('div', {class: 'mp-actions'},
          (() => { let g = []; try { g = window.TCProfile.get().goals.selected || []; } catch (_) {} if (!PAGES.path || g.includes('study')) return null;
            return h('button', {type: 'button', class: 'mp-act is-main', onclick: () => { try { window.TCProfile.set('goals.selected', g.filter(x => x !== 'unsure').concat('study')); if (window.MomentumGoalSync) window.MomentumGoalSync.sync(true, true); } catch (_) {} toast(tr('Studies added to My Path ✓', 'לימודים נוספו למסלול שלי ✓')); showPage('path'); }}, tr('Add studies to My Path', 'להוסיף לימודים למסלול שלי')); })(),
          st.psy === 'no' && PAGES.psychometric ? h('button', {type: 'button', class: 'mp-act', onclick: () => showPage('psychometric')}, tr('Plan the psychometric', 'לתכנן פסיכומטרי')) : null,
          P.infoOnly ? null : h('button', {type: 'button', class: 'mp-act', onclick: () => openTopic('career', tr('My interest profile came out ', 'פרופיל תחומי העניין שלי יצא ') + code.slice(0, 2).map(t => tr(CMP_TYPE[t][0][0], CMP_TYPE[t][0][1])).join(' + ') + tr('. Help me check the options in depth and choose, with a second best.', '. תעזור לי לבדוק את האפשרויות לעומק ולבחור, עם אפשרות שנייה.'))}, icon('chat'), tr('Go over it with the Companion', 'לעבור על זה עם המלווה'))));
        out.append(h('details', {class: 'cmp-basis'}, h('summary', {}, tr('What this is based on', 'על מה זה מבוסס')),
          h('p', {}, tr('Your six scores are compared with the interest profile of each profession and degree (O*NET, U.S. Department of Labor) by correlation: the closer the shape, the higher the %. A meta-analysis of 60 years of studies found that this kind of fit predicts performance and persistence better than interest alone. Pay and hours are Avodata\'s, by year. Each Israeli profession was matched by hand to its closest O*NET occupation, which is a translation, not an Israeli measurement — use it to open options, not to close them. Professions with no clear match are not ranked.',
            'שש התוצאות שלך מושוות לפרופיל תחומי העניין של כל מקצוע ותואר (O*NET, משרד העבודה האמריקאי) בעזרת מתאם: ככל שהצורה דומה יותר, האחוז גבוה יותר. מטא-אנליזה של 60 שנות מחקר מצאה שהתאמה כזו מנבאת הצלחה והתמדה טוב יותר מתחומי עניין לבדם. השכר והשעות מעבודאטה, לפי שנה. כל מקצוע ישראלי הותאם ידנית למקצוע הקרוב אליו ב-O*NET — זה תרגום, לא מדידה ישראלית, ולכן כדאי להשתמש בזה כדי לפתוח אפשרויות, לא כדי לסגור. מקצועות בלי התאמה ברורה לא מדורגים.')),
          h('ul', {class: 'cmp-ul cmp-srcs'}, CMP_SRC.map(([l, u]) => h('li', {}, ext(tr(l[0], l[1]), u)))),
          h('p', {class: 'plus-muted'}, tr('The decision steps follow Gati & Asher\'s PIC model. The CBS figure is for first-year students in 2012/13, published in October 2015.', 'שלבי ההחלטה לפי מודל PIC של גתי ואשר. נתון הלמ"ס הוא לסטודנטים בשנה ראשונה בתשע"ג, פורסם באוקטובר 2015.'))));
        out.append(h('div', {class: 'fq-foot'}, btn(tr('Start over', 'להתחיל מחדש'), reset, 'plus-link')));
        return out;
      }
      const paint = () => {
        box.replaceChildren();
        st.hist = Array.isArray(st.hist) ? st.hist : [];
        const step = nextStep();
        if (step === 'items') box.append(itemsScreen());
        else if (step === 'values') box.append(valuesScreen());
        else if (step) box.append(oneQuestion(step));
        else box.append(result());
        if (S_DIR) { const el = box.firstChild; S_DIR = 0; setTimeout(() => showFromTop(el, !step), 30); }
      };
      try { window.__mpBackHooks = window.__mpBackHooks || {}; window.__mpBackHooks.fieldquiz = () => { const b = wrap.isConnected && !wrap.querySelector('.cmp-res') && wrap.querySelector('.fq-back'); if (!b) return false; b.click(); return true; }; } catch (_) {}
      wrap.append(h('p', {class: 'cmp-intro'}, tr('About 4 minutes: 30 quick activities, what matters to you, and a few facts. You get professions and degrees ranked by fit, and how to check them.', 'בערך 4 דקות: 30 פעילויות קצרות, מה חשוב לך וכמה עובדות. מקבלים מקצועות ותארים לפי התאמה, ואיך לבדוק אותם.')), box);
      paint(); return wrap;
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
      // your situation first (owner, 3 Dec 2026: "every tool personal"): what is open to you today by your bagrut and psychometric
      let psy = ''; try { psy = (window.TCProfile && window.TCProfile.get().education.psychometric) || ''; } catch (_) {}
      const BAG = {full: tr('Full', 'מלאה'), partial: tr('Partial', 'חלקית'), none: tr('None', 'אין'), no12: tr('None', 'אין')}, PSY = {done: tr('Done', 'עשיתי'), no: tr('Not yet', 'עוד לא'), planning: tr('Planning', 'בתכנון')};
      const heroTitle = noFull ? tr('A mechina or the Open University opens the door', 'מכינה או האוניברסיטה הפתוחה פותחות את הדלת')
        : bag === 'full' && psy === 'done' ? tr('A degree and practical engineering are open to you', 'תואר והנדסאות פתוחים ' + gword('בפניך', 'בפנייך', 'בפניך'))
        : bag === 'full' ? tr('Practical engineering is open now; a degree also needs the psychometric (or an alternative)', 'הנדסאות פתוחה עכשיו; לתואר צריך גם פסיכומטרי (או חלופה)')
        : tr('Tell us about your bagrut to see what is open to you', 'מספרים על הבגרות כדי לראות מה פתוח ' + gword('בפניך', 'בפנייך', 'בפניך'));
      const heroActs = [bag === 'full' && psy !== 'done' && PAGES.psychometric ? btn(tr('Plan the psychometric', 'לתכנן פסיכומטרי'), () => showPage('psychometric'), 'plus-btn') : null,
        !bag ? btn(tr('Find a direction', 'למצוא כיוון'), () => showPage('fieldquiz'), 'plus-btn') : null].filter(Boolean);
      const spHero = txHero({icon: 'cap', label: tr('Your situation today', 'המצב שלך היום'), title: heroTitle,
        stats: [[tr('Bagrut', 'בגרות'), BAG[bag] || tr('Not told yet', 'עוד לא סיפרת')], [tr('Psychometric', 'פסיכומטרי'), PSY[psy] || tr('Not told yet', 'עוד לא סיפרת')], [tr('Deposit for studies', 'פיקדון ללימודים'), e && e.deposit ? money(e.deposit) : '—']],
        actions: heroActs.length ? heroActs : null});
      return h('div', {class: 'tx'}, spHero, section(tr('Compare paths', 'השוואת מסלולים'),
        e && e.deposit ? h('p', {class: 'plus-sch-why'}, tr('Your deposit (' + money(e.deposit) + ') can fund studies, training and psychometric prep.', 'הפיקדון שלך (' + money(e.deposit) + ') יכול לממן לימודים, הכשרה והכנה לפסיכומטרי.')) : null,
        // one row per path, the three facts side by side so they compare at a glance (owner, 3 Dec 2026)
        h('div', {class: 'sp2-list'}, ...rows.slice().sort((x, y) => ((fits(y[0]) || bagFit(y[0])) ? 1 : 0) - ((fits(x[0]) || bagFit(x[0])) ? 1 : 0)).map(([n, len, req, fund]) => {
          const mine = fits(n) || bagFit(n);
          return h('article', {class: 'sp2-row' + (mine ? ' is-mine' : '')},
            h('div', {class: 'sp2-head'}, h('strong', {}, n), mine ? h('span', {class: 'bn-badge bn-badge-fit'}, fits(n) ? tr('Fits your strengths', 'מתאים לחוזקות שלך') : tr('Open to you', 'פתוח בפניך')) : null),
            mine && !fits(n) ? h('p', {class: 'sp2-why'}, bagWhy) : null,
            h('dl', {class: 'sp2-facts'},
              h('div', {}, h('dt', {}, tr('Length', 'משך')), h('dd', {}, len)),
              h('div', {}, h('dt', {}, tr('Entry', 'קבלה')), h('dd', {}, req)),
              h('div', {}, h('dt', {}, tr('Funding', 'מימון')), h('dd', {}, fund))));
        })),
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
        // lone-hesder: a line only for the person it is about (the hesder note, the lone note, the shlichut note)
        ...(() => { try { const pp = window.TCProfile.get(), out = [], ids = t => String(t || '').replace(/\b([a-z]+(?:_[a-z0-9]+)+)\b/g, (m) => { const x = window.TCBenefits.byId(m); return x ? bnL(x.title) : m; });
          if (entry.hesderNote && pp.service && pp.service.track === 'hesder') out.push(h('p', { class: 'bn-why v6-note' }, ids(bnL(entry.hesderNote))));
          if (entry.loneNote && pp.groups && pp.groups.lone) out.push(h('p', { class: 'bn-why v6-note' }, bnL(entry.loneNote)));
          const ad = entry.audienceDetail; if (ad && ad.note && pp.groups && pp.groups.lone && ((ad.loneTypesCheck || []).concat(ad.loneTypesExcluded || []).indexOf(pp.groups.loneType) >= 0)) out.push(h('p', { class: 'bn-why v6-note' }, bnL(ad.note)));
          return out; } catch (_) { return []; } })(),
        entry.timing ? h('p', { class: 'plus-muted bn-when' }, '' + bnL(entry.timing)) : null,
        // v6: how much, by when, how to apply, documents, who handles it — only what the database has with a source
        (() => { try { return window.MomentumV6 ? window.MomentumV6.benefitFacts(entry, h, {go: id => { window.__v6Focus = id; showPage('matches'); }}) : null; } catch (_) { return null; } })(),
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
      const wrap = h('div', {class: 'tx'});
      if (!B || !B.match) { put(wrap, note(tr('Not available right now.', 'לא זמין כרגע.'))); return wrap; }
      const r = B.match();
      var pp = null, dd = null; try { if (window.TCProfile) { pp = window.TCProfile.get(); dd = window.TCProfile.derived(); } } catch (_) {}
      // opened from a related record elsewhere (v6 links): that one card first
      if (window.__v6Focus) { const fid = window.__v6Focus; window.__v6Focus = ''; for (const [k, L0] of [['fit', r.fits], ['check', r.check], ['no', r.no]]) { const row = L0.find(x => x.item.id === fid);
        if (row) { put(wrap, h('div', {class: 'v6-focus'}, h('p', {class: 'plus-muted'}, tr('The one you opened:', 'מה שפתחת:')), benefitCard(row.item, row.reason, k, null, false, null, null))); break; } } }
      put(wrap, h('p', { class: 'plus-pill' }, tr('The list follows what you filled in, and it stays on your phone. Before you apply, confirm eligibility with the official body.', 'הרשימה מותאמת לפי מה שמילאת, והמידע נשאר בטלפון שלך. לפני שמגישים בקשה, כדאי לוודא את הזכאות מול הגוף הרשמי.')));
      // before discharge almost everything is "worth checking" — one banner says why (catalog v5 §ב.6)
      // the stage decides how this list is read (owner, 3 Dec 2026): before discharge it is what is coming;
      // after it, what has a set window shows how long is left (from the verified withinYears rule, never guessed)
      const stK = dd && dd.stage ? dd.stage.key : '';
      const STAGE_NOTE = {
        pre_far: tr('Most benefits start on the day of discharge. This is what is coming to you, so you can prepare calmly.', 'רוב ההטבות מתחילות ביום השחרור. זה מה שיגיע אליך, כדי להתכונן בלי לחץ.'),
        pre_near: tr('Most benefits start on the day of discharge, which is close. Worth knowing now what to claim first.', 'רוב ההטבות מתחילות ביום השחרור, והוא קרוב. כדאי לדעת כבר עכשיו מה לממש ראשון.'),
        first_month: tr('Your first month: start with what fits you most. Anything with a time limit says how long is left.', 'החודש הראשון: כדאי להתחיל ממה שהכי מתאים לך. מה שיש לו מגבלת זמן מראה כמה זמן נשאר.'),
        year_plus: tr('Over a year after discharge: what has a time limit shows how long is still left.', 'שנה ויותר אחרי השחרור: מה שיש לו מגבלת זמן מראה כמה זמן עוד נשאר.')
      }[stK];
      if (STAGE_NOTE) put(wrap, h('p', { class: 'plus-pill bn-pre bn-stage' }, STAGE_NOTE));
      const leftOf = item => { // months left in the item's window, when it has one and the date is known
        try { const el = item.elig || {}; let yrs = el.withinYears; if (typeof el.withinYearsExtended === 'number' && dd.windowYears === 10) yrs = el.withinYearsExtended;
          if (typeof yrs !== 'number' || dd.monthsSinceDischarge == null || dd.mode !== 'post') return null; const left = yrs * 12 - dd.monthsSinceDischarge; return left > 0 ? left : null; } catch (_) { return null; }
      };
      const monthsW = n => (window.TCStageText && window.TCStageText.months) ? window.TCStageText.months(n) : String(n);
      const T0 = B.tiers(r);
      // your answer first (owner, 3 Dec 2026: "every tool at the highest level"): how many fit you most, how many close
      // within a year (from the verified withinYears rule only), how many are worth checking, and how many you handled
      const heroHandled = h('span', {});
      const closingSoon = T0.top.concat(T0.more).filter(x => { const l = leftOf(x.item); return l != null && l <= 12; }).length;
      const heroBar = h('i', {});
      const hero = txHero({icon: 'bag', label: nm ? tr('What fits ' + nm, 'מה מתאים ל' + nm) : tr('What fits you', 'מה מתאים לך'),
        big: String(T0.top.length), unit: tr('fit you most', 'הכי מתאימות לך'),
        sub: (T0.more.length ? tr(T0.more.length + ' more for your goals', 'ועוד ' + T0.more.length + ' למטרות שלך') : '') + (r.check.length ? (T0.more.length ? tr(', and ', ', ו-') : '') + tr(r.check.length + ' worth checking', r.check.length + ' שווה לבדוק') : '') + '.',
        stats: [[tr('Handled', 'טיפלת'), heroHandled], [tr('Close within a year', 'נסגרות תוך שנה'), String(closingSoon)], [tr('Worth checking', 'שווה לבדוק'), String(r.check.length)]]});
      hero.insertBefore(h('div', {class: 'tx-hero-bar', role: 'img', 'aria-label': tr('Handled out of what fits you', 'מה שטיפלת בו מתוך מה שמתאים לך')}, heroBar), hero.querySelector('.tx-hero-stats'));
      wrap.prepend(hero);

      // what would sharpen the match for THIS person (only real gaps), and scholarships that fit and close soon
      try { const gc = gapsCard(r.check.map(x => x.item), tr('benefits', 'הטבות')); if (gc) put(wrap, gc); } catch (_) {}
      try {
        const soon = SCH().filter(s => s.elig).map(s => { const e = schEnd(s.when, s.closes); const days = e ? Math.ceil((e - new Date()) / 864e5) : -1; return {s, days, ev: EV(s)}; })
          .filter(x => x.ev && x.ev.status === 'fit' && x.days >= 0 && x.days <= 30).sort((a, b) => a.days - b.days).slice(0, 3);
        if (soon.length) put(wrap, h('section', {class: 'plus-card bn-soon'},
          h('h2', {}, tr('Fits you and closes soon', 'מתאים לך ונסגר בקרוב')),
          h('ul', {class: 'plus-contacts'}, soon.map(x => h('li', {},
            h('div', {}, h('strong', {}, x.s.name), h('small', {}, closesIn(x.days))),
            x.s.url ? ext(tr('Apply', 'להגשה'), x.s.url) : btn(tr('Details', 'פרטים'), () => showPage('scholarships'), 'plus-link'))))));
      } catch (_) {}
      // the list, on the explorer (owner, 3 Dec 2026): what fits most first, with the reasons, then the rest for your goals,
      // then what everyone gets; "worth checking" and "not eligible" one tap away; handled ones say so
      const myG = (pp && pp.goals && pp.goals.selected) || [];
      const forGoal = x => ((x.item.tags && x.item.tags.goals) || []).some(g => myG.indexOf(g) >= 0);
      const BN_SHORT = {serviceType: tr('Your service type', 'סוג השירות שלך'), certificate: tr('Your certificate', 'תעודת השחרור'), groups: tr('A group you marked', 'קבוצה שסימנת'), periphery: tr('Priority area', 'אזור עדיפות'),
        reservist: tr('Reserves', 'מילואים'), living: tr('Your housing', 'המגורים שלך'), region: tr('Your area', 'האזור שלך'), locality: tr('Your town', 'היישוב שלך')};
      const FLB = (B.tagLabels && B.tagLabels.fields) || {}, myF = ((pp && pp.goals && pp.goals.fields) || []).filter(f => f !== 'unsure');
      const tierOf = {}; T0.top.forEach(x => { tierOf[x.item.id] = 'top'; }); T0.more.forEach(x => { tierOf[x.item.id] = 'more'; }); T0.general.forEach(x => { tierOf[x.item.id] = 'general'; });
      // after discharge, within each group what closes within a year comes first, soonest first (stable otherwise)
      const soonFirst = arr => !(dd && dd.mode === 'post') ? arr : arr.map((x, i) => ({x, i, l: leftOf(x.item)})).sort((a, b) => ((a.l != null && a.l <= 12 ? a.l : 999) - (b.l != null && b.l <= 12 ? b.l : 999)) || (a.i - b.i)).map(o => o.x);
      const rows = soonFirst(T0.top).concat(soonFirst(T0.more), soonFirst(T0.general)).map(x => Object.assign({k: 'fit'}, x)).concat(r.check.map(x => Object.assign({k: 'check'}, x)), r.no.map(x => Object.assign({k: 'no'}, x)));
      const handledLine = h('p', {class: 'plus-muted bn-handled'});
      const paintHandled = () => { const ids = T0.top.concat(T0.more).map(x => x.item.id), n = ids.filter(bnDone).length;
        heroHandled.textContent = n + tr(' of ', ' מתוך ') + ids.length; heroBar.style.width = (ids.length ? Math.round(n / ids.length * 100) : 0) + '%';
        handledLine.textContent = n ? tr('You handled ' + n + ' of the ' + ids.length + ' that fit you.', 'טיפלת ב-' + n + ' מתוך ' + ids.length + ' שמתאימים לך.') : tr('Open one, and once you have dealt with it, mark "I handled this".', 'פותחים הטבה, ואחרי שטיפלת בה מסמנים "טיפלתי בזה".'); };
      paintHandled();
      const cats = (B.categories || []).filter(c => rows.some(x => x.item.cat === c.id));
      const X = window.MomentumExplorer;
      if (X) put(wrap, X({
        items: rows, id: x => x.item.id, title: x => bnL(x.item.title), status: x => x.k === 'fit' ? (tierOf[x.item.id] === 'top' ? 'fit' : 'also') : x.k,
        statuses: ['fit', 'also', 'check', 'all'], fitCap: 0,
        statusLabels: {fit: tr('Fits you most', 'הכי מתאים לך'), also: tr('More that is yours', 'עוד שמגיע לך')},
        meta: x => [catName(x.item.cat), x.item.timing ? String(bnL(x.item.timing)).replace(/\s+/g, ' ').slice(0, 60) : ''].filter(Boolean).join(' · '),
        why: x => { const out = []; if (x.k === 'fit') (x.notes || []).forEach(n => { if (BN_SHORT[n] && out.indexOf(BN_SHORT[n]) < 0) out.push(BN_SHORT[n]); });
          { const lf = x.k !== 'no' ? leftOf(x.item) : null; if (lf != null && lf <= 12) out.unshift(tr('Closes in ' + monthsW(lf), 'נסגר בעוד ' + monthsW(lf))); }
          if (forGoal(x)) out.unshift(tr('For your goal', 'למטרה שלך'));
          ((x.item.tags && x.item.tags.fields) || []).filter(f => myF.indexOf(f) >= 0).slice(0, 1).forEach(f => { if (FLB[f]) out.push(tr(FLB[f][1], FLB[f][0])); });
          if (x.k === 'fit' && tierOf[x.item.id] === 'general' && !out.length) out.push(tr('Every discharged soldier', 'לכל משוחרר'));
          return out; },
        side: x => bnDone(x.item.id) ? h('span', {class: 'xp-st xp-st-fit'}, tr('Handled ✓', 'טיפלת ✓')) : null,
        hay: x => JSON.stringify([x.item.title, x.item.desc, catName(x.item.cat)]),
        ask: x => tr('I want to check "' + bnL(x.item.title) + '". What exactly is it, does it fit me, and how do I apply?', 'אני רוצה לבדוק את "' + bnL(x.item.title) + '". מה זה בדיוק, האם זה מתאים לי, ואיך מגישים?'), askTopic: 'rights',
        detail: x => { const holder = h('div'); const draw = () => holder.replaceChildren(benefitCard(x.item, x.reason, x.k, x.k === 'fit' ? noteText(x.notes) : [], x.k !== 'no' && forGoal(x), function () { draw(); paintHandled(); }, x.k === 'check' ? checkText(x.notes) : '')); draw(); return holder; },
        filters: [
          {key: 'goal', label: tr('Goal', 'מטרה'), options: myG.filter(g => GOAL_CHIP[g] && rows.some(x => ((x.item.tags && x.item.tags.goals) || []).indexOf(g) >= 0)).map(g => [g, GOAL_CHIP[g]]), test: (x, v) => ((x.item.tags && x.item.tags.goals) || []).indexOf(v) >= 0},
          {key: 'cat', label: tr('Topic', 'נושא'), options: cats.map(c => [c.id, bnL(c.title)]), test: (x, v) => x.item.cat === v},
          {key: 'done', label: tr('Handled', 'טיפלתי'), options: [['open', tr('Not handled yet', 'עוד לא טיפלתי')], ['done', tr('Handled', 'טיפלתי')]], test: (x, v) => v === 'done' ? bnDone(x.item.id) : !bnDone(x.item.id)}
        ],
        placeholder: tr('Search, e.g. rent, driving, scholarship…', 'חיפוש, למשל: שכירות, נהיגה, מלגה…'), searchLabel: tr('Search benefits', 'חיפוש הטבות'),
        sortNote: tr('best for you first', 'הכי מתאים קודם'), pageSize: 10,
        top: handledLine
      }));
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
      // someone who doesn't know yet what to do: no goal, "don't know", a goal picked for them, or several "don't know" answers here.
      // For them the tree goes deep — finding a direction is the whole point (owner, 2 Dec 2026)
      const unsureMode = () => {
        let p = null; try { p = window.TCProfile ? window.TCProfile.get() : null; } catch (_) {}
        const g = (st.goals && st.goals.length ? st.goals : ((p && p.goals && p.goals.selected) || [])).filter(x => x !== 'rest');
        if (!g.length || g.includes('unsure')) return true;
        if (p && p.goals && (p.goals.unsureNext === 'idk' || p.goals.provisional)) return true;
        const IDK = ['idk', 'unsure', 'not_sure', 'what', 'none'];
        return Object.keys(st.answers || {}).filter(k => IDK.includes(st.answers[k])).length >= 3;
      };
      // the answers are kept on the phone: leaving the page (or the app) and coming back continues
      // where you were — or straight to your plan if you finished. Nothing is asked twice.
      try { if (P.guided && typeof P.guided === 'object') Object.assign(st, JSON.parse(JSON.stringify(P.guided))); } catch (_) {}
      if (opts.only) st.skipToPlan = false;   // a category tree always asks its questions, even after "show me the plan" elsewhere
      const saveSt = () => { try { P.guided = {status: st.status, goals: st.goals, answers: st.answers, periphery: st.periphery, lone: st.lone, askedBy: st.askedBy || {}, qGoal: st.qGoal || {}, tired: !!st.tired, skipToPlan: !!st.skipToPlan, savedId: st.savedId || '', r1: st.r1 != null ? st.r1 : null, deep: !!st.deep, qText: st.qText || {}, builtSig: st.builtSig || ''};
          // the exact work / studies picked in the tree, in words: the CV, the interview practice and the chat use them (owner, 3 Dec 2026)
          try { const a = st.answers || {}, ok = v => v && v !== 'unsure'; P.guided.jobTarget = ok(a['job.sub']) ? subLabel(a['job.field'] || a['study.field'], a['job.sub']) : '';
            P.guided.studyTarget = ok(a['study.sub']) ? subLabel(a['study.field'], a['study.sub']) : ''; } catch (_) {}
          store(); } catch (_) {}  try { clearTimeout(window.__gdSyncT); window.__gdSyncT = setTimeout(() => { try { if (!opts.headless && !signup) persist(); } catch (_) {} try { if (window.MomentumGoalSync) window.MomentumGoalSync.sync(); } catch (_) {} }, 120); } catch (_) {} };
      const resetSt = () => { Object.assign(st, {status: '', goals: [], answers: {}, periphery: '', lone: '', editingGoals: false, note: '', maxPct: 0, askedBy: {}, qGoal: {}, tired: false, idkRun: 0, skipToPlan: false, viewPlans: false, savedId: '', trail: [], base: null, r1: 0, deep: false, qText: {}}); try { delete P.guided; store(); } catch (_) {} };
      const plans = () => { P.guidedPlans = Array.isArray(P.guidedPlans) ? P.guidedPlans : []; return P.guidedPlans; };
      const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const fmtDate = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };

      /* seed from the on-device profile so the flow CONTINUES from the onboarding (q12)
         and never re-asks something we already know. */
      (function seed() {
        const p = prof(); if (!p) return;
        const sm = {serving: 'pre', national_serving: 'pre', keva_serving: 'reserve', discharged: 'recent', national_done: 'recent'};
        if (!st.status && sm[p.service.status]) st.status = sm[p.service.status];
        // one list of goals everywhere (owner, 2 Dec 2026): the sign-up, this tree and My Path share goals.selected,
        // so a goal added or removed elsewhere is what the tree works on too
        if ((p.goals.selected || []).length && p.goals.selected.join() !== st.goals.join()) st.goals = p.goals.selected.slice();
        if (st.r1 == null) st.r1 = Object.keys(st.answers || {}).length;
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
      Object.assign(GOAL_TOPIC, {life_near: ['the next half year', 'חצי השנה הקרובה'], life_job: ['work', 'העבודה'], life_money: ['money', 'הכסף'], life_housing: ['housing', 'הדיור'], life_rights: ['your rights', 'הזכויות'], life_reserve: ['reserve duty', 'המילואים'],
        life_lone: ['life as a lone soldier', 'החיים כבודד/ה'], life_oleh: ['settling in', 'ההתאקלמות'], life_lonely: ['feeling alone', 'הבדידות'], life_mood: ['how you feel', 'ההרגשה']});
      Object.assign(GOAL_ICON, {life_near: 'compass', life_job: 'briefcase', life_money: 'banknote', life_housing: 'home', life_rights: 'bag', life_reserve: 'flag', life_lone: 'person', life_oleh: 'map', life_lonely: 'heart', life_mood: 'heart'});
      const goalTopic = k => { const t = GOAL_TOPIC[k]; return t ? tr('About ' + t[0], 'על ' + t[1]) : goalLabel(k); };

      /* shared broad-field options, reused by study/job/business follow-ups. */
      const FIELD_OPTS = [[tr('Tech / computers', 'הייטק / מחשבים'), 'tech'], [tr('Hands-on / building / field', 'עבודת כפיים / בנייה / שטח'), 'hands'], [tr('Business / sales / finance', 'עסקים / מכירות / כספים'), 'business'], [tr('People / care / education', 'אנשים / טיפול / חינוך'), 'people'], [tr('Design / media / creative', 'עיצוב / מדיה / יצירה'), 'creative'], [tr('Health / rescue / security', 'בריאות / הצלה / ביטחון'), 'safety'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']];
      /* the deepening questions each goal unlocks — a real tree. Only those the
         profile hasn't answered; later ones depend on earlier answers (a). */
      /* tree branches (owner, 2 Dec 2026): every answer opens its own next question, asked right after it — hundreds of
         answer→question links, so two people rarely walk the same path. A string promotes a question that already exists;
         an object exists only on that path; '*' means any answer. "Don't know" opens a why-question (Gati's career-indecision
         taxonomy: readiness, information, inconsistent information), and the next half year runs vision → importance →
         confidence → one small step → when (motivational interviewing). A low mood is not treated as a crisis here.
         Questions and options only: no amounts, dates or eligibility. */
      const FOLLOW_DEF = {
        // the studies branch, deeper (owner, 3 Dec 2026): faculty, entry level, study mode, start, army courses, support
        'degree.area': {id: 'degree.area', q: tr('Which faculty is closest to you?', 'איזו פקולטה הכי קרובה אליך?'), hint: tr('Each faculty has its own admission requirements; this aims the requirements and the scholarships at you.', 'לכל פקולטה דרישות קבלה משלה; זה מכוון אליך את הדרישות ואת המלגות.'), opts: [[tr('Engineering / computing', 'הנדסה / מחשבים'), 'eng'], [tr('Exact sciences', 'מדעים מדויקים'), 'exact'], [tr('Life sciences / health', 'מדעי החיים / בריאות'), 'life'], [tr('Social sciences / psychology', 'מדעי החברה / פסיכולוגיה'), 'social'], [tr('Business / economics / law', 'עסקים / כלכלה / משפטים'), 'biz'], [tr('Humanities / education / arts', 'רוח / חינוך / אמנויות'), 'hum']]},
        'degree.math': {id: 'degree.math', q: tr('How many maths units in your bagrut?', 'כמה יחידות מתמטיקה יש לך בבגרות?'), hint: tr('Engineering and the sciences usually ask for a high maths level; a pre-academic preparatory course (mechina) can complete it.', 'הנדסה ומדעים מבקשים בדרך כלל רמת מתמטיקה גבוהה; מכינה קדם-אקדמית יכולה להשלים אותה.'), opts: [[tr('5 units', '5 יחידות'), '5'], [tr('4 units', '4 יחידות'), '4'], [tr('3 units', '3 יחידות'), '3'], [tr('None / not sure', 'אין / לא בטוח/ה'), 'none']]},
        'degree.sci': {id: 'degree.sci', q: tr('Biology or chemistry in your bagrut?', 'יש לך ביולוגיה או כימיה בבגרות?'), hint: tr('Some health and life-science programmes ask for them; others accept a preparatory course instead.', 'חלק מהמסלולים בבריאות ובמדעי החיים מבקשים אותם; אחרים מקבלים במקומם מכינה.'), opts: [[tr('Yes, at 5 units', 'כן, ב-5 יחידות'), '5'], [tr('Yes, fewer units', 'כן, בפחות יחידות'), 'some'], [tr('No', 'לא'), 'no']]},
        'degree.mode': {id: 'degree.mode', q: tr('Full-time studies or alongside work?', 'לימודים מלאים או לצד עבודה?'), hint: tr('Many colleges run evening and part-time tracks; they take longer.', 'בהרבה מכללות יש מסלולי ערב ולימודים חלקיים; הם לוקחים יותר זמן.'), opts: [[tr('Full time', 'לימודים מלאים'), 'full'], [tr('With a job on the side', 'עם עבודה בצד'), 'side'], [tr('Evenings, I work full time', 'בערב, אני עובד/ת במשרה מלאה'), 'evening']]},
        'degree.start': {id: 'degree.start', q: tr('When would you like to start?', 'מתי בא לך להתחיל?'), hint: tr('Most degrees open in October; some colleges also open a spring semester.', 'רוב התארים נפתחים באוקטובר; יש מכללות שפותחות גם סמסטר אביב.'), opts: [[tr('This coming October', 'באוקטובר הקרוב'), 'next'], [tr('The October after', 'באוקטובר שאחריו'), 'later'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'unsure']]},
        'practical.mode': {id: 'practical.mode', q: tr('Day or evening track?', 'מסלול יום או ערב?'), hint: '', opts: [[tr('Day', 'יום'), 'day'], [tr('Evening', 'ערב'), 'evening'], [tr('Doesn\'t matter', 'לא משנה'), 'any']]},
        'practical.after': {id: 'practical.after', q: tr('After the diploma — straight to work or on to a degree?', 'אחרי התעודה — ישר לעבודה או להמשיך לתואר?'), hint: tr('Some colleges count technician studies towards an engineering degree.', 'יש מכללות שמכירות בלימודי ההנדסאי בדרך לתואר בהנדסה.'), opts: [[tr('Straight to work', 'ישר לעבודה'), 'work'], [tr('On to a degree', 'להמשיך לתואר'), 'degree'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']]},
        'course.length': {id: 'course.length', q: tr('How long a course suits you?', 'כמה זמן קורס מתאים לך?'), hint: '', opts: [[tr('Up to a month', 'עד חודש'), 'month'], [tr('A few months', 'כמה חודשים'), 'months'], [tr('Up to a year', 'עד שנה'), 'year']]},
        'course.cert': {id: 'course.cert', q: tr('Does an official certificate at the end matter to you?', 'חשובה לך תעודה רשמית בסוף?'), hint: tr('Courses recognised by the Ministry of Labour end with a certificate employers know.', 'קורסים שמוכרים על ידי משרד העבודה מסתיימים בתעודה שמעסיקים מכירים.'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('The skills matter more', 'חשוב לי יותר הידע'), 'skills'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']]},
        'study.army': {id: 'study.army', q: tr('Did you do courses in the army?', 'עשית קורסים בצבא?'), hint: tr('Some institutions recognise some army courses for credits or exemptions; it is worth asking the institution.', 'חלק מהמוסדות מכירים בחלק מהקורסים הצבאיים לנקודות זכות או לפטור; שווה לשאול את המוסד.'), opts: [[tr('Yes, professional ones', 'כן, מקצועיים'), 'yes'], [tr('Only basic ones', 'רק בסיסיים'), 'basic'], [tr('No', 'לא'), 'no']]},
        'study.support': {id: 'study.support', q: tr('Will you need study or exam accommodations?', 'תצטרך/י התאמות בלימודים או בבחינות?'), hint: tr('Institutions have student support centres; with an assessment you can get accommodations.', 'במוסדות יש מרכזי תמיכה לסטודנטים; עם אבחון אפשר לקבל התאמות.'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Maybe', 'אולי'), 'maybe'], [tr('No', 'לא'), 'no']]},
        'deg.kind': {id: 'deg.kind', q: tr('What kind of degree?', 'איזה סוג תואר?'), opts: [[tr('A regular BA/BSc', 'תואר ראשון רגיל'), 'ba'], [tr('A long one (engineering, medicine…)', 'מקצוע ארוך (הנדסה, רפואה…)'), 'long'], [tr('At the Open University', 'באוניברסיטה הפתוחה'), 'open'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'unsure']]},
        'study.why': {id: 'study.why', q: tr('What stops you from deciding?', 'מה הכי עוצר אותך מלהחליט?'), opts: [[tr('I don\'t know what interests me', 'לא יודע/ת מה מעניין אותי'), 'interest'], [tr('Worried about paying for it', 'דואג/ת מהמימון'), 'money'], [tr('Not sure I\'d get in', 'לא בטוח/ה שאתקבל'), 'admit'], [tr('No time', 'אין לי זמן'), 'time']]},
        'bag.left': {id: 'bag.left', q: tr('How many subjects are missing?', 'כמה מקצועות חסרים?'), opts: [[tr('One or two', 'מקצוע או שניים'), 'few'], [tr('Three or more', 'שלושה ויותר'), 'many'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'mech.when': {id: 'mech.when', q: tr('When would you start a mechina?', 'מתי בא לך להתחיל מכינה?'), opts: [[tr('Next semester', 'בסמסטר הקרוב'), 'soon'], [tr('Next year', 'בשנה הבאה'), 'later'], [tr('Not sure', 'עוד לא יודע/ת'), 'unsure']]},
        'comp.pref': {id: 'comp.pref', q: tr('What matters most on the way there?', 'מה הכי חשוב לך בדרך לשם?'), opts: [[tr('Fast', 'שיהיה מהר'), 'fast'], [tr('A framework and support', 'מסגרת וליווי'), 'frame'], [tr('As cheap as possible', 'כמה שיותר זול'), 'cheap']]},
        'psy.score': {id: 'psy.score', q: tr('Is your score enough for what you want?', 'הציון מספיק למה שאתה רוצה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('I want to improve it', 'רוצה לשפר'), 'improve'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'psy.no': {id: 'psy.no', q: tr('Want to see paths that don\'t need the psychometric?', 'רוצה לראות מסלולים בלי פסיכומטרי?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not now', 'לא עכשיו'), 'no']]},
        'fund.deposit': {id: 'fund.deposit', q: tr('Do you know how much is in your deposit?', 'יודע/ת כמה יש לך בפיקדון?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Roughly', 'בערך'), 'some'], [tr('No', 'לא'), 'no']]},
        'fund.sch': {id: 'fund.sch', q: tr('What kind of scholarship suits you?', 'איזו מלגה מתאימה לך?'), opts: [[tr('One with volunteering', 'מלגה עם התנדבות'), 'vol'], [tr('By financial need', 'לפי מצב כלכלי'), 'need'], [tr('By where I live', 'לפי אזור המגורים'), 'area'], [tr('Whatever fits', 'כל מה שמתאים'), 'any']]},
        'fund.family': {id: 'fund.family', q: tr('Does the family cover all of it?', 'המשפחה מכסה את הכול?'), opts: [[tr('All of it', 'הכול'), 'all'], [tr('Part of it', 'חלק'), 'part']]},
        'fund.plan': {id: 'fund.plan', q: tr('Want to build a study budget together?', 'רוצה שנבנה תקציב לימודים יחד?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Later', 'אחר כך'), 'later']]},
        'job.narrow': {id: 'job.narrow', q: tr('What are you torn between?', 'בין מה למה את/ה מתלבט/ת?'), opts: [[tr('Two close fields', 'שני תחומים קרובים'), 'two'], [tr('Working or studying', 'עבודה או לימודים'), 'workstudy'], [tr('A quick job or a good one', 'עבודה מהר או עבודה טובה'), 'fastgood']]},
        'ws.lean': {id: 'ws.lean', q: tr('Which way do you lean today?', 'לאן את/ה נוטה היום?'), opts: [[tr('Work first', 'קודם לעבוד'), 'work'], [tr('Study first', 'קודם ללמוד'), 'study'], [tr('Both together', 'גם וגם'), 'both']]},
        'exp.talk': {id: 'exp.talk', q: tr('Who would you like to talk it through with?', 'עם מי נוח לך לדבר על זה?'), opts: [[tr('The companion here', 'עם המלווה כאן'), 'app'], [tr('An advisor at a youth centre', 'עם יועץ במרכז צעירים'), 'youth'], [tr('A friend who already works', 'עם חבר שכבר עובד'), 'friend']]},
        'exp.quiz': {id: 'exp.quiz', q: tr('What should the quiz check most?', 'מה הכי חשוב שהשאלון יבדוק?'), opts: [[tr('What I like', 'מה אני אוהב/ת'), 'likes'], [tr('What I\'m good at', 'במה אני טוב/ה'), 'skills'], [tr('What pays', 'מה משתלם'), 'pay']]},
        // owner (2 Dec 2026): a try-out before committing to studies, and q11 ("how do you feel about civilian life") opens branches too
        'study.trial': {id: 'study.trial', q: tr('Would you like to try it before you start studying?', 'רוצה לנסות לפני שמתחילים ללמוד?'), opts: [[tr('An open day or a trial lecture', 'יום פתוח או הרצאת ניסיון'), 'open'], [tr('A short intro course', 'קורס היכרות קצר'), 'course'], [tr('Working a bit in the field first', 'לעבוד קצת בתחום קודם'), 'work'], [tr('Talking to someone who studies it', 'לדבר עם מישהו שלומד את זה'), 'talk'], [tr('No need, straight to studying', 'לא צריך, ישר ללמוד'), 'no']]},
        'feel.money': {id: 'feel.money', q: tr('About money — what worries you most?', 'לגבי כסף, מה הכי מדאיג אותך?'), opts: [[tr('Getting through the month', 'לסגור את החודש'), 'month'], [tr('Knowing what I am entitled to', 'לדעת מה מגיע לי'), 'rights'], [tr('Saving for something', 'לחסוך למשהו'), 'save']]},
        'feel.lonely': {id: 'feel.lonely', q: tr('What do you miss most from the army?', 'מה הכי חסר לך מהצבא?'), opts: [[tr('The people', 'האנשים'), 'people'], [tr('A routine and a framework', 'שגרה ומסגרת'), 'routine'], [tr('Feeling I matter', 'להרגיש שאני תורם'), 'meaning']]},
        'feel.mood': {id: 'feel.mood', q: tr('What would help you feel a bit better these days?', 'מה יעזור לך להרגיש קצת יותר טוב בימים האלה?'), opts: [[tr('Some quiet and rest', 'קצת שקט ומנוחה'), 'rest'], [tr('A small routine', 'שגרה קטנה'), 'routine'], [tr('Someone to talk to', 'מישהו לדבר איתו'), 'talk']]},
        'feel.rights': {id: 'feel.rights', q: tr('What feels most confusing?', 'מה הכי מבלבל?'), opts: [[tr('What I am entitled to', 'מה מגיע לי'), 'what'], [tr('Where to ask for it', 'איפה מבקשים'), 'where'], [tr('Which dates matter', 'אילו מועדים חשובים'), 'dates']]},
        'feel.housing': {id: 'feel.housing', q: tr('Where do you want to live this year?', 'איפה בא לך לגור השנה?'), opts: [[tr('Staying where I am', 'להישאר איפה שאני'), 'stay'], [tr('Moving to a rented place', 'לעבור לשכירות'), 'rent'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'idk']]},
        'feel.dir': {id: 'feel.dir', q: tr('Deciding what to do next — what makes it hard?', 'להחליט מה הלאה, מה מקשה?'), opts: [[tr('Too many options', 'יותר מדי אפשרויות'), 'many'], [tr('I do not know what I like', 'לא יודע/ת מה אני אוהב/ת'), 'self'], [tr('Afraid to choose wrong', 'פחד לבחור לא נכון'), 'fear']]},
        'exp.try': {id: 'exp.try', q: tr('What short try-out suits you?', 'איזה ניסיון קצר מתאים לך?'), opts: [[tr('A temporary job', 'עבודה זמנית'), 'temp'], [tr('Volunteering', 'התנדבות'), 'vol'], [tr('A day shadowing someone', 'יום התנסות ליד מישהו'), 'shadow']]},
        'need.money': {id: 'need.money', q: tr('For higher pay, are shifts or physical work OK?', 'בשביל שכר גבוה יותר, משמרות או עבודה פיזית בסדר?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('One of them', 'רק אחד מהם'), 'one'], [tr('No', 'לא'), 'no']]},
        'need.grow': {id: 'need.grow', q: tr('Would you start lower to learn and grow?', 'מוכן/ה להתחיל בשכר נמוך יותר בשביל ללמוד ולהתקדם?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Depends', 'תלוי'), 'depends'], [tr('No', 'לא'), 'no']]},
        'need.stable': {id: 'need.stable', q: tr('What does stability mean to you?', 'מה זה יציבות בשבילך?'), opts: [[tr('A permanent contract', 'חוזה קבוע'), 'contract'], [tr('A big employer', 'מעסיק גדול'), 'big'], [tr('Close to home', 'קרוב לבית'), 'near']]},
        'cv.help': {id: 'cv.help', q: tr('Build or update your CV now with the tool?', 'לבנות או לעדכן קורות חיים עכשיו עם הכלי?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Later', 'אחר כך'), 'later']]},
        'search.start': {id: 'search.start', q: tr('Where would you start looking?', 'איפה בא לך להתחיל לחפש?'), opts: [[tr('Job sites', 'אתרי דרושים'), 'sites'], [tr('Friends and contacts', 'חברים ומכרים'), 'network'], [tr('The Employment Service', 'שירות התעסוקה'), 'es'], [tr('Employers in the app', 'מעסיקים מהמאגר באפליקציה'), 'employers']]},
        'search.reply': {id: 'search.reply', q: tr('Have you had replies?', 'קיבלת תשובות?'), opts: [[tr('A few', 'מעט'), 'few'], [tr('None at all', 'בכלל לא'), 'none']]},
        'fm.months': {id: 'fm.months', q: tr('How long have you worked in it?', 'כמה זמן כבר עבדת בזה?'), opts: [[tr('Under 3 months', 'פחות מ-3 חודשים'), 'lt3'], [tr('3–5 months', '3–5 חודשים'), '3to5'], [tr('6 months or more', '6 חודשים ומעלה'), '6plus']]},
        'fm.learn': {id: 'fm.learn', q: tr('See the list of jobs that count?', 'לראות רשימה של עבודות שנחשבות?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Later', 'אחר כך'), 'later']]},
        'fm.hotel': {id: 'fm.hotel', q: tr('Which hotel role?', 'באיזה תפקיד במלון?'), opts: [[tr('Kitchen', 'מטבח'), 'kitchen'], [tr('Housekeeping', 'משק בית'), 'house'], [tr('Front desk and service', 'קבלה ושירות'), 'front'], [tr('Doesn\'t matter', 'לא משנה'), 'any']]},
        'fm.build': {id: 'fm.build', q: tr('Any experience with physical work?', 'יש לך ניסיון בעבודה פיזית?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('A little', 'קצת'), 'some'], [tr('No', 'לא'), 'no']]},
        'trip.grant': {id: 'trip.grant', q: tr('Has the discharge grant arrived?', 'מענק השחרור כבר נכנס?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עוד לא'), 'no'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'trip.budget': {id: 'trip.budget', q: tr('Do you know roughly what the trip will cost?', 'יש לך הערכה כמה הטיול יעלה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Roughly', 'בערך'), 'some'], [tr('No', 'לא'), 'no']]},
        'biz.reg': {id: 'biz.reg', q: tr('Is the business registered yet?', 'העסק כבר רשום (עוסק פטור או מורשה)?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עוד לא'), 'no'], [tr('Don\'t know what that is', 'לא יודע/ת מה זה'), 'what']]},
        'biz.mentor': {id: 'biz.mentor', q: tr('What support would help?', 'איזה ליווי היה עוזר?'), opts: [[tr('A personal mentor', 'מנטור אישי'), 'mentor'], [tr('A course', 'קורס'), 'course'], [tr('A community of founders', 'קהילת יזמים'), 'community']]},
        'biz.market': {id: 'biz.market', q: tr('Where are your customers?', 'איפה הלקוחות שלך נמצאים?'), opts: [[tr('On social media', 'ברשתות'), 'social'], [tr('In my area', 'באזור שלי'), 'local'], [tr('Other businesses', 'עסקים אחרים'), 'b2b'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'drive.left': {id: 'drive.left', q: tr('How many lessons are left, roughly?', 'כמה שיעורים נשארו בערך?'), opts: [[tr('A few', 'מעט'), 'few'], [tr('Many', 'הרבה'), 'many'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'place.compare': {id: 'place.compare', q: tr('What matters more right now?', 'מה יותר חשוב לך עכשיו?'), opts: [[tr('Flexibility', 'גמישות'), 'flex'], [tr('Saving for later', 'לחסוך לעתיד'), 'save'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'marry.save': {id: 'marry.save', q: tr('Have you started saving?', 'התחלתם לחסוך?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not yet', 'עוד לא'), 'no']]},
        'rest.lines': {id: 'rest.lines', q: tr('Keep free, discreet support lines within reach?', 'רוצה שיהיו לך בהישג יד קווי תמיכה חינמיים ודיסקרטיים?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not now', 'לא עכשיו'), 'no']]},
        'lean.study': {id: 'lean.study', q: tr('What draws you in studying?', 'מה מושך אותך בלימודים?'), opts: [[tr('A practical trade', 'מקצוע מעשי'), 'practical'], [tr('A degree', 'תואר'), 'degree'], [tr('A short course', 'קורס קצר'), 'course']]},
        'lj.travel': {id: 'lj.travel', q: tr('How far would you travel to work?', 'כמה רחוק מוכן/ה לנסוע לעבודה?'), opts: [[tr('Up to half an hour', 'עד חצי שעה'), '30'], [tr('Up to an hour', 'עד שעה'), '60'], [tr('Doesn\'t matter', 'לא משנה'), 'any']]},
        'lm.daily': {id: 'lm.daily', q: tr('What is the biggest expense?', 'מה ההוצאה הכי גדולה?'), opts: [[tr('Rent', 'שכירות'), 'rent'], [tr('Food', 'אוכל'), 'food'], [tr('Transport', 'תחבורה'), 'transport'], [tr('Something else', 'משהו אחר'), 'other']]},
        'lm.track': {id: 'lm.track', q: tr('Do you know where the money goes each month?', 'ידוע לך לאן הולך הכסף כל חודש?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Roughly', 'בערך'), 'rough'], [tr('No idea', 'אין לי מושג'), 'no']]},
        'dk.now': {id: 'dk.now', q: tr('What takes up your head these days?', 'מה הכי תופס לך את הראש בתקופה הזאת?'), opts: [[tr('Resting and resetting', 'לנוח ולהתאפס'), 'rest'], [tr('Money', 'כסף'), 'money'], [tr('Sorting things out', 'לסדר עניינים'), 'admin'], [tr('Family or a relationship', 'משפחה או זוגיות'), 'family'], [tr('Reserve duty', 'המילואים'), 'reserve']]},
        'dk.self': {id: 'dk.self', q: tr('When did you feel best, in service or before?', 'מתי הרגשת הכי טוב, בשירות או לפני?'), opts: [[tr('Working with people', 'כשעבדתי עם אנשים'), 'people'], [tr('Fixing or building', 'כשתיקנתי או בניתי משהו'), 'hands'], [tr('Solving problems', 'כשפתרתי בעיות'), 'tech'], [tr('Creating something', 'כשיצרתי משהו'), 'creative'], [tr('Outdoors, on the move', 'בשטח ובתנועה'), 'outdoors'], [tr('Leading others', 'כשהובלתי אחרים'), 'lead']]},
        'dk.info': {id: 'dk.info', q: tr('What would help you get to know the options?', 'מה היה עוזר לך להכיר את האפשרויות?'), opts: [[tr('Hearing from someone who does it', 'לשמוע ממי שעושה את זה'), 'talk'], [tr('Seeing what each job pays', 'לראות כמה כל מקצוע מרוויח'), 'pay'], [tr('Trying it for a day or a week', 'לנסות יום או שבוע'), 'try'], [tr('A clear list to read', 'רשימה מסודרת לקרוא'), 'read']]},
        'dk.torn': {id: 'dk.torn', q: tr('What will decide it for you in the end?', 'מה בסוף יכריע אצלך?'), opts: [[tr('The money', 'הכסף'), 'money'], [tr('What interests me', 'מה שמעניין אותי'), 'interest'], [tr('Close to home', 'שיהיה קרוב לבית'), 'near'], [tr('What opens doors later', 'מה שיפתח דלתות בהמשך'), 'future']]},
        'dk.others': {id: 'dk.others', q: tr('How much does what they think matter to you?', 'עד כמה חשוב לך מה שהם חושבים?'), opts: [[tr('A lot', 'מאוד'), 'high'], [tr('A little', 'קצת'), 'some'], [tr('In the end I decide', 'בסוף אני מחליט/ה'), 'low']]},
        'dk.fear': {id: 'dk.fear', q: tr('What worries you most?', 'ממה הכי חושש/ת?'), opts: [[tr('Wasting time', 'לבזבז זמן'), 'time'], [tr('Wasting money', 'לבזבז כסף'), 'money'], [tr('That I won\'t make it', 'שלא אצליח'), 'fail'], [tr('Getting stuck with it', 'שאתקע עם זה'), 'stuck']]},
        'dk.family': {id: 'dk.family', q: tr('Something you would like to talk about with someone?', 'זה משהו שהיית רוצה לדבר עליו עם מישהו?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Not now', 'לא עכשיו'), 'no']]},
        'dk.out': {id: 'dk.out', q: tr('Outdoors: what draws you most?', 'בשטח: מה הכי מושך?'), opts: [[tr('Nature and farming', 'טבע וחקלאות'), 'nature'], [tr('Security', 'ביטחון ושמירה'), 'security'], [tr('Building and infrastructure', 'בנייה ותשתיות'), 'build'], [tr('Guiding and tourism', 'הדרכה ותיירות'), 'guide']]},
        'dk.lead': {id: 'dk.lead', q: tr('What kind of leading did you enjoy?', 'איזה סוג הובלה אהבת?'), opts: [[tr('Teaching and training', 'לחנך ולהדריך'), 'teach'], [tr('Running a team and tasks', 'לנהל צוות ומשימות'), 'manage'], [tr('Organising and planning', 'לארגן ולתכנן'), 'plan']]},
        'dk.talk': {id: 'dk.talk', q: tr('Who would you rather talk to?', 'עם מי הכי נוח לך לדבר?'), opts: [[tr('An advisor at a youth centre', 'יועץ במרכז צעירים'), 'youth'], [tr('A mentor from the field', 'מנטור שעבד בתחום'), 'mentor'], [tr('A friend who already works', 'חבר שכבר עובד'), 'friend']]},
        'dk.read': {id: 'dk.read', q: tr('What to read about first?', 'על מה קודם לקרוא?'), opts: [[tr('Jobs and pay', 'מקצועות ושכר'), 'jobs'], [tr('Studies and admission', 'לימודים ותנאי קבלה'), 'studies'], [tr('What I am entitled to', 'מה מגיע לי'), 'rights']]},
        'dk.future': {id: 'dk.future', q: tr('In 3 years, where would you like to be?', 'בעוד 3 שנים, איפה היית רוצה להיות?'), opts: [[tr('With a trade in hand', 'עם מקצוע ביד'), 'trade'], [tr('With a degree', 'עם תואר'), 'degree'], [tr('With my own business', 'עם עסק משלי'), 'business'], [tr('With savings and a home', 'עם חיסכון ודירה'), 'home']]},
        'dk.othersWhat': {id: 'dk.othersWhat', q: tr('What do they want for you?', 'מה הם רוצים בשבילך?'), opts: [[tr('That I study', 'שאלמד'), 'study'], [tr('That I work', 'שאעבוד'), 'work'], [tr('That I stay close', 'שאשאר קרוב'), 'near'], [tr('That I decide fast', 'שאחליט מהר'), 'fast']]},
        'dk.short': {id: 'dk.short', q: tr('How about a short try-out instead of a big decision?', 'מה דעתך להתחיל בניסוי קצר במקום החלטה גדולה?'), opts: [[tr('Yes, something short', 'כן, משהו קצר'), 'yes'], [tr('I\'d rather decide now', 'מעדיף/ה להחליט מיד'), 'decide'], [tr('Not yet', 'עוד לא'), 'no']]},
        'dk.free': {id: 'dk.free', q: tr('Look first at free or funded things only?', 'לחפש קודם רק דברים בחינם או במימון?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'dk.support': {id: 'dk.support', q: tr('What would help you feel surer?', 'מה יעזור לך להרגיש בטוח/ה יותר?'), opts: [[tr('Someone alongside me', 'ליווי של מישהו'), 'mentor'], [tr('Seeing others make it', 'לראות שאחרים הצליחו'), 'stories'], [tr('A plan B', 'תוכנית ב\''), 'planb'], [tr('Starting small', 'להתחיל בקטן'), 'small']]},
        'near.half': {id: 'near.half', q: tr('How would you like your next half year to look?', 'איך היית רוצה שתיראה חצי השנה הקרובה שלך?'), opts: [[tr('Resting and resetting', 'לנוח ולהתאפס'), 'rest'], [tr('Travelling', 'לטייל'), 'trip'], [tr('Working and saving', 'לעבוד ולחסוך'), 'work'], [tr('Studying or starting to', 'ללמוד או להתחיל ללמוד'), 'study'], [tr('Sorting a home and money', 'לסדר דירה וכסף'), 'settle'], [tr('Something else', 'משהו אחר'), 'other']]},
        'near.trip': {id: 'near.trip', q: tr('What is still missing for the trip?', 'מה עוד חסר בשביל הטיול?'), opts: [[tr('Money', 'כסף'), 'money'], [tr('A date', 'תאריך'), 'date'], [tr('A travel partner', 'שותף/ה לטיול'), 'partner'], [tr('Insurance and documents', 'ביטוח ומסמכים'), 'docs']]},
        'near.work': {id: 'near.work', q: tr('What needs to happen first?', 'מה צריך לקרות קודם?'), opts: [[tr('Choosing a direction', 'לבחור כיוון'), 'dir'], [tr('A CV', 'קורות חיים'), 'cv'], [tr('Finding places', 'למצוא מקומות'), 'find'], [tr('Transport or a licence', 'הסעה או רישיון'), 'transport']]},
        'near.study': {id: 'near.study', q: tr('What step is missing?', 'מה הצעד שחסר?'), opts: [[tr('Choosing what to study', 'לבחור מה ללמוד'), 'what'], [tr('Admission requirements', 'תנאי קבלה'), 'admit'], [tr('Funding', 'מימון'), 'fund'], [tr('Registering', 'להירשם'), 'register']]},
        'near.settle': {id: 'near.settle', q: tr('Which of these is most urgent?', 'מה הכי דחוף מבין אלה?'), opts: [[tr('A home', 'דירה'), 'home'], [tr('Order in money', 'סדר בכסף'), 'money'], [tr('What I am entitled to', 'מה מגיע לי'), 'rights'], [tr('A steady job', 'עבודה קבועה'), 'job']]},
        'near.otherWhat': {id: 'near.otherWhat', q: tr('Is it more about…', 'זה יותר קשור ל…'), opts: [[tr('Work or money', 'עבודה או כסף'), 'work'], [tr('Studies', 'לימודים'), 'study'], [tr('Family and home', 'משפחה ובית'), 'family'], [tr('Something personal', 'משהו אישי'), 'personal']]},
        'near.partner': {id: 'near.partner', q: tr('Anyone who might join?', 'יש מישהו שאולי יצטרף?'), opts: [[tr('Yes, we need to plan', 'כן, צריך לתאם'), 'yes'], [tr('No, I\'ll go alone', 'לא, אסע לבד'), 'solo'], [tr('I\'ll find people on the way', 'אחפש בדרך'), 'onway']]},
        'near.personal': {id: 'near.personal', q: tr('What would help most with it?', 'מה הכי היה עוזר בזה?'), opts: [[tr('Time for myself', 'זמן לעצמי'), 'time'], [tr('Someone to talk to', 'מישהו לדבר איתו'), 'talk'], [tr('Order and routine', 'סדר ושגרה'), 'routine']]},
        'near.importance': {id: 'near.importance', q: tr('How important is it to you, 1 to 5?', 'כמה זה חשוב לך, מ-1 עד 5?'), opts: [[tr('1', '1'), '1'], [tr('2', '2'), '2'], [tr('3', '3'), '3'], [tr('4', '4'), '4'], [tr('5', '5'), '5']]},
        'near.raise': {id: 'near.raise', q: tr('What would make it a bit more important?', 'מה יגרום לזה להיות קצת יותר חשוב?'), opts: [[tr('Money', 'כסף'), 'money'], [tr('Someone doing it with me', 'מישהו שיעשה את זה איתי'), 'company'], [tr('Seeing progress', 'לראות התקדמות'), 'progress'], [tr('Not yet, and that\'s OK', 'עוד לא, וזה בסדר'), 'not']]},
        'near.confidence': {id: 'near.confidence', q: tr('And how sure are you that you will manage, 1 to 5?', 'ועד כמה יש לך ביטחון שזה יצליח, מ-1 עד 5?'), opts: [[tr('1', '1'), '1'], [tr('2', '2'), '2'], [tr('3', '3'), '3'], [tr('4', '4'), '4'], [tr('5', '5'), '5']]},
        'near.block': {id: 'near.block', q: tr('What could stop you most?', 'מה הכי יכול לעצור אותך?'), opts: [[tr('Time', 'זמן'), 'time'], [tr('Money', 'כסף'), 'money'], [tr('Motivation', 'מוטיבציה'), 'motivation'], [tr('Don\'t know where to start', 'לא יודע/ת מאיפה להתחיל'), 'start']]},
        'rest.day': {id: 'rest.day', q: tr('What does a good day of rest look like?', 'איך נראה יום טוב של מנוחה?'), opts: [[tr('Sport', 'ספורט'), 'sport'], [tr('Friends', 'חברים'), 'friends'], [tr('Nature', 'טבע'), 'nature'], [tr('Quiet on my own', 'שקט לבד'), 'alone']]},
        'rest.signal': {id: 'rest.signal', q: tr('What will tell you you\'ve rested enough?', 'מה יגיד לך שנחת מספיק?'), opts: [[tr('When I get bored', 'כשיתחיל לשעמם'), 'bored'], [tr('When money starts to run low', 'כשהכסף יתחיל להיגמר'), 'money'], [tr('After a certain event', 'אחרי אירוע מסוים'), 'event']]},
        'ly.meet': {id: 'ly.meet', q: tr('How do you like to meet people?', 'איך נוח לך להכיר אנשים?'), opts: [[tr('Through volunteering', 'דרך התנדבות'), 'vol'], [tr('Through sport or a class', 'בספורט או בחוג'), 'sport'], [tr('At a youth centre', 'במרכז צעירים'), 'youth']]},
        'course.lang': {id: 'course.lang', q: tr('English for what?', 'לאיזו מטרה האנגלית?'), opts: [[tr('For work', 'לעבודה'), 'work'], [tr('For studies', 'ללימודים'), 'study'], [tr('For travel', 'לטיול'), 'trip']]},
        'study.until': {id: 'study.until', q: tr('And until then?', 'ומה עד אז?'), opts: [[tr('Work and save', 'לעבוד ולחסוך'), 'work'], [tr('Travel', 'לטייל'), 'trip'], [tr('Bagrut or psychometric', 'להשלים בגרות או פסיכומטרי'), 'prep'], [tr('Rest', 'לנוח'), 'rest']]},
        'deg.open': {id: 'deg.open', q: tr('Study alongside work?', 'ללמוד במקביל לעבודה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'int.help': {id: 'int.help', q: tr('What would help most with interviews?', 'מה הכי יעזור לראיון?'), opts: [[tr('Practising', 'לתרגל'), 'practice'], [tr('Knowing what to say about my service', 'לדעת מה לספר על השירות'), 'story'], [tr('Knowing what pay to ask', 'להבין כמה שכר לבקש'), 'pay']]},
        'j101.help': {id: 'j101.help', q: tr('Check together what the credit points are worth to you?', 'רוצה שנבדוק יחד מה נקודות הזיכוי שוות לך?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'keva.why': {id: 'keva.why', q: tr('What draws you back?', 'מה מושך אותך לחזור?'), opts: [[tr('Security and pay', 'הביטחון והמשכורת'), 'pay'], [tr('The meaning', 'המשמעות'), 'meaning'], [tr('The people', 'החברים'), 'people']]},
        'fm.where': {id: 'fm.where', q: tr('Where would that suit you?', 'איפה זה היה מתאים?'), opts: [[tr('Eilat', 'אילת'), 'eilat'], [tr('A kibbutz or moshav', 'קיבוץ או מושב'), 'kibbutz'], [tr('Doesn\'t matter', 'לא משנה'), 'any']]},
        'fm.claim': {id: 'fm.claim', q: tr('Have you already filed with National Insurance?', 'כבר הגשת תביעה לביטוח לאומי?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'trip.ins': {id: 'trip.ins', q: tr('What matters to you in insurance?', 'מה חשוב לך שיהיה בביטוח?'), opts: [[tr('Extreme sports', 'ספורט אתגרי'), 'extreme'], [tr('Gear and laptop', 'ציוד ומחשב'), 'gear'], [tr('I don\'t know what\'s needed', 'לא יודע/ת מה צריך'), 'idk']]},
        'biz.loan': {id: 'biz.loan', q: tr('Roughly how much do you need to start?', 'כמה בערך צריך כדי להתחיל?'), opts: [[tr('Up to 10k', 'עד 10 אלף'), 'small'], [tr('10–50k', '10–50 אלף'), 'mid'], [tr('More', 'יותר'), 'big'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'biz.split': {id: 'biz.split', q: tr('Agreed who does what?', 'כבר סיכמתם מי עושה מה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'place.mates': {id: 'place.mates', q: tr('Do you have roommates already?', 'כבר יש שותפים?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('Looking', 'מחפש/ת'), 'looking']]},
        'rent.guar': {id: 'rent.guar', q: tr('Who could be a guarantor?', 'מי יכול/ה להיות ערב/ה?'), opts: [[tr('Family', 'מישהו מהמשפחה'), 'family'], [tr('No one', 'אין לי'), 'none'], [tr('Don\'t know', 'לא יודע/ת'), 'idk']]},
        'grant.when': {id: 'grant.when', q: tr('Roughly when were you discharged?', 'מתי השתחררת בערך?'), opts: [[tr('Under two months ago', 'לפני פחות מחודשיים'), 'recent'], [tr('Over two months ago', 'לפני יותר מחודשיים'), 'late']]},
        'lh.urgent': {id: 'lh.urgent', q: tr('See right away who you can call today?', 'רוצה לראות מיד למי אפשר לפנות היום?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'lr.help': {id: 'lr.help', q: tr('What is most confusing in the personal area?', 'מה הכי מבלבל באזור האישי?'), opts: [[tr('Getting in at all', 'להיכנס בכלל'), 'login'], [tr('Understanding it', 'להבין מה כתוב'), 'read'], [tr('Knowing what to ask for', 'לדעת מה לבקש'), 'ask']]},
        'oleh.ulpan': {id: 'oleh.ulpan', q: tr('Want to improve your Hebrew soon?', 'רוצה לשפר את העברית בתקופה הקרובה?'), opts: [[tr('Yes', 'כן'), 'yes'], [tr('No', 'לא'), 'no']]},
        'rest.over': {id: 'rest.over', q: tr('It\'s OK and understandable that it all feels like a lot. What feels heaviest right now?', 'זה בסדר ומובן שהכול מציף. מה הכי מציף עכשיו?'), opts: [[tr('Too many decisions', 'יותר מדי החלטות'), 'decisions'], [tr('Money', 'כסף'), 'money'], [tr('Family or home', 'משפחה או בית'), 'family'], [tr('All of it together', 'הכול ביחד'), 'all']]},
        'rest.must': {id: 'rest.must', q: tr('A few things are important not to miss right now. See them now, briefly?', 'יש כמה דברים שחשוב לא לפספס בתקופה הזאת. לראות אותם עכשיו, בקצרה?'), opts: [[tr('Yes, show me', 'כן, תראו לי'), 'yes'], [tr('Later', 'אחר כך'), 'later']]},
        'rest.one': {id: 'rest.one', q: tr('Let\'s pick one small goal for the coming week. What fits?', 'נבחר יחד מטרה אחת קטנה לשבוע הקרוב. מה מתאים?'), opts: [[tr('Sleep and eat well', 'לישון ולאכול טוב'), 'sleep'], [tr('Get out and move every day', 'לצאת לזוז כל יום'), 'move'], [tr('Sort one thing that bothers me', 'לסדר דבר אחד שמציק'), 'one'], [tr('Meet someone I feel good with', 'לפגוש מישהו שטוב לי איתו'), 'friend'], [tr('Check the grant came in', 'לבדוק שהמענק נכנס'), 'grant']]},
        'near.when': {id: 'near.when', q: tr('When will you do it?', 'מתי זה יקרה?'), opts: [[tr('Today', 'היום'), 'today'], [tr('Tomorrow', 'מחר'), 'tomorrow'], [tr('By the end of the week', 'עד סוף השבוע'), 'week']]},
        'lmo.help': {id: 'lmo.help', q: tr('What usually helps you when your mood is lower?', 'מה בדרך כלל עוזר לך כשמצב הרוח פחות טוב?'), opts: [[tr('Getting out and moving', 'לצאת לזוז'), 'move'], [tr('Friends', 'חברים'), 'friends'], [tr('A steady routine', 'שגרה קבועה'), 'routine'], [tr('Talking to someone', 'לדבר עם מישהו'), 'talk']]},
        'near.stepWhen': {id: 'near.stepWhen', q: tr('And when will you take that step?', 'ומתי הצעד הזה יקרה?'), opts: [[tr('Today', 'היום'), 'today'], [tr('Tomorrow', 'מחר'), 'tomorrow'], [tr('By the end of the week', 'עד סוף השבוע'), 'week']]}
      };
      const FOLLOW = {
        'study.type': {'degree': ['deg.kind', 'study.trial'], 'practical': ['practical.field', 'study.trial'], 'course': ['study.course', 'study.trial'], 'unsure': ['study.why', 'study.trial']},
        'degree.area': {'eng': ['degree.math', 'degree.mode'], 'exact': ['degree.math', 'degree.mode'], 'life': ['degree.sci', 'degree.mode'], 'social': ['degree.mode'], 'biz': ['degree.mode'], 'hum': ['degree.mode']},
        'degree.mode': {'*': ['degree.start']},
        'degree.start': {'*': ['study.army', 'study.support']},
        'practical.after': {'*': ['study.army', 'study.support']},
        'course.cert': {'*': ['study.army', 'study.support']},
        'study.army': {'*': ['study.support']},
        'study.support': {'*': ['study.bagrut', 'study.fund']},
        'study.trial': {'work': ['exp.try'], 'talk': ['exp.talk']},
        'feel.money': {'month': ['lm.daily'], 'rights': ['fm.claim'], 'save': ['need.money']},
        'feel.lonely': {'people': ['ly.meet'], 'routine': ['rest.day'], 'meaning': ['exp.try']},
        'feel.mood': {'rest': ['rest.one'], 'routine': ['rest.day'], 'talk': ['dk.talk']},
        'feel.dir': {'many': ['dk.torn'], 'self': ['dk.self'], 'fear': ['dk.fear']},
        'feel.housing': {'rent': ['place.compare']},
        'study.why': {'interest': ['unsure.energy'], 'money': ['study.fund'], 'admit': ['study.bagrut', 'study.psy'], 'time': ['study.time']},
        'study.bagrut': {'full': ['study.psy'], 'partial': ['study.complete'], 'none': ['study.complete']},
        'study.complete': {'bagrut': ['bag.left'], 'mechina': ['mech.when'], 'unsure': ['comp.pref']},
        'study.psy': {'done': ['psy.score'], 'planning': ['study.psy_prep'], 'no': ['psy.no']},
        'study.fund': {'deposit': ['fund.deposit'], 'scholar': ['fund.sch'], 'work': ['study.work'], 'family': ['fund.family'], 'unsure': ['fund.plan']},
        'job.dir': {'yes': ['job.field'], 'some': ['job.narrow'], 'no': ['job.explore']},
        'job.narrow': {'two': ['job.field'], 'workstudy': ['ws.lean'], 'fastgood': ['job.need']},
        'job.explore': {'talk': ['exp.talk'], 'quiz': ['exp.quiz'], 'try': ['exp.try']},
        'job.need': {'money': ['need.money'], 'grow': ['need.grow'], 'stable': ['need.stable'], 'flex': ['job.hours']},
        'job.cv': {'yes': ['job.interview'], 'old': ['cv.help'], 'no': ['cv.help']},
        'job.search': {'not': ['search.start'], 'sent': ['search.reply'], 'inter': ['job.interview']},
        'fm.state': {'working': ['fm.months'], 'start': ['fm.area'], 'what': ['fm.learn']},
        'fm.area': {'agri': ['fm.move'], 'hotel': ['fm.hotel'], 'build': ['fm.build'], 'any': ['fm.far']},
        'trip.when': {'soon': ['trip.insurance'], 'later': ['trip.fund'], 'unsure': ['trip.len']},
        'trip.fund': {'work': ['trip.saved'], 'grant': ['trip.grant'], 'unsure': ['trip.budget']},
        'biz.stage': {'idea': ['biz.course'], 'plan': ['biz.need'], 'started': ['biz.reg']},
        'biz.need': {'money': ['biz.fund'], 'know': ['biz.mentor'], 'customers': ['biz.market']},
        'drive.stage': {'no': ['drive.theory'], 'mid': ['drive.left'], 'fund': ['drive.deposit']},
        'place.mode': {'rent': ['rent.area'], 'buy': ['buy.first'], 'unsure': ['place.compare']},
        'money.issue': {'tight': ['money.grant_in'], 'debt': ['money.debt'], 'order': ['money.track']},
        'marry.when': {'soon': ['marry.budget'], 'later': ['marry.home'], 'early': ['marry.save']},
        'rest.why': {'tired': ['rest.len'], 'low': ['rest.someone'], 'over': ['rest.over']},
        'unsure.lean': {'work': ['pref.do'], 'study': ['lean.study'], 'rest': ['rest.len'], 'none': ['unsure.energy']},
        'lj.what': {'dir': ['unsure.energy'], 'cv': ['cv.help'], 'exp': ['exp.try'], 'near': ['lj.travel']},
        'lm.what': {'daily': ['lm.daily'], 'debt': ['lm.help'], 'bank': ['lm.help'], 'unsure': ['lm.track']},
        'dk.now': {'rest': ['rest.len'], 'money': ['lm.what'], 'admin': ['lr.checked'], 'family': ['dk.family'], 'reserve': ['lres.affect']},
        'dk.self': {'people': ['people.who'], 'hands': ['hands.physical'], 'tech': ['tech.base'], 'creative': ['creative.portfolio'], 'outdoors': ['dk.out'], 'lead': ['dk.lead']},
        'dk.info': {'talk': ['dk.talk'], 'pay': ['job.need'], 'try': ['unsure.try'], 'read': ['dk.read']},
        'dk.torn': {'money': ['job.need'], 'interest': ['dk.self'], 'near': ['study.travel'], 'future': ['dk.future']},
        'dk.others': {'high': ['dk.othersWhat'], 'some': ['dk.torn'], 'low': ['dk.self']},
        'dk.fear': {'time': ['dk.short'], 'money': ['dk.free'], 'fail': ['dk.support'], 'stuck': ['dk.short']},
        'dk.short': {'yes': ['unsure.try'], 'decide': ['dk.torn'], 'no': ['dk.now']},
        'dk.support': {'mentor': ['dk.talk'], 'stories': ['dk.talk'], 'planb': ['dk.torn'], 'small': ['dk.short']},
        'dk.lead': {'teach': ['people.who'], 'manage': ['biz.kind'], 'plan': ['biz.kind']},
        'dk.future': {'trade': ['study.course'], 'degree': ['deg.kind'], 'business': ['biz.stage'], 'home': ['place.mode']},
        'near.half': {'rest': ['rest.why', 'near.importance'], 'trip': ['near.trip'], 'work': ['near.work'], 'study': ['near.study'], 'settle': ['near.settle'], 'other': ['near.otherWhat'], 'idk': ['why.near.half']},
        'near.trip': {'money': ['trip.fund', 'near.importance'], 'date': ['trip.when', 'near.importance'], 'partner': ['near.partner', 'near.importance'], 'docs': ['trip.insurance', 'near.importance']},
        'near.work': {'dir': ['job.dir', 'near.importance'], 'cv': ['cv.help', 'near.importance'], 'find': ['search.start', 'near.importance'], 'transport': ['drive.stage', 'near.importance']},
        'near.study': {'what': ['study.type', 'near.importance'], 'admit': ['study.bagrut', 'near.importance'], 'fund': ['study.fund', 'near.importance'], 'register': ['study.when', 'near.importance']},
        'near.settle': {'home': ['place.mode', 'near.importance'], 'money': ['money.issue', 'near.importance'], 'rights': ['lr.checked', 'near.importance'], 'job': ['need.stable', 'near.importance']},
        'near.otherWhat': {'work': ['near.work', 'near.importance'], 'study': ['near.study', 'near.importance'], 'family': ['dk.family', 'near.importance'], 'personal': ['near.personal', 'near.importance']},
        'near.importance': {'1': ['near.raise'], '2': ['near.raise'], '3': ['near.confidence'], '4': ['near.confidence'], '5': ['near.confidence']},
        'near.confidence': {'1': ['near.block'], '2': ['near.block'], '3': ['near.block'], '4': ['near.step'], '5': ['near.step']},
        'near.block': {'time': ['near.step'], 'money': ['dk.free', 'near.step'], 'motivation': ['near.step'], 'start': ['dk.short', 'near.step']},
        'rest.len': {'weeks': ['rest.day'], 'months': ['rest.day'], 'unsure': ['rest.signal']},
        'rest.day': {'sport': ['rest.after'], 'friends': ['rest.after'], 'nature': ['rest.after'], 'alone': ['rest.someone']},
        'rest.signal': {'bored': ['rest.after'], 'money': ['lm.grant'], 'event': ['rest.after']},
        'rest.someone': {'yes': ['rest.after'], 'no': ['ly.want']},
        'rest.after': {'work': ['job.dir'], 'study': ['study.type'], 'trip': ['trip.when']},
        'ly.want': {'meet': ['ly.meet'], 'mentor': ['dk.talk'], 'pro': ['dk.talk']},
        'study.course': {'hands': ['hands.license', 'course.length', 'course.cert'], 'tech': ['tech.base', 'course.length', 'course.cert'], 'lang': ['course.lang', 'course.length'], 'unsure': ['why.study.course', 'course.length']},
        'study.speed': {'short': ['study.course'], 'year': ['practical.field'], 'long': ['deg.kind']},
        'study.work': {'yes': ['job.hours'], 'maybe': ['study.time'], 'no': ['study.fund']},
        'study.when': {'now': ['study.bagrut'], 'later': ['study.until']},
        'study.until': {'work': ['job.need'], 'trip': ['trip.when'], 'prep': ['study.psy'], 'rest': ['rest.len']},
        'deg.kind': {'ba': ['degree.area', 'study.field'], 'long': ['degree.area', 'study.psy'], 'open': ['degree.area', 'deg.open'], 'unsure': ['why.deg.kind', 'degree.area']},
        'degree.where': {'uni': ['study.psy'], 'college': ['study.travel'], 'near': ['study.travel'], 'unsure': ['why.degree.where']},
        'degree.housing': {'yes': ['place.mode']},
        'practical.field': {'elec': ['hands.license', 'practical.mode', 'practical.after'], 'mech': ['hands.precision', 'practical.mode', 'practical.after'], 'soft': ['tech.math', 'practical.mode', 'practical.after'], 'arch': ['creative.portfolio', 'practical.mode', 'practical.after']},
        'study.psy_prep': {'course': ['study.pay'], 'self': ['study.time'], 'unsure': ['why.study.psy_prep']},
        'study.reserve': {'both': ['lres.know'], 'starting': ['lres.know']},
        'study.english': {'weak': ['course.lang']},
        'study.sure': {'sure': ['study.when'], 'lean': ['dk.info'], 'checking': ['dk.short']},
        'study.travel': {'any': ['degree.housing']},
        'study.pay': {'free': ['dk.free'], 'invest': ['study.fund']},
        'psy.score': {'improve': ['study.psy_prep']},
        'mech.when': {'soon': ['study.fund']},
        'job.hours': {'shifts': ['need.money'], 'part': ['study.work']},
        'job.interview': {'mid': ['int.help'], 'stress': ['int.help']},
        'job.salary': {'no': ['int.help'], 'some': ['int.help']},
        'job.101': {'heard': ['j101.help'], 'no': ['j101.help']},
        'job.exp': {'yes': ['job.salary'], 'some': ['job.train'], 'no': ['job.train']},
        'job.train': {'yes': ['study.pay'], 'no': ['job.search']},
        'need.money': {'yes': ['fm.state'], 'one': ['job.hours']},
        'need.grow': {'yes': ['dk.talk'], 'depends': ['job.salary']},
        'need.stable': {'contract': ['job.search'], 'big': ['search.start'], 'near': ['study.travel']},
        'search.reply': {'none': ['cv.help'], 'few': ['job.interview']},
        'ws.lean': {'work': ['job.field'], 'study': ['study.type'], 'both': ['study.work']},
        'exp.try': {'temp': ['fm.state'], 'vol': ['ly.meet'], 'shadow': ['dk.talk']},
        'work.where': {'site': ['hands.physical'], 'office': ['pref.schedule'], 'lab': ['hands.precision'], 'people': ['people.who'], 'home': ['tech.base']},
        'hands.license': {'yes': ['study.pay'], 'quick': ['study.course']},
        'hands.self': {'own': ['biz.stage']},
        'tech.base': {'none': ['tech.math']},
        'tech.math': {'hard': ['study.course']},
        'safety.track': {'keva': ['keva.why'], 'unsure': ['why.safety.track']},
        'biz.kind': {'numbers': ['study.course'], 'sales': ['job.need'], 'manage': ['dk.lead'], 'marketing': ['creative.portfolio']},
        'creative.portfolio': {'no': ['study.course'], 'some': ['study.course']},
        'people.who': {'youth': ['dk.lead'], 'care': ['study.speed']},
        'fm.when': {'now': ['fm.far'], 'soon': ['fm.far'], 'later': ['near.half']},
        'fm.far': {'yes': ['fm.move'], 'near': ['study.travel']},
        'fm.move': {'yes': ['fm.where']},
        'fm.months': {'6plus': ['fm.claim']},
        'trip.len': {'long': ['trip.ni'], 'mid': ['trip.where'], 'short': ['trip.fund']},
        'trip.where': {'other': ['dk.info']},
        'trip.insurance': {'no': ['trip.ins']},
        'trip.after': {'study': ['study.when'], 'work': ['job.dir']},
        'trip.saved': {'no': ['money.budget']},
        'biz.fund': {'deposit': ['fund.deposit'], 'loan': ['biz.loan']},
        'biz.course': {'want': ['study.pay'], 'no': ['biz.mentor']},
        'biz.alone': {'partner': ['biz.split']},
        'biz.reg': {'what': ['biz.course'], 'no': ['biz.mentor']},
        'drive.deposit': {'no': ['fund.deposit']},
        'drive.type': {'pro': ['fm.state'], 'moto': ['drive.theory']},
        'drive.theory': {'no': ['drive.left']},
        'place.who': {'roommates': ['place.mates'], 'partner': ['marry.when']},
        'place.when': {'soon': ['rent.budget'], 'explore': ['money.save']},
        'rent.budget': {'no': ['money.budget']},
        'rent.guarantee': {'no': ['rent.guar']},
        'buy.savings': {'no': ['money.save'], 'some': ['buy.mortgage']},
        'buy.first': {'yes': ['buy.savings']},
        'money.income': {'none': ['lm.grant'], 'some': ['job.need']},
        'money.debt': {'no': ['lm.help'], 'lost': ['lm.help']},
        'money.grant_in': {'no': ['grant.when']},
        'money.bank': {'charges': ['lm.help'], 'problem': ['lm.help']},
        'money.track': {'no': ['money.budget'], 'rough': ['money.save']},
        'money.save': {'no': ['money.budget']},
        'marry.budget': {'no': ['money.save'], 'some': ['money.save']},
        'marry.home': {'rent': ['rent.area'], 'buy': ['buy.savings'], 'unsure': ['place.compare']},
        'unsure.energy': {'people': ['people.who'], 'hands': ['hands.physical'], 'tech': ['tech.base'], 'creative': ['creative.portfolio'], 'outdoors': ['dk.out']},
        'unsure.try': {'course': ['study.course'], 'work': ['fm.state'], 'volunteer': ['ly.meet'], 'no': ['near.half']},
        'unsure.likes': {'people': ['people.who'], 'hands': ['hands.physical'], 'think': ['tech.base'], 'out': ['dk.out'], 'create': ['creative.portfolio']},
        'bp.missing': {'many': ['study.complete'], 'none': ['study.psy']},
        'bp.when': {'later': ['study.until']},
        'lj.urgency': {'now': ['fm.state'], 'month': ['search.start']},
        'lm.grant': {'no': ['grant.when']},
        'lh.now': {'none': ['lh.sleep'], 'rent': ['rent.guarantee']},
        'lh.sleep': {'unsure': ['lh.urgent']},
        'lh.next': {'rent': ['rent.area'], 'room': ['place.mates'], 'unsure': ['place.compare']},
        'llone.support': {'no': ['dk.talk'], 'didnt': ['dk.talk']},
        'lr.checked': {'no': ['lr.help'], 'what': ['lr.help']},
        'lres.affect': {'work': ['job.reserve'], 'study': ['study.reserve'], 'money': ['lm.what'], 'family': ['dk.family']},
        'oleh.hebrew': {'weak': ['oleh.ulpan'], 'mid': ['oleh.ulpan']},
        'oleh.family': {'abroad': ['llone.support']},
        'rest.over': {'decisions': ['rest.must', 'dk.short'], 'money': ['rest.must', 'lm.what'], 'family': ['rest.must', 'dk.family'], 'all': ['rest.must']},
        'rest.must': {'yes': ['rest.one'], 'later': ['rest.one']},
        'rest.one': {'sleep': ['near.when', 'rest.after'], 'move': ['near.when', 'rest.day'], 'one': ['near.when', 'lr.checked'], 'friend': ['near.when', 'ly.want'], 'grant': ['near.when', 'lm.grant']},
        'near.raise': {'money': ['near.step'], 'company': ['near.step'], 'progress': ['near.step'], 'not': ['rest.len']},
        'near.step': {'*': ['near.stepWhen']},
        'near.personal': {'time': ['rest.day'], 'talk': ['dk.talk'], 'routine': ['rest.one']},
        'lmo.help': {'move': ['rest.one'], 'friends': ['ly.meet'], 'routine': ['rest.one'], 'talk': ['dk.talk']}
      };
      const WHY_NEXT = {'later': ['dk.now'], 'self': ['dk.self'], 'options': ['dk.info'], 'torn': ['dk.torn'], 'others': ['dk.others'], 'fear': ['dk.fear']};
      const whyGeneric = pid => ({id: 'why.' + pid, q: tr('What fits that "don\'t know" best?', 'מה הכי נכון לגבי ה"לא יודע" הזה?'), opts: [[tr('I haven\'t got to thinking about it', 'עוד לא הגעתי לחשוב על זה'), 'later'], [tr('I\'m not sure what suits me', 'לא בטוח/ה מה מתאים לי'), 'self'], [tr('I don\'t know the options well', 'לא מכיר/ה מספיק את האפשרויות'), 'options'], [tr('There are a few ways and I\'m torn', 'יש כמה כיוונים ואני מתלבט/ת'), 'torn'], [tr('Others want something else for me', 'אחרים רוצים בשבילי משהו אחר'), 'others'], [tr('I\'m afraid to choose wrong', 'מפחד/ת לבחור לא נכון'), 'fear']]});
      /* owner (2 Dec 2026): "don't know" is different in every tree — a degree's "don't know" asks about degrees, a trip's about
         the trip. Each area has its own question and answers, and each answer opens that area's next question. */
      const W = (en, he_, opts) => ({q: tr(en, he_), opts: opts.map(([e, hh, v, next]) => ({l: tr(e, hh), v, next}))});
      const WHY_AREA = {
        degree: W('What would help you choose the kind of degree?', 'מה יעזור לך לבחור סוג תואר?', [
          ['I don\'t know the difference between them', 'לא מכיר/ה את ההבדל בין סוגי התארים', 'info', ['dk.info']], ['I don\'t know yet what to study', 'עוד לא יודע/ת מה ללמוד', 'what', ['study.field']],
          ['It depends on admission', 'תלוי בתנאי הקבלה', 'admit', ['study.bagrut', 'study.psy']], ['It depends on time and money', 'תלוי כמה זמן וכסף זה ייקח', 'cost', ['study.fund', 'study.time']]]),
        study: W('What makes it hardest to decide about studying?', 'מה הכי מקשה להחליט לגבי הלימודים?', [
          ['I don\'t know the kinds of studies', 'לא מכיר/ה את סוגי הלימודים וההבדלים', 'info', ['dk.info']], ['I don\'t know what interests me', 'לא יודע/ת מה מעניין אותי', 'interest', ['unsure.energy']],
          ['Not sure I\'d get in', 'לא בטוח/ה שאתקבל', 'admit', ['study.bagrut', 'study.psy']], ['Paying for it', 'דואג/ת מהמימון', 'money', ['study.fund']],
          ['Not sure it\'s the time', 'לא בטוח/ה שזה הזמן ללמוד', 'timing', ['study.when']], ['Torn between a few paths', 'מתלבט/ת בין כמה כיוונים', 'torn', ['dk.torn']]]),
        field: W('What makes it hardest to choose a field?', 'מה הכי מקשה לבחור תחום?', [
          ['I don\'t know what I\'m good at', 'לא יודע/ת במה אני טוב/ה', 'self', ['dk.self']], ['I don\'t know enough professions', 'לא מכיר/ה מספיק מקצועות', 'options', ['dk.info']],
          ['Many things interest me', 'הרבה דברים מעניינים אותי', 'torn', ['dk.torn']], ['I want to try before deciding', 'רוצה לנסות לפני שמחליטים', 'try', ['exp.try']],
          ['Others expect something of me', 'אחרים מצפים ממני למשהו', 'others', ['dk.others']]]),
        job: W('What is least clear about work?', 'מה הכי לא ברור לך לגבי העבודה?', [
          ['Which work suits me', 'איזו עבודה מתאימה לי', 'fit', ['dk.self']], ['How much I can earn', 'כמה אפשר להרוויח', 'pay', ['job.salary']],
          ['How to look and apply', 'איך מחפשים ומגישים', 'search', ['search.start']], ['Which hours suit me', 'אילו שעות מתאימות לי', 'hours', ['job.hours']],
          ['Afraid they won\'t take me', 'חושש/ת שלא יקבלו אותי', 'fear', ['dk.fear']]]),
        money: W('What is least clear about money?', 'מה הכי לא ברור לך בכסף?', [
          ['How much comes in and goes out', 'כמה נכנס וכמה יוצא', 'track', ['money.track']], ['What the state gives me', 'מה מגיע לי מהמדינה', 'rights', ['lm.grant']],
          ['How the deposit works', 'איך עובד הפיקדון', 'deposit', ['fund.deposit']], ['How to start saving', 'איך מתחילים לחסוך', 'save', ['money.save']],
          ['Debt or overdraft', 'חובות או מינוס', 'debt', ['money.debt']]]),
        housing: W('What is least clear about where to live?', 'מה הכי לא ברור לך לגבי המגורים?', [
          ['Whether to move at all', 'אם לעבור בכלל', 'move', ['place.mode']], ['What it will cost', 'כמה זה יעלה', 'cost', ['rent.budget']],
          ['Who to live with', 'עם מי לגור', 'who', ['place.who']], ['Where to live', 'איפה לגור', 'area', ['rent.area']], ['When to move', 'מתי לעבור', 'when', ['place.when']]]),
        trip: W('What is least clear about the trip?', 'מה הכי לא ברור לך לגבי הטיול?', [
          ['Where to go', 'לאן לטוס', 'where', ['trip.where']], ['What it will cost', 'כמה זה יעלה', 'cost', ['trip.budget']],
          ['When and for how long', 'מתי ולכמה זמן', 'when', ['trip.when', 'trip.len']], ['Insurance and National Insurance', 'ביטוח וביטוח לאומי', 'ins', ['trip.ins', 'trip.ni']],
          ['What comes after it', 'מה אחרי הטיול', 'after', ['trip.after']]]),
        business: W('What is least clear about the business?', 'מה הכי לא ברור לך לגבי העסק?', [
          ['Which business', 'איזה עסק', 'kind', ['biz.field']], ['How to fund it', 'איך מממנים', 'fund', ['biz.fund']],
          ['How to open it officially', 'איך פותחים אותו רשמית', 'reg', ['biz.reg']], ['Whether people will buy', 'אם יהיה מי שיקנה', 'market', ['biz.market']],
          ['Alone or with a partner', 'לבד או עם שותף', 'partner', ['biz.partner']]]),
        rest: W('What is truest about this right now?', 'מה הכי נכון לגבי זה עכשיו?', [
          ['No energy to think about it now', 'אין לי כוח לחשוב על זה עכשיו', 'tired', ['rest.one']], ['Everything feels like a lot', 'הכול מרגיש הרבה', 'over', ['rest.over']],
          ['I don\'t know what helps me', 'לא יודע/ת מה עוזר לי', 'help', ['lmo.help']], ['I\'d like someone to talk to', 'רוצה מישהו לדבר איתו', 'talk', ['rest.someone']]]),
        people: W('What is truest about this?', 'מה הכי נכון לגבי זה?', [
          ['I don\'t know where to meet people', 'לא יודע/ת איפה פוגשים אנשים', 'where', ['ly.meet']], ['It\'s hard for me to reach out', 'קשה לי ליזום', 'start', ['ly.want']],
          ['I miss a routine', 'חסרה לי מסגרת', 'routine', ['rest.day']], ['I\'d like someone to walk with me', 'רוצה ליווי', 'support', ['dk.support']]]),
        driving: W('What is least clear about the licence?', 'מה הכי לא ברור לך לגבי הרישיון?', [
          ['Where to start', 'מאיפה מתחילים', 'start', ['drive.stage']], ['What it costs and how to pay', 'כמה זה עולה ואיך מממנים', 'cost', ['drive.deposit']],
          ['The theory test', 'התאוריה', 'theory', ['drive.theory']], ['Which licence', 'איזה רישיון', 'type', ['drive.type']]]),
        marriage: W('What is least clear about the wedding?', 'מה הכי לא ברור לך לגבי החתונה?', [
          ['When', 'מתי', 'when', ['marry.when']], ['The budget', 'התקציב', 'budget', ['marry.budget']], ['Where we\'ll live', 'איפה נגור', 'home', ['marry.home']], ['How to save for it', 'איך חוסכים', 'save', ['marry.save']]]),
        preferred: W('What is least clear about preferred work?', 'מה הכי לא ברור לך בעבודה מועדפת?', [
          ['Which jobs count', 'אילו עבודות נחשבות', 'which', ['fm.where']], ['How the grant works', 'איך עובד המענק', 'grant', ['fm.claim']],
          ['How many months', 'כמה חודשים', 'months', ['fm.months']], ['Working far from home', 'לעבוד רחוק מהבית', 'far', ['fm.far']]]),
        reserve: W('What is least clear about reserve duty?', 'מה הכי לא ברור לך לגבי המילואים?', [
          ['How much it will affect me', 'כמה זה ישפיע עליי', 'affect', ['lres.affect']], ['What I\'m entitled to', 'מה מגיע לי', 'rights', ['lres.know']]]),
        psy: W('What is least clear about the psychometric exam?', 'מה הכי לא ברור לך לגבי הפסיכומטרי?', [
          ['Whether I need it at all', 'אם צריך אותו בכלל', 'need', ['psy.no']], ['How to prepare', 'איך מתכוננים', 'prep', ['study.psy_prep']],
          ['When to take it', 'מתי לגשת', 'when', ['study.when']], ['What score I need', 'איזה ציון צריך', 'score', ['psy.score']]]),
        half: W('What stops you picturing the next half year?', 'מה עוצר אותך מלדמיין את חצי השנה הקרובה?', [
          ['I haven\'t got to it yet', 'עוד לא הגעתי לחשוב על זה', 'later', ['dk.now']], ['I\'m not sure what suits me', 'לא בטוח/ה מה מתאים לי', 'self', ['dk.self']],
          ['I don\'t know the options', 'לא מכיר/ה את האפשרויות', 'options', ['dk.info']], ['Torn between a few things', 'מתלבט/ת בין כמה דברים', 'torn', ['dk.torn']],
          ['Others want something else for me', 'אחרים רוצים בשבילי משהו אחר', 'others', ['dk.others']], ['Afraid to choose wrong', 'מפחד/ת לבחור לא נכון', 'fear', ['dk.fear']]])
      };
      const WHY_PID = {'deg.kind': 'degree', 'degree.where': 'degree', 'study.psy_prep': 'psy', 'study.psy': 'psy', 'study.course': 'field', 'study.type': 'study', 'study.field': 'field', 'job.field': 'field', 'job.dir': 'field', 'practical.field': 'field', 'pref.do': 'field', 'unsure.lean': 'field', 'near.half': 'half', 'rest.after': 'half'};
      const WHY_PREFIX = [[/^(study|deg|degree|psy|bag|mech|course|comp|lean|fund)\./, 'study'], [/^(job|search|cv|int|j101|need)\./, 'job'], [/^(hands|tech|people|creative|safety|pref|unsure|exp|ws|p)\./, 'field'],
        [/^(money|lm|grant|bp)\./, 'money'], [/^(place|rent|buy|feel\.housing)/, 'housing'], [/^(trip|lj)\./, 'trip'], [/^biz\./, 'business'], [/^(rest|lmo|lh|feel\.mood)/, 'rest'],
        [/^(ly|llone|oleh|feel\.lonely)/, 'people'], [/^drive\./, 'driving'], [/^marry\./, 'marriage'], [/^fm\./, 'preferred'], [/^lres\./, 'reserve'], [/^near\./, 'half']];
      const whyArea = pid => WHY_PID[pid] || ((WHY_PREFIX.find(([re]) => re.test(pid)) || [])[1]) || '';
      const whyQ = pid => { const A = WHY_AREA[whyArea(pid)]; if (!A) return whyGeneric(pid); return {id: 'why.' + pid, q: A.q, opts: A.opts.map(o => [o.l, o.v])}; };
      const whyNext = (pid, v) => { const A = WHY_AREA[whyArea(pid)]; if (A) { const o = A.opts.find(x => x.v === v); if (o) return o.next; } return WHY_NEXT[v] || null; };
      const STEP_OPTS = {'rest': [[tr('Rest properly for one week', 'לנוח כמו שצריך שבוע אחד'), 'rest'], [tr('Check what not to miss', 'לבדוק מה חשוב לא לפספס'), 'deadlines']], 'trip': [[tr('Build a trip budget', 'לבנות תקציב לטיול'), 'budget'], [tr('Look into travel insurance', 'לבדוק ביטוח נסיעות'), 'insurance'], [tr('Pick a month to fly', 'לקבוע חודש לטיסה'), 'date']], 'work': [[tr('Build a CV', 'לבנות קורות חיים'), 'cv'], [tr('Send 3 CVs', 'לשלוח 3 קורות חיים'), 'apply'], [tr('Do the fit quiz', 'למלא את שאלון ההתאמה'), 'quiz'], [tr('Talk to a youth-centre advisor', 'לדבר עם יועץ במרכז צעירים'), 'advisor']], 'study': [[tr('Check admission requirements', 'לבדוק תנאי קבלה'), 'admit'], [tr('Check scholarships', 'לבדוק מלגות'), 'sch'], [tr('Pick 2 paths to compare', 'לבחור 2 מסלולים להשוואה'), 'paths'], [tr('Book an advice call', 'לקבוע שיחת ייעוץ'), 'advisor']], 'settle': [[tr('Check what I am entitled to', 'לבדוק מה מגיע לי'), 'rights'], [tr('Build a monthly budget', 'לבנות תקציב חודשי'), 'budget'], [tr('See what rent costs', 'לבדוק כמה עולה שכר דירה'), 'rent']], 'other': [[tr('Write down what I want', 'לכתוב לעצמי מה אני רוצה'), 'write'], [tr('Talk to someone close', 'לדבר עם מישהו קרוב'), 'talk'], [tr('Pick one small thing and do it', 'לבחור דבר אחד קטן ולעשות אותו'), 'small']]};
      const stepQ = a => ({id: 'near.step', q: tr('What is one small step you will take this week?', 'מה צעד אחד קטן לשבוע הזה?'), opts: STEP_OPTS[a['near.half']] || STEP_OPTS.other});
      /* the same answer opens a different question for a different person: who they are (service, time since discharge,
         groups, home, reserve duty) picks the next question too (owner: "not everyone gets the same questions"). */
      const PQ = (id, en, he_, o) => ({id, q: tr(en, he_), opts: o.map(([e, hh, v]) => [tr(e, hh), v])});
      const P_DEF = {
        'p.combat.work': PQ('p.combat.work', 'Want work that uses what you learned as a combat soldier?', 'רוצה עבודה שמשתמשת במה שלמדת כלוחם/ת?', [['Security and protection', 'ביטחון ואבטחה', 'security'], ['Training and instructing', 'הדרכה ואימון', 'instruct'], ['Something completely different', 'משהו אחר לגמרי', 'different']]),
        'p.support.work': PQ('p.support.work', 'Want to keep working in the field of your service role?', 'רוצה להמשיך בתחום של התפקיד בשירות?', [['Yes, the same field', 'כן, באותו תחום', 'same'], ['Something close to it', 'משהו קרוב', 'close'], ['Something new', 'משהו חדש', 'new']]),
        'p.late': PQ('p.late', 'It has been a while since discharge. What happened in between?', 'עבר זמן מאז השחרור. מה היה בינתיים?', [['I worked and it did not fit', 'עבדתי וזה לא התאים', 'tried'], ['I travelled', 'טיילתי', 'trip'], ['I studied for a while', 'למדתי קצת', 'study'], ['Mostly at home', 'בעיקר בבית', 'home']]),
        'p.fresh': PQ('p.fresh', 'Just discharged — what do you need most this month?', 'רק השתחררת — מה הכי צריך בחודש הזה?', [['Some quiet', 'קצת שקט', 'quiet'], ['Money coming in', 'שייכנס כסף', 'money'], ['A plan', 'תוכנית', 'plan']]),
        'p.pre': PQ('p.pre', 'You are still serving. When do you want to start preparing?', 'עוד לא השתחררת. מתי בא לך להתחיל להתכונן?', [['Now', 'כבר עכשיו', 'now'], ['In the last months', 'בחודשים האחרונים', 'last'], ['After discharge', 'אחרי השחרור', 'after']]),
        'p.haredi': PQ('p.haredi', 'Are you missing core subjects (maths, English)?', 'חסרים לך לימודי ליבה (מתמטיקה, אנגלית)?', [['Yes, missing', 'כן, חסרים', 'yes'], ['A little', 'קצת', 'some'], ['No', 'לא', 'no']]),
        'p.minority': PQ('p.minority', 'Would you rather study or work near home, in your community?', 'מעדיף/ה ללמוד או לעבוד קרוב לבית, בקהילה שלך?', [['Yes, near home', 'כן, קרוב לבית', 'near'], ['Doesn\'t matter', 'לא משנה', 'any']]),
        'p.periph': PQ('p.periph', 'Are there jobs that suit you in your area?', 'יש באזור שלך עבודות שמתאימות לך?', [['Yes', 'כן', 'yes'], ['A few', 'מעט', 'few'], ['I will need to travel or move', 'אצטרך לנסוע או לעבור', 'travel']]),
        'p.parents': PQ('p.parents', 'Living with your parents — how is it for you?', 'גר/ה אצל ההורים — איך זה בשבילך?', [['Fine for now', 'טוב בינתיים', 'ok'], ['I want to move out', 'רוצה לצאת', 'out'], ['It is hard', 'קשה לי', 'hard']]),
        'p.reserve.half': PQ('p.reserve.half', 'Will reserve duty be part of this half year?', 'המילואים יהיו חלק מחצי השנה הזאת?', [['Yes, a lot', 'כן, הרבה', 'lots'], ['A little', 'קצת', 'some'], ['Probably not', 'כנראה שלא', 'no']]),
        'p.wounded': PQ('p.wounded', 'Does the injury limit the kind of work or studies you can do?', 'הפציעה מגבילה את סוג העבודה או הלימודים?', [['Yes', 'כן', 'yes'], ['A little', 'קצת', 'some'], ['No', 'לא', 'no']]),
        'p.national': PQ('p.national', 'Did your national service give you a direction?', 'השירות הלאומי נתן לך כיוון?', [['Yes, I want to continue it', 'כן, רוצה להמשיך בזה', 'yes'], ['A little', 'קצת', 'some'], ['Not really', 'לא ממש', 'no']])
      };
      const PROFILE_FOLLOW = [
        ['near.half', 'work', p => p.service.type === 'combat', 'p.combat.work'],
        ['near.half', 'work', p => p.service.type === 'support' || p.service.type === 'other', 'p.support.work'],
        ['job.dir', 'yes', p => p.service.type === 'combat', 'p.combat.work'],
        ['job.dir', 'no', (p, d) => d.monthsSinceDischarge != null && d.monthsSinceDischarge >= 18, 'p.late'],
        ['unsure.lean', 'none', (p, d) => d.monthsSinceDischarge != null && d.monthsSinceDischarge >= 18, 'p.late'],
        ['near.half', 'rest', (p, d) => d.monthsSinceDischarge != null && d.monthsSinceDischarge <= 2, 'p.fresh'],
        ['near.half', 'idk', (p, d) => d.mode === 'pre', 'p.pre'],
        ['near.half', 'study', p => p.groups.haredi === true, 'p.haredi'],
        ['study.type', 'degree', p => p.groups.haredi === true, 'p.haredi'],
        ['near.half', 'study', p => p.groups.minority === true, 'p.minority'],
        ['job.need', 'stable', p => p.groups.minority === true, 'p.minority'],
        ['near.half', 'work', p => p.home.priorityArea === true, 'p.periph'],
        ['job.dir', 'some', p => p.home.priorityArea === true, 'p.periph'],
        ['near.half', 'settle', p => p.living.type === 'parents', 'p.parents'],
        ['place.mode', 'rent', p => p.living.type === 'parents', 'p.parents'],
        ['near.half', 'study', p => /^yes/.test(p.reserve.status || ''), 'p.reserve.half'],
        ['near.half', 'work', p => /^yes/.test(p.reserve.status || ''), 'p.reserve.half'],
        ['near.half', 'work', p => p.groups.wounded === true, 'p.wounded'],
        ['near.half', 'study', p => p.groups.wounded === true, 'p.wounded'],
        ['job.dir', 'some', p => p.service.type === 'national', 'p.national'],
        ['near.half', 'work', p => p.groups.lone === true, 'llone.support'],
        ['near.half', 'study', p => p.groups.oleh === true, 'oleh.hebrew'],
        ['study.type', 'degree', p => /^yes/.test(p.reserve.status || ''), 'study.reserve'],
        ['near.half', '*', p => (p.needs.selected || []).indexOf('money') >= 0, 'feel.money'],
        ['near.half', '*', p => (p.needs.selected || []).indexOf('lonely') >= 0, 'feel.lonely'],
        ['near.half', '*', p => (p.needs.selected || []).indexOf('mood') >= 0, 'feel.mood'],
        ['near.half', '*', p => (p.needs.selected || []).indexOf('rights') >= 0, 'feel.rights'],
        ['near.half', '*', p => (p.needs.selected || []).indexOf('housing') >= 0, 'feel.housing'],
        ['near.half', '*', p => (p.needs.selected || []).indexOf('direction') >= 0, 'feel.dir'] // owner (2 Dec 2026): q11 opens its own branches
      ];
      const P_NEXT = {
        'p.combat.work': {'security': ['safety.track'], 'instruct': ['dk.lead'], 'different': ['dk.self']},
        'p.support.work': {'same': ['job.exp'], 'close': ['dk.info'], 'new': ['dk.self']},
        'p.late': {'tried': [PQ('p.late.why', 'What did not fit there?', 'מה לא התאים שם?', [['The pay', 'השכר', 'pay'], ['The people', 'האנשים', 'people'], ['The work itself', 'העבודה עצמה', 'work'], ['The hours', 'השעות', 'hours']])], 'trip': ['trip.after'], 'study': ['study.sure'], 'home': ['dk.now']},
        'p.late.why': {'pay': ['job.salary'], 'people': ['people.who'], 'work': ['dk.self'], 'hours': ['job.hours']},
        'p.fresh': {'quiet': ['rest.len'], 'money': ['lm.grant'], 'plan': ['near.importance']},
        'p.pre': {'now': ['near.importance'], 'last': ['near.importance'], 'after': ['rest.after']},
        'p.haredi': {'yes': ['study.complete'], 'some': ['study.complete']},
        'p.periph': {'travel': ['study.travel'], 'few': ['fm.move']},
        'p.parents': {'out': ['place.mode'], 'hard': ['dk.family']},
        'p.reserve.half': {'lots': ['lres.affect']},
        'p.wounded': {'yes': [PQ('p.wounded.help', 'Want to see help built for this (recognition, adjusted studies)?', 'רוצה לראות עזרה שמותאמת לזה (הכרה, התאמות בלימודים)?', [['Yes', 'כן', 'yes'], ['Not now', 'לא עכשיו', 'no']])], 'some': ['p.wounded.help']},
        'p.national': {'yes': ['study.speed'], 'some': ['dk.info'], 'no': ['dk.self']}
      };
      Object.values(P_NEXT).forEach(m => Object.values(m).forEach(l => l.forEach(x => { if (typeof x === 'object') P_DEF[x.id] = x; })));
      const profKids = (id, v, p, d) => { const out = PROFILE_FOLLOW.filter(r => r[0] === id && (r[1] === v || (r[1] === '*' && v != null && v !== '')) && (() => { try { return r[2](p, d || {}); } catch (_) { return false; } })()).map(r => r[3]);
        const n = P_NEXT[id] && P_NEXT[id][v]; if (n) n.forEach(x => out.push(typeof x === 'object' ? x.id : x)); return out; };
      const ALL_BRANCHES = ['study', 'job', 'fast_money', 'big_trip', 'business', 'driving', 'own_place', 'bagrut_psy', 'marriage', 'money_order', 'rest', 'unsure',
        'life_near', 'life_job', 'life_money', 'life_housing', 'life_rights', 'life_reserve', 'life_lone', 'life_oleh', 'life_lonely', 'life_mood'];
      const IDK_SET = ['idk', 'unsure', 'unknown', 'not_sure', 'what', 'didnt'];
      // the questions one answer opens: its own branch, '*' for any answer, and "don't know" → why (once per question)
      const kidsOf = (id, v) => { if (v == null) return null; const F0 = FOLLOW[id];
        if (F0 && (F0[v] || F0['*'])) return F0[v] || F0['*'];
        if (/^why\./.test(id)) return whyNext(id.slice(4), v);
        if (IDK_SET.includes(v) && !/^(why|dk)\./.test(id)) return ['why.' + id];
        return null; };
      const rawFor = (g, p, a) => /^life_/.test(g) ? lifeQuestions(g, p, a) : questionsForRaw(g, p, a);
      // the questions an answer opened (in this branch, by what was answered in it)
      const opened = (g, a) => { const out = []; let p = null, d = {}; try { p = prof(); d = TCProfile.derived() || {}; } catch (_) {}
        Object.keys(a).forEach(id => { if ((st.qGoal || {})[id] !== g) return; const k = (kidsOf(id, a[id]) || []).concat(p ? profKids(id, a[id], p, d) : []); k.forEach(x => out.push(x)); }); return out; };
      function questionsFor(g, p, a) {
        const out = rawFor(g, p, a).slice();
        const pri = {}; out.forEach((q, i) => { pri[q.id] = /^life_/.test(g) ? i : (QPRI[q.id] != null ? QPRI[q.id] : 20 + i); });
        let lookup = null;
        const find = id => { const own = out.find(x => x.id === id); if (own) return own; if (FOLLOW_DEF[id]) return FOLLOW_DEF[id]; if (P_DEF[id]) return P_DEF[id];
          if (/^why\./.test(id)) return whyQ(id.slice(4)); if (id === 'near.step') return stepQ(a);
          if (!lookup) { lookup = {}; ALL_BRANCHES.forEach(k => { try { rawFor(k, p, a).forEach(x => { if (!lookup[x.id]) lookup[x.id] = x; }); } catch (_) {} }); }
          return lookup[id] || null; };
        // each answered question with a follow-up puts that follow-up right after itself (children of children too)
        for (let pass = 0; pass < 4; pass++) {
          let changed = false;
          out.slice().forEach(q => {
            const v = a[q.id]; let dd = {}; try { dd = TCProfile.derived() || {}; } catch (_) {}
            const kids = (kidsOf(q.id, v) || []).concat(p ? profKids(q.id, v, p, dd) : []); if (!kids.length) return;
            kids.forEach((id, j) => {
              // "don't know" asks why at most twice in a branch, so it never feels like a cross-examination
              if (/^why\./.test(id) && !(id in a) && out.filter(x => /^why\./.test(x.id)).length >= (unsureMode() ? 5 : 2)) return;
              // one "don't know" question per area: the same area's question is not asked twice (owner, 2 Dec 2026)
              if (/^why\./.test(id) && !(id in a)) { const ar = whyArea(id.slice(4)); if (ar && (out.some(x => /^why\./.test(x.id) && x.id !== id && whyArea(x.id.slice(4)) === ar) || Object.keys(a).some(k => /^why\./.test(k) && k !== id && whyArea(k.slice(4)) === ar))) return; }
              const k = find(id); if (!k) return;
              if (!out.some(x => x.id === id)) { out.push(k); changed = true; }
              const want = pri[q.id] + 0.001 * (j + 1);
              if (pri[id] == null || pri[id] > want) { pri[id] = want; changed = true; }
            });
          });
          if (!changed) break;
        }
        return out.map((q, i) => [q, pri[q.id] != null ? pri[q.id] : 50 + i]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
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
      // the plan built from the sign-up answers becomes "My tasks" right away (Home promises it is there; 5 Dec 2026)
      function endSignup() { try { persist(); saveSt(); } catch (_) {} try { const c = planCards(); if (c.length) planToTasks(c); } catch (_) {} try { if (opts.onDone) opts.onDone(); } catch (_) {} }
      function tree2(g, p, a, Q) {
        // bug #12: one question per thing — a twin already in the list (or answered) is not asked again
        const TWIN = {'work.where': 'pref.place', 'pref.place': 'work.where', 'hands.physical': 'pref.physical', 'pref.physical': 'hands.physical'};
        const add = q => { if (!q || Q.some(x => x.id === q.id)) return; const tw = TWIN[q.id]; if (tw && (Q.some(x => x.id === tw) || tw in a)) return; if (q.id === 'pref.do' && fieldOf(a) && fieldOf(a) !== 'unsure') return; Q.push(q); };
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
          add(q3('study.travel', 'How far are you willing to travel to a course or work?', 'כמה רחוק אפשר לנסוע לקורס או לעבודה?', 'Courses run in specific cities; this keeps the list close to you.', 'קורסים נפתחים בערים מסוימות; ככה הרשימה תישאר קרוב אליך.', [['Up to 30 minutes', 'עד חצי שעה', '30'], ['Up to an hour', 'עד שעה', '60'], ['Doesn\'t matter / can move', 'לא משנה, אפשר גם לעבור', 'any']]));
          add(q3('study.pay', 'How much are you willing to put into training?', 'כמה מוכן/ה להשקיע בהכשרה?', 'Many courses are funded for discharged soldiers, some with a small self-payment.', 'הרבה קורסים ממומנים למשוחררים, חלקם עם השתתפות עצמית קטנה.', [['Only free / fully funded', 'רק בחינם או במימון מלא', 'free'], ['A small self-payment is fine', 'השתתפות עצמית קטנה זה בסדר', 'small'], ['I can invest in it', 'אפשר להשקיע בזה', 'invest']]));
        }
        if (g === 'study') {
          add(q3('study.speed', 'How soon should studying lead to work?', 'כמה מהר הלימודים צריכים להוביל לעבודה?', 'A short course can get you working within months; a degree takes years and opens other doors.', 'קורס קצר יכול להביא לעבודה תוך חודשים; תואר לוקח שנים ופותח דלתות אחרות.', [['As soon as possible', 'כמה שיותר מהר', 'short'], ['Within about a year', 'תוך שנה בערך', 'year'], ['A long track is fine', 'מסלול ארוך זה בסדר', 'long']]));
          add(q3('study.time', 'When is it easier for you to study?', 'מתי נוח לך ללמוד?', '', '', [['Daytime', 'ביום', 'day'], ['Evenings', 'בערב', 'evening'], ['Online, from home', 'אונליין מהבית', 'online'], ['Doesn\'t matter', 'לא משנה', 'any']]));
          if (a['study.type'] === 'degree') {
            add(q3('study.english', 'How is your English?', 'איך האנגלית שלך?', 'Degrees need an English level (Amirnet or the psychometric). There are funded preparation courses.', 'לתואר צריך רמת אנגלית (אמירנט או פסיכומטרי). יש קורסי הכנה במימון.', [['Good', 'טובה', 'good'], ['Medium', 'בינונית', 'mid'], ['Weak', 'חלשה', 'weak']]));
            add(q3('degree.where', 'Where would you like to study?', 'איפה בא לך ללמוד?', '', '', [['A university', 'אוניברסיטה', 'uni'], ['A college', 'מכללה', 'college'], ['Close to home', 'קרוב לבית', 'near'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
            add(q3('degree.housing', 'Will you need housing near your studies?', 'יש צורך במגורים ליד הלימודים?', 'Some scholarships include housing or help with rent.', 'יש מלגות שכוללות מגורים או עזרה בשכר דירה.', [['Yes', 'כן', 'yes'], ['No', 'לא', 'no']]));
          }
          if (a['study.type'] === 'practical') add(q3('practical.field', 'Practical engineering — which area?', 'הנדסאי — באיזה תחום?', '', '', [['Electricity / electronics', 'חשמל / אלקטרוניקה', 'elec'], ['Mechanics', 'מכונות', 'mech'], ['Software', 'תוכנה', 'soft'], ['Architecture / construction', 'אדריכלות / בניין', 'arch'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
          // ---- the studies branch, deeper (owner, 3 Dec 2026: "make the studies questionnaire exact, in every branch") ----
          if (a['study.type'] === 'degree') {
            add(q3('degree.area', 'Which faculty is closest to you?', 'איזו פקולטה הכי קרובה אליך?', 'Each faculty has its own admission requirements; this aims the requirements and the scholarships at you.', 'לכל פקולטה דרישות קבלה משלה; זה מכוון אליך את הדרישות ואת המלגות.', [['Engineering / computing', 'הנדסה / מחשבים', 'eng'], ['Exact sciences', 'מדעים מדויקים', 'exact'], ['Life sciences / health', 'מדעי החיים / בריאות', 'life'], ['Social sciences / psychology', 'מדעי החברה / פסיכולוגיה', 'social'], ['Business / economics / law', 'עסקים / כלכלה / משפטים', 'biz'], ['Humanities / education / arts', 'רוח / חינוך / אמנויות', 'hum']]));
            if (['eng', 'exact'].includes(a['degree.area'])) add(q3('degree.math', 'How many maths units in your bagrut?', 'כמה יחידות מתמטיקה יש לך בבגרות?', 'Engineering and the sciences usually ask for a high maths level; a pre-academic preparatory course (mechina) can complete it.', 'הנדסה ומדעים מבקשים בדרך כלל רמת מתמטיקה גבוהה; מכינה קדם-אקדמית יכולה להשלים אותה.', [['5 units', '5 יחידות', '5'], ['4 units', '4 יחידות', '4'], ['3 units', '3 יחידות', '3'], ['None / not sure', 'אין / לא בטוח/ה', 'none']]));
            if (a['degree.area'] === 'life') add(q3('degree.sci', 'Biology or chemistry in your bagrut?', 'יש לך ביולוגיה או כימיה בבגרות?', 'Some health and life-science programmes ask for them; others accept a preparatory course instead.', 'חלק מהמסלולים בבריאות ובמדעי החיים מבקשים אותם; אחרים מקבלים במקומם מכינה.', [['Yes, at 5 units', 'כן, ב-5 יחידות', '5'], ['Yes, fewer units', 'כן, בפחות יחידות', 'some'], ['No', 'לא', 'no']]));
            if (a['study.bagrut'] && a['study.bagrut'] !== 'full') add(q3('degree.mechina', 'A pre-academic preparatory course (mechina) before the degree?', 'מכינה קדם-אקדמית לפני התואר?', 'A mechina completes bagrut subjects, and at some institutions leads straight into the degree.', 'מכינה משלימה מקצועות בגרות, ובחלק מהמוסדות מובילה ישר לתואר.', [['Yes, makes sense', 'כן, נשמע נכון', 'yes'], ['I\'d rather sit the exams myself', 'מעדיף/ה להשלים בחינות לבד', 'self'], ['Tell me more first', 'קודם לשמוע עוד', 'more']]));
            if (a['study.psy'] === 'planning') add(q3('psy.prep', 'How would you prepare for the psychometric?', 'איך תתכונן/י לפסיכומטרי?', 'A preparation course can be paid from the personal deposit.', 'אפשר לממן קורס הכנה מהפיקדון האישי.', [['A prep course', 'קורס הכנה', 'course'], ['On my own', 'לבד', 'self'], ['A private tutor', 'מורה פרטי', 'tutor'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
            add(q3('degree.mode', 'Full-time studies or alongside work?', 'לימודים מלאים או לצד עבודה?', 'Many colleges run evening and part-time tracks; they take longer.', 'בהרבה מכללות יש מסלולי ערב ולימודים חלקיים; הם לוקחים יותר זמן.', [['Full time', 'לימודים מלאים', 'full'], ['With a job on the side', 'עם עבודה בצד', 'side'], ['Evenings, I work full time', 'בערב, אני עובד/ת במשרה מלאה', 'evening']]));
            add(q3('degree.start', 'When would you like to start?', 'מתי בא לך להתחיל?', 'Most degrees open in October; some colleges also open a spring semester.', 'רוב התארים נפתחים באוקטובר; יש מכללות שפותחות גם סמסטר אביב.', [['This coming October', 'באוקטובר הקרוב', 'next'], ['The October after', 'באוקטובר שאחריו', 'later'], ['Not sure yet', 'עוד לא יודע/ת', 'unsure']]));
          }
          if (a['study.type'] === 'practical') {
            add(q3('practical.mode', 'Day or evening track?', 'מסלול יום או ערב?', '', '', [['Day', 'יום', 'day'], ['Evening', 'ערב', 'evening'], ['Doesn\'t matter', 'לא משנה', 'any']]));
            add(q3('practical.after', 'After the diploma — straight to work or on to a degree?', 'אחרי התעודה — ישר לעבודה או להמשיך לתואר?', 'Some colleges count technician studies towards an engineering degree.', 'יש מכללות שמכירות בלימודי ההנדסאי בדרך לתואר בהנדסה.', [['Straight to work', 'ישר לעבודה', 'work'], ['On to a degree', 'להמשיך לתואר', 'degree'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
          }
          if (a['study.type'] === 'course') {
            add(q3('course.length', 'How long a course suits you?', 'כמה זמן קורס מתאים לך?', '', '', [['Up to a month', 'עד חודש', 'month'], ['A few months', 'כמה חודשים', 'months'], ['Up to a year', 'עד שנה', 'year']]));
            add(q3('course.cert', 'Does an official certificate at the end matter to you?', 'חשובה לך תעודה רשמית בסוף?', 'Courses recognised by the Ministry of Labour end with a certificate employers know.', 'קורסים שמוכרים על ידי משרד העבודה מסתיימים בתעודה שמעסיקים מכירים.', [['Yes', 'כן', 'yes'], ['The skills matter more', 'חשוב לי יותר הידע', 'skills'], ['Not sure', 'עוד לא יודע/ת', 'unsure']]));
          }
          if (['degree', 'practical', 'course'].includes(a['study.type'])) {
            add(q3('study.army', 'Did you do courses in the army?', 'עשית קורסים בצבא?', 'Some institutions recognise some army courses for credits or exemptions; it is worth asking the institution.', 'חלק מהמוסדות מכירים בחלק מהקורסים הצבאיים לנקודות זכות או לפטור; שווה לשאול את המוסד.', [['Yes, professional ones', 'כן, מקצועיים', 'yes'], ['Only basic ones', 'רק בסיסיים', 'basic'], ['No', 'לא', 'no']]));
            add(q3('study.support', 'Will you need study or exam accommodations?', 'תצטרך/י התאמות בלימודים או בבחינות?', 'Institutions have student support centres; with an assessment you can get accommodations.', 'במוסדות יש מרכזי תמיכה לסטודנטים; עם אבחון אפשר לקבל התאמות.', [['Yes', 'כן', 'yes'], ['Maybe', 'אולי', 'maybe'], ['No', 'לא', 'no']]));
          }
        }
        if (g === 'job') {
          add(q3('job.priority', 'What matters most in your next job?', 'מה הכי חשוב לך בעבודה הבאה?', 'It sorts the suggestions: the same field has jobs that pay more, jobs that teach more and jobs that are steadier.', 'זה ממיין את ההצעות: באותו תחום יש עבודות שמשלמות יותר, כאלה שמלמדות יותר וכאלה יציבות יותר.', [['Pay', 'שכר', 'pay'], ['Stability', 'יציבות', 'stable'], ['Learning and growth', 'ללמוד ולהתקדם', 'grow'], ['Meaning', 'משמעות', 'meaning'], ['Flexibility', 'גמישות', 'flex']]));
          add(q3('job.start', 'When do you want to start working?', 'מתי בא לך להתחיל לעבוד?', '', '', [['Right away', 'מיד', 'now'], ['Within a month or two', 'תוך חודש-חודשיים', 'soon'], ['After a break or a trip', 'אחרי הפסקה או טיול', 'later']]));
          add(q3('job.preferred', 'Did you know some jobs count as "preferred work" and earn a grant?', 'ידעת שיש עבודות שנחשבות "עבודה מועדפת" ומזכות במענק?', 'Six months of preferred work within two years of discharge earn a grant; the plan shows which jobs count.', 'שישה חודשי עבודה מועדפת בתוך שנתיים מהשחרור מזכים במענק; התוכנית מראה אילו עבודות נחשבות.', [['Yes, I\'m interested', 'כן, מעניין אותי', 'yes'], ['Tell me more', 'ספרו לי עוד', 'more'], ['Not for me', 'לא בשבילי', 'no']]));
          add(q3('job.hours', 'Full time, part time or shifts?', 'משרה מלאה, חלקית או משמרות?', '', '', [['Full time', 'מלאה', 'full'], ['Part time', 'חלקית', 'part'], ['Shifts', 'משמרות', 'shifts'], ['Doesn\'t matter', 'לא משנה', 'any']]));
          add(q3('job.cv', 'Do you have a CV?', 'יש לך קורות חיים?', 'The CV builder turns your service into civilian language.', 'בונה קורות החיים מתרגם את השירות לשפה אזרחית.', [['Yes, ready', 'כן, מוכנים', 'ready'], ['An old one', 'ישנים', 'old'], ['No', 'אין', 'none']]));
          if (a['job.cv']) add(q3('job.interview', 'How do you feel about job interviews?', 'איך את/ה עם ראיונות עבודה?', 'You can practise out loud in the app and get feedback.', 'אפשר לתרגל באפליקציה בקול ולקבל משוב.', [['Confident', 'בטוח/ה בעצמי', 'ok'], ['So-so', 'ככה ככה', 'mid'], ['Stressed', 'מלחיץ אותי', 'stress']]));
          add(q3('job.search', 'Where have you looked so far?', 'איפה חיפשת עד עכשיו?', '', '', [['Not yet', 'עוד לא', 'none'], ['Job sites', 'אתרי דרושים', 'sites'], ['Through people I know', 'דרך מכרים', 'network'], ['The employment service', 'שירות התעסוקה', 'es']]));
          add(q3('job.salary', 'Do you know what pay to ask for?', 'יודע/ת כמה שכר לבקש?', '', '', [['Yes', 'כן', 'yes'], ['Roughly', 'בערך', 'some'], ['No idea', 'אין לי מושג', 'no']]));
          if (!(p && p.now && p.now.taxForm101)) add(q3('job.101', 'Heard of form 101 and the extra tax points for discharged soldiers?', 'שמעת על טופס 101 ועל נקודות הזיכוי למשוחררים?', 'Form 101 is filled in at work; it is how you get the tax discount.', 'טופס 101 ממלאים בעבודה, וכך מקבלים את ההנחה במס.', [['Yes, handled', 'כן, טיפלתי', 'yes'], ['Heard, not handled', 'שמעתי, לא טיפלתי', 'heard'], ['No', 'לא', 'no']]));
        }
        if (g === 'fast_money') {
          add(q3('fm.far', 'Would you work far from home for it?', 'מוכן/ה לעבוד רחוק מהבית בשביל זה?', 'Grant-earning work is in specific sectors and places, sometimes far away.', 'עבודה שמזכה במענק היא בענפים ובמקומות מסוימים, לפעמים רחוק.', [['Yes', 'כן', 'yes'], ['Only near home', 'רק קרוב לבית', 'near']]));
          add(q3('fm.check', 'Before starting, will you check the job is approved?', 'לפני שמתחילים: מה עם הבדיקה שהעבודה מאושרת?', 'The grant is paid only for work in a sector and place approved as preferred work, so check first.', 'המענק מגיע רק על עבודה בענף ובמקום שמאושרים כעבודה מועדפת, אז כדאי לבדוק לפני.', [['I\'ll check', 'אבדוק', 'yes'], ['Already checked', 'כבר בדקתי', 'done']]));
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
        const n = (p.needs && p.needs.selected) || [], G = st.goals, out = ['life_near']; // the next half year, for everyone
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
      // a category tree (owner, 3 Dec 2026): from the studies page only the studies tree, from the work page only the work tree
      const ONLY = opts.only ? [].concat(opts.only) : null;
      // who doesn't know yet: after the direction questions, every main tree is explored too, the one they lean to first
      // (studies and work: their questions explore — a trip or a business tree assumes the person already wants one)
      const UNSURE_TREES = ['study', 'job'];
      const branchKeys = () => {
        if (ONLY) return ONLY.slice();
        const base = st.goals.concat(lifeKeys());
        if (!unsureMode()) return base;
        const lean = {work: 'job', study: 'study'}[(st.answers || {})['unsure.lean']];
        return base.concat((lean ? [lean] : []).concat(UNSURE_TREES).filter((g, i, a) => a.indexOf(g) === i && !base.includes(g)));
      };
      // the order inside a branch: most telling first, so a small budget still asks the questions that matter
      const QPRI = {'pref.do': 2.2, 'pref.place': 4.6, 'pref.physical': 7.4, 'pref.schedule': 11.4, 'job.dir': 1, 'job.field': 2, 'job.explore': 2.5, 'job.sub': 3, 'job.cv': 4, 'job.need': 5, 'job.search': 6, 'job.reserve': 6.5, 'job.exp': 7, 'job.interview': 8, 'job.101': 9, 'job.train': 10, 'job.hours': 11, 'job.salary': 12,
        'study.type': 1, 'study.course': 1.5, 'study.field': 2, 'study.sub': 3, 'study.bagrut': 3.5, 'study.complete': 4, 'hands.physical': 4.2, 'hands.precision': 4.4, 'hands.license': 4.6, 'tech.base': 4.2, 'tech.math': 4.5,
        'study.speed': 5, 'work.where': 5.3, 'study.pay': 5.6, 'study.travel': 6.2, 'study.when': 6, 'study.fund': 7, 'study.english': 7.5, 'study.psy': 8, 'study.psy_prep': 8.5, 'study.reserve': 8.8, 'study.time': 9, 'hands.self': 9.5, 'study.sure': 10, 'study.work': 11, 'practical.field': 4, 'degree.where': 12, 'degree.housing': 13};
      const IDKISH = v => v === 'idk' || v === 'unsure' || v === 'none' || v === 'no' || v === 'what' || v === 'didnt';
      // personal length (owner, 3 Dec 2026): no fixed number of questions. Each answer opens what follows from it;
      // a branch stops as soon as its picture is clear, and goes on while the answers are still "don't know".
      // One person gets 17 questions, another 23 — it depends only on what they answer.
      const UNCLEAR = v => v === 'idk' || v === 'unsure' || v === 'not_sure' || v === 'what' || v === 'didnt' || v === 'dunno';
      function branchAnswers(g) { return Object.keys(st.answers || {}).filter(id => (st.qGoal || {})[id] === g); }
      function lastKids(g, p) {
        const mine = branchAnswers(g), last = mine[mine.length - 1]; if (!last) return [];
        let d = {}; try { d = TCProfile.derived() || {}; } catch (_) {}
        return (kidsOf(last, st.answers[last]) || []).concat(p ? profKids(last, st.answers[last], p, d) : []);
      }
      function understood(g) {
        const mine = branchAnswers(g);
        const minQ = ONLY && ONLY.includes(g) ? ((g === 'study' || g === 'job') ? 13 : 8) : (g === 'unsure' && unsureMode()) ? 10 : /^life_/.test(g) ? 1 : 3;
        if (mine.length < minQ) return false;
        // the last two answers here were clear, and the last one opened nothing new → enough is known about this
        if (mine.slice(-2).some(id => UNCLEAR(st.answers[id]))) return false;
        const kids = lastKids(g, prof());
        return !kids.some(id => !(id in st.answers));
      }
      function branchBudget(g, a) {
        const BASE = {study: 6, job: 6, fast_money: 3, big_trip: 4, business: 4, driving: 3, own_place: 5, bagrut_psy: 4, marriage: 3, money_order: 4, rest: 3, unsure: 4,
          life_near: 1, life_job: 2, life_money: 2, life_housing: 2, life_rights: 1, life_reserve: 2, life_lone: 2, life_oleh: 2, life_lonely: 2, life_mood: 1};
        let b = BASE[g] || 3;
        if (ONLY && ONLY.includes(g)) b += (g === 'study' || g === 'job') ? 18 : 10;   // a category tree goes deep in its own branch (studies and work: a few minutes more, owner 3 Dec 2026)
        if (unsureMode()) { if (g === 'unsure') b = 18; else if (g === 'life_near') b = 6; else b += 3; }
        b += opened(g, a).length; // every question an answer opened is asked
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
        // the general life questions support the goals; they never become the main course (owner, 3 Dec 2026: "a bit too long")
        if (/^life_/.test(g)) b = Math.min(b, unsureMode() ? 6 : 4);
        // shorter (owner, 3 Dec 2026: "you ask too much"): the big questionnaire shares its length between the goals;
        // the deep, single-topic trees stay on the studies and work pages for whoever wants more
        if (!ONLY && !/^life_/.test(g) && !(g === 'unsure' && unsureMode())) { const ng = (st.goals || []).filter(x => x !== 'rest').length; b = Math.min(b, ng <= 1 ? 14 : ng === 2 ? 9 : 6); }
        return Math.max(1, b);
      }
      function lifeQuestions(k, p, a) {
        const Q = [], add = q => { if (q && !Q.some(x => x.id === q.id)) Q.push(q); };
        const living = p && p.living && p.living.type;
        if (k === 'life_near') add(FOLLOW_DEF['near.half']);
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
          if (!living) add(q3('lh.now', 'Where do you live right now?', 'איפה המגורים שלך עכשיו?', '', '', [['With my parents', 'אצל ההורים', 'parents'], ['Renting', 'בשכירות', 'rent'], ['A soldiers\' home', 'בבית חיילים', 'home'], ['No stable place', 'אין לי מקום קבוע', 'none']]));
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
        if (k === 'life_mood') add(FOLLOW_DEF['lmo.help']); // owner: a low mood is not a crisis — ask what helps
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
        // v6 (Dec 2026): what the person enjoys, where, how physical and when — the same tags every profession, course,
        // employer and volunteering place carries, so those pages sort by the person's own answers
        if (g === 'job' || g === 'study' || g === 'unsure' || g === 'business' || g === 'fast_money') {
          add({id: 'pref.do', q: tr('What kind of work do you enjoy most?', 'איזה סוג עבודה הכי כיף לך?'), hint: tr('Professions, courses and employers will be sorted by it.', 'לפי זה נסדר בשבילך מקצועות, קורסים ומעסיקים.'),
            opts: [[tr('With my hands', 'עבודה עם הידיים'), 'hands'], [tr('Computers and technology', 'מחשבים וטכנולוגיה'), 'tech'], [tr('With people', 'עם אנשים'), 'people'], [tr('Creating and designing', 'ליצור ולעצב'), 'creative'],
              [tr('Business and sales', 'עסקים ומכירות'), 'business'], [tr('Security and safety', 'ביטחון ואבטחה'), 'safety'], [tr('Outdoors', 'בחוץ, בשטח'), 'outdoors'], [tr('Precise, detailed work', 'עבודה מדויקת ומפורטת'), 'precision'], [tr('Not sure yet', 'עוד לא יודע/ת'), 'idk']]});
          add({id: 'pref.place', q: tr('Where would you rather work?', 'איפה הכי נוח לך לעבוד?'), hint: tr('A building site, an office, a lab or workshop, with people, or from home.', 'אתר עבודה, משרד, מעבדה או סדנה, מול אנשים, או מהבית.'),
            opts: [[tr('On site / in the field', 'באתר עבודה או בשטח'), 'site'], [tr('In an office', 'במשרד'), 'office'], [tr('Lab or workshop', 'מעבדה או סדנה'), 'lab'], [tr('With people (shop, clinic, class)', 'מול אנשים (חנות, מרפאה, כיתה)'), 'people'], [tr('From home', 'מהבית'), 'home'], [tr('Doesn\'t matter', 'לא משנה לי'), 'any']]});
          add({id: 'pref.physical', q: tr('How physical can the work be?', 'כמה פיזית העבודה יכולה להיות?'), hint: tr('So we don\'t suggest something your body won\'t enjoy.', 'כדי לא להציע משהו שהגוף לא ייהנה ממנו.'),
            opts: [[tr('Not physical', 'לא פיזית'), 'low'], [tr('A bit', 'קצת'), 'medium'], [tr('Very physical is fine', 'גם פיזית מאוד זה בסדר'), 'high']]});
          add({id: 'pref.schedule', q: tr('When can you study or work?', 'מתי נוח לך ללמוד או לעבוד?'), hint: tr('Courses run in the day, in the evening or online.', 'יש קורסים בבוקר, בערב או אונליין.'),
            opts: [[tr('Daytime', 'בבוקר'), 'day'], [tr('Evenings', 'בערב'), 'evening'], [tr('Online', 'אונליין'), 'online'], [tr('Flexible', 'גמיש'), 'flexible']]});
        }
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
        'study.type': {q: ['What kind of studies interests you?', 'איזה סוג לימודים מעניין אותך?'], hint: ['A degree takes 3–4 years, practical engineer about 2, a professional course a few months.', 'תואר לוקח 3–4 שנים, הנדסאי שנתיים, קורס מקצועי כמה חודשים.'],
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
      // the start is short (owner, 2 Dec 2026: "the questions at the start are too long"): a first round of
      // FIRST_ROUND questions leads to the plan; the rest of the big tree is one tap away ("refine my plan")
      const FIRST_ROUND = 10;
      // the short first round is for people who already know where they're going; who doesn't know gets the whole tree
      // the fit questionnaire is the whole tree again (owner, 3 Dec 2026): the short part is the 12 sign-up questions
      const ONLY_BASE = Object.keys(st.answers || {}).length;
      const capNow = () => ONLY ? ONLY_BASE + 24 : (unsureMode() ? GD_CAP : 32);
      const GD_CAP = 38;   // a big tree (owner, Dec 2026) — only relevant branches open, and "enough" ends it any time   // deeper than before; the person can stop any time with "show me the plan"
      // the same question can sit in two branches; it is asked once and its answer counts for both (owner: "no duplicates")
      const seenAns = qq => { const T = st.qText || {}; for (const id in T) if (T[id] === qq.q && id !== qq.id && (id in st.answers)) return st.answers[id]; return undefined; };
      // answers the sign-up already gives: taken from the profile, never asked (owner, 3 Dec 2026)
      const KNOWN = {'grant.when': () => { try { const m = der().monthsSinceDischarge; return m == null ? undefined : (m < 2 ? 'recent' : 'late'); } catch (_) { return undefined; } }};
      const fresh = (g, qq) => {
        if (qq.id in st.answers) return false;
        const kv = KNOWN[qq.id] ? KNOWN[qq.id]() : undefined;
        if (kv !== undefined) { st.answers[qq.id] = kv; st.qGoal = st.qGoal || {}; st.qGoal[qq.id] = g; st.qText[qq.id] = qq.q; return false; }
        const v = seenAns(qq); if (v === undefined) return true;
        st.answers[qq.id] = (qq.opts || []).some(o => o[1] === v) ? v : '__dup'; st.qGoal = st.qGoal || {}; st.qGoal[qq.id] = g; st.qText[qq.id] = qq.q;
        return false;
      };
      function nextQ() {
        const p = prof();
        if (!st.status) return {id: 'status', q: tr('Where are you right now?', 'איפה זה עומד עכשיו?'), opts: [[tr('Before discharge', 'לפני שחרור'), 'pre'], [tr('Discharged recently', 'השתחררתי לאחרונה'), 'recent'], [tr('Discharged a while ago', 'השתחררתי מזמן'), 'past'], [tr('In the reserves', 'במילואים'), 'reserve']]};
        if (!ONLY && (!st.goals.length || st.editingGoals)) return {id: 'goals', multi: true, q: tr('What do you want to do? Pick as many as you like.', 'מה בא לך לעשות? אפשר לבחור כמה שתרצה.'), opts: GOAL_OPTS};
        // keep it tailored but never overwhelming: cap the goal-deepening questions
        // (onboarding already asked 12). The most relevant branches, for the chosen
        // goals in order, come first; after the cap we move to the plan.
        const DEEP_CAP = capNow();
        if (!st.skipToPlan && Object.keys(st.answers).length < DEEP_CAP) {
          // fair rotation: the goal asked least so far goes next (ties → the order the person picked),
          // so with several goals each one gets its most important questions within the budget.
          const by = st.askedBy || {};
          // a branch keeps going while its last answer opened a question: answer → the question it leads to
          if (st.lastGoal && !st.tired && branchKeys().includes(st.lastGoal)) {
            const g = st.lastGoal, kids = lastKids(g, p);
            const nq = kids.length ? questionsFor(g, p, st.answers).find(qq => kids.includes(qq.id) && fresh(g, qq)) : null;
            if (nq && (by[g] || 0) < branchBudget(g, st.answers)) return Object.assign({goal: g}, nq);
          }
          let best = null;
          branchKeys().forEach((g, idx) => {
            // many "don't know"s end a branch — except finding a direction for someone who doesn't know yet: its questions
            // ("if you had to lean", "what gives you energy", "try something short") are built for exactly that
            if (st.tired && !(g === 'unsure' && unsureMode())) return;
            const n = by[g] || 0;
            if (n >= branchBudget(g, st.answers)) return;
            if (understood(g)) return;
            const nq = questionsFor(g, p, st.answers).find(qq => fresh(g, qq));
            if (!nq) return;
            // who doesn't know yet: the direction questions come first (the first 8), then the rest in turn
            const lead = g === 'unsure' && unsureMode() && n < 8 ? -1 : n;
            if (!best || lead < best.n || (lead === best.n && idx < best.idx)) best = {g, q: nq, n: lead, idx};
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
        st.qText = st.qText || {}; if (q.q) st.qText[q.id] = q.q; // the same question in other words is never asked again
        if (q.goal) { st.askedBy = st.askedBy || {}; st.askedBy[q.goal] = (st.askedBy[q.goal] || 0) + 1; st.qGoal = st.qGoal || {}; st.qGoal[q.id] = q.goal; }
        st.lastGoal = q.goal || ''; // tree branches: the answer's own follow-up comes next
        // one small goal for the week (rest.one / near.step) + when → it goes into My tasks with that date
        if (q.id === 'near.when' || q.id === 'near.stepWhen') { try {
          const pick = (id, src) => { const v0 = st.answers[id]; if (!v0) return ''; const o = (src || []).find(x => x[1] === v0); return o ? o[0] : ''; };
          const label = q.id === 'near.when' ? pick('rest.one', FOLLOW_DEF['rest.one'].opts) : pick('near.step', stepQ(st.answers).opts);
          st.goalsSaved = st.goalsSaved || [];
          if (label && st.goalsSaved.indexOf(label) < 0) { st.goalsSaved.push(label); const d = new Date(); d.setDate(d.getDate() + (v === 'today' ? 0 : v === 'tomorrow' ? 1 : Math.max(1, 6 - d.getDay())));
            saveAction(label, tr('Your small goal for this week, from the guidance', 'המטרה הקטנה שלך לשבוע הזה, מההכוונה'), localYMD(d)); }
        } catch (_) {} }
        // three "don't know" in a row: enough for now — no point pressing on (adaptive stop rule)
        st.idkRun = v === 'idk' ? (st.idkRun || 0) + 1 : 0;
        // who doesn't know yet is not stopped for saying "don't know": the "why" questions are how a direction is found (the budget still ends it)
        if (st.idkRun >= 3 && !unsureMode()) st.tired = true;
        st.note = reflectionFor(q.id, v);
        st.animNext = true;
        paint();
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
          set('goals.setAt', localYMD());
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
        // —— the v6 databases (Dec 2026): professions, degrees, employers, business, the trip, mentoring ——
        if (g === 'study') { goPage(1.7, 'briefcase', 'professions', tr('Professions and the courses that lead there', 'מקצועות והקורסים שמובילים אליהם'), tr('Pay, what the work is, sorted by what you told us', 'שכר, איך נראית העבודה, לפי מה שסיפרת'), O);
          if (a['study.type'] === 'degree' || a['degree.where']) goPage(2.3, 'cap', 'degrees', tr('Degrees and institutions', 'תארים ומוסדות'), tr('Every recognised program in your field', 'כל התוכניות המוכרות בתחום שלך'), O); }
        if (g === 'job') { goPage(1.8, 'briefcase', 'professions', tr('Which job pays what', 'איזו עבודה משלמת כמה'), tr('Professions with pay and the way in', 'מקצועות עם שכר ודרך הכניסה'), O);
          goPage(2.7, 'users', 'employers', tr('Employers and preferred work', 'מעסיקים ועבודה מועדפת'), tr('Who hires, approved places near you', 'מי מגייס, מקומות מאושרים קרוב אליך'), O); }
        if (g === 'fast_money') goPage(2.2, 'users', 'prefwork', tr('Preferred work near you', 'עבודה מועדפת קרוב אליך'), tr('Approved places from National Insurance', 'מקומות מאושרים מביטוח לאומי'), O);
        if (g === 'business') goPage(1.9, 'footsteps', 'entrepreneurship', tr('Starting a business', 'לפתוח עסק'), tr('Courses, accelerators, loans, licences', 'קורסים, מאיצים, הלוואות, רישוי'), O);
        if (g === 'big_trip') goPage(1.9, 'letter', 'bigtrip', tr('Before the big trip', 'לפני הטיול הגדול'), tr('Money, documents, health — official sources', 'כסף, מסמכים, בריאות — ממקורות רשמיים'), O);
        if (g === 'own_place') goPage(2.4, 'house', 'costliving', tr('What rent costs', 'כמה עולה שכר דירה'), tr('Average rent where you live (CBS)', 'שכר דירה ממוצע אצלך (למ"ס)'), O);
        if (g === 'unsure' || g === 'rest' || g === 'life_lonely') goPage(2.5, 'users', 'mentoring', tr('Someone to walk it with', 'מישהו שילווה אותך'), tr('Youth centres, mentors, volunteering', 'מרכזי צעירים, מנטורים, התנדבות'), O);
        // —— tree branches (2 Dec 2026): what a branch answer opens in the plan ——
        // every answer leads somewhere (owner, 2 Dec 2026: "I mark things that aren't relevant to anything")
        if (a['fm.check'] === 'yes') goPage(1.6, 'signpost', 'prefwork', tr('Check the place is approved', 'לבדוק שהמקום מאושר'), tr('Approved places and sectors from National Insurance', 'מקומות וענפים מאושרים מביטוח לאומי'), O);
        if (a['near.partner'] === 'yes' || a['near.partner'] === 'onway') goPage(2.6, 'letter', 'bigtrip', tr('Planning the trip together', 'לתכנן את הטיול יחד'), tr('Budget, documents and dates to agree on', 'תקציב, מסמכים ותאריכים לתאם'), O);
        if (a['near.partner'] === 'solo') goPage(2.6, 'letter', 'bigtrip', tr('Travelling alone, safely', 'לטייל לבד, בבטחה'), tr('Insurance, documents and who to call abroad', 'ביטוח, מסמכים ולמי פונים בחו"ל'), O);
        if (a['p.minority'] === 'near') goPage(2.2, 'users', 'employers', tr('Employers near home', 'מעסיקים קרוב לבית'), tr('Sorted by your area', 'לפי האזור שלך'), O);
        if (a['rest.length'] === 'months' || a['rest.length'] === 'unsure') goPage(2.4, 'signpost', 'deadlines', tr('What not to miss while you rest', 'מה לא לפספס בזמן המנוחה'), tr('Deadlines that keep running', 'מועדים שממשיכים לרוץ'), O);
        if (a['rest.lines'] === 'yes') goPage(1.5, 'users', 'distress', tr('Support lines, within reach', 'קווי תמיכה בהישג יד'), tr('Free and discreet', 'חינמיים ודיסקרטיים'), O);
        if (a['psy.no'] === 'yes' || a['comp.pref']) goPage(2.1, 'signpost', 'studypaths', tr('Study paths that fit you', 'מסלולי לימוד שמתאימים לך'), tr('Including paths without the psychometric', 'כולל מסלולים בלי פסיכומטרי'), O);
        if (a['cv.help'] === 'yes') goPage(1.4, 'pen', 'cv', tr('Your CV, now', 'קורות החיים, עכשיו'), tr('Built from your service', 'נבנים מהשירות שלך'), O);
        if (a['search.start'] === 'employers' || a['need.stable'] === 'big') goPage(2.0, 'users', 'employers', tr('Employers hiring now', 'מעסיקים שמגייסים'), tr('From the app database', 'מהמאגר באפליקציה'), O);
        if (a['fm.learn'] === 'yes' || a['fm.months']) goPage(1.7, 'users', 'prefwork', tr('Preferred work: approved places', 'עבודה מועדפת: מקומות מאושרים'), tr('From National Insurance', 'מביטוח לאומי'), O);
        if (a['fund.plan'] === 'yes' || a['trip.budget'] === 'no' || a['lm.track'] === 'no') goPage(1.9, 'calc', 'budgetplan', tr('Plan the money', 'לתכנן את הכסף'), tr('A simple monthly budget', 'תקציב חודשי פשוט'), O);
        if (a['fund.sch']) goPage(1.8, 'award', 'scholarships', tr('Scholarships that fit', 'מלגות שמתאימות'), tr('Sorted by your answers', 'מסודרות לפי התשובות שלך'), O);
        if (a['exp.quiz']) goPage(1.6, 'compass', 'fieldquiz', tr('Which field fits me', 'איזה תחום מתאים לי'), tr('A short quiz', 'שאלון קצר'), O);
        if (a['exp.talk'] === 'youth' || a['biz.mentor'] === 'mentor') goPage(2.2, 'users', 'mentoring', tr('Someone to walk it with', 'מישהו שילווה אותך'), tr('Youth centres and mentors', 'מרכזי צעירים ומנטורים'), O);
        if (a['rest.must'] === 'yes') goPage(0.9, 'calendar', 'deadlines', tr('What not to miss right now', 'מה חשוב לא לפספס עכשיו'), tr('Only what has a date for you', 'רק מה שיש לו תאריך אצלך'), O);
        if (a['dk.talk'] === 'youth' || a['dk.talk'] === 'mentor' || a['lmo.help'] === 'talk') goPage(2.0, 'users', 'mentoring', tr('Someone to walk it with', 'מישהו שילווה אותך'), tr('Youth centres and mentors', 'מרכזי צעירים ומנטורים'), O);
        if (a['dk.info'] === 'pay' || a['dk.read'] === 'jobs' || a['dk.self']) goPage(2.1, 'briefcase', 'professions', tr('Jobs that match what you said', 'מקצועות שמתאימים למה שסיפרת'), tr('With pay and the way in', 'עם שכר ודרך הכניסה'), O);
        if (a['study.trial'] === 'open' || a['study.trial'] === 'course') goPage(2.25, 'signpost', 'studypaths', tr('Try before you commit', 'לנסות לפני שמתחייבים'), tr('Study paths and where to try them', 'מסלולי לימוד ואיפה אפשר להתנסות'), O);
        if (a['feel.money'] === 'month') goPage(1.4, 'wallet', 'budgetplan', tr('A month that adds up', 'חודש שמסתדר'), tr('The budget planner', 'מתכנן התקציב'), O);
        if (a['feel.money'] === 'rights' || a['feel.rights'] === 'what' || a['feel.rights'] === 'where') goPage(1.45, 'wallet', 'matches', tr('What you are entitled to', 'מה מגיע לך'), tr('By your details, with where to ask', 'לפי הפרטים שלך, ואיפה מבקשים'), O);
        if (a['feel.rights'] === 'dates') goPage(1.46, 'calendar', 'deadlines', tr('The dates that matter to you', 'המועדים שחשובים לך'), tr('Only what has a date for you', 'רק מה שיש לו תאריך אצלך'), O);
        if (a['feel.lonely'] === 'people') goPage(2.05, 'users', 'volunteering', tr('Places to meet people', 'מקומות לפגוש אנשים'), tr('Volunteering and groups', 'התנדבות וקבוצות'), O);
        if (a['dk.read'] === 'studies' || a['dk.future'] === 'degree') goPage(2.3, 'signpost', 'studypaths', tr('Study paths', 'מסלולי לימוד'), tr('Admission and options', 'תנאי קבלה ואפשרויות'), O);
        if (a['dk.read'] === 'rights' || a['lr.help'] || a['near.settle'] === 'rights') goPage(1.5, 'wallet', 'matches', tr('What you are entitled to', 'מה מגיע לך'), tr('By your details', 'לפי הפרטים שלך'), O);
        if (a['dk.short'] === 'yes' || a['ly.meet'] === 'vol') goPage(2.2, 'heart', 'volunteering', tr('A short try-out', 'ניסיון קצר'), tr('Volunteering to try a field', 'התנדבות כדי לנסות תחום'), O);
        if (a['near.half'] === 'trip' || a['near.step'] === 'budget') goPage(2.0, 'calc', 'budgetplan', tr('Plan the money', 'לתכנן את הכסף'), tr('A simple budget', 'תקציב פשוט'), O);
        if (a['lh.urgent'] === 'yes') goPage(0.5, 'phone', 'contacts', tr('Who to call today', 'למי לפנות היום'), tr('Housing help near you', 'עזרה בדיור קרוב אליך'), O);
        if (a['p.wounded.help'] === 'yes') goPage(1.2, 'shield', 'matches', tr('Help built for an injury', 'עזרה שמותאמת לפציעה'), tr('Recognition and adjustments', 'הכרה והתאמות'), O);
        if (a['p.combat.work'] === 'security' || a['p.periph'] === 'yes') goPage(2.0, 'briefcase', 'employers', tr('Employers near you', 'מעסיקים קרוב אליך'), tr('From the app database', 'מהמאגר באפליקציה'), O);
        if (a['exp.try'] === 'vol') goPage(2.4, 'heart', 'volunteering', tr('Volunteering that fits', 'התנדבות שמתאימה'), tr('A way to try a field', 'דרך לנסות תחום'), O);
        // —— the big tree (Dec 2026) ——
        if (g === 'study') {
          if (a['study.speed'] === 'short' || a['unsure.try'] === 'course' || a['hands.license'] === 'quick') goPage(1.6, 'award', 'courses', tr('Short funded courses', 'קורסים קצרים במימון'), tr('The courses that fit you, from the catalog', 'הקורסים שמתאימים לך, מתוך המאגר'), O);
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
        if (g === 'business' && a['biz.course'] === 'want') goPage(2, 'award', 'entrepreneurship', tr('Entrepreneurship courses', 'קורסי יזמות'), tr('Courses, loans and licences', 'קורסים, הלוואות ורישוי'), O);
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
        if (g === 'life_mood' && a['lmo.help'] === 'talk') page(2.2, 'users', 'mentoring', tr('Someone to talk to', 'מישהו לדבר איתו'), tr('Youth centres and mentors', 'מרכזי צעירים ומנטורים'), O);
        if (g === 'study' || g === 'bagrut_psy') {
          // the field is already known from the answers: no second questionnaire about it (owner, 3 Dec 2026)
          if (!(a['study.field'] && !/^(idk|unsure|none|not_sure)$/.test(a['study.field']))) page(2, 'compass', 'fieldquiz', tr('Which field fits me', 'איזה תחום מתאים לי'), (a['study.bagrut'] === 'none' || a['study.bagrut'] === 'partial') ? tr('Includes mechina / completion routes', 'כולל מכינה והשלמות') : tr('Degree directions from your strengths', 'כיווני תואר לפי החוזקות שלך'), tr('Start', 'להתחיל'));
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
        if (g === 'unsure' && a['unsure.likes']) C.forEach(c => { if (c.page === 'fieldquiz') { c.prio = 1.9; c.desc = tr('Starts from what you enjoy', 'מתחילים ממה שכיף לך לעשות'); } });
        return C;
      }

      /* "What you have for this goal": the benefits, scholarships and lines that fit THIS person for each goal —
         from TCBenefits (fit first, by relevance), narrowed by the field and the deeper answers. Nothing invented. */
      const GOAL_HEAD = {study: ['For your studies', 'בשביל הלימודים'], bagrut_psy: ['For bagrut and the psychometric', 'בשביל הבגרות והפסיכומטרי'], job: ['For work', 'בשביל העבודה'],
        fast_money: ['For grant-earning work', 'בשביל עבודה שמזכה במענק'], life_job: ['For finding work', 'בשביל למצוא עבודה'], life_money: ['For money pressure', 'בשביל הלחץ בכסף'], life_housing: ['For housing', 'בשביל הדיור'],
        life_rights: ['For your rights', 'בשביל הזכויות'], life_reserve: ['For reserve duty', 'בשביל המילואים'], life_lone: ['For lone soldiers', 'בשביל חיילים בודדים'], life_oleh: ['For settling in', 'בשביל ההתאקלמות'], life_lonely: ['So you are not alone', 'כדי לא להיות לבד'], life_mood: ['For how you feel', 'בשביל ההרגשה'], big_trip: ['For the trip', 'בשביל הטיול'], business: ['For the business', 'בשביל העסק'], driving: ['For the licence', 'בשביל הרישיון'],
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
          const sub = L(x.reason || x.item.reason) || (why.length ? why[0] + '.' : L(x.item.desc));
          return h('button', {type: 'button', class: 'gd-match', 'data-id': x.item.id, onclick: () => { if (x.item.tool && PAGES[x.item.tool]) showPage(x.item.tool); else { window.__v6Focus = x.item.id; showPage('matches'); } }},
            h('span', {class: 'gd-match-txt'}, h('b', {}, L(x.item.title)), sub ? h('small', {}, sub.length > 110 ? sub.slice(0, 108).replace(/\s+\S*$/, '') + '…' : sub) : null),
            h('span', {class: 'gd-match-go', 'aria-hidden': 'true'}, he() ? '‹' : '›'));
        });
        // scholarships for study goals; free, confidential lines for "rest" when the person said it's heavy
        const extra = [];
        if (g === 'study' || g === 'bagrut_psy') {
          const sf = SCH().filter(s => s.elig).map(s => ({s, ev: EV(s)})).filter(x => x.ev && x.ev.status === 'fit')
            .filter(x => !field || field === 'unsure' || !(x.s.tags && x.s.tags.fields && x.s.tags.fields.length) || x.s.tags.fields.includes(field)).sort((x, y) => y.ev.score - x.ev.score);
          if (sf.length) extra.push(h('button', {type: 'button', class: 'gd-match gd-match-sch', onclick: () => showPage('scholarships')},
            h('span', {class: 'gd-match-txt'}, h('b', {}, tr(sf.length + ' scholarships fit you', sf.length + ' מלגות מתאימות לך')), h('small', {}, sf.slice(0, 2).map(x => x.s.name).join(' · '))),
            h('span', {class: 'gd-match-go', 'aria-hidden': 'true'}, he() ? '‹' : '›')));
        }
        // owner (2 Dec 2026): resting or feeling overwhelmed is not a crisis — no hotlines here; people to talk to instead
        if (g === 'rest' && a['rest.someone'] === 'no') {
          const lines = CONTACTS.filter(c => c.group !== 'emergency' && c.tel && (c.needs || []).includes('lonely') && !(c.needs || []).includes('crisis')).slice(0, 2);
          lines.forEach(c => extra.push(h('a', {class: 'gd-match', href: window.TCSupport ? window.TCSupport.href(c.tel) : 'tel:' + c.tel, 'data-no-track': ''}, h('span', {class: 'gd-match-txt'}, h('b', {}, c.name), h('small', {}, h('bdi', {dir: 'ltr'}, c.tel), c.note ? ' · ' + c.note : '')), h('span', {class: 'gd-match-go', 'aria-hidden': 'true'}, '☎'))));
        }
        if (!rows.length && !extra.length) return null;
        const more = m.fits.length + m.check.length - rows.length;
        return h('section', {class: 'gd-goal-matches'},
          h('h4', {}, icon(GOAL_ICON[g] || 'compass', 'gd-about-ico'), tr((GOAL_HEAD[g] || ['For this goal'])[0], (GOAL_HEAD[g] || ['', 'בשביל המטרה הזאת'])[1])),
          h('div', {class: 'gd-match-list'}, ...extra.concat(rows)),
          more > 0 && PAGES.matches ? btn(tr('All ' + (rows.length + more) + ' for this goal', 'לכל ה-' + (rows.length + more) + ' בשביל המטרה הזאת') + (he() ? ' ‹' : ' ›'), () => { P.bnCat = 'goal:' + g; store(); showPage('matches'); }, 'plus-btn gd-match-more') : null);
      }

      function headerBits() {
        const d = der(), p = prof(), bits = [];
        if (st.status) bits.push({pre: tr('before discharge', 'לפני שחרור'), recent: tr('recently discharged', gword('משוחרר לאחרונה', 'משוחררת לאחרונה', 'השתחררות לאחרונה')), past: tr('discharged', gword('משוחרר', 'משוחררת', 'אחרי שחרור')), reserve: tr('in the reserves', 'במילואים')}[st.status]);
        const svc = p && {combat: tr('combat', gword('לוחם', 'לוחמת', 'שירות קרבי')), support: tr('combat support', gword('תומך לחימה', 'תומכת לחימה', 'תומך לחימה')), other: tr('general', 'כללי')}[p.service.type]; // bug #8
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
          h('p', {class: 'plus-muted gd-save-note'}, tr('The steps below will wait for you on the home screen, under My tasks, with a box to tick each one.', 'הצעדים למטה יחכו לך במסך הבית, ברשימת המשימות שלי, עם סימון לכל אחד.')),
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
      // after the first round: are there more questions in the big tree for these goals?
      function moreToAsk() {
        if (st.deep) return false;
        const keep = {deep: st.deep, skip: st.skipToPlan};
        let q = null; try { st.deep = true; st.skipToPlan = false; q = nextQ(); } catch (_) {} finally { st.deep = keep.deep; st.skipToPlan = keep.skip; }
        return !!(q && ['status', 'goals', 'timeline', 'periphery', 'lone'].indexOf(q.id) < 0);
      }
      function finish() {
        // a category questionnaire that reached its end is done, and its topic joins the person's goals, so My Path and
        // Home show what was just filled (owner, 5 Dec 2026: "I fill something and nothing shows it")
        if (ONLY && !opts.headless) {
          try {
            P.catDone = P.catDone && typeof P.catDone === 'object' ? P.catDone : {};
            ONLY.forEach(c => {
              const pre = c === 'study' ? /^(study|deg|degree|psy|course|pract|fund)\./ : /^(job|tech|pref|need|fm)\./;
              const real = Object.keys(st.answers).filter(k => pre.test(k) && !/^(idk|unsure|none|not_sure)$/.test(String(st.answers[k])));
              if (!P.catDone[c]) P.catDone[c] = localYMD();
              if (real.length >= 2 && !st.goals.includes(c)) st.goals = st.goals.concat(c);
            });
            store();
          } catch (_) {}
        }
        persist();
        // the questionnaire builds the personal path and opens it (owner, 3 Dec 2026): right after the last answer,
        // or after the answers changed; opening the questionnaire again later simply shows its results
        try {
          const sig = JSON.stringify([st.goals, st.answers]);
          if (st.builtSig !== sig) {
            st.builtSig = sig; saveSt();
            if (window.MomentumGoalSync) window.MomentumGoalSync.sync(true, true);
            const made = window.TCPath ? window.TCPath.list().length : 0;
            if (made && PAGES.path) { setTimeout(() => { showPage('path'); toast(tr('Your personal path is ready ✓', 'המסלול האישי שלך מוכן ✓')); }, 80); }
          }
        } catch (_) {}
        const p = prof(), a = st.answers, bits = headerBits();
        const cards = planCards(), seen = {}; cards.forEach(c => { seen[c.page || c.href] = c; });
        // the steps are kept as "My tasks" without needing the save button: leaving from here (or to My Path) loses nothing
        if (!opts.headless) { try { if (cards.length) planToTasks(cards); } catch (_) {} }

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
          if (st.lone === 'yes') who.push(tr('a lone soldier', gword('חייל בודד', 'חיילת בודדה', 'שירות כחייל בודד')));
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
          (() => { const shownIds = new Set(); const secs = st.goals.concat(lifeKeys()).filter(g => GOAL_HEAD[g]).slice(0, 6).map(g => {
              const sec = goalMatches(g, a); if (!sec) return null;
              sec.querySelectorAll('.gd-match[data-id]').forEach(r => { if (shownIds.has(r.dataset.id)) r.remove(); else shownIds.add(r.dataset.id); });
              return sec.querySelector('.gd-match') ? sec : null; }).filter(Boolean); return secs.length ? h('div', {class: 'gd-matches'}, h('h3', {class: 'gd-steps-h'}, tr('What you have for each goal', 'מה יש לך בשביל כל מטרה')), ...secs) : null; })(),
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
            moreToAsk() ? btn(tr('Refine my plan — a few more questions', 'לדייק את התוכנית — עוד כמה שאלות'), () => { st.deep = true; st.skipToPlan = false; st.animNext = true; paint(); }, 'plus-btn') : null,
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
        const cont = btn(tr('Continue', 'להמשיך'), () => { st.goals = chosen.slice(); st.editingGoals = false; st.animNext = true; try { if (window.TCProfile) window.TCProfile.set('goals.selected', st.goals.slice()); } catch (_) {} paint(); }, 'plus-btn primary gd-cont');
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
        if (p.groups.lone) facts.push(tr('a lone soldier', gword('חייל בודד', 'חיילת בודדה', 'שירות כחייל בודד')));
        if (!facts.length) return tr('A few minutes: questions that follow your answers and I\'ll point you to exactly what fits you. On-device only.', 'כמה דקות: שאלות שמתפתחות לפי התשובות שלך ואני אכוון אותך בדיוק למה שמתאים לך. הכול במכשיר בלבד.');
        return (firstName ? firstName + ', ' : '') + tr('I already know you\'re ', gword('אני כבר יודע שאתה ', 'אני כבר יודע שאת ', 'כבר ידוע לי: ')) + facts.join(', ') + tr('. A few more and I\'ll tailor everything to you.', '. עוד כמה שאלות ואתאים לך הכול אישית.');
      }
      const paint = () => {
        const before = box.getAttribute('data-shown');
        paintNow();
        // what is on screen now: the question's words, or the result
        const qEl = box.querySelector('.gd-q'), now = qEl ? 'q:' + qEl.textContent : 'end:' + (box.firstElementChild ? box.firstElementChild.className : '');
        box.setAttribute('data-shown', now);
        if (before != null && before !== now) { try { requestAnimationFrame(() => showFromTop(box, !qEl)); } catch (_) {} }
      };
      const paintNow = () => {
        saveSt();
        if (st.viewPlans) return plansView();
        const q = clarify(nextQ());
        if (!q) { try { if (!opts.headless && !ONLY && !P.guidedDone) { P.guidedDone = true; store(); } } catch (_) {} return signup ? endSignup() : finish(); }
        if (q.multi) return paintMulti(q);
        const answered = (st.status ? 1 : 0) + Object.keys(st.answers).length + (st.periphery ? 1 : 0) + (st.lone ? 1 : 0);
        // honest progress: answered vs. answered + what's still ahead + the current one.
        let remaining = 0; const pp = prof();
        if (!st.tired) branchKeys().forEach(g => { const left = Math.max(0, branchBudget(g, st.answers) - ((st.askedBy || {})[g] || 0)); remaining += Math.min(left, questionsFor(g, pp, st.answers).filter(qq => !(qq.id in st.answers)).length); });
        remaining = st.skipToPlan ? 0 : Math.min(remaining, Math.max(0, capNow() - Object.keys(st.answers).length)); // same budget as nextQ's DEEP_CAP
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
            // bug #12: every answer can open a branch, so a total would jump; the number only rises and the bar shows the way
            h('span', {class: 'gd-step'}, tr('Question ' + qNum, 'שאלה ' + qNum) + (remaining <= 1 ? tr(' · the last one', ' · השאלה האחרונה') : remaining === 2 ? tr(' · one more after this', ' · עוד אחת אחריה') : '')),
            (() => { const sp = h('span', {style: '--p:' + ((st.lastPct != null ? st.lastPct : Math.max(6, pct)) / 100)}); const to = Math.max(6, pct); st.lastPct = to; requestAnimationFrame(() => requestAnimationFrame(() => sp.style.setProperty('--p', to / 100))); return h('div', {class: 'gd-prog', 'aria-hidden': 'true'}, sp); })()) : null,
          answered === 0 ? h('p', {class: 'gd-opener'}, opener()) : null,
          // the feedback line keeps its place even when empty, so the card doesn't jump (brief P2-14)
          answered > 0 ? h('p', {class: 'gd-reflect' + (st.note ? '' : ' is-empty'), 'aria-hidden': st.note ? null : 'true'}, icon('check', 'gd-reflect-ico'), h('span', {}, st.note || '\u00a0')) : null,
          q.goal ? h('p', {class: 'gd-about'}, icon(GOAL_ICON[q.goal] || 'compass', 'gd-about-ico'), h('span', {}, goalTopic(q.goal))) : null,
          h('h2', {class: 'gd-q'}, q.q),
          q.hint ? h('p', {class: 'gd-hint'}, q.hint) : null,
          h('div', {class: 'gd-opts'}, withIdk(q).map(([label, v]) => h('button', {type: 'button', class: 'gd-opt' + (v === 'idk' ? ' gd-opt-idk' : ''), onclick: e => {
              // "something else" (the next half year): a few words in the person's own language, kept on this phone only
              if (v === 'other' && q.id === 'near.half') { const wrap = e.currentTarget.closest('.gd-opts'); const ta = h('input', {type: 'text', class: 'plus-input gd-other', maxlength: '80', dir: 'auto', placeholder: tr('In a few words…', 'בכמה מילים…'), 'aria-label': tr('Something else', 'משהו אחר')});
                wrap.replaceChildren(ta, h('div', {class: 'plus-row'}, btn(tr('Continue', 'להמשיך'), () => { const t = ta.value.trim().slice(0, 80); if (t) st.answers['near.half.text'] = t; answer(q, 'other'); }, 'plus-btn primary')));
                try { ta.focus({preventScroll: true}); } catch (_) {} return; }
              answer(q, v); }},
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
      if (opts.headless) { try { if (!(st.goals.length || Object.keys(st.answers).length)) return []; const c = planCards(); if (opts.saveTasks && c.length) planToTasks(c); return c; } catch (_) { return []; } }
      // the phone's Back (and the bar's back arrow) inside the questionnaire goes to the previous question, like the
      // "Previous question" link, instead of leaving it (owner, 5 Dec 2026: "so he can go back")
      if (!signup) { try { const hookId = ONLY ? (ONLY.includes('study') ? 'guidedstudy' : 'guidedwork') : 'guided'; window.__mpBackHooks = window.__mpBackHooks || {};
        window.__mpBackHooks[hookId] = () => { const b = box.isConnected && box.querySelector('.gd-q') && box.querySelector('.gd-prev'); if (!b) return false; b.click(); return true; }; } catch (_) {} }
      paint(); wrap.append(box); return wrap;
    }

    /* Lost direction — a warm, guiding hub for "I have no idea what to do" */
    function lostDirection() {
      const n = (KB && KB.data && KB.data.emotional_support && KB.data.emotional_support.normalization) || '';
      const talkSeed = tr('I honestly have no direction after discharge — I don\'t know what I want to do. Ask me a few questions, get to know me, and help me find something that could fit.', gword('האמת שאין לי כיוון אחרי השחרור — אני לא יודע מה בא לי לעשות. תשאל אותי כמה שאלות, תכיר אותי, ותעזור לי למצוא משהו שיכול להתאים לי.', 'האמת שאין לי כיוון אחרי השחרור — אני לא יודעת מה בא לי לעשות. תשאל אותי כמה שאלות, תכיר אותי, ותעזור לי למצוא משהו שיכול להתאים לי.', 'האמת שאין לי כיוון אחרי השחרור — אני לא יודע/ת מה בא לי לעשות. תשאל אותי כמה שאלות, תכיר אותי, ותעזור לי למצוא משהו שיכול להתאים לי.'));
      // what the person already did on the way (the field questionnaire, confirmed strengths)
      let quizName = ''; try { const pr = window.MomentumProfile && window.MomentumProfile.read(); const tg = pr && pr.quiz && pr.quiz.tags && pr.quiz.tags[0]; if (tg && FIELDS[tg]) quizName = FIELDS[tg][0]; } catch (_) {}
      let skillsN = 0; try { const J = window.MomentumJourney && window.MomentumJourney.read(); skillsN = J ? (J.skills || []).filter(x => x.confirmed).length : 0; } catch (_) {}
      /* a compass of four ways to start (owner, 3 Dec 2026): talk, discover, try, choose.
         Tapping a way turns the needle to it and opens it below. */
      const PATHS = [
        P.infoOnly ? null : {k: 'talk', ang: 0, ico: 'chat', word: tr('Talk', 'לדבר'), title: tr('Talk it through', 'לדבר על זה'), desc: tr('The Companion asks, listens, and helps you find a direction. No forms.', 'המלווה שואל, מקשיב ועוזר לך למצוא כיוון. בלי טפסים.'),
          acts: [[tr('Start a conversation', 'להתחיל שיחה'), () => openTopic('support', talkSeed), true]]},
        {k: 'discover', ang: 90, ico: 'star', word: tr('Discover', 'לגלות'), title: tr('See your strengths', 'לגלות את החוזקות'), desc: tr('Turn what you did in service into civilian strengths and directions.', 'להפוך את מה שעשית בשירות לחוזקות וכיוונים אזרחיים.'),
          done: skillsN ? tr(skillsN + ' strengths confirmed so far', 'אישרת עד עכשיו ' + skillsN + ' כישורים') : '', acts: [[tr('Strengths questionnaire', 'שאלון הכישורים'), () => { location.href = './skills-business.html?lang=' + (he() ? 'he' : 'en'); }, true]]},
        {k: 'try', ang: 180, ico: 'briefcase', word: tr('Try', 'לנסות'), title: tr('Try something for a week', 'לנסות משהו לשבוע'), desc: tr('A job, a short course or volunteering. Trying is how most people find out. It is allowed to change.', 'עבודה, קורס קצר או התנדבות. ככה רוב האנשים מגלים מה מתאים להם. מותר לשנות.'),
          acts: [PAGES.prefwork ? [tr('Preferred work', 'עבודה מועדפת'), () => showPage('prefwork')] : null, PAGES.courses ? [tr('Short courses', 'קורסים קצרים'), () => showPage('courses')] : null, PAGES.volunteering ? [tr('Volunteering', 'התנדבות'), () => showPage('volunteering')] : null].filter(Boolean)},
        {k: 'choose', ang: 270, ico: 'compass', word: tr('Choose', 'לבחור'), title: tr('Find a field that fits', 'למצוא תחום שמתאים'), desc: tr('A short questionnaire that points to realistic directions, with how long each takes.', 'שאלון קצר שמכוון לכיוונים ריאליים, עם כמה זמן כל אחד לוקח.'),
          done: quizName ? tr('Your questionnaire pointed to: ' + quizName, 'בשאלון יצא לך: ' + quizName) : '', acts: [[quizName ? tr('Open the questionnaire', 'לפתוח את השאלון') : tr('Which field fits me?', 'איזה תחום מתאים לי?'), () => showPage('fieldquiz'), true]]}
      ].filter(Boolean);
      const startK = PATHS.some(x => x.k === P.lostPath) ? P.lostPath : (quizName ? 'try' : PATHS[0].k);
      let cur = (PATHS.find(x => x.k === startK) || PATHS[0]).ang;
      // the dial: ticks every 10°, a longer one at each way, and a needle that settles like a real compass
      const ticks = Array.from({length: 36}, (_, i) => { const a = i * 10 * Math.PI / 180, big = i % 9 === 0, r1 = big ? 78 : 84, r2 = 91;
        return '<line x1="' + (100 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (100 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (100 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (100 - r2 * Math.cos(a)).toFixed(1) + '" class="' + (big ? 'ld-tk is-big' : 'ld-tk') + '"/>'; }).join('');
      const dial = h('div', {class: 'ld-dial', 'aria-hidden': 'true'});
      dial.innerHTML = '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" class="ld-face"/>' + ticks + '<circle cx="100" cy="100" r="66" class="ld-ring"/>' +
        '<g class="ld-needle"><path d="M100 30 L111 100 L100 106 L89 100 Z" class="ld-n-on"/><path d="M100 170 L111 100 L100 94 L89 100 Z" class="ld-n-off"/></g><circle cx="100" cy="100" r="6.5" class="ld-hub"/></svg>';
      const needle = dial.querySelector('.ld-needle');
      const turnTo = ang => { let d = ((ang - cur) % 360 + 540) % 360 - 180; cur += d; needle.style.transform = 'rotate(' + cur + 'deg)'; };
      const card = h('section', {class: 'ld-path', 'aria-live': 'polite'});
      const ways = h('div', {class: 'ld-ways', role: 'group', 'aria-label': tr('Ways to start', 'דרכים להתחיל')});
      const paintCard = k => { const x = PATHS.find(y => y.k === k) || PATHS[0];
        card.replaceChildren(h('div', {class: 'ld-path-h'}, h('span', {class: 'ld-path-ico', 'aria-hidden': 'true'}, icon(x.ico)), h('div', {}, h('small', {}, x.word), h('h3', {}, x.title))),
          h('p', {class: 'ld-path-desc'}, x.desc), x.done ? h('p', {class: 'ld-path-done'}, icon('check'), x.done) : null,
          h('div', {class: 'ld-path-acts'}, ...x.acts.map(([label, go, main]) => h('button', {type: 'button', class: main ? 'plus-btn primary' : 'mp-act', onclick: go}, label))));
        card.classList.remove('is-in'); void card.offsetWidth; card.classList.add('is-in'); };
      PATHS.forEach(x => ways.append(h('button', {type: 'button', class: 'ld-way ld-at-' + x.ang + (x.k === startK ? ' on' : '') + (x.done ? ' is-done' : ''), 'aria-pressed': String(x.k === startK), onclick: e => {
        ways.querySelectorAll('.ld-way').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }); e.currentTarget.classList.add('on'); e.currentTarget.setAttribute('aria-pressed', 'true');
        P.lostPath = x.k; try { store(); } catch (_) {} turnTo(x.ang); paintCard(x.k); }}, h('span', {class: 'ld-way-ico', 'aria-hidden': 'true'}, icon(x.ico)), h('span', {}, x.word))));
      // the first moment: the needle swings in and settles on the first way
      const reduce = document.documentElement.getAttribute('data-motion') === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      needle.style.transform = 'rotate(' + (reduce ? cur : cur - 70) + 'deg)';
      if (!reduce) setTimeout(() => { needle.classList.add('is-live'); needle.style.transform = 'rotate(' + cur + 'deg)'; }, 120); else needle.classList.add('is-live');
      paintCard(startK);
      const S2 = [
        tr('Today: sleep, eat and get outside for 20 minutes. That counts.', 'היום: לישון, לאכול ולצאת החוצה ל-20 דקות. זה נחשב.'),
        tr('Write 3 things you liked doing — in service or before.', 'לכתוב 3 דברים שאהבת לעשות — בשירות או לפני.'),
        tr('Try one thing for a week (a job, a course, volunteering). It is allowed to change.', 'לנסות דבר אחד לשבוע (עבודה, קורס, התנדבות). מותר לשנות.')
      ];
      // owner (2 Dec 2026): no direction is not an emergency, so this page has no crisis line; "Talk to a person" leads to the contacts page
      return h('div', {class: 'ld'},
        h('div', {class: 'ld-head'}, h('h2', {}, tr('No direction yet? That\'s completely normal.', 'אין עדיין כיוון? זה לגמרי נורמלי.')),
          h('p', {}, n || tr('Most people leave the army without a clear plan. You don\'t have to decide your whole life — just take the next small step. Pick whichever way feels easiest.', 'רוב האנשים משתחררים בלי תוכנית ברורה. לא צריך להחליט על כל החיים, רק לעשות את הצעד הקטן הבא. אפשר לבחור את הדרך שהכי קלה לך עכשיו.'))),
        h('div', {class: 'ld-compass'}, dial, ways),
        card,
        h('section', {class: 'ld-small'}, h('h3', {}, tr('If even that feels like a lot', 'ואם גם זה נשמע הרבה')),
          h('ol', {class: 'ld-steps'}, S2.map((x, i) => h('li', {}, h('span', {class: 'ld-step-n', 'aria-hidden': 'true'}, String(i + 1)), h('span', {class: 'ld-step-t'}, x),
            h('button', {type: 'button', class: 'mp-act', 'aria-label': tr('Save as a step: ', 'לשמור כצעד: ') + x, onclick: () => saveAction(x, tr('Small steps', 'צעדים קטנים'))}, tr('Save', 'לשמור'))))),
          h('div', {class: 'ld-links'}, btn(tr('Discharge guide', 'מדריך השחרור'), () => showPage('guide'), 'plus-link'),
            P.infoOnly ? null : btn(tr('Talk to a person', 'לדבר עם אדם'), () => showPage('contacts'), 'plus-link'))));
    }

    /* Monthly summary + calm badges */
    function summary() {
      const TODO = myTodo();
      const J = (() => { try { return window.MomentumJourney ? window.MomentumJourney.read() : null; } catch (_) { return null; } })();
      const now = new Date(), ym = now.toISOString().slice(0, 7);
      // My Path steps finished count in the month too, on the day they were finished (5 Dec 2026)
      const pathDone = (() => { try { return (window.TCPath ? window.TCPath.list() : []).flatMap(p => (p.milestones || []).filter(m => m.done && m.doneAt).map(m => ({status: 'done', updatedAt: m.doneAt, title: m.title}))); } catch (_) { return []; } })();
      const acts = (J ? J.actions || [] : []).concat(pathDone);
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
      /* the month at a glance (3 Dec 2026): every day of this month, coloured by how you marked feeling on the home screen
         (the same colours as there), with a mark on days a step was done. Tap a day to see it. On this device only. */
      const MOOD = {1: ['#F2A7A3', tr('Very hard', 'קשה מאוד')], 2: ['#F3A877', tr('Hard', 'קשה')], 3: ['#F2CB63', tr('So-so', 'ככה')], 4: ['#B6D98A', tr('Good', 'טוב')], 5: ['#62B26F', tr('Great', 'מצוין')]};
      const y = now.getFullYear(), mo = now.getMonth(), daysIn = new Date(y, mo + 1, 0).getDate(), lead = new Date(y, mo, 1).getDay(), todayD = now.getDate();
      const key = d => ym + '-' + String(d).padStart(2, '0');
      const moodOf = {}; moods.forEach(m => { moodOf[String(m.d).slice(0, 10)] = m; });
      const stepsOf = {}; acts.filter(a => a.status === 'done').forEach(a => { const k = String(a.updatedAt || a.dueDate || '').slice(0, 10); if (k.startsWith(ym)) (stepsOf[k] = stepsOf[k] || []).push(a); });
      const monthName = now.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {month: 'long', year: 'numeric'});
      const dayBox = h('div', {class: 'mo-day', 'aria-live': 'polite'});
      const showDay = d => { const k = key(d), m = moodOf[k], st = stepsOf[k] || [];
        dayBox.replaceChildren(h('strong', {}, new Date(y, mo, d).toLocaleDateString(he() ? 'he-IL' : 'en-GB', {weekday: 'long', day: 'numeric', month: 'long'})),
          m ? h('span', {class: 'mo-day-mood'}, h('i', {style: 'background:' + MOOD[m.v][0]}), MOOD[m.v][1] + (m.note ? ', ' + m.note : '')) : h('span', {class: 'mo-day-none'}, tr('No feeling marked', 'לא סומנה הרגשה')),
          st.length ? h('ul', {class: 'mo-day-steps'}, st.slice(0, 4).map(a => h('li', {}, a.title || a.text || tr('A step', 'צעד')))) : null); };
      const grid = h('div', {class: 'mo-grid', role: 'grid', 'aria-label': monthName});
      const DOW = he() ? ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      DOW.forEach(x => grid.append(h('span', {class: 'mo-dow', 'aria-hidden': 'true'}, x)));
      for (let i = 0; i < lead; i++) grid.append(h('span', {class: 'mo-pad', 'aria-hidden': 'true'}));
      let shown = 0;
      for (let d = 1; d <= daysIn; d++) { const k = key(d), m = moodOf[k], st = stepsOf[k] || [], future = d > todayD;
        const cell = h('button', {type: 'button', class: 'mo-cell' + (d === todayD ? ' is-today' : '') + (future ? ' is-future' : '') + (m ? ' has-mood' : ''), disabled: future,
          'aria-label': String(d) + (m ? ', ' + MOOD[m.v][1] : '') + (st.length ? ', ' + tr(st.length + ' step(s) done', st.length + ' צעדים הושלמו') : ''), onclick: e => { grid.querySelectorAll('.mo-cell.on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); showDay(d); }},
          m ? h('i', {class: 'mo-fill', style: 'background:' + MOOD[m.v][0] + ';--i:' + (shown++)}) : null, h('span', {class: 'mo-n'}, String(d)), st.length ? h('b', {class: 'mo-step', 'aria-hidden': 'true'}) : null);
        grid.append(cell); }
      const legend = h('div', {class: 'mo-legend', 'aria-hidden': 'true'}, ...[1, 2, 3, 4, 5].map(v => h('span', {}, h('i', {style: 'background:' + MOOD[v][0]}), MOOD[v][1])), h('span', {}, h('b', {class: 'mo-step'}), tr('Step done', 'צעד הושלם')));
      const ring = (n, total) => { const pct = total ? Math.min(1, n / total) : 0, R0 = 15, C = 2 * Math.PI * R0;
        const svg = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="' + R0 + '" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="4"/><circle class="mo-arc" cx="18" cy="18" r="' + R0 + '" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 18 18)"/></svg>';
        const sp = h('span', {class: 'mo-ring'}); sp.innerHTML = svg; return sp; };
      return h('div', {class: 'mo'},
        h('section', {class: 'mo-cal'}, h('div', {class: 'mo-cal-h'}, h('h3', {}, monthName), h('small', {}, tr(moods.length + ' day(s) marked', moods.length + ' ימים סומנו'))), grid, legend, dayBox,
          h('p', {class: 'mo-fine'}, tr('Feelings are what you marked on the home screen. Kept only on this device.', 'ההרגשה היא מה שסימנת במסך הבית. נשמר רק במכשיר הזה.'))),
        h('div', {class: 'mo-stats'},
          h('div', {class: 'mo-stat'}, h('strong', {}, String(doneMonth)), h('small', {}, tr('steps this month', 'צעדים החודש'))),
          h('div', {class: 'mo-stat'}, ring(checks, TODO.length), h('div', {}, h('strong', {}, checks + '/' + TODO.length), h('small', {}, tr('after-discharge list', 'רשימה אחרי השחרור'))))),
        h('section', {class: 'mo-badges'}, h('h3', {}, tr('Calm achievements', 'הישגים שקטים')),
          h('div', {class: 'mo-badge-grid'}, badges.map(([ok, label]) => h('span', {class: 'mo-badge' + (ok ? ' is-on' : '')}, h('span', {class: 'mo-badge-ico', 'aria-hidden': 'true'}, ok ? icon('check') : null), h('span', {class: 'mo-badge-name'}, label), h('span', {class: 'plus-sr'}, ok ? tr(', done', ', הושג') : tr(', not yet', ', עוד לא'))))),
          h('p', {class: 'mo-fine'}, tr('No pressure, progress is not a race.', 'בלי לחץ, התקדמות היא לא מרוץ.'))),
        h('div', {class: 'mp-actions'}, shareBtn(tr('My monthly summary', 'הסיכום החודשי שלי'), text),
          h('button', {type: 'button', class: 'mp-act', onclick: allToCalendar}, icon('calendar'), tr('Everything to my phone calendar', 'הכול ליומן בטלפון')),
          h('button', {type: 'button', class: 'mp-act', onclick: () => { location.href = './my-journey.html?lang=' + (he() ? 'he' : 'en') + '#overview'; }}, tr('Open My Journey', 'לפתוח את המסע שלי'))));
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
      const Dp = P.dischargeDate ? new Date(String(P.dischargeDate).slice(0, 10) + 'T12:00:00') : (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null);
      const prefClosed = Dp ? (new Date() > addMonths(Dp, 24)) : false;
      const rows = [
        [tr('Discharge grant', 'מענק שחרור'), e.grant, tr('Automatic', 'אוטומטי')],
        [tr('Personal deposit', 'פיקדון אישי'), e.deposit, tr('For approved uses', 'למטרות מאושרות')],
        [tr('Tax credit points (36 months, max)', 'נקודות זיכוי (36 חודשים, לכל היותר)'), taxMax, tr('Only if you work and ask on form 101', 'רק אם עובדים ומבקשים בטופס 101')],
        [tr('Preferred-work grant', 'מענק עבודה מועדפת'), prefClosed ? 0 : pw, prefClosed ? tr('The 24-month window has passed', 'החלון של 24 החודשים עבר') : tr('Only if you work in an approved sector, within 24 months of discharge', 'רק אם עובדים בענף מאושר, בתוך 24 חודשים מהשחרור')]
      ];
      const sure = (e.grant || 0) + (e.deposit || 0), maybe = taxMax + (prefClosed ? 0 : pw);
      // a money map (owner, 3 Dec 2026: graphs, not lists): one bar split by source — the sure money, then what working can add
      const COL = ['#2c6e56', '#4f9a7d', '#2d587f', '#b0782a'];
      const tot = rows.reduce((a0, [, v]) => a0 + (v || 0), 0) || 1;
      const segs = rows.map(([n, v], i) => h('i', {class: 'tot2-seg' + (i >= 2 ? ' is-maybe' : ''), style: '--w:' + ((v || 0) / tot * 100).toFixed(2) + '%;--c:' + COL[i], title: n}));
      const bar = h('div', {class: 'tot2-bar', role: 'img', 'aria-label': rows.map(([n, v]) => n + ' ' + (v ? money(v) : '—')).join(', ')}, ...segs);
      requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-in')));
      wrap.append(h('section', {class: 'tot2'},
        h('div', {class: 'tot2-top'},
          h('div', {}, h('small', {}, tr('Sure', 'בטוח')), h('strong', {class: 'tot2-sure'}, money(sure))),
          h('div', {}, h('small', {}, tr('More if you work', 'עוד אם עובדים')), h('strong', {class: 'tot2-maybe'}, '+ ' + money(maybe)))),
        bar,
        h('ul', {class: 'tot2-legend'}, rows.map(([n, v, c], i) => h('li', {class: i >= 2 ? 'is-maybe' : ''}, h('span', {class: 'tot2-dot', style: '--c:' + COL[i], 'aria-hidden': 'true'}),
          h('span', {class: 'tot2-name'}, h('b', {}, n), h('small', {}, c)), h('strong', {}, v ? money(v) : '—'))))));
      wrap.append(section(tr('Good to know about these sums', 'חשוב לדעת על הסכומים'),
        h('div', {class: 'plus-stats tot-old-stats', hidden: true}, h('div', {}, h('strong', {}, money(sure)), h('small', {}, tr('grant + deposit', 'מענק + פיקדון'))), h('div', {}, h('strong', {}, money(maybe)), h('small', {}, tr('possible if you work', 'אפשרי אם עובדים'))), h('div', {}, h('strong', {}, money(sure + maybe)), h('small', {}, tr('with preferred work + tax points, at most', 'כולל עבודה מועדפת ונקודות זיכוי, לכל היותר')))),
        note(tr('Plus free public transport for 12 months and an arnona exemption for 4 months. This is an estimate, not a promise — the combined total is a theoretical ceiling that few receive in full, and the "possible if you work" part depends on actually working and meeting the conditions. Exact amounts are in your personal area.', 'ובנוסף נסיעות חינם 12 חודשים ופטור מארנונה ל-4 חודשים. זו הערכה ולא הבטחה — הסכום הכולל הוא תקרה תיאורטית שרק מעטים מקבלים במלואה, והחלק "אפשרי אם עובדים" מותנה בעבודה בפועל ובעמידה בתנאים. הסכומים המדויקים באזור האישי.'))));
      // tie the money totals to the rest of the person's matched help (registry), so nothing stays hidden
      try {
        const M = window.TCBenefits ? window.TCBenefits.match() : null;
        const skip = {discharge_grant: 1, personal_deposit: 1, tax_credit_points: 1, preferred_work: 1};
        const T2 = M && window.TCBenefits.tiers ? window.TCBenefits.tiers(M) : null;
        const more = T2 ? T2.top.filter(x => !skip[x.item.id]) : [];
        const goalMore = T2 ? T2.top.filter(x => !skip[x.item.id]) : [];
        if (more.length) {
          const names = (goalMore.length ? goalMore : more).slice(0, 3).map(x => bnL(x.item.title));
          wrap.append(h('section', {class: 'plus-card tot-more'},
            h('h3', {}, tr('Beyond the money: ' + more.length + ' more benefits fit you most', 'מעבר לכסף: עוד ' + more.length + ' הטבות שהכי מתאימות לך')),
            h('p', {class: 'plus-soft'}, (goalMore.length ? tr('For your goals: ', 'למטרות שלך: ') : tr('For example: ', 'למשל: ')) + names.join(' · ')),
            PAGES.matches ? btn(tr('See all of them', 'לראות את כולן'), () => showPage('matches'), 'plus-btn primary') : null));
        }
      } catch (_) {}
      wrap.append(h('div', {class: 'plus-row'}, shareBtn(tr('What I may get after discharge', 'מה אולי מגיע לי אחרי השחרור'), () => rows.filter(([, v]) => v).map(([n, v, c]) => n + ': ' + money(v) + ' (' + c + ')').concat([tr('By the official October 2026 rates.', 'לפי התעריפים הרשמיים של אוקטובר 2026.')]).join('\n'))));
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
      // a fuller planner (owner, 3 Dec 2026: "the pages are shallow"): a countdown, the stages on a timeline with
      // their dates, what is done, the person's own context (status, deposit), and the calendar export as before
      const wrap = h('div', {class: 'psy2'});
      const today0 = new Date(), maxD = new Date(); maxD.setFullYear(maxD.getFullYear() + 2);
      const input = h('input', {type: 'date', id: 'plusPsyDate', class: 'psy2-date', value: P.psyDate || '', min: localYMD(today0), max: localYMD(maxD), 'aria-label': tr('Test date', 'תאריך המבחן')});
      const out = h('div', {'aria-live': 'polite'});
      if (!P.psyDone || typeof P.psyDone !== 'object') P.psyDone = {};
      const plan = [
        [tr('Diagnostic test and choose a course or self-study', 'מבחן אבחון ובחירת קורס או לימוד עצמי'), 1, tr('Find your starting point and how you like to learn.', 'לגלות מאיפה מתחילים ואיך נוח לך ללמוד.')],
        [tr('Basics: math formulas, vocabulary, English words', 'יסודות: נוסחאות במתמטיקה, אוצר מילים, מילים באנגלית'), 0.35, tr('A little every day beats a lot once a week.', 'קצת כל יום עדיף על הרבה פעם בשבוע.')],
        [tr('Practice by chapter, timing yourself', 'תרגול לפי פרקים, עם זמן'), 0.65, tr('Time each chapter, and note what took longest.', 'מודדים זמן לכל פרק, ורושמים מה לקח הכי הרבה.')],
        [tr('Full simulations each week and reviewing mistakes', 'סימולציות מלאות כל שבוע ולמידה מטעויות'), 0.9, tr('The review after a simulation is where the score grows.', 'החזרה על הטעויות אחרי סימולציה היא המקום שבו הציון עולה.')],
        [tr('Last week: rest, light review, logistics', 'שבוע אחרון: מנוחה, חזרה קלה, סידורים'), 1, tr('Sleep, ID card, the way to the test centre.', 'שינה, תעודת זהות, הדרך למרכז הבחינה.')]
      ];
      const fmtD = x => x.toLocaleDateString(he() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', year: 'numeric'});
      // the person's own context: what they marked in the sign-up, and the deposit that can pay for prep
      const context = () => {
        let ps = '', dep = 0; try { ps = window.TCProfile.get().education.psychometric || ''; } catch (_) {}
        try { const e0 = profileEstimate(); dep = e0 && e0.deposit ? Math.round(e0.deposit) : 0; } catch (_) {}
        const bits = [];
        if (ps === 'done') bits.push(tr('You marked the psychometric as done. Planning a retake? The same plan works.', 'סימנת שכבר עשית פסיכומטרי. מתכננים לשפר? אותה תוכנית עובדת.'));
        bits.push(tr('Psychometric prep can be paid from the deposit', 'אפשר לממן הכנה לפסיכומטרי מהפיקדון') + (dep ? tr(' (yours by your months of service: ' + money(dep) + ').', ' (שלך לפי חודשי השירות: ' + money(dep) + ').') : '.'));
        return h('div', {class: 'psy2-context'}, ...bits.map(t => h('p', {}, t)));
      };
      const paint = () => {
        out.replaceChildren();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(input.value)) {
          // no date yet: what the planner does, and a planning date to start with (the real date is chosen on the NITE site)
          const quick = [3, 4, 6].map(mo => btn(tr('In about ' + mo + ' months', 'בעוד כ-' + mo + ' חודשים'), () => { const d = new Date(); d.setMonth(d.getMonth() + mo); input.value = localYMD(d); input.dispatchEvent(new Event('change')); }, 'plus-chip'));
          out.append(h('section', {class: 'psy2-empty'},
            h('ul', {class: 'psy2-feats'}, [tr('A countdown to the test', 'ספירה לאחור עד המבחן'), tr('5 stages with real dates, from today to the test', '5 שלבים עם תאריכים אמיתיים, מהיום ועד המבחן'), tr('Everything to your calendar in one tap', 'הכול ליומן בלחיצה אחת')].map(t => h('li', {}, t))),
            h('p', {class: 'psy2-hint'}, tr('No date yet? Start from a planning date and change it once you register:', 'עוד אין תאריך? אפשר להתחיל מתאריך משוער לתכנון, ולעדכן אחרי ההרשמה:')),
            h('div', {class: 'plus-chips'}, ...quick)), context());
          return;
        }
        const [y, m, d] = input.value.split('-').map(Number); const T = new Date(y, m - 1, d);
        if (T > maxD) { out.append(note(tr('Tests are scheduled up to about two years ahead — check the year.', 'המבחנים נקבעים עד כשנתיים קדימה — כדאי לבדוק את השנה.'))); return; }
        const now = new Date();
        if (T < now) { out.append(note(tr('That date has passed. Pick your next test date — registration is on the NITE site.', 'התאריך הזה כבר עבר. אפשר לבחור את מועד המבחן הבא — ההרשמה באתר מאל"ו.'))); return; }
        const days = Math.max(0, Math.ceil((T - now) / 864e5)), weeks = Math.max(0, Math.ceil(days / 7));
        // stage dates between today and the test (first stage: the first week)
        const span = T - now;
        const byDate = (f, idx) => idx === 0 ? new Date(Math.min(now.getTime() + 7 * 864e5, T.getTime())) : idx === plan.length - 1 ? T : new Date(now.getTime() + span * f);
        const dates = plan.map(([, f], idx) => byDate(f, idx));
        const curIdx = plan.findIndex((_, i) => !P.psyDone[i]);
        const doneN = plan.filter((_, i) => P.psyDone[i]).length;
        const short = weeks < 6;
        const timeline = h('ol', {class: 'psy2-steps'}, plan.map(([t, , tip], i) => {
          const cb = h('input', {type: 'checkbox', 'aria-label': tr('Done: ', 'בוצע: ') + t});
          cb.checked = !!P.psyDone[i];
          cb.addEventListener('change', () => { if (cb.checked) P.psyDone[i] = 1; else delete P.psyDone[i]; store(); paint(); });
          return h('li', {class: 'psy2-step' + (P.psyDone[i] ? ' is-done' : '') + (i === curIdx ? ' is-now' : '')},
            h('label', {class: 'psy2-check'}, cb, h('span', {class: 'psy2-dot', 'aria-hidden': 'true'})),
            h('div', {class: 'psy2-step-body'}, h('b', {}, t), h('small', {class: 'psy2-when'}, (i === plan.length - 1 ? tr('Test day ', 'יום המבחן ') : tr('By ', 'עד ')) + fmtD(dates[i])), i === curIdx ? h('p', {class: 'psy2-tip'}, tip) : null));
        }));
        out.append(
          h('section', {class: 'psy2-hero' + (short ? ' is-short' : '')},
            h('div', {class: 'psy2-count'}, h('strong', {}, String(days)), h('span', {}, tr(days === 1 ? 'day to the test' : 'days to the test', days === 1 ? 'יום למבחן' : 'ימים למבחן'))),
            h('div', {class: 'psy2-hero-side'}, h('b', {}, tr(weeks + ' weeks', weeks + ' שבועות')), h('small', {}, fmtD(T)),
              h('div', {class: 'psy2-prog', role: 'img', 'aria-label': tr(doneN + ' of 5 stages done', doneN + ' מתוך 5 שלבים בוצעו')}, h('i', {style: 'width:' + Math.round(doneN / plan.length * 100) + '%'})),
              h('small', {}, tr(doneN + ' of 5 stages done', doneN + ' מתוך 5 שלבים בוצעו')))),
          short ? h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + tr('That\'s a short runway. Focus on full simulations and your weakest chapter — or consider the next test date.', 'זה זמן קצר. כדאי להתמקד בסימולציות מלאות ובפרק החלש, או לשקול את מועד המבחן הבא.')) : null,
          h('section', {class: 'psy2-card'}, h('h3', {}, tr('Your plan, step by step', 'התוכנית שלך, שלב אחרי שלב')), timeline,
            note(tr('Many people prepare about 2–4 months.', 'הרבה מתכוננים 2–4 חודשים.')),
            h('div', {class: 'plus-row'}, btn(tr('Plan + test date to calendar', 'התוכנית ותאריך המבחן ליומן'), () => download('momentum-psychometric.ics', 'text/calendar', ics(plan.slice(0, -1).map(([t], idx) => ({id: 'psy-' + idx, date: dates[idx], title: t, text: tr('Psychometric plan', 'תוכנית פסיכומטרי')}))
              .concat([{id: 'psy', date: T, title: tr('Psychometric test', 'מבחן פסיכומטרי'), text: tr('Good luck', 'בהצלחה')}]))), 'plus-btn primary'),
              btn(tr('Deposit planner', 'מתכנן פיקדון'), () => { P.depositGoal = 'studies'; store(); showPage('deposit'); }, 'plus-link'),
              ctx.askButton ? ctx.askButton('study', tr('Help me build a weekly study plan for the psychometric.', 'תעזור לי לבנות תוכנית לימוד שבועית לפסיכומטרי.')) : null)),
          context());
      };
      input.addEventListener('change', () => {
        P.psyDate = input.value; store();
        try { const M = window.TCProfile; if (M && input.value && M.get().education.psychometric !== 'done') M.patch({'education.psychometric': 'planning', 'education.psyMonth': input.value.slice(0, 7)}); } catch (_) {}
        paint();
      });
      put(wrap, h('section', {class: 'psy2-top'},
        h('div', {class: 'psy2-top-h'}, illu('calendar', 46), h('div', {}, h('h2', {}, tr('Psychometric planner', 'מתכנן פסיכומטרי')), h('p', {}, tr('Your test date, and a calm plan back from it.', 'תאריך המבחן שלך, ותוכנית רגועה שנבנית ממנו אחורה.')))),
        h('label', {class: 'psy2-date-wrap'}, h('span', {}, tr('Test date', 'תאריך המבחן')), input),
        ext(tr('Test dates and registration (NITE)', 'מועדים והרשמה (מאל"ו)'), 'https://www.nite.org.il/')), out);
      // my practice tests (owner, 3 Dec 2026: "upgrade the tools themselves"): each simulation's score, kept on this phone,
      // on a small chart with the change since the first one — the scale is the test's own, 200 to 800
      const simsBox = h('div');
      const paintSims = () => {
        P.psySims = Array.isArray(P.psySims) ? P.psySims.filter(x => x && x.s >= 200 && x.s <= 800).slice(-20) : [];
        const S0 = P.psySims, inp = h('input', {type: 'number', class: 'tx-input psy-sim-in', min: '200', max: '800', step: '1', inputmode: 'numeric', placeholder: '560', 'aria-label': tr('Score in a practice test (200 to 800)', 'ציון בסימולציה (200 עד 800)')});
        const add = () => { const v = Math.round(Number(inp.value)); if (!(v >= 200 && v <= 800)) { toast(tr('A score is between 200 and 800.', 'ציון הוא בין 200 ל-800.')); inp.focus(); return; } P.psySims.push({d: localYMD(new Date()), s: v}); store(); paintSims(); };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        let chart = null;
        if (S0.length >= 2) {
          const W = 320, H = 120, pad = 14, lo = Math.max(200, Math.min(...S0.map(x => x.s)) - 30), hi = Math.min(800, Math.max(...S0.map(x => x.s)) + 30);
          const X = i => pad + i * (W - 2 * pad) / (S0.length - 1), Y = v => H - pad - (v - lo) / Math.max(1, hi - lo) * (H - 2 * pad);
          const pts = S0.map((x, i) => X(i).toFixed(1) + ',' + Y(x.s).toFixed(1)).join(' ');
          chart = h('div', {class: 'psy-sim-chart', role: 'img', 'aria-label': tr('Practice scores: ', 'ציוני הסימולציות: ') + S0.map(x => x.s).join(', ')});
          chart.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><polyline points="' + pts + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
            S0.map((x, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(x.s).toFixed(1) + '" r="4.5" vector-effect="non-scaling-stroke"/>').join('') + '</svg>';
        }
        const first = S0[0], last = S0[S0.length - 1], diff = S0.length >= 2 ? last.s - first.s : 0;
        simsBox.replaceChildren(txCard(tr('My practice tests', 'הסימולציות שלי'), 'listcheck',
          S0.length ? h('div', {class: 'psy-sim-top'}, h('p', {class: 'psy-sim-last'}, h('b', {}, String(last.s)), h('span', {}, tr('last score', 'הציון האחרון'))),
            S0.length >= 2 ? h('p', {class: 'psy-sim-diff' + (diff > 0 ? ' is-up' : diff < 0 ? ' is-down' : '')}, (diff > 0 ? '+' : '') + diff + tr(' since the first', ' מאז הראשונה')) : null) : h('p', {class: 'tx-lead'}, tr('After each full practice test, write the score here and see how you move.', 'אחרי כל סימולציה מלאה כותבים כאן את הציון, ורואים איך מתקדמים.')),
          chart,
          h('div', {class: 'psy-sim-add'}, inp, btn(tr('Add the score', 'להוסיף ציון'), add, 'plus-btn primary')),
          S0.length ? h('details', {class: 'psy-sim-all'}, h('summary', {}, tr('All scores (' + S0.length + ')', 'כל הציונים (' + S0.length + ')')),
            h('ul', {}, S0.map((x, i) => h('li', {}, h('span', {}, fmtD(new Date(x.d + 'T12:00:00'))), h('b', {}, String(x.s)), h('button', {type: 'button', class: 'psy-sim-del', 'aria-label': tr('Delete the score ', 'למחוק את הציון ') + x.s, onclick: () => { P.psySims.splice(i, 1); store(); paintSims(); }}, '×'))))) : null));
      };
      paintSims();
      put(wrap, simsBox);
      paint();
      return wrap;
    }

    /* Interview practice, 3 Dec 2026: five cards, each with a way to build the answer and a speaking-time meter
       (words → about how long it takes to say, against the usual length for that question). Answers stay on this phone. */
    function interview() {
      const Qs = [tr('Tell me about yourself.', 'ספר/י לי על עצמך.'), tr('What did you do in the army, and what did you learn?', 'מה עשית בצבא ומה למדת?'), tr('Tell me about a difficult situation and how you handled it.', 'ספר/י על מצב קשה ואיך התמודדת.'),
        tr('Why this job?', 'למה העבודה הזאת?'), tr('Where do you see yourself in a year?', gword('איפה אתה רואה את עצמך בעוד שנה?', 'איפה את רואה את עצמך בעוד שנה?', 'איפה היית רוצה להיות בעוד שנה?'))];
      // how to build each answer, and the usual length in seconds (an answer of a minute or two is the common advice)
      const HOW = [
        [[tr('Now', 'עכשיו'), tr('Before', 'לפני'), tr('Next', 'הלאה')], tr('What you do now, one thing from before (service), and why this job is the next step.', 'במה עוסקים היום, דבר אחד מקודם (השירות), ולמה העבודה הזאת היא הצעד הבא.'), [60, 120]],
        [[tr('Role', 'תפקיד'), tr('Skill', 'כישור'), tr('Example', 'דוגמה')], tr('The role in plain words, the civilian skill it built, and one short example.', 'התפקיד במילים פשוטות, הכישור האזרחי שהוא בנה, ודוגמה אחת קצרה.'), [45, 90]],
        [[tr('Situation', 'מצב'), tr('Task', 'משימה'), tr('Action', 'פעולה'), tr('Result', 'תוצאה')], tr('The STAR way: what happened, what was on you, what you did, and how it ended.', 'שיטת STAR: מה קרה, מה היה עליך, מה עשית, ואיך זה נגמר.'), [60, 120]],
        [[tr('What draws me', 'מה מושך אותי'), tr('What they need', 'מה הם צריכים'), tr('The match', 'החיבור')], tr('What draws you to this work, what the employer needs, and where the two meet.', 'מה מושך אותך בעבודה, מה המעסיק צריך, ואיפה שני הדברים נפגשים.'), [30, 60]],
        [[tr('Learn', 'ללמוד'), tr('Grow', 'להתקדם'), tr('Here', 'כאן')], tr('Something realistic you want to learn, how you want to grow, and that you see it happening here.', 'משהו מציאותי שרוצים ללמוד, איך רוצים להתקדם, ושרואים את זה קורה כאן.'), [30, 60]]];
      const WPM = 120; // words a minute, about the pace of calm speech
      P.practiceAnswers = Array.isArray(P.practiceAnswers) ? P.practiceAnswers : [];
      let i = Math.min(Qs.length - 1, Math.max(0, Number(P.practiceAt) || 0)), dir = 0;
      const box = h('div', {class: 'iv-box'});
      const paint = () => {
        const [steps, how, [lo, hi]] = HOW[i], ans = P.practiceAnswers[i] || '';
        const ta = h('textarea', {class: 'plus-letter iv-ta', rows: '6', 'aria-label': tr('Your answer', 'התשובה שלך'), placeholder: steps.join(tr(' → ', ' ← '))}); ta.value = ans;
        const meterFill = h('i', {class: 'iv-fill'}), zone = h('b', {class: 'iv-zone'}), meterT = h('span', {class: 'iv-meter-t'});
        const MAXS = hi * 1.6; zone.style.insetInlineStart = (lo / MAXS * 100) + '%'; zone.style.width = ((hi - lo) / MAXS * 100) + '%';
        const meter = h('div', {class: 'iv-meter'}, h('div', {class: 'iv-track', 'aria-hidden': 'true'}, zone, meterFill), meterT);
        const paintMeter = () => { const words = (ta.value.trim().match(/\S+/g) || []).length, sec = Math.round(words / WPM * 60);
          meterFill.style.width = Math.min(100, sec / MAXS * 100) + '%'; meter.classList.toggle('is-in', sec >= lo && sec <= hi); meter.classList.toggle('is-long', sec > hi);
          meterT.textContent = !words ? tr('Usual length: about ' + lo + '–' + hi + ' seconds', 'אורך מקובל: ' + lo + '–' + hi + ' שניות')
            : tr('About ' + sec + ' seconds out loud (' + words + ' words)', sec + ' שניות בדיבור (' + words + ' מילים)') + (sec > hi ? tr(', a bit long', ', קצת ארוך') : sec >= lo ? tr(', a good length', ', אורך טוב') : ''); };
        ta.addEventListener('input', () => { P.practiceAnswers[i] = ta.value; try { store(); } catch (_) {} paintMeter(); paintDots(); });
        paintMeter();
        const dots = h('div', {class: 'iv-dots', role: 'group', 'aria-label': tr('Questions', 'שאלות')});
        const paintDots = () => dots.replaceChildren(...Qs.map((_, k) => h('button', {type: 'button', class: 'iv-dot' + (k === i ? ' on' : '') + ((P.practiceAnswers[k] || '').trim() ? ' is-done' : ''), 'aria-label': tr('Question ' + (k + 1), 'שאלה ' + (k + 1)), 'aria-current': k === i ? 'step' : null, onclick: () => go(k)}, String(k + 1))));
        paintDots();
        box.replaceChildren(h('section', {class: 'iv-card' + (dir > 0 ? ' in-next' : dir < 0 ? ' in-back' : '')},
          h('div', {class: 'iv-top'}, dots, h('span', {class: 'iv-n'}, tr('Question ' + (i + 1) + ' of ' + Qs.length, 'שאלה ' + (i + 1) + ' מתוך ' + Qs.length))),
          h('h3', {class: 'iv-q'}, Qs[i]),
          h('div', {class: 'iv-how'}, h('div', {class: 'iv-steps', 'aria-label': tr('A way to build the answer', 'דרך לבנות את התשובה')}, ...steps.map((st, k) => h('span', {class: 'iv-step'}, h('b', {}, String(k + 1)), st))), h('p', {}, how)),
          ta, meter,
          h('div', {class: 'iv-acts'},
            P.infoOnly ? null : h('button', {type: 'button', class: 'plus-btn primary', onclick: () => { const a = ta.value.trim(); if (!a) { ta.focus({preventScroll: true}); return; }
              openTopic('applications', tr('Job interview practice. Question: "', 'תרגול ראיון עבודה. השאלה: "') + Qs[i] + tr('". My answer: "', '". התשובה שלי: "') + a + tr('". Give short, kind feedback and one improved version.', '". תן משוב קצר ועדין וגרסה משופרת אחת.')); }}, tr('Get feedback', 'לקבל משוב')),
            i > 0 ? h('button', {type: 'button', class: 'mp-act', onclick: () => go(i - 1)}, tr('Previous', 'הקודמת')) : null,
            h('button', {type: 'button', class: 'mp-act is-main', onclick: () => go((i + 1) % Qs.length)}, i < Qs.length - 1 ? tr('Next question', 'השאלה הבאה') : tr('Back to the first', 'חזרה לראשונה')))));
        dir = 0;
      };
      const go = k => { dir = k > i ? 1 : k < i ? -1 : 0; i = k; P.practiceAt = i; try { store(); } catch (_) {} paint(); };
      paint();
      return h('div', {class: 'iv'},
        h('p', {class: 'iv-lead'}, tr('Answer in writing or out loud. The meter shows about how long the answer takes to say. Feedback from the Companion is sent only after your approval.', 'עונים בכתב או בקול. המד מראה בערך כמה זמן לוקח להגיד את התשובה. משוב מהמלווה נשלח רק אחרי אישור.')),
        box, h('div', {class: 'iv-foot'}, btn(tr('Interview tips', 'טיפים לראיון'), () => showPage('interview'), 'plus-link'), PAGES.interviewsim ? btn(tr('Full interview simulator', 'סימולטור ראיון מלא'), () => showPage('interviewsim'), 'plus-link') : null));
    }

    /* Everything with a date, in one calendar file for the phone (owner, 2 Dec 2026: "a calendar I can connect to my phone"):
       the personal dates after discharge, the steps of every goal in My Path and the open steps in My Journey.
       Each event keeps the same id, so importing the file again updates the dates instead of adding them twice. */
    function allToCalendar() {
      const ev = [], now = new Date(); now.setHours(0, 0, 0, 0);
      const day = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
      try {
        const D = day(P.dischargeDate) || (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? day(P.dischargeMonth + '-01') : null);
        if (D) deadlineItems(D).filter(x => x.date >= now).forEach(x => ev.push({id: 'date-' + x.id, date: x.date, title: x.title, text: x.text || '', url: x.url || ''}));
      } catch (_) {}
      try {
        const T = window.TCPath, Cp = (!he() && window.TCPathCopyEn) || window.TCPathCopy, types = (Cp && Cp.types) || [];
        (T ? T.list() : []).forEach(pa => { const lbl = (types.find(t => t.id === pa.type) || {}).label || pa.type;
          (pa.milestones || []).forEach(m => { const d = day(m.date); if (!m.done && d && d >= now) ev.push({id: 'path-' + pa.id + '-' + m.key, date: d, title: lbl + ': ' + m.title, text: m.detail || ''}); }); });
      } catch (_) {}
      try {
        const J = window.MomentumJourney ? window.MomentumJourney.read() : null;
        ((J && J.actions) || []).forEach((a, k) => { const d = day(a.dueDate); if (a.status !== 'done' && d && d >= now) ev.push({id: 'step-' + (a.id || k), date: d, title: a.title, text: a.notes || ''}); });
      } catch (_) {}
      // the scholarships starred on the scholarships page: their closing dates go to the calendar too (5 Dec 2026)
      try { [...new Set(Array.isArray(P.schSaved) ? P.schSaved : [])].forEach((nm, k) => { const sc = SCH().find(x => x.name === nm); const e = sc && schEnd(sc.when, sc.closes); if (e && e >= now) ev.push({id: 'sch-' + k, date: e, title: tr('Scholarship closes: ', 'נסגרת מלגה: ') + nm, text: sc.url || ''}); }); } catch (_) {}
      try { const pd = day(P.psyDate); if (pd && pd >= now) ev.push({id: 'psychometric', date: pd, title: tr('Psychometric test', 'מבחן פסיכומטרי'), text: tr('From the psychometric planner', 'ממתכנן הפסיכומטרי')}); } catch (_) {}
      if (!ev.length) { toast(tr('No dates yet. Add your discharge date or a goal in My Path.', 'עדיין אין תאריכים. אפשר להוסיף תאריך שחרור או מטרה ב"המסלול שלי".')); return; }
      ev.sort((a, b) => a.date - b.date);
      download('momentum-calendar.ics', 'text/calendar', ics(ev));
    }
    try { window.MomentumCalendarAll = allToCalendar; } catch (_) {}

    /* ================= OFFICIAL LINKS HUB ================= */
    function linksHub() {
      const OL = (KB && KB.data && KB.data.official_links) || {};
      const OL6 = (KB && KB.data && KB.data.official_links_v6) || {};
      // every row says where it leads (the site's own address) and marks government sites (owner, 3 Dec 2026: trust you can see)
      const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };
      const isGov = host => /(^|\.)gov\.il$/.test(host) || /(^|\.)idf\.il$/.test(host);
      P.linkRecent = Array.isArray(P.linkRecent) ? P.linkRecent.filter(x => x && x.u && x.t).slice(0, 3) : [];
      const remember = (u, t) => { P.linkRecent = [{u, t}].concat(P.linkRecent.filter(x => x.u !== u)).slice(0, 3); try { store(); } catch (_) {} };
      const row = (ill, title, sub, href, tel) => { if (!href && !tel) return null;
        const host = tel ? '' : hostOf(href);
        return h('a', Object.assign({class: 'lh-row', href: tel ? (window.TCSupport ? window.TCSupport.href(tel) : 'tel:' + tel.replace(/[^\d*#+]/g, '')) : href, target: tel ? undefined : '_blank', rel: tel ? undefined : 'noopener noreferrer'},
          tel ? {'data-no-track': ''} : {onclick: () => remember(href, title)}),
          ill ? illu(ill, 36) : h('span', {class: 'lh-dot', 'aria-hidden': 'true'}, icon('linkic')),
          h('span', {class: 'lh-t'}, h('b', {}, title), sub ? h('small', {}, sub) : null,
            host ? h('span', {class: 'lh-host' + (isGov(host) ? ' is-gov' : '')}, isGov(host) ? icon('shield') : null, h('bdi', {dir: 'ltr'}, host), isGov(host) ? h('span', {class: 'plus-sr'}, tr(', a government site', ', אתר ממשלתי')) : null) : null),
          h('span', {class: 'lh-go', 'aria-hidden': 'true'}, tel ? h('bdi', {dir: 'ltr'}, tel) : '↗')); };
      const group = (title, ...rows) => h('section', {class: 'lh-group'}, h('h2', {}, title), h('div', {class: 'lh-list'}, ...rows.filter(Boolean)));
      // the groups, the one that fits the person's goals first
      let goals = []; try { goals = window.TCProfile.get().goals.selected || []; } catch (_) {}
      const G = [
        ['money', () => group(tr('Rights and money', 'זכויות וכסף'),
          row('wallet', tr('Personal area, Division for Discharged Soldiers', 'האזור האישי, האגף לחיילים משוחררים'), tr('Grant, deposit, requests', 'מענק, פיקדון, בקשות'), OL.personal_area || HACHVANA),
          row('shield', tr('National Insurance (Bituach Leumi)', 'ביטוח לאומי'), tr('Exemption, unemployment, preferred work', 'פטור, אבטלה, עבודה מועדפת'), OL.bituach_leumi),
          row('briefcase', tr('Preferred work grant, official page', 'מענק עבודה מועדפת, העמוד הרשמי'), tr('Conditions and list of jobs', 'תנאים ורשימת עבודות'), OL.preferred_work),
          row('percent', tr('Israel Tax Authority', 'רשות המסים'), tr('Tax points and refunds', 'נקודות זיכוי והחזרי מס'), OL.taxes),
          row('bus', tr('Free public transport', 'נסיעות חינם בתחבורה ציבורית'), tr('How to update Rav-Kav', 'איך מעדכנים רב-קו'), OL.transport)), ['fast_money', 'money_order', 'big_trip', 'own_place', 'business', 'driving', 'marriage']],
        ['study', () => group(tr('Studies and work', 'לימודים ועבודה'),
          row('cap', tr('Mimadim, study funding', 'ממדים ללימודים'), tr('Eligibility and registration', 'זכאות והרשמה'), OL.mimadim),
          row('pencil', tr('Psychometric test, NITE', 'מבחן פסיכומטרי, מאל"ו'), tr('Dates and registration', 'מועדים והרשמה'), 'https://www.nite.org.il/'),
          row('compass', tr('Career assessment and guidance', 'אבחון תעסוקתי והכוונה'), tr('Through the Division (subsidised)', 'דרך האגף (בהשתתפות)'), OL.agaf_keren || HACHVANA),
          row('users', tr('Youth centres, map and list', 'מרכזי צעירים, מפה ורשימה'), tr('Free guidance near you (Kol Zchut)', 'ליווי חינם ליד הבית (כל זכות)'), 'https://www.kolzchut.org.il/he/%D7%9E%D7%A8%D7%9B%D7%96%D7%99_%D7%A6%D7%A2%D7%99%D7%A8%D7%99%D7%9D_%D7%91%D7%99%D7%A9%D7%A8%D7%90%D7%9C')), ['study', 'bagrut_psy', 'job', 'unsure']],
        ['talk', () => group(tr('Someone to talk to', 'מישהו לדבר איתו'),
          row('phone', tr('ERAN — emotional first aid', 'ער"ן, עזרה ראשונה נפשית'), tr('Free, anonymous, 24/7', 'חינם, אנונימי, 24/7'), null, '1201'),
          row('heart', tr('NATAL — trauma helpline', 'נט"ל, קו סיוע לטראומה'), tr('For soldiers and their families, also 1-800-363-363', 'לחיילים ולבני המשפחה, מספר נוסף: 1-800-363-363'), null, '*3362'),
          row('shield', tr('"Nefesh Achat", support line for veterans', '"נפש אחת", קו תמיכה ללוחמים ומשוחררים'), tr('24/7, Defense Ministry with NATAL', '24/7, משרד הביטחון בשיתוף נט"ל'), null, '*8944'),
          row('lifebuoy', tr('Rehabilitation Division, Ministry of Defense', 'אגף השיקום, משרד הביטחון'), tr('Recognition request, incl. the fast track for post-trauma', 'בקשת הכרה, כולל המסלול המהיר למתמודדים עם פוסט-טראומה'), 'https://shikum.mod.gov.il/recognition/request/fast'),
          row('users', tr('"Amit" programme, Ministry of Defence', 'תוכנית "עמית", משרד הביטחון'), tr('Support for those who served in the war, via the Division', 'תמיכה למי ששירת במלחמה, דרך האגף'), OL.agaf_keren || HACHVANA)), ['rest']]];
      const order = G.map((g, i) => [g, i]).sort((a, b) => ((b[0][2].some(x => goals.includes(x)) ? 1 : 0) - (a[0][2].some(x => goals.includes(x)) ? 1 : 0)) || (a[1] - b[1])).map(x => x[0]);
      // everything searchable: the groups above and every official link of the knowledge base
      const LBL = {money: tr('Money', 'כסף'), tax: tr('Tax', 'מסים'), transport: tr('Transport', 'תחבורה'), health: tr('Health', 'בריאות'), work: tr('Work', 'עבודה'), support: tr('Support', 'תמיכה'),
        study: tr('Studies', 'לימודים'), scholarship: tr('Scholarships', 'מלגות'), course: tr('Courses', 'קורסים'), housing: tr('Housing', 'דיור'), local: tr('Local', 'מקומי'), consumer: tr('Consumer', 'צרכנות'), reserve: tr('Reserves', 'מילואים'), contacts: tr('Phone and contact', 'טלפונים ויצירת קשר')};
      const keys = Object.keys(OL6).filter(k => (OL6[k] || []).length && webUrl((OL6[k][0] || {}).url));
      const findIt = (text, q) => { try { if (window.MomentumSearch && window.MomentumSearch.match) return window.MomentumSearch.match(text, q); } catch (_) {} return String(text).toLowerCase().indexOf(String(q).toLowerCase()) >= 0; };
      const S = {q: '', topic: keys.find(k => (goals.includes('study') && k === 'study') || (goals.includes('job') && k === 'work')) || keys[0] || ''};
      const input = h('input', {type: 'search', class: 'xp-q lh-q', placeholder: tr('Search the official sites', 'חיפוש באתרים הרשמיים'), 'aria-label': tr('Search the official sites', 'חיפוש באתרים הרשמיים'), enterkeyhint: 'search', autocomplete: 'off'});
      const body = h('div', {class: 'lh-body', 'aria-live': 'polite'});
      const topicSec = () => { if (!keys.length) return null;
        const list = h('div', {class: 'lh-list'}, ...(OL6[S.topic] || []).filter(x => webUrl(x.url)).map(x => row(null, x.title, '', webUrl(x.url))));
        return h('section', {class: 'lh-group'}, h('h2', {}, tr('All official links, by topic', 'כל הקישורים הרשמיים, לפי נושא')),
          h('div', {class: 'ph-chips lh-topics', role: 'group', 'aria-label': tr('Topic', 'נושא')}, ...keys.map(k => h('button', {type: 'button', class: 'ph-chip' + (k === S.topic ? ' on' : ''), 'aria-pressed': String(k === S.topic), onclick: () => { S.topic = k; paint(); }},
            h('span', {}, LBL[k] || k), h('span', {class: 'ph-n'}, String(OL6[k].length))))), list); };
      const paint = () => {
        const q = S.q.trim();
        if (q) {
          const seen = new Set(), hits = [];
          order.forEach(g => { const sec = g[1](); sec.querySelectorAll('.lh-row').forEach(a => { const key = a.getAttribute('href'); if (!seen.has(key) && findIt(a.textContent, q)) { seen.add(key); hits.push(a); } }); });
          keys.forEach(k => (OL6[k] || []).forEach(x => { const u = webUrl(x.url); if (u && !seen.has(u) && findIt(x.title + ' ' + hostOf(u) + ' ' + (LBL[k] || ''), q)) { seen.add(u); hits.push(row(null, x.title, LBL[k] || '', u)); } }));
          body.replaceChildren(h('p', {class: 'ph-count'}, hits.length ? tr(hits.length + ' results', hits.length + ' תוצאות') : tr('Nothing found for "' + q + '". Try another word.', 'לא נמצא משהו עבור "' + q + '". אפשר לנסות מילה אחרת.')),
            hits.length ? h('div', {class: 'lh-list'}, ...hits.slice(0, 30)) : null);
          return;
        }
        const recent = P.linkRecent.length ? h('section', {class: 'lh-group'}, h('h2', {}, tr('You opened lately', 'פתחת לאחרונה')), h('div', {class: 'lh-list'}, ...P.linkRecent.map(x => row(null, x.t, '', webUrl(x.u))))) : null;
        body.replaceChildren(...[recent].concat(order.map(g => g[1]()), [topicSec()]).filter(Boolean));
      };
      let qt = 0;
      input.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { S.q = input.value; paint(); }, 160); });
      paint();
      return h('div', {class: 'lh'},
        h('p', {class: 'lh-lead'}, tr('Only official sites and verified numbers. Every row shows the address it opens; a shield marks a government site.', 'רק אתרים רשמיים ומספרים שנבדקו. בכל שורה רואים לאיזו כתובת היא פותחת, ומגן מסמן אתר ממשלתי.')),
        input, body, verify());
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
      const salaryIn = h('input', {type: 'number', inputmode: 'numeric', min: '0', step: '100', placeholder: tr('e.g. 9000', 'למשל 9000'), 'aria-label': tr('Monthly gross salary', 'שכר ברוטו חודשי'), value: P.taxGross || (P.slipCheck && Number(P.slipCheck.gross) > 0 ? P.slipCheck.gross : '')}); // the gross typed in the payslip check counts here too
      const ptsIn = h('input', {type: 'number', inputmode: 'decimal', min: '0', step: '0.25', 'aria-label': tr('Credit points', 'נקודות זיכוי'), value: P.taxPoints != null && P.taxPoints !== '' ? String(P.taxPoints) : String(points)});
      // what the person typed is kept (audit, 2 Dec 2026); typing the computed number again goes back to following the profile
      ptsIn.addEventListener('input', () => { P.taxPoints = Number(ptsIn.value) === points || ptsIn.value === '' ? null : ptsIn.value; try { store(); } catch (_) {} });
      const out = h('div', {'aria-live': 'polite'});
      const paint = () => {
        const gRaw = Number(salaryIn.value), pRaw = Number(ptsIn.value);
        if (salaryIn.value !== '' && (!isFinite(gRaw) || gRaw < 0)) { out.replaceChildren(note(tr('A salary cannot be negative.', 'שכר לא יכול להיות שלילי.'))); return; }
        if (gRaw > 1000000) { out.replaceChildren(note(tr('That is above what this estimate covers (up to 1,000,000 ₪ a month).', 'הסכום גבוה ממה שההערכה מכסה (עד 1,000,000 ₪ בחודש).'))); return; }
        if (ptsIn.value !== '' && (!isFinite(pRaw) || pRaw < 0 || pRaw > 20)) { out.replaceChildren(note(tr('Credit points are between 0 and 20.', 'נקודות זיכוי הן בין 0 ל-20.'))); return; }
        const g = Math.max(0, gRaw || 0), p = Math.max(0, pRaw || 0);
        if (!g) { out.replaceChildren(note(tr('Enter a gross monthly salary to estimate income tax.', 'להזין שכר ברוטו חודשי כדי להעריך את מס ההכנסה.'))); return; }
        const raw = incomeTax2026(g), credit = p * POINT_VALUE_2026, tax = Math.max(0, raw - credit);
        // the result as one clear card: what is left after income tax, the tax share on a bar, and what the points save
        const taxPct = g ? Math.min(100, Math.round(tax / g * 100)) : 0;
        out.replaceChildren(
          h('section', {class: 'tax2-hero'},
            h('p', {class: 'tax2-label'}, tr('After income tax, a month', 'אחרי מס הכנסה, בחודש')),
            h('strong', {class: 'tax2-num'}, money(Math.round(g - tax))),
            h('div', {class: 'tax2-bar', role: 'img', 'aria-label': tr('Income tax is ' + taxPct + '% of the gross', 'מס ההכנסה הוא ' + taxPct + '% מהברוטו')}, h('i', {style: 'width:' + taxPct + '%'})),
            h('div', {class: 'tax2-stats'},
              h('span', {}, h('small', {}, tr('Gross', 'ברוטו')), h('b', {}, money(Math.round(g)))),
              h('span', {}, h('small', {}, tr('Income tax', 'מס הכנסה')), h('b', {}, money(Math.round(tax)))),
              h('span', {}, h('small', {}, tr('Points save', 'הנקודות חוסכות')), h('b', {}, money(Math.round(Math.min(credit, raw))))))),
          h('p', {class: 'plus-warn'}, icon('warn', 'plus-inline-ico'), ' ' + tr('Income tax only — this is NOT your full net. It does not include National Insurance, health tax or pension. For full net use an official calculator.', 'מס הכנסה בלבד — זה לא הנטו המלא שלך. לא כולל ביטוח לאומי, מס בריאות ופנסיה. לנטו מלא אפשר להשתמש במחשבון רשמי.')),
          tax === 0 ? h('p', {class: 'plus-muted'}, tr('At this salary your credit points cover the income tax, so no income tax is due.', 'בשכר הזה נקודות הזיכוי מכסות את המס, כך שלא חל מס הכנסה.')) : null,
          // what the discharge points are actually worth at this salary (they can't save more than the tax itself)
          (() => {
            if (!extra) return null;
            const withoutExtra = Math.max(0, raw - Math.max(0, p - extra) * POINT_VALUE_2026);
            const saved = Math.round(withoutExtra - tax);
            if (saved <= 0) return null;
            return h('p', {class: 'plus-card plus-soft'}, h('b', {}, tr('Your discharge points save you ' + money(saved) + ' a month', 'נקודות השחרור חוסכות לך ' + money(saved) + ' בחודש')),
              ' ' + tr('(about ' + money(saved * 36) + ' over 3 years) — only if you ask for them on form 101.', '(' + money(saved * 36) + ' על פני 3 שנים) — רק אם מבקשים אותן בטופס 101.'));
          })());
      };
      salaryIn.addEventListener('input', () => { P.taxGross = salaryIn.value; try { store(); } catch (_) {} paint(); });
      ptsIn.addEventListener('input', paint);
      // the person's own credit points first, as a clear card: how many, from where, and what they are worth (owner, 3 Dec 2026)
      put(wrap, h('section', {class: 'tax2-points'},
        h('div', {class: 'tax2-points-num'}, h('strong', {}, String(points)), h('small', {}, tr('credit points', 'נקודות זיכוי'))),
        h('div', {class: 'tax2-points-side'},
          h('b', {}, tr('Your credit points', 'נקודות הזיכוי שלך')),
          h('div', {class: 'tax2-chips'}, h('span', {}, tr('Resident ', 'תושבות ') + base), extra ? h('span', {class: 'is-extra'}, tr('Discharge +' + extra, 'שחרור +' + extra)) : null),
          h('small', {}, tr('Each point lowers the income tax by up to ' + money(Math.round(POINT_VALUE_2026)) + ' a month — together up to ' + money(Math.round(points * POINT_VALUE_2026)) + '.', 'כל נקודה מורידה עד ' + money(Math.round(POINT_VALUE_2026)) + ' מהמס בחודש, וכולן יחד עד ' + money(Math.round(points * POINT_VALUE_2026)) + '.')))));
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
        ['fieldquiz', 'compass', tr('Study & career compass', 'מצפן לימודים וקריירה'), tr('Professions and degrees ranked by fit, and how to choose', 'מקצועות ותארים לפי התאמה, ואיך בוחרים')],
        ['professions', 'briefcase', tr('What to study, where to work', 'מה ללמוד ואיפה לעבוד'), tr('123 professions: pay, the work, courses and degrees', '123 מקצועות: שכר, איך העבודה, קורסים ותארים')],
        ['employers', 'briefcase', tr('Employers and preferred work', 'מעסיקים ועבודה מועדפת'), tr('Who hires, approved places, your rights at work', 'מי מגייס, מקומות מאושרים, הזכויות בעבודה')],
        ['entrepreneurship', 'bulb', tr('Starting a business', 'לפתוח עסק'), tr('Courses, loans, licences, the deposit', 'קורסים, הלוואות, רישוי, הפיקדון')],
        ['milrecog', 'award', tr('Army training that counts', 'הכשרה צבאית שמוכרת'), tr('Licences and courses recognised outside', 'רישיונות וקורסים שמוכרים באזרחות')],
        ['profile', 'award', tr('My strengths', 'החוזקות שלי'), tr('Profile and 12 skills from service', 'פרופיל ו-12 כישורים מהשירות')],
        ['cv', 'file', tr('Build my CV', 'בניית קורות חיים'), tr('Guided + clean PDF', 'מודרך + PDF נקי')],
        ['letters', 'send', tr('Ready letters', 'מכתבים מוכנים'), tr('Cover note, 106, thanks', 'מכתב מקדים, 106, תודה')],
        ['interviewsim', 'talk', tr('Interview practice', 'אימון לראיון'), tr('Simulator, questions and tips', 'סימולטור, שאלות וטיפים')],
        ['studypaths', 'bulb', tr('Compare study paths', 'השוואת מסלולי לימוד'), tr('Degree, practical engineering, course', 'תואר, הנדסאי, קורס')],
        ['scholarships', 'star', tr('Scholarships', 'מלגות'), tr('The ones that fit you first', 'קודם אלה שמתאימות לך')],
        ['psychometric', 'calendar', tr('Psychometric planner', 'מתכנן פסיכומטרי'), tr('Countdown + weekly plan', 'ספירה לאחור + תוכנית')]]],
      [tr('Home and life', 'בית וחיים עצמאיים'), [
        ['apartment', 'home', tr('First apartment', 'דירה ראשונה'), tr('Contract, guarantees, moving in', 'חוזה, ערבויות, כניסה')],
        ['insurance', 'bookmark', tr('Insurance', 'ביטוחים'), tr('What you really need', 'מה באמת צריך')],
        ['costliving', 'home', tr('Cost of living', 'יוקר מחיה'), tr('Average rent by city, transport fares', 'שכר דירה ממוצע לפי עיר, מחירי תחבורה')],
        ['mygroup', 'users', tr('Lone soldiers & hesder', 'בודדים והסדר'), tr('Who to contact and what to know', 'למי לפנות ומה חשוב לדעת')], // lone-hesder
        ['mentoring', 'heart', tr('Mentoring and volunteering', 'ליווי והתנדבות'), tr('Youth centres, mentors, places to give', 'מרכזי צעירים, מנטורים, מקומות לתת')],
        ['bigtrip', 'send', tr('The big trip', 'הטיול הגדול'), tr('Money, documents and health before you fly', 'כסף, מסמכים ובריאות לפני שטסים')]]]
    ];
    // older ids (from goals and the strengths profile) point to their family's single entry
    const TOOL_ALIAS = {total: 'matches', taxcalc: 'payslip', deposit: 'grantplan', budgetplan: 'grantplan', interviewprep: 'interviewsim', lost: 'fieldquiz', summary: 'deadlines', afterlist: 'guide',
      courses: 'professions', degrees: 'professions', prefwork: 'employers', workerrights: 'employers', volunteering: 'mentoring', calendar: 'deadlines'};
    const TOOL_ICON = {guide: 'listcheck', profile: 'award', matches: 'bag', interviewsim: 'talk', deadlines: 'calendar', deposit: 'piggy', grantplan: 'banknote', payslip: 'handcoins', total: 'bag', taxcalc: 'percent', budgetplan: 'wallet', backup: 'lock', explain: 'help', letters: 'send', cv: 'briefcase', afterlist: 'listcheck', contacts: 'phone', glossary: 'book', fieldquiz: 'compass', studypaths: 'cap', scholarships: 'award', psychometric: 'bulb', interviewprep: 'talk', apartment: 'building', insurance: 'shield', summary: 'flag', lost: 'heart', install: 'logo', links: 'linkic', start: 'map', prefcheck: 'briefcase', missing: 'listcheck', weekly: 'calendar', coach: 'talk', action: 'flag'};
    const TOOL_ILLU = {links: 'link', budgetplan: 'wallet', backup: 'shield', interviewsim: 'talk', cv: 'pen', deadlines: 'calendar', deposit: 'piggy', grantplan: 'banknote', payslip: 'receipt', taxcalc: 'calc', total: 'calc', afterlist: 'checklist', contacts: 'phone', explain: 'letter', glossary: 'book', letters: 'letter', fieldquiz: 'compass', studypaths: 'signpost', scholarships: 'cap', psychometric: 'pencil', interviewprep: 'talk', apartment: 'house', insurance: 'shield', summary: 'flag', lost: 'heart', install: 'phonecheck'};
    const illu = (name, size, cls) => { const sp = h('span', {class: 'plus-illu ' + (cls || ''), 'aria-hidden': 'true'}); sp.innerHTML = window.MomentumIllu ? window.MomentumIllu(name, size) : ''; return sp; };
    function tools() {
      // a living toolkit (owner, 3 Dec 2026: "something revolutionary"): every tool that knows something about you
      // shows it on its tile, so the screen reads as your own numbers, not a catalogue; the rest stays one tap away
      const wrap = h('div', {class: 'tk'});
      const GOAL_TOOLS = {study: ['professions', 'scholarships', 'fieldquiz', 'studypaths'], bagrut_psy: ['psychometric', 'studypaths'], job: ['professions', 'employers', 'cv', 'interviewsim'], fast_money: ['employers', 'total', 'deadlines'], big_trip: ['bigtrip', 'grantplan', 'budgetplan'], business: ['entrepreneurship', 'deposit', 'budgetplan'], driving: ['milrecog', 'deposit'], own_place: ['costliving', 'apartment', 'budgetplan'], money_order: ['budgetplan', 'total'], marriage: ['deposit', 'grantplan'], rest: ['mentoring', 'lost', 'contacts'], unsure: ['professions', 'fieldquiz', 'mentoring']};
      let goals = []; try { goals = (window.TCProfile && window.TCProfile.get().goals.selected) || []; } catch (_) {}
      const all = GROUPS().map(([title, items], gi) => items.filter(([id]) => PAGES[id]).map(([id, ic, name, why]) => ({id, ic, name, why, fam: gi, famTitle: title}))).flat();
      const goalIds = [...new Set(goals.flatMap(g => (GOAL_TOOLS[g] || []).map(id => TOOL_ALIAS[id] || id)))];
      const rec = window.MomentumProfile ? window.MomentumProfile.recommendedTools().map(id => TOOL_ALIAS[id] || id) : [];
      // ---- what each tool already knows about this person (only real data, nothing guessed) ----
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const days = d => Math.round((d - today) / 864e5);
      const live = {};
      try { const T = window.TCBenefits && window.TCBenefits.tiers ? window.TCBenefits.tiers() : null; if (T && T.top.length) live.matches = {n: T.top.length, unit: tr('fit you most', 'הכי מתאימות לך'), sub: (() => { const d0 = T.top.filter(x => bnDone(x.item.id)).length; return d0 ? tr(d0 + ' handled', 'טיפלת ב-' + d0) : tr('benefits, by your answers', 'הטבות, לפי התשובות שלך'); })()}; } catch (_) {}
      try {
        const B = P.budgetPlan || {}, gm = Math.round((Number(B.grantTotal) || 0) / Math.max(1, Number(B.grantMonths) || 1));
        const inc = (Number(B.work) || 0) + (Number(B.other) || 0) + gm, out = ['rent', 'food', 'transport', 'bills', 'health', 'fun', 'misc'].reduce((a, k) => a + (Number(B[k]) || 0), 0);
        const e0 = profileEstimate();
        if (inc || out) live.grantplan = {n: Math.abs(inc - out), pre: inc - out >= 0 ? '+' : '−', money: true, tone: inc - out >= 0 ? 'ok' : 'warn', unit: tr('a month', 'בחודש'), sub: inc - out >= 0 ? tr('left in your monthly budget', 'נשאר בתקציב החודשי שלך') : tr('missing in your monthly budget', 'חסר בתקציב החודשי שלך')};
        else if (e0 && (e0.grant || e0.deposit)) live.grantplan = {n: Math.round((e0.grant || 0) + (e0.deposit || 0)), pre: '', money: true, unit: '', sub: tr('grant and deposit', 'מענק ופיקדון')};
      } catch (_) {}
      try {
        const D = /^\d{4}-\d{2}-\d{2}$/.test(P.dischargeDate || '') ? new Date(P.dischargeDate + 'T12:00:00') : (/^\d{4}-\d{2}$/.test(P.dischargeMonth || '') ? new Date(P.dischargeMonth + '-01T12:00:00') : null);
        const nx = D ? deadlineItems(D).filter(i => i.date >= today).sort((a, b) => a.date - b.date)[0] : null;
        if (nx) { const dd = days(nx.date); live.deadlines = {n: dd, unit: dd === 1 ? tr('day', 'יום') : tr('days', 'ימים'), tone: dd <= 30 ? 'warn' : '', sub: tr('to: ', 'עד: ') + nx.title}; }
      } catch (_) {}
      try { const L = myTodo(), d0 = L.filter(t => (P.afterChecks || []).includes(t[0])).length; if (L.length) live.guide = {n: d0, unit: tr('of ' + L.length + ' done', 'מתוך ' + L.length + ' סומנו'), sub: tr('your after-discharge list', 'הרשימה שלך אחרי השחרור'), bar: d0 / L.length}; } catch (_) {}
      try { const f = window.MomentumSchFit ? window.MomentumSchFit(30) : []; if (f.length) { const soon = f.filter(x => x.soon).length; live.scholarships = {n: f.length, unit: tr('fit you', 'מתאימות לך'), tone: soon ? 'warn' : '', sub: soon ? tr(soon + ' close within a month', soon + ' נסגרות בחודש הקרוב') : tr('scholarships, by your details', 'מלגות, לפי הפרטים שלך')}; } } catch (_) {}
      try { if (/^\d{4}-\d{2}-\d{2}$/.test(P.psyDate || '')) { const T0 = new Date(P.psyDate + 'T12:00:00'), dd = days(T0); if (dd >= 0) live.psychometric = {n: dd, unit: dd === 1 ? tr('day', 'יום') : tr('days', 'ימים'), sub: tr('to the psychometric test', 'למבחן הפסיכומטרי')}; } } catch (_) {}
      try { const c = P.cv || {}, parts = [c.first, c.last, c.headline, c.phone, c.email, c.milRole, (c.bullets || []).filter(Boolean).length, c.education, c.skills], d0 = parts.filter(Boolean).length;
        if (d0) live.cv = {n: Math.round(d0 / parts.length * 100), unit: '%', sub: c.headline ? tr('for: ', 'לתפקיד: ') + String(c.headline).slice(0, 40) : tr('of your CV is filled', 'מקורות החיים מולאו'), bar: d0 / parts.length}; } catch (_) {}
      try { if (P.simTarget) live.interviewsim = {text: String(P.simTarget).slice(0, 36), sub: tr('the job you are practising for', 'התפקיד שמתאמנים אליו')}; } catch (_) {}
      try { const fs = ((window.TCProfile && window.TCProfile.get().goals.fields) || []).filter(f => f !== 'unsure'), FL = (window.TCBenefits && window.TCBenefits.tagLabels && window.TCBenefits.tagLabels.fields) || {};
        if (fs.length && FL[fs[0]]) { const nm = tr(FL[fs[0]][1], FL[fs[0]][0]); live.professions = {text: nm, sub: tr('professions in your field first', 'קודם מקצועות בתחום שלך')}; } } catch (_) {}
      try { const R = P.rentCheck || {}, inc = Number(R.inc) || 0, rent = Number(R.rent) || 0; if (inc && rent) live.apartment = {n: Math.abs(inc - rent), pre: inc - rent >= 0 ? '' : '−', money: true, tone: inc - rent >= 0 ? '' : 'warn', unit: '', sub: tr('left after rent each month', 'נשאר אחרי שכירות בכל חודש')}; } catch (_) {}
      // what the upgraded tools now keep (3 Dec 2026): applications, saved professions, practice scores, handled dates
      try { const A = Array.isArray(P.apps) ? P.apps : []; if (A.length) { const iv = A.filter(x => x.st === 'interview').length, of0 = A.filter(x => x.st === 'offer').length;
        live.employers = {n: A.length, unit: tr('applications', 'מועמדויות'), tone: iv || of0 ? 'ok' : '', sub: of0 ? tr(of0 + ' with an offer', of0 + ' עם הצעה') : iv ? tr(iv + ' at the interview stage', iv + ' בשלב הראיון') : tr('in my applications', 'במעקב המועמדויות')}; } } catch (_) {}
      try { const S0 = Array.isArray(P.profSaved) ? P.profSaved : []; if (S0.length >= 2) live.professions = {n: S0.length, unit: tr('saved', 'שמורים'), sub: tr('ready to compare side by side', 'מוכנים להשוואה זה לצד זה')}; } catch (_) {}
      try { const PS = Array.isArray(P.psySims) ? P.psySims : []; if (PS.length && !live.psychometric) { const l = PS[PS.length - 1].s, d0 = PS.length > 1 ? l - PS[0].s : 0;
        live.psychometric = {n: l, unit: tr('last practice score', 'בסימולציה האחרונה'), sub: d0 ? tr((d0 > 0 ? '+' : '') + d0 + ' since the first', (d0 > 0 ? '+' : '') + d0 + ' מאז הראשונה') : tr('your practice tests', 'הסימולציות שלך')}; } } catch (_) {}
      try { const C0 = P.slipCheck || {}; if (!live.payslip && (C0.pts !== '' && C0.pts != null)) live.payslip = {text: tr('Checked', 'נבדק'), sub: tr('your payslip check', 'בדיקת התלוש שלך')}; } catch (_) {}
      try { const M = window.MomentumProfile; if (M && M.completion) { const c = M.completion(); if (c.done) live.profile = {n: c.done, unit: tr('of ' + c.of + ' parts', 'מתוך ' + c.of + ' חלקים'), sub: tr('your strengths profile', 'פרופיל החוזקות שלך'), bar: c.done / c.of}; } } catch (_) {}
      // ---- the tiles ----
      const fmtN = (v, L0) => (L0.pre || '') + (L0.money ? money(v) : Number(v).toLocaleString(he() ? 'he-IL' : 'en-US'));
      const tile = (t, big) => {
        const L0 = live[t.id];
        const numEl = L0 && L0.n != null ? h('strong', {class: 'tk-num', 'data-to': String(L0.n)}, fmtN(L0.n, L0)) : null;
        return h('button', {type: 'button', class: 'tk-tile tk-fam' + t.fam + (L0 ? ' has-live' : '') + (L0 && L0.tone ? ' is-' + L0.tone : '') + (big ? ' is-big' : ''), 'data-tool': t.id, onclick: () => showPage(t.id)},
          h('span', {class: 'tk-top'}, icon(TOOL_ICON[t.id] || t.ic, 'tk-ico'), h('span', {class: 'tk-name'}, t.name)),
          L0 ? h('span', {class: 'tk-live'}, numEl, L0.text ? h('strong', {class: 'tk-text'}, L0.text) : null, L0.unit ? h('span', {class: 'tk-unit'}, L0.unit) : null) : null,
          L0 && L0.bar != null ? h('span', {class: 'tk-bar', 'aria-hidden': 'true'}, h('i', {style: 'width:' + Math.round(Math.min(1, L0.bar) * 100) + '%'})) : null,
          h('small', {class: 'tk-sub'}, L0 ? L0.sub : t.why));
      };
      const mineIds = new Set([...goalIds, ...rec]);
      // what matters most first: something close to a date, then money and benefits, then the person's goals
      const ORDER = ['matches', 'grantplan', 'deadlines', 'scholarships', 'psychometric', 'cv', 'interviewsim', 'professions', 'apartment', 'guide', 'profile'];
      const rank = id => { const i = ORDER.indexOf(id); return i < 0 ? 99 : i; };
      // the tools of this stage come first (owner, 3 Dec 2026): before discharge direction and CV, then the money and
      // the first arrangements, then direction, dates and what is still open
      let stK = ''; try { stK = window.TCProfile.stage().key; } catch (_) {}
      const STAGE_TOOLS = {pre_far: ['fieldquiz', 'cv', 'studypaths', 'professions'], pre_near: ['deadlines', 'grantplan', 'cv', 'contacts'],
        first_month: ['guide', 'grantplan', 'contacts', 'payslip'], early: ['professions', 'scholarships', 'cv', 'fieldquiz'],
        half_year: ['deadlines', 'scholarships', 'interviewsim', 'studypaths'], year_plus: ['matches', 'grantplan', 'deadlines', 'scholarships']};
      // back from a trip or reserve duty (5 Dec 2026): the first row is for the return
      let retK = ''; try { retK = window.TCProfile.derived().returning || ''; } catch (_) {}
      const RET_TOOLS = {trip: ['guide', 'deadlines', 'matches', 'budgetplan'], reserve: ['matches', 'scholarships', 'workerrights', 'contacts']};
      const stageTiles = [...new Set(((retK && RET_TOOLS[retK]) || STAGE_TOOLS[stK] || []).map(id => TOOL_ALIAS[id] || id))].map(id => all.find(t => t.id === id)).filter(Boolean);
      const stageIds = new Set(stageTiles.map(t => t.id));
      const liveTiles = all.filter(t => live[t.id] && !stageIds.has(t.id)).sort((a, b) => ((live[b.id].tone === 'warn') - (live[a.id].tone === 'warn')) || (rank(a.id) - rank(b.id)));
      const recTiles = all.filter(t => !live[t.id] && mineIds.has(t.id) && !stageIds.has(t.id)).slice(0, 4);
      const restIds = new Set(liveTiles.concat(recTiles, stageTiles).map(t => t.id));
      // ---- one search: say what you want to do ----
      const tq = h('input', {type: 'search', class: 'tk-q', placeholder: tr('What do you want to do? e.g. budget, scholarship, CV', 'מה רוצים לעשות? למשל: תקציב, מלגה, קורות חיים'), 'aria-label': tr('Find a tool', 'חיפוש כלי')});
      const tres = h('div', {class: 'tk-grid tk-results', 'aria-live': 'polite'});
      const body = h('div', {class: 'tk-body'});
      tq.addEventListener('input', () => {
        const w = tq.value.trim();
        if (!w) { tres.replaceChildren(); body.hidden = false; return; }
        body.hidden = true;
        const hits = all.filter(t => window.MomentumSearch ? window.MomentumSearch.match(t.name + ' ' + t.why + ' ' + t.id + ' ' + t.famTitle, w) : (t.name + ' ' + t.why).toLowerCase().includes(w.toLowerCase()));
        tres.replaceChildren(...(hits.length ? hits.map(t => tile(t)) : [h('p', {class: 'tk-empty'}, tr('No tool by that name. Try another word, or ask the Companion.', 'אין כלי בשם הזה. אפשר לנסות מילה אחרת, או לשאול את המלווה.'))]));
      });
      if (stageTiles.length) body.append(h('section', {class: 'tk-sec tk-stage'}, h('h2', {class: 'tk-h'}, retK ? (retK === 'trip' ? tr('For the return from the trip', 'לחזרה מהטיול') : tr('For the return from reserve duty', 'לחזרה מהמילואים')) : tr('For your stage', 'לשלב שלך'),
        !retK && window.TCStageText ? h('small', {class: 'tk-h-sub'}, window.TCStageText.name(stK)) : null), h('div', {class: 'tk-grid'}, ...stageTiles.map(t => tile(t)))));
      if (liveTiles.length) body.append(h('section', {class: 'tk-sec'}, h('h2', {class: 'tk-h'}, tr('Yours right now', 'שלך עכשיו')), h('div', {class: 'tk-grid'}, ...liveTiles.map((t, i) => tile(t, i === 0 && liveTiles.length % 2 === 1)))));
      if (recTiles.length) body.append(h('section', {class: 'tk-sec'}, h('h2', {class: 'tk-h'}, tr('For your goals', 'למטרות שלך')), h('div', {class: 'tk-grid'}, ...recTiles.map(t => tile(t)))));
      // everything else, by family, as short rows (the whole toolkit without flooding the screen)
      GROUPS().forEach(([title], gi) => {
        const rows = all.filter(t => t.fam === gi && !restIds.has(t.id));
        if (!rows.length) return;
        body.append(h('section', {class: 'tk-sec tk-family tk-fam' + gi}, h('h2', {class: 'tk-h'}, title),
          h('div', {class: 'tk-rows'}, ...rows.map(t => h('button', {type: 'button', class: 'tk-row', 'data-tool': t.id, onclick: () => showPage(t.id)}, icon(TOOL_ICON[t.id] || t.ic, 'tk-ico'), h('span', {}, h('b', {}, t.name), h('small', {}, t.why)))))));
      });
      wrap.append(h('div', {class: 'tk-search'}, tq), tres, body);
      // one moment of motion: the personal numbers count up once when the screen opens
      try {
        if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) requestAnimationFrame(() => {
          wrap.querySelectorAll('.tk-num[data-to]').forEach(el => {
            const tile0 = el.closest('.tk-tile'), id = tile0 && tile0.dataset.tool, L0 = live[id]; if (!L0) return;
            const to = Number(el.dataset.to) || 0, t0 = performance.now(), dur = 650;
            const step = t => { const k = Math.min(1, (t - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = fmtN(v, L0); if (k < 1) requestAnimationFrame(step); };
            requestAnimationFrame(step);
          });
        });
      } catch (_) {}
      return wrap;
    }

    // bug #5 (2 Dec 2026): the AI names tools exactly as the Tools tab shows them, read at run time
    try { window.MomentumToolList = () => GROUPS().flatMap(g => g[1]).filter(([id]) => PAGES[id]).map(([id, , name, why]) => ({id, name, why})); } catch (_) {}
    try { window.MomentumDeadlineItems = deadlineItems; } catch (_) {}
    try { window.MomentumTodoStats = () => { const L = myTodo(); return {done: L.filter(t => (P.afterChecks || []).includes(t[0])).length, total: L.length}; }; } catch (_) {}
    try { window.MomentumTodoLeft = () => { const L = myTodo(); return L.filter(t => !(P.afterChecks || []).includes(t[0])).length; }; } catch (_) {}
    try { window.MomentumGuidedEmbed = o => guided(o); } catch (_) {}
    // Home's "Your next steps": the same plan the tree builds, from the saved answers (no drawing, nothing sent)
    try { window.MomentumPlanCards = () => { try { return guided({headless: true}) || []; } catch (_) { return []; } }; window.MomentumPlanTasksFill = () => { try { guided({headless: true, saveTasks: true}); } catch (_) {} }; } catch (_) {}
    /* for the home "For you now" card: scholarships the engine marks as fitting (how many, and which close soon) */
    try {
      window.MomentumSchFit = (maxDays) => SCH().filter(s => s.elig).map(s => { const ev = EV(s), e = schEnd(s.when, s.closes); return {name: s.name, url: s.url || '', st: ev ? ev.status : 'check', score: ev ? ev.score : 0, days: e ? Math.ceil((e - new Date()) / 864e5) : null}; })
        .filter(x => x.st === 'fit').map(x => Object.assign(x, {soon: x.days != null && x.days >= 0 && x.days <= (maxDays || 30)}));
      window.MomentumNoteText = notes => noteText(notes);
    } catch (_) {}
    /* scholarships whose window closes soon (for the home tip) — soonest first */
    try { window.MomentumSchClosing = (maxDays) => SCH().map(x => { const e = schEnd(x.when, x.closes); return e ? {name: x.name, days: Math.ceil((e - new Date()) / 864e5)} : null; })
      .filter(x => x && x.days >= 0 && x.days <= (maxDays || 30)).sort((a, b) => a.days - b.days); } catch (_) {} /* E6: let the pre-discharge card reuse the real deadline list */
    return {
      pages: {tools, deadlines, matches, guided, deposit: depositPlanner, grantplan: grantPlanner, budgetplan: budgetPlanner, taxcalc, afterlist: checklistPage, contacts, scholarships, payslip, glossary,
        guidedstudy: () => guided({only: ['study']}), guidedwork: () => guided({only: ['job']}),
        total, psychometric, interviewprep: interview, links: linksHub, apartment, insurance, letters, explain: explainLetter, fieldquiz: fieldQuiz, studypaths: studyPaths, lost: lostDirection, summary, install},
      heads: {
        tools: {icon: 'bulb', title: ['Tools', 'כלים']}, deadlines: {icon: 'calendar', title: ['My dates', 'המועדים שלי']},
        matches: {icon: 'bag', title: ['What fits me', 'מה מתאים לי']},
        guided: {icon: 'compass', title: ['Personal guidance', 'הכוונה אישית']},
        guidedstudy: {icon: 'compass', title: ['Fit questionnaire: studies', 'שאלון התאמה: לימודים']}, guidedwork: {icon: 'compass', title: ['Fit questionnaire: work', 'שאלון התאמה: עבודה']},
        deposit: {icon: 'coins', title: ['Deposit planner', 'מתכנן פיקדון']}, grantplan: {icon: 'gift', title: ['Grant planner', 'מתכנן מענק']}, budgetplan: {icon: 'calc', title: ['Monthly budget', 'תקציב חודשי']},
        afterlist: {icon: 'check', title: ['After-discharge list', 'רשימה אחרי השחרור']}, contacts: {icon: 'person', title: ['Phone numbers & places', 'טלפונים ומקומות']},
        scholarships: {icon: 'compass', title: ['Scholarships', 'מלגות']}, payslip: {icon: 'wallet', title: ['My payslip', 'התלוש שלי']},
        glossary: {icon: 'info', title: ['Glossary & questions', 'מילון ושאלות']},
        taxcalc: {icon: 'calc', title: ['Income-tax estimate', 'הערכת מס הכנסה']},
        total: {icon: 'bag', title: ['Everything I may get', 'כל מה שאולי מגיע לי']}, psychometric: {icon: 'calendar', title: ['Psychometric planner', 'מתכנן פסיכומטרי']}, interviewprep: {icon: 'talk', title: ['Interview practice', 'תרגול ראיון']}, links: {icon: 'linkic', title: ['Official links', 'קישורים רשמיים']},
        apartment: {icon: 'home', title: ['First apartment', 'דירה ראשונה']}, insurance: {icon: 'bookmark', title: ['Insurance', 'ביטוחים']},
        letters: {icon: 'send', title: ['Ready letters', 'מכתבים מוכנים']}, explain: {icon: 'help', title: ['Explain a letter', 'להסביר מכתב רשמי']},
        fieldquiz: {icon: 'compass', title: ['Study & career compass', 'מצפן לימודים וקריירה']}, studypaths: {icon: 'bulb', title: ['Compare study paths', 'השוואת מסלולי לימוד']},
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

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

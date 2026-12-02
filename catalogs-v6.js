/* Momentum Companion — the v6 databases as pages (2 Dec 2026).
 *
 * Data: data/*.v6.json, built by scripts/build-data-v6.cjs from maagarim-v6/ and professions/. Each large file is
 * fetched only when its page opens (the service worker keeps it for offline use afterwards).
 * Honesty rules (from the database READMEs): a value without a source is null + needsCheck and is shown as
 * "to check" — never filled in; every fact shows where it is from and when it was checked; "fits you" comes from
 * the one matcher (TCBenefits.evaluate) for eligibility, and from the person's own answers for relevance.
 * Personal data never leaves the phone: the lists are filtered and sorted here, on the device.
 *
 * window.MomentumV6      shared helpers (amount / deadline / facts), also used by tools-plus.js
 * window.MomentumCatalogs factory registered by companion-plus.js → pages:
 *   professions, courses, degrees, prefwork, employers, mentoring, volunteering, entrepreneurship,
 *   workerrights, bigtrip, milrecog, costliving, calendar
 */
(function () {
  'use strict';
  const W = window;
  const isHe = () => String((document.documentElement && document.documentElement.lang) || 'he').slice(0, 2) !== 'en';
  const T = (he, en) => isHe() ? he : en;

  /* ---------- neutral Hebrew for database text: plural imperatives → the infinitive the app uses everywhere ---------- */
  const HEB = '֐-׿';
  const IMP = [['אל תשלמו', 'לא לשלם'], ['שימו לב', 'חשוב לשים לב'], ['חפשו', 'לחפש'], ['בדקו', 'לבדוק'], ['פנו', 'לפנות'], ['היכנסו', 'להיכנס'],
    ['בררו', 'לברר'], ['מלאו', 'למלא'], ['בחרו', 'לבחור'], ['עקבו', 'לעקוב'], ['וודאו', 'לוודא'], ['ודאו', 'לוודא'], ['הגישו', 'להגיש'],
    ['הצטרפו', 'להצטרף'], ['שמרו', 'לשמור'], ['צרפו', 'לצרף'], ['הכינו', 'להכין'], ['קבעו', 'לקבוע'], ['השוו', 'להשוות'], ['הביאו', 'להביא']];
  const IMP_RE = IMP.map(([a, b]) => [new RegExp('(^|[^' + HEB + '])' + a + '(?![' + HEB + '])', 'g'), b]);
  function neutral(s) {
    if (!s || typeof s !== 'string' || !/[֐-׿]/.test(s)) return s;
    let out = s;
    IMP_RE.forEach(([re, b]) => { out = out.replace(re, (m, p) => p + b); });
    return out;
  }
  // a bilingual value {he, en} (or a plain string) in the page language
  function L(o) {
    if (o == null) return '';
    if (typeof o === 'string') return isHe() ? neutral(o) : o;
    if (typeof o !== 'object') return String(o);
    const v = isHe() ? (o.he || o.en || '') : (o.en || o.he || '');
    return isHe() ? neutral(v) : v;
  }
  // a data note: an English-only string is an internal note, not shown on the Hebrew site (scan, 2 Dec 2026)
  const Lh = o => (isHe() && typeof o === 'string' && !/[\u0590-\u05FF]/.test(o)) ? '' : L(o);
  const num = n => typeof n === 'number' ? n.toLocaleString(isHe() ? 'he-IL' : 'en-GB', {maximumFractionDigits: 2}) : String(n);
  const fmtDate = d => { const x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d); return isNaN(x) ? String(d) : x.toLocaleDateString(isHe() ? 'he-IL' : 'en-GB', {day: 'numeric', month: 'numeric', year: 'numeric'}); };

  /* ---------- lazy data ---------- */
  const cache = {};
  function load(name) {
    if (!cache[name]) cache[name] = fetch('./data/' + name + '.v6.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => { cache[name].__v = d; return d; })
      .catch(e => { delete cache[name]; throw e; });
    return cache[name];
  }

  /* ---------- the person (on device) ---------- */
  const prof = () => { try { return W.TCProfile ? W.TCProfile.get() : null; } catch (_) { return null; } };
  const der = () => { try { return (W.TCProfile && W.TCProfile.derived()) || {}; } catch (_) { return {}; } };
  const soft = () => { try { return W.TCBenefits && W.TCBenefits.profileSoft ? W.TCBenefits.profileSoft() : null; } catch (_) { return null; } };
  const arr = x => Array.isArray(x) ? x : (x ? [x] : []);
  const overlap = (a, b) => arr(a).filter(x => arr(b).indexOf(x) >= 0).length;
  function myPlace() {
    const p = prof(), hm = p && p.home ? p.home : {};
    const name = (hm.livesElsewhere && hm.actualLocality) ? hm.actualLocality : (hm.locality || '');
    const by = W.TC_LOCALITY_BY_NAME;
    const loc = name && by ? by(name) : null;
    return {name, loc, region: hm.region || (loc && loc.region) || '', code: (loc && loc.code) || hm.localityCode || ''};
  }
  function dischargeDate() {
    const p = prof(); const d = p && p.service ? p.service.dischargeDate : '';
    if (d && /^\d{4}-\d{2}-\d{2}/.test(d)) return new Date(d.slice(0, 10) + 'T12:00:00');
    return null;
  }

  /* ---------- facts: amount, deadline, processing time ---------- */
  function amountText(a) {
    if (!a || typeof a !== 'object') return '';
    const cur = !a.currency || a.currency === 'ILS' ? '₪' : a.currency;
    let core = '';
    if (a.min != null && a.max != null && a.min !== a.max) core = num(a.min) + '–' + num(a.max) + ' ' + cur;
    else if (a.max != null) core = (a.min == null ? T('עד ', 'up to ') : '') + num(a.max) + ' ' + cur;
    else if (a.min != null) core = T('מ-', 'from ') + num(a.min) + ' ' + cur;
    if (!core && typeof a.percentOfTuition === 'number') return T('עד ' + a.percentOfTuition + '% משכר הלימוד', 'up to ' + a.percentOfTuition + '% of tuition');
    if (!core) return '';
    const per = a.perServiceMonth ? T(' לכל חודש שירות', ' per month of service') : a.period === 'month' ? T(' לחודש', ' a month') : a.period === 'year' ? T(' לשנה', ' a year') : '';
    const pct = typeof a.percentOfTuition === 'number' ? T(' (עד ' + a.percentOfTuition + '% משכר הלימוד)', ' (up to ' + a.percentOfTuition + '% of tuition)') : '';
    return core + per + pct;
  }
  function relText(days, months) {
    if (typeof months === 'number' && months > 0) return T('תוך ' + months + ' חודשים מהשחרור', 'within ' + months + ' months of discharge');
    if (typeof days === 'number' && days > 0) {
      if (days % 365 === 0 || days % 365 === 1) { const y = Math.round(days / 365); return T('תוך ' + (y === 1 ? 'שנה' : y === 2 ? 'שנתיים' : y + ' שנים') + ' מהשחרור', 'within ' + y + ' year' + (y > 1 ? 's' : '') + ' of discharge'); }
      return T('תוך ' + days + ' ימים מהשחרור', 'within ' + days + ' days of discharge');
    }
    return '';
  }
  // the person's own date for a "within N days/months of discharge" rule, when we know the discharge date
  function personalDate(days, months) {
    const d0 = dischargeDate(); if (!d0) return null;
    const d = new Date(d0);
    if (typeof months === 'number' && months > 0) d.setMonth(d.getMonth() + months);
    else if (typeof days === 'number' && days > 0) d.setDate(d.getDate() + days);
    else return null;
    return d;
  }
  function deadlineText(dl) {
    if (!dl || typeof dl !== 'object') return '';
    const bits = [];
    if (dl.date) bits.push(T('עד ', 'by ') + fmtDate(dl.date));
    const rel = relText(dl.daysAfterDischarge, dl.monthsAfterDischarge);
    if (rel) {
      const pd = personalDate(dl.daysAfterDischarge, dl.monthsAfterDischarge);
      bits.push(rel + (pd ? (pd < new Date() ? T(' (אצלך זה עבר ב-', ' (for you this passed on ') + fmtDate(pd) + ')' : T(' (אצלך: עד ', ' (for you: by ') + fmtDate(pd) + ')') : ''));
    }
    return bits.join(' · ');
  }
  const daysText = p => p && typeof p.days === 'number' ? T('בערך ' + p.days + ' ימים', 'about ' + p.days + ' days') : '';
  const srcHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };

  /* ---------- contacts that handle a benefit, and the updates that touch it ---------- */
  function contactsFor(id) {
    const C = W.TC_V6_CONTACTS; if (!C || !id) return [];
    return C.contacts.filter(c => Array.isArray(c.handlesIds) && c.handlesIds.indexOf(id) >= 0);
  }
  let feedAffects = null;
  function loadFeed() {
    if (feedAffects) return Promise.resolve(feedAffects);
    return fetch('./benefits-updates.json').then(r => r.json()).then(d => {
      feedAffects = {};
      (d.items || []).forEach(it => arr(it.affectsIds).forEach(id => { (feedAffects[id] = feedAffects[id] || []).push(it); }));
      return feedAffects;
    }).catch(() => (feedAffects = {}));
  }
  try { (W.requestIdleCallback || setTimeout)(() => loadFeed(), 1500); } catch (_) {}
  const updatesFor = id => (feedAffects && feedAffects[id]) || [];
  const telHref = t => W.TCSupport && W.TCSupport.href ? W.TCSupport.href(t) : 'tel:' + String(t).replace(/[^\d*#+]/g, '');

  /* The facts block of a benefit card (amount, deadline, how to apply, documents, processing time, works with,
     related, who handles it, recent updates). h is the app's element builder; go(id) opens a related record. */
  function benefitFacts(entry, h, opts) {
    opts = opts || {};
    if (!entry) return null;
    const rows = [];
    const row = (label, ...val) => { rows.push(h('dt', {}, label), h('dd', {}, ...val)); };
    const amt = amountText(entry.amount);
    if (amt) row(T('כמה', 'How much'), amt, Lh(entry.amount.note) ? h('small', {class: 'plus-muted'}, ' · ' + Lh(entry.amount.note)) : null);
    else if (entry.amount && entry.amount.needsCheck) row(T('כמה', 'How much'), h('span', {class: 'v6-check'}, T('לא פורסם סכום שנבדק — כדאי לבדוק', 'No checked amount — worth checking')));
    const dl = deadlineText(entry.deadline);
    if (dl || (entry.deadline && entry.deadline.note)) row(T('עד מתי', 'By when'), dl || '', entry.deadline && Lh(entry.deadline.note) ? h('small', {class: 'plus-muted'}, (dl ? ' · ' : '') + Lh(entry.deadline.note)) : null);
    else if (entry.deadline && entry.deadline.needsCheck) row(T('עד מתי', 'By when'), h('span', {class: 'v6-check'}, T('לא פורסם מועד — כדאי לבדוק', 'No published date — worth checking')));
    if (entry.elig && entry.elig.note && !(isHe() && typeof entry.elig.note === 'string' && !/[\u0590-\u05FF]/.test(entry.elig.note))) row(T('תנאי', 'Condition'), L(entry.elig.note)); // English-only data notes stay off the Hebrew site
    const how = entry.howToApply;
    if (how && Array.isArray(how.steps) && how.steps.length) {
      row(T('איך מממשים', 'How to apply'), h('ol', {class: 'v6-steps'}, how.steps.map(s => h('li', {}, L(s)))),
        how.url ? h('a', {class: 'plus-link', href: how.url, target: '_blank', rel: 'noopener noreferrer'}, (how.channel === 'online' ? T('להגשה באתר', 'Apply online') : T('לעמוד ההסבר', 'Open the page')) + ' ↗') : null);
    }
    const docs = arr(entry.documents).map(L).filter(Boolean);
    if (docs.length) row(T('מסמכים', 'Documents'), h('ul', {class: 'v6-list'}, docs.map(d => h('li', {}, d))));
    const pt = daysText(entry.processingTime);
    if (pt) row(T('זמן טיפול', 'Processing'), pt, Lh(entry.processingTime.note) ? h('small', {class: 'plus-muted'}, ' · ' + Lh(entry.processingTime.note)) : null);
    const B = W.TCBenefits;
    // a related id may live in any database (a scholarship, a course, a contact…): name it and open it where it lives
    const X = () => W.MomentumXref;
    const name = id => { const x = B && B.byId ? B.byId(id) : null; if (x) return L(x.title); const y = X() && X().of(id); return y && !y.maybe ? y.title : ''; };
    const chip = id => { const n = name(id); return n ? h('button', {type: 'button', class: 'plus-chip v6-rel', onclick: () => { if (B && B.byId && B.byId(id)) { if (opts.go) opts.go(id); } else if (X()) X().go(id); }}, n) : null; };
    const withIds = entry.combinable && arr(entry.combinable.with).filter(name);
    if (withIds && withIds.length) row(T('אפשר יחד עם', 'Works together with'), h('div', {class: 'v6-chips'}, withIds.map(chip)));
    const notWith = entry.combinable && arr(entry.combinable.notWith).filter(name);
    if (notWith && notWith.length) row(T('לא יחד עם', 'Not together with'), h('div', {class: 'v6-chips'}, notWith.map(chip)));
    const rel = arr(entry.relatedIds).filter(name).filter(id => !(withIds || []).includes(id)).slice(0, 6);
    if (rel.length) row(T('קשור', 'Related'), h('div', {class: 'v6-chips'}, rel.map(chip)));
    const cts = contactsFor(entry.id).slice(0, 3);
    if (cts.length) row(T('מי מטפל', 'Who handles it'), h('ul', {class: 'v6-list'}, cts.map(c => h('li', {}, h('b', {}, L(c.name)),
      c.tel ? [' · ', h('a', {href: telHref(c.tel)}, h('bdi', {dir: 'ltr'}, c.tel))] : null,
      !c.tel && c.url ? [' · ', h('a', {href: c.url, target: '_blank', rel: 'noopener noreferrer'}, T('אתר', 'site') + ' ↗')] : null))));
    const ups = updatesFor(entry.id);
    if (ups.length) row(T('עדכונים', 'Updates'), h('ul', {class: 'v6-list'}, ups.slice(0, 2).map(u => h('li', {}, (u[isHe() ? 'he' : 'en'] || {}).title || '', u.checkedAt ? h('small', {class: 'plus-muted'}, ' · ' + fmtDate(u.checkedAt)) : null))));
    if (!rows.length) return null;
    const ver = entry.verifiedV6 || entry.verified;
    const d = h('details', {class: 'v6-facts'}, h('summary', {}, T('כמה, עד מתי ואיך מממשים', 'How much, by when, how to apply')),
      h('dl', {class: 'plus-glossary v6-dl'}, ...rows),
      ver ? h('p', {class: 'plus-muted v6-ver'}, T('נבדק במאגר: ', 'Checked in the database: ') + fmtDate(ver)) : null);
    return d;
  }

  /* status of a catalog record for this person: the engine for eligibility, the person's answers for relevance */
  function rate(rec) {
    const B = W.TCBenefits;
    let ev = null; try { ev = B && B.evaluate ? B.evaluate(rec) : null; } catch (_) {}
    const hasElig = rec.elig && Object.keys(rec.elig).some(k => k !== 'note' && k !== 'everyone');
    const score = ev ? ev.score : 0;
    if (ev && ev.status === 'hidden') return {st: 'hidden', score: 0, notes: []}; // lone-hesder
    let st = hasElig && ev ? ev.status : (score >= 2 ? 'fit' : 'check');
    if (st === 'fit' && (rec.needsCheck === true || rec.eligNote || (ev && (ev.notes || []).some(n => /^lone_type|^elig_note/.test(n))))) st = 'check';
    // a place-bound record in another region is not "for you" (folded, not hidden)
    const rg = myPlace().region, tr0 = arr(rec.tags && rec.tags.region);
    if (st !== 'no' && rg && tr0.length && tr0.indexOf('all') < 0 && tr0.indexOf(rg) < 0) st = 'other';
    return {st, score, notes: ev ? ev.notes : []};
  }
  const badgeText = (st, maybe) => st === 'fit' ? (maybe ? T('ייתכן שמתאים לך · לבדוק', 'May fit you · check') : T('מתאים לך', 'Fits you'))
    : st === 'no' ? T('לא זכאי', 'Not eligible') : st === 'other' ? T('באזור אחר', 'Another area') : T('כדאי לבדוק', 'Worth checking');

  /* labels for the machine keys and unit texts of catalog values (the databases keep them in English) */
  const VKEY = {
    abroad_months: ['חודשים בחו"ל', 'Months abroad'], arrears_months: ['חודשי פיגור בתשלום', 'Months behind on payment'], discount_pct: ['הנחה', 'Discount'],
    fee_office: ['אגרה בלשכה', 'Fee at an office'], fee_online_summer: ['אגרה באינטרנט (קיץ)', 'Online fee (summer)'], fee_online_winter: ['אגרה באינטרנט (חורף)', 'Online fee (winter)'],
    issue_weeks: ['זמן הנפקה', 'Issue time'], lost_surcharge: ['תוספת על אובדן', 'Lost-document surcharge'], max_waiting_months: ['המתנה מרבית', 'Longest wait'],
    min_days_recent_discharge: ['מינימום ימים', 'Minimum days'], min_health_only_monthly: ['מינימום לביטוח בריאות בלבד, לחודש', 'Minimum, health insurance only, a month'],
    min_total_monthly: ['תשלום מינימלי לחודש', 'Minimum payment a month'], pay_every_months: ['משלמים כל', 'Pay every'], personal_exemption: ['פטור אישי', 'Personal exemption'],
    spirits_l: ['משקאות חריפים', 'Spirits'], threshold_general: ['סף כללי', 'General threshold'], threshold_land_crossings: ['סף במעברים יבשתיים', 'Land-crossing threshold'],
    validity_years: ['תוקף', 'Valid for'], wine_l: ['יין', 'Wine'], persistence_grant: ['מענק התמדה', 'Persistence grant'], training_hours: ['שעות הכשרה', 'Training hours'],
    approval_business_days: ['זמן אישור', 'Approval time'], border_distance_km: ['מרחק מהגבול', 'Distance from the border'], fast_permit_days: ['היתר מזורז', 'Fast permit'],
    grace_months: ['גרייס', 'Grace period'], hourly_self_payment: ['השתתפות עצמית לשעה', 'Self-payment an hour'], hours: ['שעות', 'Hours'], hours_max: ['עד שעות', 'Up to hours'],
    interest_over_prime: ['ריבית מעל הפריים', 'Interest over prime'], max_amount: ['סכום מרבי', 'Maximum amount'], max_amount_long: ['סכום מרבי (ארוך)', 'Maximum (long)'],
    max_amount_medium: ['סכום מרבי (בינוני)', 'Maximum (medium)'], max_business_turnover: ['מחזור עסקי מרבי', 'Maximum turnover'], max_collateral_percent: ['בטחונות עד', 'Collateral up to'],
    max_investment_percent: ['מימון עד', 'Funding up to'], max_invoices_per_request: ['חשבוניות בכל בקשה', 'Invoices per request'], max_loan: ['הלוואה מרבית', 'Largest loan'],
    max_turnover: ['מחזור מרבי', 'Maximum turnover'], max_turnover_percent: ['עד אחוז מהמחזור', 'Up to share of turnover'], min_business_years: ['ותק עסק מינימלי', 'Minimum business age'],
    min_exports_usd: ['ייצוא מינימלי', 'Minimum exports'], min_reserve_days: ['ימי מילואים מינימום', 'Minimum reserve days'], min_share_percent: ['אחזקה מינימלית', 'Minimum share'],
    own_equity_percent: ['הון עצמי', 'Own equity'], post_office_cash_max: ['מזומן בדואר עד', 'Post-office cash up to'], repay_months: ['החזר', 'Repayment'], repay_years: ['החזר', 'Repayment'],
    repay_years_max: ['החזר עד', 'Repayment up to'], self_payment: ['השתתפות עצמית', 'Self-payment'], self_payment_combat_lone: ['השתתפות עצמית ללוחמים ובודדים', 'Self-payment, combat and lone'],
    alt_min_days: ['מינימום ימים (חלופה)', 'Minimum days (alternative)'], credits: ['נקודות זכות', 'Credits'], form: ['טופס', 'Form'], form_830_business_days: ['טיפול בטופס 830', 'Form 830 handling'],
    idf_professions_trained: ['מקצועות שמוכשרים בצה"ל', 'Professions trained in the IDF'], min_age_after_regular_service: ['גיל מינימלי', 'Minimum age'],
    min_consecutive_days: ['ימים רצופים מינימום', 'Minimum days in a row'], min_days: ['מינימום ימים', 'Minimum days'], min_experience_years: ['ניסיון מינימלי', 'Minimum experience'],
    recognized_professions: ['מקצועות מוכרים', 'Recognised professions'], study_hours: ['שעות לימוד', 'Study hours'], distance_km: ['מרחק', 'Distance'], full_grant: ['מענק מלא', 'Full grant'],
    full_months: ['חודשים למענק מלא', 'Months for the full grant'], hours_per_day_typical: ['שעות ביום (בדרך כלל)', 'Hours a day (typical)']
  };
  // unit texts → [Hebrew label (when the unit text itself is the label), Hebrew unit word]
  const VUNIT = {
    'ILS': ['', '₪'], 'USD': ['', '$'], 'percent': ['', '%'], '%': ['', '%'], 'days': ['', 'ימים'], 'work days': ['', 'ימי עבודה'], 'years': ['', 'שנים'], 'hours': ['', 'שעות'],
    'months': ['', 'חודשים'], 'weeks': ['', 'שבועות'], 'km': ['', 'ק"מ'], 'L': ['', 'ליטר'], 'form': ['', ''], 'invoices': ['', ''], 'credits': ['', ''],
    'ILS per hour plus VAT': ['', '₪ לשעה + מע"מ'], 'ILS per hour before VAT': ['', '₪ לשעה לפני מע"מ'], 'months of work before eligibility': ['', 'חודשי עבודה לפני הזכאות'],
    'ILS/month gross': ['', '₪ לחודש, ברוטו'], 'ILS/hour gross': ['', '₪ לשעה, ברוטו'], 'ILS/day gross': ['', '₪ ליום, ברוטו'],
    'hours/week': ['שבוע עבודה', 'שעות בשבוע'], 'max overtime hours/week': ['שעות נוספות בשבוע, לכל היותר', 'שעות'], 'max work hours/day': ['שעות עבודה ביום, לכל היותר', 'שעות'],
    'hours = full day (private sector, 5-day week)': ['יום עבודה מלא (מגזר פרטי, 5 ימים)', 'שעות'], 'percent pay (lower overtime rate)': ['תשלום על שעות נוספות (הראשונות)', '%'],
    'percent pay (higher overtime rate)': ['תשלום על שעות נוספות (מעבר לכך)', '%'], 'hours rest/week': ['מנוחה שבועית', 'שעות'], 'minimum percent pay for work on weekly rest': ['תשלום על עבודה ביום המנוחה, לפחות', '%'],
    'ILS per recuperation day, private sector': ['דמי הבראה ליום, מגזר פרטי', '₪'], 'ILS per recuperation day, public sector': ['דמי הבראה ליום, מגזר ציבורי', '₪'], 'ILS/day maximum': ['לכל היותר ליום', '₪'],
    'min work days for hourly/daily workers to get leave': ['ימי עבודה כדי לצבור חופשה (שעתיים/יומיים)', 'ימים'], 'percent extra pay if employed less than 75 days': ['תוספת למי שעבד פחות מ-75 ימים', '%'],
    'years back you can claim unused leave': ['אפשר לתבוע חופשה שלא נוצלה, שנים אחורה', 'שנים'], 'sick days accrued per full month': ['ימי מחלה שנצברים לכל חודש מלא', 'ימים'],
    'max accrued sick days': ['ימי מחלה שאפשר לצבור, לכל היותר', 'ימים'], 'percent pay day 1': ['תשלום ביום המחלה הראשון', '%'], 'percent pay days 2-3': ['תשלום בימים 2–3', '%'], 'percent pay from day 4': ['תשלום מהיום הרביעי', '%'],
    'sick days per month for staffing-agency and security workers': ['ימי מחלה לחודש (חברות כוח אדם ואבטחה)', 'ימים'], 'percent of salary total': ['סך הכול מהשכר', '%'], 'percent employee': ['חלק העובד', '%'],
    'percent employer (savings)': ['חלק המעסיק (תגמולים)', '%'], 'percent employer (severance)': ['חלק המעסיק (פיצויים)', '%'], 'min age men': ['גיל מינימלי (גברים)', ''], 'min age women': ['גיל מינימלי (נשים)', ''],
    'waiting months if no previous pension plan': ['המתנה למי שלא הייתה לו פנסיה', 'חודשים'], 'percent employer monthly severance component': ['רכיב פיצויים חודשי של המעסיק', '%'],
    'days after pay date (latest)': ['תשלום השכר עד', 'ימים אחרי מועד התשלום'], 'max ILS compensation per missing payslip': ['פיצוי על תלוש חסר, עד', '₪'],
    'sick days/month in security and staffing agencies': ['ימי מחלה לחודש (אבטחה וכוח אדם)', 'ימים'], 'max accrued sick days in security': ['ימי מחלה לצבירה באבטחה, לכל היותר', 'ימים'],
    'overtime hours/day allowed in security and in hotels, restaurants and cafes': ['שעות נוספות ביום (אבטחה, מלונות ומסעדות)', 'שעות']
  };
  function valLabel(v) {
    const k = v.key && VKEY[v.key], u = v.unit && VUNIT[v.unit];
    if (k) return isHe() ? k[0] : k[1];
    if (u && u[0]) return isHe() ? u[0] : String(v.unit);
    return isHe() ? '' : (v.key ? String(v.key).replace(/_/g, ' ') : '');
  }
  function unitWord(unit) {
    if (!unit) return '';
    const u = VUNIT[unit];
    if (isHe()) return u ? u[1] : (/^ILS/.test(unit) ? '₪' : /^percent/.test(unit) ? '%' : '');
    return u && (u[1] === '₪' || u[1] === '%' || u[1] === '$') && !u[0] ? u[1] : (u && u[0] ? (/^ILS|₪/.test(u[1]) ? '₪' : u[1] === '%' ? '%' : '') : unit.replace(/^ILS/, '₪'));
  }

  // a short line for the chat context: the professions that fit the person best (only when that file was opened)
  function aiContext() {
    try {
      const pd = cache.professions && cache.professions.__v; if (!pd) return '';
      const s = soft() || {}, top = pd.professions.map(p => ({p, sc: (arr(s.fields).indexOf(p.field) >= 0 ? 4 : 0) + 2 * overlap(p.likes, s.likes)})).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 5);
      return top.length ? 'Professions from the app database that fit the stated field (pay = Avodata average, not an offer): ' + top.map(x => x.p.title.en + (x.p.earnings && x.p.earnings.averageMonthly ? ' (~' + x.p.earnings.averageMonthly + ' ILS/month)' : '')).join('; ') + '.' : '';
    } catch (_) { return ''; }
  }
  W.MomentumV6 = {aiContext, L, neutral, num, fmtDate, load, amountText, deadlineText, relText, personalDate, benefitFacts, contactsFor, updatesFor, loadFeed, rate, badgeText, myPlace};

  /* =============================== pages =============================== */
  W.MomentumCatalogs = function (ctx) {
    const {h, btn, tr, he, P, store, toast, saveAction, showPage, section} = ctx;
    // a link from the data is a real web address or nothing (scan, 2 Dec 2026: "www.…" without https, or an address instead of a site)
    const webUrl = u => { u = String(u || '').trim(); if (/^https?:\/\//i.test(u)) return u; if (/^www\.[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u)) return 'https://' + u; return ''; };
    const ext = (label, url) => !webUrl(url) ? null : h('a', {class: 'plus-link', href: webUrl(url), target: '_blank', rel: 'noopener noreferrer'}, label + ' ↗');
    const note = text => h('p', {class: 'plus-muted'}, text);
    const FIELD = (W.TCBenefits && W.TCBenefits.tagLabels && W.TCBenefits.tagLabels.fields) || {};
    const AUD = (W.TCBenefits && W.TCBenefits.tagLabels && W.TCBenefits.tagLabels.audience) || {};
    const fieldName = f => FIELD[f] ? tr(FIELD[f][1], FIELD[f][0]) : f;

    /* what the person said they enjoy (guided answers) → the v6 "likes" tags */
    W.MomentumLikes = function () {
      const a = (P.guided && P.guided.answers) || {}, out = new Set();
      const map = {people: ['people'], hands: ['hands'], think: ['tech', 'precision'], out: ['outdoors'], create: ['creative']};
      (map[a['unsure.likes']] || []).forEach(x => out.add(x));
      if (a['pref.do'] && a['pref.do'] !== 'idk') out.add(a['pref.do']);
      ['study.field', 'job.field'].forEach(k => { if (['hands', 'tech', 'people', 'creative', 'business', 'safety'].includes(a[k])) out.add(a[k]); }); // the field answer stands for "what you enjoy" when that question is skipped as a twin
      Object.keys(a).forEach(k => {
        if (/^hands\./.test(k)) out.add('hands'); if (/^tech\./.test(k)) out.add('tech'); if (/^people\./.test(k)) out.add('people');
        if (/^creative\./.test(k)) out.add('creative'); if (/^safety\./.test(k)) out.add('safety');
      });
      return [...out];
    };

    // where / how physical / when — from the same guided answers (v6 tags workplace, physical, schedule)
    W.MomentumPrefs = function () {
      const a = (P.guided && P.guided.answers) || {};
      const sched = a['pref.schedule'] === 'flexible' ? ['flexible', 'day', 'evening', 'online'] : (a['pref.schedule'] ? [a['pref.schedule']] : []);
      return {workplace: a['pref.place'] && a['pref.place'] !== 'any' ? [a['pref.place']] : [], physical: a['pref.physical'] ? [a['pref.physical']] : [], schedule: sched};
    };
    const loading = () => h('p', {class: 'plus-muted v6-loading', 'aria-live': 'polite'}, tr('Loading…', 'טוען…'));
    const failed = retry => h('div', {class: 'plus-card'}, note(tr('Could not load the list. Check the connection and try again.', 'לא הצלחנו לטעון את הרשימה. כדאי לבדוק את החיבור ולנסות שוב.')), btn(tr('Try again', 'לנסות שוב'), retry, 'plus-btn'));
    const srcLine = (sources, verified) => {
      const s = arr(sources)[0];
      const name = s && s.name ? L(s.name) : (s && s.url ? srcHost(s.url) : '');
      const ver = verified || (s && s.verified);
      if (!name && !ver) return null;
      return h('p', {class: 'plus-muted v6-src'}, (name ? tr('Source: ', 'מקור: ') + name : '') + (ver ? (name ? ' · ' : '') + tr('checked ', 'נבדק ') + fmtDate(ver) : ''),
        s && s.url ? [' ', h('a', {href: s.url, target: '_blank', rel: 'noopener noreferrer', class: 'plus-link'}, tr('source', 'למקור') + ' ↗')] : null);
    };
    const checkLine = r => (r.needsCheck === true || (r.needsCheck && typeof r.needsCheck === 'object')) ? h('p', {class: 'v6-check'},
      r.needsCheckNote && !(isHe() && typeof r.needsCheckNote === 'string' && !/[\u0590-\u05FF]/.test(r.needsCheckNote)) ? L(r.needsCheckNote) : /* an English-only internal note never shows on the Hebrew site (scan, 2 Dec 2026) */ (r.needsCheck && typeof r.needsCheck === 'object' && (r.needsCheck.he || r.needsCheck.en) ? L(r.needsCheck) : tr('Some details were not checked yet — worth confirming with them.', 'חלק מהפרטים עוד לא נבדקו — כדאי לוודא מולם.'))) : null;
    const badge = (st, maybe) => h('span', {class: 'bn-badge bn-badge-' + (st === 'other' ? 'no' : st)}, badgeText(st, maybe));
    const addTask = (title, details) => btn(tr('Add to my tasks', 'להוסיף למשימות שלי'), () => { try { saveAction(title, details); toast(tr('Added to your tasks', 'נוסף למשימות שלך')); } catch (_) {} }, 'plus-link');
    // a value: its label (by key or by the unit text), the number (or range) and the unit, with the date it applies from
    const valuesLine = r => {
      const vs = arr(r.values).filter(v => v && (v.value != null || v.min != null || v.max != null));
      if (!vs.length) return [];
      const rows = [];
      vs.forEach(v => {
        const lab = valLabel(v);
        if (isHe() && !lab && vs.length > 1) return; // a bare number among several would be unclear: the description covers it
        const n = v.value != null ? (typeof v.value === 'number' ? num(v.value) : L(v.value)) : [v.min, v.max].filter(x => x != null).map(num).join('–');
        rows.push(h('dt', {}, lab || L(r.title)), h('dd', {}, h('b', {}, n), ' ' + unitWord(v.unit),
          v.effectiveFrom ? h('small', {class: 'plus-muted'}, tr(' · from ', ' · מ-') + fmtDate(v.effectiveFrom)) : null,
          v.asOf ? h('small', {class: 'plus-muted'}, tr(' · as of ', ' · נכון ל-') + fmtDate(v.asOf)) : null,
          Lh(v.note) ? h('small', {class: 'plus-muted'}, ' · ' + Lh(v.note)) : null));
      });
      return rows.length ? [h('dl', {class: 'plus-glossary v6-dl v6-values'}, ...rows)] : [];
    };
    const goBenefit = id => { if (W.TCBenefits && W.TCBenefits.byId(id)) { W.__v6Focus = id; showPage('matches'); } };
    /* Every database links to every other (owner, 2 Dec 2026): a related id opens the record wherever it lives —
       a benefit, a scholarship, a contact, a course, a profession, an institution, a date, a mentoring or volunteering
       place, a business programme, a right at work, preferred work, a cost, a trip item or a military recognition. */
    const XPAGE = [[/^dl_/, 'deadlines', 'calendar'], [/^mentor_/, 'mentoring', 'mentoring'], [/^vol_/, 'volunteering', 'volunteering'], [/^ent_/, 'entrepreneurship', 'entrepreneurship'],
      [/^wr_/, 'workerrights', 'workerrights'], [/^pw_/, 'prefwork', 'prefwork'], [/^mr_/, 'milrecog', 'milrecog'], [/^col_/, 'costliving', 'costliving'], [/^trip_/, 'bigtrip', 'bigtrip'],
      [/^inst_/, 'institutions', 'degrees'], [/^(labor|mod)_/, 'courses', 'courses'], [/^emp_/, 'employers', 'employers']];
    const recsIn = d => d ? (d.records || d.courses || d.programs || d.professions || []) : [];
    const loaded = name => cache[name] && cache[name].__v;
    function xref(id) {
      const B = W.TCBenefits;
      if (B && B.byId && B.byId(id)) return {page: 'matches', title: L(B.byId(id).title), benefit: true};
      const S = (W.TC_V6_SCHOLARSHIPS && W.TC_V6_SCHOLARSHIPS.items) || []; const sc = S.find(x => x.id === id); if (sc) return {page: 'scholarships', title: L(sc.name)};
      const C = (W.TC_V6_CONTACTS && W.TC_V6_CONTACTS.contacts) || []; const ct = C.find(x => x.id === id); if (ct) return {page: 'contacts', title: L(ct.name)};
      const m = XPAGE.find(([re]) => re.test(id));
      if (m) { const r = recsIn(loaded(m[1])).find(x => x.id === id); return {page: m[2], file: m[1], title: r ? L(r.title) : ''}; }
      const pr = recsIn(loaded('professions')).find(x => x.id === id); if (pr) return {page: 'professions', title: L(pr.title), prof: true};
      return {file: 'professions', page: 'professions', title: '', prof: true, maybe: true};
    }
    // open a record on its page, scrolled to and marked
    function goX(id) {
      const x = xref(id); if (!x || !x.page) return;
      if (x.benefit) return goBenefit(id);
      if (x.prof) { profView = profPending = id; showPage('professions'); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} return; }
      W.__xFocus = id; showPage(x.page);
      let n = 0; const t = setInterval(() => { n++; const el = document.querySelector('[data-xid="' + (W.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
        if (el) { clearInterval(t); W.__xFocus = ''; let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } if (el.tagName === 'DETAILS') el.open = true;
          try { el.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (_) {} el.classList.add('v6-focus'); setTimeout(() => el.classList.remove('v6-focus'), 2400); }
        else if (n > 40) { clearInterval(t); W.__xFocus = ''; } }, 100);
    }
    try { W.MomentumXref = {go: goX, of: xref}; } catch (_) {}
    // chips for related records from any database; a name not loaded yet is filled in when its file arrives
    function xChips(ids, max) {
      ids = arr(ids).filter((id, i, a) => id && a.indexOf(id) === i);
      if (!ids.length) return null;
      const box = h('div', {class: 'v6-chips'}); let shown = 0;
      ids.forEach(id => { if (shown >= (max || 6)) return; const x = xref(id); if (!x) return;
        const b = h('button', {type: 'button', class: 'plus-chip v6-rel', onclick: () => goX(id)}, x.title || '…');
        if (!x.title && x.file) { load(x.file).then(() => { const y = xref(id); if (y && y.title && !y.maybe) b.textContent = y.title; else b.remove(); }).catch(() => b.remove()); }
        else if (!x.title) return;
        box.append(b); shown++; });
      return shown ? box : null;
    }
    const relChips = r => { const c = xChips(r.relatedIds, 6); return c ? h('div', {class: 'v6-rel-wrap'}, h('small', {class: 'plus-muted v6-rel-h'}, tr('Related', 'קשור')), c) : null; };

    /* a generic catalog list: fits first, then worth checking, the rest folded at the end */
    function catalogList(records, cfg) {
      const rated = records.map(r => Object.assign({r}, rate(r))).filter(x => x.st !== 'hidden');
      const by = (a, b) => (b.score - a.score) || String(L(a.r.title)).localeCompare(String(L(b.r.title)), he() ? 'he' : 'en');
      const fits = rated.filter(x => x.st === 'fit').sort(by), check = rated.filter(x => x.st === 'check').sort(by);
      const rest = rated.filter(x => x.st === 'no' || x.st === 'other').sort(by);
      const card = x => {
        const r = x.r, extra = cfg.extra ? cfg.extra(r) : null;
        return h('article', {class: 'plus-card v6-card v6-' + x.st, 'data-xid': r.id},
          h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, L(r.title)), badge(x.st, r.elig && r.elig.maybe)),
          cfg.catLabel && cfg.catLabel(r) ? h('p', {class: 'bn-cat'}, cfg.catLabel(r)) : null,
          r.desc ? h('p', {class: 'bn-desc'}, L(r.desc)) : null,
          ...valuesLine(r), extra,
          r.elig && Lh(r.elig.note) ? h('p', {class: 'plus-muted'}, tr('Condition: ', 'תנאי: ') + Lh(r.elig.note)) : null,
          checkLine(r), relChips(r), srcLine(r.sources, r.verified),
          h('div', {class: 'plus-row bn-actions'},
            r.phone ? h('a', {class: 'plus-btn primary plus-call', href: telHref(r.phone)}, h('bdi', {dir: 'ltr'}, String(r.phone))) : null,
            r.url ? ext(tr('Official site', 'לאתר'), r.url) : null,
            addTask(L(r.title), [L(r.desc), r.url || '', r.phone || ''].filter(Boolean).join('\n'))));
      };
      const out = h('div', {class: 'v6-list-wrap'});
      // the "fits you / worth checking / everything" filter above the list shows one group at a time (owner, 2 Dec 2026)
      if (cfg.only === 'fit') { out.append(...fits.map(card)); if (!fits.length) out.append(note(tr('Nothing here fits your details for sure yet — try "Worth checking".', 'עדיין אין כאן משהו שבטוח מתאים לפרטים שלך — אפשר לנסות "כדאי לבדוק".'))); return out; }
      if (cfg.only === 'check') { out.append(...check.slice(0, cfg.cap || 400).map(card)); if (!check.length) out.append(note(tr('Nothing to check here.', 'אין כאן מה לבדוק.'))); return out; }
      if (fits.length) out.append(h('h2', {class: 'v6-h'}, tr('Fits you', 'מתאים לך') + ' · ' + fits.length), ...fits.map(card));
      if (check.length) out.append(h('h2', {class: 'v6-h'}, tr('Worth checking', 'כדאי לבדוק') + ' · ' + check.length), ...check.slice(0, cfg.cap || 400).map(card));
      if (rest.length) out.append(h('details', {class: 'plus-card bn-nogroup'}, h('summary', {}, tr('Not for you by your details, or in another area', 'לא מתאים לפי הפרטים, או באזור אחר') + ' · ' + rest.length), ...rest.map(card)));
      if (!records.length) out.append(note(tr('Nothing here yet.', 'אין כאן עדיין כלום.')));
      return out;
    }
    /* a page: load the file, chips by category, a search, then the list */
    function catalogPage(cfg) {
      const wrap = h('div', {class: 'v6-page'}, cfg.intro ? h('p', {class: 'plus-pill'}, cfg.intro) : null);
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load(cfg.file).then(doc => {
          const recs = cfg.records ? cfg.records(doc) : doc.records;
          const cats = cfg.cats ? Object.keys(cfg.cats).filter(c => recs.some(r => r.cat === c)) : [];
          // the filters are remembered for each list (declutter brief P13); a link from another database still shows everything
          const FK = 'cat:' + (cfg.id || cfg.file || 'list');
          const saved = (P.uiFilters && P.uiFilters[FK]) || {};
          let cat = cats.indexOf(saved.cat) >= 0 ? saved.cat : '', q = typeof saved.q === 'string' ? saved.q : '', fitF = W.__xFocus ? null : (['fit', 'check', 'all'].indexOf(saved.fitF) >= 0 ? saved.fitF : null);
          const remember = () => { try { P.uiFilters = Object.assign({}, P.uiFilters || {}, {[FK]: {cat, q: q.slice(0, 60), fitF}}); store(); } catch (_) {} };
          const search = h('input', {type: 'search', placeholder: tr('Search…', 'חיפוש…'), 'aria-label': tr('Search', 'חיפוש'), value: q});
          const chips = h('div', {class: 'plus-row v6-filter'});
          const fitRow = h('div', {class: 'plus-row v6-filter v6-fit-filter', role: 'group', 'aria-label': tr('Benefits that fit me', 'הטבות שמתאימות לי')});
          const list = h('div');
          const paint = () => {
            // fits you · worth checking · everything — "fits you" first when something fits (owner: "show me only what fits")
            const qq0 = q.trim().toLowerCase();
            const inCat = recs.filter(r => (!cat || r.cat === cat) && (!qq0 || JSON.stringify([r.title, r.desc, r.city, r.activityType]).toLowerCase().indexOf(qq0) >= 0));
            const sts = inCat.map(r => rate(r).st).filter(x => x !== 'hidden'), nFit = sts.filter(x => x === 'fit').length, nCheck = sts.filter(x => x === 'check').length;
            // a link from another database to one record here shows everything, so that record is on screen
            if (fitF == null) fitF = (W.__xFocus && recs.some(r => r.id === W.__xFocus)) ? 'all' : nFit ? 'fit' : 'all';
            const fchip = (v, label, n) => h('button', {type: 'button', class: 'plus-chip' + (fitF === v ? ' on' : ''), 'aria-pressed': String(fitF === v), onclick: () => { fitF = v; remember(); paint(); }}, label + ' · ' + n);
            fitRow.replaceChildren(fchip('fit', tr('Fits you', 'מתאים לך'), nFit), fchip('check', tr('Worth checking', 'כדאי לבדוק'), nCheck), fchip('all', tr('Everything', 'הכול'), sts.length));
            chips.replaceChildren(...(cats.length > 1 ? [''].concat(cats).map(c => h('button', {type: 'button', class: 'plus-chip' + (cat === c ? ' on' : ''), 'aria-pressed': String(cat === c), onclick: () => { cat = c; remember(); paint(); }},
              c ? cfg.cats[c] : tr('All', 'הכול'))) : []));
            const qq = q.trim().toLowerCase();
            const shown = recs.filter(r => (!cat || r.cat === cat) && (!qq || JSON.stringify([r.title, r.desc, r.city, r.activityType]).toLowerCase().indexOf(qq) >= 0));
            list.replaceChildren(catalogList(shown, Object.assign({}, cfg, {only: fitF})));
          };
          search.addEventListener('input', () => { q = search.value; remember(); paint(); });
          body.replaceChildren(...(cfg.top ? [cfg.top(doc)] : []), h('div', {class: 'plus-search'}, search), fitRow, chips, list,
            doc.summary && doc.summary.missingSources ? note(L(doc.summary.missingSources)) : null);
          paint();
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- professions: "what should I study / which job fits me" ---------------- */
    let profView = '', profPending = '';
    function profScore(p, s) {
      s = s || soft() || {};
      let sc = 0;
      if (arr(s.fields).indexOf(p.field) >= 0) sc += 4;
      sc += 2 * overlap(p.likes, s.likes) + overlap(p.workplace, s.workplace) + (s.physical && s.physical.length ? (p.physical === s.physical[0] ? 1 : (s.physical[0] === 'low' && p.physical === 'high' ? -2 : 0)) : 0);
      sc += overlap(p.tags && p.tags.goals, s.goals) + overlap(p.tags && p.tags.nowStatus, s.nowStatus) + overlap(p.tags && p.tags.needs, s.needs);
      return sc;
    }
    const payText = e => {
      if (!e) return '';
      const st = e.startMonthly, ex = e.experiencedMonthly;
      const rng = r => r && r.min != null ? (r.max != null && r.max !== r.min ? num(r.min) + '–' + num(r.max) : num(r.min)) + ' ₪' : '';
      if (st && st.min != null) return tr('Start ', 'בהתחלה ') + rng(st) + (ex && ex.min != null ? tr(' · experienced ', ' · עם ניסיון ') + rng(ex) : '');
      if (e.averageMonthly) return tr('Average ', 'ממוצע ') + num(e.averageMonthly) + ' ₪';
      return '';
    };
    function profCourses(p, courses) {
      const ids = new Set(); arr(p.paths).forEach(x => arr(x.courseIds).forEach(id => ids.add(id)));
      return courses.filter(c => ids.has(c.id) || c.professionId === p.id || arr(c.alsoProfessionIds).indexOf(p.id) >= 0);
    }
    function courseCard(c, opts) {
      opts = opts || {};
      const r = rate(c), cost = c.cost || {};
      const lines = [];
      const add = (k, v) => { if (v) lines.push(h('dt', {}, k), h('dd', {}, v)); };
      const sp = cost.selfPay != null ? num(cost.selfPay) + ' ₪' + (cost.selfPayCombat != null && cost.selfPayCombat !== cost.selfPay ? tr(' (combat / lone: ', ' (לוחמים ובודדים: ') + num(cost.selfPayCombat) + ' ₪)' : '') : '';
      add(tr('You pay', 'השתתפות עצמית'), c.free ? tr('Free (per the source)', 'בחינם (לפי המקור)') : sp || (c.costNeedsCheck ? h('span', {class: 'v6-check'}, tr('No published price — ask the school', 'לא פורסם מחיר — לשאול את בית הספר')) : ''));
      if (cost.full != null) add(tr('Full price', 'מחיר מלא'), num(cost.full) + ' ₪');
      const dur = [c.durationMonths ? tr(c.durationMonths + ' months', c.durationMonths + ' חודשים') : '', c.durationHours ? tr(c.durationHours + ' hours', c.durationHours + ' שעות') : ''].filter(Boolean).join(' · ');
      add(tr('Length', 'משך'), dur);
      const SCHED = {day: tr('Daytime', 'בוקר'), evening: tr('Evenings', 'ערב'), online: tr('Online', 'אונליין'), mixed: tr('Mixed', 'משולב')};
      add(tr('When', 'מתי'), [c.schedule ? SCHED[c.schedule] || c.schedule : '', arr(c.startDates).length ? tr('starts ', 'מתחיל ') + arr(c.startDates).slice(0, 2).map(fmtDate).join(', ') : '',
        c.applyBy ? tr('apply by ', 'הרשמה עד ') + fmtDate(c.applyBy) : ''].filter(Boolean).join(' · '));
      const where = arr(c.locations).map(l => isHe() ? l.city : (l.cityEn || l.city)).filter(Boolean);
      add(tr('Where', 'איפה'), where.slice(0, 5).join(', ') + (where.length > 5 ? tr(' and ' + (where.length - 5) + ' more', ' ועוד ' + (where.length - 5)) : ''));
      if (arr(c.schools).length) { const sc = arr(c.schools), me = myPlace(); const near = sc.filter(x => me.name && x.city === me.name);
        add(tr('Schools', 'בתי ספר'), (near.length ? near : sc).slice(0, 4).map(x => x.name + (x.city ? ' (' + x.city + ')' : '')).join(' · ') + (sc.length > 4 && !near.length ? tr(' and ' + (sc.length - 4) + ' more', ' ועוד ' + (sc.length - 4)) : '')); }
      const pre = c.prerequisites || {};
      add(tr('Entry', 'תנאי קבלה'), [pre.bagrut ? L(pre.bagrut) : '', pre.age ? L(pre.age) : '', pre.english ? L(pre.english) : '', pre.other ? L(pre.other) : ''].filter(Boolean).join(' · '));
      if (c.credential) add(tr('Certificate', 'תעודה'), L(c.credential) || [c.credential.he, c.credential.en].filter(Boolean)[0]);
      if (c.applyWindow && c.applyWindow.daysAfterDischarge) add(tr('Window', 'חלון זכאות'), relText(c.applyWindow.daysAfterDischarge));
      if (c.salaryAfter && c.salaryAfter.min != null) add(tr('Pay in the profession', 'שכר במקצוע'), num(c.salaryAfter.min) + (c.salaryAfter.max != null && c.salaryAfter.max !== c.salaryAfter.min ? '–' + num(c.salaryAfter.max) : '') + ' ₪ ' + tr('(Avodata ' + (c.salaryAfter.year || '') + ', the profession\'s average — not a result of this course)', '(עבודאטה ' + (c.salaryAfter.year || '') + ', ממוצע במקצוע — לא תוצאה של הקורס)'));
      const ST = {open: tr('Registration open', 'ההרשמה פתוחה'), closed: tr('Registration closed (may reopen)', 'ההרשמה נסגרה (ייתכן שתיפתח שוב)'), dates_passed: tr('Listed dates passed', 'המועדים שפורסמו עברו'),
        listed: tr('Listed by the Ministry of Labor', 'מופיע ברשימת משרד העבודה'), info: tr('Information page', 'עמוד מידע'), old: tr('Old page', 'עמוד ישן')};
      return h('article', {class: 'plus-card v6-card v6-course v6-' + r.st, 'data-xid': c.id},
        h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, L(c.title)), badge(r.st)),
        h('p', {class: 'bn-cat'}, [c.status && ST[c.status] ? ST[c.status] : '', c.provider ? L(c.provider) : ''].filter(Boolean).join(' · ')),
        opts.short ? null : h('details', {class: 'plus-sch-more'}, h('summary', {}, tr('What the course is', 'מה הקורס')), h('p', {}, L(c.desc))),
        lines.length ? h('dl', {class: 'plus-glossary v6-dl'}, ...lines) : null,
        c.elig && Lh(c.elig.note) ? h('p', {class: 'plus-muted'}, tr('Who: ', 'למי: ') + Lh(c.elig.note)) : null,
        srcLine([c.source], c.verified),
        h('div', {class: 'plus-row bn-actions'}, c.source && c.source.url ? ext(tr('Course page', 'לעמוד הקורס'), c.source.url) : null,
          addTask(tr('Check the course: ', 'לבדוק את הקורס: ') + L(c.title), [c.source && c.source.url, c.applyBy ? tr('Apply by ', 'הרשמה עד ') + fmtDate(c.applyBy) : ''].filter(Boolean).join('\n')),
          !opts.inProf && c.professionId ? btn(tr('The profession', 'למקצוע') + (he() ? ' ‹' : ' ›'), () => { profView = profPending = c.professionId; showPage('professions'); }, 'plus-link') : null),
        opts.inProf ? null : xChips(arr(c.alsoProfessionIds), 3));
    }
    function profDetail(p, all, courses, back) {
      const e = p.earnings || {}, env = p.environment || {}, req = p.requirements || {};
      const cs = profCourses(p, courses).map(c => Object.assign({c}, rate(c))).sort((a, b) => ({fit: 0, check: 1, other: 2, no: 3}[a.st] - {fit: 0, check: 1, other: 2, no: 3}[b.st]) || (b.score - a.score));
      const dl = [];
      const add = (k, ...v) => { if (v.filter(Boolean).length) dl.push(h('dt', {}, k), h('dd', {}, ...v)); };
      const pay = payText(e);
      add(tr('Pay (gross, a month)', 'שכר (ברוטו, לחודש)'), pay || h('span', {class: 'v6-check'}, tr('No official pay data — worth asking employers', 'אין נתון שכר רשמי — כדאי לשאול מעסיקים')),
        pay && e.year ? h('small', {class: 'plus-muted'}, tr(' · Avodata (Ministry of Labor, CBS data ' + e.year + ')', ' · עבודאטה (משרד העבודה, נתוני למ"ס ' + e.year + ')')) : null);
      if (e.notes && e.notes.entry && pay) add('', h('small', {class: 'plus-muted'}, L(e.notes.entry)));
      const IO = {indoor: tr('Indoors', 'בפנים'), outdoor: tr('Outdoors', 'בחוץ'), mixed: tr('Inside and outside', 'בפנים ובחוץ')};
      const SH = {day: tr('Day hours', 'שעות יום'), shifts: tr('Shifts', 'משמרות'), mixed: tr('Mixed hours', 'שעות משתנות'), night: tr('Nights', 'לילות')};
      add(tr('The work', 'איך העבודה'), [env.place ? L(env.place) : '', env.indoorOutdoor ? IO[env.indoorOutdoor] || '' : '', env.shifts ? SH[env.shifts] || '' : '',
        env.weeklyHours && env.weeklyHours.value ? tr('about ' + Math.round(env.weeklyHours.value) + ' hours a week', 'כ-' + Math.round(env.weeklyHours.value) + ' שעות בשבוע') : '',
        env.heights ? tr('work at height', 'עבודה בגובה') : '', env.hazards ? L(env.hazards) : ''].filter(Boolean).join(' · '));
      if (arr(env.whereInIsrael).length) add(tr('Where the jobs are', 'איפה העבודה'), arr(env.whereInIsrael).slice(0, 3).map(w => L(w) + ' ' + w.sharePct + '%').join(' · '));
      if (env.selfEmployedShare != null) add(tr('Self-employed', 'עצמאים'), num(env.selfEmployedShare) + '%');
      add(tr('Entry', 'תנאים'), [req.age ? L(req.age) : '', req.education ? L(req.education) : '', req.english ? L(req.english) : ''].filter(Boolean).join(' · '));
      if (req.license) add(tr('Licence', 'רישיון'), L(req.license) + (req.license.issuer ? ' · ' + req.license.issuer : ''));
      else if (p.licenseNeedsCheck) add(tr('Licence', 'רישיון'), h('span', {class: 'v6-check'}, tr('Not checked — worth asking', 'לא נבדק — כדאי לברר')));
      if (p.demand && p.demand.outlook) add(tr('Demand', 'ביקוש'), L(p.demand.outlook), p.demand.salaryCompare ? h('small', {class: 'plus-muted'}, ' · ' + L(p.demand.salaryCompare)) : null);
      if (p.requirements && arr(p.requirements.fromCourses).length) add(tr('In the courses', 'בקורסים'), arr(p.requirements.fromCourses).map(L).join(' · '));
      const wrap = h('div', {class: 'v6-page v6-prof'},
        btn((he() ? '› ' : '‹ ') + tr('All professions', 'כל המקצועות'), back, 'plus-link v6-back'),
        h('h2', {class: 'v6-prof-title'}, L(p.title)), h('p', {class: 'bn-cat'}, fieldName(p.field)),
        h('p', {}, L(p.desc)),
        dl.length ? h('dl', {class: 'plus-glossary v6-dl'}, ...dl) : null);
      if (arr(p.tasks).length) wrap.append(section(tr('What the job includes', 'מה העבודה כוללת'), h('ul', {class: 'v6-list'}, arr(p.tasks).map(t => h('li', {}, L(t))))));
      if (arr(p.licenseSteps).length) wrap.append(section(tr('Licence steps', 'השלבים לרישיון'), h('ol', {class: 'v6-steps'}, arr(p.licenseSteps).map(t => h('li', {}, L(t))))));
      if (p.progression) wrap.append(section(tr('How you can grow', 'איך מתקדמים'), h('p', {}, L(p.progression))));
      if (p.firstStep) wrap.append(section(tr('A first step', 'צעד ראשון'), h('p', {}, L(p.firstStep)),
        h('div', {class: 'plus-row'}, p.firstStep.url ? ext(tr('Open', 'לפתוח'), p.firstStep.url) : null, addTask(tr('First step: ', 'צעד ראשון: ') + L(p.title), L(p.firstStep) + (p.firstStep.url ? '\n' + p.firstStep.url : '')))));
      if (cs.length) wrap.append(h('h2', {class: 'v6-h'}, tr('Ways in · ', 'דרכים להיכנס · ') + cs.length), ...cs.map(x => courseCard(x.c, {inProf: true})));
      else wrap.append(note(tr('No linked course in the database yet. Employers often train on the job.', 'עוד אין במאגר קורס מקושר. לעיתים קרובות מעסיקים מכשירים תוך כדי עבודה.')));
      // from a profession to everything around it: degrees in the field, scholarships for it, employers in it
      (() => {
        const f = p.field; if (!f) return;
        const sch = ((W.TC_V6_SCHOLARSHIPS && W.TC_V6_SCHOLARSHIPS.items) || []).filter(x => arr(x.studyFields).indexOf(f) >= 0).map(x => x.id);
        const box = h('div', {class: 'v6-next'});
        const row = (label, node) => { if (node) box.append(h('p', {class: 'v6-next-h'}, h('b', {}, label)), node); };
        box.append(h('div', {class: 'plus-row'},
          btn(tr('Degrees in ', 'תארים בתחום ') + fieldName(f), () => { W.__xField = f; showPage('degrees'); }, 'plus-btn'),
          btn(tr('Courses in ', 'קורסים בתחום ') + fieldName(f), () => { W.__xField = f; showPage('courses'); }, 'plus-btn')));
        row(tr('Scholarships for this field', 'מלגות לתחום הזה'), xChips(sch, 6));
        const empBox = h('div'); box.append(empBox);
        load('employers').then(D => { const ids = recsIn(D).filter(r => arr(r.tags && r.tags.fields).indexOf(f) >= 0).map(r => r.id); const c = xChips(ids, 6); if (c) empBox.append(h('p', {class: 'v6-next-h'}, h('b', {}, tr('Employers in this field', 'מעסיקים בתחום הזה'))), c); }).catch(() => {});
        wrap.append(section(tr('From here', 'ממשיכים מכאן'), box));
      })();
      const rel = arr(p.relatedIds).map(id => all.find(x => x.id === id)).filter(Boolean);
      if (rel.length) wrap.append(section(tr('Close professions', 'מקצועות קרובים'), h('div', {class: 'v6-chips'}, rel.map(x => h('button', {type: 'button', class: 'plus-chip', onclick: () => { profView = profPending = x.id; showPage('professions'); }}, L(x.title))))));
      wrap.append(srcLine(p.sources, p.verified), note(tr('Pay figures are averages of employees in the occupation group (Avodata), not an offer. Satisfaction and an official shortage list are not in the data yet.', 'נתוני השכר הם ממוצע של עובדים בקבוצת המקצוע (עבודאטה), לא הצעת שכר. שביעות רצון ורשימת מחסור רשמית עוד לא במאגר.')));
      return wrap;
    }
    function professions() {
      // a new visit (tab, menu) opens the list; a link to one profession, Back or a refresh keep it
      if (W.__mpFreshPage) profView = profPending || '';
      profPending = '';
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        Promise.all([load('professions'), load('courses')]).then(([PD, CD]) => {
          const all = PD.professions, courses = CD.courses, s = soft() || {};
          if (profView) { const p = all.find(x => x.id === profView); if (p) { body.replaceChildren(profDetail(p, all, courses, () => { profView = ''; go(); try { window.scrollTo(0, 0); } catch (_) {} })); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} return; } }
          let field = '', q = '';
          const myFields = arr(s.fields);
          const search = h('input', {type: 'search', placeholder: tr('Search a profession…', 'חיפוש מקצוע…'), 'aria-label': tr('Search professions', 'חיפוש מקצועות')});
          const chips = h('div', {class: 'plus-row v6-filter'}), list = h('div');
          const fields = Object.keys(FIELD).filter(f => all.some(p => p.field === f));
          const paint = () => {
            chips.replaceChildren(...[''].concat(fields).map(f => h('button', {type: 'button', class: 'plus-chip' + (field === f ? ' on' : ''), 'aria-pressed': String(field === f), onclick: () => { field = f; paint(); }},
              f ? fieldName(f) + (myFields.indexOf(f) >= 0 ? ' ★' : '') : tr('All', 'הכול'))));
            const qq = q.trim().toLowerCase();
            const shown = all.filter(p => (!field || p.field === field) && (!qq || JSON.stringify([p.title, p.desc]).toLowerCase().indexOf(qq) >= 0))
              .map(p => ({p, sc: profScore(p, s), n: profCourses(p, courses).length})).sort((a, b) => (b.sc - a.sc) || (b.n - a.n) || String(L(a.p.title)).localeCompare(String(L(b.p.title)), he() ? 'he' : 'en'));
            const row = x => h('button', {type: 'button', class: 'plus-card v6-prof-row' + (x.sc >= 3 ? ' v6-fit' : ''), onclick: () => { profView = x.p.id; go(); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} }},
              h('span', {class: 'v6-prof-name'}, h('b', {}, L(x.p.title)), x.sc >= 3 ? h('span', {class: 'bn-badge bn-badge-fit'}, tr('Fits what you told us', 'מתאים למה שסיפרת')) : null),
              h('small', {}, [fieldName(x.p.field), payText(x.p.earnings), x.n ? tr(x.n + ' ways in', x.n + ' דרכים להיכנס') : ''].filter(Boolean).join(' · ')));
            list.replaceChildren(...(shown.length ? shown.map(row) : [note(tr('Nothing found — try another word.', 'לא נמצא — אפשר לנסות מילה אחרת.'))]));
          };
          search.addEventListener('input', () => { q = search.value; paint(); });
          body.replaceChildren(
            h('p', {class: 'plus-pill'}, myFields.length ? tr('Sorted by what you told us. Tap a profession for pay, what the work is, and the courses that lead there.', 'מסודר לפי מה שסיפרת. נגיעה במקצוע מראה שכר, איך נראית העבודה והקורסים שמובילים אליו.')
              : tr('Tap a profession for pay, what the work is, and the courses that lead there. The field quiz sorts this list for you.', 'נגיעה במקצוע מראה שכר, איך נראית העבודה והקורסים שמובילים אליו. שאלון התחומים יסדר את הרשימה בשבילך.')),
            myFields.length ? null : h('div', {class: 'plus-row'}, btn(tr('Which field fits me?', 'איזה תחום מתאים לי?'), () => showPage('fieldquiz'), 'plus-btn')),
            h('div', {class: 'plus-search'}, search), chips, list,
            h('div', {class: 'plus-row'}, btn(tr('All courses', 'כל הקורסים'), () => showPage('courses'), 'plus-link'), btn(tr('Degrees', 'תארים'), () => showPage('degrees'), 'plus-link')),
            note(tr(all.length + ' professions · pay from Avodata (CBS ' + ((PD.summary && PD.summary.year) || 2024) + ') · checked 2 Dec 2026', all.length + ' מקצועות · שכר מעבודאטה (למ"ס ' + ((PD.summary && PD.summary.year) || 2024) + ') · נבדק 2.12.2026')));
          paint();
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- courses ---------------- */
    function courses() {
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load('courses').then(CD => {
          const all = CD.courses.map(c => Object.assign({c}, rate(c)));
          let st = 'fit', kind = '', field = '', freeOnly = false, openOnly = false, q = '';
          // opened from another database: a course to show, or a field to filter by
          const fx = W.__xFocus && all.find(x => x.c.id === W.__xFocus) ? W.__xFocus : ''; if (fx) st = 'all';
          if (W.__xField) { field = W.__xField; st = 'all'; W.__xField = ''; }
          const KIND = {mod_course: tr('Division (MOD) courses', 'קורסים של האגף'), labor_ministry: tr('Ministry of Labor tracks', 'מגמות משרד העבודה'), college: tr('Colleges', 'מכללות'), private: tr('Other', 'אחר')};
          const search = h('input', {type: 'search', placeholder: tr('Search a course or a city…', 'חיפוש קורס או עיר…'), 'aria-label': tr('Search courses', 'חיפוש קורסים')});
          const chips = h('div', {class: 'plus-row v6-filter'}), chips2 = h('div', {class: 'plus-row v6-filter'}), list = h('div');
          const count = k => all.filter(x => k === 'all' || x.st === k || (k === 'no' && x.st === 'other')).length;
          const paint = () => {
            chips.replaceChildren(...[['fit', tr('Fits you', 'מתאים לך')], ['check', tr('Worth checking', 'כדאי לבדוק')], ['no', tr('Not eligible', 'לא זכאי')], ['all', tr('All', 'הכול')]]
              .map(([k, lb]) => h('button', {type: 'button', class: 'plus-chip' + (st === k ? ' on' : ''), 'aria-pressed': String(st === k), onclick: () => { st = k; paint(); }}, lb + ' · ' + count(k))));
            chips2.replaceChildren(...Object.keys(KIND).filter(k => all.some(x => x.c.kind === k)).map(k => h('button', {type: 'button', class: 'plus-chip' + (kind === k ? ' on' : ''), 'aria-pressed': String(kind === k), onclick: () => { kind = kind === k ? '' : k; paint(); }}, KIND[k])),
              h('button', {type: 'button', class: 'plus-chip' + (freeOnly ? ' on' : ''), 'aria-pressed': String(freeOnly), onclick: () => { freeOnly = !freeOnly; paint(); }}, tr('Free', 'בחינם')),
              h('button', {type: 'button', class: 'plus-chip' + (openOnly ? ' on' : ''), 'aria-pressed': String(openOnly), onclick: () => { openOnly = !openOnly; paint(); }}, tr('Open now', 'פתוח עכשיו')),
              ...Object.keys(FIELD).filter(f => all.some(x => arr(x.c.tags && x.c.tags.fields).indexOf(f) >= 0)).map(f => h('button', {type: 'button', class: 'plus-chip' + (field === f ? ' on' : ''), 'aria-pressed': String(field === f), onclick: () => { field = field === f ? '' : f; paint(); }}, fieldName(f))));
            const qq = q.trim().toLowerCase(), rg = myPlace().region;
            const shown = all.filter(x => (st === 'all' || x.st === st || (st === 'no' && x.st === 'other')) && (!kind || x.c.kind === kind) && (!freeOnly || x.c.free) && (!openOnly || x.c.status === 'open')
              && (!field || arr(x.c.tags && x.c.tags.fields).indexOf(field) >= 0)
              && (!qq || JSON.stringify([x.c.title, x.c.desc, x.c.locations]).toLowerCase().indexOf(qq) >= 0))
              .sort((a, b) => ((b.c.id === fx) - (a.c.id === fx)) || ((b.c.status === 'open') - (a.c.status === 'open')) || ((arr(b.c.region).indexOf(rg) >= 0) - (arr(a.c.region).indexOf(rg) >= 0)) || (b.score - a.score));
            list.replaceChildren(...(shown.length ? shown.slice(0, 60).map(x => courseCard(x.c, {toProf: true})) : [note(tr('No course matches these filters.', 'אין קורס שמתאים לסינון הזה.'))]),
              shown.length > 60 ? note(tr('Showing 60 of ' + shown.length + ' — narrow with the filters or the search.', 'מוצגים 60 מתוך ' + shown.length + ' — אפשר לצמצם בסינון או בחיפוש.')) : null);
          };
          search.addEventListener('input', () => { q = search.value; paint(); });
          body.replaceChildren(h('p', {class: 'plus-pill'}, tr('Courses that fit your details first. Prices of Ministry of Labor tracks are not published — ask the school.', 'קודם הקורסים שמתאימים לפרטים שלך. מחירי מגמות משרד העבודה לא מפורסמים — כדאי לשאול את בית הספר.')),
            h('div', {class: 'plus-search'}, search), chips, chips2, list,
            note(tr(CD.courses.length + ' courses · checked 2 Dec 2026 · registration status as stated on each page that day', CD.courses.length + ' קורסים · נבדק 2.12.2026 · מצב ההרשמה כפי שהופיע בעמוד של כל קורס באותו יום')));
          paint();
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- degrees: institutions + programs ---------------- */
    function degrees() {
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        Promise.all([load('institutions'), load('programs')]).then(([ID, PRD]) => {
          const insts = ID.records, progs = PRD.programs, s = soft() || {};
          const instById = Object.fromEntries(insts.map(i => [i.id, i]));
          let level = 'ba', inst = '', q = '';
          let field = (W.__xField && progs.some(p => arr(p.f).indexOf(W.__xField) >= 0) ? W.__xField : '') || arr(s.fields).find(f => progs.some(p => p.l === 'ba' && arr(p.f).indexOf(f) >= 0)) || ''; W.__xField = '';
          const LEVEL = {ba: tr('Bachelor', 'תואר ראשון'), ma: tr('Master', 'תואר שני'), phd: tr('Doctorate', 'דוקטורט'), cert: tr('Certificate', 'תעודה')};
          const search = h('input', {type: 'search', placeholder: tr('Search a subject or an institution…', 'חיפוש מקצוע לימוד או מוסד…'), 'aria-label': tr('Search programs', 'חיפוש תוכניות')});
          const chips = h('div', {class: 'plus-row v6-filter'}), chips2 = h('div', {class: 'plus-row v6-filter'}), list = h('div');
          const instName = id => instById[id] ? L(instById[id].title) : '';
          const paint = () => {
            chips.replaceChildren(...Object.keys(LEVEL).filter(k => progs.some(p => p.l === k)).map(k => h('button', {type: 'button', class: 'plus-chip' + (level === k ? ' on' : ''), 'aria-pressed': String(level === k), onclick: () => { level = k; paint(); }}, LEVEL[k])));
            chips2.replaceChildren(...[''].concat(Object.keys(FIELD)).map(f => h('button', {type: 'button', class: 'plus-chip' + (field === f ? ' on' : ''), 'aria-pressed': String(field === f), onclick: () => { field = f; paint(); }}, f ? fieldName(f) + (arr(s.fields).indexOf(f) >= 0 ? ' ★' : '') : tr('All fields', 'כל התחומים'))));
            const qq = q.trim().toLowerCase(), rg = myPlace().region;
            const shown = progs.filter(p => (!level || p.l === level) && (!field || arr(p.f).indexOf(field) >= 0) && (!inst || p.i === inst)
              && (!qq || (JSON.stringify(p.t) + ' ' + instName(p.i)).toLowerCase().indexOf(qq) >= 0));
            const byInst = {};
            shown.forEach(p => { (byInst[p.i] = byInst[p.i] || []).push(p); });
            const instIds = Object.keys(byInst).sort((a, b) => byInst[b].length - byInst[a].length);
            list.replaceChildren(...instIds.slice(0, 40).map(id => {
              const I = instById[id] || {}, ps = byInst[id];
              return h('details', {class: 'plus-card v6-inst', 'data-xid': id}, h('summary', {}, h('b', {}, L(I.title) || id), h('small', {}, ' · ' + [I.city ? L(I.city) : '', tr(ps.length + ' programs', ps.length + ' תוכניות')].filter(Boolean).join(' · '))),
                I.desc ? h('p', {class: 'plus-muted'}, L(I.desc)) : null,
                h('dl', {class: 'plus-glossary v6-dl'},
                  I.instTypeName ? [h('dt', {}, tr('Type', 'סוג')), h('dd', {}, L(I.instTypeName))] : null,
                  I.address ? [h('dt', {}, tr('Address', 'כתובת')), h('dd', {}, I.address)] : null,
                  I.phone ? [h('dt', {}, tr('Phone', 'טלפון')), h('dd', {}, h('a', {class: 'v6-tel', href: telHref(I.phone)}, h('bdi', {dir: 'ltr'}, I.phone)))] : null,
                  I.dischargedAdmission ? [h('dt', {}, tr('For discharged soldiers', 'למשוחררים')), h('dd', {}, L(I.dischargedAdmission))] : null,
                  I.dorms ? [h('dt', {}, tr('Dorms', 'מעונות')), h('dd', {}, L(I.dorms))] : null,
                  I.tuitionReference && I.tuitionReference.value != null ? [h('dt', {}, tr('Tuition (reference)', 'שכר לימוד (ייחוס)')), h('dd', {}, num(I.tuitionReference.value) + ' ₪ ' + tr('a year', 'לשנה') + (I.tuitionReference.year ? ' · ' + I.tuitionReference.year : ''), I.tuitionReference.note ? h('small', {class: 'plus-muted'}, ' · ' + L(I.tuitionReference.note)) : null)] : null,
                  I.recognizedSince ? [h('dt', {}, tr('Recognised since', 'מוכר מאז')), h('dd', {}, fmtDate(I.recognizedSince))] : null),
                relChips(I),
                h('ul', {class: 'v6-list'}, ps.slice(0, 80).map(p => h('li', {}, L(p.t), p.dt ? h('small', {class: 'plus-muted'}, ' · ' + p.dt) : null, p.cs && p.cs.he && !/הסמכה|Accredited/.test(L(p.cs)) ? h('small', {class: 'v6-check'}, ' · ' + L(p.cs)) : null))),
                checkLine(I),
                h('div', {class: 'plus-row'}, I.website ? ext(tr('Institution site', 'לאתר המוסד'), I.website) : null, addTask(tr('Check studies at ', 'לבדוק לימודים ב') + L(I.title), [I.website, I.phone].filter(Boolean).join('\n'))));
            }), instIds.length ? null : note(tr('No program matches.', 'אין תוכנית שמתאימה.')),
              instIds.length > 40 ? note(tr('Showing 40 institutions — narrow with the search.', 'מוצגים 40 מוסדות — אפשר לצמצם בחיפוש.')) : null);
            if (rg) {} // institutions carry an area name, not a region code; the search covers cities
          };
          search.addEventListener('input', () => { q = search.value; paint(); });
          body.replaceChildren(h('p', {class: 'plus-pill'}, tr('Every recognised program from the Council for Higher Education list. Tuition, admission and dates are not in the data yet — check with the institution.', 'כל התוכניות המוכרות מרשימת המועצה להשכלה גבוהה. שכר לימוד, תנאי קבלה ומועדים עוד לא במאגר — כדאי לבדוק מול המוסד.')),
            h('div', {class: 'plus-search'}, search), chips, chips2, list,
            h('div', {class: 'plus-row'}, btn(tr('Scholarships', 'מלגות'), () => showPage('scholarships'), 'plus-link'), btn(tr('Compare study paths', 'השוואת מסלולים'), () => showPage('studypaths'), 'plus-link')),
            note(tr(insts.length + ' institutions · ' + progs.length + ' programs · CHE, checked 2 Dec 2026', insts.length + ' מוסדות · ' + progs.length + ' תוכניות · מל"ג, נבדק 2.12.2026')));
          paint();
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- preferred work ---------------- */
    function prefwork() {
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load('prefwork').then(D => {
          const rules = D.records.filter(r => r.cat === 'preferred_work_rules'), sectors = D.records.filter(r => r.cat === 'preferred_work_sector');
          const me = myPlace();
          let q = '', sector = '';
          const search = h('input', {type: 'search', placeholder: tr('City or place name…', 'עיר או שם המקום…'), 'aria-label': tr('Search places', 'חיפוש מקומות')});
          const chips = h('div', {class: 'plus-row v6-filter'}), list = h('div');
          const secName = id => { const s = sectors.find(x => x.id === id); return s ? L(s.title) : ''; };
          const paint = () => {
            chips.replaceChildren(...[''].concat(sectors.map(s => s.id)).filter(id => !id || D.places.some(p => p.sr === id)).map(id => h('button', {type: 'button', class: 'plus-chip' + (sector === id ? ' on' : ''), 'aria-pressed': String(sector === id), onclick: () => { sector = id; paint(); }}, id ? secName(id) : tr('All', 'הכול'))));
            const qq = q.trim();
            const mine = p => me.name && p.c && p.c.replace(/[-־]/g, ' ') === me.name.replace(/[-־]/g, ' ');
            const shown = D.places.filter(p => (!sector || p.sr === sector) && (!qq || (p.t + ' ' + p.c + ' ' + (p.ce || '')).toLowerCase().indexOf(qq.toLowerCase()) >= 0))
              .sort((a, b) => (mine(b) - mine(a)) || String(a.c).localeCompare(String(b.c), 'he'));
            const near = shown.filter(mine);
            list.replaceChildren(
              near.length ? h('h2', {class: 'v6-h'}, tr('In ' + (W.TC_LOCALITY_EN ? W.TC_LOCALITY_EN(me.name) : me.name), 'ב' + me.name) + ' · ' + near.length) : null,
              ...shown.slice(0, 50).map(p => h('div', {class: 'plus-card v6-card v6-place'},
                h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, p.t), h('span', {class: 'bn-badge bn-badge-check'}, tr('Confirm with National Insurance', 'לאשר מול ביטוח לאומי'))),
                h('p', {class: 'bn-cat'}, [isHe() ? p.c : (p.ce || p.c), secName(p.sr)].filter(Boolean).join(' · ')),
                p.f ? h('p', {class: 'plus-muted'}, tr('Form: ', 'טופס: ') + p.f) : null,
                p.sr && !sector ? xChips([p.sr], 1) : null, // the sector this place counts under
                h('div', {class: 'plus-row bn-actions'}, p.ph ? h('a', {class: 'plus-btn primary plus-call', href: telHref(p.ph)}, h('bdi', {dir: 'ltr'}, p.ph)) : null,
                  addTask(tr('Preferred work: check ', 'עבודה מועדפת: לבדוק את ') + p.t, [p.c, p.ph || ''].filter(Boolean).join('\n'))))),
              shown.length > 50 ? note(tr('Showing 50 of ' + shown.length + ' — search a city or a name.', 'מוצגים 50 מתוך ' + shown.length + ' — אפשר לחפש עיר או שם.')) : null,
              shown.length ? null : note(tr('No place matches.', 'אין מקום שמתאים.')));
          };
          search.addEventListener('input', () => { q = search.value; paint(); });
          body.replaceChildren(
            h('p', {class: 'plus-pill'}, tr('Places from the National Insurance lookup. Approval is per place and job — always confirm with National Insurance before you start.', 'מקומות מאתר החיפוש של ביטוח לאומי. האישור הוא לפי מקום ותפקיד — תמיד לאשר מול ביטוח לאומי לפני שמתחילים.')),
            rules.length ? catalogList(rules, {}) : null,
            section(tr('Sectors that count', 'ענפים שנחשבים'), catalogList(sectors, {cap: 30})),
            h('h2', {class: 'v6-h'}, tr('Approved places', 'מקומות מאושרים') + ' · ' + D.places.length), h('div', {class: 'plus-search'}, search), chips, list,
            h('div', {class: 'plus-row'}, btn(tr('Employers', 'מעסיקים'), () => showPage('employers'), 'plus-link'), btn(tr('Benefits that fit me', 'הטבות שמתאימות לי'), () => showPage('matches'), 'plus-link')),
            srcLine(D.placeSources));
          paint();
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- employers ---------------- */
    function employers() {
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const DIST = {north: tr('North', 'צפון'), haifa: tr('Haifa', 'חיפה'), center: tr('Center', 'מרכז'), tel_aviv: tr('Tel Aviv', 'תל אביב'), jerusalem: tr('Jerusalem', 'ירושלים'), south: tr('South', 'דרום')};
      const SECT = {industry: tr('Industry', 'תעשייה'), hotel: tr('Hotels', 'מלונות'), hospitality: tr('Hotels', 'מלונות')};
      const go = () => {
        body.replaceChildren(loading());
        load('employers').then(D => {
          const me = myPlace();
          const regDist = {judea_samaria: 'jerusalem'};
          let dist = (me.region && (DIST[me.region] ? me.region : regDist[me.region])) || '';
          const named = D.records;
          const CAT = {};
          named.forEach(r => { CAT[r.cat] = CAT[r.cat] || 0; CAT[r.cat]++; });
          const CATL = {employer_defense: tr('Defense employers (via the Division)', 'מעסיקי ביטחון (דרך האגף)'), career_track: tr('Career tracks', 'מסלולי קריירה'), gov_company: tr('Government companies', 'חברות ממשלתיות')};
          const sitesBox = h('div');
          const paintSites = () => {
            const dChips = h('div', {class: 'plus-row v6-filter'}, ...Object.keys(DIST).filter(k => D.siteDistricts[k]).map(k => h('button', {type: 'button', class: 'plus-chip' + (dist === k ? ' on' : ''), 'aria-pressed': String(dist === k), onclick: () => { dist = k; paintSites(); }}, DIST[k] + ' · ' + D.siteDistricts[k])));
            if (!dist) { sitesBox.replaceChildren(dChips, note(tr('Choose an area to see plants and hotels.', 'בוחרים אזור כדי לראות מפעלים ומלונות.'))); return; }
            sitesBox.replaceChildren(dChips, loading());
            load('employers-' + dist).then(S => {
              let q = '';
              const search = h('input', {type: 'search', placeholder: tr('City or name…', 'עיר או שם…'), 'aria-label': tr('Search employers', 'חיפוש מעסיקים')});
              const list = h('div');
              const tpl = sec => D.siteTemplates && D.siteTemplates[sec];
              const mine = x => me.name && x.c && x.c.replace(/[-־]/g, ' ') === me.name.replace(/[-־]/g, ' ');
              const paint = () => {
                const qq = q.trim().toLowerCase();
                const shown = S.sites.filter(x => !qq || (x.t + ' ' + x.c + ' ' + (x.ce || '') + ' ' + (x.a || '') + ' ' + (x.ae || '')).toLowerCase().indexOf(qq) >= 0).sort((a, b) => mine(b) - mine(a));
                list.replaceChildren(...shown.slice(0, 40).map(x => h('div', {class: 'plus-card v6-card v6-place'},
                  h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, isHe() ? x.t : (x.te || x.t)), SECT[x.s] ? h('span', {class: 'sch-kind-tag'}, SECT[x.s]) : null),
                  h('p', {class: 'bn-cat'}, [isHe() ? x.c : (x.ce || x.c), isHe() ? x.a : (x.ae || x.a)].filter(Boolean).join(' · ')),
                  x.pw ? xChips([x.pw], 1) : null, // the preferred-work sector this plant belongs to
                  addTask(tr('Employer to check: ', 'מעסיק לבדוק: ') + x.t, [x.c, x.a].filter(Boolean).join(' · ')))),
                  shown.length > 40 ? note(tr('Showing 40 of ' + shown.length + ' — search a city or a name.', 'מוצגים 40 מתוך ' + shown.length + ' — אפשר לחפש עיר או שם.')) : null);
              };
              search.addEventListener('input', () => { q = search.value; paint(); });
              const t0 = tpl('industry');
              sitesBox.replaceChildren(dChips, t0 ? note(L(t0.desc).replace(/ב[^ ]+ \(.*?\)\. /, '. ')) : null, h('div', {class: 'plus-search'}, search), list,
                note(tr('From the Ministry of Environmental Protection list of plants (data.gov.il). This is not a job listing or a preferred-work approval, and has no contact details.', 'מרשימת המפעלים של המשרד להגנת הסביבה (data.gov.il). זו לא רשימת משרות ולא אישור עבודה מועדפת, ואין בה פרטי קשר.')));
              paint();
            }).catch(() => sitesBox.replaceChildren(dChips, failed(paintSites)));
          };
          body.replaceChildren(
            h('p', {class: 'plus-pill'}, tr('Employers that hire discharged soldiers and the plants in your area. Check openings and terms with each employer.', 'מעסיקים שמגייסים משוחררים, ומפעלים באזור שלך. משרות ותנאים — לבדוק מול כל מעסיק.')),
            catalogList(named, {catLabel: r => CATL[r.cat] || '', extra: r => h('div', {},
              r.careersUrl ? ext(tr('Jobs page', 'עמוד המשרות'), r.careersUrl) : null, r.website && r.website !== r.careersUrl ? [' ', ext(tr('Website', 'אתר'), r.website)] : null,
              arr(r.jobTypes).length ? h('p', {class: 'plus-muted'}, tr('Jobs: ', 'משרות: ') + arr(r.jobTypes).map(L).join(', ')) : null,
              r.onTheJobTraining === true ? h('p', {class: 'plus-muted'}, tr('Trains on the job', 'מכשירים תוך כדי עבודה')) : null,
              r.city && L(r.city) ? h('p', {class: 'plus-muted'}, L(r.city)) : null,
              r.veteranProgram ? h('p', {class: 'plus-muted'}, tr('For veterans: ', 'למשוחררים: ') + L(r.veteranProgram)) : null)}),
            h('h2', {class: 'v6-h'}, tr('Plants and hotels by area', 'מפעלים ומלונות לפי אזור')), sitesBox,
            h('div', {class: 'plus-row'}, btn(tr('Preferred work', 'עבודה מועדפת'), () => showPage('prefwork'), 'plus-link'), btn(tr('My CV', 'קורות החיים שלי'), () => showPage('cv'), 'plus-link')));
          paintSites();
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- cost of living (rent by city / district, transport) ---------------- */
    function costliving() {
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load('costliving').then(D => {
          const me = myPlace();
          const rents = D.records.filter(r => r.cat === 'rent_average'), other = D.records.filter(r => r.cat !== 'rent_average');
          const nm = x => String(x || '').replace(/[-־\s"'׳״]/g, '');
          const mine = r => me.name && r.areaName && nm(r.areaName.he) === nm(me.name);
          const rank = r => r.areaType === 'country' ? 2 : r.areaType === 'district' ? 1 : 0;
          const sorted = rents.slice().sort((a, b) => (mine(b) - mine(a)) || (rank(b) - rank(a)) || String(L(a.areaName)).localeCompare(String(L(b.areaName)), he() ? 'he' : 'en'));
          // the latest quarter in the record (keys like 2026_q3, then the annual figure)
          const latestKey = o => Object.keys(o || {}).sort((a, b) => (a.replace('annual', 'q0') < b.replace('annual', 'q0') ? 1 : -1))[0];
          const valOf = o => { const k = latestKey(o); return k && o[k] && o[k].value != null ? o[k].value : null; };
          const rentRow = r => {
            const tot = valOf(r.totalAvg), rooms = r.byRooms || {}, labels = r.roomGroups || {};
            return h('div', {class: 'plus-card v6-card' + (mine(r) ? ' v6-fit' : ''), 'data-xid': r.id},
              h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, L(r.areaName) || L(r.title)), mine(r) ? h('span', {class: 'bn-badge bn-badge-fit'}, tr('Your city', 'העיר שלך')) : null),
              tot != null ? h('p', {class: 'v6-value'}, h('b', {}, num(Math.round(tot)) + ' ₪'), ' ', tr('a month on average, all apartments', 'לחודש בממוצע, כל הדירות'), r.period && r.period.label ? h('small', {class: 'plus-muted'}, ' · ' + L(r.period.label)) : null) : null,
              Object.keys(rooms).length ? h('dl', {class: 'plus-glossary v6-dl'}, ...Object.keys(rooms).flatMap(k => { const v = valOf(rooms[k]); return [h('dt', {}, L(labels[k]) || k), h('dd', {}, v != null ? num(Math.round(v)) + ' ₪' : h('span', {class: 'v6-check'}, tr('no figure', 'אין נתון')))]; })) : null,
              checkLine(r), relChips(r), srcLine(r.sources, r.verified));
          };
          const fareCard = r => h('div', {class: 'plus-card v6-card', 'data-xid': r.id}, h('strong', {class: 'bn-title'}, L(r.title)), r.desc ? h('p', {class: 'bn-desc'}, L(r.desc)) : null,
            h('dl', {class: 'plus-glossary v6-dl'}, ...arr(r.fareZones).flatMap(z => [h('dt', {}, L(z.name) + (z.km ? ' · ' + [z.km.min, z.km.max].filter(x => x != null).join('–') + tr(' km', ' ק"מ') : '')),
              h('dd', {}, [z.singleBus != null ? tr('ride ', 'נסיעה ') + num(z.singleBus) + ' ₪' : '', z.dailyBus != null ? tr('day ', 'יומי ') + num(z.dailyBus) + ' ₪' : '', z.monthlyBus != null ? tr('month ', 'חודשי ') + num(z.monthlyBus) + ' ₪' : ''].filter(Boolean).join(' · '))])),
            checkLine(r), relChips(r), srcLine(r.sources, r.verified));
          body.replaceChildren(
            h('p', {class: 'plus-pill'}, tr('Average free-market rent from the CBS. An average, not the price of a specific apartment.', 'שכר דירה ממוצע בשוק החופשי לפי הלמ"ס. ממוצע — לא מחיר של דירה מסוימת.')),
            ...sorted.slice(0, 8).map(rentRow),
            sorted.length > 8 ? h('details', {class: 'plus-card'}, h('summary', {}, tr('More areas', 'עוד אזורים') + ' · ' + (sorted.length - 8)), ...sorted.slice(8).map(rentRow)) : null,
            ...other.map(r => arr(r.fareZones).length ? fareCard(r) : h('div', {class: 'plus-card v6-card', 'data-xid': r.id}, h('strong', {class: 'bn-title'}, L(r.title)), r.desc ? h('p', {class: 'bn-desc'}, L(r.desc)) : null, checkLine(r), relChips(r), srcLine(r.sources, r.verified))),
            h('div', {class: 'plus-row'}, btn(tr('Monthly budget', 'תקציב חודשי'), () => showPage('budgetplan'), 'plus-link'), btn(tr('First apartment', 'דירה ראשונה'), () => showPage('apartment'), 'plus-link')));
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- general dates (deadlines calendar) ---------------- */
    function calendarItems(D) {
      const now = new Date();
      return D.records.map(r => {
        const rel = (r.daysAfterDischarge || r.monthsAfterDischarge) ? personalDate(r.daysAfterDischarge, r.monthsAfterDischarge) : null;
        const when = r.closes || r.eventDate || r.paymentBy || r.documentsDeadline || null;
        const d = rel || (when ? new Date(when + 'T23:59:00') : null);
        return {r, d, rel: !!rel, past: d ? d < now : false};
      });
    }
    function calendar() {
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load('deadlines').then(D => {
          const items = calendarItems(D).map(x => Object.assign(x, rate(x.r)));
          const live = items.filter(x => !x.past && x.st !== 'no' && x.st !== 'other').sort((a, b) => ((a.d ? a.d.getTime() : 9e15) - (b.d ? b.d.getTime() : 9e15)));
          const rest = items.filter(x => x.past || x.st === 'no' || x.st === 'other');
          const card = x => h('article', {class: 'plus-card v6-card v6-' + x.st, 'data-xid': x.r.id},
            h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, L(x.r.title)), badge(x.st)),
            h('p', {class: 'v6-value'}, h('b', {}, x.d ? fmtDate(x.d) : tr('Date not published', 'מועד לא פורסם')), x.rel ? h('small', {class: 'plus-muted'}, ' · ' + tr('by your discharge date', 'לפי תאריך השחרור שלך')) : null,
              x.r.opens ? h('small', {class: 'plus-muted'}, tr(' · opens ', ' · נפתח ') + fmtDate(x.r.opens)) : null),
            x.r.desc ? h('p', {class: 'bn-desc'}, L(x.r.desc)) : null, x.r.fee && x.r.fee.value != null ? h('p', {class: 'plus-muted'}, tr('Fee: ', 'אגרה: ') + moneyOf(x.r.fee)) : null, x.r.closesRule ? h('p', {class: 'plus-muted'}, L(x.r.closesRule)) : null,
            checkLine(x.r), relChips(x.r), srcLine(x.r.sources, x.r.verified),
            h('div', {class: 'plus-row bn-actions'}, x.r.url ? ext(tr('Official page', 'לעמוד הרשמי'), x.r.url) : null,
              addTask(L(x.r.title), [x.d ? tr('Date: ', 'מועד: ') + fmtDate(x.d) : '', x.r.url || ''].filter(Boolean).join('\n'))));
          body.replaceChildren(h('p', {class: 'plus-pill'}, tr('General dates that apply to you — soonest first. Dates counted from discharge use your own discharge date.', 'מועדים כלליים שרלוונטיים לך — הקרוב ביותר קודם. מועדים שנספרים מהשחרור מחושבים לפי תאריך השחרור שלך.')),
            ...live.map(card),
            rest.length ? h('details', {class: 'plus-card bn-nogroup'}, h('summary', {}, tr('Passed, or not for you', 'עברו, או לא רלוונטיים לך') + ' · ' + rest.length), ...rest.map(card)) : null,
            h('div', {class: 'plus-row'}, btn(tr('My dates', 'המועדים שלי'), () => showPage('deadlines'), 'plus-link')));
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- the simpler catalogs: one generic page each ---------------- */
    const pageOf = cfg => () => catalogPage(cfg);
    const moneyOf = c => c && typeof c === 'object' && c.value != null ? (c.value === 0 ? tr('Free', 'בחינם') : num(c.value) + ' ' + unitWord(c.unit || 'ILS')) : '';
    const MODE = {online: tr('Online', 'אונליין'), in_person: tr('In person', 'פנים אל פנים'), mixed: tr('Mixed', 'משולב')};
    const listOf = o => { if (!o) return []; if (Array.isArray(o)) return o.map(L); const v = isHe() ? (o.he || o.en) : (o.en || o.he); return Array.isArray(v) ? v.map(neutral) : (v ? [L(o)] : []); };
    const extraMentor = r => {
      const bits = [r.cost ? tr('Cost: ', 'עלות: ') + moneyOf(r.cost) : '',
        r.duration && r.duration.value != null ? num(r.duration.value) + ' ' + unitWord(r.duration.unit) : '',
        typeof r.sessions === 'number' ? tr(r.sessions + ' meetings', r.sessions + ' מפגשים') : '',
        r.ageRange && (r.ageRange.min != null || r.ageRange.max != null) ? tr('ages ', 'גילאי ') + [r.ageRange.min, r.ageRange.max].filter(x => x != null).join('–') : '',
        r.mode ? MODE[r.mode] || '' : '', r.startDate ? tr('starts ', 'מתחיל ') + fmtDate(r.startDate) : '', typeof r.address === 'string' ? r.address : L(r.address)].filter(Boolean);
      return h('div', {}, bits.length ? h('p', {class: 'plus-muted'}, bits.join(' · ')) : null, r.howToRegister ? h('p', {class: 'plus-muted'}, tr('How to join: ', 'איך מצטרפים: ') + L(r.howToRegister)) : null);
    };
    const extraVol = r => {
      const f = r.frequency && typeof r.frequency === 'object' ? r.frequency : null;
      const bits = [r.activityType ? L(r.activityType) : '', f && f.hours ? tr(f.hours + ' hours', f.hours + ' שעות') + (f.trainingHours ? tr(' + ' + f.trainingHours + ' training', ' + ' + f.trainingHours + ' הכשרה') : '') : '',
        r.value ? moneyOf(r.value) : '', r.ageRange && r.ageRange.min != null ? tr('ages ', 'גילאי ') + [r.ageRange.min, r.ageRange.max].filter(x => x != null).join('–') : '',
        r.fitLone === true ? tr('suits lone soldiers', 'מתאים לבודדים') : '', r.fitOleh === true ? tr('suits olim', 'מתאים לעולים') : ''].filter(Boolean);
      return bits.length ? h('p', {class: 'plus-muted'}, bits.join(' · ')) : null;
    };
    const extraEnt = r => {
      const bits = [r.status === 'open' ? tr('Open', 'פתוח') : r.status === 'closed' ? tr('Closed', 'סגור') : '', r.opens ? tr('opens ', 'נפתח ') + fmtDate(r.opens) : '', r.closes ? tr('closes ', 'נסגר ') + fmtDate(r.closes) : '',
        r.startDate ? tr('starts ', 'מתחיל ') + fmtDate(r.startDate) : '', r.cost ? tr('Cost: ', 'עלות: ') + moneyOf(r.cost) : ''].filter(Boolean);
      const tracks = listOf(r.tracks), dep = listOf(r.whatDepositCovers);
      return h('div', {}, bits.length ? h('p', {class: 'plus-muted'}, bits.join(' · ')) : null,
        dep.length ? [h('p', {class: 'plus-muted'}, tr('The deposit can pay for:', 'אפשר לממן מהפיקדון:')), h('ul', {class: 'v6-list'}, dep.map(t => h('li', {}, t)))] : null,
        tracks.length ? h('p', {class: 'plus-muted'}, tr('Tracks: ', 'מסלולים: ') + tracks.join(' · ')) : null,
        r.example ? h('p', {class: 'plus-muted'}, tr('Example: ', 'לדוגמה: ') + L(r.example)) : null,
        r.externalUrl ? ext(tr('Program site', 'לאתר התוכנית'), r.externalUrl) : null);
    };
    const extraRights = r => h('div', {},
      arr(r.noticeTable).length ? h('dl', {class: 'plus-glossary v6-dl'}, ...arr(r.noticeTable).flatMap(x => [h('dt', {}, L(x.seniority)), h('dd', {}, L(x.days || x.notice))])) : null,
      arr(r.daysBySeniority).length ? h('dl', {class: 'plus-glossary v6-dl'}, ...arr(r.daysBySeniority).flatMap(x => [h('dt', {}, x.toYear == null ? tr('Year ' + x.fromYear + ' on', 'משנה ' + x.fromYear + ' ומעלה') : x.fromYear === x.toYear ? tr('Year ' + x.fromYear, 'שנה ' + x.fromYear) : tr('Years ' + x.fromYear + '–' + x.toYear, 'שנים ' + x.fromYear + '–' + x.toYear)), h('dd', {}, tr(x.days + ' days', x.days + ' ימים'))])) : null,
      arr(r.phones).length ? h('ul', {class: 'v6-list'}, arr(r.phones).map(p => h('li', {}, L(p.name), p.phone ? [' · ', h('a', {href: telHref(p.phone)}, h('bdi', {dir: 'ltr'}, p.phone))] : null, p.email ? [' · ', h('bdi', {dir: 'ltr'}, p.email)] : null))) : null);
    const extraMil = r => h('dl', {class: 'plus-glossary v6-dl'},
      r.militaryItem ? [h('dt', {}, tr('In the army', 'בצבא')), h('dd', {}, L(r.militaryItem))] : null,
      r.civilEquivalent ? [h('dt', {}, tr('In civilian life', 'באזרחות')), h('dd', {}, L(r.civilEquivalent))] : null,
      r.recognizedBy ? [h('dt', {}, tr('Recognised by', 'מי מכיר')), h('dd', {}, L(r.recognizedBy))] : null,
      r.conditions ? [h('dt', {}, tr('Conditions', 'תנאים')), h('dd', {}, listOf(r.conditions).join(' · '))] : null);

    const pages = {
      professions, courses, degrees, prefwork, employers, costliving, calendar,
      mentoring: pageOf({file: 'mentoring', intro: tr('People who can walk the next steps with you — youth centres, programs and organisations.', 'אנשים שיכולים ללוות אותך בצעדים הבאים — מרכזי צעירים, תוכניות וארגונים.'),
        cats: {mentoring_program: tr('Programs', 'תוכניות'), mentoring_org: tr('Organisations', 'ארגונים'), mentoring_youth_center: tr('Youth centres', 'מרכזי צעירים')}, extra: extraMentor}),
      volunteering: pageOf({file: 'volunteering', intro: tr('Volunteering that fits you — a way to meet people, give and find direction.', 'התנדבות שמתאימה לך — דרך להכיר אנשים, לתת ולמצוא כיוון.'),
        cats: {volunteering_org: tr('Organisations', 'ארגונים'), volunteering_youth_center: tr('Youth centres', 'מרכזי צעירים'), volunteering_paid: tr('Paid', 'בתשלום')}, extra: extraVol}),
      entrepreneurship: pageOf({file: 'entrepreneurship', intro: tr('Opening a business: courses, accelerators, loans, licences and support centres.', 'לפתוח עסק: קורסים, מאיצים, הלוואות, רישוי ומרכזי תמיכה.'),
        cats: {course: tr('Courses', 'קורסים'), accelerator: tr('Accelerators', 'מאיצים'), loan: tr('Loans', 'הלוואות'), licensing: tr('Licensing', 'רישוי'), support_center: tr('Support centres', 'מרכזי תמיכה'), deposit_use: tr('The deposit', 'הפיקדון'), guide: tr('Guides', 'מדריכים'), tool: tr('Tools', 'כלים')}, extra: extraEnt}),
      workerrights: pageOf({file: 'workerrights', intro: tr('Your rights at work — minimum wage, notice, holidays, sick days. Figures with the date they apply from.', 'הזכויות שלך בעבודה — שכר מינימום, הודעה מוקדמת, חופשה, מחלה. מספרים עם התאריך שממנו הם חלים.'), extra: extraRights}),
      bigtrip: pageOf({file: 'bigtrip', intro: tr('Before the big trip: money, documents, health and safety — only from official sources.', 'לפני הטיול הגדול: כסף, מסמכים, בריאות ובטיחות — רק ממקורות רשמיים.'),
        cats: {trip_money: tr('Money', 'כסף'), trip_docs: tr('Documents', 'מסמכים'), trip_health: tr('Health', 'בריאות'), trip_safety: tr('Safety', 'בטיחות')}}),
      milrecog: pageOf({file: 'milrecog', top: () => { const D = W.MOMENTUM_MIL_DICT || {}, R = D.courseRecognition || {}, IND = arr(D.industries), CVE = arr(D.cvEnglish);
          return h('div', {}, R.summary ? section(tr('Civil recognition of military training', 'הכרה אזרחית בהכשרות צבאיות'), h('p', {}, L(R.summary)),
              arr(R.facts).length ? h('ul', {class: 'v6-list'}, arr(R.facts).map(f => h('li', {}, L(f)))) : null, R.lawUrl ? ext(tr('The law', 'החוק'), R.lawUrl) : null) : null,
            IND.length ? h('details', {class: 'plus-card'}, h('summary', {}, tr('How to write your service for each industry', 'איך לכתוב את השירות לפי תחום')),
              ...IND.map(x => h('div', {class: 'v6-card'}, h('b', {}, String(x.industry || '').replace(/\*/g, '')), h('p', {class: 'plus-muted'}, tr('Stress: ', 'להדגיש: ') + (x.emphasis || '')), x.example ? h('p', {}, x.example) : null))) : null,
            CVE.length ? h('details', {class: 'plus-card'}, h('summary', {}, tr('Your role in English for a CV', 'התפקיד באנגלית לקורות חיים')),
              h('dl', {class: 'plus-glossary v6-dl'}, ...CVE.flatMap(x => [h('dt', {}, x.mil), h('dd', {}, x.civil, x.defense ? h('small', {class: 'plus-muted'}, tr(' · defense industry: ', ' · בתעשייה ביטחונית: ') + x.defense) : null)]))) : null,
            h('div', {class: 'plus-row'}, btn(tr('Build my CV', 'לבנות קורות חיים'), () => showPage('cv'), 'plus-link'))); }, intro: tr('Which military training is officially recognised in civilian life — only recognitions that were published.', 'אילו הכשרות צבאיות מוכרות רשמית באזרחות — רק הכרות שפורסמו.'),
        cats: {mil_recognition_driving: tr('Driving licences', 'רישיונות נהיגה'), mil_recognition_license: tr('Licences', 'רישיונות'), mil_recognition_health: tr('Health', 'בריאות'), mil_recognition_academic: tr('Academic', 'אקדמי'), mil_recognition_general: tr('General', 'כללי')}, extra: extraMil})
    };
    /* lone-hesder (2 Dec 2026): "your group" — the lone-soldier and hesder topics, with the people to contact first.
       The lone type is read on this device only and never leaves it. */
    pages.mygroup = () => {
      const KBD = (W.MomentumKB && W.MomentumKB.data) || W.MOMENTUM_KB_DATA || {}, G = KBD.groups_v6 || {topics: []};
      let p = {}; try { p = W.TCProfile.get() || {}; } catch (_) {}
      const lone = !!(p.groups && p.groups.lone), hes = !!(p.service && p.service.track === 'hesder'), oleh = !!(p.groups && p.groups.oleh);
      const want = lone || hes ? t => (lone && t.group === 'lone') || (hes && t.group === 'hesder') : () => true;
      const focus = W.__groupFocus; W.__groupFocus = null;
      const topics = arr(G.topics).filter(want);
      const C = (W.TC_V6_CONTACTS && (W.TC_V6_CONTACTS.contacts || W.TC_V6_CONTACTS.items)) || [];
      let ds = null; try { ds = W.TCProfile.derived().daysSinceDischarge; } catch (_) {}
      const ids = [].concat(lone ? ['ct_agaf_lone', 'ct_idf_lone_center'] : [], lone && oleh ? ['ct_nbn_lone', 'ct_kenafayim', 'ct_aliyah_ministry', 'ct_moia_students'] : [],
        lone && !oleh ? ['ct_yated', 'ct_yated_army_society'] : [], lone && ds != null && ds >= 31 && ds <= 60 ? ['ct_mofet_grant_whatsapp'] : [], hes ? ['ct_hesder_association', 'ct_shaar_laatid'] : []);
      const people = ids.map(id => C.find(c => c.id === id)).filter(Boolean);
      const phoneOf = c => c.tel || (c.channels && c.channels.phone) || '';
      const wrap = h('div', {class: 'plus-inner-cards v6-group'});
      if (people.length) wrap.append(section(tr('Who to contact first', 'למי לפנות קודם'), h('ul', {class: 'v6-list'}, people.map(c => {
        const ph = phoneOf(c), wa = /whatsapp/.test(c.id) ? ph : '';
        return h('li', {}, h('b', {}, L(c.name || c.title)), Lh(c.note) ? h('span', {class: 'plus-muted'}, ' · ' + Lh(c.note)) : null,
          ph ? [' ', h('a', {class: 'plus-link', href: (wa ? 'https://wa.me/972' + String(wa).replace(/\D/g, '').replace(/^0/, '') : 'tel:' + String(ph).replace(/[^\d*#+]/g, '')), dir: 'ltr'}, ph)] : null,
          c.url ? [' ', h('a', {class: 'plus-link', href: c.url, target: '_blank', rel: 'noopener noreferrer'}, tr('site', 'לאתר') + ' ↗')] : null);
      }))));
      topics.forEach(t => {
        const d = h('details', {class: 'plus-card v6-topic', id: 'gt-' + t.id.replace(/\W/g, '-')}, h('summary', {}, t.title || t.id),
          t.hebrewOnly ? h('p', {class: 'plus-muted'}, 'Details in Hebrew:') : null,
          h('ul', {class: 'v6-list', dir: t.hebrewOnly ? 'rtl' : null, lang: t.hebrewOnly ? 'he' : null}, arr(t.items).map(x => h('li', {}, x))),
          t.note ? h('p', {class: 'plus-muted', dir: t.hebrewOnly ? 'rtl' : null}, t.note) : null,
          h('p', {class: 'plus-muted v6-src'}, t.verified ? tr('checked ', 'נבדק ') + fmtDate(t.verified) : '', t.url ? [' ', h('a', {class: 'plus-link', href: t.url, target: '_blank', rel: 'noopener noreferrer'}, tr('source', 'למקור') + ' ↗')] : null));
        if (focus && focus === t.id) { d.open = true; setTimeout(() => { try { d.scrollIntoView({block: 'start'}); } catch (_) {} }, 60); }
        wrap.append(d);
      });
      wrap.append(h('div', {class: 'plus-row'}, btn(tr('What I\'m entitled to', 'מגיע לי'), () => showPage('matches'), 'plus-btn primary')));
      return wrap;
    };
    const heads = {
      mygroup: {icon: 'users', title: ['Lone soldiers & hesder', 'בודדים והסדר']},
      professions: {icon: 'briefcase', title: ['Professions', 'מקצועות']}, courses: {icon: 'bulb', title: ['Courses & training', 'קורסים והכשרות']},
      degrees: {icon: 'cap', title: ['Degrees & institutions', 'תארים ומוסדות']}, prefwork: {icon: 'briefcase', title: ['Preferred work — where', 'עבודה מועדפת — איפה']},
      employers: {icon: 'briefcase', title: ['Employers', 'מעסיקים']}, mentoring: {icon: 'heart', title: ['Mentoring & guidance', 'ליווי ומנטורינג']},
      volunteering: {icon: 'heart', title: ['Volunteering', 'התנדבות']}, entrepreneurship: {icon: 'bulb', title: ['Starting a business', 'יזמות ועסק']},
      workerrights: {icon: 'shield', title: ['Rights at work', 'זכויות בעבודה']}, bigtrip: {icon: 'send', title: ['The big trip', 'הטיול הגדול']},
      milrecog: {icon: 'award', title: ['Military training recognised', 'הכרה בהכשרות צבאיות']}, costliving: {icon: 'home', title: ['Cost of living', 'יוקר מחיה']},
      calendar: {icon: 'calendar', title: ['General dates', 'לוח מועדים']}
    };
    return {pages, heads};
  };
})();

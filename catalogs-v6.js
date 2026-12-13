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
    // the saved copy opens at once (the service worker answers with the Supabase copy when there is one, otherwise the
    // app's own file); then data/supabase-catalogs.js checks Supabase in the background and, if this catalog changed,
    // the next opening of the page uses the fresh records. Offline, nothing changes.
    if (!cache[name]) cache[name] = fetch('./data/' + name + '.v6.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => { cache[name].__v = d; refreshFromSupabase(name); return d; })
      .catch(e => { delete cache[name]; throw e; });
    return cache[name];
  }
  function refreshFromSupabase(name) {
    const S = W.MomentumSupabase; if (!S || !S.refresh) return;
    S.refresh(name).then(fresh => { if (!fresh) return; const p = Promise.resolve(fresh); p.__v = fresh; cache[name] = p; }).catch(() => {});
  }

  /* ---------- the person (on device) ---------- */
  const prof = () => { try { return W.TCProfile ? W.TCProfile.get() : null; } catch (_) { return null; } };
  const der = () => { try { return (W.TCProfile && W.TCProfile.derived()) || {}; } catch (_) { return {}; } };
  // the app's one smart search (benefits-registry.js); plain "contains" if it is missing
  const FIND = (hay, q) => { try { if (W.MomentumSearch) return W.MomentumSearch.match(hay, q); } catch (_) {} return String(hay || '').toLowerCase().indexOf(String(q || '').toLowerCase()) >= 0; };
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
    const {h, btn, tr, he, P, store, toast, saveAction, showPage, section, openTopic} = ctx, icon = ctx.icon || (() => null);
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
      r.needsCheckNote && typeof r.needsCheckNote === 'object' ? L(r.needsCheckNote) : /* an English-only internal note never shows on the Hebrew site (scan, 2 Dec 2026) */ (r.needsCheck && typeof r.needsCheck === 'object' && (r.needsCheck.he || r.needsCheck.en) ? L(r.needsCheck) : tr('Some details were not checked yet — worth confirming with them.', 'חלק מהפרטים עוד לא נבדקו — כדאי לוודא מולם.'))) : null;
    const badge = (st, maybe) => h('span', {class: 'bn-badge bn-badge-' + (st === 'other' ? 'no' : st)}, badgeText(st, maybe));
    // long lists open with the first few; "show more" adds the next ones. A record linked from elsewhere is always rendered.
    function pager(items, render, idOf, step) {
      step = step || 10; items = items || [];
      const box = h('div', {class: 'v6-paged'}), more = h('button', {type: 'button', class: 'plus-btn v6-more-btn'});
      let n = 0;
      const add = k => { const next = items.slice(n, n + k); next.forEach(x => box.insertBefore(render(x), more)); n += next.length;
        if (n >= items.length) more.remove(); else { const left = items.length - n; more.textContent = tr('Show ' + Math.min(step, left) + ' more (' + left + ' left)', 'להציג עוד ' + Math.min(step, left) + ' (נשארו ' + left + ')'); } };
      box.append(more); more.addEventListener('click', () => add(step));
      const fi = W.__xFocus && idOf ? items.findIndex(x => idOf(x) === W.__xFocus) : -1;
      add(Math.max(step, fi + 1));
      return box;
    }
    /* ================= the explorer (owner, 3 Dec 2026: "change the direction completely" for work, courses,
       scholarships and the rest). One search (words in any order), one switch "fits you / worth checking / all",
       every filter behind one "Filter" button, the best matches first with the reasons, and short rows that
       open in place. The same look on every list. ================= */
    function explorer(cfg) {
      const items = cfg.items || [], PAGE = Math.min(cfg.pageSize || 12, 6); // 6 at a time, then "more" (owner, 3 Dec 2026: shorter screens)
      const ST_LABEL = Object.assign({fit: tr('Fits you', 'מתאים לך'), also: tr('More that fit', 'עוד שמתאים'), check: tr('Worth checking', 'כדאי לבדוק'), no: tr('Not eligible', 'לא זכאי'), all: tr('All', 'הכול')}, cfg.statusLabels || {});
      const rawSt = x => { const s0 = cfg.status ? cfg.status(x) : 'all'; return s0 === 'other' ? 'no' : (s0 || 'all'); };
      // focused (owner, 3 Dec 2026: "a personal list can't show me 250"): only the best few count as "fits you";
      // the items come in the order that fits the person best, so the first ones are kept and the rest move to "more that fit"
      const CAP = cfg.fitCap === 0 ? 0 : (cfg.fitCap || 15), capIds = new Set();
      if (CAP) items.filter(x => rawSt(x) === 'fit').slice(0, CAP).forEach(x => capIds.add(cfg.id(x)));
      const stOf = x => { const s0 = rawSt(x); return s0 === 'fit' && CAP && !capIds.has(cfg.id(x)) ? 'also' : s0; };
      const statuses = cfg.statuses || ['fit', 'also', 'check', 'all'];
      const focus = W.__xFocus && items.some(x => cfg.id(x) === W.__xFocus) ? W.__xFocus : '';
      const S = {q: cfg.q || '', f: Object.assign({}, cfg.initialFilters || {}), open: {}, page: PAGE};
      S.status = focus ? 'all' : (cfg.defaultStatus || statuses.find(k => k !== 'all' && items.some(x => stOf(x) === k)) || 'all');
      if (focus) S.open[focus] = true;
      const filters = (cfg.filters || []).filter(g => g && g.options && g.options.length);
      const input = h('input', {type: 'search', class: 'xp-q', placeholder: cfg.placeholder || tr('Search…', 'חיפוש…'), 'aria-label': cfg.searchLabel || tr('Search', 'חיפוש'), enterkeyhint: 'search', autocomplete: 'off'});
      input.value = S.q;
      const seg = h('div', {class: 'xp-seg', role: 'group', 'aria-label': tr('Show', 'להציג')});
      const ftBtn = filters.length ? h('button', {type: 'button', class: 'xp-ftbtn', 'aria-expanded': 'false'}) : null;
      const ftPanel = h('div', {class: 'xp-ftpanel', hidden: true});
      const pills = h('div', {class: 'xp-pills'});
      const count = h('p', {class: 'xp-count', 'aria-live': 'polite'});
      const list = h('div', {class: 'xp-list'});
      const more = h('button', {type: 'button', class: 'plus-btn xp-more', hidden: true});
      const passF = x => filters.every(g => S.f[g.key] == null || S.f[g.key] === '' || g.test(x, S.f[g.key], S.f));
      const passQ = x => !S.q.trim() || FIND(cfg.hay ? cfg.hay(x) : cfg.title(x), S.q);
      const row = (x, featured) => {
        // the facts under a title read as a plain list, separated by commas
        const id = cfg.id(x), st = stOf(x), why = (cfg.why ? cfg.why(x, S.f) : []).filter(Boolean).slice(0, 3), meta = cfg.meta ? String(cfg.meta(x, S.f) || '').replace(/\s+·\s+/g, ', ') : '';
        const det = h('div', {class: 'xp-detail', hidden: true});
        // the label repeats nothing: shown only in the "all" view, where it tells the groups apart
        const side = cfg.side ? cfg.side(x) : (S.status === 'all' && st !== 'all' && ST_LABEL[st] ? h('span', {class: 'xp-st xp-st-' + st}, ST_LABEL[st]) : null);
        const b = h('button', {type: 'button', class: 'xp-row', 'aria-expanded': 'false'},
          h('span', {class: 'xp-main'}, h('span', {class: 'xp-title'}, cfg.title(x)), meta ? h('span', {class: 'xp-meta'}, meta) : null,
            why.length ? h('span', {class: 'xp-why'}, ...why.map(w => h('span', {class: 'xp-tag'}, w))) : null),
          h('span', {class: 'xp-side'}, side, h('span', {class: 'xp-chev', 'aria-hidden': 'true'})));
        const item = h('div', {class: 'xp-item xp-' + st + (featured ? ' xp-featured' : ''), 'data-xid': id}, b, det);
        const setOpen = open => {
          if (open && !det.firstChild) {
            try { det.append(...[].concat(cfg.detail ? cfg.detail(x, S.f) : []).filter(Boolean)); } catch (_) {}
            // every opened item can go straight to the Companion with a question about it (owner, 3 Dec 2026)
            try { const q = cfg.ask && !P.infoOnly && typeof openTopic === 'function' ? cfg.ask(x) : ''; if (q) det.append(h('div', {class: 'xp-ask'}, btn(tr('Ask the Companion about this', 'לשאול את המלווה על זה'), () => openTopic(cfg.askTopic || '', q), 'mp-act is-main'))); } catch (_) {}
          }
          det.hidden = !open; b.setAttribute('aria-expanded', String(open)); item.classList.toggle('is-open', open); S.open[id] = open;
        };
        b.addEventListener('click', () => { if (cfg.onOpen) { cfg.onOpen(x); return; } setOpen(det.hidden); });
        if (S.open[id]) setOpen(true);
        return item;
      };
      const paint = () => {
        const b0 = items.filter(x => passF(x) && passQ(x)), n = {all: b0.length};
        b0.forEach(x => { const s1 = stOf(x); if (s1 !== 'all') n[s1] = (n[s1] || 0) + 1; });
        if (S.status !== 'all' && !n[S.status] && !focus && n.all && !S.q.trim() && !Object.values(S.f).some(Boolean)) S.status = statuses.find(k => k !== 'all' && n[k]) || 'all';
        seg.replaceChildren(...statuses.filter(s1 => s1 === 'all' || n[s1] || S.status === s1).map(s1 => h('button', {type: 'button', class: 'xp-segbtn' + (S.status === s1 ? ' on' : ''), 'aria-pressed': String(S.status === s1),
          onclick: () => { S.status = s1; S.page = PAGE; paint(); }}, h('span', {}, ST_LABEL[s1]), h('span', {class: 'xp-n'}, String(n[s1] || 0)))));
        seg.hidden = seg.children.length < 2;
        const active = filters.filter(g => S.f[g.key] != null && S.f[g.key] !== '');
        if (ftBtn) { ftBtn.replaceChildren(h('span', {class: 'xp-ftico', 'aria-hidden': 'true'}), h('span', {}, tr('Filter', 'סינון') + (active.length ? ' · ' + active.length : ''))); ftBtn.classList.toggle('on', active.length > 0); }
        ftPanel.replaceChildren(...filters.map(g => h('div', {class: 'xp-ftgroup'}, h('p', {class: 'xp-ftlabel'}, g.label),
          h('div', {class: 'xp-chips', role: 'group', 'aria-label': g.label}, ...g.options.map(([v, label]) => h('button', {type: 'button', class: 'plus-chip' + (S.f[g.key] === v ? ' on' : ''), 'aria-pressed': String(S.f[g.key] === v),
            onclick: () => { S.f[g.key] = S.f[g.key] === v ? '' : v; S.page = PAGE; paint(); }}, label))))),
          active.length ? btn(tr('Clear the filters', 'לנקות את הסינון'), () => { S.f = {}; S.page = PAGE; paint(); }, 'plus-link xp-clear') : null);
        pills.replaceChildren(...active.map(g => { const o = g.options.find(o1 => o1[0] === S.f[g.key]); const lb = o ? o[1] : String(S.f[g.key]);
          return h('button', {type: 'button', class: 'xp-pill', 'aria-label': tr('Remove filter: ', 'להסיר סינון: ') + lb, onclick: () => { S.f[g.key] = ''; S.page = PAGE; paint(); }}, h('span', {}, lb), h('span', {class: 'xp-x', 'aria-hidden': 'true'}, '×')); }));
        const shown = b0.filter(x => S.status === 'all' || stOf(x) === S.status);
        count.textContent = shown.length ? tr(shown.length + ' results', shown.length + ' תוצאות') + (cfg.sortNote ? ', ' + cfg.sortNote : '') : '';
        const out = [];
        if (!shown.length) out.push(h('div', {class: 'xp-empty'}, h('p', {}, S.q.trim() ? tr('Nothing found for "' + S.q.trim() + '". Try another word.', 'לא נמצא משהו עבור "' + S.q.trim() + '". אפשר לנסות מילה אחרת.') : (cfg.emptyText || tr('Nothing here with these filters.', 'אין כאן כלום עם הסינון הזה.'))),
          S.status !== 'all' && n.all ? btn(tr('Look in everything (' + n.all + ')', 'לחפש בהכול (' + n.all + ')'), () => { S.status = 'all'; S.page = PAGE; paint(); }, 'plus-link') : null,
          active.length ? btn(tr('Clear the filters', 'לנקות את הסינון'), () => { S.f = {}; S.page = PAGE; paint(); }, 'plus-link') : null));
        const feat = !S.q.trim() && cfg.featured && S.status === 'all' ? shown.filter(x => stOf(x) === 'fit').slice(0, cfg.featured) : [];
        if (feat.length) out.push(h('h3', {class: 'xp-h'}, cfg.featuredTitle || tr('Best for you', 'הכי מתאים לך')), ...feat.map(x => row(x, true)));
        const rest = shown.filter(x => feat.indexOf(x) < 0);
        const fi = focus ? rest.findIndex(x => cfg.id(x) === focus) : -1; if (fi >= S.page) S.page = fi + 1;
        if (rest.length && feat.length) out.push(h('h3', {class: 'xp-h'}, cfg.restTitle || tr('More', 'עוד')));
        out.push(...rest.slice(0, S.page).map(x => row(x, false)));
        list.replaceChildren(...out);
        const left = rest.length - S.page;
        more.hidden = left <= 0;
        if (left > 0) more.textContent = tr('Show ' + Math.min(PAGE, left) + ' more (' + left + ' left)', 'להציג עוד ' + Math.min(PAGE, left) + ' (נשארו ' + left + ')');
      };
      more.addEventListener('click', () => { S.page += PAGE; paint(); });
      let tq = 0; input.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { S.q = input.value; S.page = PAGE; paint(); }, 140); });
      if (ftBtn) ftBtn.addEventListener('click', () => { const open = ftPanel.hidden; ftPanel.hidden = !open; ftBtn.setAttribute('aria-expanded', String(open)); });
      const root = h('div', {class: 'xp'}, cfg.top || null,
        cfg.noSearch ? (ftBtn ? h('div', {class: 'xp-bar'}, ftBtn) : null) : h('div', {class: 'xp-bar'}, h('div', {class: 'xp-search'}, input), ftBtn),
        ftPanel, pills, seg, count, list, more, ...(cfg.after || []));
      paint();
      root.repaint = paint;
      return root;
    }
    W.MomentumExplorer = explorer;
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

    /* a generic catalog list, on the explorer: what fits first (with the reasons), the rest one tap away */
    const SHORT_NOTE = {serviceType: tr('Your service type', 'סוג השירות שלך'), certificate: tr('Your certificate', 'תעודת השחרור שלך'), groups: tr('A group you marked', 'קבוצה שסימנת'),
      periphery: tr('Priority area', 'אזור עדיפות'), reservist: tr('Reserves', 'מילואים'), window: tr('In time', 'עוד בזמן'), window_extended: tr('In time', 'עוד בזמן'), living: tr('Your housing', 'המגורים שלך'),
      region: tr('Your area', 'האזור שלך'), locality: tr('Your town', 'היישוב שלך')};
    const reasonsOf = (rec, notes) => {
      const s0 = soft() || {}, t = rec.tags || {}, out = [];
      arr(notes).forEach(n => { if (SHORT_NOTE[n] && out.indexOf(SHORT_NOTE[n]) < 0) out.push(SHORT_NOTE[n]); });
      arr(t.fields).filter(f => arr(s0.fields).indexOf(f) >= 0).slice(0, 1).forEach(f => out.push(fieldName(f)));
      arr(t.audience).filter(a => a !== 'everyone' && arr(s0.audience).indexOf(a) >= 0).slice(0, 1).forEach(a => { if (AUD[a]) out.push(tr(AUD[a][1], AUD[a][0])); });
      if (overlap(t.goals, s0.goals)) out.push(tr('For your goal', 'למטרה שלך'));
      return out;
    };
    function catalogList(records, cfg) {
      cfg = cfg || {};
      const s0 = soft() || {};
      const spec = rec => { const t = rec.tags || {}; return 3 * overlap(t.fields, s0.fields) + 2 * overlap(arr(t.audience).filter(a => a !== 'everyone'), s0.audience)
        + (arr(s0.region).length && arr(t.region).length && arr(t.region).indexOf('all') < 0 && overlap(t.region, s0.region) ? 2 : 0) + overlap(t.likes, s0.likes) + overlap(t.workplace, s0.workplace) + overlap(t.schedule, s0.schedule); };
      const rated = records.map(r => Object.assign({r}, rate(r), {sp: spec(r)})).filter(x => x.st !== 'hidden')
        .sort((a, b) => (b.sp - a.sp) || (b.score - a.score) || String(L(a.r.title)).localeCompare(String(L(b.r.title)), he() ? 'he' : 'en'));
      const card = x => {
        const r = x.r, extra = cfg.extra ? cfg.extra(r) : null;
        const cond = r.elig && Lh(r.elig.note) ? h('p', {class: 'plus-muted'}, tr('Condition: ', 'תנאי: ') + Lh(r.elig.note)) : null;
        const moreBits = [cond, checkLine(r), relChips(r), srcLine(r.sources, r.verified), addTask(L(r.title), [L(r.desc), r.url || '', r.phone || ''].filter(Boolean).join('\n'))].filter(Boolean);
        return h('article', {class: 'plus-card v6-card v6-' + x.st},
          h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, L(r.title)), badge(x.st, r.elig && r.elig.maybe)),
          r.desc ? h('p', {class: 'bn-desc'}, L(r.desc)) : null,
          ...valuesLine(r), extra,
          h('div', {class: 'plus-row bn-actions'},
            r.phone ? h('a', {class: 'plus-btn primary plus-call', href: telHref(r.phone)}, h('bdi', {dir: 'ltr'}, String(r.phone))) : null,
            r.url ? ext(tr('Official site', 'לאתר'), r.url) : null),
          moreBits.length ? h('details', {class: 'v6-more', open: true}, h('summary', {}, tr('More details', 'עוד פרטים')), ...moreBits) : null);
      };
      const cats = cfg.cats ? Object.keys(cfg.cats).filter(c => records.some(r => r.cat === c)) : [];
      const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
      if (!records.length) return note(tr('Nothing here yet.', 'אין כאן עדיין כלום.'));
      return explorer({
        // open lists (employers, volunteering): anyone may apply, so "worth checking" there means "open to you"; the personal reason decides what fits most
        items: rated, id: x => x.r.id, title: x => L(x.r.title),
        status: x => cfg.open ? (x.st === 'no' || x.st === 'other' ? x.st : x.sp > 0 ? 'fit' : 'also') : x.st === 'fit' ? (x.sp > 0 ? 'fit' : 'also') : x.st,
        meta: x => { const r = x.r, bits = [cfg.catLabel ? cfg.catLabel(r) : (cfg.cats && cfg.cats[r.cat]) || '', r.city && L(r.city) ? L(r.city) : ''].filter(Boolean);
          return bits.length ? bits.join(' · ') + (r.desc ? ' · ' + clip(L(r.desc), 48) : '') : clip(L(r.desc), 100); },
        why: x => reasonsOf(x.r, x.notes),
        hay: x => JSON.stringify([x.r.title, x.r.desc, x.r.city, x.r.activityType, cfg.catLabel ? cfg.catLabel(x.r) : '', cfg.cats ? cfg.cats[x.r.cat] : '']),
        detail: x => card(x),
        ask: x => tr('Tell me about "' + L(x.r.title) + '": is it relevant for me and what is the first step?', 'רציתי לשאול על "' + L(x.r.title) + '": האם זה רלוונטי לי, ומה הצעד הראשון?'),
        filters: cats.length > 1 ? [{key: 'cat', label: tr('Type', 'סוג'), options: cats.map(c => [c, cfg.cats[c]]), test: (x, v) => x.r.cat === v}] : [],
        noSearch: !!cfg.noSearch || rated.length <= 6, placeholder: cfg.placeholder || tr('Search…', 'חיפוש…'),
        sortNote: tr('best for you first', 'הכי מתאים קודם'), featured: cfg.featured != null ? cfg.featured : (rated.length > 8 ? 3 : 0), pageSize: cfg.pageSize || 10,
        statusLabels: Object.assign({fit: tr('Best for you', 'הכי מתאים לך'), also: tr('Open to you', 'פתוח בפניך')}, cfg.statusLabels || {})
      });
    }
    /* a page: load the file, then the explorer */
    function catalogPage(cfg) {
      const wrap = h('div', {class: 'v6-page'}, cfg.intro ? h('p', {class: 'plus-pill'}, cfg.intro) : null);
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load(cfg.file).then(doc => {
          const recs = cfg.records ? cfg.records(doc) : doc.records;
          body.replaceChildren(...(cfg.top ? [cfg.top(doc)] : []), catalogList(recs, cfg),
            doc.summary && doc.summary.missingSources ? note(tr('Not everything is here: some dates, addresses or opening hours were not published. Check the official site before you go.', 'לא הכול כאן: חלק מהמועדים, הכתובות או שעות הפתיחה לא פורסמו. לפני שפונים, כדאי לבדוק באתר הרשמי.')) : null); // a data key never shows as text (deep scan, 3 Dec 2026)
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
      const BAG = {partial_or_full: tr('Bagrut (partial or full)', 'בגרות חלקית או מלאה'), full: tr('Full bagrut', 'בגרות מלאה'), partial: tr('Partial bagrut', 'בגרות חלקית'), none: tr('No bagrut needed', 'לא צריך בגרות')};
      const ENG = v => /^(\d)\s*units?$/i.test(String(v)) ? tr('English: ' + String(v).replace(/\D/g, '') + ' units', 'אנגלית: ' + String(v).replace(/\D/g, '') + ' יחידות') : L(v);
      add(tr('Entry', 'תנאי קבלה'), [pre.bagrut ? (typeof pre.bagrut === 'string' ? BAG[pre.bagrut] || '' : L(pre.bagrut)) : '', pre.age ? L(pre.age) : '', pre.english ? (typeof pre.english === 'string' ? ENG(pre.english) : L(pre.english)) : '', pre.other ? L(pre.other) : ''].filter(Boolean).join(' · '));
      if (c.credential) add(tr('Certificate', 'תעודה'), L(c.credential) || [c.credential.he, c.credential.en].filter(Boolean)[0]);
      if (c.applyWindow && c.applyWindow.daysAfterDischarge) add(tr('Window', 'חלון זכאות'), relText(c.applyWindow.daysAfterDischarge));
      if (c.salaryAfter && c.salaryAfter.min != null) add(tr('Pay in the profession', 'שכר במקצוע'), num(c.salaryAfter.min) + (c.salaryAfter.max != null && c.salaryAfter.max !== c.salaryAfter.min ? '–' + num(c.salaryAfter.max) : '') + ' ₪ ' + tr('(Avodata ' + (c.salaryAfter.year || '') + ', the profession\'s average — not a result of this course)', '(עבודאטה ' + (c.salaryAfter.year || '') + ', ממוצע במקצוע — לא תוצאה של הקורס)'));
      const ST = {open: tr('Registration open', 'ההרשמה פתוחה'), closed: tr('Registration closed (may reopen)', 'ההרשמה נסגרה (ייתכן שתיפתח שוב)'), dates_passed: tr('Listed dates passed', 'המועדים שפורסמו עברו'),
        listed: tr('Listed by the Ministry of Labor', 'מופיע ברשימת משרד העבודה'), info: tr('Information page', 'עמוד מידע'), old: tr('Old page', 'עמוד ישן')};
      // at a glance: what it costs, how long, and where (the nearest first); everything else one tap away (owner, 3 Dec 2026)
      const me0 = myPlace(), nearCity = me0.name && where.indexOf(me0.name) >= 0 ? me0.name : '';
      const glance = [c.free ? tr('Free', 'בחינם') : sp, dur, nearCity ? tr('also in ', 'גם ב') + nearCity : where.slice(0, 2).join(', ')].filter(Boolean).join(' · ');
      return h('article', {class: 'plus-card v6-card v6-course v6-' + r.st, 'data-xid': c.id},
        h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, L(c.title)), badge(r.st)),
        h('p', {class: 'bn-cat'}, [c.status && ST[c.status] ? ST[c.status] : '', c.provider ? L(c.provider) : ''].filter(Boolean).join(' · ')),
        glance ? h('p', {class: 'v6-glance'}, glance) : null,
        h('details', {class: 'v6-more', open: opts.flat || undefined}, h('summary', {}, tr('All the details', 'כל הפרטים')),
          opts.short ? null : h('p', {}, L(c.desc)),
          lines.length ? h('dl', {class: 'plus-glossary v6-dl'}, ...lines) : null,
          c.elig && Lh(c.elig.note) ? h('p', {class: 'plus-muted'}, tr('Who: ', 'למי: ') + Lh(c.elig.note)) : null,
          srcLine([c.source], c.verified)),
        h('div', {class: 'plus-row bn-actions'}, c.source && c.source.url ? ext(tr('Course page', 'לעמוד הקורס'), c.source.url) : null,
          addTask(tr('Check the course: ', 'לבדוק את הקורס: ') + L(c.title), [c.source && c.source.url, c.applyBy ? tr('Apply by ', 'הרשמה עד ') + fmtDate(c.applyBy) : ''].filter(Boolean).join('\n')),
          !opts.inProf && c.professionId ? btn(tr('The profession', 'למקצוע') + (he() ? ' ‹' : ' ›'), () => { profView = profPending = c.professionId; showPage('professions'); }, 'plus-link') : null),
        opts.inProf ? null : xChips(arr(c.alsoProfessionIds), 3));
    }
    /* ---------- my professions: save, then compare side by side (owner, 3 Dec 2026: "upgrade the tools themselves") ----------
       Up to four saved on this phone; any two or three of them in one table — pay, the work, hours, entry, demand,
       ways in — and the Companion can go over the choice with you. Only the catalogue's own data, nothing guessed. */
    const profSaved = () => { P.profSaved = Array.isArray(P.profSaved) ? P.profSaved.filter(x => typeof x === 'string').slice(0, 4) : []; return P.profSaved; };
    const toggleSaved = id => { const s = profSaved(), i = s.indexOf(id); if (i >= 0) s.splice(i, 1); else { if (s.length >= 4) s.shift(); s.push(id); } store(); return i < 0; };
    function saveBtn(p, after) {
      const on = profSaved().indexOf(p.id) >= 0;
      return h('button', {type: 'button', class: 'pf-save' + (on ? ' is-on' : ''), 'aria-pressed': String(on), onclick: () => { const now = toggleSaved(p.id); try { P.profNames = P.profNames && typeof P.profNames === 'object' ? P.profNames : {}; P.profNames[p.id] = {he: p.title.he || '', en: p.title.en || ''}; store(); } catch (_) {} toast(now ? tr('Saved to my professions', 'נשמר ב"המקצועות שלי"') : tr('Removed from my professions', 'הוסר מ"המקצועות שלי"')); if (after) after(); }},
        h('span', {'aria-hidden': 'true'}, on ? '★' : '☆'), on ? tr('In my professions', 'ב"המקצועות שלי"') : tr('Save to my professions', 'לשמור ב"המקצועות שלי"'));
    }
    function compareView(list, courses, back) {
      // a visual comparison (owner, 6 Dec 2026: "comparisons should look beautiful, not a block of data"): each profession has its
      // own colour; pay, hours, growth and ways in are drawn as bars on one scale, with a "highest" mark; the long texts fold away.
      // Only the catalogue's own numbers: Avodata pay and hours, the employee counts Avodata gives, the courses we list.
      const IO = {indoor: tr('Indoors', 'בפנים'), outdoor: tr('Outdoors', 'בחוץ'), mixed: tr('Inside and outside', 'בפנים ובחוץ')};
      const SH = {day: tr('Day hours', 'שעות יום'), shifts: tr('Shifts', 'משמרות'), mixed: tr('Mixed hours', 'שעות משתנות'), night: tr('Nights', 'לילות')};
      const COL = ['#2F8A62', '#3D7BE0', '#D9822B'];
      const nf = x => Number(x).toLocaleString(he() ? 'he-IL' : 'en-US');
      const name = p => L(p.title);
      const growth = p => { const t = p.demand && p.demand.outlook && p.demand.outlook.en || ''; const m = t.match(/([\d,]+) in (20\d\d) and ([\d,]+) in (20\d\d)/); if (!m) return null;
        const a = Number(m[1].replace(/,/g, '')), b = Number(m[3].replace(/,/g, '')); return a > 0 ? {a, b, y0: m[2], y1: m[4], pct: Math.round((b - a) / a * 100)} : null; };
      const D = list.map((p, i) => { const e = p.earnings || {}, env = p.environment || {};
        return {p, i, col: COL[i % 3], start: e.startMonthly && e.startMonthly.min, exp: e.experiencedMonthly && (e.experiencedMonthly.max || e.experiencedMonthly.min), avg: e.averageMonthly, year: e.year,
          hours: env.weeklyHours && env.weeklyHours.value, g: growth(p), courses: profCourses(p, courses).length}; });
      const best = (k, low) => { const v = D.filter(d => d[k] != null && d[k] !== 0).sort((a, b) => low ? a[k] - b[k] : b[k] - a[k]); return v.length > 1 ? v[0].i : -1; };
      const tag = d => h('span', {class: 'pfx-dot', style: '--c:' + d.col, 'aria-hidden': 'true'});
      // one metric: a bar per profession on a shared scale
      function metric(title, ico, key, fmt, opts) {
        opts = opts || {}; const vals = D.map(d => opts.val ? opts.val(d) : d[key]), max = Math.max(...vals.filter(v => v != null).map(v => Math.abs(v)), 1), win = opts.noWin ? -1 : best(key, opts.low);
        if (!vals.some(v => v != null)) return null;
        return h('section', {class: 'pfx-metric'},
          h('header', {class: 'pfx-mh'}, h('span', {class: 'pfx-mi'}, icon(ico)), h('h3', {}, title), opts.hint ? h('small', {}, opts.hint) : null),
          ...D.map((d, j) => { const v = vals[j];
            return h('div', {class: 'pfx-row' + (d.i === win ? ' is-win' : '')},
              h('div', {class: 'pfx-rl'}, tag(d), h('span', {class: 'pfx-rn'}, name(d.p)), d.i === win ? h('em', {class: 'pfx-win'}, opts.winLabel || tr('Highest', 'הכי גבוה')) : null),
              v == null ? h('p', {class: 'pfx-none'}, opts.none || tr('No official data', 'אין נתון רשמי')) :
                (() => { const w = Math.max(4, Math.round(Math.abs(v) / max * 100)); return h('div', {class: 'pfx-bar' + (w < 48 ? ' is-short' : ''), style: '--w:' + w + '%'}, h('i', {class: 'pfx-fill', style: '--c:' + d.col}), h('b', {class: 'pfx-val'}, h('bdi', {}, fmt(v, d)))); })()); }));
      }
      const highlights = [];
      const bp = best('start'); if (bp >= 0) highlights.push([D[bp], tr('Best starting pay', 'השכר ההתחלתי הגבוה')]);
      const bh = best('hours', true); if (bh >= 0) highlights.push([D[bh], tr('Fewest hours', 'הכי פחות שעות')]);
      const bc = best('courses'); if (bc >= 0) highlights.push([D[bc], tr('Most ways in', 'הכי הרבה דרכי כניסה')]);
      const names = list.map(name).join(he() ? ' או ' : ' or ');
      const yr = D.map(d => d.year).filter(Boolean)[0];
      return h('div', {class: 'v6-page pf-cmp pfx'},
        btn((he() ? '› ' : '‹ ') + tr('All professions', 'כל המקצועות'), back, 'plus-link v6-back'),
        h('h2', {class: 'v6-prof-title'}, tr('Side by side', 'זה לצד זה')),
        h('div', {class: 'pfx-players', style: '--n:' + D.length}, ...D.map(d => h('div', {class: 'pfx-player', style: '--c:' + d.col},
          h('span', {class: 'pfx-av', 'aria-hidden': 'true'}, String(name(d.p)).trim().charAt(0)), h('b', {}, name(d.p)),
          d.avg ? h('small', {}, tr('Average ', 'ממוצע ') + nf(d.avg) + ' ₪') : null))),
        highlights.length ? h('div', {class: 'pfx-hi'}, ...highlights.map(([d, l]) => h('span', {class: 'pfx-chip', style: '--c:' + d.col}, h('small', {}, l), h('b', {}, name(d.p))))) : null,
        metric(tr('Starting pay', 'שכר התחלתי'), 'coins', 'start', v => nf(v) + ' ₪', {hint: tr('Ages 25–34, gross a month', 'גילאי 25–34, ברוטו לחודש')}),
        metric(tr('Pay with experience', 'שכר עם ניסיון'), 'award', 'exp', v => nf(v) + ' ₪', {hint: tr('Ages 35–54, gross a month', 'גילאי 35–54, ברוטו לחודש')}),
        metric(tr('Hours a week', 'שעות בשבוע'), 'calendar', 'hours', v => tr('~' + Math.round(v) + ' h', 'כ-' + Math.round(v) + ' ש\''), {low: true, winLabel: tr('Fewest', 'הכי מעט'), hint: tr('Average of employees', 'ממוצע העובדים')}),
        metric(tr('Workers in the field', 'עובדים בתחום'), 'users', 'g', (v, d) => (v > 0 ? '+' : '') + v + '% ' + tr('since ', 'מאז ') + d.g.y0, {val: d => d.g ? d.g.pct : null, winLabel: tr('Fastest growing', 'הכי צומח'), hint: tr('Change in the number employed (not open jobs)', 'שינוי במספר המועסקים (לא משרות פנויות)')}),
        metric(tr('Ways in', 'דרכים להיכנס'), 'flag', 'courses', v => tr(v + ' courses', v + ' קורסים'), {winLabel: tr('Most', 'הכי הרבה'), none: tr('Often trained on the job', 'לרוב הכשרה בעבודה')}),
        h('section', {class: 'pfx-metric'}, h('header', {class: 'pfx-mh'}, h('span', {class: 'pfx-mi'}, icon('map')), h('h3', {}, tr('What the work is like', 'איך נראית העבודה'))),
          ...D.map(d => { const e = d.p.environment || {}, r = d.p.requirements || {};
            const chips = [e.indoorOutdoor ? IO[e.indoorOutdoor] : '', e.shifts ? SH[e.shifts] : '', r.license ? tr('Licence', 'רישיון') : '', r.education ? L(r.education) : ''].filter(Boolean);
            return h('div', {class: 'pfx-row'}, h('div', {class: 'pfx-rl'}, tag(d), h('span', {class: 'pfx-rn'}, name(d.p))),
              h('div', {class: 'pfx-chips'}, ...(chips.length ? chips : [tr('No details', 'אין פירוט')]).map(c => h('span', {}, c))),
              d.p.firstStep ? h('details', {class: 'pfx-step'}, h('summary', {}, tr('A first step', 'צעד ראשון')), h('p', {}, L(d.p.firstStep))) : null); })),
        openTopic && !P.infoOnly ? h('button', {type: 'button', class: 'tx-ask', onclick: () => openTopic('work', tr('I am choosing between ' + names + '. Help me think which fits me, by what I told you about myself.', 'אני מתלבט/ת בין ' + names + '. תעזור לי לחשוב מה מתאים לי, לפי מה שסיפרתי על עצמי.'))},
          h('span', {}, tr('Think it through with the Companion', 'לחשוב על זה עם המלווה'))) : null,
        note(tr('Pay and hours: averages of employees in the occupation group (Avodata' + (yr ? ', ' + yr : '') + '), not an offer. Workers: Avodata\'s count of people employed.', 'שכר ושעות: ממוצע העובדים בקבוצת המקצוע (עבודאטה' + (yr ? ', ' + yr : '') + '), לא הצעת עבודה. עובדים: מספר המועסקים לפי עבודאטה.')));
    }
    function savedCard(all, onCompare, onOpen, refresh) {
      const s = profSaved().map(id => all.find(p => p.id === id)).filter(Boolean);
      if (!s.length) return h('p', {class: 'pf-saved-hint'}, tr('Tip: in a profession, tap ☆ to save it, and compare up to three side by side.', 'טיפ: בתוך מקצוע לוחצים ☆ כדי לשמור, ואפשר להשוות עד שלושה זה לצד זה.'));
      return h('section', {class: 'pf-saved'},
        h('div', {class: 'pf-saved-h'}, h('b', {}, tr('My professions', 'המקצועות שלי')), h('small', {}, String(s.length))),
        h('div', {class: 'pf-saved-chips'}, s.map(p => h('span', {class: 'pf-saved-chip'},
          h('button', {type: 'button', class: 'pf-saved-open', onclick: () => onOpen(p)}, L(p.title)),
          h('button', {type: 'button', class: 'pf-saved-x', 'aria-label': tr('Remove ', 'להסיר את ') + L(p.title), onclick: () => { toggleSaved(p.id); refresh(); }}, '×')))),
        s.length >= 2 ? btn(tr('Compare side by side', 'להשוות זה לצד זה') + (s.length > 3 ? tr(' (first three)', ' (שלושת הראשונים)') : ''), () => onCompare(s.slice(0, 3)), 'plus-btn primary pf-cmp-go') : h('small', {class: 'plus-muted'}, tr('Save one more to compare.', 'שומרים עוד אחד כדי להשוות.')));
    }
    function profDetail(p, all, courses, back, refresh) {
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
        saveBtn(p, refresh),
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
    W.__mpOpenProf = id => { profView = profPending = id; showPage('professions'); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} };
    function professions() {
      // a new visit (tab, menu) opens the list; a link to one profession, Back or a refresh keep it
      if (W.__mpFreshPage) profView = profPending || '';
      profPending = '';
      const wrap = h('div', {class: 'v6-page'});
      const body = h('div'); wrap.append(body);
      // the top back arrow inside one profession returns to the list (owner, 3 Dec 2026)
      try { W.__mpBackHooks = W.__mpBackHooks || {}; W.__mpBackHooks.professions = () => { if (profView && wrap.isConnected) { profView = ''; go(); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} return true; } return false; }; } catch (_) {}
      const go = () => {
        body.replaceChildren(loading());
        Promise.all([load('professions'), load('courses')]).then(([PD, CD]) => {
          const all = PD.professions, courses = CD.courses, s = soft() || {};
          const backToList = () => { profView = ''; go(); try { window.scrollTo(0, 0); document.getElementById('plusPage').scrollTop = 0; } catch (_) {} };
          if (/^cmp:/.test(profView || '')) { const list = profView.slice(4).split(',').map(id => all.find(x => x.id === id)).filter(Boolean); if (list.length >= 2) { body.replaceChildren(compareView(list, courses, backToList)); return; } profView = ''; }
          if (profView) { const p = all.find(x => x.id === profView); if (p) { body.replaceChildren(profDetail(p, all, courses, () => { profView = ''; go(); try { window.scrollTo(0, 0); } catch (_) {} }, () => go())); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} return; } }
          const myFields = arr(s.fields).filter(f => f !== 'unsure');
          const fields = Object.keys(FIELD).filter(f => all.some(p => p.field === f));
          const items = all.map(p => ({p, sc: profScore(p, s), n: profCourses(p, courses).length}))
            .sort((a, b) => (b.sc - a.sc) || (b.n - a.n) || String(L(a.p.title)).localeCompare(String(L(b.p.title)), he() ? 'he' : 'en'));
          const init = {}; if (W.__xField && fields.indexOf(W.__xField) >= 0) { init.field = W.__xField; W.__xField = ''; }
          body.replaceChildren(explorer({
            items, id: x => x.p.id, title: x => L(x.p.title),
            status: x => x.sc >= 3 ? 'fit' : 'all', statuses: ['fit', 'all'], statusLabels: {fit: tr('Best for you', 'הכי מתאימים לך')},
            meta: x => [fieldName(x.p.field), payText(x.p.earnings), x.n ? tr(x.n + ' ways in', x.n + ' דרכים להיכנס') : ''].filter(Boolean).join(' · '),
            why: x => { const out = []; if (myFields.indexOf(x.p.field) >= 0) out.push(tr('Your field', 'התחום שלך')); if (overlap(x.p.likes, s.likes)) out.push(tr('What you enjoy', 'מה שכיף לך')); if (overlap(x.p.workplace, s.workplace)) out.push(tr('Where you like to work', 'איפה שנוח לך לעבוד')); return out; },
            side: () => null,
            hay: x => JSON.stringify([x.p.title, x.p.desc, fieldName(x.p.field), arr(x.p.tasks)]),
            onOpen: x => { profView = x.p.id; go(); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} },
            filters: [{key: 'field', label: tr('Field', 'תחום'), options: fields.map(f => [f, fieldName(f) + (myFields.indexOf(f) >= 0 ? ' ★' : '')]), test: (x, v) => x.p.field === v}],
            initialFilters: init, defaultStatus: init.field ? 'all' : '',
            placeholder: tr('Search a profession, e.g. electrician, cyber, nurse…', 'חיפוש מקצוע, למשל: חשמלאי, סייבר, אחות…'), searchLabel: tr('Search professions', 'חיפוש מקצועות'),
            sortNote: tr('best for you first', 'הכי מתאימים קודם'), featured: 3, featuredTitle: tr('Best for you', 'הכי מתאימים לך'), restTitle: tr('More professions', 'עוד מקצועות'), pageSize: 15,
            top: h('div', {}, savedCard(all, list => { profView = 'cmp:' + list.map(x => x.id).join(','); go(); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} }, p0 => { profView = p0.id; go(); try { document.getElementById('plusPage').scrollTop = 0; } catch (_) {} }, () => go()),
              h('p', {class: 'plus-pill'}, myFields.length ? tr('Sorted by what you told us. Tap a profession for pay, what the work is, and the courses that lead there.', 'מסודר לפי מה שסיפרת. נגיעה במקצוע מראה שכר, איך נראית העבודה והקורסים שמובילים אליו.')
                : tr('Tap a profession for pay, what the work is, and the courses that lead there.', 'נגיעה במקצוע מראה שכר, איך נראית העבודה והקורסים שמובילים אליו.')),
              myFields.length ? null : h('div', {class: 'plus-row'}, btn(tr('Which field fits me?', 'איזה תחום מתאים לי?'), () => showPage('fieldquiz'), 'plus-btn'))),
            after: [h('div', {class: 'plus-row'}, btn(tr('All courses', 'כל הקורסים'), () => showPage('courses'), 'plus-link'), btn(tr('Degrees', 'תארים'), () => showPage('degrees'), 'plus-link')),
              note(tr(all.length + ' professions · pay from Avodata (CBS ' + ((PD.summary && PD.summary.year) || 2024) + ') · checked 2 Dec 2026', all.length + ' מקצועות · שכר מעבודאטה (למ"ס ' + ((PD.summary && PD.summary.year) || 2024) + ') · נבדק 2.12.2026'))]
          }));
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
          const rg = myPlace().region, town = myPlace().name, sf = arr((soft() || {}).fields).filter(f => f !== 'unsure');
          const cities = c => arr(c.locations).map(l => l.city).filter(Boolean);
          const inField = c => arr(c.tags && c.tags.fields).some(f => sf.indexOf(f) >= 0);
          const near = c => c.schedule === 'online' ? 2 : (town && cities(c).indexOf(town) >= 0) ? 3 : (rg && arr(c.region).indexOf(rg) >= 0) ? 2 : 0;
          // the personal order: your field first, then your town / area, then open, free, and the general relevance
          const ps = x => (inField(x.c) ? 6 : 0) + near(x.c) + (x.c.status === 'open' ? 1 : 0) + (x.c.free ? 1 : 0) + Math.min(x.score || 0, 6) * 0.3;
          const all = CD.courses.map(c => Object.assign({c}, rate(c))).map(x => Object.assign(x, {ps: ps(x)})).sort((a, b) => b.ps - a.ps);
          const personal = x => x.st === 'fit' && (sf.length ? inField(x.c) : near(x.c) > 0);
          const KIND = {mod_course: tr('Division (MOD) courses', 'קורסים של האגף'), labor_ministry: tr('Ministry of Labor tracks', 'מגמות משרד העבודה'), college: tr('Colleges', 'מכללות'), private: tr('Other', 'אחר')};
          const SCHED = {day: tr('daytime', 'בוקר'), evening: tr('evenings', 'ערב'), online: tr('online', 'אונליין'), mixed: tr('mixed hours', 'משולב')};
          const cost = c => { const k = c.cost || {}; return c.free ? tr('Free', 'בחינם') : k.selfPay != null ? num(k.selfPay) + ' ₪' : ''; };
          const meta = x => { const c = x.c, where = arr(c.locations).map(l => isHe() ? l.city : (l.cityEn || l.city)).filter(Boolean), me = myPlace().name;
            return [cost(c), c.durationMonths ? tr(c.durationMonths + ' months', c.durationMonths + ' חודשים') : c.durationHours ? tr(c.durationHours + ' hours', c.durationHours + ' שעות') : '',
              c.schedule ? SCHED[c.schedule] || '' : '', me && where.indexOf(me) >= 0 ? me : where.slice(0, 2).join(', ')].filter(Boolean).join(' · '); };
          // why it is high on the list for this person, in a few words
          const why = x => { const c = x.c, t = c.tags || {}, out = [];
            arr(t.fields).filter(f => sf.indexOf(f) >= 0).slice(0, 1).forEach(f => out.push(fieldName(f)));
            if (town && cities(c).indexOf(town) >= 0) out.push(tr('In ' + (W.TC_LOCALITY_EN ? W.TC_LOCALITY_EN(town) : town), 'ב' + town)); else if (c.schedule === 'online') out.push(tr('Online', 'אונליין')); else if (rg && arr(c.region).indexOf(rg) >= 0) out.push(tr('In your area', 'באזור שלך'));
            if (c.status === 'open') out.push(tr('Registration open', 'ההרשמה פתוחה'));
            if (c.free) out.push(tr('Free', 'בחינם'));
            return out; };
          const fieldsHere = Object.keys(FIELD).filter(f => all.some(x => arr(x.c.tags && x.c.tags.fields).indexOf(f) >= 0));
          const init = {}; if (W.__xField) { init.field = W.__xField; W.__xField = ''; }
          const how = sf.length || myPlace().name ? tr('Sorted for you: ' + [sf.length ? sf.map(fieldName).join(', ') : '', myPlace().name ? 'your area' : ''].filter(Boolean).join(' and ') + ' first.', 'מסודר בשבילך: קודם ' + [sf.length ? sf.map(fieldName).join(', ') : '', myPlace().name ? 'האזור שלך' : ''].filter(Boolean).join(' ו') + '.') : '';
          body.replaceChildren(explorer({
            items: all, id: x => x.c.id, title: x => L(x.c.title), status: x => personal(x) ? 'fit' : x.st === 'fit' ? 'also' : x.st, meta, why,
            statusLabels: {fit: tr('Best for you', 'הכי מתאימים לך'), also: tr('Also open to you', 'עוד שפתוחים בפניך')},
            hay: x => JSON.stringify([x.c.title, x.c.desc, x.c.locations, x.c.provider, arr(x.c.tags && x.c.tags.fields).map(fieldName)]),
            detail: x => courseCard(x.c, {toProf: true, flat: true}),
            ask: x => tr('I am looking at the course "' + L(x.c.title) + '". Does it fit me, what does it lead to, and how do I apply?', 'רציתי לשאול על הקורס "' + L(x.c.title) + '": האם הוא מתאים לי, לאן הוא מוביל, ואיך נרשמים?'), askTopic: 'career',
            placeholder: tr('Search a course, field or city…', 'חיפוש קורס, תחום או עיר…'), searchLabel: tr('Search courses', 'חיפוש קורסים'),
            sortNote: tr('best for you first', 'הכי מתאימים קודם'), featured: 3, featuredTitle: tr('Best for you', 'הכי מתאימים לך'), restTitle: tr('More courses', 'עוד קורסים'),
            initialFilters: init, defaultStatus: init.field ? 'all' : '',
            filters: [
              {key: 'field', label: tr('Field', 'תחום'), options: fieldsHere.map(f => [f, fieldName(f) + (sf.indexOf(f) >= 0 ? ' ★' : '')]), test: (x, v) => arr(x.c.tags && x.c.tags.fields).indexOf(v) >= 0},
              {key: 'kind', label: tr('Who runs it', 'מי מפעיל'), options: Object.keys(KIND).filter(k => all.some(x => x.c.kind === k)).map(k => [k, KIND[k]]), test: (x, v) => x.c.kind === v},
              {key: 'price', label: tr('Price', 'מחיר'), options: [['free', tr('Free only', 'רק בחינם')]], test: x => !!x.c.free},
              {key: 'open', label: tr('Registration', 'הרשמה'), options: [['open', tr('Open now', 'פתוחה עכשיו')]], test: x => x.c.status === 'open'}
            ],
            top: h('p', {class: 'plus-pill'}, (how ? how + ' ' : '') + tr('Prices of Ministry of Labor tracks are not published — ask the school.', 'מחירי מגמות משרד העבודה לא מפורסמים, כדאי לשאול את בית הספר.')),
            after: [note(tr(CD.courses.length + ' courses · checked 2 Dec 2026 · registration status as stated on each page that day', CD.courses.length + ' קורסים · נבדק 2.12.2026 · מצב ההרשמה כפי שהופיע בעמוד של כל קורס באותו יום'))]
          }));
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
          const insts = ID.records, progs = PRD.programs, s0 = soft() || {}, myF = arr(s0.fields).filter(f => f !== 'unsure');
          const instById = Object.fromEntries(insts.map(i => [i.id, i]));
          const LEVEL = {ba: tr('Bachelor', 'תואר ראשון'), ma: tr('Master', 'תואר שני'), phd: tr('Doctorate', 'דוקטורט'), cert: tr('Certificate', 'תעודה')};
          const byInst = {}; progs.forEach(p => { if (instById[p.i]) (byInst[p.i] = byInst[p.i] || []).push(p); });
          const fieldsHere = Object.keys(FIELD).filter(f => progs.some(p => arr(p.f).indexOf(f) >= 0));
          const match = (p, f) => (!f.level || p.l === f.level) && (!f.field || arr(p.f).indexOf(f.field) >= 0);
          const items = Object.keys(byInst).map(id => { const ps = byInst[id]; return {id, i: instById[id], ps, fit: myF.length > 0 && ps.some(p => p.l === 'ba' && myF.some(f => arr(p.f).indexOf(f) >= 0))}; })
            .sort((a, b) => (b.fit - a.fit) || (b.ps.length - a.ps.length));
          let field0 = (W.__xField && fieldsHere.indexOf(W.__xField) >= 0 ? W.__xField : '') || myF.find(f => fieldsHere.indexOf(f) >= 0) || ''; W.__xField = '';
          body.replaceChildren(explorer({
            items, id: x => x.id, title: x => L(x.i.title) || x.id,
            status: x => x.fit ? 'fit' : 'all', statuses: ['fit', 'all'], statusLabels: {fit: tr('Has your field', 'יש בו את התחום שלך')},
            meta: (x, f) => { const n = x.ps.filter(p => match(p, f)).length; return [x.i.city ? L(x.i.city) : '', x.i.instTypeName ? L(x.i.instTypeName) : '', tr(n + ' programs', n + ' תוכניות')].filter(Boolean).join(' · '); },
            why: x => [x.i.dischargedAdmission ? tr('Route for discharged soldiers', 'מסלול למשוחררים') : '', x.i.dorms ? tr('Dorms', 'מעונות') : ''],
            side: () => null,
            hay: x => JSON.stringify([x.i.title, x.i.city, x.ps.map(p => p.t)]),
            detail: (x, f) => { const I = x.i, ps = x.ps.filter(p => match(p, f));
              return [I.desc ? h('p', {class: 'plus-muted'}, L(I.desc)) : null,
                h('dl', {class: 'plus-glossary v6-dl'},
                  I.instTypeName ? [h('dt', {}, tr('Type', 'סוג')), h('dd', {}, L(I.instTypeName))] : null,
                  I.address ? [h('dt', {}, tr('Address', 'כתובת')), h('dd', {}, I.address)] : null,
                  I.phone ? [h('dt', {}, tr('Phone', 'טלפון')), h('dd', {}, h('a', {class: 'v6-tel', href: telHref(I.phone)}, h('bdi', {dir: 'ltr'}, I.phone)))] : null,
                  I.dischargedAdmission ? [h('dt', {}, tr('For discharged soldiers', 'למשוחררים')), h('dd', {}, L(I.dischargedAdmission))] : null,
                  I.dorms ? [h('dt', {}, tr('Dorms', 'מעונות')), h('dd', {}, L(I.dorms))] : null,
                  I.tuitionReference && I.tuitionReference.value != null ? [h('dt', {}, tr('Tuition (reference)', 'שכר לימוד (ייחוס)')), h('dd', {}, num(I.tuitionReference.value) + ' ₪ ' + tr('a year', 'לשנה') + (I.tuitionReference.year ? ' · ' + I.tuitionReference.year : ''))] : null,
                  I.recognizedSince ? [h('dt', {}, tr('Recognised since', 'מוכר מאז')), h('dd', {}, fmtDate(I.recognizedSince))] : null),
                relChips(I),
                h('p', {class: 'xp-sub'}, (f.level ? LEVEL[f.level] : tr('Programs', 'תוכניות')) + (f.field ? ' · ' + fieldName(f.field) : '') + ' · ' + ps.length),
                h('ul', {class: 'v6-list'}, ps.slice(0, 80).map(p => h('li', {}, L(p.t), p.dt ? h('small', {class: 'plus-muted'}, ' · ' + p.dt) : null, p.cs && p.cs.he && !/הסמכה|Accredited/.test(L(p.cs)) ? h('small', {class: 'v6-check'}, ' · ' + L(p.cs)) : null))),
                ps.length > 80 ? note(tr('And ' + (ps.length - 80) + ' more — search for a subject.', 'ועוד ' + (ps.length - 80) + ' — אפשר לחפש מקצוע.')) : null,
                checkLine(I),
                h('div', {class: 'plus-row'}, I.website ? ext(tr('Institution site', 'לאתר המוסד'), I.website) : null, addTask(tr('Check studies at ', 'לבדוק לימודים ב') + L(I.title), [I.website, I.phone].filter(Boolean).join('\n')))]; },
            filters: [
              {key: 'level', label: tr('Level', 'רמת לימודים'), options: Object.keys(LEVEL).filter(k => progs.some(p => p.l === k)).map(k => [k, LEVEL[k]]), test: (x, v, f) => x.ps.some(p => match(p, Object.assign({}, f, {level: v})))},
              {key: 'field', label: tr('Field', 'תחום'), options: fieldsHere.map(f => [f, fieldName(f) + (myF.indexOf(f) >= 0 ? ' ★' : '')]), test: (x, v, f) => x.ps.some(p => match(p, Object.assign({}, f, {field: v})))}
            ],
            initialFilters: {level: 'ba', field: field0},
            placeholder: tr('Search a subject or an institution…', 'חיפוש מקצוע לימוד או מוסד…'), searchLabel: tr('Search programs', 'חיפוש תוכניות'),
            sortNote: tr('your field first', 'קודם מה שמתאים לתחום שלך'), pageSize: 12,
            top: h('p', {class: 'plus-pill'}, tr('Every recognised program from the Council for Higher Education list. Tuition, admission and dates are not in the data yet — check with the institution.', 'כל התוכניות המוכרות מרשימת המועצה להשכלה גבוהה. שכר לימוד, תנאי קבלה ומועדים עוד לא נמצאים בנתונים, כדאי לבדוק מול המוסד.')),
            after: [h('div', {class: 'plus-row'}, btn(tr('Scholarships', 'מלגות'), () => showPage('scholarships'), 'plus-link'), btn(tr('Compare study paths', 'השוואת מסלולים'), () => showPage('studypaths'), 'plus-link')),
              note(tr(insts.length + ' institutions · ' + progs.length + ' programs · CHE, checked 2 Dec 2026', insts.length + ' מוסדות · ' + progs.length + ' תוכניות · מל"ג, נבדק 2.12.2026'))]
          }));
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
          const secName = id => { const x = sectors.find(y => y.id === id); return x ? L(x.title) : ''; };
          const mine = p => !!(me.name && p.c && p.c.replace(/[-־]/g, ' ') === me.name.replace(/[-־]/g, ' '));
          const places = D.places.slice().sort((a, b) => (mine(b) - mine(a)) || String(a.c).localeCompare(String(b.c), 'he'));
          // approved places on the explorer: your town first, a sector filter, and the details (form, phone) in place
          const placesX = explorer({
            items: places, id: p => 'pl-' + p.t + '-' + p.c, title: p => p.t,
            status: p => mine(p) ? 'fit' : 'all', statuses: ['fit', 'all'], statusLabels: {fit: me.name ? tr('In ' + (W.TC_LOCALITY_EN ? W.TC_LOCALITY_EN(me.name) : me.name), 'ב' + me.name) : tr('Near you', 'קרוב למקום המגורים')},
            meta: p => [isHe() ? p.c : (p.ce || p.c), secName(p.sr)].filter(Boolean).join(' · '),
            side: () => h('span', {class: 'xp-st xp-st-check'}, tr('Confirm with NI', 'לאשר מול ביטוח לאומי')),
            hay: p => p.t + ' ' + p.c + ' ' + (p.ce || '') + ' ' + secName(p.sr),
            detail: p => [p.f ? h('p', {class: 'plus-muted'}, tr('Form: ', 'טופס: ') + p.f) : null, p.sr ? xChips([p.sr], 1) : null,
              h('div', {class: 'plus-row bn-actions'}, p.ph ? h('a', {class: 'plus-btn primary plus-call', href: telHref(p.ph)}, h('bdi', {dir: 'ltr'}, p.ph)) : null,
                addTask(tr('Preferred work: check ', 'עבודה מועדפת: לבדוק את ') + p.t, [p.c, p.ph || ''].filter(Boolean).join('\n')))],
            filters: [{key: 'sector', label: tr('Sector', 'ענף'), options: sectors.map(x => x.id).filter(id => D.places.some(p => p.sr === id)).map(id => [id, secName(id)]), test: (p, v) => p.sr === v}],
            placeholder: tr('City or place name…', 'עיר או שם המקום…'), searchLabel: tr('Search places', 'חיפוש מקומות'), pageSize: 12, fitCap: 0
          });
          body.replaceChildren(
            h('p', {class: 'plus-pill'}, tr('Places from the National Insurance lookup. Approval is per place and job — always confirm with National Insurance before you start.', 'מקומות מאתר החיפוש של ביטוח לאומי. האישור הוא לכל מקום ותפקיד, ותמיד כדאי לאשר מול ביטוח לאומי לפני שמתחילים.')),
            rules.length ? catalogList(rules, {noSearch: true, featured: 0}) : null,
            h('details', {class: 'plus-card v6-sectors'}, h('summary', {}, tr('Sectors that count', 'ענפים שנחשבים') + ' · ' + sectors.length), catalogList(sectors, {featured: 0})),
            h('h2', {class: 'v6-h'}, tr('Approved places', 'מקומות מאושרים') + ' · ' + D.places.length), placesX,
            h('div', {class: 'plus-row'}, btn(tr('Employers', 'מעסיקים'), () => showPage('employers'), 'plus-link'), btn(tr('What fits me', 'מה מתאים לי'), () => showPage('matches'), 'plus-link')),
            srcLine(D.placeSources));
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- employers ---------------- */
    /* ---------- my applications (owner, 3 Dec 2026: "upgrade the tools themselves"): every place you apply to, where it
       stands — want to apply, sent, interview, offer — and the next tool for that stage. Saved only on this phone. ---------- */
    const APP_ST = () => [['want', tr('To apply', 'להגיש')], ['sent', tr('Sent', 'הגשתי')], ['interview', tr('Interview', 'ראיון')], ['offer', tr('Offer', 'הצעה')], ['no', tr('Not this time', 'לא הפעם')]];
    const apps = () => { P.apps = Array.isArray(P.apps) ? P.apps.filter(a => a && a.name).slice(0, 40) : []; return P.apps; };
    function addApp(name, role) {
      name = String(name || '').trim().slice(0, 80); if (!name) return false;
      const L0 = apps(); if (L0.some(a => a.name === name && (a.role || '') === (role || ''))) { toast(tr('Already in your applications', 'כבר ברשימת המועמדויות')); return false; }
      L0.unshift({id: 'a' + Date.now().toString(36), name, role: String(role || '').trim().slice(0, 80), st: 'want', at: new Date().toISOString().slice(0, 10)}); store(); toast(tr('Added to my applications', 'נוסף למועמדויות שלי')); return true;
    }
    function appsCard() {
      const box = h('section', {class: 'ap'});
      const paint = () => {
        const L0 = apps(), ST = APP_ST(), cnt = k => L0.filter(a => a.st === k).length;
        const nameIn = h('input', {type: 'text', class: 'tx-input ap-in', maxlength: '80', placeholder: tr('Employer', 'מעסיק'), 'aria-label': tr('Employer name', 'שם המעסיק')});
        const roleIn = h('input', {type: 'text', class: 'tx-input ap-in', maxlength: '80', placeholder: tr('Role', 'תפקיד'), 'aria-label': tr('Role', 'תפקיד')});
        const add = () => { if (addApp(nameIn.value, roleIn.value)) paint(); else nameIn.focus(); };
        [nameIn, roleIn].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }));
        const NEXT = {want: [tr('Get the CV ready', 'להכין קורות חיים'), 'cv'], sent: [tr('Prepare for the interview', 'להתכונן לראיון'), 'interviewsim'], interview: [tr('Practise the interview', 'לתרגל את הראיון'), 'interviewsim'], offer: [tr('Check the payslip terms', 'לבדוק את תנאי השכר'), 'payslip']};
        box.replaceChildren(
          h('div', {class: 'ap-head'}, h('b', {}, tr('My applications', 'המועמדויות שלי')), h('small', {}, L0.length ? tr(L0.length + ' places', L0.length + ' מקומות') : tr('Keep track of every place you apply to', 'מעקב אחרי כל מקום שמגישים אליו'))),
          h('ol', {class: 'ap-pipe', 'aria-label': tr('Where your applications stand', 'איפה המועמדויות עומדות')}, ST.slice(0, 4).map(([k, l]) => h('li', {class: cnt(k) ? 'has' : ''}, h('b', {}, String(cnt(k))), h('span', {}, l)))),
          L0.length ? h('ul', {class: 'ap-list'}, L0.map(a => {
            const sel = h('select', {class: 'ap-st is-' + a.st, 'aria-label': tr('Status for ', 'סטטוס עבור ') + a.name, onchange: e => { a.st = e.target.value; a.at = new Date().toISOString().slice(0, 10); store(); paint(); }},
              ...ST.map(([k, l]) => h('option', {value: k, selected: a.st === k ? true : null}, l)));
            const nx = NEXT[a.st];
            return h('li', {class: 'ap-item'},
              h('div', {class: 'ap-main'}, h('b', {}, a.name), a.role ? h('small', {}, a.role) : null, nx ? h('button', {type: 'button', class: 'ap-next', onclick: () => { if (nx[1] === 'interviewsim' && (a.role || a.name)) { P.simTarget = ((a.role ? a.role + ' — ' : '') + a.name).slice(0, 120); store(); } showPage(nx[1]); }}, nx[0] + (he() ? ' ‹' : ' ›')) : null),
              sel, h('button', {type: 'button', class: 'ap-del', 'aria-label': tr('Remove ', 'להסיר את ') + a.name, onclick: () => { P.apps = apps().filter(x => x !== a); store(); paint(); }}, '×'));
          })) : null,
          h('div', {class: 'ap-add'}, nameIn, roleIn, btn(tr('Add', 'להוסיף'), add, 'plus-btn primary')));
      };
      paint();
      return box;
    }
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
          const CATL = {employer_division: tr('Defense employers (via the Division)', 'מעסיקי ביטחון (דרך האגף)'), employer_program: tr('Job programs', 'תוכניות תעסוקה'), employer_public: tr('Government and public companies', 'חברות ממשלתיות וציבוריות'),
            employer_defense: tr('Defense employers (via the Division)', 'מעסיקי ביטחון (דרך האגף)'), career_track: tr('Career tracks', 'מסלולי קריירה'), gov_company: tr('Government companies', 'חברות ממשלתיות')};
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
                const shown = S.sites.filter(x => !qq || FIND(x.t + ' ' + x.c + ' ' + (x.ce || '') + ' ' + (x.a || '') + ' ' + (x.ae || ''), qq)).sort((a, b) => mine(b) - mine(a));
                list.replaceChildren(pager(shown.slice(0, 200), x => h('div', {class: 'plus-card v6-card v6-place'},
                  h('div', {class: 'bn-top'}, h('strong', {class: 'bn-title'}, isHe() ? x.t : (x.te || x.t)), SECT[x.s] ? h('span', {class: 'sch-kind-tag'}, SECT[x.s]) : null),
                  h('p', {class: 'bn-cat'}, [isHe() ? x.c : (x.ce || x.c), isHe() ? x.a : (x.ae || x.a)].filter(Boolean).join(' · ')),
                  x.pw ? xChips([x.pw], 1) : null, // the preferred-work sector this plant belongs to
                  addTask(tr('Employer to check: ', 'מעסיק לבדוק: ') + x.t, [x.c, x.a].filter(Boolean).join(' · '))), null, 8),
                  shown.length > 200 ? note(tr('Showing 200 of ' + shown.length + ' — search a city or a name.', 'מוצגים 200 מתוך ' + shown.length + ' — אפשר לחפש עיר או שם.')) : null);
              };
              search.addEventListener('input', () => { q = search.value; paint(); });
              const t0 = tpl('industry');
              sitesBox.replaceChildren(dChips, t0 ? note(L(t0.desc).replace(/ב[^ ]+ \(.*?\)\. /, '. ')) : null, h('div', {class: 'plus-search'}, search), list,
                note(tr('From the Ministry of Environmental Protection list of plants (data.gov.il). This is not a job listing or a preferred-work approval, and has no contact details.', 'מרשימת המפעלים של המשרד להגנת הסביבה (data.gov.il). זו לא רשימת משרות ולא אישור עבודה מועדפת, ואין בה פרטי קשר.')));
              paint();
            }).catch(() => sitesBox.replaceChildren(dChips, failed(paintSites)));
          };
          body.replaceChildren(appsCard(),
            h('p', {class: 'plus-pill'}, tr('Employers that hire discharged soldiers and the plants in your area. Check openings and terms with each employer.', 'מעסיקים שמגייסים משוחררים, ומפעלים באזור שלך. משרות ותנאים — לבדוק מול כל מעסיק.')),
            catalogList(named, {open: true, statusLabels: {fit: tr('Best for you', 'הכי מתאימים לך'), also: tr('More employers', 'עוד מעסיקים')}, catLabel: r => CATL[r.cat] || '', cats: CATL, placeholder: tr('Search an employer or a job…', 'חיפוש מעסיק או תפקיד…'), extra: r => h('div', {},
              r.careersUrl ? ext(tr('Jobs page', 'עמוד המשרות'), r.careersUrl) : null, r.website && r.website !== r.careersUrl ? [' ', ext(tr('Website', 'אתר'), r.website)] : null,
              h('div', {class: 'plus-row'}, btn(tr('+ To my applications', '+ למועמדויות שלי'), () => { if (addApp(L(r.title || r.name) || '', '')) { const top = body.querySelector('.ap'); if (top) top.replaceWith(appsCard()); } }, 'plus-link')),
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
          // the latest quarter in the record (keys like 2026_q3, then the annual figure)
          const latestKey = o => Object.keys(o || {}).sort((a, b) => (a.replace('annual', 'q0') < b.replace('annual', 'q0') ? 1 : -1))[0];
          const valOf = o => { const k = latestKey(o); return k && o[k] && o[k].value != null ? o[k].value : null; };
          // the fare zones as a small table: each zone in its own colour (the zones are named by colour), ride, day and month (3 Dec 2026)
          const ZONE_C = {'צהוב': '#e3b52f', 'ירוק': '#3f9a4f', 'תכלת': '#5fb8de', 'כחול': '#2f6fb5', 'סגול': '#8458b0', 'אפור': '#9a9a9a', yellow: '#e3b52f', green: '#3f9a4f', 'light blue': '#5fb8de', blue: '#2f6fb5', purple: '#8458b0', grey: '#9a9a9a', gray: '#9a9a9a'};
          const zoneColor = z => { const nm0 = String((z.name && (z.name.he || z.name.en)) || L(z.name) || '').trim().toLowerCase(); const k = Object.keys(ZONE_C).find(c => nm0.indexOf(c.toLowerCase()) === 0); return k ? ZONE_C[k] : 'var(--dust)'; };
          const fareCard = r => h('div', {class: 'plus-card v6-card cl-fares', 'data-xid': r.id}, h('strong', {class: 'bn-title'}, L(r.title)), r.desc ? h('p', {class: 'bn-desc'}, L(r.desc)) : null,
            h('table', {class: 'cl-fare'}, h('thead', {}, h('tr', {}, h('th', {scope: 'col'}, tr('Zone', 'אזור')), h('th', {scope: 'col'}, tr('Ride', 'נסיעה')), h('th', {scope: 'col'}, tr('Day', 'יומי')), h('th', {scope: 'col'}, tr('Month', 'חודשי')))),
              h('tbody', {}, ...arr(r.fareZones).map(z => h('tr', {},
                h('th', {scope: 'row'}, h('span', {class: 'cl-zone'}, h('i', {style: 'background:' + zoneColor(z)}), h('span', {}, L(z.name), z.km ? h('small', {}, [z.km.min, z.km.max].filter(x => x != null).join('–') + tr(' km', ' ק"מ')) : null))),
                h('td', {}, z.singleBus != null ? num(z.singleBus) + ' ₪' : '—'), h('td', {}, z.dailyBus != null ? num(z.dailyBus) + ' ₪' : '—'), h('td', {}, z.monthlyBus != null ? num(z.monthlyBus) + ' ₪' : '—'))))),
            checkLine(r), relChips(r), srcLine(r.sources, r.verified));
          /* 3 Dec 2026: the averages as a chart — every city (or district) on one bar, yours marked, the national
             average as a line; tapping a bar shows that place: by rooms and how it moved this year. CBS figures only. */
          const national = rents.find(r => r.areaType === 'national' || r.areaType === 'country');
          const natV = national ? valOf(national.totalAvg) : null;
          const S = {kind: 'city', sel: (rents.find(mine) || national || rents[0] || {}).id};
          const fx = W.__xFocus && rents.find(r => r.id === W.__xFocus); // opened from a link elsewhere: that place is shown
          if (fx) { S.sel = fx.id; if (fx.areaType === 'district') S.kind = 'district'; }
          const chartBox = h('div', {class: 'cl-chart'}), placeBox = h('div', {class: 'cl-place', 'aria-live': 'polite'});
          const seg = h('div', {class: 'xp-seg cl-seg', role: 'group', 'aria-label': tr('Show', 'להציג')});
          const QK = ['2025_annual', '2026_q1', '2026_q2', '2026_q3'], QL = {'2025_annual': tr('2025', '2025'), '2026_q1': tr('Q1', 'רבעון 1'), '2026_q2': tr('Q2', 'רבעון 2'), '2026_q3': tr('Q3', 'רבעון 3')};
          const paintPlace = () => {
            const r = rents.find(x => x.id === S.sel); if (!r) { placeBox.replaceChildren(); return; }
            const tot = valOf(r.totalAvg), rooms = r.byRooms || {}, labels = r.roomGroups || {};
            const rv = Object.keys(rooms).map(k => [k, valOf(rooms[k])]).filter(x => x[1] != null), rmax = Math.max(1, ...rv.map(x => x[1]));
            const pts = QK.map(k => (r.totalAvg || {})[k] && r.totalAvg[k].value != null ? [k, r.totalAvg[k].value] : null).filter(Boolean);
            let trend = null;
            if (pts.length >= 2) { const lo = Math.min(...pts.map(x => x[1])), hi = Math.max(...pts.map(x => x[1])), span = hi - lo || 1, W0 = 240, H0 = 56;
              // time runs the way the page reads: right to left in Hebrew
              const xy = pts.map((p0, i) => { const x0 = 12 + i * (W0 - 24) / (pts.length - 1); return [isHe() ? W0 - x0 : x0, 8 + (H0 - 16) * (1 - (p0[1] - lo) / span)]; });
              const ch = Math.round((pts[pts.length - 1][1] / pts[0][1] - 1) * 1000) / 10;
              const svg = '<svg viewBox="0 0 ' + W0 + ' ' + H0 + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + xy.map(p0 => p0.map(v => v.toFixed(1)).join(',')).join(' ') + '" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" class="cl-line"/>' + xy.map(p0 => '<circle cx="' + p0[0].toFixed(1) + '" cy="' + p0[1].toFixed(1) + '" r="3.5" fill="currentColor"/>').join('') + '</svg>';
              const sp = h('div', {class: 'cl-spark', dir: 'ltr'}); sp.innerHTML = svg;
              trend = h('div', {class: 'cl-trend', role: 'img', 'aria-label': tr('Change since 2025: ', 'שינוי מאז 2025: ') + (ch > 0 ? '+' : '') + ch + '%'},
                h('div', {class: 'cl-trend-h'}, h('span', {}, tr('Since 2025', 'מאז 2025')), h('b', {class: ch > 0 ? 'is-up' : 'is-down'}, h('bdi', {dir: 'ltr'}, (ch > 0 ? '+' : '') + ch + '%'))), sp,
                h('div', {class: 'cl-trend-x', 'aria-hidden': 'true'}, ...pts.map(p0 => h('span', {}, QL[p0[0]] || p0[0])))); }
            placeBox.replaceChildren(h('section', {class: 'cl-card' + (mine(r) ? ' is-mine' : ''), 'data-xid': r.id},
              h('div', {class: 'cl-card-h'}, h('div', {}, h('small', {}, mine(r) ? tr('Your city', 'העיר שלך') : r.areaType === 'district' ? tr('District', 'מחוז') : r.areaType === 'city' ? tr('City', 'עיר') : tr('Whole country', 'כל הארץ')), h('h3', {}, L(r.areaName) || L(r.title))),
                tot != null ? h('div', {class: 'cl-big'}, h('b', {}, num(Math.round(tot)) + ' ₪'), h('small', {}, tr('a month, all apartments', 'לחודש, כל הדירות'))) : null),
              natV && tot != null && r !== national ? h('p', {class: 'cl-vs'}, (() => { const d0 = Math.round((tot / natV - 1) * 100); return d0 === 0 ? tr('About the national average.', 'בערך כמו הממוצע הארצי.') : d0 > 0 ? tr(d0 + '% above the national average.', d0 + '% מעל הממוצע הארצי.') : tr(-d0 + '% below the national average.', (-d0) + '% מתחת לממוצע הארצי.'); })()) : null,
              rv.length ? h('div', {class: 'cl-rooms'}, ...rv.map(([k, v], i) => { const bar = h('i', {}); bar.style.setProperty('--w', (v / rmax * 100).toFixed(1) + '%'); bar.style.setProperty('--i', String(i));
                return h('div', {class: 'cl-room'}, h('span', {class: 'cl-room-l'}, L(labels[k]) || k), h('span', {class: 'cl-room-t'}, bar), h('span', {class: 'cl-room-v'}, num(Math.round(v)) + ' ₪')); })) : null,
              mineVs(r, tot), cmpBox(r),
              trend, r.period && r.period.label ? h('p', {class: 'cl-period'}, L(r.period.label)) : null, checkLine(r), srcLine(r.sources, r.verified))); };
          // your own rent against this place (owner, 3 Dec 2026: "upgrade the tools themselves") — from the monthly budget or the
          // first-apartment check, compared with the CBS average only; and any second place of the same kind side by side
          const myRent = () => Number((P.budgetPlan || {}).rent) || Number((P.rentCheck || {}).rent) || 0;
          function mineVs(r, tot) {
            const mr = myRent(); if (!mr || tot == null) return null;
            const d0 = Math.round((mr / tot - 1) * 100);
            return h('p', {class: 'cl-mine-vs'}, h('b', {}, tr('Your rent, ' + num(mr) + ' ₪: ', 'שכר הדירה שלך, ' + num(mr) + ' ₪: ')),
              d0 === 0 ? tr('about the average here.', 'בערך הממוצע כאן.') : d0 > 0 ? tr(d0 + '% above the average here.', d0 + '% מעל הממוצע כאן.') : tr(Math.abs(d0) + '% below the average here.', Math.abs(d0) + '% מתחת לממוצע כאן.'));
          }
          function cmpBox(r) {
            const peers = rents.filter(x => x.areaType === r.areaType && x.id !== r.id && valOf(x.totalAvg) != null);
            if (!peers.length) return null;
            const sel = h('select', {class: 'cl-cmp-sel', 'aria-label': tr('Compare with', 'להשוות עם'), onchange: e => { S.cmp = e.target.value; paintPlace(); }},
              h('option', {value: ''}, tr('Compare with…', 'להשוות עם…')), ...peers.map(x => h('option', {value: x.id, selected: S.cmp === x.id ? true : null}, L(x.areaName) || L(x.title))));
            const o = peers.find(x => x.id === S.cmp);
            let tbl = null;
            if (o) {
              const lab = (r.roomGroups || o.roomGroups || {});
              const keys = Object.keys(r.byRooms || {}).filter(k => (o.byRooms || {})[k]);
              const cell = v => v != null ? num(Math.round(v)) + ' ₪' : '—';
              const ch = x => { const pts = ['2025_annual', '2026_q3'].map(k => (x.totalAvg || {})[k] && x.totalAvg[k].value); return pts[0] && pts[1] ? (Math.round((pts[1] / pts[0] - 1) * 1000) / 10) : null; };
              const rowT = (k, a0, b0) => h('div', {class: 'cl-cmp-row'}, h('span', {}, k), h('b', {}, a0), h('b', {}, b0));
              tbl = h('div', {class: 'cl-cmp', role: 'table'},
                h('div', {class: 'cl-cmp-row cl-cmp-head'}, h('span', {}, ''), h('b', {}, L(r.areaName) || L(r.title)), h('b', {}, L(o.areaName) || L(o.title))),
                rowT(tr('All apartments', 'כל הדירות'), cell(valOf(r.totalAvg)), cell(valOf(o.totalAvg))),
                ...keys.map(k => rowT(L(lab[k]) || k, cell(valOf(r.byRooms[k])), cell(valOf(o.byRooms[k])))),
                rowT(tr('Since 2025', 'מאז 2025'), ch(r) != null ? h('bdi', {dir: 'ltr'}, (ch(r) > 0 ? '+' : '') + ch(r) + '%') : '—', ch(o) != null ? h('bdi', {dir: 'ltr'}, (ch(o) > 0 ? '+' : '') + ch(o) + '%') : '—'));
            }
            return h('div', {class: 'cl-cmp-box'}, sel, tbl);
          }
          const paintChart = () => {
            seg.replaceChildren(...[['city', tr('Cities', 'ערים')], ['district', tr('Districts', 'מחוזות')]].map(([k, label]) => h('button', {type: 'button', class: 'xp-segbtn' + (S.kind === k ? ' on' : ''), 'aria-pressed': String(S.kind === k), onclick: () => { S.kind = k; paintChart(); }}, h('span', {}, label))));
            const rows = rents.filter(r => r.areaType === S.kind).map(r => [r, valOf(r.totalAvg)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
            const max = Math.max(1, natV || 0, ...rows.map(x => x[1]));
            const natPos = natV ? (natV / max * 100) : null;
            chartBox.replaceChildren(...rows.map(([r, v], i) => { const bar = h('i', {}); bar.style.setProperty('--w', (v / max * 100).toFixed(1) + '%'); bar.style.setProperty('--i', String(Math.min(i, 20)));
              return h('button', {type: 'button', class: 'cl-bar' + (mine(r) ? ' is-mine' : '') + (S.sel === r.id ? ' on' : ''), 'aria-pressed': String(S.sel === r.id), 'aria-label': (L(r.areaName) || L(r.title)) + ', ' + num(Math.round(v)) + ' ₪',
                onclick: () => { S.sel = r.id; paintChart(); paintPlace(); try { placeBox.scrollIntoView({block: 'nearest', behavior: 'smooth'}); } catch (_) {} }},
                h('span', {class: 'cl-bar-l'}, L(r.areaName) || L(r.title)), h('span', {class: 'cl-bar-t'}, bar, natPos != null ? h('b', {class: 'cl-nat', style: 'inset-inline-start:' + natPos.toFixed(1) + '%'}) : null), h('span', {class: 'cl-bar-v'}, num(Math.round(v)))); }));
          };
          paintChart(); paintPlace();
          body.replaceChildren(
            h('p', {class: 'cl-lead'}, tr('Average free-market rent from the CBS. An average, not the price of a specific apartment.', 'שכר דירה ממוצע בשוק החופשי לפי הלמ"ס. ממוצע, לא מחיר של דירה מסוימת.')),
            h('section', {class: 'cl-chart-card'}, h('div', {class: 'cl-chart-h'}, h('h3', {}, tr('Average rent, ₪ a month', 'שכר דירה ממוצע, ₪ לחודש')), seg),
              natV ? h('p', {class: 'cl-legend'}, h('b', {class: 'cl-nat-key', 'aria-hidden': 'true'}), tr('National average ' + num(Math.round(natV)) + ' ₪', 'ממוצע ארצי ' + num(Math.round(natV)) + ' ₪'), h('span', {class: 'cl-mine-key', 'aria-hidden': 'true'}), tr('Your city', 'העיר שלך')) : null,
              chartBox, h('p', {class: 'cl-tap'}, tr('Tap a bar to see that place by rooms and over the year.', 'נוגעים בעמודה כדי לראות את המקום לפי חדרים ולאורך השנה.'))),
            placeBox,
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
          /* 3 Dec 2026: the dates as a timeline by month — a strip of months on top, each date a short row
             (day, title, how many days are left), opening in place with everything that was on the card */
          const locale = isHe() ? 'he-IL' : 'en-GB', today0 = new Date(); today0.setHours(0, 0, 0, 0);
          const daysTo = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - today0) / 864e5);
          const leftWord = n => n <= 0 ? tr('today', 'היום') : n === 1 ? tr('tomorrow', 'מחר') : tr('in ' + n + ' days', 'בעוד ' + n + ' ימים');
          const ST_PILL = {fit: tr('Fits you', 'מתאים לך'), check: tr('Worth checking', 'כדאי לבדוק')};
          const focusId = W.__xFocus || '';
          const calRow = x => {
            const pad = h('div', {class: 'cal-pad'}), more = h('div', {class: 'cal-more', inert: ''}, h('div', {class: 'cal-more-in'}, pad));
            const n = x.d ? daysTo(x.d) : null;
            const head = h('button', {type: 'button', class: 'cal-head', 'aria-expanded': 'false'},
              x.d ? h('span', {class: 'cal-date' + (n != null && n <= 14 ? ' is-soon' : '')}, h('b', {}, String(x.d.getDate())), h('small', {}, x.d.toLocaleDateString(locale, {weekday: 'short'}))) : h('span', {class: 'cal-date is-none', 'aria-hidden': 'true'}, '?'),
              h('span', {class: 'cal-t'}, h('span', {class: 'cal-title'}, L(x.r.title)),
                h('span', {class: 'cal-sub'}, x.d ? h('span', {class: n != null && n <= 14 ? 'cal-left is-soon' : 'cal-left'}, leftWord(n)) : tr('Date not published', 'מועד לא פורסם'), x.rel ? h('span', {}, tr(', by your discharge date', ', לפי תאריך השחרור שלך')) : null)),
              ST_PILL[x.st] ? h('span', {class: 'cal-st is-' + x.st}, ST_PILL[x.st]) : null, h('span', {class: 'ph-chev', 'aria-hidden': 'true'}));
            const row = h('li', {class: 'cal-row is-' + x.st, 'data-xid': x.r.id}, head, more);
            const fill = () => { if (pad.firstChild) return;
              pad.append(...[x.d ? h('p', {class: 'cal-when'}, h('b', {}, fmtDate(x.d)), x.r.opens ? tr(', opens ', ', נפתח ') + fmtDate(x.r.opens) : '') : null,
                x.r.desc ? h('p', {class: 'bn-desc'}, L(x.r.desc)) : null, x.r.fee && x.r.fee.value != null ? h('p', {class: 'plus-muted'}, tr('Fee: ', 'אגרה: ') + moneyOf(x.r.fee)) : null, x.r.closesRule ? h('p', {class: 'plus-muted'}, L(x.r.closesRule)) : null,
                checkLine(x.r), relChips(x.r), srcLine(x.r.sources, x.r.verified),
                h('div', {class: 'plus-row bn-actions'}, x.r.url ? ext(tr('Official page', 'לעמוד הרשמי'), x.r.url) : null,
                  addTask(L(x.r.title), [x.d ? tr('Date: ', 'מועד: ') + fmtDate(x.d) : '', x.r.url || ''].filter(Boolean).join('\n')))].filter(Boolean)); };
            const setOpen = o => { if (o) fill(); row.classList.toggle('is-open', o); head.setAttribute('aria-expanded', String(o)); if (o) more.removeAttribute('inert'); else more.setAttribute('inert', ''); };
            head.addEventListener('click', () => setOpen(!row.classList.contains('is-open')));
            if (focusId && focusId === x.r.id) setOpen(true);
            return row; };
          const months = new Map(), undated = [];
          live.forEach(x => { if (!x.d) { undated.push(x); return; } const k = x.d.getFullYear() + '-' + String(x.d.getMonth() + 1).padStart(2, '0'); if (!months.has(k)) months.set(k, []); months.get(k).push(x); });
          const mLabel = (k, opt) => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(locale, opt || {month: 'long', year: 'numeric'}); };
          const strip = h('div', {class: 'ph-chips cal-strip', role: 'group', 'aria-label': tr('Jump to a month', 'מעבר לחודש')},
            ...[...months.keys()].map(k => h('button', {type: 'button', class: 'ph-chip', onclick: () => { const el = body.querySelector('[data-month="' + k + '"]'); if (el) try { el.scrollIntoView({block: 'start', behavior: 'smooth'}); } catch (_) {} }},
              h('span', {}, mLabel(k, {month: 'short'})), h('span', {class: 'ph-n'}, String(months.get(k).length)))));
          const fitN = live.filter(x => x.st === 'fit').length;
          body.replaceChildren(h('p', {class: 'cal-lead'}, tr('General dates that apply to you, soonest first. ' + fitN + ' fit you for sure. Dates counted from discharge use your own discharge date.', 'מועדים כלליים שרלוונטיים לך, הקרוב ביותר קודם. ' + fitN + ' מתאימים לך בוודאות. מועדים שנספרים מהשחרור מחושבים לפי תאריך השחרור שלך.')),
            months.size > 1 ? strip : null,
            ...[...months.keys()].map(k => h('section', {class: 'cal-month', 'data-month': k}, h('h3', {class: 'cal-mh'}, mLabel(k)), h('ol', {class: 'cal-list'}, months.get(k).map(calRow)))),
            undated.length ? h('section', {class: 'cal-month'}, h('h3', {class: 'cal-mh'}, tr('No date published yet', 'עוד לא פורסם מועד')), h('ol', {class: 'cal-list'}, undated.map(calRow))) : null,
            rest.length ? h('details', {class: 'plus-card bn-nogroup'}, h('summary', {}, tr('Passed, or not for you', 'עברו, או לא רלוונטיים לך') + ' · ' + rest.length), ...rest.map(card)) : null,
            h('div', {class: 'plus-row'}, btn(tr('My dates', 'המועדים שלי'), () => showPage('deadlines'), 'plus-link')));
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- the big trip, 3 Dec 2026: a ticket with the month you fly and how ready you are,
       then the four kinds of things to sort out (money, documents, health, safety) as a checklist that opens in place.
       Official sources only; the month and the ticks stay on this phone. ---------------- */
    /* the money for the trip, from the person's own grant plan (owner, 3 Dec 2026: "upgrade the tools themselves") */
    function tripMoney() {
      const G = P.grantPlan || {}, trip = Number((G.parts || {}).trip) || 0, tot = Number(G.total) || 0;
      return h('section', {class: 'bt-money'},
        h('div', {}, h('small', {}, tr('Money for the trip', 'כסף לטיול')),
          h('b', {}, trip ? money0(trip) : tr('Not planned yet', 'עוד לא תוכנן')),
          h('span', {}, trip ? (tot ? tr('of your ' + money0(tot) + ' grant, by your plan', 'מתוך מענק של ' + money0(tot) + ', לפי התוכנית שלך') : tr('by your grant plan', 'לפי תוכנית המענק שלך')) : tr('Plan how much of the grant goes to the trip.', 'מתכננים כמה מהמענק הולך לטיול.'))),
        btn(trip ? tr('Change', 'לשנות') : tr('Plan it', 'לתכנן'), () => showPage('grantplan'), 'plus-btn'));
    }
    const money0 = n => Math.round(n).toLocaleString(isHe() ? 'he-IL' : 'en-US') + ' ₪';
    function bigtripPage() {
      const wrap = h('div', {class: 'v6-page bt'});
      const body = h('div'); wrap.append(body);
      const CATS = [['trip_money', 'wallet', tr('Money', 'כסף')], ['trip_docs', 'file', tr('Documents', 'מסמכים')], ['trip_health', 'heart', tr('Health', 'בריאות')], ['trip_safety', 'shield', tr('Safety', 'בטיחות')]];
      const ICO = {wallet: '<path d="M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><path d="M3 7l12-4v4"/><circle cx="16.5" cy="13.5" r="1.3"/>', file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>', heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'};
      const svgIco = k => { const sp = h('span', {class: 'bt-ico', 'aria-hidden': 'true'}); sp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICO[k] || '') + '</svg>'; return sp; };
      P.tripDone = Array.isArray(P.tripDone) ? P.tripDone : [];
      const go = () => {
        body.replaceChildren(loading());
        load('bigtrip').then(doc => {
          const recs = arr(doc.records), total = recs.length;
          const ticket = h('section', {class: 'bt-ticket'}), sections = h('div', {class: 'bt-secs'});
          const doneN = () => recs.filter(r => P.tripDone.indexOf(r.id) >= 0).length;
          const paintTicket = () => {
            const month = h('input', {type: 'month', class: 'bt-month', 'aria-label': tr('The month you fly', 'החודש שטסים'), value: /^\d{4}-\d{2}$/.test(P.tripMonth || '') ? P.tripMonth : ''});
            month.addEventListener('change', () => { P.tripMonth = month.value; try { store(); } catch (_) {} paintTicket(); });
            let when = tr('Pick the month to see how long is left', 'בוחרים חודש ורואים כמה זמן נשאר');
            if (/^\d{4}-\d{2}$/.test(P.tripMonth || '')) { const [y, m] = P.tripMonth.split('-').map(Number), now = new Date(), months = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
              when = months > 1 ? tr('In about ' + months + ' months', 'בעוד כ-' + months + ' חודשים') : months === 1 ? tr('Next month', 'בחודש הבא') : months === 0 ? tr('This month', 'החודש') : tr('That month has passed', 'החודש הזה כבר עבר'); }
            const n = doneN(), R0 = 22, C = 2 * Math.PI * R0, ring = h('span', {class: 'bt-ring'});
            ring.innerHTML = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="' + R0 + '" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="5"/><circle cx="26" cy="26" r="' + R0 + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + (C * (total ? n / total : 0)).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 26 26)" class="bt-arc"/></svg>';
            if (total && n >= total) ring.append(h('b', {}, '✓'));
            ticket.replaceChildren(
              h('div', {class: 'bt-half'}, h('small', {}, tr('Departure', 'יציאה')), month, h('span', {class: 'bt-when'}, when)),
              h('div', {class: 'bt-cut', 'aria-hidden': 'true'}),
              h('div', {class: 'bt-half bt-ready'}, ring, h('div', {}, h('small', {}, tr('Ready', 'מוכנות')), h('b', {class: 'bt-n'}, n + '/' + total))));
          };
          const row = r => {
            const id = r.id, done = () => P.tripDone.indexOf(id) >= 0;
            const pad = h('div', {class: 'cal-pad bt-pad'}), more = h('div', {class: 'cal-more', inert: ''}, h('div', {class: 'cal-more-in'}, pad));
            const cb = h('input', {type: 'checkbox', class: 'bt-cb', checked: done() || undefined, 'aria-label': L(r.title)});
            const head = h('button', {type: 'button', class: 'cal-head bt-head', 'aria-expanded': 'false'}, h('span', {class: 'cal-t'}, h('span', {class: 'cal-title'}, L(r.title))), h('span', {class: 'ph-chev', 'aria-hidden': 'true'}));
            const li = h('li', {class: 'cal-row bt-row' + (done() ? ' is-done' : ''), 'data-xid': id}, h('div', {class: 'bt-line'}, h('label', {class: 'bt-check'}, cb), head), more);
            cb.addEventListener('change', () => { P.tripDone = P.tripDone.filter(x => x !== id); if (cb.checked) P.tripDone.push(id); try { store(); } catch (_) {} li.classList.toggle('is-done', cb.checked); paintTicket(); paintCounts(); });
            const fill = () => { if (pad.firstChild) return;
              pad.append(...[r.desc ? h('p', {class: 'bn-desc'}, L(r.desc)) : null, checkLine(r), relChips(r), srcLine(r.sources, r.verified),
                h('div', {class: 'plus-row bn-actions'}, r.url ? ext(tr('Official page', 'לעמוד הרשמי'), r.url) : null,
                  !P.infoOnly && typeof openTopic === 'function' ? h('button', {type: 'button', class: 'mp-act is-main', onclick: () => openTopic('money', tr('Before my big trip, about "' + L(r.title) + '": what exactly do I need to do?', 'לפני הטיול הגדול, לגבי "' + L(r.title) + '": מה בדיוק צריך לעשות?'))}, tr('Ask the Companion about this', 'לשאול את המלווה על זה')) : null)].filter(Boolean)); };
            const setOpen = o => { if (o) fill(); li.classList.toggle('is-open', o); head.setAttribute('aria-expanded', String(o)); if (o) more.removeAttribute('inert'); else more.setAttribute('inert', ''); };
            head.addEventListener('click', () => setOpen(!li.classList.contains('is-open')));
            if (W.__xFocus === id) setOpen(true);
            return li; };
          const counts = {};
          const paintCounts = () => Object.keys(counts).forEach(k => { const rs = recs.filter(r => r.cat === k); counts[k].textContent = rs.filter(r => P.tripDone.indexOf(r.id) >= 0).length + '/' + rs.length; });
          CATS.forEach(([k, ico, label]) => { const rs = recs.filter(r => r.cat === k); if (!rs.length) return;
            counts[k] = h('span', {class: 'bt-count'});
            sections.append(h('section', {class: 'bt-sec'}, h('div', {class: 'bt-sec-h'}, svgIco(ico), h('h3', {}, label), counts[k]), h('ol', {class: 'cal-list'}, rs.map(row)))); });
          const others = recs.filter(r => !CATS.some(c => c[0] === r.cat));
          if (others.length) sections.append(h('section', {class: 'bt-sec'}, h('div', {class: 'bt-sec-h'}, h('h3', {}, tr('More', 'עוד'))), h('ol', {class: 'cal-list'}, others.map(row))));
          paintTicket(); paintCounts();
          body.replaceChildren(h('p', {class: 'cal-lead'}, tr('Before the big trip: money, documents, health and safety, only from official sources. Tick what is done; it stays on this phone.', 'לפני הטיול הגדול: כסף, מסמכים, בריאות ובטיחות, רק ממקורות רשמיים. מסמנים מה כבר טופל, וזה נשאר בטלפון הזה.')),
            ticket, tripMoney(), sections,
            doc.summary && doc.summary.missingSources ? note(tr('Not everything is here: some dates, addresses or opening hours were not published. Check the official site before you go.', 'לא הכול כאן: חלק מהמועדים, הכתובות או שעות הפתיחה לא פורסמו. לפני שפונים, כדאי לבדוק באתר הרשמי.')) : null,
            h('div', {class: 'plus-row'}, btn(tr('Trip budget', 'תקציב לטיול'), () => showPage('budgetplan'), 'plus-link'), btn(tr('Travel insurance', 'ביטוח נסיעות'), () => showPage('insurance'), 'plus-link')));
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* ---------------- rights at work, 3 Dec 2026: a quick check of your own pay against the minimum wage,
       and what goes to the pension each month, using only the figures on the cards below ---------------- */
    function payCheck(doc) {
      const R = id => arr(doc && doc.records).find(r => r.id === id) || {};
      const vals = id => arr(R(id).values);
      const minH = (vals('wr_min_wage_hourly')[0] || {}).value, minFrom = (vals('wr_min_wage_hourly')[0] || {}).effectiveFrom;
      const fullWeek = (vals('wr_full_time_week')[0] || {}).value || 42;
      const pen = vals('wr_pension'), pEmp = (pen[1] || {}).value, pEr = (pen[2] || {}).value, pSev = (pen[3] || {}).value;
      if (typeof minH !== 'number') return null;
      P.payCheck = P.payCheck && typeof P.payCheck === 'object' ? P.payCheck : {};
      const wage = h('input', {type: 'number', inputmode: 'decimal', min: '0', step: '0.1', class: 'pc-in', placeholder: '₪', 'aria-label': tr('Gross pay per hour', 'שכר לשעה, ברוטו')});
      const hours = h('input', {type: 'number', inputmode: 'numeric', min: '1', max: '80', class: 'pc-in', 'aria-label': tr('Hours a week', 'שעות בשבוע')});
      wage.value = P.payCheck.h || ''; hours.value = P.payCheck.w || String(fullWeek);
      const out = h('div', {class: 'pc-out', 'aria-live': 'polite'});
      const parts = [[pEmp, tr('From you', 'ממך'), 'is-you'], [pEr, tr('Employer', 'מהמעסיק'), 'is-er'], [pSev, tr('Severance', 'לפיצויים'), 'is-sev']];
      const paint = () => {
        const w = Number(wage.value), hw = Math.min(80, Number(hours.value) || fullWeek);
        P.payCheck = {h: wage.value, w: hours.value}; try { store(); } catch (_) {}
        if (!(w > 0)) { out.replaceChildren(h('p', {class: 'pc-hint'}, tr('Type your gross pay per hour (it is on the payslip) and compare it with the minimum wage.', 'מקלידים את השכר לשעה ברוטו (הוא מופיע בתלוש) ומשווים לשכר המינימום.'))); return; }
        const max = Math.max(minH * 1.8, w * 1.12), low = w < minH;
        const fill = h('i', {}); fill.style.width = Math.min(100, w / max * 100).toFixed(1) + '%';
        const mk = h('b', {class: 'pc-min'}); mk.style.insetInlineStart = (minH / max * 100).toFixed(1) + '%';
        const pct = Math.round((w / minH - 1) * 100);
        const monthly = w * hw * 52 / 12;
        out.replaceChildren(
          h('div', {class: 'pc-gauge' + (low ? ' is-low' : '')}, h('div', {class: 'pc-track', 'aria-hidden': 'true'}, fill, mk),
            h('div', {class: 'pc-gauge-l'}, h('span', {}, tr('Minimum ', 'מינימום ') + num(minH) + ' ₪'), h('span', {class: 'pc-you'}, tr('You ', 'אצלך ') + num(w) + ' ₪'))),
          low ? h('div', {class: 'pc-v is-low'}, h('p', {}, tr('Below the minimum wage by ' + num(Math.round((minH - w) * 100) / 100) + ' ₪ an hour. Worth checking with the employer; you can also complain.', 'מתחת לשכר המינימום ב-' + num(Math.round((minH - w) * 100) / 100) + ' ₪ לשעה. כדאי לבדוק מול המעסיק, ואפשר גם להתלונן.')),
              W.MomentumXref ? h('button', {type: 'button', class: 'mp-act is-main', onclick: () => W.MomentumXref.go('wr_report_violation')}, tr('Where to complain', 'איפה מתלוננים')) : null)
            : h('p', {class: 'pc-v'}, pct <= 0 ? tr('That is the minimum wage.', 'זה שכר המינימום.') : tr(pct + '% above the minimum wage.', pct + '% מעל שכר המינימום.')),
          pEmp != null && pEr != null && pSev != null ? h('div', {class: 'pc-pen'},
            h('p', {class: 'pc-pen-h'}, tr('Pension each month, on about ' + num(Math.round(monthly)) + ' ₪ gross', 'פנסיה בכל חודש, על כ-' + num(Math.round(monthly)) + ' ₪ ברוטו')),
            h('div', {class: 'pc-stack', 'aria-hidden': 'true'}, ...parts.map(([pc, , cls]) => { const i0 = h('i', {class: cls}); i0.style.flexGrow = String(pc); return i0; })),
            h('div', {class: 'pc-keys'}, ...parts.map(([pc, lb, cls]) => h('span', {class: cls}, h('b', {}), lb + ' ' + num(pc) + '%: ' + num(Math.round(monthly * pc / 100)) + ' ₪'))),
            R('wr_pension').desc ? h('p', {class: 'pc-fine'}, L(R('wr_pension').desc)) : null) : null,
          h('p', {class: 'pc-fine'}, tr('Monthly pay is estimated as hours a week × 52 ÷ 12.', 'השכר החודשי מוערך כשעות בשבוע × 52 ÷ 12.')));
      };
      wage.addEventListener('input', paint); hours.addEventListener('input', paint); paint();
      return h('section', {class: 'pc'}, h('h3', {class: 'pc-h'}, tr('Quick check of your pay', 'בדיקה מהירה של השכר שלך')),
        h('div', {class: 'pc-ins'}, h('label', {class: 'plus-field'}, h('span', {}, tr('Gross pay per hour', 'שכר לשעה, ברוטו')), wage), h('label', {class: 'plus-field'}, h('span', {}, tr('Hours a week', 'שעות בשבוע')), hours)),
        out, minFrom ? h('p', {class: 'pc-fine'}, tr('Minimum wage from ', 'שכר המינימום החל מ-') + fmtDate(minFrom) + tr(', from the card below.', ', לפי הכרטיס למטה.')) : null);
    }

    /* ---------------- starting a business, 3 Dec 2026: the road in four stations — learn, get guidance, fund, licence —
       each with how many options it has; a station filters the list below to its own kinds ---------------- */
    function entPage() {
      const cats = {course: tr('Courses', 'קורסים'), accelerator: tr('Accelerators', 'מאיצים'), loan: tr('Loans', 'הלוואות'), licensing: tr('Licensing', 'רישוי'), support_center: tr('Support centres', 'מרכזי תמיכה'), deposit_use: tr('The deposit', 'הפיקדון'), guide: tr('Guides', 'מדריכים'), tool: tr('Tools', 'כלים')};
      const STATIONS = [['learn', tr('Learn', 'ללמוד'), ['course', 'guide', 'tool']], ['guide', tr('Get guidance', 'ליווי'), ['accelerator', 'support_center']], ['fund', tr('Fund it', 'מימון'), ['loan', 'deposit_use']], ['license', tr('Licence', 'רישוי'), ['licensing']]];
      const wrap = h('div', {class: 'v6-page'}, h('p', {class: 'plus-pill'}, tr('Opening a business: courses, accelerators, loans, licences and support centres.', 'לפתוח עסק: קורסים, מאיצים, הלוואות, רישוי ומרכזי תמיכה.')));
      const body = h('div'); wrap.append(body);
      const go = () => {
        body.replaceChildren(loading());
        load('entrepreneurship').then(doc => {
          const recs = arr(doc.records), S = {st: ''};
          const road = h('div', {class: 'en-road', role: 'group', 'aria-label': tr('The road to your own business', 'הדרך לעסק משלך')});
          const listBox = h('div', {class: 'en-list'});
          const paint = () => {
            road.replaceChildren(...STATIONS.map(([k, label, cs], i) => { const n = recs.filter(r => cs.indexOf(r.cat) >= 0).length; if (!n) return null;
              return h('button', {type: 'button', class: 'en-st' + (S.st === k ? ' on' : ''), 'aria-pressed': String(S.st === k), onclick: () => { S.st = S.st === k ? '' : k; paint(); }},
                h('span', {class: 'en-dot', 'aria-hidden': 'true'}, String(i + 1)), h('span', {class: 'en-label'}, label), h('span', {class: 'en-n'}, tr(n + ' options', n + ' אפשרויות'))); }).filter(Boolean));
            const st = STATIONS.find(x => x[0] === S.st), rs = st ? recs.filter(r => st[2].indexOf(r.cat) >= 0) : recs;
            listBox.replaceChildren(st ? h('p', {class: 'en-showing'}, tr('Showing: ', 'מוצג: ') + st[1] + ' (' + rs.length + ')', ' ', h('button', {type: 'button', class: 'plus-link', onclick: () => { S.st = ''; paint(); }}, tr('Show everything', 'להציג הכול'))) : null,
              catalogList(rs, {cats, extra: extraEnt}));
          };
          paint();
          body.replaceChildren(h('section', {class: 'en-card'}, h('h3', {}, tr('The road to your own business', 'הדרך לעסק משלך')), road,
            h('p', {class: 'en-tip'}, tr('Tap a station to see only its options.', 'נוגעים בתחנה כדי לראות רק את האפשרויות שלה.'))), listBox,
            doc.summary && doc.summary.missingSources ? note(tr('Not everything is here: some dates, addresses or opening hours were not published. Check the official site before you go.', 'לא הכול כאן: חלק מהמועדים, הכתובות או שעות הפתיחה לא פורסמו. לפני שפונים, כדאי לבדוק באתר הרשמי.')) : null);
        }).catch(() => body.replaceChildren(failed(go)));
      };
      go();
      return wrap;
    }

    /* volunteering, 3 Dec 2026: many scholarships ask for volunteering hours — say how many of the ones open to this person do */
    function volSch() {
      const V = W.TC_V6_SCHOLARSHIPS, items = (V && Array.isArray(V.items)) ? V.items : [];
      const open = items.filter(x => (x.volunteerRequired || x.volunteerHours) && rate(x).st !== 'no' && rate(x).st !== 'hidden');
      if (!open.length) return null;
      const ex = open.filter(x => x.volunteerHours).sort((a, b) => b.volunteerHours - a.volunteerHours)[0];
      const cap = h('div', {class: 'vs-n', 'aria-hidden': 'true'}); cap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/><path d="M22 9v6"/></svg>';
      return h('section', {class: 'vs-card'}, cap,
        h('div', {}, h('b', {}, tr('Volunteering that also counts for a scholarship', 'התנדבות שגם מקדמת מלגה')),
          h('p', {}, tr(open.length + ' scholarships open to you ask for volunteering hours' + (ex ? ', for example ' + L(ex.name) + ' (' + ex.volunteerHours + ' hours)' : '') + '.', open.length + ' מלגות שפתוחות בפניך מבקשות שעות התנדבות' + (ex ? ', למשל ' + L(ex.name) + ' (' + ex.volunteerHours + ' שעות)' : '') + '.')),
          h('button', {type: 'button', class: 'mp-act is-main', onclick: () => showPage('scholarships')}, tr('To the scholarships', 'למלגות'))));
    }

    /* military recognition, 3 Dec 2026: type a role the way it is said in the army and see it in civilian words,
       in Hebrew and in English for a CV — the same on-phone translator the CV builder uses */
    function roleBox() {
      const M = W.MomentumMil; if (!M || !M.translate) return null;
      const inp = h('input', {type: 'text', class: 'rt-in', maxlength: '120', autocomplete: 'off', enterkeyhint: 'done', placeholder: tr('e.g. squad commander, 8 soldiers', 'למשל: מ"כ, 8 חיילים'), 'aria-label': tr('Your role in service', 'התפקיד שלך בשירות')});
      inp.value = typeof P.roleTry === 'string' ? P.roleTry : '';
      const out = h('div', {class: 'rt-out', 'aria-live': 'polite'});
      const paint = () => {
        const t = inp.value.trim(); P.roleTry = t; try { store(); } catch (_) {}
        if (!t) { out.replaceChildren(h('p', {class: 'rt-hint'}, tr('Type it the way you would say it in the army. It is translated here, on the phone.', 'כותבים כמו שאומרים בצבא. התרגום קורה כאן, בטלפון.'))); return; }
        let a = null, e = null; try { a = M.translate(t, {lang: 'he', gender: P.gender}); e = M.translate(t, {lang: 'en'}); } catch (_) {}
        if (!a || !a.roleId) { out.replaceChildren(h('p', {class: 'rt-hint'}, tr('No known role found. Try another wording, for example: squad commander, medic, quartermaster, control room.', 'לא זוהה תפקיד מוכר. אפשר לנסות ניסוח אחר, למשל: מ"כ, חובש, אפסנאי, חמ"ל.'))); return; }
        if (a.ambiguous) { out.replaceChildren(h('div', {class: 'rt-q'}, h('b', {}, tr('One more detail', 'עוד פרט אחד')), ...(a.questions || []).map(q => h('p', {}, q.q)))); return; }
        const enLines = (e && e.lines) || [];
        out.replaceChildren(h('div', {class: 'rt-cols'},
            h('div', {class: 'rt-col'}, h('small', {}, tr('In Hebrew', 'בעברית')), ...(a.lines || []).map(l => h('p', {}, l))),
            enLines.length ? h('div', {class: 'rt-col', dir: 'ltr', lang: 'en'}, h('small', {}, 'In English, for a CV'), ...enLines.map(l => h('p', {}, l))) : null),
          (a.questions || []).length ? h('p', {class: 'rt-hint'}, tr('To make it exact: ', 'כדי לדייק: ') + a.questions.map(q => q.q).join(' ')) : null,
          h('div', {class: 'mp-actions'},
            h('button', {type: 'button', class: 'mp-act is-main', onclick: () => showPage('cv')}, tr('Use it in my CV', 'להשתמש בזה בקורות החיים')),
            h('button', {type: 'button', class: 'mp-act', onclick: () => { const txt = (a.lines || []).concat(enLines).join('\n'); try { navigator.clipboard.writeText(txt).then(() => toast(tr('Copied', 'הועתק')), () => toast(tr('Could not copy', 'לא הצלחתי להעתיק'))); } catch (_) { toast(tr('Could not copy', 'לא הצלחתי להעתיק')); } }}, tr('Copy', 'העתקה'))),
          h('p', {class: 'rt-fine'}, tr('Common civilian usage, not an official equivalence.', 'ניסוח אזרחי מקובל, לא שקילות רשמית.')));
      };
      let t0 = 0; inp.addEventListener('input', () => { clearTimeout(t0); t0 = setTimeout(paint, 250); });
      paint();
      return h('section', {class: 'rt'}, h('h3', {}, tr('Your role in civilian words', 'התפקיד שלך במילים אזרחיות')), inp, out);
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
      volunteering: pageOf({file: 'volunteering', top: () => volSch(), intro: tr('Volunteering that fits you — a way to meet people, give and find direction.', 'התנדבות שמתאימה לך — דרך להכיר אנשים, לתת ולמצוא כיוון.'),
        cats: {volunteering_org: tr('Organisations', 'ארגונים'), volunteering_youth_center: tr('Youth centres', 'מרכזי צעירים'), volunteering_paid: tr('Paid', 'בתשלום')}, extra: extraVol, open: true}),
      entrepreneurship: () => entPage(),
      workerrights: pageOf({file: 'workerrights', intro: tr('Your rights at work — minimum wage, notice, holidays, sick days. Figures with the date they apply from.', 'הזכויות שלך בעבודה — שכר מינימום, הודעה מוקדמת, חופשה, מחלה. מספרים עם התאריך שממנו הם חלים.'), extra: extraRights, top: doc => payCheck(doc)}),
      bigtrip: () => bigtripPage(),
      milrecog: pageOf({file: 'milrecog', top: () => { const D = W.MOMENTUM_MIL_DICT || {}, R = D.courseRecognition || {}, IND = arr(D.industries), CVE = arr(D.cvEnglish);
          return h('div', {}, roleBox(), R.summary ? section(tr('Civil recognition of military training', 'הכרה אזרחית בהכשרות צבאיות'), h('p', {}, L(R.summary)),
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
      const focus = W.__groupFocus; W.__groupFocus = null;
      const all = arr(G.topics);
      const focusT = focus ? all.find(t => t.id === focus) : null;
      const C = (W.TC_V6_CONTACTS && (W.TC_V6_CONTACTS.contacts || W.TC_V6_CONTACTS.items)) || [];
      let ds = null; try { ds = W.TCProfile.derived().daysSinceDischarge; } catch (_) {}
      const phoneOf = c => c.tel || (c.channels && c.channels.phone) || '';
      /* 3 Dec 2026: the group's topics as a short road (who counts, getting recognised, the first weeks; or the hesder
         route, money, shalat, after) plus "if this is you" cases, and the people to call first as phone rows. */
      const GROUPS = [['lone', tr('Lone soldiers', 'חיילים בודדים')], ['hesder', tr('Hesder yeshivas', 'ישיבות ההסדר')]].filter(g => all.some(t => t.group === g[0]));
      const S = {g: focusT ? focusT.group : (hes && !lone ? 'hesder' : (GROUPS[0] || ['lone'])[0]), open: {}};
      if (focusT) S.open[focusT.id] = true;
      const CASES = {'extra.lone_shlichut_housing': 1, 'extra.lone_oleh_extras': 1, 'extra.lone_haredi': 1};
      const PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
      const wrap = h('div', {class: 'mg'});
      const body = h('div', {class: 'mg-body'});
      const peopleFor = g => {
        const ids = [].concat(g === 'lone' ? ['ct_agaf_lone', 'ct_idf_lone_center'] : [], g === 'lone' && oleh ? ['ct_nbn_lone', 'ct_kenafayim', 'ct_aliyah_ministry', 'ct_moia_students'] : [],
          g === 'lone' && !oleh ? ['ct_yated', 'ct_yated_army_society'] : [], g === 'lone' && ds != null && ds >= 31 && ds <= 60 ? ['ct_mofet_grant_whatsapp'] : [], g === 'hesder' ? ['ct_hesder_association', 'ct_shaar_laatid'] : []);
        return ids.map(id => C.find(c => c.id === id)).filter(Boolean); };
      const personRow = c => { const ph = phoneOf(c), wa = /whatsapp/.test(c.id) ? ph : '', href = ph ? (wa ? 'https://wa.me/972' + String(wa).replace(/\D/g, '').replace(/^0/, '') : 'tel:' + String(ph).replace(/[^\d*#+]/g, '')) : '';
        const call = href ? h('a', Object.assign({class: 'ph-call', href, 'aria-label': tr('Call ', 'להתקשר: ') + L(c.name || c.title) + ', ' + ph}, wa ? {target: '_blank', rel: 'noopener noreferrer'} : {}), h('span', {class: 'mg-ph', 'aria-hidden': 'true'}), h('bdi', {dir: 'ltr'}, ph))
          : (c.url ? h('a', {class: 'ph-call is-web', href: c.url, target: '_blank', rel: 'noopener noreferrer'}, tr('Site', 'אתר')) : null);
        if (call) { const ic = call.querySelector('.mg-ph'); if (ic) ic.innerHTML = PHONE; }
        return h('li', {class: 'ph-row ph-f-support', 'data-xid': c.id}, h('div', {class: 'ph-line'}, h('div', {class: 'ph-txt'}, h('span', {class: 'ph-name'}, L(c.name || c.title)), Lh(c.note) ? h('span', {class: 'ph-sub'}, Lh(c.note)) : null), call)); };
      const topicEl = (t, n, opt) => {
        const id = t.id, more = h('div', {class: 'mg-more', inert: ''}), pad = h('div', {class: 'mg-pad'}); more.append(h('div', {class: 'mg-more-in'}, pad));
        const head = h('button', {type: 'button', class: 'mg-head', 'aria-expanded': 'false'},
          n ? h('span', {class: 'mg-n', 'aria-hidden': 'true'}, String(n)) : null,
          h('span', {class: 'mg-t'}, h('span', {class: 'mg-title'}, t.title || t.id), t.hebrewOnly && !isHe() ? h('span', {class: 'mg-first'}, 'Details in Hebrew') : arr(t.items)[0] ? h('span', {class: 'mg-first'}, String(arr(t.items)[0])) : null),
          opt && opt.mine ? h('span', {class: 'mg-mine'}, tr('For you', 'בשבילך')) : null, h('span', {class: 'ph-chev', 'aria-hidden': 'true'}));
        const el = h('li', {class: 'mg-topic' + (n ? ' is-step' : ''), id: 'gt-' + id.replace(/\W/g, '-')}, head, more);
        const fill = () => { if (pad.firstChild) return;
          if (t.hebrewOnly) pad.append(h('p', {class: 'plus-muted'}, 'Details in Hebrew:'));
          pad.append(h('ul', {class: 'mg-items', dir: t.hebrewOnly ? 'rtl' : null, lang: t.hebrewOnly ? 'he' : null}, arr(t.items).map(x => h('li', {}, x))));
          if (t.note) pad.append(h('p', {class: 'mg-note', dir: t.hebrewOnly ? 'rtl' : null}, t.note));
          pad.append(h('div', {class: 'mg-foot'}, h('span', {class: 'mg-src'}, t.verified ? tr('checked ', 'נבדק ') + fmtDate(t.verified) : '', t.url ? [' ', h('a', {class: 'plus-link', href: t.url, target: '_blank', rel: 'noopener noreferrer'}, tr('source', 'למקור') + ' ↗')] : null),
            !P.infoOnly && typeof openTopic === 'function' ? h('button', {type: 'button', class: 'mp-act is-main', onclick: () => openTopic('rights', tr('About "' + (t.title || '') + '": what does it mean for me, and what should I do first?', 'לגבי "' + (t.title || '') + '": מה זה אומר בשבילי, ומה כדאי לעשות קודם?'))}, tr('Ask the Companion about this', 'לשאול את המלווה על זה')) : null)); };
        const setOpen = open => { if (open) fill(); el.classList.toggle('is-open', open); head.setAttribute('aria-expanded', String(open)); S.open[id] = open; if (open) more.removeAttribute('inert'); else more.setAttribute('inert', ''); };
        head.addEventListener('click', () => setOpen(!el.classList.contains('is-open')));
        if (S.open[id]) { setOpen(true); setTimeout(() => { try { el.scrollIntoView({block: 'start'}); } catch (_) {} }, 60); }
        return el; };
      const seg = h('div', {class: 'xp-seg mg-seg', role: 'group', 'aria-label': tr('Which group', 'איזו קבוצה')});
      const paint = () => {
        seg.replaceChildren(...GROUPS.map(([k, label]) => h('button', {type: 'button', class: 'xp-segbtn' + (S.g === k ? ' on' : ''), 'aria-pressed': String(S.g === k), onclick: () => { S.g = k; paint(); }},
          h('span', {}, label), h('span', {class: 'xp-n'}, String(all.filter(t => t.group === k).length)))));
        seg.hidden = GROUPS.length < 2;
        const ts = all.filter(t => t.group === S.g), road = ts.filter(t => !CASES[t.id]), cases = ts.filter(t => CASES[t.id]);
        const people = peopleFor(S.g);
        body.replaceChildren(...[
          people.length ? h('section', {class: 'ph-sec'}, h('h3', {class: 'ph-h'}, tr('Who to contact first', 'למי לפנות קודם')), h('ul', {class: 'ph-ul'}, people.map(personRow))) : null,
          road.length ? h('section', {class: 'ph-sec'}, h('h3', {class: 'ph-h'}, S.g === 'hesder' ? tr('The hesder route, step by step', 'מסלול ההסדר, שלב אחרי שלב') : tr('Step by step', 'שלב אחרי שלב')), h('ol', {class: 'mg-road'}, road.map((t, i) => topicEl(t, i + 1)))) : null,
          cases.length ? h('section', {class: 'ph-sec'}, h('h3', {class: 'ph-h'}, tr('If this is you', 'אם זה המצב שלך')), h('ul', {class: 'mg-cases'}, cases.map(t => topicEl(t, 0, {mine: oleh && t.id === 'extra.lone_oleh_extras'})))) : null
        ].filter(Boolean));
      };
      paint();
      wrap.append(seg, body, h('div', {class: 'mp-actions'}, h('button', {type: 'button', class: 'mp-act is-main', onclick: () => showPage('matches')}, tr('What I\'m entitled to', 'מה מגיע לי')),
        h('button', {type: 'button', class: 'mp-act', onclick: () => showPage('contacts')}, tr('All phone numbers', 'כל מספרי הטלפון'))));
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

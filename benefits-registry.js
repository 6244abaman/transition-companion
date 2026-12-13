/*
 * benefits-registry.js — window.TCBenefits
 * A unified, structured registry of everything a discharged IDF soldier may be
 * entitled to: rights, grants, the deposit, tax, housing, transport, health,
 * scholarships, mechina, courses, programs, preferred work, local benefits.
 *
 * This is PUBLIC reference data, not personal data. The personal profile stays
 * on the device (TCProfile). The matcher runs on-device and returns what fits
 * THIS person, with the reason, so nothing personal ever leaves the phone.
 *
 * HONESTY RULES (this is an app for soldiers — wrong info is harmful):
 *  - Never invent an amount, a date or an eligibility rule. `amount`/`timing`
 *    carry a value only when it is verified, with `verified` (date) + `source`.
 *    Unverified specifics stay null and the UI shows "כדאי לבדוק".
 *  - The matcher reuses TCProfile.derived().maybe (the app's authoritative
 *    eligibility flags) where one exists; otherwise it evaluates the structured
 *    `elig` tags and biases toward "check", never a false "you qualify".
 *
 * To grow the registry: add records to maagarim-v6/existing/benefits.v6.json (with a real source and
 * verified date) and run `node scripts/build-data-v6.cjs`. The matcher is described in
 * hora-ot-le-claude-maagarim-v5.md; v6 tags in maagarim-v6/existing/tags.v6.json. Every new frontend file must also be
 * added to scripts/build-review.cjs, the Windows host list and the <script>
 * tags in indexH.html / index.html.
 */
(function (root) {
  'use strict';
  function T(he, en) { return { he: he, en: en }; }
  var CHECKED = '2026-11-27';
  var HACHVANA = 'https://www.hachvana.mod.gov.il/';

  // Category metadata: id → {title, icon}
  var CATS = [
    { id: 'money', title: T('כסף ומענקים', 'Money & grants'), icon: 'banknote' },
    { id: 'tax', title: T('מסים והחזרים', 'Tax & refunds'), icon: 'percent' },
    { id: 'housing', title: T('דיור', 'Housing'), icon: 'house' },
    { id: 'transport', title: T('תחבורה', 'Transport'), icon: 'bus' },
    { id: 'health', title: T('בריאות וביטוח', 'Health & insurance'), icon: 'shield' },
    { id: 'study', title: T('לימודים ומימון', 'Studies & funding'), icon: 'cap' },
    { id: 'scholarship', title: T('מלגות', 'Scholarships'), icon: 'star' },
    { id: 'course', title: T('קורסים והכשרות', 'Courses & training'), icon: 'bulb' },
    { id: 'work', title: T('עבודה ותעסוקה', 'Work & employment'), icon: 'briefcase' },
    { id: 'local', title: T('הטבות מקומיות', 'Local benefits'), icon: 'person' },
    { id: 'support', title: T('ליווי ותמיכה', 'Guidance & support'), icon: 'heart' },
    { id: 'consumer', title: T('צרכנות, בנק ופנסיה', 'Consumer, banking & pension'), icon: 'banknote' }
  ];

  /* ---- the registry ---- amount/timing null unless verified.
     elig (HARD — can give "לא זכאי"): everyone | serviceType:[] | certificate:[] | groups:[] (any match) |
       periphery:true | reservist:true | living:[] | withinYears:n | withinYearsExtended:n (lone / active
       reservist) | mode:['pre','post','keva'] | region:[] | localities:[] | anyOf:[elig, ...]
     elig (CHECK — "כדאי לבדוק"): needBased | study | localityDependent | needsCheck:'<reason>' | maybe:'<derived key>'
     tags (SOFT — rank + filter only): goals[] fields[] nowStatus[] needs[] studyStage[]  (values = build spec §8.3)
     Full reference: hora-ot-le-claude-maagarim-v5.md */
  /* The records come from the v6 database (maagarim-v6/existing/benefits.v6.json → data/benefits.v6.js, built by
     scripts/build-data-v6.cjs, with the site's own wording kept by maagarim-v6/site-overrides.json). Each record keeps
     its v6 facts: amount, deadline, howToApply, documents, processingTime, combinable, relatedIds — a value without a
     source is null + needsCheck and the cards show "to check". data/benefits.v6.js loads before this file. */
  var V6 = root && root.TC_V6_BENEFITS;
  var ITEMS = (V6 && Array.isArray(V6.items)) ? V6.items : [];
  if (V6 && Array.isArray(V6.categories) && V6.categories.length) CATS = V6.categories;

  // --- matcher ---
  /* ==== round-3 matcher — one engine for the registry, SCH, CONTACTS, TODO, KB and feed ====
     HARD eligibility tags (can produce "לא זכאי" = status 'no'):
       everyone | serviceType:[] | certificate:[] | groups:[] (any) | periphery:true | reservist:true |
       living:[] | withinYears:n | withinYearsExtended:n (used instead of withinYears when
       derived().windowYears === 10, i.e. lone soldier or active reservist) | mode:['pre','post','keva'] |
       region:[] (profile home.region) | localities:[] (home.locality / home.actualLocality) |
       anyOf:[elig, elig, ...] (passes if ANY branch passes; each branch is a full elig object)
     "CHECK" tags (force 'check', never 'no'): needBased | localityDependent | needsCheck:'<reason>' |
       study (informational) | maybe:'<derived key>' (authoritative flag from TCProfile.derived().maybe)
     SOFT relevance tags live in item.tags, not in elig: goals | fields | nowStatus | needs | studyStage.
     They only rank and filter. Unknown profile data → 'check' (never a false 'fit' or 'no'). */
  function anyGroup(p, list) {
    if (!p || !p.groups) return null; // unknown
    // lone-hesder: 'hesder' is not a q10 group — it comes from the track asked in q2 (groupsAll)
    if ((list || []).indexOf('hesder') >= 0 && p.service && p.service.track === 'hesder') return true;
    if (list && list.length === 1 && list[0] === 'hesder') return (p.service && p.service.status) ? false : null;
    var hit = false;
    (list || []).forEach(function (g) { if (p.groups[g] === true) hit = true; });
    var known = p.groups.none === true || Object.keys(p.groups).some(function (k) { return p.groups[k] === true; });
    if (hit) return true;
    if (p.groups.undisclosed === true || !known) return null; // not disclosed → pending
    return false;
  }
  function norm(s) { return String(s || '').replace(/[\s\-–־"'״׳]/g, ''); }
  function locMatch(p, list) {
    var h = p && p.home ? p.home : null;
    if (!h || (!h.locality && !h.actualLocality)) return null;
    var mine = [h.locality, h.livesElsewhere ? h.actualLocality : null].filter(Boolean).map(norm);
    return list.some(function (l) { return mine.indexOf(norm(l)) >= 0; });
  }
  // returns 'fit' | 'check' | 'no'  (+ notes for the UI "why")
  function evalElig(el, p, d) {
    el = el || {};
    var hardFail = false, positive = false, pending = false, notes = [];
    function yes(n) { positive = true; if (n) notes.push(n); }
    if (el.anyOf && el.anyOf.length) {
      var rs = el.anyOf.map(function (b) { return evalElig(b, p, d); });
      if (rs.some(function (r) { return r.status === 'fit'; })) yes('anyOf');
      else if (rs.some(function (r) { return r.status === 'check'; })) pending = true;
      else hardFail = true;
    }
    if (el.mode && d && d.mode) {
      if (el.mode.indexOf(d.mode) >= 0) yes();
      else if (d.mode === 'pre' && el.mode.indexOf('post') >= 0) { pending = true; notes.push('after_discharge'); }
      else hardFail = true;
    }
    if (el.serviceType) {
      var st = p && p.service ? p.service.type : null;
      if (st) { if (el.serviceType.indexOf(st) >= 0) yes('serviceType'); else hardFail = true; } else pending = true;
    }
    if (el.certificate) {
      var ct = p && p.service ? p.service.certificate : null;
      if (ct && ct !== 'unknown') { if (el.certificate.indexOf(ct) >= 0) yes('certificate'); else hardFail = true; } else pending = true;
    }
    if (el.groups) {
      var g = anyGroup(p, el.groups);
      if (g === true) yes('groups'); else if (g === false) hardFail = true; else pending = true;
    }
    if (el.periphery) {
      var pa = p && p.home ? p.home.priorityArea : null;
      if (pa === true) yes('periphery'); else if (pa === false) hardFail = true; else pending = true;
    }
    if (el.reservist) {
      var rv = d ? d.reserveActive : null;
      if (rv === true) yes('reservist'); else if (rv === false && p && p.reserve && p.reserve.status === 'no') hardFail = true; else pending = true;
    }
    if (typeof el.withinYears === 'number') {
      var mo = d ? d.monthsSinceDischarge : null;
      var yrs = (typeof el.withinYearsExtended === 'number' && d && d.windowYears === 10) ? el.withinYearsExtended : el.withinYears;
      if (mo != null) { if (mo <= yrs * 12) yes(yrs === el.withinYears ? 'window' : 'window_extended'); else hardFail = true; }
      else pending = true;
    }
    if (el.living) {
      var lt = p && p.living ? p.living.type : null;
      if (lt) { if (el.living.indexOf(lt) >= 0) yes('living'); else hardFail = true; } else pending = true;
    }
    if (el.region) {
      var rg = p && p.home ? p.home.region : null;
      if (rg) { if (el.region.indexOf(rg) >= 0) yes('region'); else hardFail = true; } else pending = true;
    }
    if (el.localities) {
      var lm = locMatch(p, el.localities);
      if (lm === true) yes('locality'); else if (lm === false) hardFail = true; else pending = true;
    }
    if (el.needBased || el.localityDependent || el.needsCheck) { pending = true; if (el.needsCheck) notes.push('check_' + el.needsCheck); }
    var status = hardFail ? 'no' : (positive && !pending ? 'fit' : 'check');
    return { status: status, notes: notes };
  }
  /* Where a record is only for residents of some localities (v6: record.localityIds, or scholarships'
     residency {localityIds, localities, region}), the person's locality decides: theirs → the locality
     condition is met; another one → not eligible; unknown → stays "check". */
  function myLocIds(p) {
    var h = p && p.home ? p.home : null; if (!h) return null;
    var ids = [], by = root && root.TC_LOCALITY_BY_NAME;
    [[h.localityCode, h.locality], [null, h.livesElsewhere ? h.actualLocality : null]].forEach(function (pair) {
      var code = pair[0], name = pair[1];
      if (!code && name && by) { var l = by(name); if (l) code = l.code; }
      if (code) ids.push('loc_' + code);
    });
    return ids.length ? ids : null;
  }
  function localityGate(e, p) {
    var r = e.residency || null;
    var ids = (e.localityIds && e.localityIds.length) ? e.localityIds : (r && r.localityIds && r.localityIds.length ? r.localityIds : null);
    var names = !ids && r && r.localities && r.localities.length ? r.localities : null;
    var regions = !ids && !names && r && r.region && r.region.length ? r.region : null;
    if (!ids && !names && !regions) return null;
    if (ids) { var mine = myLocIds(p); if (!mine) return null; return mine.some(function (x) { return ids.indexOf(x) >= 0; }); }
    if (names) return locMatch(p, names);
    var rg = p && p.home ? p.home.region : null;
    return rg ? regions.indexOf(rg) >= 0 : null;
  }
  /* lone-hesder (2 Dec 2026): who sees a record at all, and how sure the answer can be.
     hidden: the SHAT-only records outside SHAT, the Mahal record unless the parents are abroad and not oleh,
     and a record another one marks as its duplicate (duplicateOf). */
  var DUP = null;
  function dupSet() { if (DUP) return DUP; DUP = {}; ITEMS.forEach(function (x) { if (x.duplicateOf) DUP[x.duplicateOf] = x.id; }); return DUP; }
  function hiddenFor(e, p) {
    if (dupSet()[e.id]) return true;
    var nc = e.elig && e.elig.needsCheck;
    if (nc === 'shalat_phase') return !(p && p.service && p.service.hesderPhase === 'shalat_final');
    if (nc === 'mahal') return !(p && p.groups && p.groups.lone === true && p.groups.loneType === 'abroad' && p.groups.oleh !== true);
    return false;
  }
  function lhAdjust(e, p, d, r) {
    if (!r || r.status === 'no') return r;
    var cap = function (note) { if (r.status === 'fit') r = { status: 'check', reason: r.reason, notes: (r.notes || []).concat(note ? [note] : []) }; else if (note) r.notes = (r.notes || []).concat([note]); };
    var ad = e.audienceDetail, lone = p && p.groups && p.groups.lone === true, lt = lone ? (p.groups.loneType || '') : '';
    // the lone-oleh records are for someone who is both (their groups list reads "any of")
    if (/^lone_oleh_/.test(e.id || '') && !(lone && p.groups.oleh === true)) return { status: 'no', reason: null, notes: ['groups'] };
    if (ad && lone) {
      if (ad.loneTypesExcluded && ad.loneTypesExcluded.indexOf(lt) >= 0) return { status: 'no', reason: null, notes: ['lone_type'] };
      if (ad.loneTypesExcluded && (!lt || lt === 'undisclosed')) cap('lone_type_unknown');
      if (ad.loneTypesCheck && ad.loneTypesCheck.indexOf(lt) >= 0) cap('lone_type_check');
    }
    if (e.eligNote) cap('elig_note');
    // a record marked for checking (true, or the written reason why — e.g. "secondary source") is never "fits you" (13 Dec 2026)
    if (e.needsCheck === true || (e.needsCheck && typeof e.needsCheck === 'object') || (typeof e.needsCheck === 'string' && e.needsCheck)) cap('');
    if (e.id === 'preferred_work' && d && d.maybe && d.maybe.hesderPreferredWork === null) cap('hesder');
    return r;
  }
  function matchOne(e, p, d) {
    return lhAdjust(e, p, d, matchOne0(e, p, d));
  }
  function matchOne0(e, p, d) {
    var gate = localityGate(e, p);
    if (gate !== null) {
      var el0 = {}; Object.keys(e.elig || {}).forEach(function (k) { if (k !== 'localityDependent') el0[k] = e.elig[k]; });
      if (gate === false) return { status: 'no', reason: null, notes: ['locality'] };
      e = Object.assign({}, e, { elig: el0, residency: null, localityIds: null });
      var r0 = matchOne0(e, p, d);
      if (r0.notes.indexOf('locality') < 0) r0.notes = r0.notes.concat(['locality']);
      return r0;
    }
    var el = e.elig || {};
    var reasonText = e.reason || null;
    // 1) authoritative derived().maybe flag wins when present
    if (el.maybe) {
      var mk = el.maybe;
      var val = mk === 'grantByLength' ? (d && d.grantEligibleByLength) : (d && d.maybe ? d.maybe[mk] : undefined);
      if (val === true) return { status: 'fit', reason: reasonText, notes: ['maybe'] };
      if (val === false) return el.everyone ? { status: 'check', reason: reasonText, notes: [] } : { status: 'no', notes: [] };
      return { status: 'check', reason: reasonText, notes: [] };
    }
    if (el.everyone) {
      var m0 = (el.mode && d && d.mode) ? evalElig({ mode: el.mode }, p, d) : null;
      if (m0 && m0.status === 'no') return { status: 'no', notes: [] };
      return { status: (el.localityDependent || (m0 && m0.status === 'check')) ? 'check' : 'fit', reason: reasonText, notes: m0 ? m0.notes : [] };
    }
    var r = evalElig(el, p, d);
    return { status: r.status, reason: r.status === 'no' ? null : reasonText, notes: r.notes };
  }
  // ---- soft relevance (ranking + filter chips). Never changes eligibility. ----
  var GOAL_CATS = {
    study: ['scholarship', 'study', 'course'], bagrut_psy: ['study', 'scholarship', 'course'],
    job: ['work', 'course'], fast_money: ['money', 'work'], big_trip: ['money', 'tax'],
    business: ['work', 'money'], driving: ['money'], own_place: ['housing', 'money'],
    money_order: ['money', 'tax', 'support', 'consumer'], marriage: ['money', 'housing'],
    rest: ['support', 'health'], unsure: ['work', 'study', 'support']
  };
  function arr(x) { return Array.isArray(x) ? x : (x ? [x] : []); }
  function overlap(a, b) { a = arr(a); b = arr(b); var n = 0; a.forEach(function (x) { if (b.indexOf(x) >= 0) n++; }); return n; }
  // the person's audience tags (v6 part B), from what they told us; 'everyone' always
  function audienceOf(p, d) {
    var a = ['everyone']; p = p || {}; d = d || {};
    var st = p.service ? p.service.type : '';
    if (st === 'combat') a.push('combat'); else if (st === 'support') a.push('support'); else if (st === 'national') a.push('national_service');
    var g = p.groups || {};
    ['lone', 'oleh', 'haredi', 'minority', 'ethiopian', 'wounded', 'orphan'].forEach(function (k) { if (g[k] === true) a.push(k); });
    if (d.reserveActive === true) a.push('reservist');
    if (p.home && p.home.priorityArea === true) a.push('periphery');
    return a;
  }
  function profileSoft(p, d) {
    p = p || {};
    return {
      goals: arr(p.goals && p.goals.selected), fields: arr(p.goals && p.goals.fields),
      studyStage: arr(p.goals && p.goals.studyStage), needs: arr(p.needs && p.needs.selected),
      nowStatus: arr(p.now && p.now.status), audience: audienceOf(p, d),
      region: p.home && p.home.region ? [p.home.region] : [],
      likes: arr(root && root.MomentumLikes ? (function () { try { return root.MomentumLikes(); } catch (e) { return []; } })() : []),
      workplace: pref('workplace'), physical: pref('physical'), schedule: pref('schedule')
    };
    function pref(k) { try { var o = root && root.MomentumPrefs ? root.MomentumPrefs() : null; return o ? arr(o[k]) : []; } catch (e) { return []; } }
  }
  // score = 3×goals + 2×fields + 2×needs + 2×nowStatus + 1×studyStage + 1 if the category serves a chosen goal
  function relevance(e, p, d) {
    var t = e.tags || {}, s = profileSoft(p, d), sc = 0;
    sc += 3 * overlap(t.goals, s.goals) + 2 * overlap(t.fields, s.fields) + 2 * overlap(t.needs, s.needs);
    sc += 2 * overlap(t.nowStatus, s.nowStatus) + overlap(t.studyStage, s.studyStage);
    // v6 tags: a specific audience the person belongs to, their region, what they like doing
    sc += 2 * overlap(arr(t.audience).filter(function (x) { return x !== 'everyone'; }), s.audience);
    if (s.region.length && arr(t.region).length && arr(t.region).indexOf('all') < 0 && overlap(t.region, s.region)) sc += 1;
    sc += overlap(t.likes, s.likes) + overlap(t.workplace, s.workplace) + overlap(t.schedule, s.schedule);
    if (s.physical.length && arr(t.physical).length) { if (overlap(t.physical, s.physical)) sc += 1; else if (s.physical[0] === 'low' && arr(t.physical).indexOf('high') >= 0) sc -= 2; }
    var cats = {}; s.goals.forEach(function (g) { (GOAL_CATS[g] || []).forEach(function (c) { cats[c] = true; }); });
    if (e.cat && cats[e.cat]) sc += 1;
    return sc;
  }
  function goalBoost(e, p) { return relevance(e, p) > 0 ? 1 : 0; } // kept for old callers
  function ctx() {
    var p = null, d = {};
    try { p = root.TCProfile ? root.TCProfile.get() : null; } catch (e) {}
    try { d = root.TCProfile ? root.TCProfile.derived() : {}; } catch (e) {}
    return { p: p, d: d || {} };
  }
  // match(opts?) → {fits, check, no, total}. Each entry {item, reason, notes, score, boost}.
  // Sorted by score (desc), then registry order. opts.filter = {cat, goal, need, field, nowStatus, q}.
  function match(opts) {
    opts = opts || {};
    var c = ctx(), out = { fits: [], check: [], no: [] };
    ITEMS.forEach(function (e, i) {
      if (opts.filter && !passFilter(e, opts.filter)) return;
      if (hiddenFor(e, c.p)) return; // lone-hesder
      var r = matchOne(e, c.p, c.d), sc = relevance(e, c.p, c.d);
      var row = { item: e, reason: r.reason, notes: r.notes || [], score: sc, boost: sc > 0 ? 1 : 0, _i: i };
      (r.status === 'fit' ? out.fits : r.status === 'check' ? out.check : out.no).push(row);
    });
    var by = function (a, b) { return (b.score - a.score) || (a._i - b._i); };
    out.fits.sort(by); out.check.sort(by); out.no.sort(by);
    out.total = ITEMS.length;
    return out;
  }
  // what fits THIS person, in tiers (owner, 3 Dec 2026: "98 matches is too general"):
  // top = the few that match several things they told us (goal + field / need / status / group / area), most relevant first;
  // more = the rest tied to their goals; general = what every discharged soldier gets.
  function tiers(r) {
    r = r || match();
    var strong = r.fits.filter(function (x) { return x.score >= 6; }), goal = r.fits.filter(function (x) { return x.score >= 3 && x.score < 6; });
    var top, more;
    if (strong.length >= 3) { top = strong.slice(0, 10); more = strong.slice(10).concat(goal); }
    else { var pool = strong.concat(goal); top = pool.slice(0, 8); more = pool.slice(8); }
    return { top: top, more: more, general: r.fits.filter(function (x) { return x.score < 3; }), check: r.check, no: r.no };
  }
  function passFilter(e, f) {
    var t = e.tags || {};
    if (f.cat && e.cat !== f.cat) return false;
    if (f.goal && arr(t.goals).indexOf(f.goal) < 0) return false;
    if (f.need && arr(t.needs).indexOf(f.need) < 0) return false;
    if (f.field && arr(t.fields).indexOf(f.field) < 0) return false;
    if (f.nowStatus && arr(t.nowStatus).indexOf(f.nowStatus) < 0) return false;
    if (f.q) { if (!searchMatch(JSON.stringify([e.title, e.desc]), f.q)) return false; }
    return true;
  }
  // facet counts for filter chips: {goals:{study:12,...}, needs:{...}, fields:{...}, cat:{...}}
  function facets(list) {
    var f = { goals: {}, needs: {}, fields: {}, nowStatus: {}, cat: {} };
    (list || ITEMS).forEach(function (e) {
      var t = e.tags || {};
      f.cat[e.cat] = (f.cat[e.cat] || 0) + 1;
      ['goals', 'needs', 'fields', 'nowStatus'].forEach(function (k) { arr(t[k]).forEach(function (v) { f[k][v] = (f[k][v] || 0) + 1; }); });
    });
    return f;
  }
  // evaluate(record) — for SCH / CONTACTS / TODO / KB / feed records that carry {elig, tags}
  function evaluate(rec) {
    var c = ctx(), r = matchOne({ id: rec && rec.id, elig: (rec && rec.elig) || {}, reason: null, cat: rec && rec.cat, localityIds: rec && rec.localityIds, residency: rec && rec.residency,
      audienceDetail: rec && rec.audienceDetail, eligNote: rec && rec.eligNote, needsCheck: rec && rec.needsCheck }, c.p, c.d);
    if (rec && hiddenFor(rec, c.p)) r = { status: 'hidden', notes: [] };
    return { status: r.status, notes: r.notes || [], score: relevance({ tags: (rec && rec.tags) || {}, cat: rec && rec.cat }, c.p, c.d) };
  }
  function byId(id) { for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i]; return null; }
  function byCategory() {
    var map = {};
    ITEMS.forEach(function (e) { (map[e.cat] = map[e.cat] || []).push(e); });
    return map;
  }
  // one smart search for every list in the app (owner, 3 Dec 2026: "the search there is messy"):
  // every word must match (in any order), Hebrew prefixes (ו ה ב ל מ ש כ) are ignored, and common
  // everyday words find their professional names (הייטק → תוכנה, סייבר, פיתוח…).
  var SEARCH_SYN = {
    'הייטק': ['תוכנה', 'מחשב', 'פיתוח', 'סייבר', 'דאטה', 'data', 'qa', 'devops', 'ai', 'בינה מלאכותית', 'הייטק'],
    'מחשבים': ['מחשב', 'תוכנה', 'הייטק'], 'תוכנה': ['תוכנה', 'פיתוח', 'הייטק', 'מחשב'], 'סייבר': ['סייבר', 'אבטחת מידע', 'cyber'],
    'רפואה': ['רפואה', 'בריאות', 'סיעוד', 'פרמדיק', 'רפואי'], 'סיעוד': ['סיעוד', 'אחות', 'אח מוסמך', 'בריאות'], 'בריאות': ['בריאות', 'רפואה', 'סיעוד'],
    'חשמל': ['חשמל', 'חשמלאי', 'חשמלאות'], 'רכב': ['רכב', 'מכונאות', 'מוסך', 'מכונאי'], 'נהיגה': ['נהיגה', 'רישיון', 'נהג'],
    'הנדסה': ['הנדסה', 'הנדסאי', 'מהנדס'], 'עיצוב': ['עיצוב', 'גרפי', 'מדיה', 'אנימציה', 'design'], 'אבטחה': ['אבטחה', 'מאבטח', 'ביטחון', 'שמירה'],
    'מלגה': ['מלגה', 'מלגות', 'scholarship'], 'דירה': ['דירה', 'דיור', 'שכירות', 'מגורים'], 'עבודה': ['עבודה', 'משרה', 'משרות', 'תעסוקה', 'job'],
    'לימודים': ['לימוד', 'תואר', 'אקדמ', 'studies'], 'תואר': ['תואר', 'אקדמ', 'אוניברסיט', 'מכללה'], 'מכינה': ['מכינה', 'קדם אקדמ'],
    'פסיכומטרי': ['פסיכומטרי', 'פסיכו'], 'עסק': ['עסק', 'יזמות', 'עצמאי', 'business'], 'מילואים': ['מילואים', 'reserv'],
    'בודד': ['בודד', 'בודדים', 'lone'], 'עולה': ['עולה', 'עולים', 'oleh'], 'חינם': ['חינם', 'בחינם', 'free'], 'אונליין': ['אונליין', 'מקוון', 'online'],
    'דאטה': ['דאטה', 'data', 'נתונים'], 'שכירות': ['שכירות', 'שכר דירה', 'שוכרים', 'שוכר', 'דיור'], 'שכר': ['שכר', 'משכורת', 'salary'], 'מלגות': ['מלג', 'scholarship'],
    'לוחמים': ['לוחמ', 'קרבי', 'combat'], 'לוחם': ['לוחמ', 'קרבי', 'combat'], 'לוחמת': ['לוחמ', 'קרבי', 'combat'], 'קורסים': ['קורס', 'הכשר', 'course'], 'משרות': ['משר', 'עבודה', 'job'], 'מלג': ['מלג', 'scholarship'], 'קורס': ['קורס', 'הכשרה', 'course'], 'הכשרה': ['הכשרה', 'קורס', 'training']
  };
  var HE_PREFIX = /^(?:וכש|וש|וה|וב|ול|ומ|שה|שב|של|שמ|כש|מה|לה|בה|ו|ה|ב|ל|מ|ש|כ)(?=[\u0590-\u05FF]{3,})/;
  // plural and construct endings (מלגות / מלגת → מלג); short words stay whole
  function stemOf(w) { if (!/[\u0590-\u05FF]/.test(w)) return w; var x = w.replace(/(?:יות|ות|ים|ית|ה|ת)$/, ''); return x.length >= 3 ? x : w; }
  // final letters count as their regular forms (מלון = מלונות), niqqud and punctuation are ignored
  function searchNorm(t) { return String(t || '').toLowerCase().replace(/[\u0591-\u05C7]/g, '').replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ף/g, 'פ').replace(/ץ/g, 'צ').replace(/["'׳״`.,!?()\[\]{}:;\/\\_\-–—·]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function searchMatch(hay, q) {
    var words = searchNorm(q).split(' ').filter(function (w) { return w.length >= 2; });
    if (!words.length) return true;
    var H = ' ' + searchNorm(hay) + ' ';
    return words.every(function (w) {
      var base = w.replace(HE_PREFIX, ''), syn = SEARCH_SYN[w] || SEARCH_SYN[base];
      // a known everyday word uses its own list (no guessing); other words also try their stem
      var alts = syn ? [w, base].concat(syn) : [w, base, stemOf(w)].concat(base.length >= 5 ? [stemOf(base)] : []);
      alts = alts.map(searchNorm);
      return alts.some(function (a) { return a && H.indexOf(String(a).toLowerCase()) >= 0; });
    });
  }
  root.MomentumSearch = { match: searchMatch, norm: searchNorm };
  root.TCBenefits = {
    items: function () { return ITEMS.slice(); },
    categories: CATS,
    match: match,
    tiers: tiers,
    matchOne: matchOne,
    evaluate: evaluate,
    relevance: relevance,
    facets: facets,
    byCategory: byCategory,
    byId: byId,
    hidden: function (rec) { var c = ctx(); return hiddenFor(rec, c.p); },
    audienceOf: function () { var c = ctx(); return audienceOf(c.p, c.d); },
    profileSoft: function () { var c = ctx(); return profileSoft(c.p, c.d); },
    tagLabels: (V6 && V6.tagLabels) || null,
    verifiedDate: (V6 && V6.verified) || null,
    checkedDate: CHECKED
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

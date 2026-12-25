/*
 * profile-store.js — window.TCProfile: the single source of truth for the
 * onboarding profile (tc-profile-v2), per build-spec §8. onboarding-signup.
 *
 * Device-only (localStorage). No server, no account. Validates every write
 * against the schema's allowed values (§8.3); rejects unknown values without
 * throwing. Writes back to the legacy keys (syncLegacy, §8.6) so existing
 * screens keep working, and builds a profile from the old keys once (migrate,
 * §8.5). Node-testable: falls back to an in-memory store when localStorage is
 * absent and exports the API via module.exports.
 */
(function (root) {
  'use strict';
  var KEY = 'tc-profile-v2';

  // ---- storage shim (works in the browser and in Node tests) ----
  var mem = {};
  function LS() { try { return root && root.localStorage ? root.localStorage : null; } catch (e) { return null; } }
  var storageWarned = false;
  function readRaw() { var ls = LS(); try { return ls ? ls.getItem(KEY) : (KEY in mem ? mem[KEY] : null); } catch (e) { return KEY in mem ? mem[KEY] : null; } }
  function writeRaw(s) { var ls = LS(); try { if (ls) ls.setItem(KEY, s); else mem[KEY] = s; } catch (e) { mem[KEY] = s; if (!storageWarned) { storageWarned = true; emitStorageError(); } } }

  // ---- default profile (§8.3) ----
  function fresh() {
    return {
      schema: 'tc-profile', version: 2, createdAt: '', updatedAt: '',
      onboarding: { status: 'not_started', step: '', skipped: [], flowVersion: '2026-12-v3b', completedAt: '' },
      me: { name: '', address: '' },
      calc: { genderForCalc: '' },
      service: {
        status: '', enlistDate: '', dischargeDate: '', datePrecision: 'day',
        expectedDischarge: '', expectedPrecision: 'month',
        continuedKeva: false, kevaExitDate: '', kevaExitPlanned: false,
        monthsServed: null, monthsConfirmed: false, earlyReason: '',
        type: '', certificate: '', certificateExpected: false,
        // lone-hesder: the hesder track (asked in q2), its active months in uniform, and where in the track the person is now
        track: '', activeMonths: null, hesderPhase: ''
      },
      reserve: { status: '', daysSinceOct23: '', combat30in2026: '', lastRound: '' },
      now: { status: [], updatedAt: '', employmentService: '', preferredStart: '', preferredFullTime: '', taxForm101: '', studyYear: '', entry: '', entryAt: '' }, // entry (5 Dec 2026): where the person comes in from — still serving, just out, a while out, back from a trip, back from reserve duty
      education: { bagrut: '', psychometric: '', prior: '', psyMonth: '', degreeStatus: '', bagrutAvg: '', bagrutAvgBand: '', psyScore: '', psyBand: '' },
      home: { locality: '', localityCode: '', region: '', priorityArea: null, registered5of6: '', livesElsewhere: false, actualLocality: '', localitiesFileVersion: '' },
      living: { type: '', leaseOnName: '', sleepSafe: '' },
      groups: { lone: false, oleh: false, tashmash: false, minority: false, ethiopian: false, haredi: false, wounded: false, orphan: false, none: false, undisclosed: false, woundedRecognized: '',
        loneType: '' }, // lone-hesder: on what basis lone status was recognised — sensitive like all of q10: on this device only, never sent to the AI
      needs: { selected: [], updatedAt: '' },
      goals: { selected: [], fields: [], studyField: '', studyStage: '', first: '', text: '', setAt: '', unsureNext: '', provisional: '' }, // owner (2 Dec 2026): a start for now after "don't know", and the goal the app suggested for now
      sharing: { withAI: false, aiFields: [] }
    };
  }

  // ---- allowed values (§8.3). '' always allowed for string fields. ----
  var ENUM = {
    'onboarding.status': ['not_started', 'later', 'in_progress', 'done', 'skipped'],
    'me.address': ['m', 'f', 'n'],
    'calc.genderForCalc': ['m', 'f'],
    'service.status': ['discharged', 'serving', 'national_serving', 'national_done', 'keva_serving'],
    'service.datePrecision': ['day', 'month'], 'service.expectedPrecision': ['day', 'month'],
    'service.earlyReason': ['medical', 'other', 'undisclosed'],
    'service.type': ['combat', 'support', 'other', 'national', 'civ_mid', 'civ_split'],
    'service.certificate': ['gold', 'silver_combat', 'silver', 'bronze', 'none', 'unknown'],
    'reserve.status': ['no', 'yes_combat', 'yes_noncombat', 'not_called'],
    'reserve.daysSinceOct23': ['lt14', '14-29', '30-49', '50-99', '100plus', 'unknown'],
    'reserve.combat30in2026': ['yes', 'no', 'unknown'],
    'reserve.lastRound': ['now', 'lt2m', 'gt2m'],
    'now.employmentService': ['yes', 'no', 'didnt_know'],
    'now.preferredFullTime': ['yes', 'no', 'unsure'],
    'now.taxForm101': ['yes', 'no', 'unknown'],
    'now.studyYear': ['first', 'later'],
    'education.bagrut': ['full', 'partial', 'none', 'no12', 'abroad', 'unknown'],
    'education.psychometric': ['done', 'planning', 'no'],
    'education.prior': ['none', 'course', 'practical_eng', 'degree_started', 'degree_done'],
    'education.degreeStatus': ['ongoing', 'stopped'],
    'education.bagrutAvgBand': ['lo', 'mid', 'hi', 'top', 'na'], 'education.psyBand': ['lo', 'mid', 'hi', 'top', 'na'],
    'home.region': ['north', 'haifa', 'center', 'tel_aviv', 'jerusalem', 'south', 'judea_samaria'],
    'home.registered5of6': ['yes', 'no', 'unsure'],
    'living.type': ['parents', 'rent', 'own', 'soldier_home', 'unsettled'],
    'living.leaseOnName': ['self', 'other', 'unknown'],
    'living.sleepSafe': ['yes', 'not_always'],
    'groups.woundedRecognized': ['yes', 'pending', 'no', 'undisclosed'],
    'groups.loneType': ['abroad', 'shlichut', 'no_support', 'orphan_both', 'undisclosed'], // lone-hesder
    'service.track': ['hesder'], 'service.hesderPhase': ['active', 'shalat_final'], // lone-hesder
    'goals.studyStage': ['accepted', 'applied', 'not_yet', 'later'],
    'goals.unsureNext': ['rest', 'casual', 'trip', 'idk'],
    'now.entry': ['serving', 'just_out', 'while', 'trip', 'reserve'],
    'goals.provisional': ['study', 'job', 'fast_money', 'big_trip', 'business', 'own_place', 'bagrut_psy', 'marriage', 'money_order', 'rest']
  };
  var ENUM_ARRAY = {
    'now.status': ['work_full', 'work_part', 'work_preferred', 'job_seeking', 'lost_job_reserve', 'studying', 'training', 'mechina', 'not_working'],
    'needs.selected': ['money', 'direction', 'job', 'rights', 'housing', 'mood', 'lonely', 'none', 'undisclosed'],
    'goals.selected': ['study', 'job', 'fast_money', 'big_trip', 'business', 'driving', 'own_place', 'bagrut_psy', 'marriage', 'money_order', 'rest', 'unsure'],
    'goals.fields': ['tech_cs', 'engineering', 'business', 'health', 'education', 'psych_social', 'law_social', 'design_media', 'security', 'trades', 'hospitality', 'agri_env', 'sport', 'unsure']
  };

  function getPath(o, path) { return path.split('.').reduce(function (x, k) { return x == null ? x : x[k]; }, o); }
  function setPath(o, path, v) { var ks = path.split('.'), last = ks.pop(); var t = ks.reduce(function (x, k) { if (x[k] == null || typeof x[k] !== 'object') x[k] = {}; return x[k]; }, o); t[last] = v; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function validValue(path, v) {
    if (ENUM_ARRAY[path]) { if (!Array.isArray(v)) return false; return v.every(function (x) { return ENUM_ARRAY[path].indexOf(x) >= 0; }); }
    if (ENUM[path]) { return v === '' || ENUM[path].indexOf(v) >= 0; }
    // self-reported grades (Dec 2026): a number in range, or empty — never anything else
    if (path === 'education.bagrutAvg') return v === '' || (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 130 && Math.abs(Math.round(v * 10) - v * 10) < 1e-9);
    if (path === 'service.activeMonths') return v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 36); // lone-hesder
    if (path === 'education.psyScore') return v === '' || (typeof v === 'number' && Number.isInteger(v) && v >= 200 && v <= 800);
    return true; // free text / dates / numbers / booleans validated by callers
  }

  // number → band (self-reported; only for the field quiz and the AI context, never eligibility)
  function bagrutBand(n) { return n === '' || n == null || !isFinite(n) ? '' : n < 90 ? 'lo' : n < 100 ? 'mid' : n < 110 ? 'hi' : 'top'; }
  function psyBandOf(n) { return n === '' || n == null || !isFinite(n) ? '' : n < 550 ? 'lo' : n < 620 ? 'mid' : n < 680 ? 'hi' : 'top'; }

  // ---- state ----
  var cache = null;
  function load() {
    if (cache) return cache;
    var raw = readRaw();
    if (raw) { try { cache = Object.assign(fresh(), JSON.parse(raw)); return cache; } catch (e) {} }
    cache = null; // signal "not present" so migrate() can run
    return cache;
  }
  function ensure() {
    var p = load();
    if (p) return p;
    // try to build from legacy keys; otherwise a fresh profile
    var migrated = buildFromLegacy();
    cache = migrated || fresh();
    if (!cache.createdAt) cache.createdAt = nowISO();
    return cache;
  }
  function persist() { cache.updatedAt = nowISO(); try { writeRaw(JSON.stringify(cache)); } catch (e) {} emit(); try { syncLegacy(); } catch (e) {} }
  function nowISO() { try { return new Date().toISOString(); } catch (e) { return ''; } }

  // ---- events ----
  var listeners = [];
  function emit() {
    listeners.slice().forEach(function (fn) { try { fn(clone(cache)); } catch (e) {} });
    try { if (root && root.dispatchEvent && typeof CustomEvent !== 'undefined') root.dispatchEvent(new CustomEvent('tc-profile-changed', { detail: clone(cache) })); } catch (e) {}
  }
  function emitStorageError() { try { if (root && root.dispatchEvent && typeof CustomEvent !== 'undefined') root.dispatchEvent(new CustomEvent('tc-storage-error')); } catch (e) {} }

  // ---- legacy bridge (§8.5, §8.6) ----
  var legacyP = null, legacyStore = null;
  function lsGet(key) { var ls = LS(); try { return ls ? ls.getItem(key) : (mem[key] || null); } catch (e) { return null; } }
  function lsJSON(key) { try { return JSON.parse(lsGet(key) || 'null'); } catch (e) { return null; } }

  function buildFromLegacy() {
    var P = legacyP || lsJSON('momentum-companion-plus-v1');
    if (!P) return null;
    var prof = fresh();
    var any = false;
    function take(v) { if (v != null && v !== '') any = true; return v; }
    if (P.name) prof.me.name = take(P.name);
    if (P.gender === 'm' || P.gender === 'f') prof.me.address = take(P.gender);
    if (P.notDischarged === true) prof.service.status = take('serving');
    else if (P.dischargeDate || P.dischargeMonth) prof.service.status = take('discharged');
    if (P.dischargeDate) prof.service.dischargeDate = take(P.dischargeDate);
    else if (P.dischargeMonth) { prof.service.dischargeDate = take(P.dischargeMonth); prof.service.datePrecision = 'month'; }
    else { var prep = lsJSON('tc-benefits-preparation-v1'); if (prep && prep.profile && prep.profile.date) prof.service.dischargeDate = take(prep.profile.date); }
    if (P.service) prof.service.type = take(P.service);
    else { var gs = lsJSON('gtc_H_state'); if (gs && gs.profile && gs.profile.background && gs.profile.background.serviceType) prof.service.type = take(gs.profile.background.serviceType); }
    if (P.monthsServed != null && P.monthsServed !== '') { prof.service.monthsServed = take(Number(P.monthsServed)); prof.service.monthsConfirmed = true; }
    if (P.lone) prof.groups.lone = take(true);
    if (P.reservist === true) prof.reserve.status = take('yes_noncombat');
    if (P.periphery != null) prof.home.priorityArea = take(!!P.periphery);
    if (P.pressing) { var map = { studies: 'study', work: 'job', money: 'money_order', feelings: 'rest' }; prof.goals.first = map[P.pressing] || ''; if (prof.goals.first) any = true; }
    if (!any) return null;
    prof.onboarding.status = 'in_progress';
    prof.createdAt = nowISO();
    return prof;
  }

  function syncLegacy() {
    var p = cache; if (!p) return;
    var d = derivedFrom(p); // the real profile, never the preview
    var P = legacyP || lsJSON('momentum-companion-plus-v1') || {};
    P.name = p.me.name;
    P.gender = (p.me.address === 'm' || p.me.address === 'f') ? p.me.address : (p.calc.genderForCalc || '');
    P.notDischarged = d.mode === 'pre';
    if (d.mode === 'pre') { P.dischargeMonth = ''; P.dischargeDate = ''; }
    else {
      P.dischargeDate = p.service.dischargeDate || '';
      // month-based screens (5-year deposit window, deadlines) need YYYY-MM even when a full date was given
      var dm = /^(\d{4}-\d{2})/.exec(p.service.dischargeDate || '');
      P.dischargeMonth = dm ? dm[1] : (P.dischargeMonth || '');
    }
    P.service = p.service.type;
    // stated months win; otherwise the months worked out from the dates, so estimates appear without retyping
    var msv = p.service.monthsServed != null ? p.service.monthsServed : d.monthsServed;
    // one cap for months (60); an invalid new value clears the old one instead of leaving stale data (brief P1-19)
    if (msv != null && msv > 0 && msv <= 60) P.monthsServed = Math.round(msv); else if (msv != null) P.monthsServed = '';
    P.lone = !!p.groups.lone;
    P.minority = !!p.groups.minority;
    P.reservist = /^yes/.test(p.reserve.status || '');
    P.periphery = p.home.priorityArea === true;
    P.pressing = pressingFrom(p);
    if (p.onboarding.status && p.onboarding.status !== 'not_started') P.onboarded = true;
    // P is legacyP itself when attached: the fields are already set (copying onto itself would read a stage
    // preview's shown values back into the real ones)
    if (legacyP) { if (P !== legacyP) Object.keys(P).forEach(function (k) { legacyP[k] = P[k]; }); if (typeof legacyStore === 'function') { try { legacyStore(); } catch (e) {} } }
    else { try { var ls = LS(); if (ls) ls.setItem('momentum-companion-plus-v1', JSON.stringify(P)); else mem['momentum-companion-plus-v1'] = JSON.stringify(P); } catch (e) {} }
    // tc-benefits-preparation-v1
    try {
      var prep = lsJSON('tc-benefits-preparation-v1') || { profile: {} }; prep.profile = prep.profile || {};
      prep.profile.date = d.mode === 'pre' ? p.service.expectedDischarge : p.service.dischargeDate;
      prep.profile.service = (p.service.monthsServed != null && p.service.monthsServed >= 12) ? '12' : (p.service.earlyReason === 'medical' ? 'medical' : 'other');
      var ls2 = LS(); if (ls2) ls2.setItem('tc-benefits-preparation-v1', JSON.stringify(prep)); else mem['tc-benefits-preparation-v1'] = JSON.stringify(prep);
    } catch (e) {}
  }
  function pressingFrom(p) {
    var g = p.goals.first, mg = { study: 'studies', job: 'work', fast_money: 'work', money_order: 'money', rest: 'feelings' };
    if (g && mg[g]) return mg[g]; if (g) return 'unsure';
    var n = (p.needs.selected || [])[0], mn = { money: 'money', rights: 'money', mood: 'feelings', lonely: 'feelings', job: 'work', direction: 'unsure' };
    return n && mn[n] ? mn[n] : '';
  }

  // ---- derived values (§8.4). Computed each call, never stored. ----
  function monthsBetween(a, b) {
    if (!a || !b) return null;
    var pa = parseDate(a), pb = parseDate(b); if (!pa || !pb) return null;
    var n = (pb.y - pa.y) * 12 + (pb.m - pa.m);
    if (pa.d != null && pb.d != null && pb.d < pa.d) n -= 1;
    return n;
  }
  function parseDate(s) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); if (!m) return null; return { y: +m[1], m: +m[2], d: m[3] ? +m[3] : null }; }
  function monthsServed(p) {
    var end = p.service.status === 'serving' || p.service.status === 'national_serving' ? p.service.expectedDischarge : p.service.dischargeDate;
    if (p.service.monthsConfirmed && p.service.monthsServed != null) return p.service.monthsServed;
    return monthsBetween(p.service.enlistDate, end);
  }

  /* ---- the stage clock (owner, 3 Dec 2026: "whether someone is discharged in a few months, was just discharged or
     a few months ago — everything fits them"). One stage from the discharge date, recomputed on every read, so the
     whole app moves together. Keys, in order:
       pre_far      more than 90 days before the expected discharge (or serving with no date yet)
       pre_near     the last 90 days before it (due:true once the date has passed without a confirmation)
       first_month  days 0-30 after discharge
       early        day 31 to about 6 months
       half_year    about 6 to 12 months
       year_plus    a year and more
     keva (career service) and unknown (no status or no date) stand apart. Only dates the person gave are used. */
  var STAGES = ['pre_far', 'pre_near', 'first_month', 'early', 'half_year', 'year_plus'];
  function stageOf(d) {
    if (d.mode === 'keva') return { key: 'keva', group: 'keva', dated: !!d.baseDate };
    if (d.mode === 'pre') {
      var t = d.daysToDischarge;
      if (t == null) return { key: 'pre_far', group: 'pre', dated: false };
      if (t < 0) return { key: 'pre_near', group: 'pre', dated: true, days: t, due: true };
      return { key: t > 90 ? 'pre_far' : 'pre_near', group: 'pre', dated: true, days: t, nextIn: t > 90 ? t - 90 : t };
    }
    if (d.mode === 'post') {
      var a = d.daysSinceDischarge;
      if (a == null) return { key: d.entry === 'just_out' ? 'first_month' : (d.entry === 'while' || d.entry === 'trip' || d.entry === 'reserve') ? 'early' : 'unknown', group: 'post', dated: false };
      if (a < 0) a = 0; // marked as discharged with a date still ahead: treated as day one
      var k = a <= 30 ? 'first_month' : a <= 182 ? 'early' : a <= 365 ? 'half_year' : 'year_plus';
      var edge = { first_month: 31, early: 183, half_year: 366 }[k];
      return { key: k, group: 'post', dated: true, days: a, nextIn: edge ? edge - a : null };
    }
    return { key: 'unknown', group: null, dated: false };
  }
  /* A preview of the app at another stage (Settings > "view by stage", for showing the app): a layer over READS only,
     kept for this browser tab (sessionStorage) so it ends when the app is closed. The saved profile is never changed:
     writes to the discharge status and dates are ignored while it is on, and the legacy sync uses the real profile. */
  var PREVIEW_KEY = 'tc-stage-preview';
  var PREVIEW_DAYS = { pre_far: 150, pre_near: 40, first_month: -12, early: -95, half_year: -250, year_plus: -520 };
  var PREVIEW_LOCKED = ['service.status', 'service.dischargeDate', 'service.expectedDischarge', 'service.expectedPrecision'];
  function previewKey() { try { var k = root && root.sessionStorage ? root.sessionStorage.getItem(PREVIEW_KEY) : null; return STAGES.indexOf(k) >= 0 ? k : null; } catch (e) { return null; } }
  function addDaysISO(iso, n) { var t = Date.parse(iso + 'T12:00:00Z'); if (isNaN(t)) return ''; var x = new Date(t + n * 86400000); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function previewInfo() { var k = previewKey(); if (!k) return null; var off = PREVIEW_DAYS[k]; return { key: k, mode: off > 0 ? 'pre' : 'post', date: addDaysISO(todayISO(), off) }; }
  function view() {
    var p = ensure(), pv = previewInfo(); if (!pv) return p;
    var v = clone(p), sv = v.service, nat = sv.status === 'national_serving' || sv.status === 'national_done';
    var ms = derivedFrom(p).monthsServed; // the same months (and so the same amounts) as the person's own profile
    if (ms != null) { sv.monthsServed = ms; sv.monthsConfirmed = true; }
    if (pv.mode === 'pre') { sv.status = nat ? 'national_serving' : 'serving'; sv.expectedDischarge = pv.date; sv.expectedPrecision = 'day'; }
    else { sv.status = nat ? 'national_done' : 'discharged'; sv.dischargeDate = pv.date; }
    return v;
  }
  function derived() { return derivedFrom(view()); }
  function derivedFrom(p) {
    var d = {};
    var s = p.service.status;
    d.mode = (s === 'serving' || s === 'national_serving') ? 'pre' : (s === 'keva_serving') ? 'keva' : (s === 'discharged' || s === 'national_done') ? 'post' : null;
    d.baseDate = d.mode === 'pre' ? p.service.expectedDischarge : p.service.dischargeDate;
    var today = todayISO();
    d.daysToDischarge = d.mode === 'pre' ? daysBetween(today, firstOfMonth(d.baseDate)) : null;
    d.monthsSinceDischarge = (d.mode === 'post' || d.mode === 'keva') ? monthsBetween(d.baseDate, today) : null;
    var ms = p.service.monthsServed != null ? p.service.monthsServed : monthsServed(p);
    // impossible values (discharge before enlistment, decades of service) never feed the calculators (brief P1-7)
    if (ms != null && (!isFinite(ms) || ms < 0 || ms > 480)) ms = null;
    d.monthsServed = ms;
    d.kevaMonths = monthsBetween(p.service.dischargeDate, p.service.kevaExitDate);
    // true = 12+ months (or medical discharge); false = known to be under 12; null = not known yet (never treat as "no")
    d.grantEligibleByLength = ((ms != null && ms >= 12) || p.service.earlyReason === 'medical') ? true : (ms != null ? false : null);
    d.mimadimExtended = (p.service.continuedKeva || s === 'keva_serving') && (d.kevaMonths != null && d.kevaMonths >= 12);
    var gender = (p.me.address === 'm' || p.me.address === 'f') ? p.me.address : (p.calc.genderForCalc || '');
    // lone-hesder: groupsAll = the q10 groups + 'hesder' when the track is hesder (every elig.groups check reads this)
    var hes = p.service.track === 'hesder';
    d.groupsAll = Object.keys(p.groups || {}).filter(function (k) { return p.groups[k] === true; });
    if (hes) d.groupsAll.push('hesder');
    d.hesder = null;
    if (hes) {
      var am = (typeof p.service.activeMonths === 'number') ? p.service.activeMonths : null;
      d.hesder = { activeMonths: am != null ? am : 17, assumed: am == null, shalatMonths: ms != null ? Math.max(0, ms - (am != null ? am : 17)) : null, phase: p.service.hesderPhase || '' };
    }
    // tax credit points count the whole track in hesder (23-month threshold), the money card only the active months
    d.taxMonths = ms;
    // lone-hesder: hesder estimates use the active months, as a soldier (no 3.1 branch); the yeshiva months add on top (not computed)
    d.estimate = (root.MomentumKB && root.MomentumKB.estimate) ? root.MomentumKB.estimate(p.service.type, hes ? d.hesder.activeMonths : ms, hes ? 'm' : gender) : null;
    d.daysSinceDischarge = (d.mode === "post" || d.mode === "keva") && d.baseDate ? daysBetween(firstOfMonth(d.baseDate), today) : null;
    d.reserveActive = ['30-49', '50-99', '100plus'].indexOf(p.reserve.daysSinceOct23) >= 0 ||
      (p.reserve.daysSinceOct23 === '14-29' && (d.monthsSinceDischarge == null || d.monthsSinceDischarge < 36));
    d.reserveJobProtection = /^yes/.test(p.reserve.status || '') && ['now', 'lt2m'].indexOf(p.reserve.lastRound) >= 0 && (p.now.status || []).some(function (x) { return /^work_/.test(x); });
    d.windowYears = (p.groups.lone || d.reserveActive) ? 10 : 5;
    d.femaleCapNote = gender === 'f' && ms != null && ms > 24;
    d.urgentHelp = p.living.sleepSafe === 'not_always';
    d.maybe = computeMaybe(p, d, gender);
    // the way in the person chose (5 Dec 2026): it fills the stage when no date says it, and marks a recent return
    d.entry = (p.now && p.now.entry) || '';
    d.returning = '';
    if (d.entry === 'trip' || d.entry === 'reserve') { var ea = /^\d{4}-\d{2}-\d{2}$/.test(p.now.entryAt || '') ? Math.floor((Date.now() - new Date(p.now.entryAt + 'T12:00:00').getTime()) / 864e5) : 0; if (ea <= 60) d.returning = d.entry; }
    d.stage = stageOf(d);
    return d;
  }
  function computeMaybe(p, d, gender) {
    var m = {};
    var dis = p.service.dischargeDate, cert = p.service.certificate;
    m.amit = inRange(dis, '2023-10-07', '2025-12-31') ||
      (afterOrEq(dis, '2026-01-01') && ['gold', 'silver_combat', 'silver'].indexOf(cert) >= 0) ||
      (p.reserve.status === 'yes_combat' && ['50-99', '100plus'].indexOf(p.reserve.daysSinceOct23) >= 0);
    m.reserveTaxPoints = p.reserve.status === 'yes_combat' && p.reserve.combat30in2026 === 'yes';
    m.impact = ['combat', 'support'].indexOf(p.service.type) >= 0 && (p.needs.selected || []).indexOf('money') >= 0;
    // canonical rule (KB "mimadim" FAQ): national-service graduates are not eligible
    m.mimadim = p.service.type !== 'national' && ((p.service.type === 'combat' && cert === 'gold') ||
      (['gold', 'silver_combat', 'silver', 'bronze'].indexOf(cert) >= 0 && !!(p.groups.lone || p.groups.oleh || p.groups.tashmash || p.groups.minority)));
    m.mashpiim = ['combat', 'support'].indexOf(p.service.type) >= 0 && ['gold', 'silver_combat', 'silver'].indexOf(cert) >= 0 &&
      (p.groups.lone || p.groups.tashmash || p.groups.minority || p.groups.ethiopian || p.groups.oleh || p.groups.haredi);
    m.periphery45 = p.home.priorityArea === true && p.home.registered5of6 !== 'no';
    m.arnona = ['rent', 'own'].indexOf(p.living.type) >= 0 && d.monthsSinceDischarge != null && d.monthsSinceDischarge <= 4;
    m.loneRent = p.groups.lone && p.living.type === 'rent' && d.monthsSinceDischarge != null && d.monthsSinceDischarge <= 12;
    m.niExemption = !(p.now.status || []).some(function (x) { return /^work_/.test(x); }) && d.monthsSinceDischarge != null && d.monthsSinceDischarge <= 2;
    m.taxRefund = ['no', 'unknown'].indexOf(p.now.taxForm101) >= 0;
    m.employmentServiceStep = (p.now.status || []).indexOf('job_seeking') >= 0 && ['no', 'didnt_know'].indexOf(p.now.employmentService) >= 0;
    m.kevaUnemployment = p.service.continuedKeva || (p.service.status === 'keva_serving' && !!p.service.kevaExitDate);
    // lone-hesder: preferred work in hesder is always "worth checking" (from when the two years count is not published)
    m.hesderPreferredWork = p.service.track === 'hesder' ? null : false;
    m.hatzdaa = (cert && cert !== 'none' && d.monthsSinceDischarge != null && d.monthsSinceDischarge <= 36) || /^yes/.test(p.reserve.status || '');
    // A "no" is only real when the facts that decide it are known. Missing facts → null ("worth checking"),
    // so a half-filled profile never hides a benefit the person may well have.
    var none = function (v) { return v == null || v === '' || v === 'unknown'; };
    var unknown = {
      amit: none(dis) && none(cert) && none(p.reserve.status),
      reserveTaxPoints: none(p.reserve.status),
      impact: none(p.service.type) || !(p.needs.selected || []).length,
      mimadim: none(cert),
      mashpiim: none(p.service.type) || none(cert) || !(['lone', 'tashmash', 'minority', 'ethiopian', 'oleh', 'haredi', 'wounded', 'orphan', 'none', 'undisclosed'].some(function (g) { return p.groups[g] === true; })),
      periphery45: p.home.priorityArea == null,
      arnona: none(p.living.type) || d.monthsSinceDischarge == null,
      loneRent: none(p.living.type) || !(['lone', 'oleh', 'none', 'undisclosed', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan'].some(function (g) { return p.groups[g] === true; })),
      niExemption: d.monthsSinceDischarge == null,
      taxRefund: none(p.now.taxForm101),
      hatzdaa: none(p.reserve.status) && (none(cert) || cert === 'none' || d.monthsSinceDischarge == null)
    };
    Object.keys(unknown).forEach(function (k) { if (!m[k] && unknown[k]) m[k] = null; else m[k] = !!m[k]; });
    // employmentServiceStep is a "next step" hint, not an eligibility rule: true = fits (job-seeking, not yet registered);
    // otherwise unknown (null = "worth checking"), so nobody is told "not eligible" for unemployment benefit (catalog v5 §ב.2)
    m.employmentServiceStep = m.employmentServiceStep ? true : null; m.kevaUnemployment = !!m.kevaUnemployment;
    m.hesderPreferredWork = p.service.track === 'hesder' ? null : false; // lone-hesder
    return m;
  }
  function todayISO() { try { return localYMD(); } catch (e) { return ''; } }
  function firstOfMonth(s) { var p = parseDate(s); if (!p) return null; return p.y + '-' + pad(p.m) + '-' + (p.d != null ? pad(p.d) : '01'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function daysBetween(a, b) { if (!a || !b) return null; var da = Date.parse(a + 'T00:00:00Z'), db = Date.parse((b || '').length === 7 ? b + '-01T00:00:00Z' : b + 'T00:00:00Z'); if (isNaN(da) || isNaN(db)) return null; return Math.round((db - da) / 86400000); }
  function inRange(s, a, b) { return s && cmp(s, a) >= 0 && cmp(s, b) <= 0; }
  function afterOrEq(s, a) { return s && cmp(s, a) >= 0; }
  function cmp(a, b) { var x = (a || '').slice(0, 7), y = (b || '').slice(0, 7); return x < y ? -1 : x > y ? 1 : 0; }

  // ---- public API ----
  var API = { bagrutBand: bagrutBand, psyBandOf: psyBandOf,
    get: function () { return clone(view()); },
    set: function (path, value) {
      if (previewKey() && PREVIEW_LOCKED.indexOf(path) >= 0) return false; // a preview never changes the saved dates
      if (!validValue(path, value)) { try { if (root.console) root.console.warn('TCProfile: invalid value for ' + path, value); } catch (e) {} return false; }
      ensure(); setPath(cache, path, value); persist(); return true;
    },
    patch: function (obj) {
      ensure(); var ok = true;
      var held = previewKey();
      Object.keys(obj).forEach(function (path) { if (held && PREVIEW_LOCKED.indexOf(path) >= 0) return; if (!validValue(path, obj[path])) { ok = false; try { if (root.console) root.console.warn('TCProfile: invalid value for ' + path, obj[path]); } catch (e) {} return; } setPath(cache, path, obj[path]); });
      persist(); return ok;
    },
    derived: derived,
    stage: function () { return derived().stage; },
    stages: STAGES.slice(),
    preview: previewInfo,
    setPreview: function (key) {
      try { var ss = root.sessionStorage; if (!ss) return false; if (key && STAGES.indexOf(key) >= 0) ss.setItem(PREVIEW_KEY, key); else ss.removeItem(PREVIEW_KEY); return true; } catch (e) { return false; }
    },
    monthsBetween: monthsBetween,
    on: function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    attachLegacy: function (P, store) { legacyP = P; legacyStore = store; if (!load()) { var m = buildFromLegacy(); if (m) { cache = m; persist(); } } },
    syncLegacy: syncLegacy,
    migrate: function () { if (load()) return cache; var m = buildFromLegacy(); if (m) { cache = m; persist(); } return cache; },
    clearAll: function () {
      var keys = ['tc-profile-v2', 'momentum-companion-plus-v1', 'momentum-profile-v1', 'momentum-soldier-journey-v1', 'momentum-business-skills-v1', 'tc-benefits-preparation-v1', 'gtc_H_state'];
      var ls = LS();
      keys.forEach(function (k) { try { if (ls) ls.removeItem(k); delete mem[k]; } catch (e) {} });
      cache = null;
    },
    _fresh: fresh, _reset: function () { cache = null; mem = {}; legacyP = null; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.TCProfile = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

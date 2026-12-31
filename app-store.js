/* Momentum — one source of truth for everything a person fills in (declutter brief, 2 Dec 2026, §4).
 * One key: tc-store-v3. Every older module keeps its own shape and simply reads and writes through
 * TCStore.ls (a drop-in for localStorage): each older key is a VIEW of the one store.
 *  - A write is read-modify-write on the freshest copy and touches only the fields that changed
 *    since that module last read them, so two tabs (or two modules) never undo each other.
 *  - The same task marked in any list is one task (task-canon.js).
 *  - The older keys are copied once to tc-legacy-backup-v1 (kept 60 days), then removed.
 *  - A restored or imported older key is absorbed the same way on the next load.
 * Device only. No network. Node-testable (falls back to an in-memory store). */
(function (root) {
  'use strict';
  var KEY = 'tc-store-v3', BACKUP_KEY = 'tc-legacy-backup-v1', BACKUP_DAYS = 60;
  // read order matters: the profile first, then everything that leans on it
  var LEGACY = ['tc-profile-v2', 'tc-profile', 'momentum-companion-plus-v1', 'momentum-soldier-journey-v1', 'momentum-soldier-journey',
    'momentum-business-skills-v1', 'momentum-profile-v1', 'tc-path-v1', 'tc-benefits-preparation-v1', 'momentum-fieldquiz-v1', 'momentum-reminder-settings-v1'];
  var Canon = root.TCTaskCanon || (typeof require === 'function' ? (function () { try { return require('./task-canon.js'); } catch (e) { return null; } })() : null);

  /* ---------- raw storage (the real localStorage, or memory under Node) ---------- */
  var mem = {};
  function real() { try { return root.localStorage || null; } catch (e) { return null; } }
  function rget(k) { var ls = real(); try { return ls ? ls.getItem(k) : (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null); } catch (e) { return null; } }
  function rset(k, v) { var ls = real(); try { if (ls) ls.setItem(k, v); else mem[k] = String(v); return true; } catch (e) { emitError(); return false; } }
  function rdel(k) { var ls = real(); try { if (ls) ls.removeItem(k); } catch (e) {} delete mem[k]; }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function now() { try { return new Date().toISOString(); } catch (e) { return ''; } }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function emitError() { try { if (root.dispatchEvent && typeof CustomEvent !== 'undefined') root.dispatchEvent(new CustomEvent('tc-storage-error')); } catch (e) {} }

  /* ---------- the document ---------- */
  function blank() {
    return {schema: 'tc-store', version: 3, rev: 0, createdAt: now(), updatedAt: '',
      profile: null, legacyProfile: {}, prefs: {}, tasks: [], goals: [], paths: [], pathMeta: null,
      saved: {benefits: [], scholarships: [], programs: [], employers: [], links: [], benefitChecks: {}},
      skills: {assessment: null, analyzer: null, confirmed: [], manual: [], life: []},
      cv: {drafts: [], activeId: 'builder'}, education: [], tools: {}, mood: [], days: [],
      ui: {filters: {}, open: {}, lastPage: ''}, reminders: null, privacy: null, journey: null, has: {}};
  }
  function normalize(d) {
    var b = blank();
    if (!isObj(d)) return b;
    Object.keys(b).forEach(function (k) {
      if (d[k] === undefined) return;
      if (isObj(b[k]) && isObj(d[k])) b[k] = Object.assign(b[k], d[k]); else b[k] = d[k];
    });
    ['tasks', 'goals', 'paths', 'education', 'mood', 'days'].forEach(function (k) { b[k] = arr(b[k]); });
    b.cv.drafts = arr(b.cv.drafts); b.saved.scholarships = arr(b.saved.scholarships);
    return b;
  }
  var lastRaw = null, cacheDoc = null;
  function readDoc() {
    var raw = rget(KEY);
    if (raw === lastRaw && cacheDoc) return cacheDoc;
    var d = null; try { d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    cacheDoc = normalize(d); lastRaw = raw;
    return cacheDoc;
  }
  function writeDoc(D) {
    D.rev = (D.rev || 0) + 1; D.updatedAt = now();
    var s = JSON.stringify(D);
    if (!rset(KEY, s)) return false;
    lastRaw = s; cacheDoc = D; return true;
  }
  function getPath(o, p) { for (var i = 0; i < p.length; i++) { if (o == null) return undefined; o = o[p[i]]; } return o; }
  function setPath(o, p, v, del) {
    if (!p.length) return;
    for (var i = 0; i < p.length - 1; i++) { if (!isObj(o[p[i]]) && !Array.isArray(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; }
    if (del) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = clone(v);
  }

  /* ---------- leaf-level difference (objects recurse, arrays and values are leaves) ---------- */
  function diff(a, b, path, out) {
    if (isObj(b) && (isObj(a) || a == null)) {
      // a new (possibly empty) object is created first, so an empty {} is kept too
      if (!isObj(a) && path.length) out.push({path: path, value: {}, old: a});
      var A = isObj(a) ? a : {};
      Object.keys(A).forEach(function (k) { if (!(k in b)) out.push({path: path.concat(k), del: true, old: A[k]}); });
      Object.keys(b).forEach(function (k) { diff(A[k], b[k], path.concat(k), out); });
      return out;
    }
    if (!same(a, b)) out.push({path: path, value: b, old: a, del: b === undefined});
    return out;
  }

  /* ---------- tasks: one record per real task (task-canon) ---------- */
  function checkTask(D, c) { for (var i = 0; i < D.tasks.length; i++) if (D.tasks[i].source === 'check' && D.tasks[i].canon === c) return D.tasks[i]; return null; }
  function idsDone(D, ns) {
    var out = [];
    D.tasks.forEach(function (t) {
      if (t.source !== 'check' || t.status !== 'done') return;
      (Canon ? Canon.aliases(ns, t.canon) : []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
      arr(t.refs).forEach(function (r) { var k = r.indexOf(':'); if (r.slice(0, k) === ns && out.indexOf(r.slice(k + 1)) < 0) out.push(r.slice(k + 1)); });
    });
    return out;
  }
  function setDone(D, ns, id, on) {
    var c = Canon ? Canon.canon(ns, id) : ns + ':' + id, t = checkTask(D, c);
    if (on) {
      if (!t) { t = {id: c, canon: c, source: 'check', status: 'todo', refs: [], createdAt: now()}; D.tasks.push(t); }
      if (t.status !== 'done') { t.status = 'done'; t.doneAt = now(); }
      if (arr(t.refs).indexOf(ns + ':' + id) < 0) t.refs = arr(t.refs).concat(ns + ':' + id);
    } else if (t) { t.status = 'todo'; t.doneAt = null; t.refs = []; }
  }
  function setChecks(D, ns, next, prev) {
    next = arr(next).map(String); prev = arr(prev).map(String);
    next.forEach(function (id) { if (prev.indexOf(id) < 0) setDone(D, ns, id, true); });
    prev.forEach(function (id) { if (next.indexOf(id) < 0) setDone(D, ns, id, false); });
  }

  /* ---------- the profile, and the older Home fields that mirror it ---------- */
  var PROFILE_P = ['name', 'gender', 'notDischarged', 'dischargeDate', 'dischargeMonth', 'service', 'monthsServed', 'lone', 'minority', 'reservist', 'periphery', 'pressing', 'onboarded'];
  var PREF_P = ['theme', 'textSize', 'reduceMotion', 'infoOnly', 'highContrast', 'underlineLinks', 'lang', 'chatMode', 'nudgeOff', 'tourShown', 'signupTourDone', 'seenVersion', 'tipDismissed', 'hidden', 'backupRemindedAt', 'v'];
  var CHECK_P = {afterChecks: 'after', guideChecks: 'guide', bnDone: 'bn', dlDone: 'dl'};
  function parseDate(s) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s || '')); return m ? {y: +m[1], m: +m[2], d: m[3] ? +m[3] : null} : null; }
  function monthsBetween(a, b) { var pa = parseDate(a), pb = parseDate(b); if (!pa || !pb) return null; var n = (pb.y - pa.y) * 12 + (pb.m - pa.m); if (pa.d != null && pb.d != null && pb.d < pa.d) n -= 1; return n; }
  function pressingFrom(p) {
    var g = (p.goals || {}).first, mg = {study: 'studies', job: 'work', fast_money: 'work', money_order: 'money', rest: 'feelings'};
    if (g && mg[g]) return mg[g]; if (g) return 'unsure';
    var n = ((p.needs || {}).selected || [])[0], mn = {money: 'money', rights: 'money', mood: 'feelings', lonely: 'feelings', job: 'work', direction: 'unsure'};
    return n && mn[n] ? mn[n] : '';
  }
  function profileFields(D) {
    var p = D.profile, o = {};
    if (!p) { PROFILE_P.forEach(function (k) { if (D.legacyProfile[k] !== undefined) o[k] = clone(D.legacyProfile[k]); }); return o; }
    var me = p.me || {}, sv = p.service || {}, gr = p.groups || {}, rs = p.reserve || {}, hm = p.home || {}, calc = p.calc || {}, ob = p.onboarding || {};
    var pre = sv.status === 'serving' || sv.status === 'national_serving';
    o.name = me.name || '';
    o.gender = (me.address === 'm' || me.address === 'f') ? me.address : (calc.genderForCalc || '');
    o.notDischarged = pre;
    if (pre) { o.dischargeDate = ''; o.dischargeMonth = ''; }
    else { o.dischargeDate = sv.dischargeDate || ''; var dm = /^(\d{4}-\d{2})/.exec(sv.dischargeDate || ''); o.dischargeMonth = dm ? dm[1] : ''; }
    o.service = sv.type || '';
    var ms = sv.monthsServed != null ? sv.monthsServed : monthsBetween(sv.enlistDate, pre ? sv.expectedDischarge : sv.dischargeDate);
    o.monthsServed = (ms != null && ms > 0 && ms <= 60) ? Math.round(ms) : '';
    o.lone = !!gr.lone; o.minority = !!gr.minority;
    o.reservist = /^yes/.test(rs.status || '');
    o.periphery = hm.priorityArea === true;
    o.pressing = pressingFrom(p);
    o.onboarded = !!(ob.status && ob.status !== 'not_started') || !!D.prefs.onboarded;
    return o;
  }
  function writeProfileField(D, f, v) {
    if (!D.profile) { D.legacyProfile[f] = clone(v); return; }
    if (same(profileFields(D)[f], v)) return;          // the same value coming back is not a change
    var p = D.profile;
    function ob(k) { if (!isObj(p[k])) p[k] = {}; return p[k]; }
    switch (f) {
      case 'name': ob('me').name = String(v || ''); break;
      case 'gender':
        if (v === 'm' || v === 'f') { if (p.me && (p.me.address === 'm' || p.me.address === 'f')) ob('me').address = v; else ob('calc').genderForCalc = v; }
        else if (p.me && p.me.address !== 'm' && p.me.address !== 'f') ob('calc').genderForCalc = '';
        break;
      case 'service': ob('service').type = String(v || ''); break;
      case 'monthsServed': { var n = v === '' || v == null ? null : Number(v); ob('service').monthsServed = (n != null && isFinite(n) && n > 0 && n <= 60) ? Math.round(n) : null; ob('service').monthsConfirmed = p.service.monthsServed != null; break; }
      case 'dischargeDate': if (v) ob('service').dischargeDate = String(v); break;
      case 'dischargeMonth': if (v && String(p.service && p.service.dischargeDate || '').slice(0, 7) !== String(v)) { ob('service').dischargeDate = String(v); ob('service').datePrecision = 'month'; } break;
      case 'notDischarged': { var s = ob('service'); if (v === true && s.status !== 'serving' && s.status !== 'national_serving') s.status = 'serving'; if (v === false && (s.status === 'serving' || s.status === 'national_serving')) s.status = s.status === 'national_serving' ? 'national_done' : 'discharged'; break; }
      case 'lone': ob('groups').lone = !!v; break;
      case 'minority': ob('groups').minority = !!v; break;
      case 'reservist': { var r = ob('reserve'); if (v && !/^yes/.test(r.status || '')) r.status = 'yes_noncombat'; if (!v && /^yes/.test(r.status || '')) r.status = 'no'; break; }
      case 'periphery': ob('home').priorityArea = !!v; break;
      case 'onboarded': D.prefs.onboarded = !!v; break;
      default: D.tools[f] = clone(v);
    }
    p.updatedAt = now();
  }

  /* ---------- the older keys as views of the store ---------- */
  var VIEWS = {
    'tc-profile-v2': {
      read: function (D) { return D.profile ? clone(D.profile) : null; },
      write: function (D, ch) { if (!ch.path.length) { D.profile = ch.del ? null : clone(ch.value); return; } if (!D.profile) D.profile = {}; setPath(D.profile, ch.path, ch.value, ch.del); },
      clear: function (D) { D.profile = null; }
    },
    'momentum-companion-plus-v1': {
      read: function (D) {
        if (!D.has.plus && !D.profile && !Object.keys(D.legacyProfile).length) return null;
        var P = {};
        Object.keys(D.tools).forEach(function (k) { if (k.charAt(0) !== '_') P[k] = clone(D.tools[k]); });
        Object.keys(D.prefs).forEach(function (k) { if (k !== 'onboarded') P[k] = clone(D.prefs[k]); });
        P.moods = clone(D.mood); P.days = clone(D.days);
        var b = D.cv.drafts.filter(function (x) { return x.id === 'builder'; })[0]; if (b) P.cv = clone(b.data);
        if (D.has.schSaved || D.saved.scholarships.length) P.schSaved = clone(D.saved.scholarships);
        var pt = D.tasks.filter(function (t) { return t.source === 'plan'; }); if (D.has.planTasks || pt.length) P.planTasks = pt.map(function (t) { return clone(t.data); });
        Object.keys(CHECK_P).forEach(function (f) { P[f] = idsDone(D, CHECK_P[f]); });
        var pf = profileFields(D); Object.keys(pf).forEach(function (k) { P[k] = pf[k]; });
        return P;
      },
      write: function (D, ch) {
        D.has.plus = true;
        if (!ch.path.length) { if (!ch.del && isObj(ch.value)) Object.keys(ch.value).forEach(function (k) { VIEWS['momentum-companion-plus-v1'].write(D, {path: [k], value: ch.value[k], old: undefined}); }); return; }
        var f = ch.path[0], rest = ch.path.slice(1);
        if (CHECK_P[f]) { setChecks(D, CHECK_P[f], ch.del ? [] : (rest.length ? getPath({x: ch.value}, ['x']) : ch.value), ch.old); return; }
        if (PROFILE_P.indexOf(f) >= 0) { if (!ch.del) writeProfileField(D, f, ch.value); return; }   // a missing field never clears the profile
        if (f === 'moods') { D.mood = arr(ch.del ? [] : ch.value); return; }
        if (f === 'days') { D.days = arr(ch.del ? [] : ch.value); return; }
        if (f === 'schSaved') { D.has.schSaved = true; if (rest.length) setPath(D.saved.scholarships, rest, ch.value, ch.del); else D.saved.scholarships = arr(ch.del ? [] : clone(ch.value)); return; }
        if (f === 'cv') {
          var d = D.cv.drafts.filter(function (x) { return x.id === 'builder'; })[0];
          if (ch.del && !rest.length) { D.cv.drafts = D.cv.drafts.filter(function (x) { return x.id !== 'builder'; }); return; }
          if (!d) { d = {id: 'builder', origin: 'builder', data: {}}; D.cv.drafts.unshift(d); }
          if (rest.length) { if (!isObj(d.data)) d.data = {}; setPath(d.data, rest, ch.value, ch.del); } else d.data = clone(ch.value);
          d.updatedAt = now(); return;
        }
        if (f === 'planTasks') {
          D.has.planTasks = true;
          var list = arr(ch.del ? [] : (rest.length ? null : ch.value));
          if (rest.length) { var cur = VIEWS['momentum-companion-plus-v1'].read(D).planTasks || []; setPath(cur, rest, ch.value, ch.del); list = cur; }
          D.tasks = D.tasks.filter(function (t) { return t.source !== 'plan'; }).concat(list.map(function (x, i) {
            x = x || {}; return {id: 'plan:' + (x.key || i), canon: 'plan:' + (x.key || i), source: 'plan', title: x.title || '', due: x.due || '', status: x.done ? 'done' : 'todo', data: clone(x)};
          }));
          return;
        }
        if (PREF_P.indexOf(f) >= 0) { setPath(D.prefs, ch.path, ch.value, ch.del); return; }
        setPath(D.tools, ch.path, ch.value, ch.del);
      },
      clear: function (D) {
        D.tools = {}; D.prefs = {}; D.mood = []; D.days = []; D.legacyProfile = {}; D.has.plus = false; D.has.schSaved = false; D.has.planTasks = false;
        D.saved.scholarships = []; D.cv.drafts = D.cv.drafts.filter(function (x) { return x.id !== 'builder'; });
        D.tasks = D.tasks.filter(function (t) { return t.source !== 'plan' && t.source !== 'check'; });
      }
    },
    'momentum-soldier-journey-v1': {
      read: function (D) {
        if (!D.journey) return null;
        var J = clone(D.journey);
        J.goals = clone(D.goals); J.education = clone(D.education);
        J.actions = D.tasks.filter(function (t) { return t.source === 'journey'; }).map(function (t) { return clone(t.data); });
        J.cvs = D.cv.drafts.filter(function (x) { return x.id !== 'builder'; }).map(function (x) { return clone(x.data); });
        J.skills = clone(D.skills.confirmed); J.lifeSkills = clone(D.skills.life); J.manualSkills = clone(D.skills.manual);
        if (D.privacy) J.privacy = clone(D.privacy);
        return J;
      },
      write: function (D, ch) {
        if (!D.journey) D.journey = {};
        if (!ch.path.length) { if (!ch.del && isObj(ch.value)) Object.keys(ch.value).forEach(function (k) { VIEWS['momentum-soldier-journey-v1'].write(D, {path: [k], value: ch.value[k]}); }); return; }
        var f = ch.path[0], rest = ch.path.slice(1), v = ch.del ? undefined : ch.value;
        if (f === 'goals') { if (rest.length) setPath(D.goals, rest, v, ch.del); else D.goals = arr(clone(v)); return; }
        if (f === 'education') { if (rest.length) setPath(D.education, rest, v, ch.del); else D.education = arr(clone(v)); return; }
        if (f === 'actions') {
          var acts = rest.length ? (function () { var a = VIEWS['momentum-soldier-journey-v1'].read(D).actions; setPath(a, rest, v, ch.del); return a; })() : arr(v);
          D.tasks = D.tasks.filter(function (t) { return t.source !== 'journey'; }).concat(acts.map(function (a) {
            a = a || {}; return {id: 'journey:' + (a.id || ''), canon: 'journey:' + (a.id || ''), source: 'journey', title: a.title || '', due: a.due || a.date || '', status: a.status === 'done' || a.done === true ? 'done' : 'todo', data: clone(a)};
          }));
          return;
        }
        if (f === 'cvs') {
          var cvs = rest.length ? (function () { var a = VIEWS['momentum-soldier-journey-v1'].read(D).cvs; setPath(a, rest, v, ch.del); return a; })() : arr(v);
          D.cv.drafts = D.cv.drafts.filter(function (x) { return x.id === 'builder'; }).concat(cvs.map(function (c, i) { return {id: 'journey:' + ((c && c.id) || i), origin: 'journey', data: clone(c)}; }));
          return;
        }
        var SK = {skills: 'confirmed', lifeSkills: 'life', manualSkills: 'manual'};
        if (SK[f]) { if (rest.length) setPath(D.skills[SK[f]], rest, v, ch.del); else D.skills[SK[f]] = arr(clone(v)); return; }
        if (f === 'privacy') { if (rest.length) { if (!isObj(D.privacy)) D.privacy = {}; setPath(D.privacy, rest, v, ch.del); } else D.privacy = ch.del ? null : clone(v); return; }
        setPath(D.journey, ch.path, v, ch.del);
      },
      clear: function (D) {
        D.journey = null; D.goals = []; D.education = []; D.skills.confirmed = []; D.skills.life = []; D.skills.manual = []; D.privacy = null;
        D.tasks = D.tasks.filter(function (t) { return t.source !== 'journey'; }); D.cv.drafts = D.cv.drafts.filter(function (x) { return x.id === 'builder'; });
      }
    },
    'tc-path-v1': {
      read: function (D) { if (!D.pathMeta && !D.paths.length) return null; var o = clone(D.pathMeta || {}); o.paths = clone(D.paths); return o; },
      write: function (D, ch) {
        if (!ch.path.length) { D.pathMeta = {}; D.paths = []; if (!ch.del && isObj(ch.value)) Object.keys(ch.value).forEach(function (k) { VIEWS['tc-path-v1'].write(D, {path: [k], value: ch.value[k]}); }); return; }
        if (!D.pathMeta) D.pathMeta = {};
        if (ch.path[0] === 'paths') { if (ch.path.length > 1) setPath(D.paths, ch.path.slice(1), ch.value, ch.del); else D.paths = arr(clone(ch.value)); return; }
        setPath(D.pathMeta, ch.path, ch.value, ch.del);
      },
      clear: function (D) { D.pathMeta = null; D.paths = []; }
    },
    'tc-benefits-preparation-v1': {
      read: function (D) { if (!D.has.prep) return null; return {profile: clone(D.tools._prepProfile || {}), checks: clone(D.saved.benefitChecks || {})}; },
      write: function (D, ch) {
        D.has.prep = true;
        if (!ch.path.length) { D.tools._prepProfile = clone((ch.value || {}).profile || {}); D.saved.benefitChecks = clone((ch.value || {}).checks || {}); return; }
        if (ch.path[0] === 'checks') { if (ch.path.length > 1) setPath(D.saved.benefitChecks, ch.path.slice(1), ch.value, ch.del); else D.saved.benefitChecks = clone(ch.value || {}); return; }
        if (ch.path[0] === 'profile') { if (!isObj(D.tools._prepProfile)) D.tools._prepProfile = {}; if (ch.path.length > 1) setPath(D.tools._prepProfile, ch.path.slice(1), ch.value, ch.del); else D.tools._prepProfile = clone(ch.value || {}); return; }
      },
      clear: function (D) { D.has.prep = false; D.tools._prepProfile = {}; D.saved.benefitChecks = {}; }
    }
  };
  // simple views: one older key = one place in the store
  [['momentum-business-skills-v1', ['skills', 'assessment']], ['momentum-profile-v1', ['skills', 'analyzer']],
   ['momentum-fieldquiz-v1', ['tools', '_fieldquiz']], ['momentum-reminder-settings-v1', ['reminders']]].forEach(function (x) {
    var base = x[1];
    VIEWS[x[0]] = {
      read: function (D) { var v = getPath(D, base); return v == null ? null : clone(v); },
      write: function (D, ch) { if (!ch.path.length) { setPath(D, base, ch.del ? null : ch.value); return; } if (!isObj(getPath(D, base))) setPath(D, base, {}); setPath(getPath(D, base), ch.path, ch.value, ch.del); },
      clear: function (D) { setPath(D, base, null); }
    };
  });
  // the oldest keys are only read once, by the migration
  VIEWS['tc-profile'] = {read: function () { return null; }, write: function (D, ch) { if (!D.profile && !ch.path.length && isObj(ch.value)) D.profile = clone(ch.value); }, clear: function () {}};
  VIEWS['momentum-soldier-journey'] = {read: function () { return null; }, write: function (D, ch) { if (!D.journey && !ch.path.length && isObj(ch.value)) VIEWS['momentum-soldier-journey-v1'].write(D, ch); }, clear: function () {}};

  /* ---------- change notification (this tab, other tabs, coming back to the app) ---------- */
  var subs = [];
  function sectionsChanged(a, b) { var out = []; Object.keys(b || {}).forEach(function (k) { if (!same((a || {})[k], b[k])) out.push(k); }); return out; }
  function notify(changed, external) {
    if (!changed.length) return;
    subs.slice().forEach(function (s) {
      if (s.path && !changed.some(function (c) { return c === s.path.split('.')[0]; })) return;
      try { s.fn({changed: changed, external: !!external}); } catch (e) {}
    });
    try { if (root.dispatchEvent && typeof CustomEvent !== 'undefined') root.dispatchEvent(new CustomEvent('tc-store-changed', {detail: {changed: changed, external: !!external}})); } catch (e) {}
  }
  function recheck() {
    var before = cacheDoc ? clone(cacheDoc) : null, raw = rget(KEY);
    if (raw === lastRaw) return;
    readDoc();                            // a page still holding an older copy writes only what IT changed (snapshots stay)
    notify(sectionsChanged(before, cacheDoc), true);
  }
  try {
    if (root.addEventListener) {
      root.addEventListener('storage', function (e) { if (!e || e.key === KEY || e.key === null) recheck(); });
      root.addEventListener('pageshow', recheck);
      if (root.document) root.document.addEventListener('visibilitychange', function () { if (!root.document.hidden) recheck(); });
    }
  } catch (e) {}

  /* ---------- the drop-in for localStorage ---------- */
  var snapshots = {};     // what each view looked like when this page last read or wrote it
  function viewGet(k) { var v = VIEWS[k].read(readDoc()); snapshots[k] = clone(v); return v; }
  function viewSet(k, value) {
    var base = Object.prototype.hasOwnProperty.call(snapshots, k) ? snapshots[k] : VIEWS[k].read(readDoc());
    var changes = diff(base, value, [], []);
    if (!changes.length) { snapshots[k] = clone(value); return true; }
    var D = clone(readDoc()), before = clone(D);   // freshest copy: what another tab wrote stays
    changes.forEach(function (ch) { VIEWS[k].write(D, ch); });
    if (!writeDoc(D)) throw new Error('storage-full');
    snapshots[k] = clone(value);
    notify(sectionsChanged(before, D), false);
    return true;
  }
  var ls = {
    getItem: function (k) {
      if (!VIEWS[k]) return rget(k);
      var v = viewGet(k); return v == null ? null : JSON.stringify(v);
    },
    setItem: function (k, s) {
      if (!VIEWS[k]) { var ok = rset(k, s); if (!ok) throw new Error('storage-full'); return; }
      var v; try { v = JSON.parse(s); } catch (e) { v = null; }
      viewSet(k, v);
    },
    removeItem: function (k) {
      if (!VIEWS[k]) { rdel(k); return; }
      var D = clone(readDoc()), before = clone(D); VIEWS[k].clear(D); writeDoc(D); snapshots[k] = null;
      notify(sectionsChanged(before, D), false);
    },
    key: function (i) { var L = real(); return L ? L.key(i) : Object.keys(mem)[i]; },
    get length() { var L = real(); return L ? L.length : Object.keys(mem).length; },
    clear: function () { var L = real(); if (L) L.clear(); mem = {}; lastRaw = null; cacheDoc = null; snapshots = {}; }
  };

  /* ---------- migration and absorbing restored or imported older keys ---------- */
  function absorb() {
    var found = LEGACY.filter(function (k) { return rget(k) != null; });
    var had = rget(KEY) != null;
    if (!found.length) return {migrated: false, keys: []};
    var D = clone(readDoc()), keep = {};
    found.forEach(function (k) {
      var raw = rget(k), v = null; keep[k] = raw;
      try { v = JSON.parse(raw); } catch (e) { v = null; }
      if (v == null) return;
      if (k === 'momentum-companion-plus-v1' && D.profile) {
        // the profile wins for the fields it holds; the older Home copy fills only what is empty,
        // except numbers the person typed by hand into the money calculator (bug P1)
        var pf = profileFields(D);
        PROFILE_P.forEach(function (f) {
          var manual = v.monthsManual === true && (f === 'monthsServed' || f === 'service');
          if (manual && v[f] !== '' && v[f] != null) return;
          if ((pf[f] !== '' && pf[f] != null && pf[f] !== false) || !(f in v)) v[f] = pf[f];
        });
      }
      var base = VIEWS[k].read(D);
      diff(base, v, [], []).forEach(function (ch) { VIEWS[k].write(D, ch); });
    });
    // a copy of exactly what was there, for 60 days (restored with the backup too)
    try {
      var prev = null; try { prev = JSON.parse(rget(BACKUP_KEY) || 'null'); } catch (e) {}
      var keys = Object.assign({}, prev && prev.keys || {}, keep);
      rset(BACKUP_KEY, JSON.stringify({at: (prev && prev.at) || now(), keys: keys}));
    } catch (e) {}
    if (!writeDoc(D)) return {migrated: false, keys: found};
    found.forEach(rdel);
    snapshots = {};
    return {migrated: !had, absorbed: had, keys: found};
  }
  function expireBackup() {
    try { var b = JSON.parse(rget(BACKUP_KEY) || 'null'); if (b && b.at && (Date.now() - Date.parse(b.at)) > BACKUP_DAYS * 864e5) rdel(BACKUP_KEY); } catch (e) {}
  }
  // undo (owner, 3 Dec 2026: the new structure was rolled back): the app reads its older keys again, so whatever
  // was saved in the one store is written back to them exactly once, and the one store is removed. Nothing is lost.
  function unmigrate() {
    if (rget(KEY) == null) return {restored: []};
    var D = readDoc(), out = [];
    Object.keys(VIEWS).forEach(function (k) {
      if (k === 'tc-profile' || k === 'momentum-soldier-journey') return;
      var v = null; try { v = VIEWS[k].read(D); } catch (e) { v = null; }
      if (v != null && rset(k, JSON.stringify(v))) out.push(k);
    });
    rdel(KEY); lastRaw = null; cacheDoc = null;
    return {restored: out};
  }
  var lastMigration = root.__TC_STORE_UNDO ? unmigrate() : absorb();
  if (!root.__TC_STORE_UNDO) expireBackup();

  /* ---------- the small API ---------- */
  function get(path) { var D = readDoc(); return clone(path ? getPath(D, String(path).split('.')) : D); }
  function set(path, v) {
    var D = clone(readDoc()), before = clone(D);
    setPath(D, String(path).split('.'), v, v === undefined);
    writeDoc(D); notify(sectionsChanged(before, D), false);
  }
  function update(fn) { var D = clone(readDoc()), before = clone(D); var r = fn(D); writeDoc(r && isObj(r) ? normalize(r) : D); notify(sectionsChanged(before, cacheDoc), false); }
  function subscribe(path, fn) { if (typeof path === 'function') { fn = path; path = ''; } var s = {path: path || '', fn: fn}; subs.push(s); return function () { subs = subs.filter(function (x) { return x !== s; }); }; }
  function setDoneAPI(ns, id, on) { var D = clone(readDoc()), before = clone(D); setDone(D, ns, id, on); writeDoc(D); notify(sectionsChanged(before, D), false); }
  function isDone(ns, id) { var c = Canon ? Canon.canon(ns, id) : ns + ':' + id, t = checkTask(readDoc(), c); return !!(t && t.status === 'done'); }
  // selectors: the figures every screen shows come from one place (D14). Screens register the ones that need their engines.
  var select = {
    mode: function () { try { var d = root.TCProfile && root.TCProfile.derived(); if (!d || !d.mode) return ''; if (d.mode === 'pre') return 'pre'; if (d.mode === 'keva') return 'keva'; var p = root.TCProfile.get(); if (/^national/.test(p.service.status || '')) return 'national'; if (/^yes/.test((p.reserve || {}).status || '')) return d.monthsSinceDischarge != null && d.monthsSinceDischarge >= 12 ? 'reservist' : 'recent'; return d.monthsSinceDischarge != null && d.monthsSinceDischarge >= 12 ? 'year+' : 'recent'; } catch (e) { return ''; } },
    displayName: function () { var p = readDoc().profile; return p && p.me && p.me.name ? String(p.me.name).trim().split(/\s+/)[0] : ''; },
    address: function () { var p = readDoc().profile; return p && p.me ? (p.me.address || '') : ''; },
    estimate: function () { try { var d = root.TCProfile && root.TCProfile.derived(); return d && d.estimate ? d.estimate : null; } catch (e) { return null; } },
    matchCounts: function () { try { var r = root.TCBenefits && root.TCBenefits.match && root.TCBenefits.match(); if (!r) return {fit: 0, check: 0, all: 0}; return {fit: r.fits.length, check: r.check.length, all: r.total}; } catch (e) { return {fit: 0, check: 0, all: 0}; } },
    taskStats: function () { var t = readDoc().tasks.filter(function (x) { return x.source === 'check'; }); return {done: t.filter(function (x) { return x.status === 'done'; }).length, total: t.length}; },
    nextSteps: function () { return []; },
    register: function (name, fn) { if (name !== 'register' && typeof fn === 'function') select[name] = fn; }
  };
  // the advanced JSON import (declutter brief D11): a whole store file replaces what is here, after the person confirms
  function replaceAll(doc) {
    if (!isObj(doc) || doc.schema !== 'tc-store') throw new Error('NOT_A_STORE');
    var before = clone(readDoc()), D = normalize(clone(doc));
    if (!writeDoc(D)) throw new Error('storage-full');
    snapshots = {};
    notify(sectionsChanged(before, D), true);
    return true;
  }
  function exportAll() { var D = clone(readDoc()); return D; }
  var api = {KEY: KEY, BACKUP_KEY: BACKUP_KEY, LEGACY: LEGACY.slice(), ls: ls, replaceAll: replaceAll, exportAll: exportAll, get: get, set: set, update: update, subscribe: subscribe,
    commit: function () { return true; }, unmigrate: unmigrate, setDone: setDoneAPI, isDone: isDone, select: select, absorb: absorb, migration: function () { return lastMigration; },
    views: function () { return Object.keys(VIEWS); },
    _reset: function () { mem = {}; lastRaw = null; cacheDoc = null; snapshots = {}; subs = []; lastMigration = absorb(); }};
  root.TCStore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

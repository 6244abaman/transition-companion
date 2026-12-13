/* Momentum Companion — the catalogs from Supabase, with the local files as the offline fallback (13 Dec 2026).
 *
 * How it works (section 9 of supabase/hora-ot-le-claude-supabase.md):
 *   1. The app always starts from what is already on the phone: the service worker answers each catalog file
 *      (data/benefits.v6.js, data/employers.v6.json, …) from the saved Supabase copy if there is one, otherwise from
 *      the local file that ships with the app. Nothing waits for the network, and airplane mode works.
 *   2. In the background (idle, online, not Save-Data) one cheap request — catalogs?select=name,row_count,loaded_at —
 *      says whether a table changed. Only then is that table read again, in pages of 1000.
 *   3. The records (`data`, the original shape) go through data/catalog-transform.js — the same functions the build uses —
 *      so the existing code (TCBenefits.evaluate, tags, the questionnaires, lone soldier / hesder) gets the same shape.
 *   4. If every table arrived whole (rows === row_count), the result replaces the saved copy. If anything fails, the
 *      saved copy or the local file stays, untouched.
 * The small catalogs the app reads at start (benefits, scholarships, contacts, localities, updates, knowledge base,
 * military dictionary) are refreshed after load and used from the next opening. The large ones (employers 6,590,
 * degree programs 2,346, …) are refreshed only when their page opens.
 *
 * PRIVACY: the profile never leaves the phone. No request here is built from TCProfile, nothing is written to Supabase,
 * there is no sign-in. Matching (fits you / worth checking / not eligible) stays on the device, as before.
 */
(function (W) {
  'use strict';
  const SB = W.MomentumSupabaseClient, X = W.MomentumCatalogTransform;
  if (!SB || !X || typeof fetch !== 'function') return;

  const CACHE = 'momentum-sb-catalogs-v1';            // the service worker reads the same name (never deleted on app updates)
  const STAMPS = 'momentum-sb-stamps-v1';             // job → stamp (tiny; the data itself is in Cache Storage, not localStorage)
  const OVERVIEW_TTL = 10 * 60 * 1000;
  const abs = p => new URL(p, document.baseURI).href;
  const JS = 'application/javascript; charset=utf-8', JSON_T = 'application/json; charset=utf-8';
  const clone = x => JSON.parse(JSON.stringify(x));

  const getStamps = () => { try { return JSON.parse(localStorage.getItem(STAMPS) || '{}') || {}; } catch (_) { return {}; } };
  const setStamp = (job, v) => { try { const s = getStamps(); s[job] = v; localStorage.setItem(STAMPS, JSON.stringify(s)); } catch (_) {} };
  const canUseNetwork = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const c = typeof navigator !== 'undefined' && navigator.connection;
    return !(c && c.saveData);
  };

  // the site's wording overrides (published by the build); without them the wording jobs are skipped, never guessed
  let ovP = null;
  const overrides = () => ovP || (ovP = fetch(abs('./data/site-overrides.v6.json'), {credentials: 'omit'}).then(r => { if (!r.ok) throw new Error('overrides ' + r.status); return r.json(); }).catch(e => { ovP = null; throw e; }));
  const local = (p, type) => fetch(abs(p), {credentials: 'omit'}).then(r => { if (!r.ok) throw new Error(p + ' ' + r.status); return type === 'text' ? r.text() : r.json(); });

  /* ---------- the jobs: source files from Supabase → the files the site already reads ---------- */
  const EAGER = {
    benefits: {files: ['benefits.v10.json'], async build(r) {
      return {'./data/benefits.v6.js': [X.jsGlobal('TC_V6_BENEFITS', X.benefits(await r.file('benefits.v10.json'), await overrides(), r.tags()), 'Supabase benefits (+ site-overrides wording)'), JS]};
    }},
    scholarships: {files: ['scholarships.v10.json'], async build(r) {
      return {'./data/scholarships.v6.js': [X.jsGlobal('TC_V6_SCHOLARSHIPS', X.scholarships(await r.file('scholarships.v10.json')), 'Supabase scholarships'), JS]};
    }},
    contacts: {files: ['contacts.v10.json'], async build(r) {
      return {'./data/contacts.v6.js': [X.jsGlobal('TC_V6_CONTACTS', X.contacts(await r.file('contacts.v10.json')), 'Supabase contacts'), JS]};
    }},
    localities: {files: ['localities.v10.json'], async build(r) {
      return {'./localities.he.js': [X.localitiesJs(await r.file('localities.v10.json'), await overrides(), 'Supabase localities (localities.v10.json)'), JS]};
    }},
    updates: {files: ['benefits-updates.v10.json'], async build(r) {
      // the site's own feed (items and wording) is the base; the database adds its fields to the same ids
      return {'./benefits-updates.json': [X.jsonPretty(X.updatesFeed(await local('./benefits-updates.json'), await r.file('benefits-updates.v10.json'))), JSON_T]};
    }},
    knowledge: {files: ['knowledge-base.v10.json'], async build(r) {
      const KBV = await r.file('knowledge-base.v10.json');
      const he = W.MOMENTUM_KB_DATA ? clone(W.MOMENTUM_KB_DATA) : await local('./knowledge-base-full.json');
      const en = W.MOMENTUM_KB_DATA_EN ? clone(W.MOMENTUM_KB_DATA_EN) : null;
      const H = X.knowledge(he, KBV, 'he'), E = en ? X.knowledge(en, KBV, 'en') : null;
      return {'./knowledge-base-data.js': [X.knowledgeDataJs(H, E), JS], './knowledge-base-full.json': [X.jsonPretty(H), JSON_T]};
    }},
    mil: {files: ['mil-civil-dictionary.v10.json'], async build(r) {
      if (!W.MOMENTUM_MIL_DICT || !W.MOMENTUM_MIL_SENSITIVE) throw new Error('mil base not loaded');
      const dict = X.milDict(W.MOMENTUM_MIL_DICT, await r.file('mil-civil-dictionary.v10.json'), await overrides());
      return {'./mil-data.js': [X.milDataJs(dict, W.MOMENTUM_MIL_SENSITIVE), JS]};
    }}
  };
  const json = v => [X.jsonFile(v), JSON_T];
  const LAZY = {
    prefwork: {files: ['preferred-work.json'], async build(r) { return {'./data/prefwork.v6.json': json(X.prefwork([await r.file('preferred-work.json')]))}; }},
    employers: {files: X.parts('employers', 5), async build(r) {
      const E = X.employers(await Promise.all(X.parts('employers', 5).map(f => r.file(f))));
      const out = {'./data/employers.v6.json': json(E.main)};
      for (const [k, file] of Object.entries(E.districts)) out['./data/employers-' + k + '.v6.json'] = json(file);
      return out;
    }},
    programs: {files: X.parts('degrees-programs', 4), async build(r) { return {'./data/programs.v6.json': json(X.programs(await Promise.all(X.parts('degrees-programs', 4).map(f => r.file(f)))))}; }},
    professions: {files: ['professions.he-en.json'], async build(r) { return {'./data/professions.v6.json': json(X.professions(await r.file('professions.he-en.json')))}; }},
    courses: {files: ['courses-v10.json'], async build(r) { return {'./data/courses.v6.json': json(X.courses(await r.file('courses-v10.json')))}; }}
  };
  Object.entries(X.SMALL).forEach(([name, files]) => {
    LAZY[name] = {files, async build(r) { return {['./data/' + name + '.v6.json']: json(X.catalog(await Promise.all(files.map(f => r.file(f)))))}; }};
  });
  // the page name catalogs-v6.js loads → its job
  const jobFor = name => /^employers(-|$)/.test(name) ? 'employers' : name;

  /* ---------- one refresh at a time ---------- */
  let overviewP = null, overviewAt = 0, metaP = null, chain = Promise.resolve();
  function overview() {
    if (!overviewP || Date.now() - overviewAt > OVERVIEW_TTL) { overviewAt = Date.now(); overviewP = SB.catalogs().catch(e => { overviewP = null; throw e; }); }
    return overviewP;
  }
  const meta = () => metaP || (metaP = SB.meta().catch(e => { metaP = null; throw e; }));
  const stampOf = (job, ov) => {
    const byName = Object.fromEntries(ov.map(c => [c.name, c]));
    return X.VERSION + '|' + SB.tablesOf(job.files).map(t => { const c = byName[t] || {}; return t + ':' + c.row_count + ':' + c.loaded_at; }).join(',');
  };
  async function hasAll(paths) {
    if (typeof caches === 'undefined') return false;
    const c = await caches.open(CACHE);
    for (const p of paths) if (!(await c.match(abs(p)))) return false;
    return true;
  }
  const log = [];
  async function run(key, job) {
    if (!canUseNetwork() || typeof caches === 'undefined') return null;
    const ov = await overview();
    const stamp = stampOf(job, ov);
    const known = getStamps()[key];
    if (known && known.stamp === stamp && known.paths && await hasAll(known.paths)) return null;   // nothing changed
    const r = SB.reader(ov, await meta());
    const files = await job.build(r);                                    // throws if any table came back short
    const cache = await caches.open(CACHE);
    for (const [p, [body, type]] of Object.entries(files)) {
      await cache.put(abs(p), new Response(body, {headers: {'Content-Type': type, 'X-Momentum-Source': 'supabase', 'X-Momentum-Transform': X.VERSION, 'X-Momentum-Stamp': stamp}}));
    }
    setStamp(key, {stamp, paths: Object.keys(files), at: new Date().toISOString()});
    log.push({job: key, files: Object.keys(files).length, at: new Date().toISOString()});
    try { W.dispatchEvent(new CustomEvent('momentum:catalogs-updated', {detail: {job: key, files: Object.keys(files)}})); } catch (_) {}
    return files;
  }
  const queue = fn => (chain = chain.then(fn, fn));

  // the small catalogs the app reads at start — used from the next opening
  function refreshStartup() {
    return queue(async () => {
      const done = [];
      for (const [key, job] of Object.entries(EAGER)) {
        try { if (await run(key, job)) done.push(key); } catch (e) { log.push({job: key, error: String(e && e.message || e)}); }
      }
      return done;
    });
  }
  // a large catalog, when its page opens: resolves to the fresh data for that page, or null when nothing changed
  function refresh(name) {
    const key = jobFor(name), job = LAZY[key];
    if (!job) return Promise.resolve(null);
    return queue(async () => {
      try {
        const files = await run(key, job);
        const hit = files && files['./data/' + name + '.v6.json'];
        return hit ? JSON.parse(hit[0]) : null;
      } catch (e) { log.push({job: key, error: String(e && e.message || e)}); return null; }
    });
  }
  // for checks and the owner: what is saved, and the counts Supabase reports
  async function status() {
    const ov = await overview().catch(() => null);
    return {stamps: getStamps(), log: log.slice(-30), catalogs: ov};
  }
  W.MomentumSupabase = {refresh, refreshStartup, status, CACHE, jobs: {startup: Object.keys(EAGER), onOpen: Object.keys(LAZY)}};

  // after the app has loaded and the phone is idle
  const start = () => {
    const idle = W.requestIdleCallback ? cb => W.requestIdleCallback(cb, {timeout: 6000}) : cb => setTimeout(cb, 2500);
    setTimeout(() => idle(() => { refreshStartup(); }), 3000);
  };
  if (document.readyState === 'complete') start(); else W.addEventListener('load', start, {once: true});
})(typeof window !== 'undefined' ? window : globalThis);

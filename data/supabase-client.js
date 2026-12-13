/* Momentum Companion — read-only Supabase client for the catalogs (13 Dec 2026).
 *
 * Follows supabase/hora-ot-le-claude-supabase.md:
 *   - only the PUBLIC publishable key (read-only; RLS on, no write grants). Never a service_role/secret key here.
 *   - every table is read in pages of 1000 (order=sort_order.asc&limit=1000&offset=…), and the total must equal
 *     row_count in the `catalogs` table — a short read is an error, never a silently truncated list.
 *   - `data` is the original record, exactly as in the JSON file, so the existing code receives the shape it knows.
 * PRIVACY: nothing here takes the person's profile. Every request is a fixed, whole-catalog read; filtering by the
 * person's answers happens only on the device. Do not add a filter built from TCProfile (the request itself would
 * tell the server who the person is).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MomentumSupabaseClient = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const SUPABASE_URL = 'https://jkkkcaygeorrpyuvvujj.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_3GNnkXYQGeqyRS7HtX5-KQ_I2dEQuJu'; // publishable key (public, read-only)
  const PAGE = 1000;
  const TIMEOUT_MS = 20000;

  async function sb(path) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : 0;
    try {
      const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, {headers: {apikey: SUPABASE_KEY}, credentials: 'omit', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined});
      if (!res.ok) throw new Error('supabase ' + res.status + ' ' + (await res.text()).slice(0, 200));
      return res.json();
    } finally { if (timer) clearTimeout(timer); }
  }

  // a whole table in pages of 1000, in the original order
  async function loadTable(table, select) {
    const out = [];
    for (let offset = 0; ; offset += PAGE) {
      const page = await sb(table + '?select=' + (select || '*') + '&order=sort_order.asc&limit=' + PAGE + '&offset=' + offset);
      out.push(...page);
      if (page.length < PAGE) return out;
    }
  }
  // the records in their original shape — for the existing code, unchanged
  async function loadCatalogRecords(table) { return (await loadTable(table, 'data')).map(r => r.data); }

  // the overview: one cheap request that says if anything changed (row_count, loaded_at per table)
  const catalogs = () => sb('catalogs?select=name,row_count,last_verified,loaded_at&order=sort_order');
  // the header fields of every source file (key=file:<name>) and the closed tags list (key=tags)
  async function meta() {
    const rows = await sb('catalog_meta?select=key,data');
    return Object.fromEntries(rows.map(r => [r.key, r.data]));
  }

  /* Source file → [records key, table], from section 8 of the instructions. A source file is rebuilt as
     catalog_meta["file:<name>"].data + its records key = data of the rows whose source_file is that file, by sort_order. */
  const FILES = {
    'benefits.v10.json': [['items', 'benefits']],
    'scholarships.v10.json': [['items', 'scholarships']],
    'contacts.v10.json': [['contacts', 'contacts']],
    'courses-v10.json': [['courses', 'courses']],
    'professions.he-en.json': [['professions', 'professions']],
    'knowledge-base.v10.json': [['topics', 'kb_topics'], ['faq', 'kb_faq'], ['glossary', 'kb_glossary'], ['guides', 'kb_guides']],
    'benefits-updates.v10.json': [['items', 'benefits_updates']],
    'deadlines-calendar.json': [['records', 'deadlines']],
    'worker-rights.json': [['records', 'worker_rights']],
    'big-trip.json': [['records', 'big_trip']],
    'military-recognition.json': [['records', 'military_recognition']],
    'degrees-institutions.json': [['records', 'degree_institutions']],
    'preferred-work.json': [['records', 'preferred_work']],
    'volunteering.json': [['records', 'volunteering']],
    'entrepreneurship.json': [['records', 'entrepreneurship']],
    'cost-of-living.json': [['records', 'cost_of_living']],
    'mentoring.json': [['records', 'mentoring']],
    'localities.v10.json': [['localities', 'localities']],
    'mil-civil-dictionary.v10.json': [['roles', 'mil_civil_roles'], ['ranks', 'mil_civil_ranks'], ['courses', 'mil_civil_courses'], ['jargon', 'mil_civil_jargon']]
  };
  for (let i = 1; i <= 5; i++) FILES['employers.part' + i + '.json'] = [['records', 'employers']];
  for (let i = 1; i <= 4; i++) FILES['degrees-programs.part' + i + '.json'] = [['records', 'degree_programs']];
  const tablesOf = files => [...new Set(files.flatMap(f => (FILES[f] || []).map(x => x[1])))];

  /* A reader for one refresh: each table is downloaded once (pages of 1000) and checked against row_count. */
  function reader(overview, metaData) {
    const counts = Object.fromEntries(overview.map(c => [c.name, c.row_count]));
    const tables = {};
    function table(name) {
      if (!tables[name]) tables[name] = loadTable(name, 'source_file,sort_order,data').then(rows => {
        if (typeof counts[name] === 'number' && rows.length !== counts[name]) throw new Error('supabase ' + name + ': ' + rows.length + ' rows, catalogs says ' + counts[name]);
        return rows;
      });
      return tables[name];
    }
    async function file(name) {
      const head = metaData['file:' + name];
      if (!head || !FILES[name]) throw new Error('supabase: unknown source file ' + name);
      const out = JSON.parse(JSON.stringify(head));
      for (const [key, t] of FILES[name]) out[key] = (await table(t)).filter(r => r.source_file === name).sort((a, b) => a.sort_order - b.sort_order).map(r => r.data);
      return out;
    }
    const tags = () => { if (!metaData.tags) throw new Error('supabase: no tags list'); return metaData.tags; };
    return {table, file, tags, counts};
  }

  return {SUPABASE_URL, SUPABASE_KEY, PAGE, sb, loadTable, loadCatalogRecords, catalogs, meta, FILES, tablesOf, reader};
});

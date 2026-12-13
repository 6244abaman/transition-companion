'use strict';
// The catalogs from Supabase (13 Dec 2026): paging, whole-table checks, the original record shape, privacy, and the
// service worker / build / Windows lists. No network: fetch is replaced by an in-memory Supabase.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const SB = require('../data/supabase-client.js');
const X = require('../data/catalog-transform.js');

// a tiny Supabase: tables of rows, the REST paging rules (limit ≤ 1000, offset), and a log of every requested path
function fakeSupabase(tables, overview, meta) {
  const calls = [];
  global.fetch = async (url, opts) => {
    calls.push(String(url));
    assert.strictEqual(opts.headers.apikey, SB.SUPABASE_KEY);
    const u = new URL(url), name = u.pathname.replace('/rest/v1/', '');
    let body;
    if (name === 'catalogs') body = overview;
    else if (name === 'catalog_meta') body = Object.entries(meta).map(([key, data]) => ({key, data}));
    else {
      const limit = Math.min(1000, Number(u.searchParams.get('limit')) || 1000), offset = Number(u.searchParams.get('offset')) || 0;
      body = (tables[name] || []).slice().sort((a, b) => a.sort_order - b.sort_order).slice(offset, offset + limit);
    }
    return {ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)), text: async () => ''};
  };
  return calls;
}
const rows = (n, file, mk) => Array.from({length: n}, (_, i) => ({source_file: file, sort_order: i + 1, data: mk(i)}));

test('a table larger than 1000 rows is read whole, page by page, in the original order', async () => {
  const emp = [].concat(...[1, 2, 3, 4, 5].map(p => rows(1318, 'employers.part' + p + '.json', i => ({id: 'e' + p + '_' + i, cat: 'employer_site', records: null}))))
    .map((r, i) => Object.assign(r, {sort_order: i + 1}));
  const calls = fakeSupabase({employers: emp}, [{name: 'employers', row_count: emp.length}], {});
  const got = await SB.loadTable('employers', 'id');
  assert.strictEqual(got.length, 6590);
  assert.strictEqual(calls.length, 7);                                 // 6 full pages + the short last one
  assert.ok(calls.every(c => /order=sort_order\.asc&limit=1000&offset=\d+/.test(c)));
});

test('a short read never passes: the rows must equal row_count in the catalogs table', async () => {
  fakeSupabase({benefits: rows(10, 'benefits.v10.json', i => ({id: 'b' + i}))}, [{name: 'benefits', row_count: 11}], {'file:benefits.v10.json': {schemaVersion: 1}});
  const r = SB.reader(await SB.catalogs(), await SB.meta());
  await assert.rejects(r.file('benefits.v10.json'), /10 rows, catalogs says 11/);
});

test('a source file is rebuilt as its header + the `data` of its rows (the original record, unchanged)', async () => {
  const rec = i => ({id: 'x' + i, title: {he: 'כותרת ' + i}, tags: {audience: ['lone'], needs: ['money']}, elig: {groups: ['lone', 'hesder']}});
  const t = rows(3, 'benefits.v10.json', rec).reverse();               // stored out of order on purpose
  fakeSupabase({benefits: t}, [{name: 'benefits', row_count: 3}], {'file:benefits.v10.json': {schemaVersion: 10, categories: [{id: 'money'}]}, tags: {labels: {a: 1}}});
  const r = SB.reader(await SB.catalogs(), await SB.meta());
  const f = await r.file('benefits.v10.json');
  assert.deepStrictEqual(f, {schemaVersion: 10, categories: [{id: 'money'}], items: [rec(0), rec(1), rec(2)]});
  const out = X.benefits(f, {benefits: {x1: {title: {he: 'נוסח האתר'}}}}, r.tags());
  assert.strictEqual(out.items[1].title.he, 'נוסח האתר');               // the site's wording on top
  assert.deepStrictEqual(out.items[1].elig, rec(1).elig);              // eligibility (lone, hesder) untouched
});

test('privacy: no request is built from the profile, and only the public key is in the code', () => {
  for (const f of ['data/supabase-client.js', 'data/supabase-catalogs.js', 'data/catalog-transform.js']) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/TCProfile|profile|localStorage\.getItem\(['"]tc-store/.test(s), f + ' must not read the profile');
    assert.ok(!/method:\s*['"](POST|PATCH|PUT|DELETE)/i.test(s), f + ' must never write');
    assert.ok(!/service_role|sb_secret_|auth\.|signIn/i.test(s), f + ' must hold no secret key and no sign-in');
  }
  assert.ok(/^sb_publishable_/.test(SB.SUPABASE_KEY));
});

test('every catalog has a job, and the service worker, the review build and the Windows host know the new files', () => {
  const sw = read('service-worker.js');
  assert.ok(sw.includes('const SB_TRANSFORM = "' + X.VERSION + '"'), 'service worker transform version = catalog-transform VERSION');
  for (const f of ['data/catalog-transform.js', 'data/supabase-client.js', 'data/supabase-catalogs.js', 'data/site-overrides.v6.json']) {
    assert.ok(sw.includes('"./' + f + '"'), 'service worker lists ' + f);
    assert.ok(read('scripts/build-review.cjs').includes("'" + f + "'"), 'review build lists ' + f);
    assert.ok(read('windows/server.cjs').includes("'" + f + "'"), 'Windows host lists ' + f);
  }
  for (const page of ['index.html', 'indexH.html']) {
    const s = read(page);
    assert.ok(s.includes('https://jkkkcaygeorrpyuvvujj.supabase.co'), page + ' allows the Supabase address (CSP connect-src)');
    assert.ok(s.indexOf('./data/supabase-catalogs.js') > s.indexOf('./companion-plus.js'), page + ' loads the refresh after the app');
  }
  // each source file of section 8 maps to a table, and every table of the catalogs is covered
  const tables = new Set(Object.values(SB.FILES).flat().map(x => x[1]));
  assert.strictEqual(tables.size, 27);
});

test('the shared transform is what the build uses (no second copy of the logic)', () => {
  const b = read('scripts/build-data-v6.cjs');
  assert.ok(b.includes("require('../data/catalog-transform.js')"));
  assert.ok(!/const CATEGORY_WORDS/.test(b) && !/function localities/.test(b));
});

test('a record marked needsCheck — true or a written reason — is "worth checking", never "fits you"', () => {
  const vm = require('node:vm');
  const mk = (id, nc) => ({id, cat: 'money', title: {he: id}, elig: {everyone: true}, tags: {}, needsCheck: nc});
  const items = [mk('plain', undefined), mk('flag', true), mk('reason', {he: 'מקור משני', en: 'Secondary source'})];
  const win = {TC_V6_BENEFITS: {items, categories: []}};
  const ctx = vm.createContext({window: win, self: win, globalThis: win, console});
  vm.runInContext(fs.readFileSync(path.join(root, 'benefits-registry.js'), 'utf8'), ctx);
  const B = win.TCBenefits;
  assert.ok(B && B.evaluate, 'registry loaded');
  assert.strictEqual(B.evaluate(items[0]).status, 'fit');
  assert.strictEqual(B.evaluate(items[1]).status, 'check');
  assert.strictEqual(B.evaluate(items[2]).status, 'check');
});

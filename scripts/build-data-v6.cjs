'use strict';
/*
 * build-data-v6.cjs — turns the v6 databases (maagarim-v6/, professions/) into the files the site reads.
 *
 *   node scripts/build-data-v6.cjs
 *
 * Inputs never change here; outputs are regenerated every run:
 *   data/benefits.v6.js       window.TC_V6_BENEFITS  {categories, items}   (benefits-registry.js reads it)
 *   data/scholarships.v6.js   window.TC_V6_SCHOLARSHIPS  [...]            (tools-plus.js scholarships page)
 *   data/contacts.v6.js       window.TC_V6_CONTACTS  {contacts, placeTypes, notes}
 *   localities.he.js          window.TC_LOCALITIES (+ TC_LOCALITY_EN, TC_LOCALITY_BY_NAME)
 *   benefits-updates.json     the feed, with the v6 fields (affectsIds, severity, …) added to the site's items
 *   data/*.json               the large catalogs, fetched only when their page opens
 *
 * Rules (from the database READMEs): ids never change; a value without a source stays null + needsCheck and is
 * shown as "to check", never filled in; tags come only from maagarim-v6/existing/tags.v6.json.
 * maagarim-v6/site-overrides.json keeps the site's own WORDING on top (neutral address, one Division name);
 * it never carries amounts, dates, eligibility or tags.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const V6 = path.join(ROOT, 'maagarim-v6');
const PROF = path.join(ROOT, 'professions');
const OUT = path.join(ROOT, 'data');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
// the one transform, shared with the browser (data/supabase-catalogs.js builds the same files from Supabase)
const X = require('../data/catalog-transform.js');
const write = (file, body) => { fs.writeFileSync(file, body); return body.length; };
const writeJs = (file, name, value, note) => write(file, X.jsGlobal(name, value, note));
const writeJson = (file, value) => write(file, X.jsonFile(value)) - 1;

function build() {
  fs.mkdirSync(OUT, {recursive: true});
  const OV = read(path.join(V6, 'site-overrides.json'));
  const TAGS = read(path.join(V6, 'existing/tags.v6.json'));
  const sizes = {};
  // the site's wording overrides, published for the browser rebuild (wording only: never amounts, dates, eligibility or tags)
  sizes['data/site-overrides.v6.json'] = writeJson(path.join(OUT, 'site-overrides.v6.json'), OV);

  /* ---- benefits registry, scholarships, contacts ---- */
  sizes['data/benefits.v6.js'] = writeJs(path.join(OUT, 'benefits.v6.js'), 'TC_V6_BENEFITS', X.benefits(read(path.join(V6, 'existing/benefits.v6.json')), OV, TAGS),
    'maagarim-v6/existing/benefits.v6.json (+ site-overrides wording)');
  sizes['data/scholarships.v6.js'] = writeJs(path.join(OUT, 'scholarships.v6.js'), 'TC_V6_SCHOLARSHIPS', X.scholarships(read(path.join(V6, 'existing/scholarships.v6.json'))),
    'maagarim-v6/existing/scholarships.v6.json');
  sizes['data/contacts.v6.js'] = writeJs(path.join(OUT, 'contacts.v6.js'), 'TC_V6_CONTACTS', X.contacts(read(path.join(V6, 'existing/contacts.v6.json'))),
    'maagarim-v6/existing/contacts.v6.json');

  /* ---- localities.he.js (the q8 list and the locality facts) ---- */
  const locJs = X.localitiesJs(read(path.join(V6, 'existing/localities.v6.json')), OV);
  fs.writeFileSync(path.join(ROOT, 'localities.he.js'), locJs);
  sizes['localities.he.js'] = locJs.length;

  /* ---- updates feed: the site's items and wording, plus the v6 fields ---- */
  const U = X.updatesFeed(read(path.join(ROOT, 'benefits-updates.json')), read(path.join(V6, 'existing/benefits-updates.v6.json')));
  fs.writeFileSync(path.join(ROOT, 'benefits-updates.json'), X.jsonPretty(U));

  /* ---- knowledge base: FAQ, glossary, guides, lone/hesder topics, official links (topic texts stay the site's own) ---- */
  const KBV = read(path.join(V6, 'existing/knowledge-base.v6.json'));
  for (const [file, lang] of [['knowledge-base-full.json', 'he'], ['knowledge-base-full.en.json', 'en']]) {
    const f = path.join(ROOT, file); if (!fs.existsSync(f)) continue;
    fs.writeFileSync(f, X.jsonPretty(X.knowledge(read(f), KBV, lang)));
  }
  require('./build-knowledge.cjs');

  /* ---- military → civilian dictionary (mil-dict.json → mil-data.js) ---- */
  const mil = X.milDict(read(path.join(ROOT, 'mil-dict.json')), read(path.join(V6, 'existing/mil-civil-dictionary.v6.json')), OV);
  fs.writeFileSync(path.join(ROOT, 'mil-dict.json'), X.jsonPretty(mil));
  require('./build-mil.cjs');

  /* ---- large catalogs: fetched only when their page opens ---- */
  const docs = files => files.map(f => read(path.join(V6, 'new', f)));
  for (const [name, files] of Object.entries(X.SMALL)) sizes['data/' + name + '.v6.json'] = writeJson(path.join(OUT, name + '.v6.json'), X.catalog(docs(files)));
  sizes['data/prefwork.v6.json'] = writeJson(path.join(OUT, 'prefwork.v6.json'), X.prefwork(docs(['preferred-work.json'])));
  const EMP = X.employers(docs(X.parts('employers', 5)));
  for (const [k, file] of Object.entries(EMP.districts)) sizes['data/employers-' + k + '.v6.json'] = writeJson(path.join(OUT, 'employers-' + k + '.v6.json'), file);
  sizes['data/employers.v6.json'] = writeJson(path.join(OUT, 'employers.v6.json'), EMP.main);
  sizes['data/programs.v6.json'] = writeJson(path.join(OUT, 'programs.v6.json'), X.programs(docs(X.parts('degrees-programs', 4))));

  /* ---- professions and courses ---- */
  sizes['data/professions.v6.json'] = writeJson(path.join(OUT, 'professions.v6.json'), X.professions(read(path.join(PROF, 'professions.he-en.json'))));
  sizes['data/courses.v6.json'] = writeJson(path.join(OUT, 'courses.v6.json'), X.courses(read(path.join(PROF, 'courses-v6.json'))));

  return sizes;
}

if (require.main === module) {
  const sizes = build();
  let total = 0;
  for (const [f, n] of Object.entries(sizes)) { total += n; console.log(String(Math.round(n / 1024)).padStart(6) + ' KB  ' + f); }
  console.log(String(Math.round(total / 1024)).padStart(6) + ' KB  total');
}
module.exports = {build};

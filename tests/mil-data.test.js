'use strict';
/* Data-integrity tests for mil-dict.json / mil-sensitive.json (§28.4). */
const dict = require('../mil-dict.json');
const sens = require('../mil-sensitive.json');
const Mil = require('../mil-translate.js');

let pass = 0, fail = 0; const fails = [];
function ok(c, n) { if (c) pass++; else { fail++; fails.push(n); } }

// entries: unique id, valid kind, note never 'official'
const ids = {};
// v6 dictionary (maagarim-v6): service tracks and statuses are entries too
const KINDS = { rank: 1, role: 1, course: 1, jargon: 1, award: 1, track: 1, status: 1 };
(dict.entries || []).forEach(e => {
  ok(!ids[e.id], 'unique id ' + e.id); ids[e.id] = 1;
  ok(KINDS[e.kind], 'valid kind ' + e.id);
  ok(e.note !== 'official', 'no official note ' + e.id);
  (e.skills || []).forEach(s => ok(!!dict.skills[s], 'skill exists ' + s + ' in ' + e.id));
  (e.templates || []).forEach(t => ok(!!dict.templates[t], 'template exists ' + t + ' in ' + e.id));
});

// templates: requires ⇒ has _noNumber; no hard-coded digit (placeholders only)
Object.keys(dict.templates).forEach(k => {
  const t = dict.templates[k];
  if ((t.requires || []).length) { ok(t.he_noNumber != null, k + ' has he_noNumber'); ok(t.en_noNumber != null, k + ' has en_noNumber'); }
  ['he', 'en', 'he_noNumber', 'en_noNumber'].forEach(f => { if (t[f]) ok(!/\d/.test(t[f].replace(/\{[^}]*\}/g, '')), k + '.' + f + ' has no fixed number'); });
});

// categories: block/private ⇒ blocksPdf; explain.he short
Object.keys(sens.categories).forEach(c => {
  const cat = sens.categories[c];
  if (cat.severity === 'block' || cat.severity === 'private') ok(cat.blocksPdf === true, c + ' blocksPdf');
  if (cat.explain && cat.explain.he) ok(cat.explain.he.length <= 140, c + ' explain short');
});
// unit_known flags (Lavi's "advise, don't remove")
const uk = sens.categories.unit_known;
ok(uk.autoRemove === false && uk.inAcceptAll === false && uk.redactForAI === false && uk.blocksPdf === false, 'unit_known notice flags');

// allowedTerms / allowedPlaces never also appear as a sensitive term
const allowForms = new Set();
(sens.allowedTerms || []).forEach(a => (a.forms || []).forEach(f => allowForms.add(f)));
((sens.allowedPlaces || {}).israeliCities || []).forEach(f => allowForms.add(f));
(sens.terms || []).forEach(t => (t.forms || []).forEach(f => ok(!allowForms.has(f), 'allowed not sensitive: ' + f)));

// every Hebrew output in the dict is itself clean (running detect on it finds nothing sensitive)
(dict.entries || []).forEach(e => {
  const o = e.out && e.out.he; if (!o) return;
  (o.title || []).concat(Object.values(o.industry || {})).forEach(line => {
    const bad = Mil.detect(line).filter(f => ['block', 'private'].includes(f.severity));
    ok(bad.length === 0, 'dict output clean: ' + e.id + ' :: ' + line + (bad.length ? ' -> ' + bad.map(b => b.cat) : ''));
  });
});

console.log(`\nmil-data: ${pass} passed, ${fail} failed`);
if (fail) { console.log('FAILURES:\n - ' + fails.join('\n - ')); process.exit(1); }

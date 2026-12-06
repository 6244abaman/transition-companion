#!/usr/bin/env node
/* Generate mil-data.js (browser globals) from the JSON source of truth, so the
 * translator works offline through the service-worker cache (same pattern as
 * knowledge-base-data.js). Do not hand-edit mil-data.js; edit the JSON + rerun. */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dict = JSON.parse(fs.readFileSync(path.join(root, 'mil-dict.json'), 'utf8'));
const sens = JSON.parse(fs.readFileSync(path.join(root, 'mil-sensitive.json'), 'utf8'));
const out =
  '/* GENERATED from mil-dict.json + mil-sensitive.json by scripts/build-mil.cjs. Do not edit by hand. */\n' +
  '(function (w) {\n' +
  '  w.MOMENTUM_MIL_DICT = ' + JSON.stringify(dict) + ';\n' +
  '  w.MOMENTUM_MIL_SENSITIVE = ' + JSON.stringify(sens) + ';\n' +
  '  if (w.MomentumMil && w.MomentumMil.loadData) w.MomentumMil.loadData(w.MOMENTUM_MIL_DICT, w.MOMENTUM_MIL_SENSITIVE);\n' +
  '})(typeof window !== "undefined" ? window : globalThis);\n';
fs.writeFileSync(path.join(root, 'mil-data.js'), out);
console.log('Wrote mil-data.js (' + out.length + ' bytes)');

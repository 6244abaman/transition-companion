#!/usr/bin/env node
/* Official-link check (brief P2-25).
 *
 * Collects every https:// link the app shows to people — benefit cards, knowledge base,
 * dated updates, scholarships, contacts and the legal page — and asks each one whether it
 * still answers. Nothing personal is read or sent: only the public links in the source files.
 *
 * Run monthly (or before a release):   node scripts/check-links.cjs
 * Options:  --json      print a machine-readable report
 *           --timeout=N seconds per link (default 15)
 *
 * Many government sites (gov.il, kolzchut) block automated requests with 403 even though
 * they open fine in a browser, so 401/403/429 are reported as "check in a browser" rather
 * than as broken. Exit code 1 only when a link is clearly broken (404/410/5xx/DNS/TLS).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FILES = ['benefits-registry.js', 'data/benefits.v6.js', 'data/scholarships.v6.js', 'data/contacts.v6.js', 'catalogs-v6.js', 'benefits-updates.json', 'knowledge-base-full.json', 'knowledge-base-full.en.json',
  'knowledge-base.js', 'tools-plus.js', 'companion-plus.js', 'support-lines.js', 'path-copy.he.js', 'path-copy.en.js', 'legal.html'];
const args = process.argv.slice(2);
const asJson = args.includes('--json');
const timeoutSec = Number((args.find(a => a.startsWith('--timeout=')) || '').split('=')[1]) || 15;
// app endpoints and placeholders are not "links for people"
const SKIP = [/momentum-proxy\.onrender\.com/, /transition-companion(-review)?\.onrender\.com/, /example\.(com|org)/, /localhost|127\.0\.0\.1/];

function collect() {
  const found = new Map();
  for (const f of FILES) {
    const file = path.join(ROOT, f);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const re = /https:\/\/[^\s'"`<>\\)\]]+[^\s'"`<>\\)\].,;:]/g;
    let m;
    while ((m = re.exec(text))) {
      let url = m[0];
      if (SKIP.some(r => r.test(url))) continue;
      const line = text.slice(0, m.index).split('\n').length;
      if (!found.has(url)) found.set(url, []);
      found.get(url).push(f + ':' + line);
    }
  }
  return found;
}

async function probe(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutSec * 1000);
  const opts = {redirect: 'follow', signal: ctl.signal, headers: {'user-agent': 'Mozilla/5.0 (link check; Momentum)', 'accept-language': 'he,en;q=0.8'}};
  try {
    let res = await fetch(url, Object.assign({method: 'HEAD'}, opts));
    if (res.status === 405 || res.status === 501) res = await fetch(url, Object.assign({method: 'GET'}, opts));
    return {status: res.status, final: res.url};
  } catch (e) {
    return {status: 0, error: (e && (e.cause && e.cause.code || e.name || e.message)) || 'error'};
  } finally { clearTimeout(timer); }
}

function verdict(r) {
  if (r.status >= 200 && r.status < 400) return 'ok';
  if ([401, 403, 429].includes(r.status)) return 'browser';   // bot-blocked; open it by hand
  return 'broken';
}

(async () => {
  const links = [...collect().entries()];
  const results = [];
  let i = 0;
  async function worker() {
    while (i < links.length) {
      const [url, where] = links[i++];
      const r = await probe(url);
      results.push(Object.assign({url, where, verdict: verdict(r)}, r));
    }
  }
  await Promise.all(Array.from({length: 6}, worker));
  results.sort((a, b) => a.verdict.localeCompare(b.verdict) || a.url.localeCompare(b.url));
  if (asJson) { process.stdout.write(JSON.stringify({checked: new Date().toISOString(), results}, null, 2) + '\n'); }
  else {
    const by = v => results.filter(r => r.verdict === v);
    console.log('Checked ' + results.length + ' links — ok ' + by('ok').length + ', check in a browser ' + by('browser').length + ', broken ' + by('broken').length);
    for (const r of by('broken')) console.log('BROKEN  ' + (r.status || r.error) + '  ' + r.url + '\n        used in ' + r.where.join(', '));
    for (const r of by('browser')) console.log('BROWSER ' + r.status + '  ' + r.url);
  }
  process.exitCode = results.some(r => r.verdict === 'broken') ? 1 : 0;
})();

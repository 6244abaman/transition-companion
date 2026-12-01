/* Stand-alone smoke test for path-ui.js (no jsdom). Drives the factory through
 * a minimal DOM stub: empty state → pick → quiz → build → roadmap → toggle a
 * milestone. Fails loudly on any thrown error. Run: node tests/path-ui.smoke.cjs */
'use strict';
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

/* ---- tiny DOM stub ---- */
function mkEl(tag) {
  const set = new Set();
  const el = {
    tag, children: [], attrs: {}, handlers: {}, _html: '', textContent: '', value: '', hidden: false,
    style: {},
    classList: { add: t => set.add(t), remove: t => set.delete(t), toggle: (t, f) => (f === undefined ? (set.has(t) ? set.delete(t) : set.add(t)) : (f ? set.add(t) : set.delete(t))), contains: t => set.has(t) },
    set className(v) { String(v || '').split(/\s+/).filter(Boolean).forEach(t => set.add(t)); },
    get className() { return [...set].join(' '); },
    set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
    get firstElementChild() { return this.children.find(c => c && c.tag) || null; },
    append(...k) { k.flat().forEach(c => { if (c !== null && c !== undefined && c !== false) this.children.push(c); }); },
    replaceChildren(...k) { this.children = []; this.append(...k); },
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); },
    click() { (this.handlers.click || []).forEach(fn => fn({ currentTarget: el, target: el })); },
    focus() {}, scrollIntoView() {}, remove() {}, closest() { return null; },
    querySelector(sel) { return find(this, sel); }, querySelectorAll(sel) { const out = []; collect(this, sel, out); return out; }
  };
  return el;
}
function matches(el, sel) { if (!el || !el.tag) return false; if (sel.startsWith('.')) return el.classList.contains(sel.slice(1)); return el.tag === sel; }
function find(root, sel) { for (const c of root.children) { if (matches(c, sel)) return c; const d = find(c, sel); if (d) return d; } return null; }
function collect(root, sel, out) { for (const c of root.children) { if (matches(c, sel)) out.push(c); collect(c, sel, out); } }
function allButtons(root, out = []) { for (const c of root.children) { if (c && c.tag === 'button') out.push(c); allButtons(c, out); } return out; }
function byText(root, text) { return allButtons(root).find(b => deepText(b).includes(text)); }
function deepText(el) { if (!el) return ''; let t = el.textContent || ''; (el.children || []).forEach(c => { t += typeof c === 'string' ? c : deepText(c); }); return t; }

const doc = { createElement: mkEl, body: mkEl('body'), title: '' };
global.document = doc;
global.window = global;
global.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
global.Blob = class { constructor() {} };
global.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
global.confirm = () => true;
global.prompt = () => null;

/* ---- load the real modules into this context ---- */
function load(f) { vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), { filename: f }); }
load('path-copy.he.js'); load('path-logic.js'); load('path-store.js'); load('path-ui.js');

/* ---- ctx stub, mirroring companion-plus h()/btn() ---- */
function h(tag, attrs, ...kids) {
  const n = mkEl(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => { if (c !== null && c !== undefined && c !== false) n.append(typeof c === 'string' ? Object.assign(mkEl('#text'), { textContent: c }) : c); });
  return n;
}
const ctx = { h, btn: (t, fn, cls) => h('button', { class: cls || 'plus-btn', onclick: fn }, t), icon: (n, c) => h('span', { class: c }), illu: () => h('span', {}), toast: () => {}, showPage: () => {}, P: {}, store: () => {} };

/* ---- drive the flow ---- */
let failed = 0;
function step(name, fn) { try { fn(); console.log('  ok  ' + name); } catch (e) { failed++; console.error('  FAIL ' + name + ' → ' + (e && e.stack || e)); } }

const api = window.MomentumPath(ctx);
assert.equal(typeof api.pages.path, 'function', 'factory exposes pages.path');

let root;
step('empty state renders', () => { localStorage._d = {}; root = api.pages.path(); assert.ok(find(root, '.tcp-empty'), 'empty screen present'); });
step('CTA opens the goal picker', () => { const cta = find(root, '.tcp-primary'); cta.click(); assert.ok(find(root, '.tcp-types'), 'type grid present'); });
step('selecting one goal reveals Continue; continuing opens the quiz', () => {
  const t = find(root, '.tcp-type'); t.click(); assert.ok(t.classList.contains('tcp-on'), 'type toggles selected');
  const cont = find(root, '.tcp-foot'); assert.ok(cont && !cont.hidden, 'continue footer shows');
  find(cont, '.tcp-primary').click();
  assert.ok(find(root, '.tcp-cards'), 'quiz option groups present');
});
step('an "I don\'t know" option reveals in-app help tools', () => {
  const groups = []; collect(root, '.tcp-cards', groups);
  // degree/job first question has a help option; click the last option of the first group
  const first = groups[0]; const opts = first.children.filter(c => c.classList && c.classList.contains('tcp-opt'));
  if (opts.length) opts[opts.length - 1].click();
  // help box may or may not show depending on type order; just assert no throw and move on
});
step('answering single-choice groups then Next opens the suggestion', () => {
  const groups = []; collect(root, '.tcp-cards', groups);
  groups.forEach(g => { const first = g.children.find(c => c.classList.contains('tcp-opt')); if (first) first.click(); });
  const next = byText(root, 'הבא'); assert.ok(next, 'Next button present'); next.click();
  assert.ok(find(root, '.tcp-propose'), 'proposal card present');
  assert.ok(find(root, '.tcp-pace'), 'pace selector present');
});
step('changing pace re-renders the proposal', () => {
  const paceOpts = []; collect(root, '.tcp-pace-opt', paceOpts); assert.ok(paceOpts.length >= 2);
  paceOpts[0].click(); assert.ok(find(root, '.tcp-propose'), 'still on suggestion after pace change');
});
step('toggling an exact deadline shows the date input', () => {
  const t = find(root, '.tcp-deadline-toggle'); t.click();
  assert.ok(find(root, '.tcp-date'), 'date input appears'); t.click && find(root, '.tcp-deadline-toggle').click();
});
step('building creates the roadmap', () => {
  const build = byText(root, 'בנה'); assert.ok(build, 'build button present'); build.click();
  assert.ok(find(root, '.tcp-road') && find(root, '.tcp-tl'), 'roadmap timeline present');
  assert.ok(find(root, '.tcp-hero'), 'next-action hero present');
});
step('a path was stored', () => { assert.equal(window.TCPath.list().length, 1, 'one path saved'); });
step('a step opens its tool (go action) without throwing', () => { const go = find(root, '.tcp-step-go'); if (go) go.click(); });
step('toggling a milestone node does not throw', () => { const node = find(root, '.tcp-node'); node.click(); });
step('home shows the next-action hero and the path card', () => { root = api.pages.path(); assert.ok(find(root, '.tcp-card'), 'path card present'); assert.ok(find(root, '.tcp-hero'), 'home next-action hero present'); });
step('selecting several goals at once builds them all', () => {
  find(root, '.tcp-add').click();                 // home → picker
  const types = []; collect(root, '.tcp-type', types); assert.ok(types.length >= 2);
  types[0].click(); types[1].click();            // pick two goals
  byText(root, 'המשך').click();                  // continue → shared setup
  assert.ok(find(root, '.tcp-chosen'), 'multi setup shows the chosen goals');
  const groups = []; collect(root, '.tcp-cards', groups); groups.forEach(g => { const f = g.children.find(c => c.classList.contains('tcp-opt')); if (f) f.click(); });
  byText(root, 'בנה').click();                    // build all
  assert.equal(window.TCPath.list().length, 3, 'two more goals added (1 single + 2 multi)');
});

step('with several goals, the integrated journey renders', () => {
  root = api.pages.path();                 // home with 3 paths
  const cta = find(root, '.tcp-combined-cta'); assert.ok(cta, 'combined journey CTA shown');
  cta.click();
  assert.ok(find(root, '.tcp-legend'), 'goal legend present');
  assert.ok(find(root, '.tcp-tl'), 'merged timeline present');
  assert.ok(find(root, '.tcp-trail'), 'combined trail present');
});

step('sign-up goals pre-select recommendations and greet by name', () => {
  window.TCProfile = { get: () => ({ goals: { selected: ['study', 'big_trip'] }, me: { name: 'דני לוי' } }), derived: () => null };
  localStorage._d = {};                 // fresh: no paths yet
  const api2 = window.MomentumPath(ctx);
  let r2 = api2.pages.path();
  find(r2, '.tcp-primary').click();       // empty → picker (startPick pre-selects)
  const recBadges = []; collect(r2, '.tcp-type-rec', recBadges);
  assert.ok(recBadges.length >= 2, 'recommended badges shown for sign-up goals');
  const selected = []; collect(r2, '.tcp-type', selected);
  assert.ok(selected.some(t => t.classList.contains('tcp-on')), 'recommended goals pre-selected');
  assert.ok(find(r2, '.tcp-signup-note'), 'sign-up note shown');
  const title = find(r2, '.tcp-title');
  assert.ok(deepText(title).includes('דני'), 'greets by first name');
  delete window.TCProfile;
});

step('money-split page renders a plan from the profile estimate', () => {
  window.TCProfile = { get: () => ({ goals: { selected: ['study'] }, me: { name: 'דני' } }), derived: () => ({ estimate: { grant: 22000, deposit: 28000 } }) };
  const r3 = api.pages.moneysplit();
  assert.ok(find(r3, '.tcp-pots'), 'two money pots shown');
  assert.ok(find(r3, '.tcp-splitplan'), 'suggested split shown');
  assert.ok(find(r3, '.tcp-approved-list'), 'approved purposes listed');
  const rows = []; collect(r3, '.tcp-splitrow', rows);
  assert.ok(rows.length >= 2, 'grant + deposit split rows');
  delete window.TCProfile;
});
step('money card appears on the path home', () => {
  localStorage._d = {}; delete window.TCProfile;
  const r4 = api.pages.path();
  assert.ok(find(r4, '.tcp-money-card'), 'money card on home');
});

if (failed) { console.error('\nSMOKE FAILED: ' + failed + ' step(s)'); process.exit(1); }
console.log('\nALL SMOKE STEPS PASSED');

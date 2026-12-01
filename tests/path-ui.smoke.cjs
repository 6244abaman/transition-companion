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
step('empty state renders', () => { localStorage._d = {}; root = api.pages.path(); assert.ok(find(root, '.pa-empty'), 'empty screen present'); });
step('CTA opens the goal picker', () => { const cta = byText(root, 'מסלול') || find(root, '.pa-primary'); cta.click(); assert.ok(find(root, '.pa-types'), 'type grid present'); });
step('choosing a type opens the quiz', () => { const t = find(root, '.pa-type'); t.click(); assert.ok(find(root, '.pa-date'), 'date input present'); assert.ok(find(root, '.pa-cards'), 'option groups present'); });
step('filling the quiz and building creates a roadmap', () => {
  const date = find(root, '.pa-date'); date.value = '2027-06-01'; (date.handlers.change || []).forEach(fn => fn({}));
  // pick the first option in every single-choice group (covers obstacle + situation Qs)
  collect(root, '.pa-opt', []); const opts = []; collect(root, '.pa-opt', opts);
  // choose one option per group: click the first opt of each .pa-cards group
  const groups = []; collect(root, '.pa-cards', groups);
  groups.forEach(g => { const first = g.children.find(c => c.classList.contains('pa-opt')); if (first) first.click(); });
  const build = byText(root, 'בנה'); assert.ok(build, 'build button present'); build.click();
  assert.ok(find(root, '.pa-road') || find(root, '.pa-tl'), 'roadmap timeline present');
});
step('a path was stored', () => { assert.equal(window.TCPath.list().length, 1, 'one path saved'); });
step('toggling a milestone node does not throw', () => { const node = find(root, '.pa-node'); node.click(); });
step('home list renders the saved path', () => { root = api.pages.path(); assert.ok(find(root, '.pa-card'), 'path card present'); });

if (failed) { console.error('\nSMOKE FAILED: ' + failed + ' step(s)'); process.exit(1); }
console.log('\nALL SMOKE STEPS PASSED');

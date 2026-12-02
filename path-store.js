/* path-store.js — local, device-only store for "המסלול שלי".
 * One key (tc-path-v1). No server, no accounts. UMD for Node tests. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TCPath = api;
})(typeof window === 'undefined' ? globalThis : window, function (root) {
  'use strict';
  var KEY = 'tc-path-v1';
  var LIMIT = 20;

  function ls() { try { return root.TCStore ? root.TCStore.ls : (root.localStorage || null); } catch (_) { return null; } }
  function nowISO() { return new Date().toISOString(); }
  function uid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'path-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }
  function readRaw() {
    try { var v = ls() && ls().getItem(KEY); var o = v ? JSON.parse(v) : null; return (o && Array.isArray(o.paths)) ? o : { paths: [] }; }
    catch (_) { return { paths: [] }; }
  }
  function writeRaw(o) { try { var l = ls(); if (l) l.setItem(KEY, JSON.stringify(o)); } catch (_) {} return o; }

  function list() { return readRaw().paths.slice(); }
  function get(id) { return readRaw().paths.filter(function (p) { return p.id === id; })[0] || null; }

  function create(path) {
    var o = readRaw();
    var rec = Object.assign({}, path, { id: uid(), createdAt: nowISO(), updatedAt: nowISO(), status: 'active' });
    o.paths.unshift(rec);
    if (o.paths.length > LIMIT) o.paths = o.paths.slice(0, LIMIT);
    writeRaw(o);
    return rec;
  }

  function update(id, patch) {
    var o = readRaw(), hit = null;
    o.paths = o.paths.map(function (p) { if (p.id !== id) return p; hit = Object.assign({}, p, patch, { updatedAt: nowISO() }); return hit; });
    writeRaw(o);
    return hit;
  }

  function setMilestoneDone(id, key, done) {
    var p = get(id); if (!p) return null;
    var ms = (p.milestones || []).map(function (m) { return m.key === key ? Object.assign({}, m, { done: !!done, doneAt: done ? nowISO() : '' }) : m; });
    return update(id, { milestones: ms });
  }

  function remove(id) { var o = readRaw(); o.paths = o.paths.filter(function (p) { return p.id !== id; }); writeRaw(o); return true; }

  return { KEY: KEY, list: list, get: get, create: create, update: update, setMilestoneDone: setMilestoneDone, remove: remove };
});

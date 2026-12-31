/* Momentum — one motion layer for every tool page (6 Dec 2026).
   Owner: "budgets, comparisons, lists — make it beautiful, with effects and animation, next level".
   Instead of touching each of 60 tools, this watches the tool pages and gives them the same three moves:
   1. Cards and sections rise in, a few at a time, as they come into view.
   2. Big money figures count up from zero the first time they are seen.
   3. Progress and share bars grow from zero the first time they are seen.
   Nothing changes data or layout; everything is skipped when the person asked for less motion. */
(function () {
  'use strict';
  const D = document, W = window;
  if (!('IntersectionObserver' in W) || !('MutationObserver' in W)) return;
  const reduce = () => D.documentElement.getAttribute('data-motion') === 'reduce' || (W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ROOTS = ['plusPage', 'companionHomeHub'];
  // cards that may rise in; screens with their own entrance (questions) are left alone
  const REVEAL = '.plus-card, .bud2-card, .cmp-card, .v6-card, .pfx-metric, .pfx-player, .cmp-steps, .cmp-place, .cmp-basis, .tx-card, .mp-sec';
  const BARS = '.pfx-fill, .bud2-flow-out, .bud2-share-fill, .bud2-goal-fill, .tx-bar-fill, .cmp-bar-fill, [class$="-fill"]';
  const MONEY = /^([+\-−]?\s*₪?\s*)(\d{1,3}(?:,\d{3})+|\d{3,})(\s*₪?)$/;
  const done = new WeakSet();
  let batch = 0, batchT = 0;
  const io = new IntersectionObserver(entries => {
    const now = performance.now(); if (now - batchT > 120) batch = 0; batchT = now;
    entries.forEach(en => {
      if (!en.isIntersecting) return; const el = en.target; io.unobserve(el);
      if (el.classList.contains('mv-pre')) { el.style.setProperty('--mv-d', Math.min(batch++, 6) * 70 + 'ms'); requestAnimationFrame(() => el.classList.add('mv-on')); }
      if (el.classList.contains('mv-bar')) el.classList.add('mv-grow');
      if (el.dataset.mvCount) countUp(el);
    });
  }, {rootMargin: '0px 0px -6% 0px', threshold: 0.08});
  function countUp(el) {
    const m = (el.textContent || '').trim().match(MONEY); delete el.dataset.mvCount; if (!m) return;
    const to = Number(m[2].replace(/,/g, '')), pre = m[1], post = m[3], fmt = n => pre + n.toLocaleString('en-US') + post, t0 = performance.now(), dur = 900;
    let last = '';
    const tick = now => { if (!el.isConnected) return; const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      // the page may have changed the number meanwhile (or animates it itself): then stop and leave its text. Without the
      // second check a screen's own count-up and this one wrote the same figure and the total stuck at a part of itself (6 Dec 2026)
      if (el.dataset.mvTo !== String(to) || el.textContent !== last) return; el.textContent = last = fmt(Math.round(to * e)); if (k < 1) requestAnimationFrame(tick); };
    el.dataset.mvTo = String(to); el.textContent = last = fmt(0); requestAnimationFrame(tick);
  }
  // list cards get a coloured initial, so a long list reads as distinct places, not one block of text (not motion: always on)
  const AV = ['#2F8A62', '#3D7BE0', '#D9822B', '#7A5AC8', '#C2507F', '#2E8F8F'];
  function avatars(root) {
    root.querySelectorAll('.v6-card > .bn-top').forEach(top => {
      if (top.querySelector('.mv-av')) return; const t = top.querySelector('.bn-title'); if (!t) return;
      const txt = (t.textContent || '').replace(/^[^\p{L}\p{N}]+/u, ''), ch = txt.charAt(0); if (!ch) return;
      let hs = 0; for (const c of txt) hs = (hs * 31 + c.charCodeAt(0)) >>> 0;
      const av = D.createElement('span'); av.className = 'mv-av'; av.setAttribute('aria-hidden', 'true'); av.style.setProperty('--c', AV[hs % AV.length]); av.textContent = ch;
      top.prepend(av); top.classList.add('has-av');
    });
    const pg = (D.getElementById('plusPage') || {dataset: {}}).dataset.page || '';
    if (['volunteering', 'courses', 'scholarships', 'mentoring', 'employers', 'prefwork', 'entrepreneurship', 'milrecog', 'degrees'].indexOf(pg) >= 0) root.querySelectorAll('.xp-row').forEach(row => {
      if (row.querySelector('.mv-av')) return; const t = row.querySelector('.xp-title'); if (!t) return;
      const txt = (t.textContent || '').replace(/^[^\p{L}\p{N}]+/u, ''), ch = txt.charAt(0); if (!ch) return;
      let hs = 0; for (const c of txt) hs = (hs * 31 + c.charCodeAt(0)) >>> 0;
      const av = D.createElement('span'); av.className = 'mv-av'; av.setAttribute('aria-hidden', 'true'); av.style.setProperty('--c', AV[hs % AV.length]); av.textContent = ch;
      row.prepend(av); row.classList.add('has-av');
    });
  }
  function scan(root) {
    if (!root) return; avatars(root);
    if (reduce()) return;
    root.querySelectorAll(REVEAL).forEach(el => { if (done.has(el)) return; done.add(el); el.classList.add('mv-pre'); io.observe(el); });
    root.querySelectorAll(BARS).forEach(el => { if (done.has(el) || el.tagName === 'INPUT') return; done.add(el); el.classList.add('mv-bar'); io.observe(el); });
    // big figures: a leaf whose text is a money number and whose type is large; the budget counts its own
    root.querySelectorAll('strong, b, span, p, div').forEach(el => {
      if (done.has(el) || el.children.length || el.closest('.bud2, .rs-total, [data-own-count], input, textarea, [contenteditable]')) return;
      const t = (el.textContent || '').trim(); if (t.length > 14 || !MONEY.test(t)) return;
      done.add(el); const fs = parseFloat(getComputedStyle(el).fontSize) || 0; if (fs < 26) return;
      el.dataset.mvCount = '1'; io.observe(el);
    });
  }
  let pending = false;
  const later = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; ROOTS.forEach(id => scan(D.getElementById(id))); }); };
  const mo = new MutationObserver(later);
  const start = () => { ROOTS.forEach(id => { const r = D.getElementById(id); if (r) mo.observe(r, {childList: true, subtree: true}); }); later(); };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
  W.MomentumMotion = {scan};
})();

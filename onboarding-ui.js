/*
 * onboarding-ui.js — window.MomentumOnboarding(ctx): the sign-up questionnaire
 * screens (build-spec §5, §12). Same factory pattern as MomentumTools; returns
 * { pages: { onboarding }, heads }. Registered last in companion-plus's factory
 * list (E3) so it overrides the old wizard's PAGES.onboarding.
 *
 * Lavi's correction: NO summary screen. "סיימתי" on the last question sets the
 * profile to done and opens the normal Home screen (already adapted).
 *
 * Guarded: if the data modules are missing it returns no page, and the old
 * wizard stays. One screen per visible question; branches render inline and do
 * not change the "question N of M" counter.
 */
window.MomentumOnboarding = function (ctx) {
  'use strict';
  var h = ctx.h, btn = ctx.btn, icon = ctx.icon, tr = ctx.tr;
  var CopyHe = window.TCOnboardingCopy, CopyEn = window.TCOnboardingCopyEn, Logic = window.TCOnboardingLogic, Prof = window.TCProfile;
  if (!CopyHe || !Logic || !Prof) return {}; // guard: fall back to the old wizard
  // the same questionnaire in both languages — Hebrew is the source, English mirrors it
  function isHe() { try { return ctx.he ? !!ctx.he() : document.documentElement.lang !== 'en'; } catch (e) { return true; } }
  var Copy = CopyHe;
  function pickCopy() { Copy = (!isHe() && CopyEn) ? CopyEn : CopyHe; return Copy; }
  function U(key, vars) { var t = (Copy.ui && Copy.ui[key]) || (CopyHe.ui && CopyHe.ui[key]) || ''; Object.keys(vars || {}).forEach(function (k) { t = t.split('{' + k + '}').join(vars[k]); }); return t; }

  // keep the single source of truth in step with companion-plus's live P
  try { Prof.attachLegacy(ctx.P, ctx.store); } catch (e) {}

  function goHome() { try { if (window.MomentumPlus && window.MomentumPlus.goHome) return window.MomentumPlus.goHome(); } catch (e) {} var b = document.querySelector('[data-nav="home"]'); if (b) b.click(); }
  function refreshHome() { try { if (window.MomentumPlus && window.MomentumPlus.renderHome) window.MomentumPlus.renderHome(); } catch (e) {} }
  function reduceMotion() { try { return document.documentElement.getAttribute('data-motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  // Icons: Lucide (https://lucide.dev, ISC licence) — the shapes copied from lucide/icons, drawn inline (no package needed offline)
  var LC = {
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'compass': '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    'graduation-cap': '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    'route': '<path d="M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="5" r="3"/>',
    'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    'list': '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    'flag': '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    'sparkles': '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    'award': '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" /><circle cx="12" cy="8" r="6" />',
    'signpost': '<path d="M12 13v8" /><path d="M12 3v3" /><path d="M2.354 10.354a1.207 1.207 0 0 1 0-1.708l2.06-2.06A2 2 0 0 1 5.828 6h12.344a2 2 0 0 1 1.414.586l2.06 2.06a1.207 1.207 0 0 1 0 1.708l-2.06 2.06a2 2 0 0 1-1.414.586H5.828a2 2 0 0 1-1.414-.586z" />',
    'handshake': '<path d="m11 17 2 2a1 1 0 1 0 3-3" /><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" /><path d="m21 3 1 11h-2" /><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" /><path d="M3 4h8" />',
    'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />',
    'sunrise': '<path d="M12 2v8" /><path d="m4.93 10.93 1.41 1.41" /><path d="M2 18h2" /><path d="M20 18h2" /><path d="m19.07 10.93-1.41 1.41" /><path d="M22 22H2" /><path d="m8 6 4-4 4 4" /><path d="M16 18a4 4 0 0 0-8 0" />',
    'calendar-days': '<path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" /><path d="M8 14h.01" /><path d="M12 14h.01" /><path d="M16 14h.01" /><path d="M8 18h.01" /><path d="M12 18h.01" /><path d="M16 18h.01" />',
    'plane': '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />',
    'heart': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />',
    'trophy': '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2" /><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2" /><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3" /><path d="M4 22h16" /><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" /><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3" />',
  };

  // ---------- the ticket world (owner, 3 Dec 2026) ----------
  // guilloché: interlaced closed curves worked out by a formula, like the security print on banknotes and certificates
  function rose(cx, cy, R, A, m, K, n) {
    var d = ''; n = n || 180;
    for (var k = 0; k < K; k++) { var ph = k * 2 * Math.PI / K; for (var i = 0; i <= n; i++) { var t = i / n * 2 * Math.PI, r = R + A * Math.sin(m * t + ph) + A * .42 * Math.sin((m + 3) * t - 2 * ph); d += (i ? 'L' : 'M') + (cx + r * Math.cos(t)).toFixed(1) + ' ' + (cy + r * Math.sin(t)).toFixed(1); } }
    return d;
  }
  function svgEl(cls, html) { var s = document.createElement('span'); s.className = cls; s.setAttribute('aria-hidden', 'true'); s.innerHTML = html; return s; }
  var STUB_ROSE = null;
  function stubRose() { if (!STUB_ROSE) STUB_ROSE = rose(30, 36, 20, 4.2, 7, 7, 150); return svgEl('obt-gl', '<svg viewBox="0 0 60 72" preserveAspectRatio="xMidYMid slice"><path d="' + STUB_ROSE + '"/></svg>'); }
  // the stub of a ticket-shaped button: "4 of 12", or "12 questions at most"
  // the button's words go in their own cell, so the ticket grid can centre them beside the stub
  function ticketize(b, big, small) {
    var label = h('span', { class: 'ob-tk-label' });
    Array.prototype.slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3) label.append(n); });
    b.insertBefore(label, b.firstChild);
    b.append(ticketStub(big, small));
    return b;
  }
  function ticketStub(big, small) { return h('span', { class: 'ob-tk-stub', 'aria-hidden': 'true' }, h('b', {}, String(big)), h('small', {}, small)); }
  function lc(name, cls) {
    var s = document.createElement('span');
    s.className = 'ob-ic' + (cls ? ' ' + cls : ''); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' + (LC[name] || '') + '</svg>';
    return s;
  }
  function gword(addr) { return addr; } // me.address drives m/f/n elsewhere; labels here are neutral (§5.0)

  // ---------- state ----------
  var container = null;   // the page body we own
  var curId = null;       // current question id, or '__intro__' / '__details__'
  var draft = {};         // working values for the current screen
  var errCode = '';

  function profile() { return Prof.get(); }

  // ---------- entry ----------
  var editingOne = false;   // true while one answer is being changed from "My details"
  // a short run of only the questions that are missing (owner, 3 Dec 2026: "complete what is missing" on the benefits
  // must open exactly those questions), then back to where the person came from
  var askQueue = null, askBack = null;
  function render() {
    pickCopy();
    container = h('div', { class: 'ob-root ob-tix', dir: isHe() ? 'rtl' : 'ltr', lang: isHe() ? 'he' : 'en' });
    // while typing (keyboard up), the "next" bar stops floating over the screen — it never covers
    // the suggestions, the locality list or the goals text; it waits at the end of the question
    var isTypingField = function (t) { return t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|email|tel|number)$/i.test(t.type || 'text'))); };
    container.addEventListener('focusin', function (e) { if (isTypingField(e.target)) container.classList.add('ob-typing'); });
    container.addEventListener('focusout', function (e) { if (isTypingField(e.target)) setTimeout(function () { if (!isTypingField(document.activeElement)) container.classList.remove('ob-typing'); }, 150); });
    var st = profile().onboarding.status;
    var resume = ''; try { resume = sessionStorage.getItem('mp-ob-cur') || ''; } catch (e) {}
    if (askQueue && askQueue.length) { curId = askQueue.shift(); editingOne = true; paint(); return container; }
    if (st === 'done') curId = '__details__';
    else if (st === 'not_started') curId = '__intro__';
    else if (resume && (resume.charAt(0) !== 'q' || Logic.visibleQuestions(profile()).indexOf(resume) >= 0)) curId = resume; // same screen after a refresh or a language switch
    else curId = firstUnanswered();
    paint();
    return container;
  }

  function firstUnanswered() {
    var p = profile(), vis = Logic.visibleQuestions(p);
    var last = p.onboarding && p.onboarding.step, li = last ? vis.indexOf(last) : -1;
    if (li >= 0 && li < vis.length - 1) return vis[li + 1];       // the question after the last one passed (even if a field there was left empty)
    for (var i = 0; i < vis.length; i++) { if (!answered(vis[i], p)) return vis[i]; }
    return vis[0];
  }
  function answered(id, p) {
    switch (id) {
      case 'q1': return !!p.me.address;
      case 'q2': return !!p.service.status;
      case 'q3': return !!p.service.type;
      case 'q4': return !!p.service.certificate;
      case 'q5': return !!p.reserve.status;
      case 'q6': return (p.now.status || []).length > 0 || !!p.now.updatedAt;
      case 'q7': return !!(p.education.bagrut || p.education.psychometric || p.education.prior);
      case 'q8': return !!(p.home.locality || p.home.region);
      case 'q9': return !!p.living.type;
      case 'q10': return anyGroup(p) || !!p.groups.none || !!p.groups.undisclosed;
      case 'q11': return (p.needs.selected || []).length > 0;
      case 'q12': return (p.goals.selected || []).length > 0 || !!p.goals.setAt;
    }
    return false;
  }
  function anyGroup(p) { return ['lone', 'oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan'].some(function (k) { return p.groups[k]; }); }

  // ---------- paint ----------
  // radio groups behave like radio groups for the keyboard (brief P2-17): one tab stop per group
  // (the chosen option, or the first), arrow keys move and choose
  function rove(root) {
    try {
      Array.prototype.forEach.call(root.querySelectorAll('[role="radiogroup"]'), function (grp) {
        var items = Array.prototype.filter.call(grp.children, function (x) { return x.getAttribute('role') === 'radio'; });
        if (!items.length) return;
        var on = items.filter(function (x) { return x.getAttribute('aria-checked') === 'true'; })[0] || items[0];
        items.forEach(function (x) { x.tabIndex = x === on ? 0 : -1; });
        if (grp.dataset.rove) return;
        grp.dataset.rove = '1';
        grp.addEventListener('keydown', function (e) {
          var keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
          if (keys.indexOf(e.key) < 0) return;
          var list = Array.prototype.filter.call(grp.children, function (x) { return x.getAttribute('role') === 'radio'; });
          var i = list.indexOf(document.activeElement); if (i < 0) return;
          e.preventDefault();
          var rtl = (document.documentElement.dir || 'rtl') === 'rtl';
          var fwd = e.key === 'ArrowDown' || (e.key === 'ArrowLeft' && rtl) || (e.key === 'ArrowRight' && !rtl);
          var n = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (i + (fwd ? 1 : -1) + list.length) % list.length;
          list[n].click();
          var again = Array.prototype.filter.call(grp.children, function (x) { return x.getAttribute('role') === 'radio'; });
          again.forEach(function (x, k) { x.tabIndex = k === n ? 0 : -1; });
          try { again[n].focus(); } catch (_) {}
        });
        grp.addEventListener('click', function () { setTimeout(function () { rove(grp.parentNode || root); }, 0); });
      });
    } catch (_) {}
  }
  function paint() {
    if (!container) return;
    errCode = '';
    // remember the screen for a refresh / language switch; finished screens are not resumed
    try { if (curId && /^(q\d+|__about__|__door__|__tree__)$/.test(curId) && profile().onboarding.status !== 'done') sessionStorage.setItem('mp-ob-cur', curId); else sessionStorage.removeItem('mp-ob-cur'); } catch (e) {}
    try { document.title = /^q\d+$/.test(curId || '') ? document.title : (isHe() ? 'מומנטום' : 'Momentum'); } catch (e) {} // P1-8: no "question 12 of 12" title after the questions
    container.replaceChildren();
    // owner (3 Dec 2026): the very first screen keeps its own look (the soldier); the ticket world starts after it
    container.classList.toggle('ob-tix', curId !== '__intro__');
    var special = { __intro__: introScreen, __details__: typeof detailsScreen === 'function' ? detailsScreen : null, __choice__: choiceScreen, __tree__: treeScreen, __goals__: goalsScreen, __about__: aboutScreen, __door__: doorScreen }; // the sign-up ends with "these are your goals"
    if (special[curId]) { container.append(special[curId]()); resetScroll(); return; }
    container.append(questionScreen(curId));
    rove(container);
    try { window.MomentumStats && window.MomentumStats.track('signup', curId, { once: true }); } catch (e) {} 
    // focus the title for screen readers
    // focus the title for screen readers without letting the browser pick its own scroll target,
    // then start the new question cleanly at the top (the page or the scrolling sheet)
    try { var t = container.querySelector('.ob-title'); if (t) t.focus({ preventScroll: true }); } catch (e) {}
    resetScroll();
  }
  // owner (3 Dec 2026, bug): after "next" the new screen opened half-way down, where the last one was scrolled to.
  // Every screen now starts at the top, whichever element scrolls (the page, the sheet or an ancestor), and again
  // after layout settles (fonts, the money slot), so nothing above the fold is missed.
  function resetScroll() {
    var top = function () {
      try {
        var pg = document.getElementById('plusPage');
        [pg, document.scrollingElement, document.documentElement, document.body].forEach(function (el) { if (el && el.scrollTop) el.scrollTop = 0; });
        for (var a = container && container.parentElement; a; a = a.parentElement) if (a.scrollTop) a.scrollTop = 0;
        if (window.scrollY) window.scrollTo(0, 0);
      } catch (e) {}
    };
    top();
    try { requestAnimationFrame(function () { top(); setTimeout(top, 80); }); } catch (e) { setTimeout(top, 0); }
  }

  // The welcome mark: Momentum's horizon — a sunrise over two ridges, drawn the
  // way the splash does (stroke reveal, spline ease). This is the one bold
  // moment; everything after it stays quiet.
  function heroMark() {
    var wrap = h('div', { class: 'ob-hero-mark', 'aria-hidden': 'true' });
    wrap.innerHTML =
      '<svg viewBox="0 0 132 108" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="obSun" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#FFC36B"/><stop offset="1" stop-color="#FF7A4D"/></linearGradient>' +
      '<radialGradient id="obGlow"><stop offset="0" stop-color="#FFC36B" stop-opacity=".5"/>' +
      '<stop offset="1" stop-color="#FFC36B" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="obClip"><rect x="0" y="0" width="132" height="78"/></clipPath>' +
      '</defs>' +
      '<circle class="ob-sun-glow" cx="66" cy="66" r="40" fill="url(#obGlow)"/>' +
      '<g clip-path="url(#obClip)"><circle class="ob-sun" cx="66" cy="70" r="15" fill="url(#obSun)"/></g>' +
      '<path class="ob-peak ob-peak-back" d="M4 78 46 36l20 22 20-16 42 36z" fill="currentColor" opacity=".28"/>' +
      '<path class="ob-peak ob-peak-front" d="M18 78 54 44l16 17 15-12 29 29z" fill="currentColor" opacity=".9"/>' +
      '<path class="ob-horizon" d="M8 80c30-8 86-8 116 0" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
      '</svg>';
    return wrap;
  }

  // EN / עב right from the first screen (brief P1-11): progress is saved on the device, so the other
  // language continues at the same question
  function langSwitch() {
    var toEn = isHe();
    var a = h('a', { class: 'ob-lang', href: toEn ? './index.html?lang=en&resume=onboarding' : './indexH.html?resume=onboarding', lang: toEn ? 'en' : 'he', 'aria-label': toEn ? 'English' : 'עברית' }, toEn ? 'EN' : 'עב');
    // bug #13 (2 Dec 2026): keep what was typed and come back to the same question in the other language
    a.addEventListener('click', function () {
      try { var p0 = profile(); p0._today = draft._today || todayISO();
        if (curId && curId.charAt(0) === 'q') { if (!Logic.validate(curId, draft, p0)) commitSilent(curId); else if (curId === 'q1' && draft.name) Prof.set('me.name', String(draft.name).trim().slice(0, 30)); }
        if (curId) sessionStorage.setItem('mp-ob-cur', curId); } catch (e) {}
    });
    return a;
  }
  // ---------- the first screen (owner, Dec 2026): the owner's own picture, copied one to one ----------
  // The photo (soldier on the rock, flag, hills, the glass card and the button) is one image with its text
  // removed; every word on it is live text, so the same picture serves Hebrew and English. Our own logo
  // sits at the top, and the language choice is there from the first second.
  function welcomeIcon(kind) {
    var P = {
      compass: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
      signpost: '<path d="M12 3v18"/><path d="M5 6h11l3 2.5L16 11H5z"/><path d="M19 14H8l-3 2.5L8 19h11z"/>',
      trophy: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3"/><path d="M7 5H4v2a3 3 0 0 0 3 3"/>'
    };
    var s = document.createElement('span'); s.className = 'obw-ic'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + P[kind] + '</svg>';
    return s;
  }
  function welcomeLang() {
    var he = isHe();
    var box = h('div', { class: 'obw-lang', role: 'group', 'aria-label': he ? 'שפה' : 'Language' });
    var globe = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20z"/></svg>';
    var en = h('a', { class: 'obw-lang-opt' + (he ? '' : ' on'), href: './index.html?lang=en', lang: 'en', dir: 'ltr', 'aria-current': he ? null : 'true' });
    var hb = h('a', { class: 'obw-lang-opt' + (he ? ' on' : ''), href: './indexH.html?lang=he', lang: 'he', dir: 'rtl', 'aria-current': he ? 'true' : null });
    // the globe goes with whichever language is chosen, as in the picture
    var g = document.createElement('span'); g.className = 'obw-globe'; g.innerHTML = globe;
    if (he) { hb.append(g, document.createTextNode('עברית')); en.append(document.createTextNode('English')); }
    else { en.append(g, document.createTextNode('English')); hb.append(document.createTextNode('עברית')); }
    box.append(en, hb);
    return box;
  }
  function welcomeLogo() {
    var w = h('div', { class: 'obw-brand', dir: isHe() ? 'rtl' : 'ltr' });
    var mark = h('span', { class: 'obw-mark', 'aria-hidden': 'true' });
    try { if (window.MomentumPlusIcon) mark.append(window.MomentumPlusIcon('logo', 'obw-mark-ic')); } catch (e) {}
    var c = Copy.welcome || {};
    w.append(mark, h('span', { class: 'obw-brand-t' }, h('b', {}, c.brand || 'Momentum'), h('small', {}, c.brandSub || '')));
    return w;
  }

  function fill(el) { for (var i = 1; i < arguments.length; i++) { var k = arguments[i]; if (k) el.append(k); } return el; }
  function introScreen() {
    var c = Copy.intro, w = Copy.welcome || {};
    // owner (2 Dec 2026): after "thank you for your service" comes one screen about the site, then the short questionnaire
    var startBtn = btn(w.start || c.start, function () { try { window.MomentumStats && window.MomentumStats.track('signup', 'start'); } catch (e) {} curId = '__about__'; paint(); }, 'plus-btn primary ob-primary obw-start');
    startBtn.append(lc('arrow-left', 'ob-ic-go ob-ic-dir'), h('span', { class: 'obw-shine', 'aria-hidden': 'true' }));
    var later = btn(c.later, function () { try { window.MomentumStats && window.MomentumStats.track('signup', 'later'); } catch (e) {} Prof.patch({ 'onboarding.status': 'later' }); try { ctx.P.onboarded = true; ctx.store(); } catch (e) {} goHome(); }, 'plus-link obw-later');
    var bg = h('img', { class: 'obw-bg', src: './welcome-hero.jpeg', alt: '', decoding: 'async', fetchpriority: 'high', draggable: 'false' });
    // the photo comes into focus once it is loaded (a blurred copy of it waits underneath)
    var poster = h('div', { class: 'obw-poster' });
    function ready() { poster.classList.add('obw-ready'); }
    if (bg.complete && bg.naturalWidth) ready(); else { bg.addEventListener('load', ready); bg.addEventListener('error', ready); }
    return h('div', { class: 'ob-screen ob-intro obw' },
      fill(poster,
        bg,
        h('div', { class: 'obw-sun', 'aria-hidden': 'true' }),
        h('div', { class: 'obw-motes', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6, 7].map(function (i) { return h('i', { class: 'obw-mote m' + i }); })),
        welcomeLogo(),
        welcomeLang(),
        h('div', { class: 'obw-copy' },
          h('h1', { class: 'ob-title obw-title', tabindex: '-1' }, h('span', { class: 'obw-line obw-big' }, h('span', { class: 'obw-li' }, w.title1 || c.title)), w.title2 ? h('span', { class: 'obw-line obw-title2' }, h('span', { class: 'obw-li' }, w.title2)) : null),
          w.thanks ? h('p', { class: 'obw-p obw-p1' }, w.thanks) : null,
          h('i', { class: 'obw-rule', 'aria-hidden': 'true' }),
          w.next ? h('h2', { class: 'obw-h2' }, w.next) : null,
          w.support ? h('p', { class: 'obw-p obw-p2' }, w.support) : null),
        h('div', { class: 'obw-features' }, (w.features || []).map(function (f) { return h('div', { class: 'obw-feature' }, welcomeIcon(f[0]), h('span', {}, f[1])); })),
        h('div', { class: 'ob-cta obw-cta' }, startBtn),
        h('div', { class: 'obw-foot' }, later, h('span', { class: 'obw-dot', 'aria-hidden': 'true' }, '·'),
          h('span', { class: 'obw-safe' }, lc('lock'), w.private || '', ' ', h('a', { href: './legal.html' + (isHe() ? '' : '?lang=en'), target: '_blank', rel: 'noopener' }, w.privacy || c.privacyLink)))),
      h('div', { class: 'obw-more' },
        w.howLong ? h('p', { class: 'ob-small obw-how' }, w.howLong) : null,
        h('p', { class: 'ob-small ob-privacy obw-privacy' }, h('span', {}, c.small, c.privacyLink ? [' ', h('a', { href: './legal.html' + (isHe() ? '' : '?lang=en'), target: '_blank', rel: 'noopener' }, c.privacyLink)] : null)),
        window.TCVault ? h('p', { class: 'ob-small ob-restore' }, btn(U('restore'), function () { try { if (ctx.showPage) ctx.showPage('restore'); } catch (e) {} }, 'plus-link')) : null));
  }

  // ---------- a question screen ----------
  function questionScreen(id) {
    var p = profile(), q = qById(id);
    draft = loadDraft(id, p);
    var ct = Logic.counterText(p, id);
    try { document.title = U('questionOf', { N: ct.n, M: ct.m }) + ': ' + q.short + ' · ' + U('appName'); } catch (e) {}

    var bar = h('div', { class: 'ob-bar' },
      h('button', { type: 'button', class: 'ob-nav ob-back ob-iconbtn', 'aria-label': Copy.buttons.back, onclick: back }, lc('chevron-right', 'ob-ic-dir')),
      h('div', { class: 'ob-meter' },
        h('span', { class: 'ob-count', 'aria-live': 'polite' }, h('b', {}, String(ct.n)), ' ' + U('of') + ' ' + ct.m),
        stepsBar(ct.n, ct.m)),
      h('div', { class: 'ob-bar-end' }, langSwitch(),
        h('button', { type: 'button', class: 'ob-x ob-iconbtn', 'aria-label': Copy.buttons.stop, onclick: stop }, lc('x'))));

    var body = h('div', { class: 'ob-body' });
    // the money estimate lives just above "next", where the eye already is — it never pushes the answers around
    moneySlot = h('div', { class: 'ob-money-slot' });
    buildQuestion(q, body);

    var visL = Logic.visibleQuestions(profile()); var isLast = visL[visL.length - 1] === id && !(id === 'q12' && (draft.selected || []).some(function (g) { return g === 'study' || g === 'bagrut_psy'; })); // q7 may follow q12 (study branch)
    var nextBtn = btn(isLast ? Copy.buttons.finish : Copy.buttons.next, function () { next(id); }, 'plus-btn primary ob-primary');
    nextBtn.append(lc(isLast ? 'check' : 'arrow-left', isLast ? 'ob-ic-go' : 'ob-ic-go ob-ic-dir')); ticketize(nextBtn, ct.n, U('of') + ' ' + ct.m);
    var dunno = (id === 'q2' || id === 'q3') ? h('button', { type: 'button', class: 'ob-nav ob-skip ob-dunno', onclick: function () {
      try { if (ctx.toast) ctx.toast(isHe() ? 'בסדר גמור. בינתיים נחשב לפי שירות מלא, ואפשר לעדכן מתי שרוצים.' : 'No problem. For now we estimate by a full service, and you can update it any time.'); } catch (e) {}
      skip(); } }, isHe() ? 'לא יודע/ת' : 'I don\'t know') : null;
    var foot = h('div', { class: 'ob-foot' }, moneySlot,
      h('div', { class: 'ob-foot-row' }, nextBtn, dunno,
        h('button', { type: 'button', class: 'ob-nav ob-skip', onclick: skip }, Copy.buttons.skip)));

    return h('div', { class: 'ob-screen', 'data-q': id }, bar, body, foot);
  }

  function qById(id) { return Copy.questions.filter(function (x) { return x.id === id; })[0]; }

  // draft holds the working values for the screen; seeded from the profile
  function loadDraft(id, p) {
    var d = {};
    switch (id) {
      case 'q1': d.name = p.me.name; d.address = p.me.address || 'n'; break; // "doesn't matter" is the default until the person picks (brief P2-13)
      case 'q2':
        d.enlist = p.service.enlistDate; d.discharge = p.service.dischargeDate;
        d.notYet = p.service.status === 'serving' || p.service.status === 'national_serving' || p.service.status === 'keva_serving';
        d.stage = p.service.status === 'keva_serving' ? 'keva' : p.service.status === 'national_serving' ? 'national' : p.service.status === 'serving' ? 'compulsory' : '';
        d.keva = p.service.continuedKeva; d.expectedDischarge = p.service.expectedDischarge;
        d.dischargeEnd = p.service.dischargeDate; d.kevaExit = p.service.kevaExitDate;
        d.monthsConfirmed = p.service.monthsConfirmed; d.monthsCorrected = p.service.monthsConfirmed ? p.service.monthsServed : null;
        // lone-hesder: the track, active months and the SHAT stage
        d.hesder = p.service.track === 'hesder' && p.me.address !== 'f';
        d.activeMonths = typeof p.service.activeMonths === 'number' ? p.service.activeMonths : null;
        d.activeChoice = !d.hesder ? '' : d.activeMonths == null ? (p.service.track === 'hesder' ? 'idk' : '') : (d.activeMonths === 17 || d.activeMonths === 18) ? String(d.activeMonths) : 'other';
        if (d.hesder && p.service.status === 'serving' && p.service.hesderPhase === 'shalat_final') d.stage = 'shalat';
        d._today = todayISO(); break;
      case 'q3': d.type = p.service.type; break;
      case 'q4': d.certificate = p.service.certificate; break;
      case 'q5': d.status = p.reserve.status; d.days = p.reserve.daysSinceOct23; break;
      case 'q6': d.selected = (p.now.status || []).slice(); d.status = d.selected; break;
      case 'q7': d.bagrut = p.education.bagrut; d.psychometric = p.education.psychometric; d.prior = p.education.prior;
        d.bagrutAvg = p.education.bagrutAvg == null ? '' : p.education.bagrutAvg; d.bagrutAvgBand = p.education.bagrutAvgBand || ''; d.psyScore = p.education.psyScore == null ? '' : p.education.psyScore; d.psyBand = p.education.psyBand || ''; break;
      case 'q8': d.locality = p.home.locality; d.region = p.home.region; d.livesElsewhere = p.home.livesElsewhere; d.actual = p.home.actualLocality; break;
      case 'q9': d.type = p.living.type; break;
      case 'q10': d.sel = selectedGroups(p); d.loneType = p.groups.loneType || ''; break; // lone-hesder
      case 'q11': d.selected = (p.needs.selected || []).slice(); break;
      case 'q12': d.selected = (p.goals.selected || []).slice(); d.fields = (p.goals.fields || []).slice(); d.text = p.goals.text; d.first = p.goals.first; d.studyStage = p.goals.studyStage; d.unsureNext = p.goals.unsureNext || ''; break;
    }
    return d;
  }
  function selectedGroups(p) { var out = []; ['lone', 'oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan', 'none', 'undisclosed'].forEach(function (k) { if (p.groups[k]) out.push(k); }); return out; }

  // ---------- build each question kind ----------
  function buildQuestion(q, body) {
    if (q.short) body.append(h('p', { class: 'ob-eyebrow' }, q.short));
    body.append(h('h1', { class: 'ob-title', tabindex: '-1' }, title(q)));
    // why we ask — every question says it in one plain sentence
    if (q.why) body.append(h('p', { class: 'ob-why' }, lc('info'), h('span', {}, q.why)));
    if (q.sub) body.append(h('p', { class: 'ob-sub' }, q.sub));
    var k = q.kind;
    if (k === 'name') return buildName(q, body);
    if (k === 'dates') return buildDates(q, body);
    if (k === 'single') return buildSingle(q, body);
    if (k === 'multi') return buildMulti(q, body);
    if (k === 'chips-rows') return buildChipRows(q, body);
    if (k === 'locality') return buildLocality(q, body);
    if (k === 'goals') return buildGoals(q, body);
  }
  function title(q) {
    var p = profile();
    if (q.id === 'q3' && (p.service.status === 'serving' || p.service.status === 'national_serving' || p.service.status === 'keva_serving')) return q.titleServing || q.title;
    if (q.id === 'q4' && p.service.status === 'serving') return q.titleExpected || q.title;
    return gx(q.title);
  }

  function buildName(q, body) {
    var input = h('input', { type: 'text', class: 'ob-input', value: draft.name || '', maxlength: '30', autocomplete: 'given-name', lang: 'he', 'aria-label': q.nameLabel, placeholder: q.nameLabel });
    // a gentle note instead of silent cutting (brief P2-3): the limit is said when it is reached, and an empty name is fine
    var note = h('small', { class: 'ob-name-note', 'aria-live': 'polite' });
    var paintNote = function () {
      var n = input.value.length;
      note.textContent = n >= 30 ? (isHe() ? 'עד 30 תווים — מספיק שם פרטי.' : 'Up to 30 characters — a first name is enough.')
        : !input.value.trim() ? (isHe() ? 'לא חובה — אפשר גם בלי שם.' : 'Optional — you can skip your name.') : '';
    };
    input.addEventListener('input', function () { draft.name = input.value; paintNote(); });
    paintNote();
    body.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.nameLabel), input, note));
    body.append(radioGroup(q.legend, q.options, draft.address, function (v) { draft.address = v; }));
  }

  function buildSingle(q, body) {
    body.append(cardGroup(q.options, (q.id === 'q4' ? draft.certificate : (q.id === 'q3' || q.id === 'q9') ? draft.type : draft.status) || '', function (v) {
      if (q.id === 'q3') { draft.type = v; renderMoney(body, q); }
      else if (q.id === 'q4') draft.certificate = v;
      else if (q.id === 'q9') draft.type = v;
      else draft.status = v; // q5 (reserve duty) and any other single choice without its own field: bug #1, 2 Dec 2026
    }, singleValue(q)));
    if (q.id === 'q3') renderMoney(body, q);
  }
  function singleValue(q) { return q.id === 'q3' ? 'type' : q.id === 'q4' ? 'certificate' : q.id === 'q9' ? 'type' : 'status'; }

  var moneySlot = null;
  function renderMoney(body, q) {
    var host = moneySlot || body;
    var old = host.querySelector('.ob-money');
    var p = profile(); var type = draft.type; if (!type) { if (old) old.remove(); return; }
    var months = p.service.monthsServed;
    if (months == null || !ctx.KB || !ctx.KB.estimate) { if (old) old.remove(); return; }
    var gender = (p.me.address === 'm' || p.me.address === 'f') ? p.me.address : (p.calc.genderForCalc || '');
    // lone-hesder: in hesder only the active months are counted (activeMonths, or 17), as a soldier
    var hes = p.service.track === 'hesder' && Copy.money.hesder, A = hes ? (typeof p.service.activeMonths === 'number' ? p.service.activeMonths : 17) : null;
    var e = ctx.KB.estimate(type, hes ? A : months, hes ? 'm' : gender);
    var mode = Logic.mode(p) || 'post';
    var card = h('div', { class: 'ob-money', 'aria-live': 'polite' });
    if (e && e.grant != null) {
      var tmpl = hes ? Copy.money.hesder.replace('{A}', String(A)) : (Copy.money[mode] || Copy.money.post);
      var line = tmpl.replace('{X}', fmt(e.grant)).replace('{Y}', fmt(e.deposit));
      // "[prefix: ]מענק ≈ {X} ₪ · פיקדון ≈ {Y} ₪" → a heading and two figures; falls back to the plain line
      var m = /^(?:(.*?):\s*)?([^≈·]+?)\s*≈\s*\{X\}\s*₪\s*·\s*([^≈·]+?)\s*≈\s*\{Y\}\s*₪\s*$/.exec(tmpl);
      if (m) {
        card.classList.add('ob-money-rich');
        var stat = function (label, n) { return h('div', { class: 'ob-stat' }, h('span', { class: 'ob-stat-l' }, label), h('b', { class: 'ob-stat-v' }, h('span', { class: 'ob-approx' }, '≈'), ' ', h('bdi', {}, fmt(n)), ' ₪')); };
        card.append(
          m[1] ? h('p', { class: 'ob-money-h' }, m[1]) : null,
          h('span', { class: 'ob-money-ic' }, lc('wallet')),
          h('div', { class: 'ob-stats' }, stat(m[2], e.grant), stat(m[3], e.deposit)),
          hes && typeof p.service.activeMonths !== 'number' ? h('p', { class: 'ob-money-small ob-money-assumed' }, Copy.money.hesderAssumed) : null,
          h('p', { class: 'ob-money-small' }, hes ? Copy.money.hesderSmall : Copy.money.small));
      } else card.append(h('p', { class: 'ob-money-line' }, bidiNums(line)), h('p', { class: 'ob-money-small' }, Copy.money.small));
    } else if (p.service.earlyReason === 'medical') {
      card.append(h('p', { class: 'ob-money-line' }, Copy.money.medical));
    } else {
      card.append(h('p', { class: 'ob-money-line' }, Copy.money.none));
    }
    if (old && old.parentNode) { card.classList.add('ob-money-same'); old.replaceWith(card); } else host.append(card);
  }

  function buildMulti(q, body) {
    var sel = q.id === 'q10' ? draft.sel : draft.selected; if (!sel) { sel = []; if (q.id === 'q10') draft.sel = sel; else draft.selected = sel; }
    var max = q.max || 99;
    var grp = h('div', { class: 'ob-chips', role: 'group' });
    var opts = (q.options || []).concat(q.closers || []);
    var closerVals = (q.closers || []).map(function (o) { return o[0]; });
    var exclusive = (q.exclusive || []).concat(closerVals);
    opts.forEach(function (o) {
      var b = chip(o[1], sel.indexOf(o[0]) >= 0, function () {
        var i = sel.indexOf(o[0]);
        if (i >= 0) sel.splice(i, 1);
        else {
          if (exclusive.indexOf(o[0]) >= 0) { sel.length = 0; }
          else { exclusive.forEach(function (x) { var j = sel.indexOf(x); if (j >= 0) sel.splice(j, 1); }); }
          if (sel.length >= max && closerVals.indexOf(o[0]) < 0) { errCode = 'V-MAX3'; showErr(body); return; }
          sel.push(o[0]);
        }
        errCode = ''; showErr(body); refreshChips(grp, opts, sel); paintCount(); if (q.id === 'q10') loneBranch();
      });
      grp.append(b);
    });
    // lone-hesder: branch 10.2 on the same screen, only when "lone" is picked (sensitive: this device only)
    var loneBox = q.id === 'q10' && q.loneTypes ? h('div', { class: 'ob-branches ob-lonetype' }) : null;
    function loneBranch() {
      if (!loneBox) return;
      loneBox.replaceChildren();
      if (sel.indexOf('lone') < 0) return;
      loneBox.append(radioGroup(gx(q.loneTypeLegend), q.loneTypes.map(function (o) { return [o[0], gx(o[1])]; }), draft.loneType || '', function (v) { draft.loneType = v; }, 'ob-lone-type'));
    }
    var count = max < 99 ? h('p', { class: 'ob-small ob-pickcount', 'aria-live': 'polite' }) : null;
    function paintCount() {
      if (!count) return;
      var n = sel.filter(function (v) { return closerVals.indexOf(v) < 0; }).length;
      count.textContent = isHe() ? ('נבחרו ' + n + ' מתוך ' + max) : (n + ' of ' + max + ' chosen');
      Array.prototype.forEach.call(grp.children, function (b, i) { var v = opts[i][0], full = n >= max && sel.indexOf(v) < 0 && closerVals.indexOf(v) < 0; b.classList.toggle('is-full', full); b.setAttribute('aria-disabled', String(full)); });
    }
    body.append(grp);
    if (count) { body.append(count); paintCount(); }
    if (loneBox) { body.append(loneBox); loneBranch(); }
  }
  function refreshChips(grp, opts, sel) { Array.prototype.forEach.call(grp.children, function (b, i) { var on = sel.indexOf(opts[i][0]) >= 0; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); }); }

  function buildChipRows(q, body) {
    var scoresBox = q.scores ? h('div', { class: 'ob-scores', 'aria-live': 'polite' }) : null;
    q.rows.forEach(function (row) {
      body.append(h('div', { class: 'ob-rowlabel' }, row.label));
      body.append(cardGroup(row.options, draft[row.key] || '', function (v) {
        draft[row.key] = v;
        // a status that rules the grade out clears it (none / no 12th grade; psychometric not taken)
        if (row.key === 'bagrut' && (v === 'none' || v === 'no12')) { draft.bagrutAvg = ''; draft.bagrutAvgBand = ''; }
        if (row.key === 'psychometric' && v !== 'done') { draft.psyScore = ''; draft.psyBand = ''; }
        if (scoresBox) paintScores(q, scoresBox);
      }, row.key, true));
    });
    if (scoresBox) { body.append(scoresBox); paintScores(q, scoresBox); }
  }
  // optional self-reported grades under q7 (Dec 2026): a number or a band, never required, checked for range
  function paintScores(q, box) {
    var c = q.scores, g = (function () { try { var a = profile().me.address; return a === 'f' || a === 'm' ? a : 'n'; } catch (e) { return 'n'; } })();
    var word = function (w) { return Array.isArray(w) ? (g === 'f' ? w[1] : g === 'm' ? w[0] : w[2]) : w; };
    var block = function (kind) {
      var isB = kind === 'b', numKey = isB ? 'bagrutAvg' : 'psyScore', bandKey = isB ? 'bagrutAvgBand' : 'psyBand';
      var min = isB ? 0 : 200, max = isB ? 130 : 800, toBand = isB ? Prof.bagrutBand : Prof.psyBandOf;
      var err = h('p', { class: 'ob-err-inline', role: 'alert' });
      var input = h('input', { type: 'number', inputmode: isB ? 'decimal' : 'numeric', class: 'ob-input ob-score-in', dir: 'ltr', min: String(min), max: String(max), step: isB ? '0.1' : '1',
        value: draft[numKey] === '' || draft[numKey] == null ? '' : String(draft[numKey]), placeholder: isB ? c.bagrutPh : c.psyPh, 'aria-label': isB ? c.bagrutLabel : c.psyLabel });
      var bands = isB ? c.bagrutBands : c.psyBands;
      var chips = h('div', { class: 'ob-score-bands', role: 'radiogroup', 'aria-label': isB ? c.bagrutLabel : c.psyLabel });
      var paintChips = function () { chips.replaceChildren.apply(chips, bands.map(function (b) { var on = draft[bandKey] === b[0];
        return h('button', { type: 'button', class: 'ob-chip ob-score-chip' + (on ? ' on' : ''), role: 'radio', 'aria-checked': String(on), onclick: function () {
          draft[bandKey] = on ? '' : b[0];                                    // tap again = leave it empty
          if (draft[numKey] !== '' && draft[numKey] != null && toBand && toBand(Number(draft[numKey])) !== draft[bandKey]) { draft[numKey] = ''; input.value = ''; }
          err.textContent = ''; paintChips(); } }, word(b[1])); })); };
      input.addEventListener('input', function () {
        var raw = String(input.value || '').trim();
        if (!raw) { draft[numKey] = ''; err.textContent = ''; return; }
        var n = Number(raw);
        var ok = isFinite(n) && n >= min && n <= max && (isB ? Math.abs(Math.round(n * 10) - n * 10) < 1e-9 : Number.isInteger(n));
        if (!ok) { draft[numKey] = ''; err.textContent = isB ? c.errBagrut : c.errPsy; return; }
        err.textContent = ''; draft[numKey] = n; if (toBand) draft[bandKey] = toBand(n); paintChips();
      });
      paintChips();
      return h('div', { class: 'ob-score' }, h('div', { class: 'ob-rowlabel' }, isB ? c.bagrutLabel : c.psyLabel),
        h('p', { class: 'ob-small' }, (isB ? c.bagrutHint : c.psyHint) + ' ' + c.optional), input, err, chips);
    };
    var kids = [];
    if (draft.bagrut === 'full' || draft.bagrut === 'partial') kids.push(block('b'));
    if (draft.psychometric === 'done') kids.push(block('p'));
    box.replaceChildren.apply(box, kids);
  }

  function buildLocality(q, body) {
    // our own suggestion list (the browser's datalist arrow did nothing on Android) — offline, ~1,290 localities
    var input = h('input', { type: 'text', class: 'ob-input', value: locDisp(draft.locality), maxlength: '40', lang: isHe() ? 'he' : 'en', dir: 'auto', 'aria-label': q.title, placeholder: U('locPlaceholder'), autocomplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'ob-loc-sug' });
    var sug = h('div', { class: 'ob-loc-sug', id: 'ob-loc-sug', role: 'listbox' });
    var regionUserPicked = !!draft.region, regionBox = h('div');
    var paintRegion = function () { regionBox.replaceChildren(radioGroup(q.regionLegend, q.regions, draft.region, function (v) { draft.region = v; regionUserPicked = true; }, 'ob-regions')); };
    var choose = function (txt) {
      draft.localityMatch = matchLocality(txt);
      // the stored name is always the official (Hebrew) one, also when it was found by its English name
      draft.locality = draft.localityMatch ? draft.localityMatch.name : txt;
      // a recognised town fills its region — unless the person already chose one themselves
      if (draft.localityMatch && draft.localityMatch.region && !regionUserPicked && draft.region !== draft.localityMatch.region) { draft.region = draft.localityMatch.region; paintRegion(); }
    };
    var paintSug = function () {
      var n = normLoc(input.value), ne = normEn(input.value), m0 = draft.localityMatch;
      if (n.length < 2 || (m0 && (normLoc(m0.name) === n || (m0.en && normEn(m0.en) === ne)))) { sug.replaceChildren(); input.setAttribute('aria-expanded', 'false'); return; }
      var list = window.TC_LOCALITIES || [], starts = [], has = [];
      for (var i = 0; i < list.length && starts.length < 8; i++) {
        var k = normLoc(list[i].name), ke = list[i].en ? normEn(list[i].en) : '';
        if (k.indexOf(n) === 0 || (ke && ne && ke.indexOf(ne) === 0)) starts.push(list[i]);
        else if (has.length < 8 && (k.indexOf(n) > 0 || (ke && ne && ke.indexOf(ne) > 0))) has.push(list[i]);
      }
      var top = starts.concat(has).slice(0, 8);
      sug.replaceChildren.apply(sug, top.length ? top.map(function (l) {
        var lbl = isHe() ? l.name : (l.en || l.name);
        return h('button', { type: 'button', class: 'ob-loc-opt', role: 'option', onclick: function () { input.value = lbl; choose(l.name); paintSug(); paintRegionNeed(); try { input.blur(); } catch (e) {} } }, lbl);
      }) : [h('p', { class: 'ob-small' }, U('locNone'))]);
      var wasOpen = input.getAttribute('aria-expanded') === 'true';
      input.setAttribute('aria-expanded', top.length ? 'true' : 'false');
      if (top.length && !wasOpen) { try { var last = sug.lastElementChild; if (last && last.getBoundingClientRect().bottom > (window.visualViewport ? window.visualViewport.height : window.innerHeight)) last.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    };
    var paintRegionNeed = function () {
      var m = draft.localityMatch, typed = normLoc(input.value).length >= 2;
      // a recognised place with a known region → no question; otherwise ask, worded for what actually happened
      var need = regionUserPicked || (typed && !(m && m.region));
      regionBox.hidden = !need;
      if (need && !regionBox.childNodes.length) paintRegion();
      var lg = regionBox.querySelector && regionBox.querySelector('legend');
      if (lg) lg.textContent = m ? U('locRegionFound', { X: locDisp(m.name) }) : U('locRegionMissing');
    };
    input.addEventListener('input', function () { browse.hidden = true; choose(input.value); paintSug(); paintRegionNeed(); });
    // "pick from the list": every locality, by first letter — for anyone who'd rather tap than type
    var browse = h('div', { class: 'ob-loc-browse', hidden: true });
    // in English: A–Z by the English names (the main towns); in Hebrew: every locality by its first letter
    var letters = (isHe() ? 'אבגדהוזחטיכלמנסעפצקרשת' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ').split('');
    var nameOf = function (l) { return isHe() ? l.name : (l.en || ''); };
    var showLetter = function (L) {
      var all = (window.TC_LOCALITIES || []).filter(function (l) { return nameOf(l).charAt(0).toUpperCase() === L; }).sort(function (x, y) { return nameOf(x).localeCompare(nameOf(y), isHe() ? 'he' : 'en'); });
      browse.replaceChildren(
        h('div', { class: 'ob-loc-letters', role: 'group', 'aria-label': U('locLetter') }, letters.map(function (x) { return h('button', { type: 'button', class: 'ob-loc-letter' + (x === L ? ' is-on' : ''), 'aria-pressed': String(x === L), onclick: function () { showLetter(x); } }, x); })),
        h('p', { class: 'ob-small' }, all.length ? U('locCount', { N: all.length, L: L }) : U('locZero', { L: L })),
        h('div', { class: 'ob-loc-all', role: 'listbox' }, all.map(function (l) { return h('button', { type: 'button', class: 'ob-loc-opt', role: 'option', onclick: function () { input.value = nameOf(l); choose(l.name); browse.hidden = true; paintSug(); paintRegionNeed(); } }, nameOf(l)); })));
    };
    var browseBtn = h('button', { type: 'button', class: 'ob-loc-browse-btn', 'aria-expanded': 'false', onclick: function () {
      browse.hidden = !browse.hidden; browseBtn.setAttribute('aria-expanded', String(!browse.hidden));
      if (!browse.hidden) { sug.replaceChildren(); input.setAttribute('aria-expanded', 'false'); }
      var first = (isHe() ? normLoc(input.value) : normEn(input.value).toUpperCase()).charAt(0);
      if (!browse.hidden && !browse.childNodes.length) showLetter(first && letters.indexOf(first) >= 0 ? first : letters[0]);
    } }, lc('list'), h('span', {}, U('locBrowse')), lc('chevron-down', 'ob-ic-chev'));
    body.append(h('div', { class: 'ob-field' }, h('div', { class: 'ob-inputwrap' }, lc('map-pin', 'ob-ic-field'), input), sug), browseBtn, browse);
    var elsewhere = chip(q.elsewhereChip, !!draft.livesElsewhere, function () { draft.livesElsewhere = !draft.livesElsewhere; elsewhere.setAttribute('aria-pressed', String(draft.livesElsewhere)); elsewhere.classList.toggle('on', draft.livesElsewhere); });
    // "I actually live elsewhere" opens a field for where (brief P1-5)
    var actual = h('input', { type: 'text', class: 'ob-input', value: draft.actual || '', maxlength: '40', lang: 'he', dir: 'auto', 'aria-label': isHe() ? 'איפה המגורים בפועל?' : 'Where do you actually live?', placeholder: isHe() ? 'איפה המגורים בפועל? (יישוב)' : 'Where do you actually live? (town)', autocomplete: 'off' });
    actual.addEventListener('input', function () { draft.actual = actual.value.trim(); });
    var actualWrap = h('div', { class: 'ob-field ob-actual', hidden: !draft.livesElsewhere }, h('div', { class: 'ob-inputwrap' }, lc('map-pin', 'ob-ic-field'), actual));
    elsewhere.addEventListener('click', function () { actualWrap.hidden = !draft.livesElsewhere; if (!actualWrap.hidden) { try { actual.focus({ preventScroll: true }); } catch (e) {} } });
    // lone soldiers and olim may have no registered address yet (brief P1-5)
    var noFixed = chip(isHe() ? 'אין לי כתובת קבועה / עוד לא' : 'No fixed address / not yet', !!draft.noFixed, function () {
      draft.noFixed = !draft.noFixed; noFixed.setAttribute('aria-pressed', String(draft.noFixed)); noFixed.classList.toggle('on', draft.noFixed);
      if (draft.noFixed) { input.value = ''; choose(''); sug.replaceChildren(); browse.hidden = true; input.setAttribute('aria-expanded', 'false'); }
      input.disabled = !!draft.noFixed;
    });
    input.disabled = !!draft.noFixed;
    body.append(h('div', { class: 'ob-chips' }, elsewhere, noFixed), actualWrap);
    paintRegion(); body.append(regionBox); paintRegionNeed();
  }
  function matchLocality(txt) {
    var list = window.TC_LOCALITIES || [];
    var n = normLoc(txt);
    for (var i = 0; i < list.length; i++) { if (normLoc(list[i].name) === n) return list[i]; }
    var ne = normEn(txt);
    if (ne) for (var j = 0; j < list.length; j++) { if (list[j].en && normEn(list[j].en) === ne) return list[j]; }
    return null;
  }
  function normEn(s) { return String(s || '').toLowerCase().replace(/[`'’".()]/g, '').replace(/[-–]/g, ' ').replace(/\s+/g, ' ').trim(); }
  // how a stored locality is shown: its English name on the English site, when we have one
  function locDisp(n) { if (!n) return ''; if (isHe()) return n; try { return (window.TC_LOCALITY_EN && window.TC_LOCALITY_EN(n)) || n; } catch (e) { return n; } }
  function normLoc(s) { return String(s || '').replace(/["'׳״ְ-ׇ]/g, '').replace(/קרית/g, 'קריית').replace(/[-־–]/g, ' ').replace(/\s+/g, ' ').trim(); }

  function buildGoals(q, body) {
    var sel = draft.selected || (draft.selected = []);
    var grp = h('div', { class: 'ob-cards', role: 'group' });
    var shown = q.options.filter(function (o) { return (q.hidden || []).indexOf(o[0]) < 0 || sel.indexOf(o[0]) >= 0; }); // owner (2 Dec 2026): driving is no longer offered
    shown.forEach(function (o) {
      grp.append(bigCard(o[1], sel.indexOf(o[0]) >= 0, function () { var i = sel.indexOf(o[0]); if (i >= 0) sel.splice(i, 1); else sel.push(o[0]); refreshCardGrp(grp, shown, sel); renderGoalExtras(q, body); }));
    });
    body.append(grp);
    renderGoalExtras(q, body);
  }
  function renderGoalExtras(q, body) {
    var old = body.querySelector('.ob-goal-extras');
    var wrap = h('div', { class: 'ob-goal-extras' });
    var sel = draft.selected || [];
    if (sel.indexOf('study') >= 0) {
      var ti = h('input', { type: 'text', class: 'ob-input', maxlength: '40', value: draft.studyField || '', dir: 'auto', placeholder: q.studyPlaceholder || '', 'aria-label': U('studyAria') });
      ti.addEventListener('input', function () { draft.studyField = ti.value; });
      wrap.append(h('div', { class: 'ob-field' }, h('div', { class: 'ob-inputwrap' }, lc('graduation-cap', 'ob-ic-field'), ti)));
    }
    // owner (2 Dec 2026): "I don't know yet" offers three easy starts for now — rest, a casual job, travel — or still not knowing
    if (sel.indexOf('unsure') >= 0 && q.unsureNext) {
      wrap.append(h('div', { class: 'ob-rowlabel' }, q.unsureLegend));
      wrap.append(cardGroup(q.unsureNext, draft.unsureNext || '', function (v) { draft.unsureNext = v; }, 'unsureNext', true));
    }
    if (sel.length >= 2) {
      wrap.append(h('div', { class: 'ob-rowlabel' }, q.firstLegend));
      wrap.append(cardGroup(sel.map(function (v) { return [v, labelOf(q.options, v)]; }), draft.first || '', function (v) { draft.first = v; }, 'first', true));
    }
    var free = h('textarea', { class: 'ob-textarea', maxlength: '300', placeholder: q.textPlaceholder, 'aria-label': q.textLabel });
    free.value = draft.text || '';
    free.addEventListener('input', function () { draft.text = free.value; });
    wrap.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.textLabel), free));
    if (old) old.replaceWith(wrap); else body.append(wrap);
    // the main button says "next" when the study questions follow, "done" when this is the end
    try { var nb = container.querySelector('.ob-primary'), study = sel.some(function (g) { return g === 'study' || g === 'bagrut_psy'; });
      if (nb && nb.firstChild && nb.firstChild.nodeType === 3) nb.firstChild.nodeValue = study ? Copy.buttons.next : Copy.buttons.finish; } catch (e) {}
    // no scrollIntoView here: tapping a goal used to throw the screen down to this box
  }
  // lone-hesder: a copy value can be { m, f, n } — pick by the chosen form of address
  function gx(t) { if (!t || typeof t === 'string') return t; var a = (draft && draft._addr) || (profile().me.address) || 'n'; return t[a] || t.n || t.m || ''; }
  function labelOf(opts, v) { for (var i = 0; i < opts.length; i++) if (opts[i][0] === v) return opts[i][1]; return v; }

  // ---------- q2 dates (with the key branches) ----------
  function buildDates(q, body) {
    var wrap = h('div', { class: 'ob-dates' });
    var enlist = dateField(draft.hesder ? q.enlistHesder : q.enlist, draft.enlist, function (v) { draft.enlist = v; branchRefresh(q, body); });
    enlist.classList.add('ob-enlist');
    wrap.append(enlist);
    body.append(wrap);
    // "not discharged yet" sits ABOVE the discharge date: ticking it only changes what's below it (it used to hide
    // the field above it, so the whole question shifted up under the finger)
    // one clear "service status" choice instead of two small link-like buttons (brief P2-13)
    var statusVal = draft.notYet ? 'notYet' : draft.keva ? 'keva' : (draft.discharge ? 'done' : '');
    var statuses = q.statuses || [['done', isHe() ? 'השתחררתי' : 'Discharged'], ['notYet', q.chips[0][1]], ['keva', q.chips[1][1]]];
    body.append(radioGroup(q.statusLegend || (isHe() ? 'מצב השירות' : 'Service status'), statuses, statusVal, function (v) {
      draft.notYet = v === 'notYet'; draft.keva = v === 'keva'; branchRefresh(q, body);
    }, 'ob-status'));
    // lone-hesder: the hesder chip — for "m" and "n" only; it can go together with "not discharged yet"
    if (q.hesderChip && profile().me.address !== 'f') {
      var hc = chip(q.hesderChip, !!draft.hesder, function () {
        draft.hesder = !draft.hesder; hc.classList.toggle('on', draft.hesder); hc.setAttribute('aria-pressed', String(draft.hesder));
        if (!draft.hesder) { draft.activeMonths = null; draft.activeChoice = ''; if (draft.stage === 'shalat') draft.stage = 'compulsory'; }
        var lab = body.querySelector('.ob-enlist .ob-label'); if (lab) lab.textContent = draft.hesder ? q.enlistHesder : q.enlist;
        branchRefresh(q, body);
      });
      hc.classList.add('ob-hesder-chip');
      body.append(h('div', { class: 'ob-chips ob-hesder' }, hc));
    }
    var discWrap = h('div', { class: 'ob-discharge' });
    fillDischarge(q, body, discWrap);
    body.append(discWrap);
    branchArea(q, body);
  }
  function fillDischarge(q, body, disc) {
    disc.replaceChildren();
    if (draft.notYet) return;
    disc.append(dateField(q.discharge, draft.discharge, function (v) { draft.discharge = v; branchRefresh(q, body); }));
  }
  function branchRefresh(q, body) {
    var disc = body.querySelector('.ob-discharge'); if (disc) fillDischarge(q, body, disc);
    try { var p0 = profile(); p0._today = draft._today || todayISO(); errCode = Logic.validate('q2', draft, p0) || ''; } catch (e) {}
    branchArea(q, body);
  }
  function branchArea(q, body) {
    var old = body.querySelector('.ob-branches');
    var area = h('div', { class: 'ob-branches' });
    var p = profile(); p._today = draft._today;
    var branches = Logic.visibleBranches('q2', draft, p);
    if (branches.indexOf('2.1') >= 0) {
      var stages = draft.hesder && q.stageShalat ? q.stages.concat([['shalat', q.stageShalat]]) : q.stages; // lone-hesder: a fourth option
      area.append(radioGroup(q.stageLegend, stages, stageVal(), function (v) { draft.stage = v; branchArea(q, body); }));
      if (branches.indexOf('2.1a') >= 0) area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, draft.stage === 'shalat' ? gx(q.expectedShalat) : q.expectedLabel), monthInput(draft.expectedDischarge, function (v) { draft.expectedDischarge = v; })));
      if (branches.indexOf('2.1b') >= 0) { area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaEndLabel), monthInput(draft.dischargeEnd, function (v) { draft.dischargeEnd = v; }))); area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaExitLabel), monthInput(draft.kevaExit, function (v) { draft.kevaExit = v; }))); }
    }
    if (branches.indexOf('2.2') >= 0) { area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaEndLabel), monthInput(draft.dischargeEnd, function (v) { draft.dischargeEnd = v; }))); area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaLeftLabel || U('kevaLeft')), monthInput(draft.kevaExit, function (v) { draft.kevaExit = v; }))); }
    var Nchk = Logic.monthsServed(draft);
    if (branches.indexOf('2.3') >= 0 && Nchk != null && Nchk > 0 && !errCode) {
      var N = Nchk;
      var tmpl = draft.notYet ? q.monthsConfirmPre : (draft.keva || draft.stage === 'keva') ? q.monthsConfirmKeva : q.monthsConfirm;
      if (draft.hesder && !(draft.keva || draft.stage === 'keva')) tmpl = draft.notYet ? q.monthsConfirmPreHesder : q.monthsConfirmHesder; // lone-hesder
      var row = h('div', { class: 'ob-confirm' }, h('p', {}, tmpl.replace('{N}', String(N))),
        h('div', { class: 'ob-chips' },
          chip(Copy.buttons.yes, draft.monthsConfirmed !== true, function () { draft.monthsConfirmed = false; draft.monthsCorrected = null; branchArea(q, body); }),
          chip(q.monthsFix, draft.monthsConfirmed === true, function () { draft.monthsConfirmed = true; draft.monthsCorrected = N; branchArea(q, body); })));
      area.append(row);
      if (draft.monthsConfirmed === true) {
        var num = h('input', { type: 'number', inputmode: 'numeric', class: 'ob-input ob-num', min: '1', max: '60', value: String(draft.monthsCorrected != null ? draft.monthsCorrected : N) });
        num.addEventListener('input', function () { draft.monthsCorrected = num.value === '' ? null : Number(num.value); });
        area.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.monthsExact), num));
      }
    }
    // lone-hesder: branch 2.7 — active months in uniform (17 / 18 / another number / don't remember)
    if (branches.indexOf('2.7') >= 0) {
      var aopts = (q.activeOptions || []).map(function (o) { return [o[0], gx(o[1])]; });
      area.append(radioGroup(draft.notYet ? q.activeLegendPre : q.activeLegend, aopts, draft.activeChoice || '', function (v) {
        draft.activeChoice = v;
        draft.activeMonths = v === '17' ? 17 : v === '18' ? 18 : v === 'idk' ? null : draft.activeMonths;
        if (v === 'other' && (draft.activeMonths === 17 || draft.activeMonths === 18)) draft.activeMonths = null;
        branchRefresh(q, body);
      }, 'ob-active'));
      if (draft.activeChoice === 'other') {
        var an = h('input', { type: 'number', inputmode: 'numeric', class: 'ob-input ob-num ob-active-num', min: '1', max: '36', value: draft.activeMonths != null ? String(draft.activeMonths) : '', 'aria-label': q.activeOther });
        an.addEventListener('change', function () { draft.activeMonths = an.value === '' ? null : Number(an.value); var p0 = profile(); p0._today = draft._today || todayISO(); errCode = Logic.validate('q2', draft, p0) || ''; showErr(body); });
        area.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.activeOther), an));
      }
    }
    if (old && old.parentNode) old.replaceWith(area); else body.append(area);
    showErr(body);
  }
  function stageVal() { return draft.stage || ''; }

  // ---------- shared controls ----------
  function radioGroup(legend, options, value, onpick, cls) {
    // two or three short choices read best as one segmented control
    var seg = options.length >= 2 && options.length <= 3 && options.every(function (o) { return String(o[1]).length <= 14; });
    var fs = h('fieldset', { class: 'ob-fieldset ' + (cls || '') + (seg ? ' ob-seg' : ''), style: seg ? '--ob-n:' + options.length : null }, h('legend', { class: 'ob-legend' }, legend));
    var grp = h('div', { class: 'ob-radios', role: 'radiogroup' });
    options.forEach(function (o) {
      var b = h('button', { type: 'button', class: 'ob-radio' + (value === o[0] ? ' on' : ''), role: 'radio', 'aria-checked': String(value === o[0]), onclick: function () { value = o[0]; onpick(o[0]); Array.prototype.forEach.call(grp.children, function (x, i) { var on = options[i][0] === o[0]; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); } }, h('span', { class: 'ob-check', 'aria-hidden': 'true' }, lc('check')), h('span', {}, o[1]));
      grp.append(b);
    });
    fs.append(grp); return fs;
  }
  function cardGroup(options, value, onpick, key, small) {
    var grp = h('div', { class: 'ob-cards' + (small ? ' ob-cards-sm' : ''), role: 'radiogroup' });
    options.forEach(function (o) {
      grp.append(bigCard(o[1], value === o[0], function () { value = o[0]; onpick(o[0]); refreshCardGrp(grp, options, [o[0]], true); }, true));
    });
    return grp;
  }
  function refreshCardGrp(grp, options, sel, single) { Array.prototype.forEach.call(grp.children, function (b, i) { var on = sel.indexOf(options[i][0]) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); }
  function bigCard(label, on, onclick, radio) { return h('button', { type: 'button', class: 'ob-card' + (on ? ' on' : ''), role: radio ? 'radio' : 'checkbox', 'aria-checked': String(on), 'aria-pressed': String(on), onclick: onclick }, h('span', { class: 'ob-check' + (radio ? '' : ' ob-check-sq'), 'aria-hidden': 'true' }, lc('check')), h('span', { class: 'ob-card-t' }, label)); }
  function chip(label, on, onclick) { return h('button', { type: 'button', class: 'ob-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: onclick }, h('span', { class: 'ob-chip-mark', 'aria-hidden': 'true' }, lc('plus', 'ob-i-off'), lc('check', 'ob-i-on')), h('span', { class: 'ob-chip-t' }, label)); }
  function dateField(label, value, onchange) { var i = h('input', { type: value && value.length === 7 ? 'month' : 'date', class: 'ob-input ob-date', dir: 'ltr', lang: isHe() ? 'he-IL' : 'en-GB', min: '1980-01-01', max: (function () { var d = new Date(); d.setFullYear(d.getFullYear() + 4); return localYMD(d); })(), value: value || '' }); i.addEventListener('change', function () { onchange(i.value); }); return h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, label), i); }
  function monthInput(value, onchange) { var i = h('input', { type: 'month', class: 'ob-input ob-date', dir: 'ltr', value: value || '' }); i.addEventListener('change', function () { onchange(i.value); }); return i; }

  function showErr(bodyEl) {
    if (!bodyEl) return;
    var target = bodyEl.querySelector && bodyEl.querySelector('.ob-body') ? bodyEl.querySelector('.ob-body') : bodyEl; // accept .ob-body or .ob-screen
    var old = target.querySelector && target.querySelector('.ob-err'); if (old) old.remove();
    if (!errCode) return;
    target.append(h('p', { class: 'ob-err', role: 'alert' }, Copy.errors[errCode] || ''));
  }

  // ---------- navigation ----------
  function next(id) {
    var p = profile(); p._today = draft._today || todayISO();
    var err = Logic.validate(id, draft, p);
    if (err) { errCode = err; var body = container.querySelector('.ob-screen'); if (body) showErr(body); return; }
    commit(id);
    advance(id);
  }
  function skip() { var id = curId; try { var sk = profile().onboarding.skipped || []; if (sk.indexOf(id) < 0) { sk.push(id); Prof.set('onboarding.skipped', sk); } } catch (e) {} advance(id); }
  function back() {
    var p = profile(), vis = Logic.visibleQuestions(p), i = vis.indexOf(curId);
    commitSilent(curId);
    if (editingOne && askQueue) { askEnd(); return; }
    if (editingOne) { editingOne = false; curId = '__details__'; paint(); return; }
    if (i <= 0) { curId = '__door__'; paint(); return; }
    curId = vis[i - 1]; paint();
  }
  function advance(id) {
    if (editingOne && askQueue) { if (askQueue.length) { curId = askQueue.shift(); paint(); return; } askEnd(); return; }
    if (editingOne) { editingOne = false; refreshHome(); curId = '__details__'; paint(); return; }
    try { Prof.set('onboarding.step', id); } catch (e) {}
    var p = profile(), vis = Logic.visibleQuestions(p), i = vis.indexOf(id);
    if (i >= vis.length - 1) return finish();
    curId = vis[i + 1]; paint();
  }
  function askEnd() {
    var back = askBack; askQueue = null; askBack = null; editingOne = false; curId = null;
    try { refreshHome(); } catch (e) {}
    try { if (ctx.showPage) ctx.showPage(back || 'matches'); } catch (e) {}
  }
  // ids: sign-up question ids (q2, q3…), asked one after another; back: the screen to return to
  try { window.TCOnboardingAnswered = function (id, p) { return answered(id, p || profile()); }; } catch (e) {}
  try { window.TCOnboardingAsk = function (ids, back) { var seen = {}; askQueue = (ids || []).filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; }); askBack = back || ''; if (!askQueue.length) { askQueue = null; return false; } if (ctx.showPage) ctx.showPage('onboarding'); return true; }; } catch (e) {}
  try { window.TCOnboardingLeft = function () { try { return leftCount(); } catch (e) { return null; } }; } catch (e) {}
  function stepsBar(n, m) {
    var wrap = h('div', { class: 'ob-steps', 'aria-hidden': 'true', style: '--ob-m:' + (m || 1) });
    for (var i = 1; i <= (m || 0); i++) wrap.append(h('i', { class: i < n ? 'done' : i === n ? 'now' : '' }));
    return wrap;
  }
  function closeOverlay(o) {
    var reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'reduce'; } catch (e) {}
    if (reduce) { o.remove(); return; }
    o.classList.add('is-closing'); setTimeout(function () { o.remove(); }, 150);
  }
  function leftCount() {
    var p = profile(), vis = Logic.visibleQuestions(p), sk = (p.onboarding && p.onboarding.skipped) || [];
    var last = p.onboarding && p.onboarding.step, li = last ? vis.indexOf(last) : -1;
    if (li >= 0) return Math.max(0, vis.length - li - 1);
    return vis.filter(function (id) { return !answered(id, p) && sk.indexOf(id) < 0; }).length;
  }
  function stop() {
    // keep what is on this screen (if it is valid) — an answer filled in right before ✕ is not lost
    try { var p0 = profile(); p0._today = draft._today || todayISO(); if (curId && curId !== '__details__' && !Logic.validate(curId, draft, p0)) commit(curId); } catch (e) {}
    // finished before, or nothing left to answer → just close; never "fill it in again"
    var st0 = profile().onboarding.status;
    if (st0 === 'done' || leftCount() === 0) {
      if (st0 !== 'done') Prof.patch({ 'onboarding.status': 'done', 'onboarding.completedAt': todayISO() });
      goHome(); refreshHome(); return;
    }
    var d = Copy.stop;
    var tParts = /^([^?]+\?)\s*(.*)$/.exec(d.title || '');
    var box = h('div', { class: 'ob-stop', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'obStopT' },
      tParts ? h('div', { class: 'ob-stop-text' }, h('h2', { id: 'obStopT', class: 'ob-stop-h' }, tParts[1]), h('p', { class: 'ob-stop-d' }, tParts[2])) : h('p', { id: 'obStopT' }, d.title),
      h('div', { class: 'ob-stop-btns' },
        btn(d.continue, function () { try { window.MomentumStats && window.MomentumStats.track('signup', 'stop'); } catch (e) {} try { sessionStorage.removeItem('mp-ob-cur'); } catch (e) {} Prof.set('onboarding.status', 'in_progress'); overlay.remove(); goHome(); refreshHome(); }, 'plus-btn primary'),
        btn(d.back, function () { closeOverlay(overlay); }, 'plus-btn')));
    var overlay = h('div', { class: 'ob-overlay' }, box);
    container.append(overlay);
  }

  function finish() {
    try { window.MomentumStats && window.MomentumStats.track('signup', 'done'); } catch (e) {} 
    if (curId === 'q12') commit('q12'); // q7 can come after q12 now; never write another screen's draft into the goals
    setProvisionalGoal();
    Prof.patch({ 'onboarding.status': 'done', 'onboarding.completedAt': todayISO() });
    try { Prof.set('goals.setAt', todayISO()); } catch (e) {}
    try { sessionStorage.setItem('mp-signup-session', '1'); } catch (e) {}
    createJourneyRecords();
    try { if (ctx.toast) ctx.toast(profile().me.name ? Copy.done.savedName.replace('{name}', profile().me.name) : Copy.done.saved); } catch (e) {}
    refreshHome();
    // Arm the guided site tour so it runs once the user lands on Home — this is
    // the "explain the site" demo that should follow sign-up.
    try { if (window.MomentumPlus && window.MomentumPlus.armTour) window.MomentumPlus.armTour(true); } catch (e) {}
    // Land on Home (brief P1-1): a "your plan is ready" card there opens My tasks, and the
    // deeper personal guidance stays one tap away for whoever wants it.
    try { sessionStorage.setItem('mp-plan-ready', '1'); } catch (e) {}
    // The sign-up goes on as a tree (owner, Dec 2026): after question 12 every goal and situation opens
    // its own branches, each answer opening the next, so Home opens already built for this person.
    // owner (2 Dec 2026): after the 12 questions the person chooses — a few more questions to refine, or Home with the app tour
    if (typeof window.MomentumGuidedEmbed === 'function') { curId = '__choice__'; paint(); return; }
    curId = '__goals__'; paint();
  }
  /* No goal picked (or only "don't know"): the app reads what was said and suggests one goal for now, already in
     My Path, changeable any time (owner, 2 Dec 2026). Only from answers on this phone; nothing is sent. */
  function provisionalFor(p) {
    var now = (p.now && p.now.status) || [], needs = (p.needs && p.needs.selected) || [];
    if (p.goals.unsureNext === 'rest') return 'rest';
    if (now.indexOf('job_seeking') >= 0 || needs.indexOf('job') >= 0) return 'job';
    if (now.indexOf('studying') >= 0 || now.indexOf('mechina') >= 0) return 'study';
    if (needs.indexOf('mood') >= 0 || needs.indexOf('lonely') >= 0 || now.indexOf('not_working') >= 0) return 'rest';
    if (needs.indexOf('housing') >= 0) return 'own_place';
    return 'money_order'; // understanding the money and what you are owed fits almost everyone right after discharge
  }
  function setProvisionalGoal() {
    try {
      var p = profile(), real = (p.goals.selected || []).filter(function (x) { return x !== 'unsure'; });
      if (real.length) { if (p.goals.provisional && real.indexOf(p.goals.provisional) < 0) Prof.set('goals.provisional', ''); return; }
      var g = provisionalFor(p);
      Prof.patch({ 'goals.provisional': g, 'goals.selected': (p.goals.selected || []).concat([g]) });
    } catch (e) {}
  }
  function skippedCount(p) { var sk = (p.onboarding && p.onboarding.skipped) || [], vis = Logic.visibleQuestions(p); return sk.filter(function (id) { return vis.indexOf(id) >= 0 && !answered(id, p); }).length; }
  /* The end of the sign-up (owner, 2 Dec 2026): after all the questions the app says what it understood — the goals it
     saved — that they can change any time, and where to find them (My Path). With no goal: setting goals really isn't
     simple, and My Path is always there for it. Everything here is read from this phone. */
  /* What's here — one calm screen between "thank you" and the first question (owner, 2 Dec 2026). */
  // owner (5 Dec 2026, after Aba's note): a real introduction before any question — who we are for the person, what waits
  // here, and why we ask — and only then the process. Seen once: whoever finished the sign-up opens straight on Home.
  // the short intro video (owner, 6 Dec 2026): "put the video before the sign-up, nicely placed, in the person's language".
  // A poster card; a tap opens the video over the screen with sound and controls. Nothing loads until it is opened.
  function introVideo(he) {
    var src = he ? './media/intro-he.mp4' : './media/intro-en.mp4', poster = he ? './media/intro-he.jpg' : './media/intro-en.jpg';
    var open = function () {
      try { window.MomentumStats && window.MomentumStats.track('signup', 'intro_video'); } catch (e) {}
      var back = document.activeElement;
      var vid = h('video', { class: 'ob-vid-player', src: src, poster: poster, controls: '', autoplay: '', playsinline: '', preload: 'auto' });
      var close = function () { try { vid.pause(); } catch (e) {} wrap.remove(); document.removeEventListener('keydown', onKey); try { back && back.focus(); } catch (e) {} };
      var onKey = function (e) { if (e.key === 'Escape') close(); };
      var x = h('button', { type: 'button', class: 'ob-vid-x', 'aria-label': he ? 'סגירת הסרטון' : 'Close the video', onclick: close }, '×');
      var wrap = h('div', { class: 'ob-vid-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': he ? 'סרטון: מה מחכה לך כאן' : 'Video: what waits for you here', onclick: function (e) { if (e.target === wrap) close(); } },
        h('div', { class: 'ob-vid-frame' }, vid, x));
      document.body.append(wrap); document.addEventListener('keydown', onKey); setTimeout(function () { try { x.focus(); } catch (e) {} }, 30);
      vid.addEventListener('ended', function () { setTimeout(close, 600); });
    };
    return h('button', { type: 'button', class: 'ob-vid', onclick: open, 'aria-label': he ? 'לצפות בסרטון קצר על האפליקציה, 30 שניות' : 'Watch a short video about the app, 30 seconds' },
      h('img', { class: 'ob-vid-img', src: poster, alt: '', loading: 'lazy', decoding: 'async' }),
      h('span', { class: 'ob-vid-shade', 'aria-hidden': 'true' }),
      h('span', { class: 'ob-vid-play', 'aria-hidden': 'true' }, h('i', {})),
      h('span', { class: 'ob-vid-txt' }, h('b', {}, he ? 'לפני שמתחילים — 30 שניות' : 'Before we start — 30 seconds'), h('small', {}, he ? 'מה מחכה לך כאן, בסרטון קצר' : 'What waits for you here, in a short video')));
  }
  function aboutScreen() {
    var he = isHe();
    var rows = he ? [
      ['wallet', 'כמה כסף מגיע לך', 'מענק, פיקדון והטבות, מחושבים לפי הפרטים שלך'],
      ['award', 'מה מגיע לך', 'הטבות ומלגות, מסודרות לפי מה שמתאים לך'],
      ['signpost', 'המסלול שלי', 'המטרות שלך, צעדים קטנים ותזכורות בזמן'],
      ['graduation-cap', 'לימודים ועבודה', 'מקצועות, קורסים, תארים ומעסיקים שמתאימים לך'],
      ['handshake', 'למי לפנות', 'אנשים ומקומות שיכולים לעזור, קרוב אליך']
    ] : [
      ['wallet', 'How much money you get', 'Grant, deposit and benefits, worked out from your details'],
      ['award', 'What you are entitled to', 'Benefits and scholarships, sorted by what fits you'],
      ['signpost', 'My Path', 'Your goals, small steps and timely reminders'],
      ['graduation-cap', 'Studies and work', 'Professions, courses, degrees and employers that fit you'],
      ['handshake', 'Who to contact', 'People and places that can help, near you']
    ];
    var list = h('ul', { class: 'ob-goal-list ob-about-list' });
    // owner (3 Dec 2026): each station is a ticket torn from a printed booklet: a stub in its trail-marking colour, real perforation, laid by hand
    var TC = ['#F76B15', '#2D9CDB', '#30A46C', '#E5484D', '#1C2024'], RZ = [-.4, .3, -.2, .45, -.3];
    rows.forEach(function (r, i) { list.append(h('li', { class: 'obt', style: '--tc:' + TC[i] + ';--rz:' + RZ[i] + 'deg' }, h('span', { class: 'obt-stb' }, stubRose(), lc(r[0])), h('span', { class: 'obt-perf', 'aria-hidden': 'true' }), h('span', { class: 'obt-m' }, h('b', {}, r[1]), h('small', { class: 'ob-about-sub' }, r[2])))); });
    var go = function () { try { window.MomentumStats && window.MomentumStats.track('signup', 'about_next'); } catch (e) {} Prof.set('onboarding.status', 'in_progress'); curId = '__door__'; paint(); };
    // three promises, each a stamped line: the "we're here for you" part, before any question
    var PR = he ? [['heart', 'לא לבד', 'השחרור הוא שינוי גדול. אנחנו כאן מהיום הראשון, בקצב שלך.'], ['list', 'הכול במקום אחד', 'זכויות, כסף, לימודים, עבודה ומועדים, מסודרים לפי מה שמתאים לך.'], ['users', 'יש עם מי לדבר', 'המלווה זמין בכל שעה, ויש גם אנשים אמיתיים שאפשר לפנות אליהם.']]
      : [['heart', 'Not alone', 'Discharge is a big change. We are here from the first day, at your pace.'], ['list', 'All in one place', 'Rights, money, studies, work and dates, sorted by what fits you.'], ['users', 'Someone to talk to', 'The Companion is there at any hour, and there are real people to turn to as well.']];
    var promises = h('div', { class: 'ob-hello-promises' }, PR.map(function (r, i) { return h('div', { class: 'ob-hello-p', style: '--i:' + i }, h('span', { class: 'ob-hello-ic' }, lc(r[0])), h('span', {}, h('b', {}, r[1]), h('small', {}, r[2]))); }));
    return h('div', { class: 'ob-screen ob-goals ob-about ob-hello' },
      h('div', { class: 'ob-body' },
        h('p', { class: 'ob-eyebrow' }, he ? 'לפני שמתחילים' : 'Before we start'),
        h('h1', { class: 'ob-title ob-hello-title', tabindex: '-1' }, he ? 'אנחנו כאן בשבילך' : "We're here for you"),
        h('p', { class: 'ob-sub ob-hello-lead' }, he ? 'אחרי השירות מתחיל פרק חדש, ואיתו הרבה שאלות: מה מגיע לי, מה עושים עכשיו, למי פונים. בנינו את המקום הזה כדי לתת את השירות הכי טוב שאפשר למי שסיים לשרת, בחינם ובשפה פשוטה.' : 'After your service a new chapter starts, and with it many questions: what am I entitled to, what now, who do I turn to. We built this place to give the best service we can to those who finished serving, free and in plain words.'),
        introVideo(he),
        promises,
        h('h2', { class: 'ob-rowlabel ob-hello-h2' }, he ? 'מה מחכה לך כאן' : 'What waits for you here'),
        list,
        h('div', { class: 'ob-hello-why' },
          h('b', {}, lc('info'), he ? 'למה אנחנו שואלים?' : 'Why do we ask?'),
          h('p', {}, he ? 'כמה שאלות קצרות, כדי שכל מה שיופיע כאן יתאים בדיוק לך ולא יהיה כללי. אפשר לדלג על כל שאלה, ואפשר לעצור ולהמשיך אחר כך. הכול נשמר רק אצלך בטלפון.' : 'A few short questions, so everything here fits you exactly and is not general. You can skip any question, and stop and carry on later. Everything stays on your phone only.'))),
      h('div', { class: 'ob-bar ob-goals-actions' },
        (function () { var b = btn(he ? 'הבנתי, נמשיך' : 'Got it, let’s go on', go, 'plus-btn primary ob-primary'); b.append(lc('arrow-left', 'ob-ic-go ob-ic-dir')); return b; })()));
  }
  // owner (5 Dec 2026, after Aba's note): everyone enters from where they are — also whoever is back from a big trip or
  // from a round of reserve duty, not only by the time since discharge. One tap; changeable any time in Settings.
  var DOOR = function (he) { return he ? [
      ['serving', 'shield', 'עוד במדים', 'השחרור עוד לפניי'],
      ['just_out', 'sunrise', 'רק השתחררתי', 'החודשים הראשונים אחרי השחרור'],
      ['while', 'calendar-days', 'השתחררתי לפני זמן מה', 'כבר כמה חודשים, או יותר, בחוץ'],
      ['trip', 'plane', 'חזרתי מטיול', 'אחרי טיול גדול, חוזרים לשגרה'],
      ['reserve', 'rotate-ccw', 'חזרתי ממילואים', 'אחרי סבב מילואים, חוזרים לחיים']
    ] : [
      ['serving', 'shield', 'Still in uniform', 'Discharge is still ahead of me'],
      ['just_out', 'sunrise', 'Just discharged', 'The first months after discharge'],
      ['while', 'calendar-days', 'Discharged a while ago', 'A few months or more out already'],
      ['trip', 'plane', 'Back from a trip', 'After a big trip, back to routine'],
      ['reserve', 'rotate-ccw', 'Back from reserve duty', 'After a round of miluim, back to life']
    ]; };
  try { window.TCEntryDoors = DOOR; } catch (e) {}
  function doorScreen() {
    var he = isHe(), p = profile(), pick = p.now.entry || '';
    var opts = DOOR(he);
    var go = h('button', { type: 'button', class: 'plus-btn primary ob-primary', disabled: !pick || null, onclick: function () {
      var patch = { 'now.entry': pick, 'now.entryAt': todayISO() };
      // the questions after it start already knowing this much (still editable there)
      if (!p.service.status) patch['service.status'] = pick === 'serving' ? 'serving' : 'discharged';
      try { Prof.patch(patch); } catch (e) {}
      try { window.MomentumStats && window.MomentumStats.track('signup', 'door_' + pick); } catch (e) {}
      curId = firstUnanswered(); paint(); } }, he ? 'זה המקום שלי, נמשיך' : 'That’s me, go on');
    go.append(lc('arrow-left', 'ob-ic-go ob-ic-dir'));
    var grp = h('div', { class: 'ob-doors', role: 'radiogroup', 'aria-label': he ? 'מאיפה הדרך שלך מתחילה' : 'Where your way starts' });
    opts.forEach(function (o, i) {
      var b = h('button', { type: 'button', role: 'radio', class: 'ob-door' + (o[0] === pick ? ' on' : '') + (o[0] === 'trip' || o[0] === 'reserve' ? ' ob-door-back' : ''), 'aria-checked': String(o[0] === pick), style: '--i:' + i, onclick: function () {
        pick = o[0]; Array.prototype.forEach.call(grp.children, function (x, k) { var on = opts[k][0] === pick; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); go.disabled = false; } },
        h('span', { class: 'ob-door-no', 'aria-hidden': 'true' }, h('small', {}, he ? 'שער' : 'GATE'), h('b', {}, String(i + 1))),
        h('span', { class: 'ob-door-ic' }, lc(o[1])),
        h('span', { class: 'ob-door-t' }, h('b', {}, o[2]), h('small', {}, o[3])),
        h('span', { class: 'ob-door-check', 'aria-hidden': 'true' }, lc('check')));
      grp.append(b);
    });
    var bar = h('div', { class: 'ob-bar' },
      h('button', { type: 'button', class: 'ob-nav ob-back ob-iconbtn', 'aria-label': Copy.buttons.back, onclick: function () { curId = '__about__'; paint(); } }, lc('chevron-right', 'ob-ic-dir')),
      h('div', { class: 'ob-meter' }), h('div', { class: 'ob-bar-end' }, langSwitch()));
    return h('div', { class: 'ob-screen ob-door-screen' }, bar,
      h('div', { class: 'ob-body' },
        h('p', { class: 'ob-eyebrow' }, he ? 'נקודת הכניסה שלך' : 'Your way in'),
        h('h1', { class: 'ob-title', tabindex: '-1' }, he ? 'מאיפה הדרך שלך מתחילה היום?' : 'Where does your way start today?'),
        h('p', { class: 'ob-sub' }, he ? 'כל אחד מגיע מנקודה אחרת, ונתחיל בדיוק משם: הבית, המסלול והמלווה יתאימו את עצמם.' : 'Everyone comes from a different place, and we start right there: Home, My Path and the Companion fit themselves to it.'),
        grp,
        h('p', { class: 'ob-why' }, lc('info'), h('span', {}, he ? 'אפשר לשנות את זה בכל רגע בהגדרות.' : 'You can change this any time in Settings.'))),
      h('div', { class: 'ob-foot' }, h('div', { class: 'ob-foot-row' }, go,
        h('button', { type: 'button', class: 'ob-nav ob-skip', onclick: function () { curId = firstUnanswered(); paint(); } }, Copy.buttons.skip))));
  }
  function goalsScreen() {
    var p = profile(), he = isHe(), a = p.me.address || 'n';
    var g3 = function (m, f, n) { return a === 'm' ? m : a === 'f' ? f : n; };
    var name = (p.me.name || '').trim();
    var q12 = qById('q12'), prov = p.goals.provisional || '', picked = (p.goals.selected || []).filter(function (x) { return x !== 'unsure' && x !== prov; });
    var goals = picked.map(function (v) { return labelOf(q12.options, v); });
    var provLabel = prov ? labelOf(q12.options, prov) : '';
    var guided = {}; try { var P0 = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}'); guided = (P0.guided && P0.guided.answers) || {}; } catch (e) {}
    var HALF = he ? { rest: 'לנוח ולהתאפס', trip: 'לטייל', work: 'לעבוד ולחסוך', study: 'ללמוד או להתחיל ללמוד', settle: 'לסדר דירה וכסף' } : { rest: 'Rest and reset', trip: 'Travel', work: 'Work and save', study: 'Study or start studying', settle: 'Sort out a home and money' };
    var half = guided['near.half'] === 'other' ? (guided['near.half.text'] || '') : (HALF[guided['near.half']] || '');
    var small = []; try { var J = JSON.parse(localStorage.getItem('momentum-soldier-journey-v1') || '{}'); (J.actions || []).forEach(function (x) { if (/מההכוונה|from the guidance/.test(String(x.notes || x.details || x.note || '')) && x.status !== 'done') small.push(x); }); } catch (e) {}
    var day = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? (Number(m[3]) + '.' + Number(m[2])) : ''; };
    var any = goals.length || half || small.length || provLabel;
    var hello = he ? ('היי' + (name ? ' ' + name : '')) : ('Hi' + (name ? ' ' + name : ''));
    var box = h('div', { class: 'ob-screen ob-goals' });
    var body = h('div', { class: 'ob-body' },
      h('p', { class: 'ob-eyebrow' }, he ? 'סיימנו את השאלות' : 'That was the last question'),
      h('h1', { class: 'ob-title', tabindex: '-1' }, hello + (he ? ', אני כאן כדי לעזור לך להגשים את המטרות שלך' : ", I'm here to help you reach your goals")),
      h('p', { class: 'ob-why' }, lc('info'), h('span', {}, he ? g3('אפשר לשנות מטרות מתי שתרצה, והכול באפליקציה יתאים את עצמו אליהן.', 'אפשר לשנות מטרות מתי שתרצי, והכול באפליקציה יתאים את עצמו אליהן.', 'אפשר לשנות מטרות בכל זמן, והכול באפליקציה יתאים את עצמו אליהן.') : 'You can change your goals any time, and the whole app adjusts to them.')));
    if (any) {
      body.append(h('h2', { class: 'ob-rowlabel' }, he ? 'המטרות ששמרתי בשבילך' : 'The goals I saved for you'));
      var list = h('ul', { class: 'ob-goal-list' });
      if (half) list.append(h('li', {}, lc('compass'), h('span', {}, (he ? 'חצי השנה הקרובה: ' : 'The next half year: ') + half)));
      goals.forEach(function (t) { list.append(h('li', {}, lc('check'), h('span', {}, t))); });
      if (provLabel) list.append(h('li', { class: 'ob-goal-prov' }, lc('flag'), h('span', {}, (he ? 'מטרה בינתיים: ' : 'A goal for now: ') + provLabel)));
      small.forEach(function (x) { list.append(h('li', { class: 'ob-goal-small' }, lc('sparkles'), h('span', {}, (he ? 'השבוע: ' : 'This week: ') + x.title + (day(x.dueDate || x.due) ? (he ? ' · עד ' : ' · by ') + day(x.dueDate || x.due) : '')))); });
      body.append(list);
      if (provLabel) body.append(h('p', { class: 'ob-sub' }, he ? 'את המטרה בינתיים בחרתי לפי מה שסיפרת. היא כבר ב"המסלול שלי", ואפשר להחליף אותה בכל רגע.' : 'I picked the goal for now from what you told me. It is already in "My Path", and you can change it any time.'));
      body.append(h('p', { class: 'ob-sub' }, he ? 'את כל המטרות, הצעדים והכלים שמתאימים להן אפשר לראות ב"המסלול שלי".' : 'All your goals, steps and the tools that fit them are in "My Path".'));
    } else {
      body.append(h('p', { class: 'ob-sub' }, he ? g3('להציב מטרות זה באמת לא דבר פשוט, וזה בסדר גמור. בכל רגע אפשר להציב מטרות ב"המסלול שלי", ואני אעזור לך לבנות אותן צעד אחרי צעד.', 'להציב מטרות זה באמת לא דבר פשוט, וזה בסדר גמור. בכל רגע אפשר להציב מטרות ב"המסלול שלי", ואני אעזור לך לבנות אותן צעד אחרי צעד.', 'להציב מטרות זה באמת לא דבר פשוט, וזה בסדר גמור. בכל רגע אפשר להציב מטרות ב"המסלול שלי", ואעזור לבנות אותן צעד אחרי צעד.') : "Setting goals really isn't simple, and that's completely fine. You can set goals in \"My Path\" any time, and I'll help you build them step by step."));
    }
    // many skips: the civilian world can be confusing; going back to fill everything in is always possible (owner, 2 Dec 2026)
    if (skippedCount(p) >= 3) {
      body.append(h('div', { class: 'ob-skipnote' },
        h('p', {}, he ? g3('העולם האזרחי יכול להיות מבלבל, וזה בסדר. ראיתי שדילגת על כמה שאלות. אם תרצה, אפשר לחזור ולמלא הכול, וההתאמה תהיה מדויקת יותר.', 'העולם האזרחי יכול להיות מבלבל, וזה בסדר. ראיתי שדילגת על כמה שאלות. אם תרצי, אפשר לחזור ולמלא הכול, וההתאמה תהיה מדויקת יותר.', 'העולם האזרחי יכול להיות מבלבל, וזה בסדר. היו כמה שאלות שדילגנו עליהן. אפשר לחזור ולמלא הכול, וההתאמה תהיה מדויקת יותר.') : 'The civilian world can be confusing, and that is fine. You skipped a few questions. If you like, you can go back and fill everything in, and the matching gets more precise.'),
        btn(he ? 'לחזור ולמלא' : 'Go back and fill in', function () { curId = '__details__'; paint(); }, 'plus-btn ob-secondary')));
    }
    var toPath = function () { goHome(); setTimeout(function () { try { var b = document.querySelector('[data-nav="journey"]'); if (b) b.click(); else if (window.MomentumPlus) window.MomentumPlus.showPage('journey'); } catch (e) {} }, 60); };
    // the site tour (armed when the questions ended) runs once Home opens, right after this screen
    var actions = h('div', { class: 'ob-bar ob-goals-actions' },
      btn(he ? 'יאללה, נכיר את האתר' : "Let's see around the app", function () { goHome(); setTimeout(function () { try { window.MomentumPlus && window.MomentumPlus.startTour && window.MomentumPlus.startTour(); } catch (e) {} }, 450); }, 'plus-btn primary ob-primary'),
      btn(he ? 'למסלול שלי' : 'To My Path', toPath, 'plus-btn ob-secondary'));
    box.append(body, actions);
    return box;
  }
  /* After question 12: refine now (a short tree, about 2 minutes), or go Home and get the app tour.
     The goals are already in My Path either way; Home keeps a "finish fitting it to you" button next to the name. */
  function choiceScreen() {
    var he = isHe(), p = profile(), a = p.me.address || 'n', name = (p.me.name || '').trim().split(/\s+/)[0];
    var g3 = function (m, f, n) { return a === 'm' ? m : a === 'f' ? f : n; };
    var toTree = function () { try { window.MomentumStats && window.MomentumStats.track('signup', 'choice_refine'); } catch (e) {} curId = '__tree__'; paint(); };
    var toHome = function () {
      try { window.MomentumStats && window.MomentumStats.track('signup', 'choice_home'); } catch (e) {}
      goHome(); refreshHome();
      setTimeout(function () { try { window.MomentumPlus && window.MomentumPlus.startTour && window.MomentumPlus.startTour(); } catch (e) {} }, 450);
    };
    var box = h('div', { class: 'ob-screen ob-goals ob-choice' });
    // who doesn't know yet what to do gets the deep questions — that is where it matters most (owner, 2 Dec 2026)
    var gsel = (p.goals.selected || []).filter(function (x) { return x !== 'rest'; }), unsure = !gsel.length || gsel.indexOf('unsure') >= 0 || !!p.goals.provisional || p.goals.unsureNext === 'idk';
    box.append(h('div', { class: 'ob-body' },
      h('p', { class: 'ob-eyebrow' }, he ? 'סיימנו את השאלות' : 'That was the last question'),
      unsure
        ? h('h1', { class: 'ob-title', tabindex: '-1' }, he ? ((name ? name + ', ' : '') + g3('בוא נמצא יחד כיוון', 'בואי נמצא יחד כיוון', 'נמצא יחד כיוון?')) : ((name ? name + ', ' : '') + "let's find a direction together"))
        : h('h1', { class: 'ob-title', tabindex: '-1' }, he ? ((name ? name + ', ' : '') + 'רוצה שנתאים לך הכול עוד יותר?') : ((name ? name + ', ' : '') + 'want everything fitted to you even more?')),
      unsure
        ? h('p', { class: 'ob-sub' }, he ? 'לא לדעת מה הלאה זה הכי נפוץ אחרי השחרור. שאלות שמתפתחות לפי התשובות שלך (כמה דקות), וכל "לא יודע" פותח שאלה שעוזרת להבין מה מתאים לך, עד שיש כיוון ותוכנית.' : 'Not knowing what is next is the most common thing after discharge. A few questions that follow your answers (a few minutes), and every "don\'t know" opens a question that helps work out what suits you, until there is a direction and a plan.')
        : h('p', { class: 'ob-sub' }, he ? 'עוד כמה שאלות קצרות על המטרות שלך (בערך 2 דקות), ואז הבית, המסלול שלי והכלים יהיו מותאמים בדיוק אליך.' : 'A few more short questions about your goals (about 2 minutes), and Home, My Path and the tools will fit you exactly.'),
      unsure ? h('p', { class: 'ob-why' }, lc('info'), h('span', {}, he ? 'אפשר גם אחר כך: בבית, מתחת לשם, יחכה כפתור "למצוא כיוון יחד".' : 'You can also do it later: on Home, under your name, a "Find a direction together" button waits.')) :
      h('p', { class: 'ob-why' }, lc('info'), h('span', {}, he ? g3('המטרות שבחרת כבר נשמרו ב"המסלול שלי". אפשר לדייק גם אחר כך, מהבית.', 'המטרות שבחרת כבר נשמרו ב"המסלול שלי". אפשר לדייק גם אחר כך, מהבית.', 'המטרות שנבחרו כבר נשמרו ב"המסלול שלי". אפשר לדייק גם אחר כך, מהבית.') : 'The goals you picked are already in My Path. You can refine later too, from Home.'))));
    box.append(h('div', { class: 'ob-bar ob-goals-actions' },
      btn(unsure ? (he ? 'למצוא כיוון עכשיו' : 'Find a direction now') : (he ? 'להמשיך לדייק' : 'Refine now'), toTree, 'plus-btn primary ob-primary'),
      btn(he ? 'לא עכשיו — לבית, עם הסבר על האתר' : 'Not now — Home, with a tour of the app', toHome, 'plus-btn ob-secondary')));
    return box;
  }
  function treeScreen() {
    var close = function () { curId = '__goals__'; try { window.MomentumStats && window.MomentumStats.track('signup', 'tree_end'); } catch (e) {} refreshHome(); paint(); };
    var bar = h('div', { class: 'ob-bar ob-tree-bar' },
      h('div', { class: 'ob-meter' }, h('span', { class: 'ob-count' }, isHe() ? 'עוד כמה שאלות כדי לדייק בשבילך' : 'A few more, to fit everything to you')),
      h('div', { class: 'ob-bar-end' }, h('button', { type: 'button', class: 'ob-x ob-iconbtn', 'aria-label': isHe() ? 'לסיים ולעבור לבית' : 'Finish and go Home', onclick: close }, lc('x'))));
    var tree = null;
    try { tree = window.MomentumGuidedEmbed({ signup: true, onDone: close }); } catch (e) { tree = null; }
    if (!tree) { setTimeout(close, 0); return h('div'); }
    return h('div', { class: 'ob-screen ob-tree' }, bar, h('div', { class: 'ob-body' }, tree));
  }

  // ---------- commit draft → profile ----------
  function commitSilent(id) { try { commit(id); } catch (e) {} }
  function commit(id) {
    var patch = {};
    switch (id) {
      case 'q1': patch['me.name'] = (draft.name || '').trim(); patch['me.address'] = draft.address || ''; break;
      case 'q2': commitQ2(patch); break;
      case 'q3':
        patch['service.type'] = draft.type || '';
        if (Logic.NATIONAL.indexOf(draft.type) >= 0) { var serving = Logic.STILL_SERVING.indexOf(profile().service.status) >= 0; patch['service.status'] = serving ? 'national_serving' : 'national_done'; }
        break;
      case 'q4': patch['service.certificate'] = draft.certificate || ''; if (profile().service.status === 'serving') patch['service.certificateExpected'] = true; break;
      case 'q5': patch['reserve.status'] = draft.status || ''; patch['reserve.daysSinceOct23'] = draft.days || ''; break;
      case 'q6': patch['now.status'] = (draft.selected || draft.status || []).slice(); patch['now.updatedAt'] = todayISO(); break; // bug #2: the multi builder writes draft.selected
      case 'q7': patch['education.bagrut'] = draft.bagrut || ''; patch['education.psychometric'] = draft.psychometric || ''; patch['education.prior'] = draft.prior || '';
        // self-reported grades: kept only while the status fits; a status change to none / not yet clears them
        var hasBag = draft.bagrut === 'full' || draft.bagrut === 'partial', hasPsy = draft.psychometric === 'done';
        patch['education.bagrutAvg'] = hasBag && draft.bagrutAvg !== '' && draft.bagrutAvg != null ? draft.bagrutAvg : '';
        patch['education.bagrutAvgBand'] = hasBag ? (draft.bagrutAvgBand || '') : '';
        patch['education.psyScore'] = hasPsy && draft.psyScore !== '' && draft.psyScore != null ? draft.psyScore : '';
        patch['education.psyBand'] = hasPsy ? (draft.psyBand || '') : ''; break;
      case 'q8':
        patch['home.locality'] = draft.noFixed ? '' : (draft.locality || '').trim();
        patch['home.livesElsewhere'] = !!draft.livesElsewhere; patch['home.actualLocality'] = draft.actual || '';
        if (draft.localityMatch) { patch['home.localityCode'] = draft.localityMatch.code || ''; patch['home.priorityArea'] = draft.localityMatch.priority === true ? true : (draft.localityMatch.priority === false ? false : null); patch['home.region'] = draft.localityMatch.region || ''; }
        // a name that is not on the list (or no fixed home) = unknown, never an old true/false (catalog v5 §ו)
        else { patch['home.localityCode'] = ''; patch['home.priorityArea'] = null; if (draft.region) patch['home.region'] = draft.region; }
        break;
      case 'q9': patch['living.type'] = draft.type || ''; break;
      case 'q10': commitGroups(patch); break;
      case 'q11': patch['needs.selected'] = (draft.selected || []).slice(0, 3); patch['needs.updatedAt'] = todayISO(); break;
      case 'q12':
        patch['goals.selected'] = draft.selected || []; patch['goals.fields'] = (draft.fields || []).slice(0, 3);
        patch['goals.studyField'] = (draft.studyField || '').slice(0, 40); patch['goals.studyStage'] = draft.studyStage || '';
        patch['goals.text'] = (draft.text || '').slice(0, 300);
        // "I don't know yet" + a start for now: rest / casual job / travel become real goals (owner, 2 Dec 2026)
        patch['goals.unsureNext'] = (draft.selected || []).indexOf('unsure') >= 0 ? (draft.unsureNext || '') : '';
        (function () { var now = { rest: 'rest', casual: 'job', trip: 'big_trip' }[patch['goals.unsureNext']]; if (!now) return;
          var list = patch['goals.selected'].filter(function (x) { return x !== 'unsure'; }); if (list.indexOf(now) < 0) list.push(now); patch['goals.selected'] = list; })();
        if (draft.first && (draft.selected || []).indexOf(draft.first) >= 0) patch['goals.first'] = draft.first; else if ((draft.selected || []).length === 1) patch['goals.first'] = draft.selected[0];
        break;
    }
    patch['onboarding.step'] = id;
    Prof.patch(patch);
  }
  function commitQ2(patch) {
    patch['service.enlistDate'] = draft.enlist || '';
    patch['service.datePrecision'] = (draft.enlist && draft.enlist.length === 7) ? 'month' : 'day';
    if (draft.notYet) {
      patch['service.status'] = draft.stage === 'keva' ? 'keva_serving' : draft.stage === 'national' ? 'national_serving' : 'serving';
      if (draft.stage === 'keva') { patch['service.dischargeDate'] = draft.dischargeEnd || ''; patch['service.kevaExitDate'] = draft.kevaExit || ''; patch['service.kevaExitPlanned'] = true; }
      else { patch['service.expectedDischarge'] = draft.expectedDischarge || ''; patch['service.expectedPrecision'] = 'month'; patch['service.dischargeDate'] = ''; }
    } else {
      patch['service.status'] = 'discharged';
      patch['service.expectedDischarge'] = '';
      if (draft.keva) { patch['service.dischargeDate'] = draft.dischargeEnd || ''; patch['service.kevaExitDate'] = draft.kevaExit || ''; patch['service.kevaExitPlanned'] = false; patch['service.continuedKeva'] = true; }
      else { patch['service.dischargeDate'] = draft.discharge || ''; patch['service.continuedKeva'] = false; }
    }
    var N = Logic.monthsServed(draft);
    if (draft.monthsConfirmed === true && draft.monthsCorrected != null) { patch['service.monthsServed'] = draft.monthsCorrected; patch['service.monthsConfirmed'] = true; }
    else if (N != null) { patch['service.monthsServed'] = N; patch['service.monthsConfirmed'] = false; }
    // lone-hesder: track, active months and the SHAT stage (all stay on this device)
    var hes = !!draft.hesder && profile().me.address !== 'f';
    patch['service.track'] = hes ? 'hesder' : '';
    patch['service.activeMonths'] = hes && typeof draft.activeMonths === 'number' ? draft.activeMonths : null;
    patch['service.hesderPhase'] = !hes || !draft.notYet ? '' : draft.stage === 'shalat' ? 'shalat_final' : draft.stage === 'compulsory' ? 'active' : '';
    if (hes && draft.notYet && draft.stage === 'shalat') { patch['service.status'] = 'serving'; patch['service.expectedDischarge'] = draft.expectedDischarge || ''; patch['service.expectedPrecision'] = 'month'; patch['service.dischargeDate'] = ''; }
  }
  function commitGroups(patch) {
    var sel = draft.sel || [];
    ['lone', 'oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan', 'none', 'undisclosed'].forEach(function (k) { patch['groups.' + k] = sel.indexOf(k) >= 0; });
    patch['groups.loneType'] = sel.indexOf('lone') >= 0 ? (draft.loneType || 'undisclosed') : ''; // lone-hesder: skipping = undisclosed
  }

  function createJourneyRecords() {
    try {
      // bug #3 (2 Dec 2026): through the Journey store, with a title and a stable id, so "My journey" shows them and keeps them
      var p = profile(); var sel = (p.goals.selected || []).filter(function (g) { return g !== 'unsure'; });
      var J = window.MomentumJourney; if (!J || !J.upsert) return;
      var have = (J.read().goals || []).map(function (x) { return x.id; });
      var q12 = qById('q12'), CAT = { study: 'education', bagrut_psy: 'education', job: 'work', fast_money: 'work', business: 'business' };
      sel.forEach(function (g) { var gid = 'signup-goal-' + g; if (have.indexOf(gid) >= 0) return;
        J.upsert('goals', { id: gid, key: g, title: labelOf(q12.options, g), status: 'exploring', category: CAT[g] || 'life', notes: g === p.goals.provisional ? (isHe() ? 'מטרה בינתיים, לפי מה שסיפרת בהרשמה' : 'A goal for now, from what you told us at sign-up') : '' }); });
    } catch (e) {}
  }

  // ---------- "my details" (status = done) ----------
  function detailsScreen() {
    var p = profile(), vis = Logic.visibleQuestions(p);
    editingOne = false;
    try { document.title = U('details') + ' · ' + U('appName'); } catch (e) {}
    // a clear way back to Home from "My details" (the top bar and the bottom navigation are hidden here)
    var bar = h('div', { class: 'ob-bar ob-details-bar' },
      h('button', { type: 'button', class: 'ob-nav ob-back ob-iconbtn', 'aria-label': isHe() ? 'חזרה לבית' : 'Back to Home', onclick: function () { goHome(); refreshHome(); } }, lc('chevron-right', 'ob-ic-dir')),
      h('span', { class: 'ob-details-bar-t' }, isHe() ? 'חזרה לבית' : 'Back to Home'),
      h('div', { class: 'ob-bar-end' }, langSwitch()));
    var wrap = h('div', { class: 'ob-screen ob-details' }, bar, h('h1', { class: 'ob-title', tabindex: '-1' }, U('details')));
    vis.forEach(function (id) {
      var q = qById(id);
      wrap.append(h('div', { class: 'ob-detail-card' },
        h('div', { class: 'ob-detail-h' }, h('b', {}, q.short), btn(U('change'), function () { editingOne = true; curId = id; paint(); }, 'plus-btn ob-edit')),
        h('p', { class: 'ob-detail-v' }, detailValue(id, p) || U('notYet'))));
    });
    wrap.append(h('div', { class: 'ob-details-foot' },
      btn((isHe() ? 'סיום – חזרה לבית' : 'Done – back to Home'), function () { goHome(); refreshHome(); }, 'plus-btn primary ob-details-home'),
      btn(U('restart'), function () { if (confirm(U('restartConfirm'))) { editingOne = false; curId = 'q1'; paint(); } }, 'plus-btn'),
      h('p', { class: 'ob-small' }, isHe() ? 'מחיקת כל המידע נמצאת בהגדרות.' : 'Deleting everything is in Settings.', ' ',
        btn(isHe() ? 'להגדרות' : 'Open Settings', function () { try { if (ctx.showPage) ctx.showPage('help'); } catch (e) {} }, 'plus-link'))));
    return wrap;
  }
  function detailValue(id, p) {
    switch (id) {
      case 'q1': return p.me.name || '';
      case 'q2': return p.service.dischargeDate || p.service.expectedDischarge || '';
      // lone-hesder: the hesder track shows on the service row (the lone type never shows here: q10 shows only a count)
      case 'q3': return [labelOf(qById('q3').options, p.service.type), p.service.track === 'hesder' ? (qById('q2').hesderChip || '') : ''].filter(Boolean).join(' · ');
      case 'q4': return labelOf(qById('q4').options, p.service.certificate);
      case 'q5': return labelOf(qById('q5').options, p.reserve.status);
      case 'q6': return (p.now.status || []).map(function (v) { return labelOf(qById('q6').options, v); }).join(', ');
      case 'q9': return labelOf(qById('q9').options, p.living.type);
      case 'q10': { var k = selectedGroups(p).length; return k ? U('picked', { N: k }) : ''; }
      case 'q11': return (p.needs.selected || []).length ? U('picked', { N: p.needs.selected.length }) : '';
      case 'q12': return (p.goals.selected || []).map(function (v) { return labelOf(qById('q12').options, v); }).join(', ');
    }
    return '';
  }

  // ---------- utils ----------
  function todayISO() { try { return localYMD(); } catch (e) { return ''; } }
  function fmt(n) { try { return Number(n).toLocaleString('he-IL'); } catch (e) { return String(n); } }
  function bidiNums(s) { return s; }

  function predischarge() { try { return window.TCPreDischargePage ? window.TCPreDischargePage(ctx) : h('div'); } catch (e) { return h('div'); } }
  return {
    pages: { onboarding: render, predischarge: predischarge },
    heads: { onboarding: { icon: 'compass', title: ['Getting started', 'הרשמה'] }, predischarge: { icon: 'calendar', title: ['Before discharge', 'לפני השחרור'] } }
  };
};

/* local calendar date (YYYY-MM-DD). toISOString() gives the UTC date, which in Israel is still "yesterday" between midnight and 2–3 am (scan, 2 Dec 2026) */
function localYMD(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

/* Momentum — the person's display choices on every page (declutter brief, 2 Dec 2026, §4.9).
 * Loaded early in the head of indexH, index, my-journey, skills-business and legal, so dark mode,
 * text size, high contrast, underlined links, reduced motion and "information only" look the same everywhere.
 * Reads the one store (tc-store-v3), or the older settings key on a phone that was not migrated yet. */
(function () {
  'use strict';
  function prefs() {
    try { var s = JSON.parse(localStorage.getItem('tc-store-v3') || 'null'); if (s && s.prefs) return s.prefs; } catch (e) {}
    try { return JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}') || {}; } catch (e) { return {}; }
  }
  function apply(p) {
    p = p || prefs();
    var r = document.documentElement;
    r.setAttribute('data-theme', p.theme === 'dark' ? 'dark' : 'light');
    r.setAttribute('data-text', p.textSize || 'normal');
    r.setAttribute('data-contrast', p.highContrast ? 'high' : 'normal');
    r.setAttribute('data-links', p.underlineLinks ? 'underline' : 'normal');
    r.setAttribute('data-motion', p.reduceMotion ? 'reduce' : 'full');
    r.setAttribute('data-info-only', p.infoOnly ? 'true' : 'false');
  }
  apply();
  // pages outside the app (journey, skills, legal) get the same basic rules; the app has its own fuller styles
  try {
    var me = document.currentScript;
    if (me && me.hasAttribute('data-generic') && !document.getElementById('mpPrefsCss')) {
      var st = document.createElement('style'); st.id = 'mpPrefsCss';
      st.textContent = 'html[data-text="large"] body{font-size:112%}html[data-text="xl"] body{font-size:125%}' +
        'html[data-links="underline"] a{text-decoration:underline!important;text-underline-offset:2px}' +
        'html[data-contrast="high"] body{color:#000}html[data-contrast="high"][data-theme="dark"] body{color:#fff}html[data-contrast="high"] a{color:#003b8e}html[data-contrast="high"][data-theme="dark"] a{color:#9cd0ff}' +
        'html[data-motion="reduce"] *,html[data-motion="reduce"] *::before,html[data-motion="reduce"] *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}';
      document.head.appendChild(st);
    }
  } catch (e) {}
  // a change made in another tab (or in the app inside a frame) shows here too
  try { window.addEventListener('storage', function (e) { if (!e || e.key === 'tc-store-v3' || e.key === null) apply(); }); } catch (e) {}
  window.MomentumPrefsApply = apply;
})();

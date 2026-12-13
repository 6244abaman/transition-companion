/* ============================================================
   TRANSITION COMPANION — SERVICE WORKER
   Lets the app open without internet and makes it installable.

   What it does:
   - Keeps a copy of the app's own files on the phone for offline access.
   - Always tries the internet first, so updates you push to
     GitHub show up the next time someone opens the app online.
   - If there is no internet, it opens the saved copy.

   What it never does:
   - It never touches messages to the AI (the Render proxy).
   - It never stores the soldier's conversation. That lives in
     the browser's own storage, not here.

   If you ever change the list of files below, raise the number
   in CACHE (tc-v1 → tc-v2) so phones pick up the new list.
   ============================================================ */

const CACHE = "tc-v278-supabase-catalogs"; // catalogs from Supabase
const APP_FILES = [
  "./",
  "./index.html",
  "./indexH.html",
  "./skills-business.html",
  "./my-journey.html",
  "./my-journey.js",
  "./journey-store.js",
  "./journey-backup.js",
  "./journey-sync.js",
  "./journey-reminders.js",
  "./journey-tools-ui.js",
  "./journey-rights.js",
  "./onboarding.js", "./onboarding.css", "./chat-history.js", "./companion-home.js", "./companion-home.css",
  "./companion-plus.js", "./task-canon.js", "./app-store.js", "./usage-stats.js", "./tools-plus.js", "./benefits-registry.js", "./vault-crypto.js", "./vault-client.js", "./vault-ui.js", "./safe-dom.js", "./illustrations.js", "./pdf-maker.js", "./cv-builder.js", "./interview-sim.js", "./profile-analyzer.js", "./mil-translate.js", "./mil-data.js", "./mil-ui.js", "./mil-ui.css", "./profile-store.js", "./localities.he.js", "./onboarding-copy.he.js", "./onboarding-copy.en.js", "./onboarding-logic.js", "./pre-discharge.js", "./onboarding-ui.js", "./onboarding-signup.css", "./onboarding-tickets.css", "./questionnaires-tickets.css", "./site-tickets.css", "./mobile-fit.css", "./boot-ticket.js", "./karantina-bold.woff", "./karantina-regular.woff", "./path-store.js", "./path-how.js", "./path-copy.he.js", "./path-copy.en.js", "./path-logic.js", "./path-ui.js", "./path.css", "./fonts.css", "./heebo.woff", "./frank-ruhl-libre.woff", "./momentum-sans-regular.ttf", "./momentum-sans-bold.ttf", "./companion-plus.css", "./knowledge-base.js", "./knowledge-base-data.js", "./knowledge-base-full.json", "./journey-plus.js", "./journey-plus.css", "./momentum-theme.css", "./momentum-ui.css",
  "./benefits-updates.js",
  "./benefits-updates.css",
  "./benefits-updates.json",
  "./ai-consent.js",
  "./response-schema.js",
  "./skills-source.js",
  "./support-lines.js",
  "./companion-safety.js",
  "./life-skills-ui.js",
  "./companion-mentor.jpeg",
  "./welcome-hero.jpeg",
  "./catalogs-v6.js",
  "./data/benefits.v6.js",
  "./data/scholarships.v6.js",
  "./data/compass.v1.js",
  "./chat-sync.js",
  "./motion-plus.js",
  "./media/intro-he.jpg",
  "./media/intro-en.jpg",
  "./data/contacts.v6.js",
  "./data/catalog-transform.js",
  "./data/supabase-client.js",
  "./data/supabase-catalogs.js",
  "./data/site-overrides.v6.json",
  "./manifest.json",
  "./manifest.he.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./legal.html"
];

// The large catalogs (professions, courses, employers, degrees…) are not saved at install: each is fetched the
// first time its page opens, and from then on kept like the app's own files, so it also works offline.
const DATA_FILES = [
  "./data/bigtrip.v6.json",
  "./data/costliving.v6.json",
  "./data/courses.v6.json",
  "./data/deadlines.v6.json",
  "./data/employers-center.v6.json",
  "./data/employers-haifa.v6.json",
  "./data/employers-jerusalem.v6.json",
  "./data/employers-north.v6.json",
  "./data/employers-south.v6.json",
  "./data/employers-tel_aviv.v6.json",
  "./data/employers.v6.json",
  "./data/entrepreneurship.v6.json",
  "./data/institutions.v6.json",
  "./data/mentoring.v6.json",
  "./data/milrecog.v6.json",
  "./data/prefwork.v6.json",
  "./data/professions.v6.json",
  "./data/programs.v6.json",
  "./data/volunteering.v6.json",
  "./data/workerrights.v6.json",
];
// Filled in by the review build: each script and stylesheet with a hash of its content. A file keeps its address
// (file.js?v=<hash>) until it changes, so after an update only the changed files are downloaded again.
const PINNED = {};
// Catalogs from Supabase (data/supabase-catalogs.js): the page saves the files it rebuilt from Supabase in this cache,
// and they are answered from here first. The name does not start with "tc-", so app updates keep it. A copy built by a
// different transform version is ignored (the page rebuilds it), and with no copy the app's own file is used, as before.
const SB_CACHE = "momentum-sb-catalogs-v1";
const SB_TRANSFORM = "2026-12-13.1";   // = MomentumCatalogTransform.VERSION
const SB_FILES = ["./data/benefits.v6.js", "./data/scholarships.v6.js", "./data/contacts.v6.js", "./localities.he.js", "./benefits-updates.json",
  "./knowledge-base-data.js", "./knowledge-base-full.json", "./mil-data.js"].concat(DATA_FILES);
const SB_PATHS = new Set(SB_FILES.map(file => new URL(file, self.location.href).pathname));
const APP_PATHS = new Set(APP_FILES.concat(DATA_FILES).map(file => new URL(file, self.location.href).pathname));

// Install: save the app files.
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => Promise.all(APP_FILES.map(file => {
      const pin = PINNED[file], url = new URL(file + (pin ? "?v=" + pin : ""), self.location.href).href;
      // an unchanged file is already on the phone (saved by the previous version): copy it instead of downloading it again
      return (pin ? caches.match(url) : Promise.resolve(null)).then(hit => hit ? cache.put(url, hit)
        : fetch(new Request(url, {cache: pin ? "default" : "no-cache"})).then(res => { if (!res.ok) throw new Error("install " + file); return cache.put(url, res); }));
    }))).then(() => self.skipWaiting())
  );
});

// Activate: remove copies saved by older versions.
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("tc-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;            // AI calls are POST — left alone
  const url = new URL(req.url);

  // Google Fonts: use the saved copy if there is one (fonts rarely change).
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(CACHE).then(cache =>
        cache.match(req).then(hit => hit || fetch(req).then(res => {
          if (res.ok || res.type === "opaque") cache.put(req, res.clone());
          return res;
        }))
      )
    );
    return;
  }

  // Anything else from another website (including the proxy): left alone.
  if (url.origin !== self.location.origin) return;
  // Cache only named public assets, never same-origin API responses or private data.
  if (!APP_PATHS.has(url.pathname)) return;

  // a catalog rebuilt from Supabase: the saved copy first, otherwise the app's own file exactly as before
  if (SB_PATHS.has(url.pathname) && req.mode !== 'navigate') {
    event.respondWith(caches.open(SB_CACHE).then(cache => cache.match(url.origin + url.pathname))
      .then(hit => hit && hit.headers.get("X-Momentum-Transform") === SB_TRANSFORM ? hit : appFile(event, req, url))
      .catch(() => appFile(event, req, url)));
    return;
  }

  // A file pinned to a build (?v=<build>, written into the page at build time) never changes, so the copy
  // already on the phone is used at once — repeat visits open instantly, and a new release has new URLs.
  const pin = url.searchParams.get('v');
  if (pin && pin !== 'local' && req.mode !== 'navigate') { event.respondWith(pinnedFile(req)); return; }

  // Fonts and pictures hardly ever change: the saved copy opens at once and is refreshed quietly for next time.
  if (req.mode !== 'navigate' && /\.(woff2?|ttf|png|jpe?g|svg|webp)$/i.test(url.pathname)) {
    const refresh = fetch(req, {cache: "no-cache"}).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); } return res; });
    event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || refresh));
    if (event.waitUntil) event.waitUntil(refresh.catch(() => {}));
    return;
  }

  event.respondWith(freshFile(event, req, url));
});

// A file pinned to a build: the same address always means the same content, so a copy saved by any version can be used
// straight away.
function pinnedFile(req) {
  return caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
}
// The app's own file, the usual way (a pinned address, or internet first with the saved copy as the safety net).
function appFile(event, req, url) {
  const pin = url.searchParams.get('v');
  return pin && pin !== 'local' ? pinnedFile(req) : freshFile(event, req, url);
}
// The app's own files: internet first, but never hang. If the network is slow (over 2.5 s)
// and a saved copy exists, show the saved copy at once; the fresh copy still updates the cache.
function freshFile(event, req, url) {
  const network = fetch(req, {cache: "no-cache"}).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
    return res;
  });
  try { if (event.waitUntil) event.waitUntil(network.catch(() => {})); } catch (_) {}   // may run after the first answer (Supabase-copy miss)
  // offline: the page itself if saved, otherwise the Hebrew app (English only for English pages) — brief P1-11
  const fallbackPage = /\/index\.html$/.test(url.pathname) || url.searchParams.get("lang") === "en" ? "./index.html" : "./indexH.html";
  const saved = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === "navigate" ? caches.match(fallbackPage) : undefined));
  return new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const hasTimer = typeof setTimeout === 'function';
    // pages wait a little longer for the fresh copy (an old page is what people notice); assets fall back sooner
  // ?v=<build> is the boot screen asking for the new version: wait for the network then, never the old copy
  // ?v=<build> on a page or a file means "this exact version": wait for it rather than showing an older saved copy
  // (an old copy next to a new page is what made the old screen flash). Files keep a long safety net so nothing hangs.
  const wantsFresh = url.searchParams.has('v');
  const wait = wantsFresh ? (req.mode === 'navigate' ? 0 : 9000) : (req.mode === 'navigate' ? 2500 : 2500);   // a weak connection shows the saved copy after 2.5 s; a newer release is offered in the app
  const timer = hasTimer && wait ? setTimeout(() => saved().then(finish), wait) : 0;
    const stop = () => { if (hasTimer) clearTimeout(timer); };
    network.then(r => { stop(); finish(r); })
      .catch(() => { stop(); saved().then(r => { if (r) finish(r); else if (!done) { done = true; resolve(typeof Response === 'function' ? Response.error() : undefined); } }); });
  });
}


// Generic notification click opens the private local action list.
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil(clients.openWindow(new URL("./my-journey.html#actions",self.location.href).href));
});

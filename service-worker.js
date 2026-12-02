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

const CACHE = "tc-v247-design";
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
  "./companion-plus.js", "./usage-stats.js", "./tools-plus.js", "./benefits-registry.js", "./vault-crypto.js", "./vault-client.js", "./vault-ui.js", "./safe-dom.js", "./illustrations.js", "./pdf-maker.js", "./cv-builder.js", "./interview-sim.js", "./profile-analyzer.js", "./mil-translate.js", "./mil-data.js", "./mil-ui.js", "./mil-ui.css", "./profile-store.js", "./localities.he.js", "./onboarding-copy.he.js", "./onboarding-logic.js", "./pre-discharge.js", "./onboarding-ui.js", "./onboarding-signup.css", "./path-store.js", "./path-copy.he.js", "./path-logic.js", "./path-ui.js", "./path.css", "./momentum-sans-regular.ttf", "./momentum-sans-bold.ttf", "./companion-plus.css", "./knowledge-base.js", "./knowledge-base-data.js", "./knowledge-base-full.json", "./journey-plus.js", "./journey-plus.css", "./momentum-theme.css", "./momentum-ui.css",
  "./benefits-updates.js",
  "./benefits-updates.css",
  "./benefits-updates.json",
  "./ai-consent.js",
  "./response-schema.js",
  "./skills-source.js",
  "./companion-safety.js",
  "./life-skills-ui.js",
  "./companion-mentor.jpeg",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./legal.html"
];

const APP_PATHS = new Set(APP_FILES.map(file => new URL(file, self.location.href).pathname));

// Install: save the app files.
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(APP_FILES.map(file => new Request(new URL(file, self.location.href), {cache: "reload"})))).then(() => self.skipWaiting())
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

  // The app's own files: internet first, but never hang. If the network is slow (over 2.5 s)
  // and a saved copy exists, show the saved copy at once; the fresh copy still updates the cache.
  const network = fetch(req, {cache: "no-cache"}).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
    return res;
  });
  const saved = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined));
  event.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const hasTimer = typeof setTimeout === 'function';
    // pages wait a little longer for the fresh copy (an old page is what people notice); assets fall back sooner
  // ?v=<build> is the boot screen asking for the new version: wait for the network then, never the old copy
  const wantsFresh = req.mode === 'navigate' && url.searchParams.has('v');
  const timer = hasTimer && !wantsFresh ? setTimeout(() => saved().then(finish), req.mode === 'navigate' ? 4500 : 2500) : 0;
    const stop = () => { if (hasTimer) clearTimeout(timer); };
    network.then(r => { stop(); finish(r); })
      .catch(() => { stop(); saved().then(r => { if (r) finish(r); else if (!done) { done = true; resolve(typeof Response === 'function' ? Response.error() : undefined); } }); });
  }));
  if (event.waitUntil) event.waitUntil(network.catch(() => {}));
});

// Generic notification click opens the private local action list.
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil(clients.openWindow(new URL("./my-journey.html#actions",self.location.href).href));
});

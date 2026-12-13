'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const PUBLIC_FILES = [
  'index.html', 'indexH.html', 'my-journey.html', 'skills-business.html',
  'onboarding.css', 'onboarding.js', 'chat-history.js', 'companion-home.js', 'companion-home.css',
  'companion-plus.js', 'task-canon.js', 'app-store.js', 'usage-stats.js', 'tools-plus.js', 'benefits-registry.js', 'vault-crypto.js', 'vault-client.js', 'vault-ui.js', 'safe-dom.js', 'illustrations.js', 'pdf-maker.js', 'cv-builder.js', 'interview-sim.js', 'profile-analyzer.js', 'mil-translate.js', 'mil-data.js', 'mil-ui.js', 'mil-ui.css', 'profile-store.js', 'localities.he.js', 'onboarding-copy.he.js', 'onboarding-copy.en.js', 'onboarding-logic.js', 'pre-discharge.js', 'onboarding-ui.js', 'onboarding-signup.css', 'onboarding-tickets.css', 'questionnaires-tickets.css', 'site-tickets.css', 'mobile-fit.css', 'boot-ticket.js', 'karantina-bold.woff', 'karantina-regular.woff', 'path-store.js', 'path-how.js', 'path-copy.he.js', 'path-copy.en.js', 'path-logic.js', 'path-ui.js', 'path.css', 'fonts.css', 'heebo.woff', 'frank-ruhl-libre.woff', 'fonts-OFL.txt', 'momentum-sans-regular.ttf', 'momentum-sans-bold.ttf', 'momentum-sans-OFL.txt', 'companion-plus.css', 'knowledge-base.js', 'knowledge-base-data.js', 'knowledge-base-full.json', 'journey-plus.js', 'journey-plus.css',
  'momentum-theme.css', 'momentum-ui.css', 'benefits-updates.js', 'benefits-updates.css', 'benefits-updates.json',
  'ai-consent.js', 'response-schema.js', 'skills-source.js', 'support-lines.js', 'companion-safety.js',
  'journey-store.js', 'journey-backup.js', 'journey-reminders.js', 'journey-rights.js',
  'journey-sync.js', 'journey-tools-ui.js', 'life-skills-ui.js', 'my-journey.js',
  'manifest.json', 'manifest.he.json', 'og-image.png', 'service-worker.js', 'apple-touch-icon.png', 'icon-192.png',
  'icon-512.png', 'companion-mentor.jpeg', 'welcome-hero.jpeg',
  'legal.html',
  // v6 databases (built by scripts/build-data-v6.cjs) and the pages that show them
  'catalogs-v6.js', 'data/benefits.v6.js', 'data/scholarships.v6.js', 'data/compass.v1.js', 'chat-sync.js', 'motion-plus.js', 'media/intro-he.mp4', 'media/intro-en.mp4', 'media/intro-he.jpg', 'media/intro-en.jpg', 'data/contacts.v6.js', 'data/catalog-transform.js', 'data/supabase-client.js', 'data/supabase-catalogs.js', 'data/site-overrides.v6.json',
  'data/bigtrip.v6.json', 'data/costliving.v6.json', 'data/courses.v6.json', 'data/deadlines.v6.json',
  'data/employers-center.v6.json', 'data/employers-haifa.v6.json', 'data/employers-jerusalem.v6.json', 'data/employers-north.v6.json',
  'data/employers-south.v6.json', 'data/employers-tel_aviv.v6.json', 'data/employers.v6.json', 'data/entrepreneurship.v6.json',
  'data/institutions.v6.json', 'data/mentoring.v6.json', 'data/milrecog.v6.json', 'data/prefwork.v6.json',
  'data/professions.v6.json', 'data/programs.v6.json', 'data/volunteering.v6.json', 'data/workerrights.v6.json'
];
function buildReview(root = path.resolve(__dirname, '..')) {
  root = fs.realpathSync(root);
  const output = path.resolve(root, 'dist');
  // Delete only the generated dist directory inside this repository. Never follow a link.
  if (path.relative(root, output) !== 'dist' || (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink())) {
    throw new Error('Refusing to replace an unexpected build directory');
  }
  fs.rmSync(output, {recursive:true, force:true});
  fs.mkdirSync(path.join(output, 'app'), {recursive:true});
  for (const file of PUBLIC_FILES) { fs.mkdirSync(path.dirname(path.join(output, 'app', file)), {recursive:true}); fs.copyFileSync(path.join(root, file), path.join(output, 'app', file)); }
  // A new directory gives every page and asset a fresh URL, outside the old /app/ worker scope.
  const fresh = path.join(output, 'companion-v2');
  fs.mkdirSync(fresh, {recursive:true});
  for (const file of PUBLIC_FILES) { fs.mkdirSync(path.dirname(path.join(fresh, file)), {recursive:true}); fs.copyFileSync(path.join(root, file), path.join(fresh, file)); }
  const revision = process.env.RENDER_GIT_COMMIT || '';
  const version = /^[a-f0-9]{40}$/.test(revision) ? revision.slice(0, 8) : 'local';
  for (const [directory, prefix] of [['app', 'tc-review-app-'], ['companion-v2', 'tc-companion-v2-']]) {
    const dir = path.join(output, directory);
    const workerPath = path.join(dir, 'service-worker.js');
    const worker = fs.readFileSync(workerPath, 'utf8')
      .replace(/const CACHE = "[^"]+";/, 'const CACHE = "' + prefix + version + '";') // any cache name, so bumping it never breaks the build
      .replace('k.startsWith("tc-")', directory === 'app'
        ? '(k.startsWith("tc-review-app-") || /^tc-v[0-9]/.test(k))'
        : 'k.startsWith("tc-companion-v2-")');
    // every script and stylesheet keeps its address until its own content changes, so after an update the phone
    // downloads only the files that changed (the build version alone would make every file look new)
    const hashOf = file => { try { return crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, file))).digest('hex').slice(0, 10); } catch (_) { return ''; } };
    const pins = {};
    for (const file of PUBLIC_FILES) if (/\.(js|css)$/.test(file) && file !== 'service-worker.js') { const h = hashOf(file); if (h) pins['./' + file] = h; }
    fs.writeFileSync(workerPath, worker.replace('const PINNED = {};', 'const PINNED = ' + JSON.stringify(pins) + ';'));
    for (const [file, label] of [['index.html', 'Version'], ['indexH.html', 'גרסה']]) {
      const entry = path.join(dir, file);
      const html = fs.readFileSync(entry, 'utf8');
      const footer = `<footer data-build="${version}" class="dev-only" style="text-align:center;padding:4px;font-size:.8rem">${label} <bdi>${version}</bdi></footer>`;
      // mp-build lets the boot screen tell, before anything is shown, whether this page is the live version
      // every script and stylesheet of this page is asked for at this exact version, so a new page never runs with old files
      const pinned = html.replace(/(\s(?:src|href)=")\.\/([^"?#]+\.(?:js|css))"/g, (m, attr, file) => attr + './' + file + '?v=' + (pins['./' + file] || version) + '"');
      fs.writeFileSync(entry, pinned.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n<meta name="mp-build" content="' + version + '">').replaceAll('</main>', footer + '</main>'));
    }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(fresh, 'manifest.json'), 'utf8'));
  manifest.name = 'Transition Companion V2';
  manifest.short_name = 'Companion V2';
  manifest.start_url = './indexH.html';
  fs.writeFileSync(path.join(fresh, 'manifest.json'), JSON.stringify(manifest, null, 2)+'\n');
  // Preserve every app entry point and relative link under /app/. Start new visits in Hebrew.
  fs.writeFileSync(path.join(output, 'index.html'), `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=./app/indexH.html">
<meta name="description" content="מומנטום – המלווה לחיילים משוחררים ולבוגרי שירות לאומי: זכויות, כסף, עבודה, לימודים ותמיכה.">
<meta property="og:type" content="website"><meta property="og:locale" content="he_IL"><meta property="og:site_name" content="מומנטום">
<meta property="og:title" content="מומנטום – המלווה לחיילים משוחררים"><meta property="og:description" content="זכויות, כסף, עבודה, לימודים ותמיכה אחרי השירות – במקום אחד.">
<meta property="og:image" content="https://transition-companion-review.onrender.com/app/og-image.png"><meta name="twitter:card" content="summary_large_image">
<title>מומנטום – המלווה לחיילים משוחררים</title>
<meta name="theme-color" content="#F3ECE0">
<style>html{background:#F3ECE0;color-scheme:light}body{margin:0;visibility:hidden}html.dark{background:#131915}</style>
<noscript><style>body{visibility:visible;font-family:system-ui,sans-serif;padding:24px}</style></noscript>
<script>/* go to the app before anything is drawn: this page itself is never seen (owner, Dec 2026: no flash of an old screen) */
(function(){try{var p=JSON.parse(localStorage.getItem('momentum-companion-plus-v1')||'{}');if(p.theme==='dark')document.documentElement.className='dark';}catch(e){}
location.replace(new URL('./app/indexH.html'+location.search+location.hash,location.href).href);})();</script></head><body>
<noscript><p>האפליקציה צריכה JavaScript. בכל מקרה, לעזרה דחופה: ער"ן 1201 · נפש אחת ‎*8944 · מד"א 101 · משטרה 100.</p></noscript>
<p><a href="./app/indexH.html">פתיחת מומנטום בעברית</a></p><p><a href="./app/index.html?lang=en" lang="en" dir="ltr">Open in English</a></p>
</body></html>\n`, 'utf8');
  // Friendly 404 for unmatched routes (Render serves /404.html): a Hebrew sentence and a link home,
  // never a blank "Not Found".
  fs.writeFileSync(path.join(output, '404.html'), `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>הדף לא נמצא</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F5F1E9;color:#1B3529;font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;text-align:center;padding:24px}main{max-width:420px}h1{font-size:22px;margin:0 0 10px}p{font-size:16px;line-height:1.6;color:#2F5A46;margin:0 0 20px}a{display:inline-block;background:#2F5A46;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:700}a.en{background:none;color:#2F5A46;text-decoration:underline;padding:8px;font-weight:400;font-size:14px}</style></head>
<body><main><h1>הדף לא נמצא</h1><p>הכתובת הזאת לא קיימת, אבל אפשר לחזור למסך הבית ולהמשיך מכאן.</p>
<p><a href="/app/indexH.html">חזרה למומנטום</a></p>
<p><a class="en" href="/app/index.html?lang=en" lang="en" dir="ltr">Page not found — open the Companion</a></p></main></body></html>\n`, 'utf8');
  // review environment: not for search engines (brief P1-24); the production site can drop this
  fs.writeFileSync(path.join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf8');
  const info = {app:'transition-companion-review', commit:/^[a-f0-9]{40}$/.test(revision) ? revision : null, builtAt:new Date().toISOString()};
  fs.writeFileSync(path.join(output, 'build-info.json'), JSON.stringify(info, null, 2)+'\n');
  return {output, files:PUBLIC_FILES.length, info};
}
if (require.main === module) {
  const result = buildReview();
  console.log(`Built ${result.files} public app assets in dist/app, a Hebrew entry page and build-info.json.`);
}
module.exports = {buildReview, PUBLIC_FILES};

/* Anonymous usage counting, opt-in.
   - Nothing is counted or sent before the user agrees, and withdrawing stops it at once.
   - Only totals leave the device: [event, key, count] plus language and device type.
     No name, no ID, no message text, no dates of birth or service, no Journey content.
   - Disabled entirely when no counter address is configured, or when the browser
     signals Global Privacy Control / Do Not Track. */
(function (root) {
  'use strict';
  const CONSENT_KEY = 'momentum-stats-consent-v1';
  const STATE_KEY = 'momentum-stats-state-v1';
  const FLUSH_MS = 30000;
  const meta = root.document && document.querySelector('meta[name="momentum-stats"]');
  const URL_ = String(root.MOMENTUM_STATS_URL || (meta && meta.content) || '').trim();
  const optedOutByBrowser = !!(root.navigator && (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'));
  const enabled = /^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(URL_) && !optedOutByBrowser;

  function lsGet(k) { try { return JSON.parse(root.localStorage.getItem(k) || 'null'); } catch (_) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function lsDel(k) { try { root.localStorage.removeItem(k); } catch (_) {} }
  const lang = () => (document.documentElement.lang || '').slice(0, 2) === 'en' ? 'en' : 'he';
  const he = () => lang() === 'he';
  const tr = (en, hebrew) => he() ? hebrew : en;
  function device() {
    const w = Math.min(screen.width || innerWidth, screen.height || innerHeight);
    const touch = matchMedia && matchMedia('(pointer: coarse)').matches;
    return !touch ? 'desktop' : w >= 600 ? 'tablet' : 'mobile';
  }
  function consent() { const c = lsGet(CONSENT_KEY); return c && c.status; }
  function allowed() { return enabled && consent() === 'granted'; }

  /* ---------- Queue ---------- */
  let queue = new Map();
  const onceThisPage = new Set();
  const started = Date.now(); let screens = 1;
  function track(event, key, opts) {
    if (!allowed()) return;
    if (event === 'page') screens++;
    key = key == null ? '-' : String(key).slice(0, 60);
    const id = event + '\u0001' + key;
    if (opts && opts.once) { if (onceThisPage.has(id)) return; onceThisPage.add(id); }
    queue.set(id, Math.min(50, (queue.get(id) || 0) + 1));
    persistQueue();
  }
  function persistQueue() { const s = lsGet(STATE_KEY) || {}; s.q = [...queue]; lsSet(STATE_KEY, s); }
  function restoreQueue() { const s = lsGet(STATE_KEY); if (s && Array.isArray(s.q)) queue = new Map(s.q.filter(x => Array.isArray(x) && typeof x[0] === 'string' && Number.isInteger(x[1]))); }
  function flush(useBeacon) {
    if (!allowed() || !queue.size) return;
    const events = [...queue].slice(0, 80).map(([id, n]) => { const [e, k] = id.split('\u0001'); return [e, k, n]; });
    const body = JSON.stringify({v: 1, lang: lang(), device: device(), events});
    const sent = events.map(([e, k]) => e + '\u0001' + k);
    const clear = () => { sent.forEach(id => queue.delete(id)); persistQueue(); };
    const target = URL_.replace(/\/+$/, '') + '/v1/events';
    try {
      if (useBeacon && navigator.sendBeacon && navigator.sendBeacon(target, new Blob([body], {type: 'text/plain'}))) { clear(); return; }
      fetch(target, {method: 'POST', body, headers: {'Content-Type': 'text/plain'}, keepalive: true, credentials: 'omit', mode: 'cors'})
        .then(r => { if (r.ok || r.status === 400 || r.status === 413) clear(); }).catch(() => {});
    } catch (_) {}
  }

  /* ---------- Active users without any identifier ----------
     The device remembers only the last day/week/month it reported, and whether
     it has ever reported. The server never sees anything that links two days. */
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
    return y + '-W' + w;
  }
  function presence() {
    const d = new Date(), today = d.toISOString().slice(0, 10), week = isoWeek(d), month = today.slice(0, 7);
    const s = lsGet(STATE_KEY) || {};
    if (!s.seen) track('source', source());
    if (s.day !== today) { track('active_day', s.seen ? 'return' : 'new');
      if (!s.first) s.first = today;
      track('age', ageBucket(s.first, today)); s.day = today; s.seen = 1;
      const standalone = (matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
      track('display', standalone ? 'standalone' : 'browser');
      track('os', os());
      prefs().forEach(p => track('pref', p)); }
    if (s.week !== week) { track('active_week'); s.week = week; }
    if (s.month !== month) { track('active_month'); s.month = month; }
    s.q = [...queue]; lsSet(STATE_KEY, s);
  }

  /* The device keeps only its own first-visit date, to report "back after N days" as a bucket. */
  function ageBucket(first, today) {
    const d = Math.round((Date.parse(today) - Date.parse(first)) / 86400000);
    return d <= 0 ? 'd0' : d < 7 ? 'd1_6' : d < 30 ? 'w1_4' : d < 90 ? 'm1_3' : 'm3plus';
  }
  function os() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android'
      : /Windows/.test(ua) ? 'windows' : /Macintosh/.test(ua) ? 'mac' : /Linux|CrOS/.test(ua) ? 'linux' : 'other';
  }
  /* Where the first visit came from, as a category only (never the full address). */
  function source() {
    let p = ''; try { p = (new URL(location.href).searchParams.get('utm_source') || '').toLowerCase(); } catch (_) {}
    let host = ''; try { host = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch (_) {}
    const t = p + ' ' + host;
    const known = [['whatsapp', /whatsapp|wa\.me/], ['facebook', /facebook|fb\.|messenger/], ['instagram', /instagram/], ['tiktok', /tiktok/],
      ['telegram', /telegram|t\.me/], ['google', /google/], ['x', /(^|\s|\.)x\.com|twitter|t\.co/], ['linkedin', /linkedin|lnkd/], ['email', /mail|outlook/]];
    const hit = known.find(([, re]) => re.test(t));
    return hit ? hit[0] : (!host || host === location.hostname) && !p ? 'direct' : 'other';
  }
  function prefs() {
    let P = {}; try { P = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}') || {}; } catch (_) {}
    const out = [P.theme === 'dark' ? 'theme_dark' : 'theme_light'];
    if (P.infoOnly) out.push('info_only');
    if (P.reduceMotion || P.motion === 'reduce') out.push('motion_reduce');
    if (P.textSize && P.textSize !== 'normal') out.push('text_large');
    if (P.onboarded) out.push('onboarded');
    return out;
  }
  /* AI reply outcome and waiting time, in buckets. */
  function ai(outcome, ms) {
    track('ai', ['ok', 'error', 'timeout', 'canceled', 'offline'].includes(outcome) ? outcome : 'error');
    if (outcome === 'ok' && ms >= 0) track('ai_time', ms < 5000 ? 'lt5' : ms < 15000 ? '5_15' : ms < 30000 ? '15_30' : 'gt30');
  }

  /* ---------- Chat topic: classified on the device, only the category is sent ---------- */
  const TOPICS = [
    ['mind', /לחץ|חרד|עצוב|בדיד|לא מרגיש|קשה לי|דיכא|ישן|שינה|נפש|טראומ|פוסט|anxi|stress|sad|lonely|depress|sleep|trauma|ptsd|mental|feel/i],
    ['studies', /לימוד|ללמוד|תואר|מכינה|בגרות|פסיכומטר|מלג|ממדים|אוניברס|מכלל|קורס|study|degree|universit|college|scholar|course|psychometric|mechina|bagrut/i],
    ['work', /עבוד|לעבוד|עובד|קורות חיים|ראיון|משרה|מעסיק|שכר|job|work|cv|resume|interview|salary|employ|career/i],
    ['money', /כסף|פיקדון|מענק|חיסכון|תקציב|הלוואה|מס\b|נקודות זיכוי|money|deposit|grant|saving|budget|loan|tax/i],
    ['rights', /זכו|מגיע לי|הטב|ביטוח לאומי|ארנונה|אבטלה|תחבורה|רב.?קו|right|entitle|benefit|insurance|arnona|unemploy|transport/i]
  ];
  function topicOf(text) { const t = String(text || ''); const hit = TOPICS.find(([, re]) => re.test(t)); return hit ? hit[0] : 'other'; }

  /* ---------- Automatic signals (only after consent) ---------- */
  function wire() {
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) {
        const b = e.target.closest && e.target.closest('.plus-sch button');
        if (b) { const n = b.closest('.plus-sch').querySelector('.plus-sch-top strong'); if (n) track('sch', n.textContent.trim().slice(0, 60)); }
        return;
      }
      if (a.closest('[data-no-track]')) return; /* E13: honour an explicit opt-out on sensitive links (e.g. wellbeing/crisis numbers) */
      const href = a.getAttribute('href') || '';
      if (/^tel:/i.test(href)) { track('call', 'support-line'); return; }
      let u; try { u = new URL(a.href, location.href); } catch (_) { return; }
      if (!/^https?:$/.test(u.protocol) || u.host === location.host) return;
      track('link', u.hostname.replace(/^www\./, '').toLowerCase());
      const card = a.closest('.plus-sch'); if (card) { const n = card.querySelector('.plus-sch-top strong'); if (n) track('sch', n.textContent.trim().slice(0, 60)); }
    }, true);
    document.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('#btnVoice, #btnMic, .plus-today-check, [data-voice], .voice-btn');
      if (!t) return;
      if (t.id === 'btnMic') track('voice', 'listen');
      else if (t.classList.contains('plus-today-check')) { if (t.getAttribute('aria-pressed') !== 'true') track('today', 'done'); }
      else track('voice', 'speak');
    }, true);
    const searched = new Set();
    document.addEventListener('input', e => {
      const i = e.target;
      if (!i || i.type !== 'search' || !i.value || i.value.length < 2) return;
      const key = (i.id || (i.closest('[id]') && i.closest('[id]').id) || 'search').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 30) || 'search';
      if (searched.has(key)) return; searched.add(key); setTimeout(() => searched.delete(key), 60000);
      track('search', /^[a-zA-Z]/.test(key) ? key : 's' + key);
    }, true);
    document.addEventListener('toggle', e => {
      const d = e.target; if (d && d.open && d.matches && d.matches('details[data-right]')) track('right', d.getAttribute('data-right'));
    }, true);
    let errors = 0;
    root.addEventListener('error', e => {
      if (errors >= 5 || !e.filename) return;
      let f; try { f = new URL(e.filename); } catch (_) { return; }
      if (f.host !== location.host) return;
      errors++; track('error', (f.pathname.split('/').pop() || 'page').slice(0, 40) + ':' + (e.lineno || 0));
    });
    // promise failures are counted too (brief P2-22) — only the file name, never the message
    root.addEventListener('unhandledrejection', e => {
      if (errors >= 5) return;
      errors++;
      let where = 'promise';
      try { const st = String(e && e.reason && e.reason.stack || ''); const m = st.match(/\/([\w.-]+\.js):(\d+)/); if (m) where = m[1].slice(0, 40) + ':' + m[2]; } catch (_) {}
      track('error', where);
    });
    root.addEventListener('appinstalled', () => track('install'));
    root.addEventListener('offline', () => track('offline', '-', {once: true}));
    if (navigator.onLine === false) track('offline', '-', {once: true});
    root.addEventListener('load', () => setTimeout(() => {
      try { const n = performance.getEntriesByType('navigation')[0]; const ms = n && n.loadEventEnd > 0 ? n.loadEventEnd : 0;
        if (ms) track('perf', ms < 2000 ? 'fast' : ms < 5000 ? 'ok' : ms < 10000 ? 'slow' : 'very_slow'); } catch (_) {}
    }, 0));
    let sessionDone = false;
    function endSession() {
      if (sessionDone) return; sessionDone = true;
      const min = (Date.now() - started) / 60000;
      track('session', min < 1 ? 'lt1' : min < 5 ? '1_5' : min < 15 ? '5_15' : 'gt15');
      track('depth', screens <= 1 ? '1' : screens <= 3 ? '2_3' : screens <= 7 ? '4_7' : '8plus');
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { endSession(); flush(true); } else sessionDone = false; });
    root.addEventListener('pagehide', () => { endSession(); flush(true); });
    setInterval(() => { if (!document.hidden) flush(false); }, FLUSH_MS);   // no background work while the tab is hidden
  }

  /* ---------- Asking, once, after onboarding ---------- */
  const STYLE = '#ms-ask{position:fixed;inset:auto 12px calc(84px + env(safe-area-inset-bottom)) 12px;z-index:60;max-width:520px;margin-inline:auto;padding:16px;border-radius:18px;background:var(--m-surface,#fffaf3);color:inherit;border:1px solid rgba(60,40,30,.16);box-shadow:0 12px 40px rgba(30,20,10,.18);font:inherit;animation:msIn .35s ease-out both}'
    + '#ms-ask h2{margin:0 0 6px;font-size:17px}#ms-ask p{margin:0 0 10px;line-height:1.5;font-size:14px}#ms-ask details{margin:0 0 12px;font-size:13px}#ms-ask summary{cursor:pointer;font-weight:700}'
    + '#ms-ask ul{margin:8px 0 0;padding-inline-start:18px;line-height:1.5}#ms-ask .ms-row{display:flex;gap:8px;flex-wrap:wrap}#ms-ask button{min-height:44px;padding:0 16px;border-radius:999px;font:inherit;font-weight:700;cursor:pointer;border:1px solid rgba(60,40,30,.2);background:transparent;color:inherit}'
    + '#ms-ask button.ms-yes{background:#2F5A46;color:#fff;border-color:#2F5A46}'
    + 'html.ms-asking body{padding-bottom:var(--ms-ask-h,0px)}html.ms-asking #plusToast{bottom:calc(var(--ms-ask-h,0px) + 96px + env(safe-area-inset-bottom))}'
    + 'html[data-theme="dark"] #ms-ask{background:#2b2522;border-color:rgba(255,255,255,.14)}'
    + '@keyframes msIn{from{opacity:0;transform:translateY(12px)}}@media (prefers-reduced-motion:reduce){#ms-ask{animation:none}}';
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => { if (k === 'onclick') n.onclick = v; else n.setAttribute(k, v); });
    kids.flat().forEach(k => k != null && n.append(k)); return n;
  }
  function details() {
    const items = he()
      ? ['באילו מסכים, כלים ונושאים משתמשים (למשל "זכויות", "קורות חיים").', 'נושא כללי של שאלה בצ\'אט, בלי הטקסט עצמו, ואם תשובת ה-AI הצליחה וכמה זמן לקחה.', 'מצב הרוח שבחרת (1 עד 5), כמספר בלבד.', 'על אילו מלגות וקישורים חיצוניים לוחצים (שם המלגה או שם האתר בלבד), ושנלחץ מספר טלפון מתוך האפליקציה (בלי איזה).', 'שפה, סוג מכשיר ומערכת הפעלה, מאיפה הגעת בפעם הראשונה (למשל וואטסאפ), וכמה זמן עבר מהביקור הראשון.', 'מהירות טעינה, אורך ביקור ותקלות טכניות.', 'לא נשלחים שם, פרטי שירות, תוכן שיחות, פרטי המסע או מזהה כלשהו.']
      : ['Which screens, tools and topics are used (for example "rights", "CV").', 'The general topic of a chat question, never the text, and whether the AI reply worked and how long it took.', 'The mood you picked (1 to 5), as a number only.', 'Which scholarships and outside links are opened (the scholarship or site name only), and that a phone number in the app was tapped (not which one).', 'Language, device type and operating system, where your first visit came from (for example WhatsApp), and how long since your first visit.', 'Loading speed, visit length and technical errors.', 'No name, service details, chat content, Journey details or any identifier is sent.'];
    // where it is kept, for how long, that it's optional, who runs it and where to read more (privacy notice)
    const who = el('p', {}, tr('Kept as daily totals on our server on Render (USA) for 400 days. Optional — saying no changes nothing in the app. Run by Momentum, the companion for discharged soldiers · momentum.companion.app@gmail.com · ',
      'נשמר כסיכום יומי בשרת שלנו ב-Render (ארה״ב) למשך 400 יום. לא חובה — סירוב לא משנה כלום באפליקציה. מפעיל השירות: מומנטום – המלווה לחיילים משוחררים · momentum.companion.app@gmail.com · '),
      el('a', {href: './legal.html', target: '_blank', rel: 'noopener'}, tr('Privacy policy', 'מדיניות הפרטיות')));
    return el('details', {}, el('summary', {}, tr('What is counted?', 'מה נספר?')), el('ul', {}, items.map(t => el('li', {}, t))), who);
  }
  function decide(status) {
    lsSet(CONSENT_KEY, {status, at: new Date().toISOString().slice(0, 10)});
    if (status === 'granted') { restoreQueue(); presence(); flush(false); }
    else { queue.clear(); lsDel(STATE_KEY); }
  }
  function ask() {
    if (!enabled || consent() || document.getElementById('ms-ask')) return;
    if (!document.getElementById('ms-style')) document.head.append(el('style', {id: 'ms-style'}, STYLE));
    const box = el('aside', {id: 'ms-ask', role: 'dialog', 'aria-labelledby': 'ms-ask-t', dir: he() ? 'rtl' : 'ltr', lang: lang()},
      el('h2', {id: 'ms-ask-t'}, tr('Help us improve the Companion?', 'לעזור לנו לשפר את המלווה?')),
      el('p', {}, tr('We would like to count, anonymously, which parts of the app are used. Nothing personal is sent, and you can stop anytime in Settings.', 'נשמח לספור, בלי לדעת מי משתמש, באילו חלקים באפליקציה משתמשים. שום דבר אישי לא נשלח, ואפשר להפסיק בכל רגע בהגדרות.')),
      details(),
      el('div', {class: 'ms-row'},
        el('button', {type: 'button', class: 'ms-yes', onclick: () => { decide('granted'); done(); }}, tr('Yes, count anonymously', 'כן, אפשר לספור')),
        el('button', {type: 'button', onclick: () => { decide('declined'); done(); }}, tr('No thanks', 'לא, תודה'))));
    // P1-9: the page gets room under it, so the question never hides today's card or a message
    const root = document.documentElement;
    function done() { box.remove(); root.style.removeProperty('--ms-ask-h'); root.classList.remove('ms-asking'); }
    document.body.append(box);
    try { root.style.setProperty('--ms-ask-h', (box.offsetHeight + 16) + 'px'); root.classList.add('ms-asking'); } catch (_) {}
  }
  function settings() {
    if (!enabled) return;
    const old = document.getElementById('ms-settings'); if (old) old.remove();
    const on = consent() === 'granted';
    const status = el('p', {role: 'status'});
    const d = el('dialog', {id: 'ms-settings', dir: he() ? 'rtl' : 'ltr', lang: lang(), 'aria-labelledby': 'ms-set-t', style: 'max-width:480px;border-radius:16px;padding:18px'},
      el('h2', {id: 'ms-set-t', style: 'margin-top:0'}, tr('Anonymous usage counting', 'ספירה אנונימית')),
      el('p', {id: 'ms-state'}, on ? tr('Counting is on. Only anonymous totals are sent.', 'הספירה פעילה. נשלחים רק סכומים אנונימיים.') : tr('Counting is off. Nothing is sent.', 'הספירה כבויה. שום דבר לא נשלח.')),
      details(), status,
      el('div', {style: 'display:flex;gap:8px;flex-wrap:wrap'},
        el('button', {type: 'button', class: 'plus-btn primary', id: 'ms-toggle', onclick: () => {
          if (consent() === 'granted') { decide('withdrawn'); status.textContent = tr('Stopped. Nothing more will be sent.', 'הופסק. שום דבר נוסף לא יישלח.'); }
          else { decide('granted'); status.textContent = tr('Thank you. Counting is on.', 'תודה. הספירה פעילה.'); }
          d.querySelector('#ms-state').textContent = consent() === 'granted' ? tr('Counting is on. Only anonymous totals are sent.', 'הספירה פעילה. נשלחים רק סכומים אנונימיים.') : tr('Counting is off. Nothing is sent.', 'הספירה כבויה. שום דבר לא נשלח.');
          d.querySelector('#ms-toggle').textContent = consent() === 'granted' ? tr('Stop counting', 'להפסיק את הספירה') : tr('Turn counting on', 'להפעיל ספירה');
        }}, on ? tr('Stop counting', 'להפסיק את הספירה') : tr('Turn counting on', 'להפעיל ספירה')),
        el('button', {type: 'button', class: 'plus-btn', onclick: () => d.close()}, tr('Close', 'סגירה'))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  /* Ask only on the main app's home, after onboarding, and not over another dialog. */
  // the question appears only on Home, after the person has done something, never over another layer (brief P1-9)
  let interacted = false;
  try { root.addEventListener('pointerdown', () => { interacted = true; }, {once: true, capture: true}); root.addEventListener('keydown', () => { interacted = true; }, {once: true, capture: true}); } catch (_) {}
  function maybeAsk() {
    if (!enabled || consent()) return;
    let P = null; try { P = JSON.parse(localStorage.getItem('momentum-companion-plus-v1') || '{}'); } catch (_) {}
    if (!P || !P.onboarded) return;
    // never in the same visit as signing up (questionnaire → guidance → site tour) — that visit is busy enough;
    // the question waits for the next visit
    try { if (sessionStorage.getItem('mp-signup-session')) return; } catch (_) {}
    const hub = document.getElementById('companionHomeHub');
    const drawer = document.getElementById('drawer'), pageEl = document.getElementById('plusPage');
    const busy = !interacted || !hub || hub.hidden || document.querySelector('dialog[open]') || document.documentElement.classList.contains('mp-onb')
      || (drawer && drawer.classList.contains('on')) || (pageEl && !pageEl.hidden)
      || document.documentElement.classList.contains('mp-sheet-open') || document.documentElement.classList.contains('mp-booting')
      || (window.MomentumPlus && window.MomentumPlus.tourBusy && window.MomentumPlus.tourBusy());
    if (busy) {
      // While onboarding or the splash is still open, keep checking without spending the retry budget,
      // so the ask still appears once the user reaches Home, even if onboarding took over two minutes.
      const stillOnboarding = document.documentElement.classList.contains('mp-onb') || document.documentElement.classList.contains('mp-booting') || !!(window.MomentumPlus && window.MomentumPlus.tourBusy && window.MomentumPlus.tourBusy());
      if (stillOnboarding) { setTimeout(maybeAsk, 20000); return; }
      if ((maybeAsk.tries = (maybeAsk.tries || 0) + 1) < 12) setTimeout(maybeAsk, 20000);
      return;
    }
    ask();
  }

  if (enabled) {
    wire();
    if (allowed()) { restoreQueue(); presence(); }
    root.addEventListener('load', () => setTimeout(maybeAsk, 6000));
  }
  root.MomentumStats = {track, flush, settings, ask, topicOf, ai, enabled: () => enabled, consent};
})(window);

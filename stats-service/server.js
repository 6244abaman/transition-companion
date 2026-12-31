"use strict";

/* Anonymous usage counter for the Companion, plus the team dashboard.
   It stores only daily totals: (day, event, key, language, device) -> count.
   No identifiers, no IP addresses, no user agents, no free text written by soldiers.
   Counts arrive only from browsers whose user opted in (see usage-stats.js). */
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { createVault } = require("../vault-service/server.js");

const MAX_BODY = 8 * 1024;
const MAX_EVENTS = 80;
const MAX_COUNT = 50;
const MAX_KEYS_PER_EVENT_DAY = 200;
const RETENTION_DAYS = 400;
const SESSION_HOURS = 12;
const TZ = "Asia/Jerusalem";

/* Every accepted event and the keys it may carry. Anything else is dropped. */
const HOST = /^(?=.{3,64}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const EVENTS = {
  active_day: ["new", "return"],
  active_week: ["-"],
  active_month: ["-"],
  display: ["standalone", "browser"],
  install: ["-"],
  page: /^[a-z][a-zA-Z0-9]{1,23}$/,
  right: /^[a-z][a-z0-9_]{1,39}$/,
  chat: ["rights", "money", "work", "studies", "mind", "other"],
  ai_consent: ["granted", "declined", "withdrawn"],
  onb: ["step1", "step2", "step3", "step4", "done", "skip"],
  // the sign-up questionnaire (Dec 2026): start → each question reached → done; "later" on the welcome, "stop" mid-way
  signup: ["start", "later", "stop", "done", "q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10", "q11", "q12"],
  // personal guidance: opened → a plan was shown → its steps were saved as "My tasks"
  guided: ["start", "plan", "tasks"],
  // "My tasks": a task ticked off
  tasks: ["done"],
  // "My Path": a path created (by goal type), several at once, a step marked done, the money split opened
  path: ["create_degree", "create_job", "create_travel", "create_business", "create_marriage", "create_money", "create_multi_2", "create_multi_3", "create_multi_4", "create_multi_5", "create_multi_6", "step_done", "moneysplit"],
  sch: /^[\p{L}\p{N}][\p{L}\p{N} .,'"()\-–]{1,59}$/u,
  link: HOST,
  call: /^[*0-9][0-9-]{1,15}$/,
  cv: ["open", "pdf", "ai", "journey"],
  sim: ["start", "done"],
  skills: ["start", "done", "add_cv", "all36"],
  journey: ["open", "add_goals", "add_actions", "add_education", "add_cvs", "add_skills", "done_goals", "done_actions", "done_education", "pdf", "share"],
  error: /^[a-z0-9_.-]{1,40}:\d{1,6}$/i,
  mood: ["1", "2", "3", "4", "5"],
  today: ["done"],
  share: ["app"],
  voice: ["speak", "listen"],
  search: /^[a-zA-Z][a-zA-Z0-9_-]{1,29}$/,
  ai: ["ok", "error", "timeout", "canceled", "offline"],
  ai_time: ["lt5", "5_15", "15_30", "gt30"],
  perf: ["fast", "ok", "slow", "very_slow"],
  offline: ["-"],
  session: ["lt1", "1_5", "5_15", "gt15"],
  depth: ["1", "2_3", "4_7", "8plus"],
  source: ["direct", "whatsapp", "facebook", "instagram", "tiktok", "telegram", "google", "x", "linkedin", "email", "other"],
  os: ["ios", "android", "windows", "mac", "linux", "other"],
  age: ["d0", "d1_6", "w1_4", "m1_3", "m3plus"],
  pref: ["theme_dark", "theme_light", "info_only", "motion_reduce", "text_large", "onboarded"]
};
const LANGS = new Set(["he", "en"]);
const DEVICES = new Set(["mobile", "tablet", "desktop"]);

function validKey(event, key) {
  const rule = EVENTS[event];
  if (!rule || typeof key !== "string") return false;
  return Array.isArray(rule) ? rule.includes(key) : rule.test(key);
}

const israelDay = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
function dayOf(ms) { return israelDay.format(new Date(ms)); }
function daysBack(n, now = Date.now()) { return dayOf(now - n * 86400000); }

/* ---------- Password ----------
   ADMIN_PASSWORD_HASH has the form scrypt$<salt-hex>$<hash-hex>.
   Make one with: node stats-service/hash-password.js "the password" */
function hashPassword(password, salt = crypto.randomBytes(16)) {
  const hash = crypto.scryptSync(String(password), salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}
function checkPassword(password, stored) {
  const m = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(String(stored || ""));
  if (!m || typeof password !== "string" || !password || password.length > 200) return false;
  const got = crypto.scryptSync(password, Buffer.from(m[1], "hex"), 32, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(got, Buffer.from(m[2], "hex"));
}

function createApp(options = {}) {
  const env = { ...process.env, ...options.env };
  const now = options.now || (() => Date.now());
  const origins = new Set(String(env.ALLOWED_ORIGINS || "https://transition-companion-review.onrender.com,http://127.0.0.1:43127")
    .split(",").map(x => x.trim()).filter(Boolean));
  const passwordHash = env.ADMIN_PASSWORD_HASH || "";
  const secret = env.ADMIN_SESSION_SECRET ? Buffer.from(env.ADMIN_SESSION_SECRET) : crypto.randomBytes(32);
  const secureCookie = env.INSECURE_COOKIE !== "1";
  const trustProxy = env.TRUST_PROXY === "1" || env.RENDER === "true";

  const dbPath = options.dbPath || env.STATS_DB_PATH || path.join(__dirname, "data", "stats.sqlite");
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  /* The encrypted backup (vault-service) lives here too, under /vault, on the same persistent disk
     (<disk>/vault next to the stats file) — no second service. It stores only locked blobs; see
     vault-service/server.js. Off when the stats file is in memory (tests) unless VAULT_DATA_DIR is
     given, or when VAULT_DISABLED=1. The local Windows app's address may back up too. */
  const vaultDir = env.VAULT_DATA_DIR || (dbPath !== ":memory:" ? path.join(path.dirname(dbPath), "vault") : "");
  const vault = env.VAULT_DISABLED === "1" || !vaultDir ? null : createVault({
    dataDir: vaultDir,
    origins: String(env.VAULT_ALLOWED_ORIGINS || [...origins, "http://127.0.0.1:43127", "http://localhost:43127"].join(",")).split(","),
    ipOf: req => clientAddress(req)
  });
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS counts (
      day TEXT NOT NULL, event TEXT NOT NULL, key TEXT NOT NULL,
      lang TEXT NOT NULL, device TEXT NOT NULL, n INTEGER NOT NULL,
      PRIMARY KEY (day, event, key, lang, device)
    ) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS counts_event_day ON counts(event, day);`);
  const addStmt = db.prepare(`INSERT INTO counts(day,event,key,lang,device,n) VALUES(?,?,?,?,?,?)
    ON CONFLICT(day,event,key,lang,device) DO UPDATE SET n = n + excluded.n`);
  const keyCountStmt = db.prepare("SELECT COUNT(DISTINCT key) AS k FROM counts WHERE day=? AND event=?");
  const keyExistsStmt = db.prepare("SELECT 1 FROM counts WHERE day=? AND event=? AND key=? LIMIT 1");
  function prune() { db.prepare("DELETE FROM counts WHERE day < ?").run(daysBack(RETENTION_DAYS, now())); }
  prune();
  const pruneTimer = setInterval(prune, 6 * 3600 * 1000); pruneTimer.unref();

  /* ---------- Rate limits (memory only, addresses are never stored) ---------- */
  const buckets = new Map();
  function limited(kind, addr, max, windowMs) {
    const k = kind + "|" + addr, t = now();
    const list = (buckets.get(k) || []).filter(x => t - x < windowMs);
    if (list.length >= max) { buckets.set(k, list); return true; }
    list.push(t); buckets.set(k, list); return false;
  }
  const sweep = setInterval(() => { const t = now(); for (const [k, v] of buckets) { const r = v.filter(x => t - x < 3600000); r.length ? buckets.set(k, r) : buckets.delete(k); } }, 600000); sweep.unref();
  function clientAddress(req) {
    if (trustProxy) {
      const hops = String(req.headers["x-forwarded-for"] || "").split(",").map(x => x.trim()).filter(Boolean);
      if (hops.length) return hops[hops.length - 1];
    }
    return req.socket.remoteAddress || "unknown";
  }

  /* ---------- Sessions: signed, expiring cookie ---------- */
  function sign(payload) { return crypto.createHmac("sha256", secret).update(payload).digest("base64url"); }
  function makeSession() { const p = Buffer.from(JSON.stringify({ exp: now() + SESSION_HOURS * 3600000, n: crypto.randomBytes(8).toString("hex") })).toString("base64url"); return p + "." + sign(p); }
  function readSession(req) {
    const m = /(?:^|;\s*)ms_admin=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/.exec(req.headers.cookie || "");
    if (!m) return false;
    const want = Buffer.from(sign(m[1])), got = Buffer.from(m[2]);
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return false;
    try { return JSON.parse(Buffer.from(m[1], "base64url").toString()).exp > now(); } catch { return false; }
  }
  function cookie(value, maxAge) {
    return `ms_admin=${value}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookie ? "; Secure" : ""}`;
  }

  /* ---------- Responses ---------- */
  const base = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store", "X-Frame-Options": "DENY" };
  function send(res, status, body, headers = {}) {
    res.writeHead(status, { ...base, ...headers });
    res.end(body);
  }
  function json(res, status, body, headers) { send(res, status, JSON.stringify(body), { "Content-Type": "application/json; charset=utf-8", ...headers }); }
  function readBody(req, limit) {
    return new Promise((resolve, reject) => {
      let size = 0; const parts = [];
      // Over the limit: keep draining (so the client gets a clean 413) but store nothing; cut off abusive streams.
      req.on("data", c => { size += c.length; if (size > limit * 16) req.destroy(); else if (size <= limit) parts.push(c); });
      req.on("end", () => size > limit ? reject(Object.assign(new Error("too large"), { status: 413 })) : resolve(Buffer.concat(parts).toString("utf8")));
      req.on("error", reject);
    });
  }

  /* ---------- Ingest ---------- */
  function ingest(payload) {
    if (!payload || payload.v !== 1 || !Array.isArray(payload.events)) return 0;
    const lang = LANGS.has(payload.lang) ? payload.lang : "he";
    const device = DEVICES.has(payload.device) ? payload.device : "mobile";
    const day = dayOf(now());
    let accepted = 0;
    db.exec("BEGIN");
    try {
      for (const item of payload.events.slice(0, MAX_EVENTS)) {
        if (!Array.isArray(item)) continue;
        const [event, key, count] = item;
        const n = Number.isInteger(count) ? Math.min(MAX_COUNT, Math.max(1, count)) : 1;
        if (!validKey(event, key)) continue;
        if (!keyExistsStmt.get(day, event, key) && keyCountStmt.get(day, event).k >= MAX_KEYS_PER_EVENT_DAY) continue;
        addStmt.run(day, event, key, lang, device, n);
        accepted++;
      }
      db.exec("COMMIT");
    } catch (e) { db.exec("ROLLBACK"); throw e; }
    return accepted;
  }

  /* ---------- Stats for the dashboard ---------- */
  function stats(days) {
    const t = now();
    const from = daysBack(days - 1, t), to = dayOf(t), prevFrom = daysBack(days * 2 - 1, t), prevTo = daysBack(days, t);
    const rows = db.prepare("SELECT day, event, key, SUM(n) AS n FROM counts WHERE day BETWEEN ? AND ? GROUP BY day, event, key ORDER BY day").all(from, to);
    const prev = db.prepare("SELECT event, key, SUM(n) AS n FROM counts WHERE day BETWEEN ? AND ? GROUP BY event, key").all(prevFrom, prevTo);
    const split = db.prepare("SELECT lang, device, SUM(n) AS n FROM counts WHERE event='active_day' AND day BETWEEN ? AND ? GROUP BY lang, device").all(from, to);
    const first = db.prepare("SELECT MIN(day) AS d FROM counts").get().d || null;
    return { days, from, to, prevFrom, prevTo, firstDay: first, generatedAt: new Date(t).toISOString(),
      rows: rows.map(r => [r.day, r.event, r.key, Number(r.n)]),
      prev: prev.map(r => [r.event, r.key, Number(r.n)]),
      split: split.map(r => [r.lang, r.device, Number(r.n)]) };
  }

  const dashboardFile = path.join(__dirname, "admin.html");
  function dashboard(res) {
    const nonce = crypto.randomBytes(16).toString("base64");
    const html = fs.readFileSync(dashboardFile, "utf8").replaceAll("__NONCE__", nonce);
    send(res, 200, html, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
      "X-Robots-Tag": "noindex, nofollow"
    });
  }
  const FONTS = { "/admin/font-regular.ttf": "momentum-sans-regular.ttf", "/admin/font-bold.ttf": "momentum-sans-bold.ttf" };

  async function handle(req, res) {
    const url = new URL(req.url, "http://local");
    const p = url.pathname;
    const addr = clientAddress(req);

    if (p === "/health") return json(res, 200, { ok: true });
    if (vault && (p === "/vault" || p.startsWith("/vault/"))) return vault.serve(req, res, p.slice(6) || "/");

    if (p === "/v1/events") {
      const origin = req.headers.origin;
      if (origin && !origins.has(origin)) return send(res, 403, "");
      if (origin) { res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
      if (req.method === "OPTIONS") return send(res, 204, "", { "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" });
      if (req.method !== "POST") return send(res, 405, "");
      if (!origin) return send(res, 403, "");
      if (limited("ev", addr, 40, 60000)) return send(res, 429, "");
      let payload;
      try { payload = JSON.parse(await readBody(req, MAX_BODY)); } catch (e) { return send(res, e.status || 400, ""); }
      ingest(payload);
      return send(res, 204, "");
    }

    if (p === "/" ) return send(res, 302, "", { Location: "/admin" });
    if (p === "/admin" || p === "/admin/") {
      if (req.method !== "GET") return send(res, 405, "");
      return dashboard(res);
    }
    if (FONTS[p]) {
      const file = path.join(__dirname, "..", FONTS[p]);
      if (!fs.existsSync(file)) return send(res, 404, "");
      return send(res, 200, fs.readFileSync(file), { "Content-Type": "font/ttf", "Cache-Control": "public, max-age=604800" });
    }
    if (p.startsWith("/admin/api/")) {
      // Same-origin only: SameSite=Strict cookie plus a custom header a cross-site form cannot set.
      if (req.headers["x-requested-with"] !== "momentum-admin") return json(res, 403, { error: "forbidden" });
      if (p === "/admin/api/login" && req.method === "POST") {
        if (!passwordHash) return json(res, 503, { error: "not-configured" });
        if (limited("login", addr, 5, 15 * 60000)) return json(res, 429, { error: "too-many" });
        let body = {};
        try { body = JSON.parse(await readBody(req, 1024)); } catch { return json(res, 400, { error: "bad-request" }); }
        if (!checkPassword(body.password, passwordHash)) return json(res, 401, { error: "wrong-password" });
        return json(res, 200, { ok: true }, { "Set-Cookie": cookie(makeSession(), SESSION_HOURS * 3600) });
      }
      if (p === "/admin/api/logout" && req.method === "POST") return json(res, 200, { ok: true }, { "Set-Cookie": cookie("", 0) });
      if (!readSession(req)) return json(res, 401, { error: "login-required" });
      if (p === "/admin/api/me") return json(res, 200, { ok: true });
      if (p === "/admin/api/stats" && req.method === "GET") {
        const days = [7, 30, 90].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 30;
        return json(res, 200, stats(days));
      }
      return json(res, 404, { error: "not-found" });
    }
    return send(res, 404, "");
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch(() => { if (!res.headersSent) send(res, 500, ""); else res.end(); });
  });
  server.on("close", () => { clearInterval(pruneTimer); clearInterval(sweep); if (vault) vault.close(); try { db.close(); } catch {} });
  return { server, ingest, stats, db };
}

if (require.main === module) {
  const { server } = createApp();
  const port = Number(process.env.PORT || 8790);
  server.listen(port, () => console.log(`Companion stats service listening on ${port}`));
}

module.exports = { createApp, hashPassword, checkPassword, validKey, EVENTS };

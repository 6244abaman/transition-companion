# Anonymous usage counter and team dashboard

A small Node service (no npm dependencies, Node 24, `node:sqlite`). It does two things:

1. `POST /v1/events` receives anonymous totals from the app (`usage-stats.js`), only from
   browsers whose user opted in.
2. `/admin` serves the team dashboard (Hebrew, RTL). The password is checked on the server.

## What is stored

One table: `(day, event, key, lang, device) -> count`. Nothing else.
No user ID, IP address, user agent, cookie or free text from soldiers is stored.
Events and keys must match the allow-list in `server.js` (`EVENTS`); anything else is dropped.
Each event can hold at most 200 different keys per day. Rows older than 400 days are deleted.

"Active users" are counted without identifiers: a device reports "I was here today / this week /
this month" once per period and remembers only the last period it reported.
The numbers therefore cover only people who agreed, and a person using two browsers counts twice.

## Security

- `/v1/events`: only from `ALLOWED_ORIGINS`, 8 KB bodies, 40 requests per minute per address
  (addresses are kept in memory for rate limiting only, never written).
- Login: scrypt password hash in `ADMIN_PASSWORD_HASH`, 5 attempts per 15 minutes per address.
- Session: signed, expiring (12 h) `HttpOnly; Secure; SameSite=Strict` cookie on `/admin`.
  API calls also need an `X-Requested-With` header, so another site cannot trigger them.
- Dashboard: strict Content-Security-Policy with a per-response script nonce, no framing, no indexing.

## Encrypted backup (same service, under `/vault`)

The soldier's optional online backup (`vault-service/server.js`) runs inside this service, so no
second Render service is needed. It answers under `/vault` (`/vault/healthz`, `/vault/v1/vaults/...`)
and keeps its files in a `vault` folder next to the stats file on the same persistent disk
(e.g. `/var/data/vault`). It stores only locked blobs: no name, phone, email, password or key.
It accepts the same `ALLOWED_ORIGINS` plus the local Windows app (`http://127.0.0.1:43127`).
Optional: `VAULT_DATA_DIR` (another folder on the disk), `VAULT_ALLOWED_ORIGINS`, `VAULT_DISABLED=1`.
The app uses it when `VAULT_URL` in the `CONFIG` block of `indexH.html` and `index.html` is
`https://transition-companion.onrender.com/vault`.

## Environment

| Variable | Value |
|---|---|
| `STATS_DB_PATH` | Path on a persistent disk, e.g. `/var/data/stats.sqlite` |
| `ALLOWED_ORIGINS` | `https://transition-companion-review.onrender.com` (comma-separated) |
| `ADMIN_PASSWORD_HASH` | Output of `node stats-service/hash-password.js "password"` |
| `ADMIN_SESSION_SECRET` | 32+ random characters (keeps people logged in across restarts) |
| `PORT` | Set by Render |

Render sets `RENDER=true`, so the real client address is read from `X-Forwarded-For` (last hop).

## Run locally

```sh
ADMIN_PASSWORD_HASH="$(node stats-service/hash-password.js 'a long local password')" \
ALLOWED_ORIGINS=http://127.0.0.1:43127 INSECURE_COOKIE=1 PORT=8790 node stats-service/server.js
```

Then open http://127.0.0.1:8790/admin. `INSECURE_COOKIE=1` is only for plain-http local use.

## Connecting the app

Set the service address in the `momentum-stats` meta tag of `indexH.html`, `index.html`,
`my-journey.html` and `skills-business.html`:

```html
<meta name="momentum-stats" content="https://YOUR-SERVICE.onrender.com/">
```

While it is empty the counter is completely off: no prompt, no storage, no requests.

Tests: `npm run test:stats`.

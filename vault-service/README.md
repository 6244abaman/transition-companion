# Encrypted backup service (vault-service)

A small Node service that stores the soldier's **encrypted** backup. It never sees a name,
phone, email, password, recovery code or key — only random ids, one-way lookup hashes and
ciphertext made on the phone (see `vault-crypto.js`). Nothing it stores can be opened here.

Until it is deployed, the app's backup works as an **encrypted file** the soldier keeps
(Drive / email). When the service is live, the soldier can move that file online with one
tap ("Move the backup online") — same password, same recovery code.

## What it stores (per backup)

| Field | What it is |
|---|---|
| `vaultId` | 16 random bytes. Not linked to any person. |
| `tokenHash` | SHA-256 of a random write token (the token itself stays on the phone and inside the encrypted data). |
| `nameKey` | SHA-256 of the nickname the soldier chose (not their real name) — used to find the backup with nickname + password. |
| `recoveryKey` | SHA-256 of the recovery code — used to find the backup with the code. |
| `blob` | AES-GCM ciphertext of the snapshot + the data key wrapped by the password (PBKDF2, 600k), the recovery code and, optionally, a passkey (WebAuthn PRF). |

Not stored: names, phone numbers, emails, IPs in files, request bodies in logs.
Backups untouched for 2 years are deleted automatically.

## Where it runs now

It runs **inside the stats service** (`stats-service/server.js` mounts it under `/vault`) and uses
that service's persistent disk — no extra service or cost. Address for the app:
`https://transition-companion.onrender.com/vault` (check: `/vault/healthz`). The steps below are
only for running it as a separate service instead.

## Deploy on Render (about 5 minutes)

1. Render → **New → Web Service** → connect `6244abaman/transition-companion`, branch
   `complete/continuity-and-followup`.
2. **Runtime:** Node. **Build command:** `echo no-build`. **Start command:** `node vault-service/server.js`.
3. **Health check path:** `/healthz`.
4. **Disk:** add a persistent disk, mount path `/var/data` (1 GB is plenty). A disk needs a
   paid instance; without one the files are wiped on every deploy.
5. **Environment:**
   - `VAULT_DATA_DIR` = `/var/data/vault`
   - `ALLOWED_ORIGINS` = `https://transition-companion-review.onrender.com,http://127.0.0.1:43127`
6. Deploy, open `https://<service>.onrender.com/healthz` → `{"service":"tc-vault",...}`.
7. Put that address in `VAULT_URL` in the `CONFIG` block of **both** `indexH.html` and
   `index.html` (e.g. `VAULT_URL: "https://<service>.onrender.com"`), push, and the app's
   backup switches to online mode by itself.

This is a separate service: it does not touch `momentum-proxy` (the AI connection) or the
static review site.

## API (JSON)

- `POST /v1/vaults` — create `{vaultId, writeToken, nameKey?, recoveryKey, blob}` → 201 / 409 `NAME_TAKEN`
- `GET /v1/vaults/by-name/:nameKey`, `GET /v1/vaults/by-recovery/:recoveryKey`, `GET /v1/vaults/:vaultId` → `{vaultId, rev, blob}`
- `PUT /v1/vaults/:vaultId` (Bearer write token) `{baseRev, blob}` → 200 / 409 `CONFLICT`
- `DELETE /v1/vaults/:vaultId` (Bearer write token) → 204

Limits: CORS allow-list, 10 creations/hour, 60 reads/15 min, 240 writes/hour per IP, 1 MB body.

## Honest limits

- Someone who guesses a nickname can download that encrypted block and try passwords offline.
  That is why passwords must be at least 10 characters and not trivially guessable, and the
  key derivation is slow on purpose (600,000 PBKDF2 rounds). A passkey or the 128-bit
  recovery code cannot be guessed.
- Lose both the password and the recovery code (and no passkey) → the backup cannot be
  restored by anyone. That is by design.

## Tests

`npm run test:vault` — crypto round-trips and failures, the service end to end, and two
simulated phones (restore by nickname + password / recovery code / file, conflicts, moving
a file backup online). Part of `npm test`.

# Team overview (admin.html)

A private overview page for the team. It is not linked from the app.

- Hosted: `https://transition-companion-review.onrender.com/app/admin.html`
- Windows local: `http://127.0.0.1:43127/admin.html`
- Views: תמונת מצב, מגמות, מדדים, תפעול (`#command`, `#trends`, `#metrics`, `#operations`).

## Data

Everything on the page is invented sample data and is labelled as such.
The app does not send usage data anywhere: soldiers' data stays on their device.

## Password

Only a salted SHA-256 hash is stored in `admin.html` (`PASS_HASH`).
To change the password:

```
node scripts/set-admin-password.cjs "a new password of 12+ characters"
npm test
```

Then commit and deploy as usual. Entry lasts until the tab closes or "יציאה ונעילה" is pressed.
After 5 wrong attempts the form waits 30 seconds.

**Limit:** this is a front-end gate on a static site. It keeps casual visitors out
of sample data. It is not real security: anyone can download the page's code.
Do not put real data in this file.

## Connecting real data later

1. Decide what is counted, and keep it to anonymous totals only (counts per day,
   per topic, per card). No user IDs, no free text, no linking clicks to a person.
   The "לא מרגיש בסדר" count stays a bare number.
2. Get explicit consent in the app, with a way to withdraw, the same as the AI consent.
3. Add a small server endpoint (a separate service, not the static site and not
   `momentum-proxy`) that receives the totals and serves them back only after it
   checks a real login (server-side session or Render-level auth).
4. Replace the `DATA`, `WEEKLY`, `TOPICS`, `RIGHTS`, `SCHOLAR`, `WORK` and `ACTIVITY`
   constants in `admin.html` with a `fetch()` to that endpoint, and remove the
   client-side password once the server checks access.
5. Review retention and privacy (see `SECURITY.md`) before any personal data arrives.

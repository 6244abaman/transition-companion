# Team dashboard

The team dashboard is served by the stats service (`stats-service/`), not by the static site.
It shows real anonymous totals, and only from people who agreed to anonymous counting.

- Address: `https://<stats service>.onrender.com/admin` (after the service is created).
- Views: תמונת מצב, מגמות, מדדים, משפכים וכלים (including the sign-up questionnaire question by question, personal guidance → My tasks, and My Path). Periods: 7, 30, 90 days. CSV export.
- Password: checked on the server (scrypt hash in `ADMIN_PASSWORD_HASH`).
  To change it, run `node stats-service/hash-password.js "new password"` and replace the
  value in Render > the stats service > Environment. Saving restarts the service.

## What the app counts (only after consent)

| Area | Event |
|---|---|
| Visits | `active_day` (new/return), `active_week`, `active_month`, `display` (installed/browser), `install` |
| Screens | `page` (screen id), `right` (rights card opened) |
| Chat | `chat` (topic category, classified on the phone; the text is never sent), `ai_consent` |
| Sign-up questionnaire | `signup` start, q1–q12 (each question reached), done, later, stop (the old `onb` step1-4 is still counted for older versions) |
| Personal guidance | `guided` start, plan, tasks; `tasks` done (a task ticked off in "My tasks") |
| My Path | `path` create_<goal> (degree, job, travel, business, marriage, money), create_multi_N, step_done, moneysplit |
| Tools | `cv` pdf, `sim` start/done, `skills` start/done/add_cv/all36 |
| My Journey | `journey` add_/done_ per record type, pdf, share |
| Help | `call` (public phone numbers pressed), `link` (official site host names), `sch` (scholarship name) |
| Quality | `error` (file:line of a JavaScript error) |

The "לא מרגיש בסדר" screen is counted as a screen opening only.

The consent card appears once on the home screen after onboarding. Settings > "ספירה אנונימית"
turns it off at any time; stopping also deletes counts that were not sent yet.
Global Privacy Control / Do Not Track in the browser turns counting off.

## Before real users

Mention anonymous counting in the privacy policy and terms, and have someone who knows
Israeli privacy law (including Amendment 13) review the wording and retention.

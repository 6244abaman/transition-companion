# How the v6 databases are wired into the site (2 Dec 2026)

Source of truth: the JSON files in `maagarim-v6/` and `professions/` (never edited by the site).
Run `node scripts/build-data-v6.cjs` after changing any of them, then `node scripts/validate-maagarim-v6.cjs`.

| Database | Built into | Shown in |
|---|---|---|
| benefits.v6.json (205) | data/benefits.v6.js → `benefits-registry.js` (TCBenefits) | "What fits me": every card gets *how much · by when · how to apply · documents · processing time · works with · related · who handles it · updates* |
| scholarships.v6.json (161) | data/scholarships.v6.js | Scholarships page (closing dates from `closes`, residency decides "not eligible") |
| contacts.v6.json (153) | data/contacts.v6.js | Phone numbers & places: your youth centre / branches first, others folded; contacts per benefit |
| localities.v6.json (1,349) | localities.he.js | Sign-up city question (Hebrew + English search), priority area, youth centre, local benefits (`localityIds` gate) |
| benefits-updates.v6.json | benefits-updates.json (v6 fields added to the site's items) | "Updates" line on the benefit cards (`affectsIds`) |
| knowledge-base.v6.json | knowledge-base-full(.en).json → knowledge-base-data.js | Glossary (+122 terms), FAQ (99), short guides (5), all official links (113). Topic texts stay the site's (the v6 topics are the older r5 texts) |
| mil-civil-dictionary.v6.json | mil-dict.json → mil-data.js | CV / translator: 203 roles, 17 ranks, 63 courses, 151 jargon terms |
| professions + courses | data/professions.v6.json, data/courses.v6.json | Professions (pay, the work, licence steps, ways in) and Courses pages |
| 11 new catalogs | data/*.v6.json (large ones compacted, employers split by district) | Degrees, Preferred work, Employers, Mentoring, Volunteering, Business, Rights at work, Big trip, Military recognition, Cost of living, General dates |

`site-overrides.json` keeps only the site's WORDING on top of the data (neutral Hebrew address, one name for the
Division, one checked link, one dictionary title the sensitive-info check would block). Facts — amounts, dates,
eligibility, tags — always come from the databases. Values marked `needsCheck` are shown as "to check", never filled in.
The large catalogs are fetched only when their page opens; the service worker keeps them for offline use.

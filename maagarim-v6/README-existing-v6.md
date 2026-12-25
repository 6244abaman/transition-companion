# מאגרים v6 — מאגרים קיימים (חלקים א, ב, ג, ד, ז, ח, ט, י, יא, יב)

Built on 2026-12-02 (Asia/Jerusalem). The r5 files in `../maagarim/` were not touched. Nothing was changed on the live site or in the repo.
Format: JSON, keyed by the same ids as r5. The site still reads the JS files. Claude converts or wires these files (see "Wiring" below).

## Files (`existing/`)
| File | Before (r5) | After (v6) | Notes |
|---|---|---|---|
| tags.v6.json | tags spread across the files | 1 file: allowed tags + elig keys + conventions | Part ב. Legacy matcher keys (maybe/study/localityDependent/anyOf, tag group studyStage) are kept and marked |
| benefits.v6.json | 167 | 205 (+38: 23 in the first pass, 15 in the follow-up pass: 9 local arnona, 5 tax, 1 study) | Every record has amount/deadline/howToApply/documents/processingTime/combinable/relatedIds. A value with no source = null + needsCheck |
| scholarships.v6.json | 116 SCH + 33 registry | 161 (136 unique + 23 from Kol Zchut + 2 new institution pages; 9 of the Kol Zchut ones now have details, 14 are existence only) | 17 merged records keep their registry id. Residence limits are in `residency` + elig.localityDependent |
| contacts.v6.json | 23 contacts + 4 place types | 153 contacts + placeTypes | ct_ ids, structured hours/channels, handlesIds |
| localities.v6.json | 1,286 | 1,349 (+63 from CBS) | district, periphery, socio-economic, priority (part יב), youthCenterId (159), localBenefitIds (+ per-city local_arnona_* for 9 cities) |
| benefits-updates.v6.json | 57 | 57 enriched | effectiveFrom/To, severity, audience, region, affectsIds (46) |
| knowledge-base.v6.json | 8 FAQ, 13 glossary, 8 links | 103 topics, 99 FAQ (all he+en), 122 glossary, 5 guides, 113 official links | r5 block kept in full under `r5` |
| mil-civil-dictionary.v6.json | 71 skills, 7 ranks, 24 entries, 21 jargon, 5 courses, 17 templates | 71 skills, 17 ranks, 203 roles (104 official names), 63 courses, 154 jargon, 17 templates + courseRecognition | Civil equivalents = common usage, not official equivalence |

## Validation
`node validate-v6.cjs` → 0 errors, 9 warnings (6 r5 benefits with no URL; 3 using the legacy studyStage tag). `node --check` passes for all scripts (18 + validator).
The validator also checks benefits.localityIds -> localities. The validator checks: allowed tags and elig keys, YYYY-MM-DD dates (r5 UTC timestamps allowed), numeric types, source + verified date on every amount/deadline that has a value, unique ids, and that relatedIds/affectsIds/handlesIds/youthCenterId/localBenefitIds/localityIds/professionIds/skills all resolve.

## Wiring for Claude
- benefits.v6.json → replaces the data in `benefits-registry.js` (same ids; the `match()` reads tags/elig as before).
- scholarships.v6.json → replaces the SCH block in tools-plus; `registryId` links to the registry.
- contacts.v6.json → replaces the CONTACTS block; `handlesIds` shows the right contacts on a benefit card.
- localities.v6.json → `localities.he.js`; `youthCenterId` → contact; `priority`/`periphery` feed the periphery benefits.
- benefits-updates.v6.json → `benefits-updates.json`; `affectsIds` shows a "changed" badge on the card.
- knowledge-base.v6.json → `knowledge-base-data.js`; `faq.toolLinks` → benefit ids.
- mil-civil-dictionary.v6.json → `mil-data.js` (MOMENTUM_MIL_DICT): `entries` = `roles` (the 24 old ids are unchanged); `cvNameNotice:'unit_known'` = the notice from section 21 of the dictionary doc.

## needsCheck (short)
1. Minimum wage conflict: 6,443.85 (BTL, from 1.4.2026) vs 6,247.67 (Division page).
2. Olim support line: *3201 vs *3207. Form 101 conflict resolved (gov.il tax guide 2026): section ח.14 = discharged soldier, section ח.16 = combat reservist.
3. Youth centres: 6 of 51 have phones from municipal pages (Eilat, Beer Sheva read on the pages; Ashdod, Kfar Saba, Rehovot, Kiryat Yam seen in search results of the official city page, so needsCheck). 45 have none. Petah Tikva, Netanya, Mitzpe Ramon, Yafo phones exist only on non-municipal pages and were left out. BTL Maale Efraim: no address.
4. 14 scholarships listed on Kol Zchut are still existence only (programme pages not read: Sachlav, Education for Excellence, Tzoarim x2, Raveh Ravid, CHE diversity x2, Bedouin STEM, Tene, NACOEJ, Ethiopian living, Hanan Einor, Maskila, Maccabim). Their guessed page titles returned 404. Weak: sch_reservist_student/spouse, mechina discount, Halamish, Hesegim have no amount on the page.
5. Priority type (A/B/frontline) is not on the Division list → priority.type is empty.
6. The official list of military professions recognised for a trade certificate was not found → per-course recognition = null. General facts come from the inter-ministerial report (900 professions, 315 recognised, 540 hours).
7. reservist_fund_therapy: the 2026 policy is not yet published.
8. Below target: scholarships 161/250 (only pages that state facts were added); roles 203/300; courses 63/100; local benefits 13 (9 cities). Not found or not usable: Jerusalem (no official page), Ramat Gan, Rishon, Kiryat Ono. Tel Aviv University reservist page returned 403 and was not used. Technion and HUJI grant figures only on third-party or 2023 pages, not added. Tax 12/12: purchase tax and scholarship exemption are needsCheck (non-official source / search summary).
8b. Local arnona needsCheck: Herzliya, Rehovot, Ashdod (read via search result, site blocks the fetch), Haifa (2026 draft order), Holon (unclear if official).
8c. Haifa University reservist scholarship closing date corrected to 2026-09-01 (14.9 is the registration-deposit date).
9. Failed fetches: r_impact, r_pais_scholarships, r_culture_america_israel, r_moshal, r_psychometric_exam_deposit, r_reservist_study_adjust, n_12tzafon, n_btl_reserve. Hachvana: the API was blocked by Incapsula — I stopped and did not try to get around it.
10. 6 r5 benefits have no source URL: institution_sch, municipal, knesset_chair, herev_barzel_sch, afikim, yated_program.

## Builders (`work/`)
extract.cjs → r5.json; build_localities.cjs; build_benefits.cjs (+reg_new.js, reg_enrich.js); build_contacts.cjs (+contacts_new.js; youth phones inline) → link_localities.cjs; build_scholarships.cjs (+sch_new.js, sch_new2.js, sch_enrich.js); build_benefits also loads reg_new2.js; build_updates.cjs; build_kb.cjs (+glossary.js, faq_en.js); build_mildict.cjs (+mil_extra.js, src/mitgaisim_roles.txt, milon_tables.json from parse_milon.py).
Order: localities → benefits → contacts → link_localities → scholarships → updates → kb → mildict → validate.

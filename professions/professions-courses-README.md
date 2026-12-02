# Transition Companion – professions & courses data (he/en)

Generated 2026-12-02. All facts were checked on 2026-12-02 (`verified` field). Built by scripts in `src/build/` from sources saved in `src/`.

## Files

- `courses-v6.json (2563 KB)`
- `professions.he-en.json (1539 KB)`
- `validate-professions-courses.cjs` – validator. Run: `node validate-professions-courses.cjs .` (reads `courses-v6*.json` and `professions.he-en*.json`).

## Counts

- Professions: **123** (by field: trades 31, business 21, engineering 14, tech_cs 12, hospitality 9, design_media 8, health 8, education 5, agri_env 4, sport 4, security 4, psych_social 3)
  - with Avodata average pay: 86; with full entry+experienced bands: 41; with Avodata tasks: 98; with licence steps from regulations: 10
  - total course paths linked: 393
- Courses: **410** (by kind: labor_ministry 288, mod_course 101, college 19, private 2)
  - by status: listed 285, closed 50, open 43, dates_passed 18, info 13, old 1
  - free courses (`free:true`, stated in desc): 15 – mod_atidimelbit, mod_mechatronics_engineering_practical_studies, mod_mechatronics_employment_at_opc, mod_mechatronics_employment_at_rafael, mod_studies_chemical_or_electrical_practical_engineering, mod_electronic_engineering_short_track_tel_hai, mod_engineering_studies_beer_shava, mod_taasatidaim, mod_18x_agentics_program, mod_entrepreneurship_road2_accelerator, mod_place_il_program, combat_mechina, lone_mechina, mod_construction_industry, hakeren_construction

## Course schema (courses-v6.json → `courses[]`, then `summary`)

Follows part E of shidrug-maagarim-momentum.md (the registry item schema plus the additions):
- `id, cat, title, desc, source{name,url,…}, verified, timing, elig, tags, reason` – as in the benefits registry. The 29 existing ids appear once each and were updated in place (registry title/desc/tags/reason kept; page facts added). Where the page differs from the registry text (both bartending courses: the page says combat soldiers only) the page wins and desc says so.
- `professionId`, `alsoProfessionIds[]` – links to professions.he-en.json by id.
- `durationHours`, `durationMonths` (numbers or null), `schedule` – day | evening | online | mixed | null.
- `cost{full,selfPay,selfPayCombat,freeFor[]}` – ILS numbers; `freeFor` uses audience values. `costNeedsCheck:true` when no price is published. `free:true` only when the source says no self-payment, and desc says so.
- `locations[{city,cityEn,cityCode}]` – `cityCode` is the CBS locality code from the CBS locality list on data.gov.il (null for 6 places that are not localities, e.g. Wingate Institute, Tel Hai, a regional council).
- `startDates[]`, `applyBy` (YYYY-MM-DD) – `applyBy` is set only when the page says "register up to the opening day" and a future start date is listed (`applyByNote` explains). `applyWindow.daysAfterDischarge` – the eligibility window converted from years (1y=365, 5y=1826, 10y=3652 days).
- `prerequisites{bagrut,age,english,other,src}` – from the course page admission section; null when the page has none.
- `credential{he,en,issuer,src}` – only when the page names the certificate/licence; else null + `credentialNeedsCheck:true`.
- `salaryAfter{min,max,year,source,method}` – the Avodata pay (ages 25–34, or the group average) of the linked profession; it is NOT a measured outcome of the course. Null + needsCheck when the profession has no Avodata pay.
- `elig` – allowed keys only: everyone, withinYears, withinYearsExtended, serviceType[], reservist, periphery, groups, certificate, needBased, living, mode, needsCheck, note. Old `anyOf`/`study` keys were converted.
- `tags` – goals, nowStatus, needs, fields, likes, workplace, schedule, physical, region, cost, audience (part-B values only). likes/workplace/physical come from the linked profession (editorial); region `all` = every region or online; cost: free / small_selfpay (≤1,000 ₪) / paid / deposit_ok.
- Helpers: `status` (open | closed | dates_passed | listed | info | old), `kind` (mod_course | college | labor_ministry | private), `provider`, `region[]`, `schools[{name,city,cityCode}]` for Labor tracks, `megama`, `studyStage` (moved out of tags because it is not in the part-B list).

## Profession schema (professions.he-en.json → `professions[]`, then `summary`)

Follows part F:
- `title, desc, field, likes[], workplace[], physical` – likes/workplace/physical are editorial.
- `tasks[{he,en}]` – Avodata "what the job includes" for the occupation group (`tasksSource.group`), max 12, off-topic group lines filtered.
- `environment{indoorOutdoor,heights,noise,hazards,shifts,selfEmployedShare,whereInIsrael}` – indoorOutdoor/heights/noise/hazards/shifts and `ratings` are editorial (`editorial:true`); `selfEmployedShare` (% self-employed) and `whereInIsrael` (% of workers by area) and `weeklyHours` come from Avodata.
- `earnings{startMonthly,experiencedMonthly,selfEmployed,hourly,averageMonthly,year,source,method}` – gross monthly ILS from Avodata (CBS data, 2024). start = age 25–34 band; experienced = range of the 35–44 and 45–54 bands. `hourly` is null (no source). `needsCheck:true` when bands are missing.
- `satisfaction{value,source,likes,dislikes}` – null/empty everywhere (no official source), `needsCheck:true`.
- `demand{shortageList,outlook,source}` – `shortageList` null (no official shortage list was read); `outlook` = the Avodata employed-count trend in plain words (counts workers, not vacancies); `employedByYear`, `salaryCompare` kept.
- `requirements{age,education,english,license{he,en,issuer}}` – age/licence from regulation texts (electricity, crane, aircraft maintenance, drone, truck grades, gas work, driving instruction, vehicle inspection, elevator technician); education = an admission condition seen in a linked course.
- `paths[{type,courseIds,durationMonths,schedule,costFull,costForSoldiers,fundedBy,where,url}]` – one per linked course; type course | degree (college studies) | apprenticeship (combined work-study tracks).
- `licenseSteps[]`, `progression{he,en,src}`, `firstStep{he,en,url,courseId}`, `relatedIds[]`, `iscoCode` (ISCO-08 group used for Avodata), `tags{goals,needs,nowStatus,…}`, `sources[{name,url,verified}]`, `verified`.

## Sources and method

- Ministry of Defense – Division for Discharged Soldiers (hachvana.mod.gov.il): every course page under MainEducation (110 pages), plus deposit, mechina, combat, lone-soldier, Haredi, employment and AI-portal pages. Self-pay, full price, combat price, hours, months, dates and eligibility years were parsed from the page text.
- Ministry of Labor – vocational schools site (vocationaltrainingschools.labor.gov.il): track list and schools per track (API). Study hours from the track-40 syllabus file `manpower-training_ogdan_ogdan40.pdf` (issued 02/11/2026); when a track has several hour variants a range is given in desc and `durationHours` is null. Prices are not published there → `costNeedsCheck:true`.
- Ministry of Labor – training-voucher procedure (in force from 16.02.2026) PDF.
- Avodata (Ministry of Labor processing of CBS data), data year 2024. Pages were read from the Avodata app host because avodata.labor.gov.il blocks automated access; links in the data point to avodata.labor.gov.il. Low-reliability ("grey") data points were dropped.
- Licences: regulation texts on Nevo (electricity licences, crane operators, aircraft maintenance crew, drone pilots), the electricity exam PDF the gov.il licence-grade PDF (truck grades C1/C/C+E), the Gas Safety and Licensing Law and the LPG-worker licensing regulations (Nevo), traffic regulations 247–248 on driving-instructor licences (Nevo), the Elevator Installation and Service Order (Nevo) with the Ministry of Economy regulatory impact assessment on elevators, and Ministry of Labor curriculum/operating-approval PDFs for vehicle licensing inspectors (tracks 1294 and 1250).
- Israel Police operations-division procedures 222.029.01 and 222.029.03 (security-guard training: 6-day basic course, fitness test and employer declaration).
- CBS locality list (data.gov.il datastore, resource 5c78e9fa-c2e2-4771-93ff-7f400a12f7ba) for `cityCode`.
- Construction Industry Development Fund (hakeren) page and the MOD construction-industry program page.
- gov.il HTML pages (e.g. כל זכות-type service pages) returned 403 / timed out to automated fetches; only gov.il PDF files could be read.

## Editorial (not from a source)

- Profession `likes`, `workplace`, `physical`, and environment indoorOutdoor/heights/noise/hazards/shifts/ratings; the same likes/workplace/physical copied into course tags.
- `environment` ratings and place labels.
- The short first sentence of each profession `desc` (the Avodata part after "לפי עבודאטה" is sourced).
- Mapping courses → professions, professions → Avodata ISCO groups, `related`, and `tags`.
- City → region mapping (cities.py).
- English translations of Hebrew source text.

## Not verified / null (needsCheck)

- Satisfaction (value, likes, dislikes): null/empty for all 123 professions (no official source). Profession `likes` tags are editorial.
- Earnings without Avodata data (37): ac_tech, drywall_installer, painter, drone_operator, plumber, solar_installer, cnc_operator, locksmith, gas_installer, driving_instructor, vehicle_inspector, quality_control_tech, mechatronics_tech, waterproofer, home_inspector, lifeguard, optician, database_admin, transport_safety_officer, vehicle_appraiser, property_appraiser, car_service_advisor, garage_manager, makeup_artist, daycare_manager, accessibility_coordinator, sign_language_interpreter, special_ed_escort, game_developer, music_producer, event_producer, hotel_manager, seamstress, prison_guard, roofer, glazier, electrical_inspector
- Professions without Avodata tasks (25): drone_operator, solar_installer, gas_installer, driving_instructor, quality_control_tech, mechatronics_tech, waterproofer, home_inspector, optician, transport_safety_officer, vehicle_appraiser, property_appraiser, car_service_advisor, garage_manager, makeup_artist, daycare_manager, accessibility_coordinator, sign_language_interpreter, special_ed_escort, game_developer, music_producer, event_producer, hotel_manager, seamstress, electrical_inspector
- Licence steps are sourced for 10 professions (electrician, AC technician, crane operator, aircraft mechanic, drone operator, truck driver, gas installer, elevator technician, driving instructor, vehicle inspector). `licenseNeedsCheck:true` stays on every other profession; for plumber no licensing regulation was found (only the voluntary Labor Ministry track and the separate gas-work licence).
- Elevator technician steps rely on a 2022 Ministry of Economy impact assessment plus the 1984 order; the 450-hour course may have changed since.
- Security guard: only the police training procedure was found (6 days, fitness test, employer declaration). No official source for a minimum age, price or dates; courses are run by police-approved private bodies.
- Pay gaps: Avodata shows no statistics for many small trade groups, and 3-digit/2-digit groups are not available on the Avodata app host. No other official per-occupation wage table could be fetched (the CBS/data.gov.il files found were blocked or unrelated), so these stay null + needsCheck. Agricultural machinery technician now has group pay from ISCO 7233.
- Labor Ministry operating-approval PDFs (entry conditions, hours) were found for tracks 1250 and 1294 only; the file URL pattern differs per domain and could not be generalised.
- Labor Ministry tracks on the schools site NOT added as courses (295 of 582): 261 employer-/purpose-specific restricted-electrician ('חשמלאי מסוייג') tracks, 6 other electricity-field tracks and technology updates, 13 preparatory tracks (Arabic/Hebrew-language, Haredi, job-search skills), and 15 safety modules and miscellaneous tracks. The list is in src/megamot_unlinked.json; they can be added on request.
- Professions with no linked course (35): forklift_operator, firefighter, paramedic_ambulance, medical_lab_tech, nursing_aide, practical_nurse, draftsperson, production_supervisor, sales_rep, customs_freight_agent, real_estate_agent, web_technician, call_center_rep, hotel_receptionist, tour_guide, waiter, shop_assistant, cashier, application_programmer, database_admin, safety_officer, admin_secretary, social_work_assistant, bank_teller, prison_guard, crop_farmer, livestock_farmer, roofer, glazier, product_designer, industrial_practical_engineer, mechanical_practical_engineer, dental_hygienist, police_investigator, housekeeping_supervisor
- Labor Ministry track prices and start dates (309 courses with `costNeedsCheck`) – ask the school.
- Courses whose page says registration closed or shows only past dates (68) – may reopen; check the page.
- Old documents: mod_fund_voucher_list (MOD Fund voucher list dated 2016).
- Construction Fund (hakeren) page content is from its 2025 page version.
- Course credential not stated on the page (388 courses, incl. all Labor tracks).
- Course salaryAfter without profession pay (121).
- Shortage list (`demand.shortageList`) and hourly pay: null for every profession.
- Avodata pages that did not load after several tries (no data): ISCO 3254 (optician), 3256, 3213, 2513, 2523, 3154, 3153, 7513, 7124, 7133, 7311, 3411.
- School names are Hebrew-only proper nouns (`schools[].name`).

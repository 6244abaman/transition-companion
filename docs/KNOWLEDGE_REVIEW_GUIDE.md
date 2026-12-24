# Knowledge review workflow — local vertical slice

Implemented on `development/next-generation`, 25 November 2026. Owner instructions:
[KNOWLEDGE-DESK.txt](../next-generation/KNOWLEDGE-DESK.txt). Local staff URL:
http://127.0.0.1:43129/staff/. The existing hosted app is unchanged.

## Knowledge Center guidance · December 24, 2026

Use **New guidance** (טיוטת הכוונה) for coaching in employment, education or general transition. Use **New draft** for official facts. Keep eligibility, payments, deadlines and rights in separate official records, including when a question combines career planning with a benefit. A guidance topic cannot switch formats on revision.

### Review one recommendation

1. Write the question as the title in Hebrew and English. Give one practical next step in each answer. Use both scope fields to describe who may need a different approach and where the advice stops.
2. Add up to eight authorized sources. For each, record the year, actual check date, whether it supports or challenges the recommendation, and an editorial weight. Keep source documents in their authorized repository. Enter a short reference and a paraphrase of the relevant point in the Desk.
3. If sources disagree, explain in the resolution field which recommendation changed and why. Reflect the qualification in **both** public texts. Unresolved disagreements can be submitted for discussion. Approval is blocked until the editor records a resolution. Reviewers can request changes and the editor can create a new revision.
4. A different reviewer opens the originals and compares the evidence with each translation. The fifth check covers permission, anonymity, weights and handling of disagreements. Reject weak resolutions, unsupported claims or personal details. Check every source within 30 days of approval. Set an expiry within 90 days. Withdraw promptly if a source is corrected or permission changes.

| Source | What staff should record | Illustrative weight |
| --- | --- | ---: |
| Facilitator manual | Edition, exercise or page and intended use | 85 |
| Professional observation | Reference to a non-personal synthesis and relevant exception | 70 |
| FAQ | Version and question number, with the answer's limits | 65 |
| Academic research | Study title or DOI, population and limits on applicability | 80 |
| Anonymized soldier feedback | Year and a predefined aggregate theme only | 60, fixed |

**Privacy starts before entry.** Use only authorized, already anonymized group themes. Never paste a response, a file, a name, unit, contact, identifier, small subgroup or incident, including in review notes. The feedback schema rejects additional fields. Human review remains essential for free text elsewhere. There is no survey collection, individual tracking or automatic anonymization. Staff references, summaries, themes, resolution and review notes stay out of Companion and model responses.

### Worked example and ranking

[The bilingual example](../next-generation/knowledge/guidance-example.json) uses invented evidence and check dates for testing. It is outside the starter set. It has no real approval and must never be published as evidence.

A soldier asks how to begin without a career direction. The manual suggests exploring one enjoyable activity. A facilitator observation challenges the idea that one option suits everyone. Both translations suggest one conversation and leave room to compare two paths. The reviewer should reject either translation if it makes one path mandatory.

The proposed weights are **editorial priorities**, with no statistical interpretation. Choose 60–69 for indirect support, 70–79 for relevant evidence with limitations and 80–90 for closely applicable, well-documented evidence. Assess fit and quality individually. The table illustrates one decision. Feedback can inform wording or challenge a recommendation. It cannot establish a recommendation on its own.

The strongest supporting source other than feedback sets the base. Repeated sources cannot accumulate votes. Subtract one tenth of the strongest challenge, rounded up. In this example the manual gives 85 and the observation subtracts 7, yielding **78**. The public result flags a qualified recommendation. A high weight cannot override missing evidence, review or resolution. Official records have priority 100. Retrieval filters by domain, language and validity, then orders by priority, newest review and stable ID before taking eight. A full set of official results can fill all eight slots.

### Limits and checks

Editors identify conflicts within a recommendation. There is no automatic comparison across topics, bulk ingestion, semantic search or live evaluation of model answers. The Companion sends only domain and language to the Desk. After consent, the model may receive approved public wording and scope. Guidance citations display the reviewed title and revision without an external link. Benefits still require an approved, current official page on the existing allowlist and a retrieved citation. A citation alone cannot prove a model used the source accurately.

Run `npm run test:nextgen` from the repository root. The tests use disposable staff and database fixtures. [Database details](DATABASE_SCHEMA.md) describe the public views and migration.

## Original official-source workflow

Named editor and reviewer accounts, independent approval, paired Hebrew/English
revision editing, submission, rejection, revision creation, expiry, withdrawal and
append-only audit. Reviewers explicitly attest to current source, Hebrew, English
and scope checks, provide a professional review note and an expiry. Authentication
uses salted scrypt password hashes, HttpOnly/SameSite session cookies, exact origins,
CSRF checks, bounded requests/login attempts and session expiry. Account roles are
rechecked at each action, including inside the publication transaction.

The four starter topics are **source-checked drafts awaiting professional sign-off**.
No real staff accounts or fake professional approvals were created. The owner
enrols actual people through Setup-Knowledge-Staff.cmd. Code can enforce separate
identities and attestations; it cannot establish that a person is qualified or
independent in practice. Organizational SSO/MFA and professional governance remain
requirements for a hosted staff pilot.

## Source verification record

Official pages were opened and their relevant content checked on 25 November 2026.
The source language is Hebrew; English is a proposed companion translation.
Evidence summaries in the seed identify the claim that a reviewer should recheck.
No eligibility decision, changing monetary rate or processing-time promise is seeded.

| Topic | Official source | Checked scope | Human status |
| --- | --- | --- | --- |
| Career guidance | [Official counselling page](https://www.hachvana.mod.gov.il/ConsultationAndDirection/Consultation/Pages/default.aspx) | Guidance routes and booking; individual eligibility must be checked | Pending professional review of both languages |
| Academic deposit checks | [Official study instructions](https://www.hachvana.mod.gov.il/GrantAndDeposit/DepositUpTo5/Pages/education.aspx) | Recognition, balance and voucher checks | Pending professional review of both languages |
| Vocational deposit checks | [Official training instructions](https://www.hachvana.mod.gov.il/GrantAndDeposit/DepositUpTo5/Pages/ProfessionalTraining.aspx) | Verify the specific training route before commitment | Pending professional review of both languages |
| Permitted deposit use | [Official deposit overview](https://www.hachvana.mod.gov.il/GrantAndDeposit/DepositUpTo5/Pages/default.aspx) | Verify purpose, conditions and personal balance through official channels | Pending professional review of both languages |

The import is idempotent: restarting or changing the seed does not overwrite an
existing topic, approve it or replace a staff revision. New seed topics remain
drafts. Existing content changes require an editor's new revision and an independent
reviewer. Sources checked more than 30 days ago must be checked and dated again
before approval. Publication expiry is at most 90 days after approval.

## Publication and privacy boundary

```mermaid
flowchart LR
  D[Draft: both languages] -->|Editor saves and submits| R[Awaiting review]
  R -->|Independent reviewer and required checks| P[Approved pair]
  R -->|Changes requested| X[Rejected revision]
  X -->|Editor creates revision| D
  P -->|New revision| D
  P -->|Withdrawn or expired| H[Unavailable to companion]
```

Approval atomically publishes both languages and provenance. If any publication
write fails, the status, audit and both language rows roll back. An approved record
must match its immutable revision; direct table changes cannot pass the published
view. New drafts/rejections preserve the previous approved publication. Replacement
approval supersedes it atomically. Withdrawal is immediate; expiry is checked on
every read, with no stale cached copies.

The companion requests only public domain/language knowledge from the loopback desk.
No soldier identity, message, goal or conversation goes to this database. Its public
read endpoint excludes staff identities, passwords, notes and audit. Staff access
does persist names, role descriptions, salted hashes and action records, separate
from encrypted soldier memory.

## Local persistence decision

The desk runs real embedded PostgreSQL through PGlite. A Windows restart test exposed
a native filesystem lock-file permission failure. The desk now uses PGlite's memory
filesystem with Node-managed, compressed snapshots, written to a temporary file,
flushed and atomically renamed before acknowledging a mutation. A per-process queue
serializes durable transactions. A failed write poisons the local store so reads
fail closed until restart; it never falls back to an old approval automatically.

The local snapshot includes staff password hashes and must remain private. The
desk is single-process, protected by an owner lock. This is a small local workbench,
not a scalable public database host. SQL and the EditorialStore transaction adapter
also support a dedicated PostgreSQL pool; remote connection/role deployment has
not been exercised. PGlite snapshot compatibility across engine upgrades must be
tested; it is not a standard PostgreSQL backup format.

## Verified and remaining

Tests cover the real SQL lifecycle, role/contributor rejection, incomplete review,
stale edits, immutable revisions/events, replacement, expiry/withdrawal, atomic
rollback, source/date/bilingual validation, HTTP authentication/CSRF/session limits,
companion retrieval and two independent Node process restarts with staff login.
Staff UI tests cover Hebrew/English, text rendering, role-specific controls and
review checkboxes. Browser checks cover the real pending-source preview in both
languages at mobile width. No real professional review, live LLM, physical-phone
audit, hosted SSO/MFA, remote PostgreSQL or production deployment is claimed.

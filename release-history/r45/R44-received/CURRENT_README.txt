SEMINAR SCHOOLS R44 | 80-MINUTE TUTORING | DECEMBER 3, 2026 TORONTO

The current Leizu offer uses 80-minute classes, including the free trial. The
Starter Block costs CAD $480 for nine paid classes, an initial assessment
and a written progress report. Those classes total 12 paid hours.

Open SITE_AUDIT.md for the verified package scope and release status.
Open leizu/LEIZU-PIPELINE-SETUP.md for the updated Stripe product description
and the matching Cal.com event duration.

The full private website project contains public/ and the editable sources.
From the extracted project, use Node.js 24 to run:
    node scripts/restore-upload-source.cjs
    node scripts/verify-prebuilt-site.cjs

Previous release notes follow.

SEMINAR SCHOOLS R43 | CONSOLIDATED WEBSITE | DECEMBER 3, 2026 TORONTO

Open SITE_AUDIT.md for the merged editions, verification results and publication status.
The public site is in public/. The source, editing tools and lesson masters are in
the full private project. The website runtime packages the encrypted lesson bundle
separately. Run node scripts/restore-upload-source.cjs to recover the editable mirror.
Run node scripts/verify-prebuilt-site.cjs to check the public tree against its inventory.
Use Node.js 24 for the existing website build commands.

To browse the revised lesson collection privately on this computer, run
python3 Preview_Modules.py and open http://127.0.0.1:8765/modules/. The numbered
lesson PDFs and the Rome and Zulu lessons are included. The hosted build seals this
source with the existing private settings described in TUTORING_MODULES_HANDOFF.md.
Keep the full private project in a private checkout.

The release carries forward the approved CAD $480 Starter offer and payment-link
configuration. The outstanding hosted checkout copy is recorded in SITE_AUDIT.md.
Production has not been changed.

Previous release notes follow.

R42 | POLYMYTHCAL WITHOUT JAVASCRIPT | DECEMBER 3, 2026 TORONTO

The English and French calendar and research pages show upcoming entries before
ongoing ones, date ranges, and a consistent dated snapshot without JavaScript.
Eleven French focused calendars now switch to their English counterparts.
R41 event data, feeds, and unrelated project files remain unchanged. R41 is the
rollback. The inherited Grammar Logic geometry issue remains open. No deployment.

R41 | POLYMYTHCAL 2027 | 2026-12-03 TORONTO

Adds 52 dated 2027 listings and 34 December 2026 listings. Organizer evidence and
attendance details accompany the entries. Selected organizer announcements can
enter the maintained weekly harvest up to 400 days ahead.

The calendar build is ready for review. The inherited Grammar Logic geometry issue
blocks full site release certification. Production has not been updated.

R40 | BUMI FESTIVAL DATE CORRECTION | 2026-12-03 TORONTO

The French, Farsi, Simplified Chinese and Traditional Chinese web CVs and stale downloadable copies now show 2024–2025. English was already correct. Nothing was deployed. R39 is the rollback release.

SEMINAR SCHOOLS R39 | 3 December 2026

This complete private website package makes the R38 public build reproducible. The earlier build dropped five QR images and two legacy date-unannounced calendar feeds and substituted seven older downloads. Those 14 paths now preserve their exact R38 contents. The two calendar files still contain no dates or events. The current Site 5.2 personality project is included in the deployment checks. The Grammar Logic practice, reader and game pages now use the existing shared reader wrapping stylesheet; all assignments, PDF contents and addresses are retained.

Keep R38 unchanged to roll back. The R38 complete download SHA-256 is 9bdf6604440eba0fc5d2fe65ee3dc411b751dbc4d05693e8eb35642d0f3d367f (inner website ZIP 49a5b519e750f77f8965884fb923054d5a57f754579a5f14fc2b996b10965a4f). R39 has not been deployed. The hosted Starter checkout and package terms still disagree. Do not publish the paid offer as-is. The private masters are not part of the public deployment.

Previous release notes follow.

SEMINAR SCHOOLS R38 | 3 December 2026

This full source ZIP includes the website and the private lesson masters. Keep the extracted project in a private checkout or private build environment. The supplied Netlify configuration publishes public/ and packages the protected lesson handler separately. Keep this full source ZIP out of public repositories, including the public repository targeted by the historical FINAL9 uploader.

Learning Modules includes 67 lessons, 201 PDFs, the subject catalogue and the timeline. The normal production build uses the existing private hosting settings. See TUTORING_MODULES_SETUP.md for the class and teacher access checks.

Grammar Logic contains 85 shared modules in five stages, 1,473 activities, 12 games and 798 individually printable pages. Learner selections and private evidence stay outside the website. Course editing instructions are in scripts/grammarlogic/README.md.

The Starter package is CAD $480 for nine paid 90-minute classes, one additional free trial, a starting assessment and a student report. All six existing Stripe links are preserved. The externally hosted Starter checkout still describes four classes. That description must match the offer before taking enrolments under the new terms.

Polymythpersonalitytest Site 5.2 is integrated at /polymythpersonalitytest/ and /polymythpersonalitytest/pilot/. The supplied export with its editable site, art, research kit, earlier revisions and verification programs is preserved in UPDATE_SOURCES/POLYMYTH_PERSONALITY_SITE_5_2/. The preceding standalone edition and R37 website content can be recovered from the same folder. Response collection is disabled. Other project routes and downloads are retained. This package has not been deployed.

For a clean checkout, run node scripts/restore-upload-source.cjs followed by node scripts/verify-prebuilt-site.cjs. CURRENT_RELEASE_STATUS.json identifies this release. Exact file checksums are in PACKAGE_CONTENTS_SHA256.json.

Previous release notes follow.

MEPHISTODATA R37 | PRIVATE REVIEW PACKAGE | 2026-12-02

A clean restore now includes the current main and Research catalogue source. R36 had two stale alias checksums and one stale physical override checksum after renaming the personality project. The restored pages use the exact R36 public bytes. The homepage Agora invitation now describes the schedule and alerts it links to. The personality pilot restores the shared reader wrapping stylesheet. No pilot questions, scoring, checkout, protected lesson or game content changed.

Keep exact R36 for rollback. SHA-256: 8777cd1a81eeb3d958254fab792fe854d79ee8d84d202733548ab0724f321455. This is a private package. Do not deploy it as-is: the website offer and hosted checkout still differ.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R34 | PRIVATE REVIEW PACKAGE | 2026-12-02

The Grammar Logic now distinguishes a genuine missing be from a verb with another valid use, teaches negative concord as a register choice, and gives clearer examples of empty definitions and claims that exceed their evidence. Issue and resource codes, books, worksheet assignments and protected content did not change.

Do not deploy this full package as-is. Website and hosted checkout terms remain out of sync. Keep exact R33 as rollback; the target SHA-256 is a99878d9fb6435706875f3a78f52a1306d6743b66a61a1e7f6e644ff53655c11. Nothing was deployed.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R33 | PRIVATE REVIEW PACKAGE | 2026-12-02

The Research catalogue now links to /polymythpersonalitytest/. This V5.6 research demonstration displays one fictional profile per Spider-Man film portrayal, with all sixteen overlaps and the role named only beside scene examples. The V5.6 pilot CLI reproduced the embedded results. The site page does not collect answers, give personal scores or represent validated assessment.

This full package has not been deployed. R32 stays intact as rollback. Protected Learning Modules and the Gleaners PDFs remain in the archive and unchanged; the existing production encrypted teaching bundle is unchanged. The website and hosted checkout terms remain out of sync. Do not deploy the full package as-is. The standalone pilot was used as source evidence and has not been copied into the public tree.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R32 | PRIVATE REVIEW PACKAGE | 2026-12-02

The Gleaners (Module 43) now asks students to choose their own visual evidence at Question 2. After Question 3 they research an exhibition fact and a contemporary response, then explain which part of their first judgment they would keep or revise. The three protected PDFs match the changed source. The student, worksheet and teacher editions retain 6, 3 and 5 pages respectively, with tagged headings, image description and original lesson QR destination. All 14 pages passed digital scans at three print scales.

This is a private source update, not a live release. Do not deploy this full archive as-is. The paid offer and hosted checkout still have different terms. Stripe, all public files, and the existing encrypted module bundle are unchanged. New protected content needs the authorized production sealing and access checks described below. Preserve exact R31 as rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R31 | PRIVATE REVIEW PACKAGE | 2026-12-02

Contains the complete R28 website and both protected R29 and R30 teaching source updates. Use R30 for the latest 67 lessons, 201 PDFs and 85 named routes. R31 additionally keeps the teaching context and source descriptions concealed until the reader opens the reveal on the timeline. Dates and date types remain visible. The Bookworm current-source lookup honors the package's verified physical override, restoring session and party lookups. The Bookworm generator incorporates the 56-field standard and 57-field optional form while preserving existing public downloads.

Do not deploy this ZIP as-is. The R29 review records that checkout still describes four 90-minute classes, while the revised offer promises nine at CAD 480. Confirm matching terms before publishing the paid offer. Nothing in this package changes Stripe or the existing public bytes. The 67 lessons and timeline remain in protected source; the existing encrypted module bundle and handler are untouched. Rehearse or seal only in the authorized private environment, with the appropriate settings and access tests. Use UPDATE_SOURCES/MODULE_TIMELINE_R30 for the newest protected source. Never add this extracted archive wholesale to a public repository. UPDATE_SOURCES and all private material stay outside public/. The separate personality research kit is not a live or production-ready personality test.

To inspect the website package, restore editable source with node scripts/restore-upload-source.cjs and check its public inventory with node scripts/verify-prebuilt-site.cjs. See R31_REVIEW_RECEIPT.txt for the exact predecessor and independent improvements. Restore by unpacking the predecessor in a clean private folder; never copy it over this working copy.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R28 | LEIZU AND CONSOLIDATED WEBSITE

Leizu offers one free trial class. The Starter Block is nine 90-minute classes for $480 CAD. The homepage tutoring flyer opens the Leizu offer, and the trial request runs through the existing inquiry form without a payment step. The Agora notice still opens its public seminar list. Stripe amount, checkout link and payment settings were preserved. The hosted Stripe description and live form delivery remain unverified.

This R27 successor retains the published-path inventory, Bookworm creator, reviews and public PDF QR fixes. It incorporates the verified v167 Methodologylist surfaces and includes the latest 54-module, 162-PDF timeline source, TED-Ed playlist and link map inside the protected source handoff. The existing production module function and encrypted data are retained until resealed with the production settings. The offline historical QR source editions remain separately available from the exact reference in UPDATE_SOURCES/CONSOLIDATED_WEBSITE_2026-12-01/UPSTREAM_AND_PRESERVATION.json.

Use the existing SeminarSchools-Deploy-FINAL9.cmd workflow. The publish directory is public/. To restore editable source, run `node scripts/restore-upload-source.cjs`. To prepare the new protected module bundle in an authorized environment with the existing production settings, run `node UPDATE_SOURCES/MODULE_TIMELINE_2026-12-01/scripts/prepare-tutoring-site.mjs .` from that restored source. The module installer also includes local student, teacher, PDF and route checks. Keep the source and settings outside public/.

R27 remains the rollback for R28. No live deployment was recorded for R28.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R26 | STUDENT WRITING CALENDAR

CKSTEM confirms March 15, 2027 as the registration date for the Canadian writing contest. No cutoff hour is stated. The online contest sitting is separately scheduled April 1–16. The previous watch link stays usable. This prebuilt archive is not deployed. Download R25 version 2 to roll back.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R22 | BUMI FESTIVAL IN THE HISTORICAL ARCHIVE

The completed BUMI Festival role now appears in its chronological period and remains dated 2024–2025. No application or career archive document changed. This ZIP has not been deployed. R21 remains the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R21 | BUMI FESTIVAL CV DATES

BUMI Festival is dated 2024–2025 on the CV, localized archive and current downloads. The role elsewhere in the CV is unchanged. Prior releases are untouched. This ZIP has not been deployed. R20 remains the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R20 | STUDENT WRITING CALENDAR

One organizer-checked Canadian youth poetry prize. The duplicate now opens the canonical listing, the public feeds use one stable identity, and the old iCalendar link still works. A previously imported standalone duplicate may need manual removal. April 30, 2027 is date-only, with no organizer closing hour stated. This ZIP has not been deployed. R19 remains the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R19 | BOOKWORM BURROWS CHARACTER CREATOR

Choose Quick Character Sheet, Character & Class Workbook, Story Workshop or First Letters. The opening screen links to the tablet rubric, saved cards and materials. The workshop starts with a character name and an animal, with the fictional calendar available from the story. Quick, Workbook and Workshop make the two-sided play card with fillable Adventure Notes. The original QR address, saved-card formats, earlier routes and accepted rubric remain in use. R18 is the rollback. The public Seminar Schools deployment is pending.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R18 | BOOKWORM BURROWS MATRIX WORKSHOP

Matrix+ opens with four creator choices and the tablet rubric. The Original Matrix shares navigation and submission between pointer and keyboard. Classic, Quick and Workbook can make a two-sided A4 play card with the existing QR and fillable Adventure Notes. The guide can record tablet evidence and calculate all eleven scores. The full workshop save and the three print editions remain available. R17 is the verified predecessor. Deployment is pending.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R17 | STUDENT REVIEWS

Andrew joins the student reviews. All five entries display five stars and the review text. The Google Reviews link remains above the entries. Deployment is pending. R16 is the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R16 | BOOKWORM BURROWS MATRIX+

The original ouroboros QR opens Matrix+ at /bookwormcard/. The Quick Character Sheet, Character & Class Workbook and First Letters Writing Edition are available alongside the interactive creator, original Matrix workshop, saved card importer, tablet, Adventure Notes, guides and earlier editions. The stamp was decoded from 24 public PDFs and five standalone documents. Deployment is pending. R15 is the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R15 | STUDENT REVIEWS

Four student reviews display five stars and the review text. Alex Liu and YanTong Huo join the two existing reviews. The student reviews section links to Google. The live site still serves the earlier reviews page. R14 remains the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R14 | STUDENT WRITING CALENDAR

Five organizer-checked listings: World Historian, Trust for Sustainable Living, Ottawa Public Library, Canterbury Tales and Royal Canadian Legion. Dates, eligibility, links and calendar precision are updated. The Legion finding remains undated; former World Historian watch links stay usable. This ZIP has not been deployed. R13 remains the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R13 | BOOKWORM TABLET SCORING CLARITY

The current Guide, Everything, Synthesized Rubric, and BB rules now distinguish baselines, a changed formula, comparable evidence of growth and assignment XP. The underlying scoring engine, print PDFs, earlier editions and player state are unchanged. R12 remains the rollback. No deployment.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R12 | CONTEST DEADLINES AND HARLEM SOURCE FIDELITY

The calendar preserves the earlier Kenyon submission cutoff, explains the conflicting publisher rules, and distinguishes the three Polyphony paths. Harlem preparation separates story evidence, fictional setting, school history, and a legal wage benchmark. No deployment or changed game state. R11 remains the rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R11 | ADVENTURE NOTES AND READING ACCESS

Use the persistent Adventure Notes back as a fillable PDF, or print a notes-first back. The one-page A4 combine tool keeps the original front and registers the 41 back fields. The Teacher Resources listing separates public reading from signed-in PDF and assignment functions. The campaign and Stripe are unchanged. R10 remains the rollback. No deployment.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R10 | HARLEM PLAY AND SOURCE EVIDENCE

This complete package aligns the board clock and hospital chronology, replaces the unverified newspaper imitation with linked dated sources, separates dramatized choices from documented evidence and supplies the optional church passage, corrects the replay ending by edition, and gives teachers two period radio advertisements. Prior state and protected modules are unchanged. R08 remains the exact rollback. No deployment.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R08 | LEIZU INTAKE LANGUAGE AND HARLEM STORY SOURCES

The four localized Leizu intakes preserve their language for the portfolio and scholarship prompts, confirmations, and native return route. The underlying payment settings are unchanged. Harlem distinguishes the story’s 1958 publication, Yale’s earlier drafts, and the game’s reconstructed date and setting. The existing CommonLit link remains. No live site or accepted campaign changes. Use R06 for rollback. R07 was verified locally but not delivered.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R06 | HARLEM PLAY AND READER WRAPPING

For a new Harlem journey, the party opens aboard the Rainbow Ship and chooses its own name before reaching the Sunday landing. The Saturday encounter stays available as ghost replay and the Sunday service is an optional scene. Accepted play resumes where it stopped; mismatched party records are not returned. The character-card return page now loads the site reader wrapping stylesheet. Source restoration, targeted tests and the website inventory are checked separately. No live deployment, Stripe, private student card or accepted campaign edit. Use R05 for rollback.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R05 | VERIFIED CALENDAR AND FIRST LETTERS CONTEXT

This complete ZIP corrects five published writing-contest deadline listings and places Inklings on the undated watchlist. It keeps prior River of Words routes and watch feeds, with one active record. The current First Letters invitation, guide and linked writing edition replace an unavailable experimental startup source in AI access and exact lookup. BB* governs the fresh opening; accepted CC* state governs resume. Earlier ZIPs remain rollback copies. No live deployment, payment configuration, manuscript or accepted campaign was changed.

PREDECESSOR PACKAGE INFORMATION

MEPHISTODATA R04 | RECONCILED WEBSITE PACKAGE

This complete ZIP preserves Bookworm website version 27, including the Rainbow-ship opening and the new character-work and return pages. It also retains Mephistodata R03 fixes: the dedicated Mulberry scholarship intent and free first-conversation route, the Dominus Mundi origin reply check, the approved Boy and the Earworm additions, and the three corrected book-catalogue pages. The new character-card return page now follows the shared site geometry contract. No campaign, Stripe configuration or public site was changed. Both predecessor downloads remain available.

PREDECESSOR PACKAGE INFORMATION

BOOKWORM BURROWS RAINBOW SHIP FIRST JOURNEY

BB* starts a fresh journey with the cryochambers, the holographic creation and a name chosen by the players. The Mindflayer rule identifies which choices feed it and how a hero’s earworm grows. The earlier character-card return, accepted campaign and prior archive sources are preserved.

Previous archive instructions

BOOKWORM BURROWS CHARACTER WORK AND CARD RETURN

The homepage opens the First Letters online or offers three blank print editions. Players can print all their replies or their selected answers. Guides can open or read the submitted work and return a two-sided character card. The appendix in UPDATE_SOURCES/BB_CHARACTER_WORK_AND_CARD_2026-11-26 records the prompt audit and print sources.

Use this successor ZIP with the existing uploader. The public site is in public/. This ZIP has not been deployed.

PREVIOUS PACKAGE INFORMATION

MEPHISTODATA DAILY REVIEW 01 | INTER-INDEPENDENCE RULE

The website is in public/. Use this complete successor ZIP with the existing upload workflow. The first pass updates the named ML* rule, preserves the old bookmark, adds a direct-entry test for projects and chapters, and clarifies the Polymyth framework and keyboard focus. No private modules or campaigns were changed. This ZIP has not been deployed.

BASE PACKAGE INFORMATION
SEMINAR SCHOOLS WEBSITE AND ONE TUTORING MODULE

Use this ZIP with the existing website uploader. The public site is in public/. The encrypted Ran module and separate teacher access are included. See TUTORING_MODULES_SETUP.md to configure them on Netlify.

The archive incorporates the website changes from master version 156. This ZIP has not been deployed to Seminar Schools.

PREVIOUS PACKAGE INFORMATION
HOMEPAGE WEB HIERARCHY

Website version23 adds a hierarchical homepage web. Seven subject categories open into subcategories and project families. The web derives its project titles, descriptions and destinations from the current catalogue. Earlier activities, BB repairs and DM updates are preserved. This package has not been deployed.

PREVIOUS PACKAGE INFORMATION:
TEACHER RESOURCES ORGANIZATION

Website version22 places AI Teacher Resources within Teacher Resources. Existing activities, URLs, descriptions, BB repairs and DM updates are preserved. This package has not been deployed.

PREVIOUS PACKAGE INFORMATION:
BBINVITE QUESTION REVISION — WEBSITE VERSION 21

The First Letters now ask concrete questions about characters, actions, objects, decisions and evidence. The original layout, art, saved-answer keys and controls are preserved. The public upload contains reusable rules and synthetic checks; private portraits, exact conversation evidence and campaign records remain in the complete master. Existing FINAL9 deployment repairs and DM0.3.33 content are preserved. This archive has not been deployed.

PREVIOUS PACKAGE INFORMATION (preserved history):
BB VISUAL CONTINUITY UPDATE — WEBSITE VERSION 20

BB char-006 now separates the requested depiction form, background and style. Its source references and inspection checks are form-specific. The public upload contains reusable rules and synthetic checks; private portraits, exact conversation evidence and campaign records remain in the complete master. Existing FINAL9 deployment repairs and DM0.3.33 content are preserved. This archive has not been deployed.

PREVIOUS PACKAGE INFORMATION (preserved history):
BB VISUAL CONTINUITY UPDATE — WEBSITE VERSION 19

BB char-006 now separates the requested depiction form, background and style. Its source references and inspection checks are form-specific. The public upload contains reusable rules and synthetic checks; private portraits, exact conversation evidence and campaign records remain in the complete master. Existing FINAL9 deployment repairs and DM0.3.33 content are preserved. This archive has not been deployed.

PREVIOUS PACKAGE INFORMATION (preserved history):
SEMINAR SCHOOLS WEBSITE UPLOAD PACKAGE — VERSION 18

Select SeminarSchools_01_Website.zip in the existing SeminarSchools-Deploy-FINAL9.cmd.
This ZIP preserves every version17 public path and repairs byte preservation through Git, Netlify build triggering, and helper module discovery. It includes the latest canonical DM0.3.33 content. Existing Polymythcal interaction repairs, private-source boundaries and uploader workflows are retained. Netlify restores source support and verifies the included public files.

Private masters and historical sources remain in the complete master archive. This package has not been deployed. Full release certification and exhaustive account-history coverage are not claimed; CURRENT_RELEASE_STATUS.json records the remaining limitations.

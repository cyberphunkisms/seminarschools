# Seminar Schools PDF QR revisions — November 30, 2026

The recovered R25 website and current companion packages contain **280 checked PDF occurrences**, representing **252 distinct revised byte sequences**. **278 occurrences changed**; two already-correct standalone PDFs remain byte-identical. All checked PDFs decode to their assigned project destination. No pages were added; **23 earlier QR-only pages were removed**. The website has not been deployed.

| Recovered scope | PDF occurrences |
|---|---:|
| R25 public website, direct PDFs | 75 |
| PDFs inside the website CV ZIP | 27 |
| Private sources, 17 lesson modules | 50 |
| Historical PDF packages, parts 1 and 2 | 63 |
| Historical source editions | 29 |
| Standalone editions, including Ran and older grammar copies | 36 |
| Total | 280 |

`inventory.csv` and `inventory.json` identify every occurrence, source and output SHA-256, page counts, destination, repair and scan resolution. Repeated download aliases are counted as occurrences, not different resources. The 27 packed CV PDFs are byte-identical to their corrected loose downloads.

## Destinations used

These routing choices follow the resource's project and the routes present in the recovered source. Bookworm codes already pointing to the character creator were retained where readable. The supplied general Seminar Schools artwork remains unchanged as an asset; its homepage code was removed from project PDFs where it supplied the wrong project destination.

| Resource category | QR destination |
|---|---|
| Bookworm Burrows cards, books, rubrics and Burrow notebooks | https://seminarschools.com/bookwormcard/ |
| Archipelagos | https://seminarschools.com/Archipelagos/ |
| Grammar materials | https://seminarschools.com/grammarlogic/ |
| General teaching, assessment and lesson resources | https://seminarschools.com/teacherresources/ |
| IELTS band guide | https://seminarschools.com/teacherresources/ieltsrubric/ |
| Writing contest prompt directory | https://seminarschools.com/projects/teaching/writing-contest-prompt-directory/ |
| CVs and career archive | https://seminarschools.com/saul/ |
| Polymyth source collections | https://seminarschools.com/polymyth/ |
| Private numbered lessons | https://seminarschools.com/modules/N/ (N = 1–17) |
| Ran standalone lesson and complete teaching module | https://seminarschools.com/modules/1/ |
| Leizu browser-print flyers | https://seminarschools.com/leizu/ |

The Archipelagos live route was observed redirecting to lowercase `/archipelagos/`. Route checks in this handoff prove the local page or protected handler plus private source. They do not certify future hosting availability or successful authentication. A deep source-citation QR in `English_and_ESL_One_Session_Lessons.pdf` remains separate from its general teaching-resource QR.

## Verification

All final PDF pages were rendered and scanned at 150 DPI, with a 300 DPI fallback where required. The established `verify_print_qr.py` also passed its exact-payload, recorded-placement, page-count, SHA-256 and packed-alias checks: 77 artifacts and 27 aliases, zero failures. Its two existing 150-DPI advisories concern older Bookworm rubric artwork; those codes pass at 300 DPI. Physical paper/camera scanning has not been performed.

Before-and-after checks preserve original page geometry and character positions, existing forms and widget appearances, language and tagging structures, and all non-QR hyperlinks. Pixel comparisons permit changes only inside recorded QR regions, with a four-level colour-channel tolerance for renderer antialiasing. QR graphics are artifacts; added links use standard URI annotations and are tagged when an existing tagged PDF requires them. This preserves existing accessibility; it is not a new PDF/UA certification for previously untagged historical PDFs.

The original Bookwormcard verifier retains every original assertion. Both current downloads still have **22 pages and 56 fields**, matching widgets, writing rules, accessible structures, working hyperlinks and fill-and-reopen results. The five-page web placement checker retains its destination, image dimension and flow checks and now decodes the actual PNG. Seventeen registered browser-print pages pass image/link/project agreement checks. Twelve regression tests cover missing, wrong, obscured, encrypted and corrupt PDFs, unknown categories, nested ZIPs, filled fields and removal of a proven QR-only leaf carrying two codes.

Fresh exports from lessons 2–17 (48 PDFs), the module 1 JavaScript exporter, and both Bookwormcard aliases decode correctly. Separate anonymous, class and teacher access checks pass for all 17 private modules.

## Reusable checks

From the website directory:

```sh
python3 -m pip install -r scripts/requirements-pdf-qr.txt
npm run verify:qr-all
```

For other exports:

```sh
python3 scripts/verify-pdf-qrs.py --root EXPORT_FOLDER --report qr-results.json
```

The new scanner recursively checks PDFs inside ZIPs, rejects unknown categories, detects missing or unreadable project codes, and reports inaccessible files separately. Use `--policy destinations.json` for an explicit object mapping relative PDF paths to exact URLs. Use `--routes-root WEBSITE/public` to validate local routes and `--private-root PRIVATE/private-modules` for protected module destinations. Missing or unreadable PDFs and an empty selected corpus return a failing exit status. The added GitHub workflow runs verification only; it contains no deployment step.

The existing `verify_print_qr.py`, its policy and compatible release manifest remain available. `pdf_qr.py` supplies QR generation and guarded PDF repair; reviewed placements are bound to exact source hashes in `pdf-qr-placement-overrides.json`. New files without safe space fail for review rather than adding a page automatically.

## Boundaries and remaining blockers

* **Encrypted private bundle:** `netlify/functions/tutoring-modules.enc` retains its original bytes. Its existing `MODULES_KEY` was unavailable, so the encrypted PDF contents could not be decoded or resealed. The corrected 50 PDFs, module assets and editable sources are delivered in the private package. The existing sealing script can incorporate them using the established key. No password or access policy was changed.
* **Fresh Bookworm form contract:** the editable source includes `bb_priorityPreferences`, producing 57 fields, whereas the existing accepted download and its preserved verifier require 56. The export's QR checks pass. Full regeneration against that 56-field contract remains unresolved. The fresh 57-field fixture was not installed over the accepted downloads. Source label spacing was adjusted to avoid its existing collision without changing writing-field rectangles or removing prompt text.
* **Historical coverage:** all PDFs in the recovered current packages and selected standalone resources were examined. The inherited historical inventory lists R03, R05, R10, R12, R15 and R17 as unexamined older releases. Those entire releases were not rescanned here. This handoff does not claim coverage of every historical release, lost local export, or the whole account. External grammar textbooks and Chapter 0 book drafts are outside this Seminar Schools resource inventory.

## Provenance

Website source: `SeminarSchools_Mephistodata_2026-11-30_R25.zip`, source SHA-256 `a194230488356682f4b1b948ba871b3ffca6eacff8f14c8b142a38c666953377`. R25's newer Archipelagos and modular-adventure placements and original page counts were retained. Companion inputs: private modules version 4, historical PDF parts 1 and 2 version 2, and historical source editions version 1. Their later content and Bookworm QR improvements were merged before repair. The versioned source identities and package hashes are recorded in `latest-companion-merge.json` and `r25-comparison.json`.

Original verifier references supplied with the request:

* https://github.com/cyberphunkisms/seminarschools/blob/master/scripts/verify-bb-qr-placement.js
* https://github.com/cyberphunkisms/seminarschools/blob/master/scripts/verify-bookwormcard-pdfs.py

The current R25 copies are retained under `original-checks/`; changes to those verifiers add checks without removing their existing assertions. The supplied SVG and five PNG sizes decode to https://seminarschools.com/ and are retained unchanged under `supplied-assets/`.

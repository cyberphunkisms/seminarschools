# Seminar Schools R29 completion pack

This update installs over the verified **R28 full website ZIP**. R28’s archive SHA-256 is `cd55322d1f1210c5bbd333e12a13a76348f2cfb078713b2c6408f257a7256fc5`. [R28 website ZIP](https://chatgpt.com/library?file_id=libfile_fde3_f-5a48ff17e54081918e27688e971b8100_5304b56f0d00819184fb40e21a34907d&account_id=personal)

## What is ready

- The protected catalogue contains **67 lessons and 201 PDFs**. IDs 55 to 58 contain the four outstanding TED-Ed pilot companions. IDs 59 to 67 add nine scene-based lessons with self-contained readings and an original revision or transfer task. Existing numbered routes, source citations, and printed QR destinations are retained.
- The ENG4U portfolio covers **70 of 70 expectations at the task-mapping level**. It preserves the 16 earlier links and adds 54 evidence tasks. Nine examples show where existing Ontario work might also support practice in another system. Student attainment requires assessment of actual work.
- All 411 supported prompts now let learners check the published criteria against their drafts in the browser. Revising a directly associated answer resets the check so a learner can assess the new draft. Teachers can review exported work against the separate guides.
- The Bookworm generator now reproduces the 56-field standard form with 22 pages. The optional extended build keeps the additional priorities field in a 57-field form. Existing downloadable PDFs are unchanged.
- Direct Google Docs export is implemented and hidden until the site owner supplies the approved Google client ID and HTTPS origin. The simulated consent, cancellation, upload and fallback tests passed. [Google Docs setup](protected-module-source/GOOGLE_DOCS_SETUP.md)

## Install into a private working copy

Run `python install-on-r28.py /path/to/unpacked-R28`. The installer checks the base and release file hashes, installs the Bookworm generator, and stages the revised module source under `UPDATE_SOURCES/MODULE_TIMELINE_R29`. It leaves public HTML, public PDFs, Stripe configuration, and the old encrypted function bundle unchanged. R28 remains the rollback.

To rehearse sealing, use an isolated directory and test credentials. To prepare the actual site, use its existing production configuration in an authorized private environment and run `node UPDATE_SOURCES/MODULE_TIMELINE_R29/scripts/prepare-tutoring-site.mjs /path/to/unpacked-R28` from the prepared site folder. Verify anonymous, student and teacher access after deployment and confirm that printed number URLs still work.

The full R28 archive and this update include plaintext private lessons and teacher material. Keep both packages and the extracted source outside the **public GitHub repository**. A blanket `git add -A` on the extracted source can push protected material. Use the authorized production deployment path with the public publish directory and the sealed function data.

## Remaining checklist

| # | Current result and dependency |
| ---: | --- |
| 1 | Protected installation passed locally for all 67 lessons and 85 semantic routes. The enrolled-student and teacher checks still need production Netlify access and the production module settings. |
| 2 | Leizu’s mock trial and checkout routing passed. The live Stripe checkout shows CAD $480 before tax and explicitly describes four 90-minute sessions. The new site offer promises nine. Live release and inbox delivery await resolution and authorized publishing. |
| 3 | R28’s digital QR gate passed. The latest live checks found 71 older/different PDFs and four missing routes among 75 sampled URLs. The four actual print-and-phone test scans and undocumented offline files remain open. |
| 4 | Standard and extended Bookworm regeneration passed the local field, fill, reopen and QR checks. The accepted public PDF files are retained. |
| 5 | Three pilots and both Ran cues were rechecked. Continuous playback/caption rendering and actual classroom trials remain unverified. The reading routes remain available. |
| 6 | The recovered current lesson materials remain usable. The historical catalogue designs, exact original Gleaners wording and the exact remembered Roman attack and Vikings upload still need primary evidence. |
| 7 | Nine additional international scene-based lessons are ready. Further expansion remains open-ended. |
| 8 | Four new TED-Ed companion lessons complete the five documented pilot designs, counting the existing Module 47. The wider 1,917-title playlist conversion and the unclassified sitemap item remain open. |
| 9 | All 70 ENG4U expectations have task mappings. Review completed student work to evaluate attainment. Additional curriculum systems can be added where item-level source evidence supports the mapping. |
| 10 | Learner self-review is the default for this release. A teacher can assess exported work. |
| 11 | Optional Docs export passed simulated tests across all 67 routes. The live Google OAuth setup and first authorized real export remain open. |
| 12 | The source-linked ML* draft and the Bookworm Tablet lineage are written. The canonical name and entry await the owner’s ratification. |

# Install the module timeline on Seminar Schools

The timeline and TED-Ed playlist belong in `private-modules/timeline/`. Keep that directory outside the publish folder. The existing tutoring modules function serves `/moduletimeline/` and its nested assets. The same class password opens the timeline, the playlist, and student lessons. Direct teacher HTML and PDF links keep the separate teacher password.

## URL and file layout

| Address | Data |
| --- | --- |
| `/moduletimeline/` | `private-modules/timeline/index.html` |
| `/moduletimeline/ted-ed/` | `private-modules/timeline/ted-ed/index.html` |
| `/modules/english/ran` | Existing Module 1, with the semantic address visible |
| `/modules/esl/denote` | Project module linked to the original Denote activity |
| `/modules/english` or `/modules/esl` | Timeline link map filtered by the requested subject |
| `/modules/1/` | Identical previous student route and QR destination |
| `/modules/1/teacher.html` | Identical previous teacher route |
| `/modules/english/ran/teacher.html` | Same protected teacher guide at the semantic address |

The signed class and teacher sessions are shared across the two app paths. A session already active under the old package may require one sign-in at the timeline; a new sign-in opens the same session for both paths. All current PDF and QR destinations remain numbered. Lesson fragments work under semantic and numbered addresses.

## Reconcile the current website archive

1. Open a working copy of the current full website release. Leave the live project and existing encrypted package in place while reviewing the handoff.
2. Run the included Node checks without real credentials.

   ```sh
   node scripts/verify-tutoring-modules.mjs
   node scripts/verify-timeline-routes.mjs
   ```

3. Use the existing authorized Netlify project environment for `MODULES_KEY`, `MODULES_PASSWORD_PREFIX`, and `MODULES_TEACHER_PASSWORD`. Keep them out of the files and archive. Run the prepared command with the full website working copy as its argument.

   ```sh
   node scripts/prepare-tutoring-site.mjs /path/to/unpacked-website
   ```

   It validates the package hashes and the existing encrypted bundle configuration. It accepts the exact predecessor handler used by the verified site release, or the identical timeline handler. A divergent newer handler needs a manual merge of these route changes. The command works against the named local copy and performs no deployment.
4. In an authorized deployment preview, open the timeline and a numbered or subject link as a student. Try opening a teacher page and PDF with the class session, then with the teacher session. Open one printed QR to verify its original numeric link.

See `TUTORING_MODULES_SETUP.md` for the existing local module tooling and Netlify setup.

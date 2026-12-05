# Learning Modules in R43

The protected source includes the December 3 revamp and its editable files. Its 67
numbered lessons, 201 PDFs, 85 established named routes and 13 subject indexes are
retained. Four teaching paths and the short media study activities appear in the
class catalogue. Two unnumbered film lessons, a comparison seminar, and their
print sheets open at /modules/drafts/ through the same class sign-in. The guide
at /modules/drafts/teacher.html uses the existing teacher sign-in.

Run python3 Preview_Modules.py to use the collection on your own computer before
a hosted build. The local preview exposes the materials to the person who opens
this export. The existing production build hook reseals the revised source using
the host's class and teacher settings. Without host settings, a build preview
carries the inherited encrypted R42 bundle. The local lesson preview reads R43
source directly.

The [lesson review](MODULE_REVIEW_R42.md), [activity register](REVIEW_TO_CHANGES.csv)
and [research handoff](RESEARCH_PROMPT.md) record the changes.

## Previous deployment instructions

# Tutoring module deployment

The current protected catalogue contains 67 numbered lessons, each with a lesson PDF, worksheet PDF and teacher guide PDF. The chronology and subject index cover 85 named routes. These comprise the 67 lessons and 18 related projects across 13 subjects. The current source includes the revised visual evidence and exhibition research tasks in Module 43, The Gleaners.

## Hosted build

The Netlify build restores the private source from this release and runs `scripts/prepare-protected-learning.mjs`. It validates the current module files against their manifest, then seals them and installs the matching handler. Use the site's existing private `MODULES_KEY`, `MODULES_PASSWORD_PREFIX` and `MODULES_TEACHER_PASSWORD` in the authorized build and Functions environments. The encrypted output and handler belong under `netlify/functions/`. Private lesson source stays outside `public/`.

A production build requires all three settings. A local or preview build with none preserves the packaged encrypted bundle. A partially configured build stops before changing the bundle. The saved website ZIP includes the preceding encrypted bundle so the existing deployment can be recovered independently of a new build. Newly sealed bundles use fresh encryption nonces.

## Verify the lesson and timeline routes

Run these commands from the restored website root. The checks use temporary settings and exercise the student and teacher roles.

```sh
node scripts/restore-upload-source.cjs
node UPDATE_SOURCES/MODULE_TIMELINE_R30/scripts/verify-tutoring-modules.mjs
node UPDATE_SOURCES/MODULE_TIMELINE_R30/scripts/verify-timeline-routes.mjs
node UPDATE_SOURCES/MODULE_TIMELINE_R30/scripts/verify-timeline-staged-reveal.mjs
```

The catalogue opens at `/modules/` and the chronology at `/moduletimeline/`. Existing numbered QR addresses remain valid. For example, `/modules/1/` and `/modules/english/ran` reach the same lesson. Student credentials open the lesson and worksheet. The teacher HTML and PDF require the separate teacher login. The protected `/modules/esl/grammar-logic` entry links to the public Grammar Logic catalogue at `/grammarlogic/`.

## Earlier private edition

The preceding 42-lesson catalogue was distributed as `SeminarSchools_Private_Modules_2026-11-30.zip`, version 9. The owner preview for that edition was version 17. Its archive SHA-256 is `e9712666d418a3ffef0d6b642eb1a2a7344bf2115a1c61dd7b9184e94d86f51b`.

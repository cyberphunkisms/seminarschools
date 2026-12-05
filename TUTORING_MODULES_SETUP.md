# Protected learning modules

The current catalogue contains 67 numbered lessons. Each has a student lesson, a printable worksheet and a teacher guide in PDF. The timeline includes 85 named routes across 13 subjects. The same class sign-in opens the timeline and student materials. Teacher guides require the teacher password.

The current source, automatic host build, and local verification commands are documented in [Tutoring module deployment](TUTORING_MODULES_HANDOFF.md).

## Earlier setup records

The following records describe previous editions.

The 42-lesson edition contains separate student and teacher PDFs. See [Tutoring module deployment](TUTORING_MODULES_HANDOFF.md) for the later package and hosting state.

# Current private catalogue release

The current private module ZIP includes 17 lessons, print PDFs and a local access verifier. The protected custom-domain bundle in this website package is the previous release. Build the encrypted update from the private module ZIP for a future authorized deployment.

## Previous setup record

# Current private catalogue release

The current private module ZIP contains 12 lessons and the deployment verifier. This public website source retains the predecessor encrypted bundle. Use the private module ZIP to prepare and test the new encrypted bundle with the existing Netlify project settings before publishing.

## Previous setup record

# Tutoring modules

`/modules/` lists one module. `/modules/1/` is Ran. The included module
materials are encrypted. The teacher guide requires its own password.

Set `MODULES_KEY` in Netlify to the encryption key delivered separately.
Set `MODULES_PASSWORD_PREFIX` to the class prefix and
`MODULES_TEACHER_PASSWORD` to a distinct teacher password outside the
class pattern. Make all three available to Functions at runtime. A student
enters the class prefix followed by one or more digits.

Import this ZIP through the usual website uploader, then deploy after
the Netlify variables are set. Without the correct settings, the module
stays unavailable. In a fresh browser, check the index, lesson and guide.
Confirm that the class password opens the lesson and that the guide still
requires the teacher password. Keep the encryption key and passwords out
of the website repository and ZIP.

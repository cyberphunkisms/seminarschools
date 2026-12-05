# Tutoring modules

The local catalogue has 54 lessons. *Ran* remains Module 1, and *The Gleaners* remains Module 43. Modules 44 through 54 continue the existing route numbers. Each module has a student lesson PDF, a teacher guide PDF and a saved printable worksheet. *Ran* also generates a worksheet in the browser. Open a guide through its direct teacher route. See `OPEN_FIRST.md` for pilot sources and checks.

Run the included check from the unzipped folder. It uses temporary files and test credentials and verifies the numbered lessons, all three PDFs per module, and the separate teacher gate.

```sh
node scripts/verify-tutoring-modules.mjs
```

To rebuild the expansion from `Catalogue_Expansion_Lessons.json`, run the commands below. The print check uses Poppler (`pdftoppm`). The current full catalogue also passes the package PDF QR verifier.

```sh
python -m pip install -r scripts/requirements-pdf-qr.txt reportlab
python scripts/extend-catalogue.py
python scripts/build-lessons.py --output private-modules --from-id 22
python scripts/verify-module-print.py --modules private-modules --from-id 22 --report Module_Print_Profiles.json
node scripts/verify-tutoring-modules.mjs
```

To regenerate the earlier pilot pages and PDFs, run `python scripts/build-lessons.py --output build/modules` with ReportLab installed. Regenerate *Ran* with `python scripts/build-ran.py --output build/ran --use-existing-worksheet`. That script also needs Pillow, lxml and the Liberation font files under `/usr/share/fonts/truetype/liberation`.

Keep `private-modules/` outside the public publish directory. Install the included `tutoring-modules.mjs` function and seal the source with the same `MODULES_KEY` as the production runtime. Keep the key and both passwords in private environment configuration. The site configuration must include `netlify/functions/tutoring-modules.enc` in the `tutoring-modules` function bundle.

```sh
node scripts/seal-tutoring-modules.mjs /path/to/private-modules netlify/functions/tutoring-modules.enc
```

Set `MODULES_PASSWORD_PREFIX` to the agreed class prefix. The student appends any number of digits to that prefix. Set `MODULES_TEACHER_PASSWORD` to the separate teacher password. The teacher gate covers both `teacher.html` and `teacher.pdf`.

Verify the catalogue, a numbered lesson, and the student PDF in a fresh deploy preview first. Open a second session with the class password and confirm that the teacher page and PDF still ask for the teacher password. Check that the separate teacher password opens both, then repeat those checks after publishing to the custom domain. Use the current site release as the base so later public changes and the original encrypted bundle stay recoverable in the previous release.

## Prepare the full website copy

Use a working copy of the current website release. Make the existing `MODULES_KEY`, `MODULES_PASSWORD_PREFIX`, and `MODULES_TEACHER_PASSWORD` available through its authorized local environment before running the command from this private package.

```sh
node scripts/prepare-tutoring-site.mjs /path/to/unpacked-website
```

The script checks the private file inventory, the matching website function, and the encrypted file setting before replacing the working copy’s encrypted module bundle. It refuses an incomplete configuration and leaves the existing bundle in place. Keep the three settings out of source files, logs, and archives.

The R27 website and 42 modules passed the offline Netlify Dev rehearsal with temporary role settings. The production-format function bundle contained the encrypted data and passed separate access checks. See `Netlify_Rehearsal_2026-12-01.json` and `Netlify_Function_Packaging_2026-12-01.json`. Publishing and the live role checks require access to the existing Netlify project and its matching Functions settings.

## Refresh question support and print masters

Start with this local package. Use the editable records in `ALIGNED_PILOTS/continuation/`. Earlier source JSON and build scripts reproduce earlier pages, so apply the continuation masters after restoring any prior base.

```sh
python -m pip install -r scripts/requirements-pdf-qr.txt lxml python-docx reportlab
python scripts/continue-aligned-catalogue.py
python scripts/verify-reveals-and-reading.py
python scripts/apply-reviewed-fallbacks.py
python scripts/print-existing-alignment.py
python scripts/render-aligned-pilots-office.py --modules $(seq 2 42) $(seq 44 54)
python scripts/complete-ran-print-qr.py
python scripts/make-eng4u-coverage.py
python scripts/check-continuation.py
node scripts/check-aligned-pilots.mjs
node scripts/verify-tutoring-modules.mjs
```

The LibreOffice renderer needs `soffice` on the path. Install Poppler for the two-renderer print check. Code, learner progress, and the separate teacher gate can be tested locally without the production configuration.

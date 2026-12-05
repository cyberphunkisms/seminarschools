# Seminar Schools module pilots and research

December 1, 2026

This local review package extends the verified private module version 11. It uses the R27 site release as its production baseline. The ZIP includes the previous 42 lessons and their original PDFs, plus two alignment pilots, the PDF intake, worldwide film and television research and the partial TED-Ed census.

- `SeminarSchools_Implementation_Checklist.md` records completed and remaining work.
- `private-modules/1/` holds the *Ran* pilot and its new printable worksheet.
- `private-modules/43/` holds *The Gleaners* student lesson, worksheet and separate teacher guide. The student sees a neutral title until opening the context.
- `RESEARCH/` contains the 42-entry attachment screen, exact checks for seven selected entries, and the 33-work world scene bank.
- `RESEARCH/ted/` contains the 204-row inventory and five pilot designs.
- `ALIGNED_PILOTS/` contains the two cited question records and print source. The packaged painting file matches the source image in the October 30 Bookworm Burrows archive at SHA-256 `93f435edacd30f8c4f0b8558d2bc2dbeb5d3990ab04215230af68bda04f0528a`. Its artwork is Jean-François Millet’s *The Gleaners*, 1857, Musée d’Orsay RF 592. See the [museum record](https://www.musee-orsay.fr/en/artworks/des-glaneuses-342) and [reproduction record](https://commons.wikimedia.org/wiki/File:Jean-Fran%C3%A7ois_Millet_-_Gleaners_-_Google_Art_Project.jpg).

The existing teacher guide format remains `/modules/<number>/teacher.html` and `/modules/<number>/teacher.pdf`. The local route test uses temporary credentials. The production site has its own configuration.

Run `node scripts/verify-tutoring-modules.mjs` for the packaged route and access checks. Run `node scripts/check-aligned-pilots.mjs` for the local note and export checks. The build script for the two pilots applies once to a fresh version 11 working copy with the pilot inputs, CSS and asset scripts already present. Printing uses the Python print-source script and LibreOffice Office renderer included here. The production package instructions remain in `TUTORING_MODULES_SETUP.md`.

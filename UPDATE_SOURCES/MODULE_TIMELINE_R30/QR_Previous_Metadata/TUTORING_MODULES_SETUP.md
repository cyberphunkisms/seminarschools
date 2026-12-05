# Tutoring modules

The catalogue lives at `/modules/`, and the current module pages use permanent numbers. The *Ran* route remains `/modules/1/`. The eleven pilot lessons use `/modules/2/` through `/modules/12/`. Each numbered module has a student lesson PDF. The teacher PDF is on the teacher route.

Run the included check from the unzipped folder. It uses temporary files and test credentials and verifies the numbered lessons, both PDFs, and the separate teacher gate.

```sh
node scripts/verify-tutoring-modules.mjs
```

To regenerate the pilot pages and PDFs from the editable lesson sources, run `python scripts/build-lessons.py --output build/modules` with ReportLab installed. Keep `private-modules/` outside the public publish directory. Install the updated `tutoring-modules.mjs` function and use the included seal script to produce the encrypted bundle for that function. Use the same `MODULES_KEY` for the seal and the Netlify runtime. Keep the key, class prefix, and teacher password in the existing private environment configuration. The site configuration must include `netlify/functions/tutoring-modules.enc` in the `tutoring-modules` function bundle.

```sh
node scripts/seal-tutoring-modules.mjs /path/to/private-modules netlify/functions/tutoring-modules.enc
```

Set `MODULES_PASSWORD_PREFIX` to the agreed class prefix. The student appends any number of digits to that prefix. Set `MODULES_TEACHER_PASSWORD` to the separate teacher password. The teacher gate covers both `teacher.html` and `teacher.pdf`.

Verify the catalogue, a numbered lesson, and the student PDF in a fresh deploy preview first. Open a second session with the class password and confirm that the teacher page and PDF still ask for the teacher password. Check that the separate teacher password opens both, then repeat those checks after publishing to the custom domain. Use the current site release as the base so later public changes and the original encrypted bundle stay recoverable in the previous release.

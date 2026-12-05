# The Grammar Logic

Edit the shared course in `public/grammarlogic/catalog.json`. Each issue has a permanent code and a stage in the learning sequence. Each activity has a permanent ID and a list of the issues it supports. A student assignment selects activity IDs. Keep individual evidence and selections outside the website.

Edit an existing record in place. Give each new issue a code, title, stage, diagnostic description (`when_to_use`) and example. Add its activities with the existing activity schema, listing their issue codes in `issues`. A resource lists the issues it supports in `targets`. The build derives the reverse links, course index, individual activity and game pages, numbered worksheets, book links and code exports. Existing issue and activity IDs remain valid for saved assignments.

Run these commands from the restored website root. The first uses the packaged book masters and pinned rendering dependencies. Review the revised worksheets before running the second.

```sh
node scripts/grammarlogic/build.cjs
python3 scripts/grammarlogic/inventory.py
```

The review command verifies changed PDFs at every page against the site's Grammar Logic QR policy. Its Python dependencies are listed in `scripts/requirements-pdf-qr.txt`. A successful review updates the course checksums, the restored source copies, the public website inventory and the QR records for the revised PDFs. A failed QR check leaves the review records and source copies intact. The website's prebuilt verification checks the approved files again at deployment.

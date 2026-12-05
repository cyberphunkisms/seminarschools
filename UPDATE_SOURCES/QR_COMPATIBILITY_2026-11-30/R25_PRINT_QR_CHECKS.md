# Checking the PDF QR codes

The supplied Seminar Schools code opens <https://seminarschools.com/>. The existing Bookworm Burrows code opens <https://seminarschools.com/bookwormcard/>. The public Bookworm Burrows handouts, rubric copies and four notebook PDFs listed in the release manifest carry both codes.

Run these checks from the unpacked site folder.

```sh
python -m pip install -r requirements-print-qr.txt
python scripts/verify_print_qr.py . --policy scripts/print-qr-policy.json --embedded-manifest PDF_QR_RELEASE_MANIFEST.json --measure-quiet --report print-qr-results.json
node scripts/verify-bb-qr-placement.js
python scripts/verify-bookwormcard-pdfs.py
```

The PDF scanner also accepts the unopened site ZIP in place of `.`. It checks the exact decoded destination and the page, placement, page count and hash recorded in the release manifest. The source-asset checks cover the existing Bookworm Burrows QR placement and downloadable form. A path-specific 150 dpi advisory records a known older print limitation. A missing expected destination at 300 dpi fails the scan for every covered PDF. Use `--strict-dpi` when checking a newly designed placement and list the new PDF in the manifest with its exact destination and coordinates.

When editing an existing PDF, compare page counts, annotations, links, searchable text and form fields before replacing its previous version. Render the final file. For a new print layout, leave a light clear border and space between the QR and nearby text or artwork. Scan a physical print at its intended size before assigning it. Digital scan results document the exported file.

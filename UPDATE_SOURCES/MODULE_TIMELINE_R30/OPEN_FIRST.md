# Seminar Schools protected modules

R30 reviews and revises the 67 numbered lessons introduced through R29. The lesson pages, guides and 201 printable files contain the revised questions. Students can still watch the clips or use the available reading routes. The 85 semantic routes and the numeric QR destinations are preserved.

[Lesson audit](RESEARCH/course-coverage/R30_Curriculum_and_Lesson_Audit.md) · [Question crosswalk](RESEARCH/course-coverage/r30-item-crosswalk.csv) · [Editable item records](RESEARCH/course-coverage/r30-item-evidence.json)

The R30 records, numbered HTML pages and print masters under `ALIGNED_PILOTS/print` are the current reviewed versions. The earlier `alignment-evidence.json`, original pilot JSON and continuation batches preserve the R29 authoring and alignment history. The ENG4U portfolio remains available at `/moduletimeline/eng4u-portfolio/`.

To re-render PDFs from these print masters, use `python scripts/render-revised-lessons.py --report /path/to/print-check.json`. Install the script dependencies WeasyPrint 70, PyMuPDF, Pillow, lxml, pypdf and zxing-cpp in the local environment first. Use `--modules 1 43` to rebuild particular lessons.

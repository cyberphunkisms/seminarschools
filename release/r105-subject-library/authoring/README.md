# Seminar Schools subject catalogue

The public subject pages continue the reviewed R105 deployment at commit `1815596b2233de9963b7e133e464afe57ef924db`.
This directory contains the editorial records and page generators for the subject catalogue and lesson updates.
The release uses verified file differences over that restored public source.

Set `SEMINAR_STUDY_BASE` to the restored predecessor checkout and `SEMINAR_STUDY_OUTPUT` to a fresh output folder. Run `catalogue.py`, `lesson_pages.py` and `physical-geography.py` in that order with Python and lxml.
The production restore applies the reviewed output using Python’s standard library.

The 224 earlier numbered lessons keep their identifiers and paired PDFs. The Rome and Zulu comparison is lesson 225. The 78 numbered Explore Canada lessons keep their workbook destinations. The six physical geography field studies are supplementary.

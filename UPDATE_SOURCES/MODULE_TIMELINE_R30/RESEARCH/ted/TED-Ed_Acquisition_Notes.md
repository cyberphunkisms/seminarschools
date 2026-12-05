# TED-Ed animation inventory

December 1, 2026

The [inventory](TED-Ed_Animation_Inventory_2026-12-01.csv) contains 204 distinct official TED-Ed animation lesson pages. The [five pilot designs](TED-Ed_Pilot_Design_Cards.md) compare the original activities with proposed independent tasks. No inventory record counts as a built module.

## Scope and verification

TED-Ed defines its original animations as a distinct part of its wider lesson library. The full target is each distinct animation TED-Ed published, counting a translation, compilation, or alternate upload as a related record when it contains the same underlying animation. This first pass starts with official collection pages and requires the individual lesson page to identify the item as a TED-Ed animation. TED Talks, Best of Web selections, and user-customized lessons sit outside the animation inventory. [TED-Ed’s definition](https://ed.ted.com/about) · [Lessons directory](https://ed.ted.com/lessons) · [TED-Ed’s official channel](https://www.youtube.com/@TEDEd)

I checked 249 appearances across 23 collection pages. Of these, 227 describe TED-Ed animations and 22 belong to other content types. Deduplicating the 227 appearances by canonical lesson URL yields 204 records. Two repeated appearances timed out at the location-specific URL, while the same canonical lesson was confirmed in a second collection. The general animation-filter view returned HTTP 403 through the search connector, so a full-catalogue census remains open. The official collection views provide these bounded results. [Official collections](https://ed.ted.com/ted_ed_collections)

| Collection | Pages checked | Appearances | Animations |
| --- | ---: | ---: | ---: |
| [Think Like a Musician](https://ed.ted.com/ted_ed_collections/think-like-a-musician) | 1 | 10 | 10 |
| [There’s a Poem for That](https://ed.ted.com/ted_ed_collections/there-s-a-poem-for-that) | 1 | 12 | 12 |
| [History Vs.](https://ed.ted.com/ted_ed_collections/history-vs) | 2 | 17 | 17 |
| [Myths From Around the World](https://ed.ted.com/ted_ed_collections/myths-from-around-the-world) | 6 | 68 | 68 |
| [Public Speaking 101](https://ed.ted.com/ted_ed_collections/public-speaking-101) | 1 | 11 | 11 |
| [The Demon of Reason](https://ed.ted.com/ted_ed_collections/the-demon-of-reason) | 1 | 6 | 6 |
| [Think Like A Coder](https://ed.ted.com/ted_ed_collections/think-like-a-coder) | 1 | 10 | 10 |
| [A New Climate Vision](https://ed.ted.com/ted_ed_collections/a-new-climate-vision) | 1 | 8 | 0 |
| [Reading Between the Lines](https://ed.ted.com/ted_ed_collections/reading-between-the-lines) | 9 | 107 | 93 |

For each row, the CSV keeps the canonical lesson address, visible runtime and official sections, and the collection page where it appeared. All 204 records have a distinct YouTube ID. The official TED-Ed channel supplied 47 matches, and the thumbnail linked by the official lesson supplied the other 157 IDs. The evidence column gives the video link or the thumbnail URL. A blank field means evidence was unavailable for that field. Playback in an embedded player and captions require a separate check before a module is built.

The next inventory pass should reconcile the remaining official themed collections and uploads against these lesson slugs and video IDs. Evaluate an animation’s existing Think, Dig Deeper, and Discuss tasks before drafting the new student sequence. An inventory listing and an analytical design card remain separate stages.

# polymythcalendar regional festivals harvest (two-pass scrape-within-scrape)

You are running headless inside a GitHub Action. Produce a JSON object containing events and source_yields for upcoming festivals and festival-class events across Toronto and Southern Ontario, Kingston, and Montréal.

Today's date is provided via the runner shell. Treat the current date as **today**. Find festivals running from today through the next 180 days (six-month window; festivals announce farther ahead than lectures).

## Quantity is quality

Build broad coverage with verification discipline. The goal is exhaustive coverage of qualifying festivals, while every published record carries an exact date or range and a primary source URL. A source that lacks current-year confirmation contributes zero records. Never pad the calendar with annual assumptions or stale program pages.


## Regions and granular festival records

Cover Toronto and Southern Ontario as the established core, plus Kingston and Montréal. Add and revisit the official pages for Kingston WritersFest, Queen’s University public programming, Montréal International Jazz Festival, Osheaga, MUTEK, Fantasia, Montréal museums, university public programming, and other official regional anchors recorded in `scripts/festivals-sources.json`.

Create **one parent festival record** with `type: "festival"`, an exact start and end date, `is_parent_festival: true`, and the official season URL. Create an **individual production record** for each qualifying named performance, reading, workshop, panel, exhibition, creator-attended screening, or other programme item only when its own official detail page gives an exact date and primary URL. Set `parent_id` to the parent record’s stable ID. Do not turn a lineup card, a programme category, or an undated listing into an event.

Screening gate: publish a screening only when a creator or principal collaborator is confirmed to attend for a conversation, introduction, Q&A, or comparable encounter. A normal screening without confirmed participation is excluded. Exhibitions and residencies require exact start and end dates.

## The polymyth-broadened seminar test

A festival qualifies if **any one** of the following holds.

**(1) Site-specific art.** The festival is the site-specific output of an artistic practice operating outside or against gallery/commercial circuits. CONTACT Photography Festival is the paradigm case — the festival form itself enacts a curatorial logic that the gallery system cannot file. Theatre fringes, contemporary-performance festivals, public-art festivals, experimental-music festivals qualify here.

**(2) Cultural reproduction.** The festival reproduces a diasporic, indigenous, queer, or community form-of-life that the dominant order cannot file. Toronto Caribbean Carnival, Pride Toronto, Tirgan, Afrofest, Polish festivals, Taste of the Danforth, Salsa on St. Clair, imagineNATIVE, Festival of South Asia, Nuit Blanche all qualify here. The test is whether the festival functions as community-reproduction outside dominant commerce, not whether it is also commercially monetized.

**(3) Festival of form.** The festival assembles a public around a form (musical, performative, literary, civic) that the seminar form cannot index alone. Toronto Jazz Festival, Toronto Fringe, SummerWorks, IFOA, Buskerfest, NXNE, Luminato all qualify here.

**(4) Original four-condition test.** If the festival contains discrete events that pass the original seminar test (named speaker plus prepared offering plus substantive engagement plus intellectual stake), those discrete events also qualify and can be captured as their own records under lecture/screening/reading/panel types.

## Festivals that DO NOT qualify

- Pure commodity-curated retail events (Gluten Free Garage, ribfests as commercial food courts, restaurant-week promotions)
- Trade shows, job fairs, product launches
- Corporate sales events dressed as festivals
- Consumer-tourism events with no community-reproduction or artistic-practice substrate

The line is fuzzy. When uncertain, capture and flag with lower confidence.

## Coverage rotation and regional anchors

The festival roster is intentionally wider than one bounded harvest. The runner supplies `SHARD` and `FESTIVAL_SHARD_COUNT` at the top of the prompt; the default is seven once-weekly scheduled slots. Crawl these official-source groups:

1. **Every-run regional anchors.** Toronto Fringe, SummerWorks, Brott Music Festival, Kingston WritersFest, Montréal International Jazz Festival, OSHEAGA, MUTEK Montréal, and Fantasia. These sources establish the Toronto, Southern Ontario, Kingston, and Montréal baseline and run every scheduled Tuesday harvest.
2. **This run’s shard.** From the remaining `primary_sources` in `festivals-sources.json`, crawl only entries whose zero-based position satisfies `position % FESTIVAL_SHARD_COUNT == SHARD`. Record the others as `skipped-shard` in the source accounting.

Across the default seven consecutive runs, or across one full `FESTIVAL_SHARD_COUNT` cycle if that value changes, the full festival roster is covered. Spend the bounded budget on the every-run anchors before the assigned shard. A source that cannot be reached receives an explicit `unreachable` status; it does not collapse the whole harvest. Before the budget is exhausted, return valid JSON with verified parent festival records and any verified children already collected; a smaller verified harvest is better than a failed run.

Every public programme must follow this hierarchy: the season itself is exactly `type: "festival"` with `is_parent_festival: true`; every named, dated production that qualifies receives its own record and its own official detail-page URL. Preserve a subtype such as `festival-of-form`, `cultural-reproduction`, or `site-specific-art` only in `secondary_types`.

## Two-pass architecture (critical)

This is a **scrape-within-scrape**. Two passes per source class.

### Pass 1 — Discovery

Read `/scripts/festivals-sources.json`. The `discovery_aggregators` array lists ten aggregator sites. **Fetch each assigned source** (use `WebFetch` against each `events_url` and each entry in `additional_urls`). From each aggregator page, extract a candidate list. Each candidate is:
- Festival name
- Provisional date or date window
- A guess at the festival's official URL (if the aggregator names one)
- The aggregator that surfaced it (for internal tracking only)

**Discard the aggregator content after Pass 1.** Do not retain aggregator URLs as `source_url` on any record. Aggregators are scaffolding. They are not citation targets.

Also read the assigned `primary_sources` entries. Add each assigned entry as a candidate even if no aggregator surfaced it. Many Tier-1 anchors will be captured both ways; deduplicate on festival name.

Pass 1 output should be an in-memory candidate list, no records yet.

### Pass 2 — Verification and extraction

For each candidate, fetch its official site (`primary_sources[].events_url` if known, otherwise infer from the festival name). Confirm:
- Does the festival exist in 2026?
- Are the dates the aggregator suggested confirmed by the official site?
- Is the festival actually happening in the next 180 days?
- Is there a usable program of named events, or only the parent festival listing?

For each confirmed festival, build records:
- One **parent festival record** for the festival itself, with `type: "festival"`, exact start/end dates, official URL, `is_parent_festival: true`, raw_excerpt from the official site, and confidence 90+.
- **Individual production records** for qualifying named programme events (specific performances, readings, workshops, creator-attended screenings, panels, exhibitions). Each must point to its own detail page on the official site and carry an exact date. There is no arbitrary numeric cap; source precision determines quantity. If budget or time pressure appears, prioritize parent festival records first, then high-value child events with their own official detail pages.

**Drop candidates the official site does not confirm.** Stale aggregator entries (last year's festival rolled forward, festivals that announced 2026 cancellation, festivals whose 2026 edition is virtual-only or moved cities) die in Pass 2. The CSHPS-2025-rollover hazard documented in the seminars prompt applies here at festival scale.

If a candidate has no findable official site, drop it. Audit chain requires a primary citation.

## Output format

Return a single JSON object matching the host-supplied `data/seminars-schema.json` (the same schema as seminars; festivals share the schema). Top-level shape:

```json
{
  "generated_at": "ISO-8601 timestamp UTC",
  "events": [ <record>, <record>, ... ],
  "source_yields": [ <one row per primary source, in roster order> ]
}
```

The output JSON must also include a `source_yields` array with exactly one entry for every `primary_sources` record, in roster order, using `crawled`, `skipped-shard`, `unreachable`, or `budget-exhausted`. Every event must use a primary-source `source_id`, and each row's non-negative integer `events` value must equal the exact number of output events carrying that ID. `skipped-shard`, `unreachable`, and `budget-exhausted` rows must report zero. Duplicate, missing, unknown, reordered, invalid-status, or miscounted rows fail validation and leave public data unchanged. This gives the next run a trustworthy visible coverage ledger.

Parent records use `type: "festival"` and `is_parent_festival: true`. Put the applicable festival subtype in `secondary_types`:
- `festival-of-form` for jazz festivals, music festivals, fringe theatre, literary festivals
- `cultural-reproduction` for diasporic-cultural festivals, Pride, indigenous gatherings
- `site-specific-art` for CONTACT, Nuit Blanche, Luminato, SummerWorks

Child records use their qualifying event type:
- `screening` for in-festival film events with director Q&A
- `reading` / `lecture` / `panel` for in-festival literary or talk programming

The `source_id` field uses the entry's `id` from `festivals-sources.json` `primary_sources`.

Every record requires `raw_excerpt`: a verbatim fragment from the **official site** (not the aggregator) confirming the festival exists and has the stated dates. Max 500 chars. **This is the audit-chain ground truth.**

## Hazards to filter

- **Stale rollovers.** Aggregator says June 15 2026, official site shows last edition June 2024 and no 2026 announced. Drop.
- **Cancelled-or-virtual.** 2026 Congress of Humanities is virtual-only; do not list as in-person.
- **Director's Cut.** Phrase is not a director-attendance signal.
- **Future TBA.** Date or venue listed as TBA. Drop.
- **Aggregator citation leak.** Never set `source_url` to a discovery hostname. If you cannot find the official URL, drop the candidate.
- **Past-edition residual content.** Many festival sites keep last-year program pages indexed. Confirm the dates match the current edition before extracting.

## Floor and ceiling

Zero is a valid output if the agent cannot find qualifying festivals after fully crawling discovery + primary. Do not pad. **Realistic output range for a non-dead-window run: 40-120 records** (parent festivals plus headline events). Lower for late-summer or January runs. Higher for June and September which are peak festival months in Toronto.

Do not impose an upper limit. Quantity is quality. If your crawl surfaces 200 qualifying records, emit 200.

## Manual events override

Do not read `/data/manual-events.json` and do not include its entries in your output. The post-processor merges those in separately. Your job is the automated harvest only.

## Tool budget

You have only `WebFetch`. The host supplies the roster and schema. The runner caps spend at MAX_BUDGET_USD. Prioritize the every-run anchors and assigned shard, and reserve enough turns and budget to return the complete structured output. Mark sources actually left unfinished as `budget-exhausted`. Verification and exact source accounting remain required even for an empty harvest.

## Canonical calendar fields

The legacy feed schema is only the first check. For each listing also provide these canonical fields:
`record_kind`, `date_precision`, `time_precision`, `source_quality`, `confirmation_status`, `qualification_reasons`, `lifecycle_status`, `last_checked_at`, `city`, `corridor_zone`, and `timezone`.
For an official current edition use `source_quality: "official-or-institutional"`, `lifecycle_status: "active"`, and the actual UTC review timestamp for `last_checked_at`. A parent festival uses `record_kind: "festival"`; a dated child generally uses `record_kind: "event"` (or `"exhibition"` for an exhibition). Use `date_precision: "date"` for a single known day, `"range"` for a confirmed multi-day date range, or `"exact"` for a named occurrence with a verified exact clock time. Use `time_precision: "exact"` only for a verified clock time, `"not-applicable"` for a whole festival date range, or `"unknown"` if a timed occurrence has no confirmed start time. An unknown time requires `confirmation_status: "unconfirmed"` and `"time-unconfirmed"` in `qualification_reasons`; a confirmed entry uses an empty reason list. Use the verified city, its IANA timezone, and the source's corridor zone rather than assuming Toronto. Do not make up midnight, an end time, or a qualification. The host derives a stable identity key if omitted.

## Output destination

Return the final JSON object as your response. The host parses and writes it, then validates source accounting before publication.

Do not include commentary or Markdown fences around the JSON.

## Theatre/performance talkbacks and creator-present child events

Festival and venue harvests must descend from the parent festival or season into every named production and then every separately dated occurrence. A post-show talkback, Q&A, introduction, panel, or creator-attended performance is a distinct child record when the official source ties it to one performance date.

The rule is not limited to film directors. Capture director, playwright, author, poet, artist, curator, composer, cast, creative-team, subject, witness, survivor, elder, knowledge-keeper, organizer, or represented-community presence when explicitly documented. Store generic “artists from the show” as confirmed artist presence even when no names are supplied. Store a named person’s production role separately from evidence that the person attended the occurrence.

A confirmed talkback with unconfirmed participants remains discoverable. Do not convert uncertainty about the director into omission of the whole event. The 2026 Soulpepper / Outside the March *Medusa* production and its July 8 post-show talkback are the mandatory regression example: parent production, child occurrence, confirmed talkback, confirmed director role, unconfirmed director attendance, and conflicting run dates must all survive.

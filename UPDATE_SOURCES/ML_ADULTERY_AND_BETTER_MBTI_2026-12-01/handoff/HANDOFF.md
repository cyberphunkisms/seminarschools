# Handoff for the next AI, version 5 round

Read this page first, then `prior_handoff/HANDOFF.md` and `prior_handoff/conversation_log.md`. This package contains everything from both development rounds with nothing deleted.

## 1. What this package is

The Better MBTI project had two development lines that never saw each other.

- **Line one** (30 November – 1 December 2026): the conversation preserved in `prior_handoff/`. It produced the nine-circle shadow family, the perplex nesting and sameness math, report rule 6, and the decided owner buckets B1–B8. Its kit is `prior_handoff/kit_v2/`.
- **Line two** (2 December 2026): a separate conversation that started from the older uploaded version 2 kit, without line one's work. It produced a full critique, the response-to-report pipeline, paired pole scores, the function-fit route, "no clear lean" reporting, facet label consistency and repaired cross-references. Its kits were versions 3 and 4.

`kit_v5/` merges the two lines. `python3 pilot.py check` passes on the merged kit. The merge resolutions are in section 3.

## 2. Package layout

| Path | What it is |
|---|---|
| `HANDOFF.md` | This page |
| `kit_v5/` | The merged kit. Start with its README and cl_register.md |
| `prior_handoff/` | The first round's complete package, verbatim: its HANDOFF, conversation log, ML* reference, sources, ML* update drafts, its kit_v2, the original kit v1 and the working scripts |
| `originals/` | The three uploaded archives, untouched: the original pilot kit, the version 2 kit, and the first round's full package |

The working rules in `prior_handoff/HANDOFF.md` section 2 are Saul's stated rules and remain in force: fidelity to his quoted words, premises labelled his or yours, no unrequested work, no tone-policing, the register rules, and the ruling that approval and recruitment are not the AI's concern.

## 3. Merge resolutions

Where the two lines conflicted, the resolution was:

1. **Shadow bank and report template.** Line one's version (nine circles, 32 shadow statements, rule 6) won. It is newer and carries decided owner buckets.
2. **Function route.** Line two's version won. `fuzzy.function_fit` is the analytic output (absolute fits, never forced to sum to 1); normalised memberships survive as display shorthand only. Line one's scoring spec paragraph was rewritten to match.
3. **Pole scores.** Line two's pairing rule won. An item informs a contrast only when both appeal ratings are present.
4. **Facet labels.** Line two's no-space form won, applied to both scenario banks.
5. **Participant covariate.** Line one's `training_in_law_or_philosophy` won. Line one's round deliberately removed the other term from the kit.
6. **Report template rule 4.** Line one's shadow-family block kept, but its citation "rule 3 of the yoked-control test" was a dangling reference (report_example.md has no rule 3). It now cites the own-versus-generic identification test, which is what the rule means.
7. **Stale references.** Line two's repairs to `(item 9)` references in change_protocol.md and research_reviews.md won.
8. **Check-in coverage gap, found during the merge.** Line one's check-ins measured only the general shadow circle; the eight grip circles had statements but no collection. Version 5 check-ins carry one grip statement per session (CL 51).

## 4. Owner decisions on record

**From round one (verbatim in `prior_handoff/kit_v2/cl_register.md`):** B1 use is the person's own understanding in dialogue, never routing. B2 comprehensive measurement across sessions. B3 the sixteen type circles stay in every report, pilot data decide only analytic weight. B4 the shadow is a family of nine circles. B5 not the AI's concern. B6 no purchase of official material, benchmarks are OEJTS 1.2 and BFI-2. B7 Saul's project. B8 questions published openly.

**From this round (in `kit_v5/decisions_2026_12.md`):**

1. The MBTI is not a gorgonification case. The instrument always carries qualifications for what it needs to do (preference indicator, best-fit verification, no hiring use). The gorgon operation is unqualified use and routing, not the instrument. The earlier draft's claim is corrected, and `prior_handoff/ml_updates/05` is preserved verbatim with this correction as its amendment.
2. T/F reason coding moves to two independent 1-to-5 ratings, rule-pull and person-pull. The five current codes stay until the new codebook is written and reliability-checked.
3. The varied-anchor antifeature for acquiescence is rejected. Adopted instead: concrete fit anchors, the shared per-person acquiescence correction, and reporting each person's agreement tendency beside their bank circles.
4. The B3 pass mark is deliberately left open (section 5).
5. Adopted: context sub-questions for all 40 items (CL 52), ambivalence triangulation replacing the pretest retirement rule (CL 53), and the wording-depth recommendation (CL 54).

## 5. Open questions for the next round

1. **The B3 pass mark.** Saul deferred this to the handoff. What written pass mark governs the function route's provisional 0.5 close-match threshold, and what observed evidence would move the sixteen type circles from report-only to analytic weight under CL 20. Write the mark before looking at pilot data.
2. **Sub-question validation.** The 40-item sub-question bank is a draft. Cognitive interviews must check rival endorsement, counterfactual misreading, and restatement before any collection. Not for scoring until then.
3. **The two-dimensional T/F codebook.** Write it, with borderline examples and an inter-rater reliability check, before the field format changes.
4. **The stem-paraphrase cohort (O2).** If run, it needs its own equivalence interviews and its own cells. See `kit_v5/wording_cost_benefit.md`.
5. **ML* updates.** The eight pages in `prior_handoff/ml_updates/` are still drafts not on the site. Uploading is Saul's. The gorgonification correction (this package, section 4) amends page 05 and should travel with it.
6. **Testing with people.** Everything data-dependent still waits on this. The order is in `prior_handoff/HANDOFF.md` section 5, extended by the sub-question interviews above.

## 6. Verification

```sh
cd kit_v5
python3 pilot.py check
```

The check verifies the 40 families, the 160 bridge patterns, the memory-proof retest, the connotation and check-in modules, the graded scoring module, the five change rules, the shadow family, the perplex functions, and the report pipeline with the bank routes. `kit_v5/SHA256SUMS` identifies this draft; regenerate it after any edit.

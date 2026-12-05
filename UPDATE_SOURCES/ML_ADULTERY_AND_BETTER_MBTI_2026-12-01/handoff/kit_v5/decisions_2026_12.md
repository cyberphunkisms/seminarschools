# Decisions and corrections, December 2026 round (CL 55)

This file records the owner decisions and the corrections of the version 5 round. Each entry says what was decided, on whose authority, and what it changes in the kit.

## 1. Correction: the MBTI is not a gorgonification case

**Owner's words:** "the mbti isnt gorgonification because there is always a qualification for what exactly it needs to do, bro. you misunderstood how to apply the polymyth."

An earlier draft of this project called the MBTI a textbook gorgon: an instrument that freezes living thought into enforced repetition. That application was wrong. The official instrument carries its qualifications with it. It calls itself a preference indicator, it routes every result through a best-fit verification step in which the respondent can overrule the printed type, and its publisher forbids hiring use in writing. An instrument that always travels with its own qualifications does not freeze anyone by itself. The gorgon operation lives one step later: unqualified use, where a score or a type is treated as the person's identity and used to route them, with the instrument's own qualifications stripped off. That operation is exactly what decision B1 bans inside this kit, and report rule 6 enforces the ban.

What changes: the project's claim about the official instrument is narrowed. The kit does not exist because the MBTI is a gorgon. It exists because the MBTI's stable information (continuous scores, error bands, context) is withheld from respondents while the unstable information (four letters) is what gets delivered, and because unqualified use of that delivery is common. The ML* update drafts in the handoff package that carry the earlier claim (prior_handoff/ml_updates/05) are preserved verbatim; this entry is the amendment.

## 2. T/F reason coding moves to two dimensions

Decided, on the owner's authority ("generally lets try to retain as much information; so B is the better answer no?"): the T/F reason codebook moves from the forced `shared`/`case`/`both`/`other`/`unclear` classification to **two independent ratings per reason**: rule-pull (how much a generally applicable rule governs the choice, 1 to 5) and person-pull (how much a particular person's circumstances govern the choice, 1 to 5). Yes, B is the better answer, for three reasons.

1. A forced code compresses two separable judgments into one cell and loses exactly the information the dual-pole hypothesis is about. "Both" under the old codes cannot say how much of each.
2. Two ratings reproduce everything the codes could say (5 and 1 is `shared`; 1 and 5 is `case`; 4 and 4 is `both`), while the codes cannot reproduce the ratings.
3. The ratings match the kit's appeal-pair design, so T/F reasons are analyzed with the same joint-level machinery as every other axis instead of a bespoke one.

Interim rule: the current five codes remain the field format until the two-dimensional codebook is written, staffed with borderline examples, and checked for inter-rater reliability. Reviewers keep coding blind with disagreement recorded, exactly as [README.md](README.md) specifies. When the new codebook passes, `reviewer_1` and `reviewer_2` each record a pair (rule-pull, person-pull) instead of one code, and [study_protocol.md](study_protocol.md) section 7.3's analysis plan carries over unchanged, with the two ratings replacing the code as the unit.

## 3. Acquiescence: the varied-anchor antifeature is rejected

The owner asked whether wording "Yes" and "agree" differently per question, or scattering the agreement options in different orders across the test, would fight the agreement habit as a deliberate medium-is-the-message antifeature. Evaluated against the evidence and rejected.

- The scenario families are forced choices between two concrete options, not agree-disagree statements, so the agreement habit lives only in the rating banks (functions, shadow). An antifeature aimed at the whole instrument would treat the wrong organ.
- Varying the anchor label per item or per page makes every item a different instrument. Scores across items stop being comparable, and the variability it creates is comprehension noise, not the removal of a response style. The literature supports balanced keying and concrete fit anchors; it contains no evidence that label churn reduces acquiescence, and the wording-effects work says label changes select different readings of the item (see [wording_cost_benefit.md](wording_cost_benefit.md)).
- Item-order randomization within a bank is standard and harmless, but it is a delivery detail, not an antifeature, and the paper kit already shuffles statement order per check-in.

Adopted instead, three parts. First, concrete fit anchors in every bank (decision in CL 54). Second, the shared acquiescence correction in `fuzzy.keyed_scale_scores`, now computed once per person across both banks (CL 50). Third, the habit is **reported, not hidden**: each person's acquiescence estimate travels in their profile as `bank_acquiescence`, so a high agreement tendency is visible beside every bank circle it could have inflated.

## 4. The B3 pass mark stays open

Left open deliberately, as the owner instructed. The precise question for the next round: what written pass mark governs the function route's provisional close-match threshold of 0.5, and what observed evidence would move the sixteen type circles from report-only status (their current status under B3) to carrying analytic weight under the CL 20 rule. The threshold, the prototype levels and the spread parameter are starting values in [fuzzy_scoring_spec.md](fuzzy_scoring_spec.md). The pass mark should say in advance what pilot result would calibrate them and what result would kill the route.

## 5. Adopted designs

- Context sub-questions for all 40 scenario items, drafted in [subquestions.json](subquestions.json) and documented in [subquestions.md](subquestions.md). Stated-conditionality evidence only; not for scoring until cognitive interviews pass (CL 52).
- Ambivalence triangulation, in [ambivalence_triangulation.md](ambivalence_triangulation.md). Nondirectional answers are typed and reported, never retired. The pretest retirement rule is retired (CL 53).
- Wording depth, in [wording_cost_benefit.md](wording_cost_benefit.md): fixed stems inside the bridge, family-switch memory-proofing, stem paraphrase as a separate cohort, concrete anchors in banks, narrow claims by default (CL 54).

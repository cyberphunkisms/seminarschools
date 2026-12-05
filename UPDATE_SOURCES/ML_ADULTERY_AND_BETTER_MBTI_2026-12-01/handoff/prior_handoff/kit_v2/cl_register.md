# Original CL completion register

This register uses the original 18 tasks and their original closure conditions. A completed design deliverable does not close a task whose criterion calls for evidence from respondents. Public documentation closes the public portion of the baseline audit. The item-level official comparison has its own unresolved access requirement.

| CL | Status | Verified work and remaining dependency |
|---|---|---|
| 01 | Public baseline complete. Item-level audit open. | The construct notes map Global Step I and II, all 20 facets, Probability Index, best-fit and type dynamics. They identify historical and current comparison data. The complete current official items and scoring specifications are needed for item-level comparison. |
| 02 | Design complete. Comparative findings open. | The protocol operationalizes framing robustness, self-understanding, prediction, and categorical claims as distinct outcomes. What actually improves is an empirical result. |
| 03 | Prototype specification complete. | The construct notes define the four pairs, competing explanations, relevant observations, and counterexamples. The 40 questions operationalize narrower candidate constructs. Acceptance of the definitions as measurements depends on later studies. |
| 04 | Competing-model design complete. | The hypotheses distinguish bipolar dimensions, independent poles, conditional relations, four categorical axes, 16 jointly meaningful groups, and function dynamics. The protocol specifies observations that would favor one account or leave the alternatives unresolved. |
| 05 | Pilot sampling design complete. Domain generalization open. | Forty families cover 20 facets in matched anchor and transfer settings. A tested allocation balances family, wording sequence, fact, and display order. Broader setting coverage and weighting require response evidence. The Enthusiastic / Quiet pilot currently captures vocal expression. |
| 06 | Draft item design complete. | Each family includes a scenario choice, independent appeal ratings, a free reason, and a discretionary experience prompt. The protocol treats preference, action, and obligation distinctly. Cognitive testing of the contrasts belongs to CL 08. |
| 07 | Response format complete for pilot. | Explicit values for equal preference, neither, conditional choice, uncertainty, skipped responses, and no behavioral opportunity survive generation and scoring. |
| 08 | Interview materials complete. Study open. | The protocol includes the interview script, coding categories, and independent fresh-reading check. Completed interviews and item dispositions are required. |
| 09 | Allocation and administration complete. Experiment open. | The generator balances wording, facts, and option order and supports independent choices of rating order. Check logs verify the intended cell counts and matched facts at retest. Participant effects still need measurement. |
| 10 | Decision procedure drafted. Calibration open. | The protocol proposes practical margins and records which decisions an interval supports. Freeze margins after feasibility review and before confirmatory evidence is examined. Precision and equivalence require data. |
| 11 | Retest procedure and descriptive checks complete. Evidence open. | The two-visit and intensive designs, canonical remapping, distinct missing states, coverage, and reversal counts are available. Measure retest variation and reproducibility on respondents. |
| 12 | Model comparison design checked. Validation open. | Earlier synthetic comparisons distinguished smooth, cutoff, and conditional patterns. Real held-out participants and choices are required for the competing-model result. |
| 13 | Independent criterion design complete. Evidence open. | The protocol gives paired external decisions, contemporaneous evidence and blinded ratings. The participants' actual decisions and recordings are required. |
| 14 | Benchmark design complete. Comparison open. | Public benchmarks and a common-study comparison against the official test, dimensional inventory, circumstances-only predictions, and brief self-description are specified. Comparative usefulness and burden require common-study data. |
| 15 | Fairness checks specified. Evidence open. | The protocol defines interpretation checks, differential functioning, and the scope of group comparisons. It requires study samples adequate for any claimed comparison. |
| 16 | Descriptive scoring checked. Report calibration open. | The script retains original responses and reports matched context patterns and wording discrepancies independently. It leaves global scoring thresholds and calibrated individual confidence open. Validate comprehension and conditions for making any individual claim. |
| 17 | Feedback study design complete. Evidence open. | The protocol compares personalized, neighboring and generic feedback under controlled presentation. The kit includes a synthetic result and blind rubric. Test comprehension and useful self-observation with respondents. |
| 18 | Pilot draft frozen. Replication open. | The manifest identifies the reproducible pilot draft. Apply cognitive and feasibility revisions, freeze the confirmation version, and replicate with an independent sample. |

The status of the four-letter reporting decision and conclusions about what makes the test better remain open, as requested.

## Version 2 components (CL 19–48)

Numbering continues the register above. It is separate from the CL-NN rulings in ML*. "Done" means the design, code or review exists and passed its synthetic check. "Open" names the dependency.

| CL | Status | Where |
|---|---|---|
| 19 | Done. Graded membership specified and implemented. Calibration open (needs pilot data). | [fuzzy_scoring_spec.md](fuzzy_scoring_spec.md), [fuzzy.py](fuzzy.py) |
| 20 | Done as simulation. The letter circles beat the additive model only when outcomes depend on letter combinations. Function scores add only when they measure what the four scales miss. Real test open. | [simulation_results.md](simulation_results.md) |
| 21 | Draft done: 48 function-attitude statements, balanced keying. Cognitive interviews open. | [functions.json](functions.json) |
| 22 | Draft done: a family of nine circles, 8 general statements and 3 grip statements for each of 8 functions, with validation targets. Interviews open. | [shadow.json](shadow.json), [fuzzy.py](fuzzy.py) |
| 23 | Done. Circle-budget table. Choice is B2. | [simulation_results.md](simulation_results.md) |
| 24 | Done. Sameness metric and its noise floor. | [fuzzy.py](fuzzy.py) |
| 25 | Done. Noise bands and Reliable Change Index; false-alarm rate .050 in simulation. Real reliabilities open. | [fuzzy.py](fuzzy.py) |
| 26 | Done. `--retest-switch-family` with checks. Data open. | [pilot.py](pilot.py), [change_protocol.md](change_protocol.md) |
| 27 | Done. Check-in generator and summary with rotation checks. Data open. | [pilot.py](pilot.py), [change_protocol.md](change_protocol.md) |
| 28 | Done. `setting`, `stress`, `company` on every form and in every CSV, validated. | [pilot.py](pilot.py) |
| 29 | Done. Code and tests for all five rules. Observer ratings and life-event predictions need participants (B5). | [fuzzy.py](fuzzy.py), [change_protocol.md](change_protocol.md) |
| 30 | Done. Variance split recovers person, change and wobble in simulation. | [fuzzy.py](fuzzy.py), [simulation_results.md](simulation_results.md) |
| 31 | Done. Bridge tables keyed by family. | [pilot.py](pilot.py) |
| 32 | Done. Condition and display order decoupled inside every template; balance across templates kept. | [pilot.py](pilot.py) |
| 33 | Done. T/F output uses reason-code vocabulary. | [pilot.py](pilot.py) |
| 34 | Done. Eight connotation families, generator and summary. Data open. | [connotation.json](connotation.json), [study_protocol.md](study_protocol.md) 7.1 |
| 35 | Done. Eight transfer families rewritten; every anchor–transfer pair now below 0.85 text overlap. Equivalence of the new transfers is open. | [ei_sn.json](ei_sn.json), [tf_jp.json](tf_jp.json) |
| 36 | Done. Endorsement pretest step and thresholds. Data open. | [study_protocol.md](study_protocol.md) 7.2 |
| 37 | Done. Covariate sheet, choice-based T/F pattern, analysis plan. Data open. | [pilot.py](pilot.py), [study_protocol.md](study_protocol.md) 7.3 |
| 38 | Done. Yoked control replaces the reversed neighbour. | [report_example.md](report_example.md) |
| 39 | Done. Graded report template and comprehension rubric. | [report_template.md](report_template.md) |
| 40 | Done. Five abstracts verified, one correction (Murray 1996 on acquiescence). The Bess and Harvey abstract is unreachable without purchase (B6); three independent studies confirm the same finding. | [research_reviews.md](research_reviews.md) |
| 41 | Done from secondary sources. Primary papers paywalled (B6). | [research_reviews.md](research_reviews.md) |
| 42 | Done. | [research_reviews.md](research_reviews.md) |
| 43 | Done. Network analysis added as an option. | [research_reviews.md](research_reviews.md), [change_protocol.md](change_protocol.md) |
| 44 | Done. Overlap across branches already exists (AB5C); novelty claim narrowed. | [research_reviews.md](research_reviews.md) |
| 45 | Done. No study of development settings found; earlier claim stays unsupported; test designed. | [research_reviews.md](research_reviews.md), [change_protocol.md](change_protocol.md) |
| 46 | Done from public material. The computation itself needs the manual (B6). | [research_reviews.md](research_reviews.md) |
| 47 | Done. No validated shadow measure found. | [research_reviews.md](research_reviews.md) |
| 48 | Done. Ten proposed changes with evidence and cost. | [mbti_change_proposal.md](mbti_change_proposal.md) |

## Owner decisions

| | Status | Decision or action |
|---|---|---|
| B1 | Decided from ML*. | Use: the person's own understanding, brought into dialogue and seminar. Never routing. ML* names routing by identity as the essentialism operation, so no teacher, team or manager assigns, groups or ranks anyone by circle. Others may respond to what a person does, never to which circles they overlap. Bands follow the self-reflection standard; report rule 6 in [report_template.md](report_template.md) enforces the ban. |
| B2 | Decided: as comprehensive as possible. | Every circle the kit can measure: four pairs from the 40 scenario families, eight function-attitudes, the shadow circle, the sixteen type circles derived from them, and conditional patterns. Coverage comes from spreading the work over two visits and the check-in series instead of one long sitting, so each circle gets enough items to keep its band usable (CL 23). |
| B3 | Settled by rule. | The sixteen circles stay in every report. Pilot data decide only whether they also carry weight in analysis (CL 20). |
| B4 | Decided: not one circle. | A family of nine circles: shadow-general and one grip circle per function-attitude. Each type's own shadow is the grip circle of its inferior function, derived like the type circles. Each circle is named by what it measures. |
| B5 | Owner's matter. | Approval and recruitment sit outside this kit. |
| B6 | Decided: no purchase. | Benchmarks use open instruments: OEJTS 1.2 (an open MBTI alternative, CC BY-NC-SA) and the BFI-2 (free for non-commercial research). The Probability Index computation and the paywalled type-dynamics papers stay open. Direct comparison with the official MBTI is dropped from scope. |
| B7 | Settled. | The project and version 2 belong to the project owner. |
| B8 | Settled. | The questions are published openly. Participant data are shared only as far as participants' consent allows. |

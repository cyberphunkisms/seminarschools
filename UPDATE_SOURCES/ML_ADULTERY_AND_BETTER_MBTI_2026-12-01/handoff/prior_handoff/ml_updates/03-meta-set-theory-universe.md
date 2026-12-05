# The meta set theory universe

**User's words:** "there are no essential anything, just ven diagrams within venn diagrams in a meta set theory universe."

## What the words require

1. "no essential anything": a circle is nothing beyond its relations. No hidden core.
2. "venn diagrams within venn diagrams": nesting with no forced bottom and no forced top.
3. "meta set theory universe": a universe above any one set theory.
4. From ML*: graded membership (fuzzy logic), circles that reflect each other (Indra's net), self-reference (ouroboros), the never-closing circle.

## Options weighed

| Option | Fits | Fails | Verdict |
|---|---|---|---|
| Standard set theory (ZF with Foundation) | A set is nothing but its members, and everything is built from the empty set. | Foundation forbids a set inside itself and endless inward nesting. One universe only. | Rejected |
| Aczel's non-well-founded sets (anti-foundation axiom, 1988) | Every graph of containment pictures exactly one set. The set that contains only itself exists. Endless inward nesting is allowed. Identity is sameness of containment pattern (bisimulation), with no core behind it. | Yes or no membership only. | Kept, made graded |
| Zadeh's fuzzy sets (1965) | Membership by degree; nesting by degree (Kosko). | Says nothing about loops or universes. | Kept |
| Quine's New Foundations | Has a universal set that contains itself. Its consistency was proved by Holmes and Wilshaw and verified in Lean. | One set containing everything is a single whole that everything belongs to, which reads as an essence at the top. | Rejected |
| Hamkins's set-theoretic multiverse (2012) | Many universes, each a different concept of set, with no absolute background universe. "No essential anything" then holds even for the universe. | None for this use. | Kept |

## The result: graded hypersets in a multiverse

1. **Circles.** Each person or object x sits in circle c to degree μ_c(x) between 0 and 1.
2. **Nesting.** Circle c sits inside circle d to degree w(c, d) between 0 and 1. Loops are allowed: c inside d and d inside c, or c inside itself. Endless inward chains are allowed. From data, w(c, d) = Σ min(μ_c, μ_d) / Σ μ_c.
3. **Ouroboros.** w(Ω, Ω) = 1 gives Ω = {Ω}, the circle that contains only itself.
4. **Indra.** w(c, d) > 0 for every pair: each circle holds a trace of every other.
5. **Identity without essence.** Two circles are the same to the degree E(c, d). E is the largest assignment such that whatever sits inside c, to some degree, sits inside d to a matching degree with E at least as high between the two, and the same in reverse. Matches combine by the weakest link. With yes-or-no degrees, E reduces to Aczel's bisimulation: the circle that contains only itself and a two-circle loop are the same set.
6. **No top.** A collection of all circles cannot itself be a circle in the same system: Russell's paradox blocks a set of all sets under Foundation and under anti-foundation alike. So every universe of circles sits inside a larger one, and the totality of universes is never itself a universe. That totality is the meta set theory universe: a multiverse, not a biggest circle.

## Applied

- A person's diagram at two times is compared by E. The kit's sameness score is its flat, one-level case.
- MBTI, OEJTS, the BFI-2 and the kit are different universes of circles. None is the true one. They are compared by maps between them, which is the sum of versions (page 07).
- Code: `fuzzy.graded_bisimilarity` and `fuzzy.nesting_map` in the kit.

## Position changes and the argument behind each

- An earlier reply called the claim self-refuting if read as ontology. Under fuzzy logic the claim holds strongly but not absolutely, so it applies to itself without contradiction. That reading follows ML*'s rule that polymyth runs on fuzzy logic.
- An earlier reply put the choice as cumulative hierarchy versus self-containing sets. The words require both endless nesting and self-containment, and only non-well-founded sets give both. So the cumulative hierarchy was dropped.

## Sources

[Stanford Encyclopedia: Non-wellfounded Set Theory](https://plato.stanford.edu/entries/nonwellfounded-set-theory/) · [Aczel's anti-foundation axiom](https://en.wikipedia.org/wiki/Aczel%27s_anti-foundation_axiom) · [Hamkins, The set-theoretic multiverse](https://arxiv.org/abs/1108.4223) · [Holmes and Wilshaw, NF is consistent](https://arxiv.org/abs/1503.01406) · Zadeh (1965) is ML* citation [20].

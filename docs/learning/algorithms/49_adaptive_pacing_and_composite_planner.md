# Algorithm 49 — Adaptive Pacing and Composite Daily Planner

**Status:** Specification draft · **Version:** 1.0  
**Depends on:** 01 Learning Path, 02 Adaptive Learning, 03 Spaced Repetition, 06 Catch-up & Rescue, 33 Personalization, 42 Session Planner, 44 Skill Balance, 48 Mastery Evidence

## Purpose
Adapt pace and organize multiple learning activities into coherent daily bundles without dropping curriculum requirements, exceeding safe workload or breaking the official day-gate rules.

## Inputs
Published 90-day curriculum version; underlying activity IDs and prerequisites; learner enrollment/day state; due reviews; mastery evidence; skill coverage; learner time budget; activity duration bands; daily caps; catch-up policy; local timezone policy.

## Procedure
1. Load the frozen, published curriculum mapping for the learner's enrollment version.
2. Resolve every composite bundle into its atomic activity IDs; composite packaging must never hide or discard source activities.
3. Check unlock eligibility, prerequisites and prior-day completion/assessment state.
4. Allocate due reviews, new content and integrated skill tasks according to the approved daily plan.
5. Estimate workload using calibrated duration bands and observed learner duration, with robust caps.
6. If workload exceeds the limit, use an approved split/continuation mechanism; do not silently truncate or arbitrarily batch required items.
7. Apply pace changes only within owner-approved policy: optional extension, recovery day, or next-day continuation. Do not rewrite the frozen curriculum.
8. Preserve Cairo-local day boundaries and server-authoritative completion/pass rules where configured.
9. Produce an explainable plan and explicit incomplete-item state.
10. Reconcile all underlying activity completion events before unlocking the next day.

## Output
Daily composite manifest with atomic activity IDs, sequence, objective/skill coverage, estimated duration, due reviews, unlock status, pass requirements, continuation state and curriculum version.

## Guardrails
No client-authoritative day unlocks. No lost activities due to a display cap. No silent changes after enrollment. A failed assessment does not erase valid completed practice; it controls progression according to the published policy.

## Metrics
Workload fit, activity retention, daily completion, catch-up success, skill balance and curriculum integrity.

## Acceptance tests
- Every composite pack expands to the exact approved atomic IDs.
- No activity is lost when the per-day display limit is reached.
- Client clock manipulation cannot unlock a day.
- Regeneration preserves prior evidence and frozen mapping.
- Overloaded days use explicit continuation/recovery, not arbitrary truncation.

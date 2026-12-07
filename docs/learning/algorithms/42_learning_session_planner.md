# Algorithm 42 — Learning Session Planner

**Status:** Specification draft · **Version:** 1.0

## Purpose
Assemble a coherent session from curriculum tasks, due reviews, skill practice and recovery work within learner-selected time and daily workload limits.

## Inputs
Published curriculum mapping; prerequisite graph; learner evidence; due reviews; available activities and duration bands; skill balance targets; learner time budget; accessibility constraints; daily caps and catch-up policy.

## Procedure
1. Load only activities authorized by the published curriculum version.
2. Resolve prerequisites and remove unavailable or unreviewed content.
3. Reserve required due-review work and recovery tasks.
4. Select new learning only within the approved daily workload.
5. Balance skill practice across listening, speaking, reading, writing and pronunciation.
6. Order tasks from activation to focused practice to retrieval/transfer.
7. Estimate total duration using calibrated bands; fit to learner's chosen budget.
8. If the full plan does not fit, preserve mandatory learning outcomes and offer a transparent shorter equivalent—never silently discard required content.
9. Freeze plan identity for the session; changes create a new version with reason.

## Output
Ordered session manifest, objective coverage, prerequisite resolution, duration estimate, review allocation, plan version and incomplete-task handling.

## Guardrails
Do not arbitrarily batch curriculum IDs. Respect official daily unlock and pass rules. Composite packs must preserve every underlying activity and completion record. No learner progress is overwritten when a plan is regenerated.

## Metrics
Planned-versus-actual duration, skill coverage, review completion, overload reports and curriculum integrity.

## Acceptance tests
- All selected activities satisfy prerequisites.
- No required activity disappears due to a display cap.
- Regeneration preserves previous completion evidence.
- Time budget is respected with explicit trade-offs.
- Unpublished curriculum cannot be scheduled.

# LUXA — Learning Path, Prerequisite & Composite Pack Engine

**Status:** Proposed reference specification; not connected to runtime  
**Version:** 1.0  
**Date:** 2026-12-07  
**Sources:** `content/learn_path.json`, `content/learning_90_day_packs.json`, `content/lexicon_learning_stage_map.json`

## 1. Purpose

This engine governs what a learner may study next, which prerequisites must be satisfied, when a diagnostic placement may bypass already-mastered material, and how daily composite packs preserve their child content without exceeding the current direct-assignment limit.

It is a content-side contract only. It does not alter the existing path, 90-day packs, API, frontend, backend, database, or learner progress.

## 2. Path invariants

1. The mandatory curriculum is ordered; learners do not freely jump to later units.
2. A target is unlockable only when its required prerequisite chain is satisfied or valid evidence confirms that the exact prerequisite target/version is already mastered.
3. `completed` is not synonymous with `mastered`.
4. A lesson check or placement quiz cannot mark mastery by itself; the Mastery Engine owns that decision.
5. A prerequisite is resolved by stable activity ID, not by word text, display title, or array position.
6. `path_order` is meaningful only inside its declared unit unless a separate global order is defined. Never compare it across units as if it were a global rank.
7. A diagnostic bypass may skip teaching a mastered target, but must preserve its evidence and must not skip an unmastered required prerequisite.
8. Catch-up/review days do not advance the learner into new mandatory content.
9. B2 practice reuses the established 3,000-word bank for advanced transfer and production; it must not silently create a fourth 1,000-word vocabulary band.
10. No automatic fallback may skip a missing, broken, or unapproved prerequisite.

## 3. Existing source observations

A structural read of the current source files found:
- `learn_path.json`: 3,111 rows, 3,111 unique activity IDs, all referenced `requires` IDs resolve, and no dependency cycles in the single-edge graph.
- The path contains five levels/stages: Foundation, A1, A2, B1, B2.
- `path_order` repeats extensively across different units; this is expected because it is unit-local, not a global sequence.
- Four cross-stage dependencies exist at the start of their local units: `name → f11`, `allow → g-terms-a2`, `hang → g-terms-b1`, and `shall → g-terms-b2`. Their prerequisite items are in earlier stages. These are not valid global-order violations.
- No same-unit prerequisite order violations were found in this scan.
- The 90-day pack contains 90 daily packs; 56 have more than the current 20 direct activity IDs, and the largest contains 62.
- These are structural checks only; they do not prove educational correctness of every prerequisite relation.

## 4. Prerequisite resolution

For each activity:
1. Load its stable activity ID and source version.
2. Resolve its declared prerequisite ID.
3. Verify the prerequisite exists and is not draft/rejected.
4. Resolve the prerequisite's own prerequisite recursively.
5. Detect cycles and missing references before publication.
6. Evaluate mastery evidence for the exact prerequisite version.
7. Unlock only when the prerequisite is mastered or a reviewed rule explicitly marks it as non-blocking orientation content.

The current `requires` field represents one direct prerequisite. Do not infer multiple prerequisites from unit names or display order. If a target genuinely needs multiple prerequisites, represent that as an explicit future dependency extension with `all`/ `any` semantics and migration planning; do not overload the existing field.

## 5. Learner state model

- `locked`: one or more required prerequisites are not mastered.
- `available`: all prerequisites are mastered and the target is next in the mandatory path.
- `in-progress`: the learner has started but has not completed the target.
- `completed`: required lesson tasks were completed, but mastery evidence is incomplete.
- `mastered`: Mastery Engine approved all target-specific gates.
- `review-due`: target is mastered but has a due review; due review is prioritized without deleting mastery history.
- `deferred`: learner paused or the target needs human/asset/content resolution.
- `invalidated`: target version or source item is withdrawn; preserve historical evidence and route to a reviewed replacement.

Only the Path Engine chooses the next eligible mandatory target. Only the Mastery Engine can transition a target to `mastered`; only the scheduler decides review due dates.

## 6. Sequential path and diagnostic placement

Normal progression:
1. Select the earliest available mandatory target in the approved path.
2. Complete its learning activity.
3. Record evidence.
4. If not mastered, keep the target available for remediation/review; do not unlock dependent targets.
5. If mastered, unlock the next target whose prerequisite chain is satisfied.

Placement/diagnostic route:
- Run only an approved diagnostic form mapped to exact target IDs and versions.
- Use more than one evidence dimension where the target requires it.
- A correct answer can contribute evidence but cannot directly set `mastered`.
- If existing valid mastery evidence already satisfies the Mastery Engine, the learner may bypass repeated teaching while retaining the target in the progress record.
- If evidence is incomplete or unscorable, teach the target; do not assume prior knowledge.

No user-facing "skip level" option is created by this specification.

## 7. Stage gates

Foundation → A1 → A2 → B1 → B2 transitions require:
- all mandatory targets in the current stage resolved as mastered, or an explicitly reviewed equivalency decision;
- independent level-exit evidence for reading, listening, writing, and speaking;
- the current provisional overall and per-core-skill thresholds from the assessment blueprint;
- no unresolved critical prerequisite or unscorable required skill.

Thresholds remain provisional pending pilot calibration. B2/day-90 results are internal learning outcomes, not official CEFR certification.

## 8. Composite Learning Pack model

The current 90-day packs are composites containing multiple child item IDs. The direct-assignment API limit is 20 activity IDs/day; 56/90 packs exceed it. Do not truncate arrays, drop items, duplicate child IDs, or split them into arbitrary activities to bypass the limit.

Use a parent/child content model:

```ts
interface CompositeLearningPack {
  pack_id: string;
  pack_version: string;
  day: number;
  phase: string;
  objectives: string[];
  target_minutes: number;
  child_groups: Array<{
    group_id: string;
    group_type: "foundation" | "vocabulary" | "grammar" | "story" | "assessment" | "review";
    required: boolean;
    ordered_item_ids: string[];
  }>;
  expected_child_count: number;
  content_checksum: string;
}
```

Rules:
- The pack ID is the parent identity; each child keeps its existing stable ID.
- Child order is explicit and deterministic.
- Child IDs must be unique within a pack unless a deliberate repeated-practice event is separately modelled.
- Every source item must resolve to an approved content record.
- The expected child count and checksum must match the resolved manifest before activation.
- A pack can be marked ready only when every required child group is supported by the consumer.
- The parent pack is not a claim that the current API accepts unlimited IDs. Runtime import remains blocked until a composite-aware consumer and tests exist.

## 9. Daily pack execution order

Within a composite pack:
1. prerequisite/recall warm-up;
2. new target instruction in source order;
3. controlled practice;
4. listening/reading or other approved receptive tasks;
5. production/transfer task;
6. short formative check;
7. due review items, ordered by due priority and kept distinct from new content.

Do not force all child items into one long assessment. Each child retains its own task type, objective, and progress event. If a daily pack is too large for the learner's measured capacity, defer lower-priority new content rather than marking it completed or deleting it.

## 10. 90-day schedule compatibility

- Preserve the existing 90-day plan and all 90 pack IDs.
- Preserve catch-up/review days 7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, and 84.
- Preserve day 90 as the capstone assessment.
- Do not assign new content on catch-up days.
- Keep B2 as advanced performance using the existing 3,000-word bank.
- Reviews continue beyond day 90 according to the spaced-retrieval policy.
- The 20-ID direct API limit is a hard compatibility constraint until a future approved implementation changes it.

## 11. Acceptance criteria

- [ ] All activity IDs are unique and every prerequisite resolves.
- [ ] Dependency graph is acyclic.
- [ ] Same-unit path order is monotonic along prerequisite edges.
- [ ] Cross-stage prerequisites are validated by dependency graph, not by comparing unit-local ranks.
- [ ] Completion cannot be mistaken for mastery.
- [ ] A target cannot unlock while a required prerequisite is unmastered.
- [ ] Diagnostic bypass requires valid target-version mastery evidence.
- [ ] Catch-up days contain no new mandatory content.
- [ ] All 90 pack IDs and all child IDs are preserved.
- [ ] Packs over 20 direct IDs are not imported into the current API.
- [ ] Composite child count and checksum are verified before activation.
- [ ] Stage exit checks core skills independently.
- [ ] Day-90 and B2 outcomes are not advertised as official CEFR certification.

## 12. Non-goals

No changes to `learn_path.json`, `learning_90_day_packs.json`, runtime route logic, database schema, migrations, API limits, frontend navigation, learner progress, or deployment are included.

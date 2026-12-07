# LUXA — Spaced Retrieval Engine: Delivery & QA Report

**Date:** 2026-12-07  
**Status:** Reference specification and golden vectors created; not connected to runtime.

## Files added

- `docs/learning/LUXA-SPACED-RETRIEVAL-ENGINE-SPEC.md`
- `content/learning_scheduler_test_vectors.json`

## What the algorithm defines

- A deterministic interval ladder: 1, 3, 7, 14, 30, 60, and 120 days.
- A 5-minute retry for an incorrect/Again response.
- A shorter 12-hour first interval for a correct-but-Hard response.
- Good advances one step; Easy advances an additional step but cannot bypass mastery evidence.
- Incorrect or unscorable answers normalize the effective grade to Again, regardless of self-rating.
- Separate correctness evidence and learner difficulty rating.
- Per-target, per-version state and idempotent event handling.
- Due-review prioritization before new content when the session budget is constrained.
- Separate evidence dimensions for vocabulary and other skill targets.
- Delayed evidence requirements and no single-question mastery.
- Rescue-step limits and explicit human review boundaries.

## Structural checks performed

- Parsed the generated JSON test-vector document successfully.
- Confirmed 12 scheduling vectors and 5 mastery vectors exist.
- Confirmed every scheduling vector includes a stable ID and expected due timestamp.
- Reviewed interval arithmetic for the 1/3/7/14/30/60/120-day ladder and UTC rollover examples.

## Not yet tested

No executable scheduler implementation exists in this delivery, so the vectors have not been run against production code. No backend, frontend, database, migration, RLS, API, or user-progress file was changed. No production behavior was altered.

## Required before runtime implementation

1. Read the current backend review scheduler and its tests.
2. Compare existing intervals and grade transitions with this proposal; resolve conflicts rather than silently replacing behavior.
3. Implement a pure function and run all golden vectors.
4. Add idempotency, concurrency, stale-version, timezone, and evidence-gate integration tests.
5. Obtain explicit approval before schema/API/runtime or production-data changes.

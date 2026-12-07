# LUXA — Learning Progress Integrity Engine

**Status:** Proposed pure reference validator; runtime adapter not connected  
**Version:** 1.0  
**Date:** 2026-12-07

## 1. Scope

Validate a caller-supplied batch of learning events against a caller-supplied versioned canonical target path. Return accepted event projections, idempotent replays, and quarantined events with reason codes. The implementation is deliberately independent from the React app, backend APIs, and database.

The event envelope in this reference is a proposed adapter contract. It is not claimed to match the existing site's production event payloads. The actual frontend/backend files and implementation plan must be reviewed before any runtime adapter is written.

## 2. Event envelope

Required fields: `event_id`, `event_type`, `target_id`, `target_version`, `occurred_at`, and strictly positive integer `sequence`. Accepted event types are `activity_started`, `activity_completed`, `assessment_submitted`, and `review_completed`. Assessment events additionally use an explicit `passed` boolean.

The caller supplies a trusted `now_utc`, canonical targets with version, path order and prerequisite IDs, and any previously completed `target_id@version` keys. Authentication, learner ownership, and server-side authorization are outside this pure function and remain mandatory integration responsibilities.

## 3. Integrity gates

- Unknown target and unknown target version are quarantined.
- A completion cannot pass a missing prerequisite or skip an earlier canonical path target.
- Event IDs are idempotent: identical replay is ignored; same ID with different payload is quarantined.
- A target version is counted complete once. Repeated completion events are quarantined.
- Started activity is recorded as started, never completed.
- Failed assessment is retained as an attempt projection, not a completion.
- Events beyond five minutes of permitted future skew are quarantined.
- Events are sorted deterministically by sequence; non-increasing sequence and event-time regression are rejected.
- Every rejected event keeps a stable reason code; it is not silently discarded.

## 4. Completion and mastery are separate

An accepted completion updates only the progress projection. It does not create mastery evidence, award a CEFR level, or mark vocabulary/skills mastered. The existing evidence-based mastery engine remains the only authority for mastery state.

## 5. Output

The validator returns:
- `accepted_events`: accepted event projections and progress effect;
- `ignored_replays`: exact idempotent repeats;
- `quarantined_events`: rejected envelopes and machine-readable reason codes;
- `progress_projection`: completed and started versioned targets;
- `summary` and explicit safety invariants.

The function writes no data. A future server adapter must persist append-only events, idempotency keys, and audit outcomes transactionally after authentication and schema review.

## 6. Verification

Run:

```bash
node --test content/tools/learning-progress-integrity.test.mjs
```

The 16 tests cover canonical ordering, prerequisites, idempotency, duplicate completions, event versions, timestamps, failed assessments, start-vs-completion semantics, and deterministic projections.

## 7. Integration gate

Do not connect this contract to production until the real event payloads, target versioning, sequence assignment, retry behavior, assessment pass rules, and server timestamp authority have been confirmed against the actual application. No frontend, backend, migration, database, or learner record is modified by this delivery.

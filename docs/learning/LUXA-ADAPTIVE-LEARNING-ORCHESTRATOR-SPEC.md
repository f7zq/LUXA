# LUXA — Adaptive Learning Orchestrator

**Status:** Proposed pure reference implementation; not connected to runtime  
**Version:** 1.0  
**Date:** 2026-12-07

## 1. Purpose and boundaries

The orchestrator coordinates outputs from existing LUXA engines to produce a short, explainable next-activity queue. It does not replace or duplicate the Learning Path Engine, Evidence-Based Mastery Engine, Spaced Retrieval Scheduler, or Adaptive Mentor.

- Path Engine: supplies the next mandatory target and globally comparable `path_rank`.
- Mastery Engine: supplies target/version mastery state and evidence-backed weak dimensions.
- Scheduler: supplies server-calculated UTC `due_at` values.
- Mentor: supplies approved remediation candidates and routes.
- Orchestrator: applies priority, eligibility, deduplication, and session-size rules.

This is a pure function. It does not read the clock, call a model, access the network, read/write a database, mutate learner state, or modify any source content.

## 2. Priority order

1. Due reviews at or before the supplied server UTC timestamp; most overdue first.
2. At most one remediation candidate addressing an evidence-backed weak dimension.
3. The earliest eligible mandatory target using the Path Engine's global `path_rank`.

Default queue limits: three total recommendations, at most two due reviews, at most one remediation. These are conservative pilot defaults, not claims about calibrated learner capacity.

## 3. Candidate contract

Each candidate must contain:
- `activity_id`, `target_id`, `target_version`: stable identifiers.
- `approved: true`: content/task is approved for use.
- `prerequisites_met: true`: Path Engine has resolved prerequisite eligibility.
- `required_assets_ready`: false excludes the candidate; omitted means the caller has no asset blocker recorded.
- `state`: current path state; locked, deferred, and invalidated are excluded.
- `activity_type`: review candidates use `review`.
- `due_at`: required for a review and calculated by the Scheduler.
- `recommendation_role`: `remediation` or `next-mandatory`.
- `weak_dimensions` and `addresses_dimensions`: for remediation, the intersection must be non-empty.
- `path_rank`: non-negative global rank from the Path Engine for mandatory targets. The orchestrator never compares unit-local `path_order` values.
- `estimated_minutes`: optional positive duration estimate.

All candidates are scoped to a target version. A caller must not combine evidence or schedules across versions.

## 4. Decision rules

- Reject candidates that are unapproved, blocked by prerequisites, unavailable due to required assets, or in excluded states.
- Due review means `due_at <= now_utc`; future reviews are not surfaced as due.
- Keep only one recommendation per activity ID and per target ID in a returned queue.
- Completed does not mean mastered. A completed but unmastered mandatory target may remain eligible only if the Path Engine explicitly reissues it as the next mandatory target; this reference implementation excludes a candidate whose state is completed.
- A mastered target may still receive a due review; review does not erase mastery.
- Remediation must match at least one recorded weak dimension. The orchestrator does not diagnose errors itself.
- Optional session budget is honored without exceeding it. An item that does not fit is omitted; it is not marked completed or deferred in learner state.
- Ties are resolved by stable activity ID. Output includes a decision trace and reason codes.

## 5. Time and security

All timestamps must be valid ISO-8601 UTC strings ending in `Z`. The server is authoritative for `now_utc` and due dates. Client timestamps must not determine review eligibility. Candidate approval, prerequisite status, mastery, and weak dimensions must be validated by trusted server-side engine outputs before this function is called.

## 6. Explicit non-goals

No mastery scoring, due-date calculation, CEFR placement, answer scoring, content generation, prerequisite traversal, mentor diagnosis, user profiling, or persistent writes occur here. No recommendation may unlock a later path target or bypass a prerequisite.

## 7. Verification

Run:

```bash
node --test content/tools/adaptive-learning-orchestrator.test.mjs
```

The tests cover review priority, future review exclusion, overdue sorting, evidence-backed remediation, path eligibility, deduplication, global path rank, time budgets, UTC validation, and deterministic output.

## 8. Runtime integration gate

Before connection, map real backend payloads to this contract, compare all status semantics with the live Path Engine, verify the scheduler's UTC timestamp source, and run integration tests against a staging environment. Do not import this reference policy into production or alter existing progress tables until the application contract and migration plan are reviewed.

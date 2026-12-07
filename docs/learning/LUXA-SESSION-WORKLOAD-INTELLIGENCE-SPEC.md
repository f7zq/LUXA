# LUXA — Session Workload Intelligence Engine

**Status:** Proposed pure reference implementation; runtime integration pending  
**Version:** 1.0  
**Date:** 2026-12-07

## 1. Purpose

Convert trusted task candidates into a manageable session that balances retrieval practice, remediation, unfinished work, and mandatory new learning. The engine prevents the plan from treating a missed day as a reason to overload the learner or silently erase work.

It is a pure planner: no clock, database, network, AI call, learner mutation, or content authoring.

## 2. LUXA plan alignment

The 90-day learning plan uses six learning days followed by a catch-up/review day. This engine honors that existing structure: a catch-up day cannot introduce new content. It also detects when the non-new-learning backlog is large enough to recommend catch-up before the next scheduled learning target.

## 3. Candidate contract

The caller supplies tasks from trusted engines:
- Stable `task_id` and `target_id`.
- `role`: overdue-review, required-remediation, unfinished-prior-day, or mandatory-new-learning.
- Positive `estimated_minutes`.
- `approved: true`, `prerequisites_met: true`, and `available: true`.
- `atomic: true`; composite tasks/checkpoints are never split.
- Reviews also require a due `due_date` in UTC calendar-date form.
- New learning uses global `path_rank` from the path engine.

## 4. Scheduling policy

Priority is: overdue review → required remediation → unfinished prior-day work → mandatory new learning. Reviews sort most overdue first. New content follows global path rank.

Default target is 45 minutes, with a hard 90-minute cap and a maximum of eight tasks. New learning is limited to 40% of a manageable session. When backlog reaches 30 minutes, catch-up is recommended and new learning is withheld. At 90 minutes of backlog, the plan is flagged overloaded. These are explicit initial policy thresholds for testing, not scientifically calibrated claims.

The caller may override session target and task count within validation limits. Actual capacity is the lower of user availability, target duration, and 90 minutes.

## 5. No-loss behavior

Tasks that do not fit are returned in `deferred` with a reason. Invalid, blocked, unapproved, future-review, duplicate, and catch-up-day new-learning candidates are returned in `excluded`. The planner does not delete, mark complete, reschedule, unlock, or persist any task. The caller owns persistence after validation.

Tasks are atomic. A 20-minute story or composite checkpoint is selected whole or deferred whole. No task is trimmed to fit.

## 6. Completion and mastery

Finishing an activity only records activity completion. It does not set a word, skill, lesson, or CEFR level to mastered. Mastery decisions remain exclusively owned by the Evidence-Based Mastery Engine and must be based on its evidence requirements.

## 7. Output

The result contains session date, capacity, planned and remaining minutes, backlog minutes and status, catch-up recommendation, selected tasks with reason codes, deferred tasks, excluded tasks, and invariants. The output is deterministic for identical inputs.

## 8. Verification

```bash
node --test content/tools/session-workload-planner.test.mjs
```

Tests cover priority, overdue/future review, catch-up day, backlog thresholds, new-learning cap, path order, session capacity, atomicity, deduplication, eligibility, task limits, date validation, and determinism.

## 9. Integration gate

Do not connect to production until the task contract is mapped to real API payloads, server date and duration sources are verified, carry-forward behavior is reviewed, and staging integration tests confirm that no task is lost and no mastery status is inferred from completion. No frontend, backend, schema, or production database change is part of this delivery.

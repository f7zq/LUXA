# LUXA — Spaced Retrieval & Mastery Scheduler

**Status:** Proposed reference algorithm — not connected to the application or database  
**Version:** 1.0  
**Date:** 2026-12-07  
**Depends on:** `content/learning_review_policy.json`

## 1. Purpose and boundary

This document defines a deterministic, explainable scheduling policy for reviewing a learning target. A target may be a vocabulary sense, sentence pattern, grammar concept, phoneme contrast, listening skill, story-comprehension objective, writing skill, or speaking skill.

This is a reference contract for future implementation and testing. It does not replace the existing backend scheduler, change its intervals, create migrations, write learner progress, or publish content. Before implementation, compare every rule with the current server-side review ladder and reconcile differences explicitly.

## 2. Design decisions

- **One target, one schedule:** key state by stable `target_id` plus a target version. Do not merge different senses of the same spelling.
- **Server-authoritative time:** calculate due times on the server in UTC. The client may display local time but must not decide eligibility.
- **Deterministic outcomes:** the same prior state and accepted grade produce the same next state.
- **Evidence before mastery:** scheduling a review is not proof of mastery.
- **No single-question mastery:** recognition alone never marks a target mastered.
- **Transparent intervals:** use the configured ladder `[1, 3, 7, 14, 30, 60, 120]` days. Do not silently fit an uncalibrated SM-2/FSRS model.
- **Graceful rescue:** repeated failure triggers a different teaching route and later review, not an endless quiz loop.
- **Idempotent writes:** every accepted review event needs a unique event ID; replaying it must not advance the schedule twice.

## 3. Minimal schedule state

```ts
type ReviewGrade = "again" | "hard" | "good" | "easy";

interface ReviewScheduleState {
  target_id: string;
  target_version: string;
  interval_index: number; // -1 before first graded review; otherwise 0..6
  due_at: string | null;  // ISO-8601 UTC
  successful_reviews: number;
  delayed_successes: number;
  lapses: number;
  last_grade: ReviewGrade | null;
  last_reviewed_at: string | null;
  mastered_at: string | null;
  state_version: number;
}
```

The state is per learner and target. The content record itself must never contain learner progress. A content revision that changes the tested meaning or objective increments `target_version`; preserve the old evidence for audit, but do not silently apply it to the new target.

## 4. Scheduling function

Input: current state, accepted grade, and server timestamp `now`.

1. Reject an unknown grade, invalid interval index, malformed timestamp, target/version mismatch, or duplicate event ID.
2. Normalize `now` to UTC. Never accept a client-supplied due time.
3. Apply the transition below:
   - **again:** set `interval_index = 0`, `due_at = now + 5 minutes`, increment `lapses`, and reset the consecutive successful-review count. Do not erase historical evidence.
   - **hard:** set `interval_index = max(0, current interval_index)`; if this is the first graded review, use index 0. Schedule in 12 hours when the target has never completed a successful interval, otherwise use the current ladder interval. Do not increment the interval.
   - **good:** set `interval_index = min(6, max(0, current interval_index + 1)`; schedule using that ladder interval.
   - **easy:** set `interval_index = min(6, max(1, current interval_index + 2)`; schedule using that ladder interval. Attach a harder transfer task to the next session; this grade does not bypass mastery evidence.
4. Increment `successful_reviews` for hard/good/easy only when the review response meets the item's accepted-answer or rubric rule. A grade is a learner difficulty signal, not a substitute for correctness. If the response is incorrect, normalize the effective grade to `again` and record the submitted grade separately for analytics.
5. Set `last_grade`, `last_reviewed_at`, and increment `state_version`.
6. Recompute mastery from evidence; never set mastery merely because the interval reached 120 days.

### Interval examples

| Current index | Grade | Next index | Due after |
|---:|---|---:|---:|
| -1 | again | 0 | 5 minutes |
| -1 | hard | 0 | 12 hours |
| -1 | good | 0 | 1 day |
| -1 | easy | 1 | 3 days |
| 0 | good | 1 | 3 days |
| 1 | hard | 1 | 3 days |
| 2 | good | 3 | 14 days |
| 5 | easy | 6 | 120 days |
| 6 | good/easy | 6 | 120 days |

The 120-day interval intentionally extends beyond the 90-day curriculum. Reviews remain due after the course window.

## 5. Correctness and learner grade are separate

Store both:
- `response_result`: correct / partially-correct / incorrect / not-auto-scorable.
- `learner_grade`: again / hard / good / easy.

For automatically scored recognition/recall items, the server can determine correctness from the versioned answer key. For writing/speaking/production, use a published rubric and an explicitly recorded scoring source. An AI-generated score must carry uncertainty and must not independently approve a final B2 exit decision.

Incorrect or unscorable responses do not receive a successful interval, even if the learner selected "easy". The effective scheduling grade becomes `again`; preserve the original self-rating as a separate field.

## 6. Evidence and mastery gates

Evidence is tracked by dimension, not as one blended percentage.

### Vocabulary sense

Required evidence dimensions:
1. Recognition in context.
2. Recall without answer options.
3. Listening recognition using a real approved audio asset.
4. Independent sentence use in a new context.
5. At least two delayed review attempts, with at least one successful delayed attempt.

A vocabulary sense is mastered only when all four dimensions have accepted evidence and delayed-review requirements are met. A missing audio asset means listening evidence is pending; it must not be fabricated or silently marked complete.

### Other target types

Use the dimensions declared in `learning_review_policy.json` for the target type. A target is mastered only when all required dimensions for its type have evidence meeting their own acceptance rules and at least two delayed reviews have occurred. Skill mastery remains separate: reading mastery cannot substitute for listening, writing, speaking, or pronunciation.

### Evidence record

Each evidence event should retain:
- target ID and version;
- dimension and task ID;
- attempt/event ID;
- server timestamp;
- result and rubric/version where relevant;
- scoring source (answer-key, rubric-human, rubric-assisted);
- whether the context was unseen/new;
- asset ID for audio/video evidence when used.

Do not store raw voice recordings by default. Recording requires explicit consent and a retention policy.

## 7. Due-review selection

When building a session:
1. Select overdue targets first, ordered by earliest `due_at`.
2. Break ties by weakest required evidence coverage, then oldest successful evidence.
3. Include failed targets whose 5-minute rescue time has elapsed.
4. Only after due reviews, select new learning targets allowed by the daily pack.
5. Avoid presenting the same question or exact context again in the same target cycle.
6. Respect the session time budget. If due reviews exceed the budget, defer new content; do not silently drop due reviews.
7. Do not create duplicate queue entries for the same learner, target version, and due event.

Suggested tie-break ordering is deterministic: `due_at ASC, evidence_coverage ASC, last_success_at ASC, target_id ASC`. Evidence coverage is a scheduling aid, not a mastery score.

## 8. Failure and rescue limits

- One incorrect attempt: show the error type and a concise reason.
- Then change the instructional route according to `adaptive_mentor_rules.json`.
- Limit rescue steps to three per target per session.
- A rescue step must use a different explanation, representation, or context.
- After the limit, mark the target for later review or human support; do not keep looping.
- Never reveal the answer before the learner's first attempt unless the activity is explicitly in teaching/demo mode.

## 9. Event ordering, concurrency, and audit

- Use a unique constraint on (learner, target, target_version, event_id).
- Apply state transitions transactionally on the server.
- Reject stale `state_version` writes or re-read and recompute server-side.
- Preserve append-only evidence events; do not overwrite prior attempts.
- A correction to an answer key/rubric must be versioned and audited. Re-score affected attempts only through a documented correction process.
- Never trust client-calculated scores, intervals, due dates, mastery flags, or level-exit results.

## 10. Acceptance criteria for a future implementation

- [ ] All golden vectors in `learning_scheduler_test_vectors.json` pass.
- [ ] Duplicate event replay is idempotent.
- [ ] Concurrent attempts cannot double-advance a schedule.
- [ ] Incorrect response with self-rating "easy" schedules as Again.
- [ ] Each target type uses its own evidence dimensions.
- [ ] Vocabulary mastery cannot occur without recall, listening, sentence-use, and delayed evidence.
- [ ] Missing/unapproved media never counts as evidence.
- [ ] Due reviews precede new items when the session is over budget.
- [ ] UTC calculations remain correct across daylight-saving changes in the learner's locale.
- [ ] No migration or production write is performed without separate approval.

## 11. Explicit non-goals

This reference does not choose a production database schema, API endpoint, UI design, notification schedule, or final CEFR certification rule. Those require review of the live backend contract and measured learner data.

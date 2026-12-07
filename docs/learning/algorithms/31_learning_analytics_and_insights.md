# Algorithm 31 — Learning Analytics and Learner Insights

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent educational-engine contract  
**Depends on:** 01 Learning Path, 04 Mastery & Weakness, 05 Assessment & Progress, 17 Calibration & Pilot, 48 Mastery Evidence

## 1. Purpose
Turn validated learning events into useful learner-facing and educator-facing insights without confusing activity with mastery or exposing private weaknesses socially.

## 2. Inputs and event model
Accept immutable events with event_id, learner_id, activity_id, skill, objective, event_type, occurred_at, duration_band, attempt_index, result/evidence reference, content_version and provenance. Events are append-only; corrections are compensating events, not silent edits.

## 3. Data quality gates
Reject duplicate event IDs, invalid timestamps, unknown content versions, impossible durations, missing provenance and client-asserted mastery. Distinguish practice, assessment, review, hint use, completion and validated evidence.

## 4. Aggregation
1. Normalize events to learner-local day while retaining UTC timestamp.
2. Aggregate by skill, objective, level and time window.
3. Weight validated assessment evidence above passive exposure.
4. Track confidence and sample size for every estimate.
5. Detect stale evidence and uncertainty; do not display a precise score from insufficient observations.
6. Compare the learner only to their own prior performance unless a privacy-safe cohort comparison is explicitly enabled.
7. Separate social engagement metrics from learning outcomes.

## 5. Learner insights
Show progress by skill, recent strengths, next useful action, due review and uncertainty band. Explain what evidence supports each insight. Avoid shame language, fixed labels or deterministic predictions. A missed day is not evidence of lost ability.

## 6. Educator/owner insights
Use aggregate and minimum-cohort thresholds. Suppress small groups and rare combinations to prevent re-identification. Access to individual learner records requires explicit role authorization and legitimate educational purpose.

## 7. Outputs
Versioned insight snapshot: skill estimates, evidence_count, confidence_band, trend_window, due_actions, data_freshness and explanation codes. Private learner-level snapshots are never included in public profiles or feed ranking.

## 8. Metrics
Evidence coverage, estimate calibration, insight usefulness, correction rate, privacy suppression rate and learner comprehension. Do not optimize for streaks or raw time spent.

## 9. Acceptance tests
- Passive views alone never produce mastery.
- Insufficient evidence yields “not enough evidence,” not a fabricated percentage.
- Duplicate events do not inflate progress.
- Public profile APIs cannot retrieve private skill gaps.
- Small cohorts are suppressed.
- Replaying the same event stream yields the same versioned aggregate.

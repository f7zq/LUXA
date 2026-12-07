# LUXA — Evidence-Based Mastery Engine

**Status:** Proposed reference algorithm; not connected to runtime  
**Version:** 1.0  
**Date:** 2026-12-07  
**Related contracts:** `content/learning_review_policy.json`, `content/learning_assessment_blueprint.json`, `docs/learning/LUXA-CEFR-ASSESSMENT-RUBRICS.md`, `docs/learning/LUXA-SPACED-RETRIEVAL-ENGINE-SPEC.md`

## 1. Purpose

The Mastery Engine determines whether a specific learning target has enough valid evidence to be marked mastered. It evaluates evidence by target and dimension; it does not average unrelated skills into one score.

This is a reference algorithm only. It does not change learner progress, database schemas, the review scheduler, tests, or runtime mastery flags.

## 2. Non-negotiable rules

1. Mastery is scoped to `learner_id + target_id + target_version`.
2. A single correct question, a lesson completion, a streak, or a high overall percentage is never sufficient.
3. Every required evidence dimension must pass its own acceptance rule.
4. At least two delayed review events are required; at least one must be successful. They must be distinct events and not repeated submissions of the same attempt.
5. Evidence must come from the exact target version and a valid task/rubric/answer-key version.
6. Recognition does not substitute for recall, listening, production, or transfer.
7. Reading evidence cannot substitute for listening; writing cannot substitute for speaking; pronunciation cannot substitute for interaction.
8. Missing/unapproved media, failed playback, device errors, or unscorable attempts remain pending and do not count as learner failure or success.
9. The mastery evaluator never calculates the next review due date; that belongs to the spaced-retrieval scheduler.
10. The evaluator returns an explainable decision and evidence gaps; it never silently changes CEFR labels or awards official certification.

## 3. Evidence event contract

```ts
interface MasteryEvidence {
  evidence_id: string;
  learner_id: string;
  target_id: string;
  target_version: string;
  dimension: string;
  task_id: string;
  attempt_id: string;
  task_version: string;
  occurred_at_utc: string;
  result: "passed" | "partial" | "failed" | "unscorable";
  score?: number;
  score_max?: number;
  rubric_id?: string;
  rubric_version?: string;
  scoring_source: "answer-key" | "human-rubric" | "validated-assisted";
  context_id: string;
  is_delayed_review: boolean;
  asset_ids_used: string[];
}
```

Evidence must be append-only and uniquely identified. A repeated `attempt_id` is not a second evidence event. A client-submitted `passed` flag is not authoritative; the server must validate the answer key or approved rubric.

## 4. Required dimensions by target family

| Target family | Required dimensions |
|---|---|
| Vocabulary sense | recognition, recall, listening_recognition, sentence_use |
| Grammar concept | recognition, form_selection, sentence_generation, transfer |
| Pronunciation target | sound_discrimination, isolated_production, word_production, connected_speech |
| Reading skill | main_idea, detail, inference, vocabulary_in_context |
| Listening skill | main_idea, detail, speaker_intent, inference |
| Writing skill | task_completion, organization, language_control, range |
| Speaking skill | task_completion, intelligibility, fluency, language_control, interaction |
| Story comprehension | main_idea, detail, inference, vocabulary_in_context; include listening evidence only when the target is explicitly listening-based |

Do not invent a generic dimension set for a target family that has no approved rubric. Return `needs-rubric` until the owner defines one.

## 5. Dimension acceptance

### Objective-scored tasks

A dimension passes when:
- the task version and answer key are approved;
- the server validates the answer;
- the response is correct under the task's accepted-answer rules;
- the context is valid for the intended dimension.

### Production tasks

Use the approved target-specific rubric on the 0–4 scale:
- 0: no scorable response;
- 1: minimal fragments, substantial support;
- 2: partially successful, clear gaps;
- 3: task achieved; errors do not block understanding;
- 4: independent, flexible, level-appropriate performance.

Default proposed gate: dimension score at least 3/4. This is a design threshold for piloting, not a calibrated CEFR cut score. If the rubric defines a different validated threshold, use its versioned rule instead. Automated/AI-assisted scoring must expose uncertainty and cannot independently approve final B2 exit or official certification.

### Context validity

For transfer/production dimensions, a memorized response or repeated prompt does not count as new-context evidence. The context ID must differ from the teaching example and the immediately preceding successful practice context.

## 6. Delayed review gate

A target requires:
- at least two unique delayed-review events;
- both tied to the same target version;
- at least one successful delayed review;
- neither event is a duplicate attempt or an unscorable technical failure.

The spaced-retrieval schedule determines when a review is due. The mastery evaluator only validates whether qualifying delayed evidence exists. A review completed immediately in the same teaching burst is not delayed evidence.

## 7. Decision algorithm

```text
evaluateMastery(target, evidence):
  validate target family, target version, approved rubric/task versions
  if no approved dimension contract:
    return needs-rubric

  deduplicate by evidence_id and attempt_id
  keep only server-validated evidence for exact learner/target/version
  exclude unscorable, failed playback, missing asset, and invalid task evidence
  for each required dimension:
    select valid evidence for that dimension
    if no passing evidence:
      add dimension to missing_dimensions
    if production dimension has no approved rubric:
      add dimension to rubric_gaps
    if transfer dimension lacks a fresh context:
      add dimension to missing_dimensions

  count unique qualifying delayed-review events
  count successful qualifying delayed-review events

  if rubric_gaps not empty:
    return needs-rubric
  if missing_dimensions not empty:
    return not-yet-mastered with gaps
  if delayed_count < 2 or delayed_success_count < 1:
    return awaiting-delayed-evidence
  return mastered
```

## 8. Output contract

```ts
interface MasteryDecision {
  learner_id: string;
  target_id: string;
  target_version: string;
  status: "mastered" | "not-yet-mastered" |
    "awaiting-delayed-evidence" | "needs-rubric";
  required_dimensions: string[];
  passed_dimensions: string[];
  missing_dimensions: string[];
  rubric_gaps: string[];
  qualifying_delayed_reviews: number;
  successful_delayed_reviews: number;
  evidence_refs: string[];
  reason_codes: string[];
  evaluated_at_utc: string;
}
```

The result must be reproducible from the same evidence set and rules version. Store the rule version with the decision.

## 9. Relationship to assessment and CEFR

- Lesson checks and checkpoint scores are formative evidence, not automatic mastery.
- The every-15-vocabulary checkpoint must include recall without options and cannot be passed solely by recognition.
- Level exit uses separate reading, listening, writing, and speaking results, plus the additional blueprint dimensions.
- The proposed 80% overall / 65% per core skill values remain provisional until piloted and calibrated.
- A day-90 or B2 capstone result is an internal learning outcome, not an official CEFR certificate.
- Do not convert target mastery into CEFR placement without a separately validated assessment design and human review.

## 10. Acceptance criteria

- [ ] One correct recognition question cannot master a vocabulary sense.
- [ ] Missing listening evidence blocks vocabulary mastery.
- [ ] Two delayed events with zero successful results do not pass.
- [ ] Two delayed events with one success can pass only when all required dimensions pass.
- [ ] Duplicate attempt IDs count once.
- [ ] Wrong target version evidence is excluded.
- [ ] Reading cannot satisfy a listening target.
- [ ] Production below its approved rubric threshold does not pass.
- [ ] Missing/unapproved audio never counts as listening evidence.
- [ ] Technical failures remain unscorable, not learner failures.
- [ ] The evaluator cannot alter scheduler intervals or due dates.
- [ ] No official CEFR certification can be emitted by this evaluator.

## 11. Non-goals

This document does not implement database tables, APIs, UI progress indicators, certificates, AI scoring, or a production migration. Those require separate implementation planning and approval.

# LUXA Learning Algorithms — Backend Specification

**Status:** Design specification; not connected or calibrated unless explicitly verified in source.

## Product constraints

- The 90-day path is an intensive target, not a guarantee that every beginner reaches B2.
- Foundation is a standalone pre-A1 stage; A1/A2/B1 vocabulary bands preserve original Oxford CEFR metadata.
- The 3,000 vocabulary senses are not automatically proof of mastery.
- The six learning days plus one flexible rescue/review day do not replace daily spaced review.
- A learner should not be blocked from every activity because one skill is weak; route them to safe prerequisite practice and recovery.
- No certificate or level claim should be based on a single multiple-choice test.

## Algorithm registry

Every algorithm must have a version, input contract, output contract, deterministic test vectors, event/audit reason, and fallback behavior.

| Algorithm | Required behavior | Current preparation status |
|---|---|---|
| Spaced repetition | Schedule item reviews using 1/3/7/14/30/60/120-day baseline intervals, adjusted by evidence | Proposed policy exists; runtime connection not verified |
| Mastery tracking | Track evidence per item and skill; distinguish recognition, recall, listening, and production | Existing learning progress exists; richer evidence model not verified |
| Weakness detection | Identify repeated errors and weakest skills from recent, weighted evidence | Existing weakest/mistake RPCs exist; full skill evidence mapping not verified |
| Adaptive difficulty | Adjust item complexity and support based on demonstrated performance | Rules and runtime behavior require source mapping |
| Adaptive learning path | Choose next eligible activity from prerequisites, mastery, and available time | Existing curriculum engine exists; new JSON pack adapter not verified |
| Catch-up / Recovery | Prioritize overdue review and critical prerequisites without freezing all learning | Product policy defined; algorithm implementation not verified |
| Assessment engine | Combine overall performance with independent minimums per core skill | Blueprint proposes 80% overall and 65% per core skill; not calibrated or connected |
| Adaptive Mentor | Diagnose likely misconception, recommend a next action, and explain why | Rules file exists as proposal; learner-data integration not verified |
| Pronunciation feedback | Return evidence-based phoneme-level feedback with confidence and limitations | Mouth Coach teaching spec exists; learner speech scoring is not verified |

## Spaced repetition

Proposed baseline intervals: 1, 3, 7, 14, 30, 60, and 120 days.

Rules:
- A correct answer after a hint or repeated exposure is weaker evidence than an unaided correct response.
- A guess must not be treated as full mastery.
- Review both the target item and transfer into a new sentence/context.
- Repeated lapses shorten the interval and trigger a different explanation or modality.
- Due reviews have priority over optional new items, while maintaining a small amount of new learning when the learner is in a safe state.
- Schedule using server timestamps and an explicit timezone policy; avoid client clock authority.
- Make answer submission idempotent so retries do not create duplicate attempts or move due dates twice.

## Mastery and evidence model

A mastery decision should include:
- Item ID and content version.
- Skill tested and task type.
- Unaided/assisted status.
- Correctness and scoring rubric version.
- Attempts and lapse history.
- Evidence recency.
- Transfer evidence in a new context.
- Algorithm version and reason code.

Recognition alone cannot prove speaking, writing, listening, or pronunciation mastery. Missing evidence should be represented as unknown/not-yet-assessed, not as a zero score or an assumed pass.

## Adaptive path and daily packs

Known source-audit issue: the current 90-day engine supports at most 20 direct activity IDs per day, while some proposed packs contain up to 62 IDs and 56 days exceed the cap.

Do not truncate activity IDs. First test whether the existing engine supports composite/bundled activities. If not, design a server-side day manifest that groups atomic tasks into bounded units while preserving:
- Stable source activity IDs.
- Required/optional status.
- Skill coverage.
- Prerequisites.
- Estimated time.
- Review priority.
- Completion evidence for each atomic activity.

A day is complete only when its required components satisfy the server-side rule. A single aggregate completion must not hide missing required skills.

## 6+1 rescue day

The seventh day is a flexible rescue/review day, not a mandatory holiday and not a heavy new-content day.

Possible server-selected modes:
- `on_track`: light consolidation or optional rest when no urgent gaps exist.
- `catch_up`: complete overdue required activities and reviews.
- `recovery`: targeted practice for repeated errors or failed prerequisites.
- `review_only`: spaced review and short skill checks.

The server should select a mode from due work, recent evidence, available time, and learner state. The learner must be able to continue unaffected eligible skills.

## Assessment

Proposed starting thresholds from the current blueprint:
- 80% overall.
- At least 65% in each required core skill.

These are draft thresholds, not calibrated evidence of CEFR proficiency. Define core-skill coverage and rubrics before scoring. Require multiple task types, fresh items, transfer to new contexts, and speaking/writing evidence where a level claim requires them.

Do not issue a certificate unless:
- Required skill evidence is complete and sufficiently recent.
- No core skill is below its independently required threshold.
- The assessment uses a versioned and reviewed item bank.
- Speaking/writing/pronunciation evidence is validated by a suitable rubric or qualified process.
- The result is reproducible from stored attempts.

## Adaptive Mentor

Mentor recommendations should be constrained to:
- The learner's authorized progress and current activity.
- Approved educational content and reviewed explanations.
- A small set of explainable actions (review, retry with a different modality, prerequisite lesson, easier practice, or continue).
- Safety rules that are enforced server-side, not solely by model prompt.

If a required safety gate or learner-state lookup fails, fail closed for restricted assessment/test assistance. Do not silently continue to the model.

## Mouth Coach and animated articulation

Separate two features:

1. **Instructional articulatory animation:** animated lips, jaw, tongue, teeth, and airflow/vibration cues synchronized with reviewed American English audio. The backend provides versioned phoneme/viseme metadata and asset references; the frontend renders animation.
2. **Learner speech evaluation:** optional audio capture and model-based scoring. This requires a validated speech pipeline, consent, retention controls, reference recordings, confidence thresholds, and a fallback when the audio/model is unavailable.

The current audit found a Mouth Coach phoneme specification but no produced audio/visual assets; the manifest is a production plan. Do not claim animated mouth assets, synchronized recordings, or reliable student pronunciation scoring are already available.

## Metrics and tests

Track algorithm quality without exposing sensitive content:
- Review retention and lapse rate.
- Mastery reversals and transfer success.
- Time spent per activity and abandonment.
- Skill-level progression and missing evidence.
- Catch-up backlog and recovery success.
- Assessment reliability and item discrimination.
- Speech model confidence and false-positive/false-negative review, if speech evaluation is introduced.

Test determinism, time zones, daylight-saving boundaries, concurrent attempts, duplicate submissions, stale content versions, missing assets, and service failure.

# LUXA — Assessment Assembly, Scoring & Feedback Engine

**Status:** Proposed reference algorithm; not connected to runtime  
**Version:** 1.0  
**Date:** 2026-12-07  
**Related contracts:** `content/learning_assessment_blueprint.json`, `docs/learning/LUXA-CEFR-ASSESSMENT-RUBRICS.md`, `docs/learning/LUXA-MASTERY-EVIDENCE-ENGINE-SPEC.md`

## 1. Purpose and boundaries

This engine assembles a fair assessment from approved items, scores objective responses, routes production responses to approved rubrics, and returns actionable feedback. It does not create facts or answer keys, grant mastery, schedule reviews, change learning paths, or issue official CEFR certificates.

This is a content-side reference contract only. The current blueprint remains unchanged and proposed. No runtime/API/database integration is performed here.

## 2. Assessment modes

| Mode | Purpose | Proposed shape |
|---|---|---|
| lesson-check | Immediate formative check | 3–5 items; one objective |
| daily-check | Broad daily retrieval | 10 items; blueprint-weighted |
| vocabulary-checkpoint | Every 15 vocabulary senses | Recognition, no-option recall, listening, sentence use |
| unit-test | Check a completed unit | Mixed objective and production items |
| weekly-review | Retention across due targets | Due targets first, then weak dimensions |
| level-exit | Independent level evidence | Separate reading/listening/writing/speaking plus additional dimensions |
| day-90-capstone | Integrated performance | Existing blueprint weights and required unseen tasks |

The existing blueprint values (80% overall, 65% minimum core skill, 10 daily questions, 15-sense checkpoints, and day-90 weights) are retained as provisional policy values, not claimed as empirically calibrated.

## 3. Approved item contract

A selectable item must have:
- immutable `item_id` and `item_version`;
- `status = approved` and a valid review record;
- level/band, target IDs, skill, evidence dimension, task type;
- prompt and task instructions in the selected locale or an explicit supported fallback;
- authoritative answer key/accepted answers for objective tasks, or rubric ID/version for production;
- valid options and one defensible key for single-answer multiple choice;
- valid referenced audio/image asset IDs when the task requires media;
- context ID, exposure policy, and anti-memorization metadata.

Draft, rejected, expired, unreviewed, broken-media, missing-key, ambiguous-key, or unsupported-locale items are never selectable. A question with no item ID/version is not eligible for scored assessment.

## 4. Item selection: hard filters before ranking

### Hard filters

Reject any candidate that:
1. is not approved or has no valid version;
2. is outside the requested level/band or target scope;
3. measures a skill/dimension not requested by the assessment blueprint;
4. has an unavailable required asset;
5. has a missing/invalid answer key or rubric;
6. is already used in the current assessment;
7. violates the assessment's exposure cooldown;
8. repeats the same context when a new-context task is required;
9. fails distractor/key validation;
10. is incompatible with the learner's supported language/accessibility mode.

Never relax hard filters to fill the requested question count.

### Ranking eligible candidates

Use this deterministic priority tuple:
1. required blueprint dimension deficit (highest first);
2. due/weak target relevance for review assessments;
3. least recently exposed item;
4. lower recent exposure count;
5. context novelty;
6. seeded deterministic tie-break from assessment ID + item ID + policy version.

Do not use a model's unseeded free-form choice. The same frozen candidate set, learner exposure snapshot, assessment ID, and policy version must produce the same order.

### Coverage and diversity

- Meet required skill/dimension minimums before adding optional items.
- Keep each item attached to exactly the dimensions it validly measures.
- Avoid two items with the same answer pattern or same context in a short assessment.
- Rotate item forms (recognition, recall, listening, production) where the target requires them.
- For vocabulary checkpoints, no-options recall is mandatory; listening cannot be silently replaced with text.
- If the pool cannot satisfy coverage, return `insufficient-item-pool` with exact missing dimensions. Do not silently lower the standard.

## 5. Exposure and anti-memorization

Track exposure by learner + item version + assessment mode. Proposed defaults:
- never repeat an item within one assessment;
- exclude the exact item version from a retest where an approved alternate exists;
- prefer a new context and paraphrased prompt with the same target/difficulty;
- do not reveal the correct answer in feedback until the attempt is submitted;
- do not reuse the same passage/audio for multiple supposedly unseen tasks in one exit assessment;
- preserve exposure history across sessions under the platform's privacy/retention policy.

An alternate item must measure the same target and evidence dimension. A different skill is not an acceptable substitute.

## 6. Assessment assembly contract

```ts
interface AssessmentRequest {
  assessment_id: string;
  mode: string;
  level: string;
  target_ids: string[];
  required_dimensions: string[];
  requested_item_count: number;
  policy_version: string;
  learner_exposure_snapshot_id: string;
  locale: string;
  accessibility_requirements: string[];
  seed: string;
}

interface AssessmentItem {
  item_id: string;
  item_version: string;
  target_ids: string[];
  skill: string;
  dimension: string;
  task_type: string;
  context_id: string;
  answer_key_version?: string;
  rubric_id?: string;
  rubric_version?: string;
  asset_ids: string[];
}

interface AssemblyResult {
  status: "ready" | "insufficient-item-pool";
  assessment_id: string;
  selected_items: AssessmentItem[];
  coverage: Record<string, number>;
  missing_dimensions: string[];
  excluded_candidate_counts: Record<string, number>;
  selection_policy_version: string;
  selection_trace: string[];
}
```

Do not include answer keys in learner-facing payloads. Keep scoring material in a trusted assessment service boundary.

## 7. Objective scoring

For single-answer items, award full credit only for the approved key. For short-answer items, use normalized accepted-answer sets with explicit case, punctuation, whitespace, and spelling policies. Never invent a synonym or accept an answer merely because an LLM considers it plausible.

For multi-part tasks, score each part against its own key and weight. A partial score is allowed only when the item definition explicitly provides partial-credit rules.

`score_percent = 100 * earned_points / possible_points`

- If possible points are zero or any required key is invalid, return `unscorable`.
- Do not round before applying thresholds; display rounding is presentation only.
- Do not count unscorable items as incorrect.
- If an item is invalidated after delivery, exclude it and recompute the denominator transparently; if required coverage is broken, invalidate the assessment rather than passing it.

## 8. Production scoring

Writing and speaking require versioned, skill-specific rubrics. Use the existing 0–4 descriptors as a shared scale, with dimension-specific descriptors. Never score by response length alone, accent imitation, or grammar error count alone.

Automated/AI-assisted scoring output must include:
- dimension scores and rubric version;
- confidence/uncertainty and evidence excerpts or timestamps;
- reasons for deductions;
- flags for audio quality, transcription uncertainty, missing context, and possible task mismatch.

Low-confidence or disputed scores become `needs-human-review`; they must not be silently converted to a pass/fail. Final B2 exit and official certification require human review and separate validated procedures. Pronunciation scoring targets intelligibility, not imitation of a perfect General American accent.

## 9. Aggregation and pass decisions

- Calculate item-level results first, then dimension-level scores, then skill-level scores.
- Aggregate only dimensions explicitly mapped by the approved assessment blueprint.
- Keep reading, listening, writing, and speaking independently visible.
- A level-exit pass requires both the provisional overall threshold and every required core-skill floor.
- Missing or unscorable required dimensions yield `incomplete`, not pass.
- A high overall score cannot compensate for a failed core skill.
- Day-90 weights remain: reading 20, listening 20, writing 20, speaking 20, interaction 10, language control 10. Do not invent scores for absent tasks.
- Mastery is evaluated separately by the Mastery Engine; an assessment pass is evidence, not an automatic mastery flag.

## 10. Feedback timing and content

Before submission: provide neutral process hints only; do not expose answer keys.

After submission:
1. show result and score breakdown;
2. identify the skill/dimension measured;
3. explain the correct principle using approved explanation content;
4. distinguish a knowledge error from a technical/unscorable event;
5. suggest one next practice route tied to the observed gap;
6. for production, show rubric-based evidence and one priority improvement;
7. defer to the Adaptive Mentor for route choice and to the Mastery Engine for mastery status.

Never reveal private answer keys for future item versions or claim a diagnosis unsupported by scoring evidence.

## 11. Reliability, integrity and fairness

- Assessment ID and submission ID are idempotency keys.
- Freeze selected item IDs/versions, policy version, blueprint version, and exposure snapshot at assessment start.
- Recompute scoring server-side from trusted keys/rubrics; ignore client-supplied total scores.
- Record item invalidation and scoring corrections as auditable events.
- Randomization must be reproducible from the supplied seed, not security-sensitive.
- Prevent duplicate submission from creating multiple attempts or score events.
- Do not penalize device/audio/network failure as learner error.
- Provide equivalent accessible forms only when they measure the same construct; document the accommodation.
- Do not expose answers through options, hints, filenames, or feedback before submission.

## 12. Output statuses

- `ready`: required coverage is satisfied and all selected items pass validation.
- `insufficient-item-pool`: the pool cannot meet required coverage without violating hard filters.
- `incomplete`: a required response or dimension is missing/unscorable.
- `needs-human-review`: production scoring uncertainty or a dispute requires review.
- `scored`: all required responses are validly scored; pass decision still follows the blueprint.
- `invalidated`: integrity or item defect makes the assessment result unusable.

## 13. Acceptance criteria

- [ ] Draft/unreviewed items are never selected.
- [ ] An invalid key or unavailable required audio excludes the item.
- [ ] Hard filters are never relaxed to hit the item count.
- [ ] Missing skill coverage returns an explicit insufficiency result.
- [ ] Same frozen inputs and seed produce the same item order.
- [ ] No item repeats within one assessment.
- [ ] Retest prefers a fresh item/context for the same target and dimension.
- [ ] Vocabulary checkpoint cannot omit no-options recall or silently replace listening.
- [ ] Objective scoring uses only approved answer keys.
- [ ] Unscorable technical events are not marked incorrect.
- [ ] No rounding occurs before threshold decisions.
- [ ] Core-skill floors cannot be offset by another skill.
- [ ] Production scoring shows uncertainty and routes low confidence to human review.
- [ ] Assessment pass does not directly set mastery or official CEFR certification.
- [ ] Duplicate submissions are idempotent.

## 14. Non-goals

No question-bank generation, answer-key authoring, database/API implementation, proctoring, anti-cheat surveillance, AI model selection, official CEFR certification, frontend changes, or runtime integration is included.

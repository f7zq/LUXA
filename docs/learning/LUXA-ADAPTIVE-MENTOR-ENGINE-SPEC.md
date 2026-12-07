# LUXA — Adaptive Mentor & Error-Diagnosis Engine

**Status:** Proposed reference algorithm; not connected to runtime  
**Version:** 1.0  
**Date:** 2026-12-07  
**Related contracts:** `content/adaptive_mentor_rules.json`, `content/learning_review_policy.json`, `docs/learning/LUXA-SPACED-RETRIEVAL-ENGINE-SPEC.md`

## 1. Purpose

The Adaptive Mentor selects the next teaching action after learner evidence indicates a gap. Its purpose is to change the instructional route while preserving the original learning objective. It is not a free-form chatbot that invents lesson facts, answer keys, pronunciation recordings, or learner mastery.

This specification is a reference contract only. It does not change the current mentor rules file, frontend, backend, database, scheduler, or learner data.

## 2. Core invariants

1. Diagnose from recorded evidence, not from assumptions about the learner.
2. Keep the target objective and target version stable during remediation.
3. Prefer the smallest unmet prerequisite over repeating a failed advanced task.
4. Never show the answer before the first genuine attempt, except in an explicitly labelled teaching/demo activity.
5. A new explanation must change representation, example context, or cognitive load; paraphrasing the same sentence is not enough.
6. A successful rescue is provisional until a fresh transfer task is passed.
7. The mentor cannot change answer keys, rubrics, CEFR labels, due dates, or mastery flags.
8. Use only approved content and media assets. Missing assets are unavailable, not generated evidence.
9. Limit a target to three rescue actions per session; then pause, defer, or request human support.
10. Preserve an auditable explanation of why a route was selected.

## 3. Input and output contract

### Input

```ts
type ErrorFamily =
  | "prerequisite-gap" | "meaning" | "sound-or-listening"
  | "spelling-or-form" | "grammar-or-pattern"
  | "instruction-misread" | "working-memory-load"
  | "transfer-or-production" | "unknown";

interface MentorInput {
  learner_id: string;
  target_id: string;
  target_version: string;
  task_id: string;
  task_type: string;
  attempt_id: string;
  response_result: "correct" | "partially-correct" | "incorrect" | "not-auto-scorable";
  error_codes: string[];
  evidence_dimension: string;
  prerequisite_target_ids: string[];
  prior_route_ids: string[];
  rescue_count_this_session: number;
  available_asset_ids: string[];
  locale: string;
  teaching_mode: boolean;
}

interface MentorDecision {
  target_id: string;
  target_version: string;
  diagnosis: ErrorFamily;
  confidence: "high" | "medium" | "low";
  evidence_refs: string[];
  selected_route_id: string;
  steps: string[];
  next_task_constraints: {
    same_objective: true;
    new_context: true;
    answer_hidden_until_attempt: true;
    approved_assets_only: true;
  };
  stop_or_escalate: boolean;
  reason_code: string;
}
```

Never include unnecessary sensitive profile data. The mentor only needs the target, task, attempt evidence, prerequisites, prior route history, locale, and asset availability.

## 4. Deterministic diagnosis order

Apply in order and stop at the first diagnosis supported by evidence:

| Priority | Diagnosis | Evidence examples |
|---:|---|---|
| 1 | prerequisite-gap | A required prerequisite is not mastered or its check failed |
| 2 | instruction-misread | Learner response matches a documented instruction misunderstanding |
| 3 | meaning | Meaning selection/confusion error codes or wrong contextual sense |
| 4 | sound-or-listening | Approved audio task shows a documented phoneme/listening confusion |
| 5 | spelling-or-form | Letter order, morphology, word-form, or dictation error |
| 6 | grammar-or-pattern | Agreement, tense, word order, or sentence-frame error |
| 7 | working-memory-load | Repeated multi-step failure but simpler single-step check passes |
| 8 | transfer-or-production | Recognition/controlled practice passes but independent new-context task fails |
| 9 | unknown | Evidence is missing, conflicting, or does not map to a reviewed error code |

Do not infer pronunciation weakness from speech-to-text output alone. Do not diagnose listening weakness when the audio asset failed to load or the learner's playback/device path is unverified.

## 5. Confidence policy

- **High:** a deterministic answer-key/rubric error code directly maps to one diagnosis, or a prerequisite check clearly failed.
- **Medium:** two independent evidence signals support the same diagnosis, but one signal is indirect.
- **Low:** evidence is incomplete, contradictory, or model-generated without a validated scoring signal.

Low confidence must select a neutral clarification or simpler diagnostic check, not a confident correction. A model-generated diagnosis must never override deterministic grading or a human rubric.

## 6. Teaching routes

Each route changes the teaching method, not just the wording.

### Prerequisite gap
1. Identify the earliest unmet prerequisite.
2. Teach one micro-objective.
3. Give one simpler worked example.
4. Check that prerequisite with a fresh item.
5. Return to the original target only after the prerequisite check passes.

### Meaning
1. Place the target in a concrete situation.
2. Contrast the intended sense with one nearby sense.
3. Show a non-example and explain why it does not fit.
4. Ask for meaning selection in a new context.
5. Follow with short-answer recall without options.

### Sound/listening
1. Confirm the approved audio asset is available and playback succeeded.
2. Use a slower approved recording only if that exact asset exists.
3. Present reviewed articulation guidance and a minimal pair if available.
4. Test listening discrimination before requesting production.
5. If audio or visual assets are missing, switch to a non-audio objective-compatible task and leave listening evidence pending.

### Spelling/form
1. Segment the word or form into meaningful parts.
2. Highlight the letter/sound or morphology relation.
3. Contrast the correct form with the learner's observed error.
4. Use dictated or typed recall.
5. Apply the form in a new sentence/context.

### Grammar/pattern
1. Reduce the sentence to a minimal frame.
2. Contrast two reviewed examples that differ in one relevant feature.
3. Highlight the changing slot.
4. Ask for one guided sentence.
5. Fade the frame and request independent production in a new context.

### Instruction misread
1. Restate the instruction in shorter language and the learner's selected explanation locale.
2. Give one non-scored demonstration with a different example.
3. Confirm the learner can explain what the task asks.
4. Re-present a fresh scored item.

### Working-memory load
1. Split the task into one-step units.
2. Keep target content and objective unchanged.
3. Reduce irrelevant text and simultaneous choices.
4. Recombine steps gradually.
5. Confirm with one fresh integrated item.

### Transfer/production
1. Provide a realistic scenario without giving the answer.
2. Offer a limited word bank only after a first attempt or when the rubric allows it.
3. Give feedback tied to one or two observed features.
4. Fade the support.
5. Require a different scenario and independent production.

### Unknown
1. Ask one focused clarification or run a simpler diagnostic item.
2. Do not label the learner's ability.
3. Escalate if evidence remains ambiguous after one diagnostic attempt.

## 7. Route selection pseudocode

```text
function chooseMentorRoute(input):
  validate target_id, target_version, attempt_id
  if duplicate attempt_id:
    return prior decision (idempotent)

  if rescue_count_this_session >= 3:
    return STOP_AND_DEFER

  if response_result == correct:
    return NO_RESCUE; send evidence to mastery/scheduler rules

  diagnosis = first_supported_diagnosis_in_priority_order(input)

  if diagnosis == unknown or confidence(diagnosis) == low:
    return one_neutral_diagnostic_check

  route = approved_route_for(diagnosis)
  route = remove_steps_requiring_unavailable_assets(route)
  if route cannot preserve target objective:
    return STOP_AND_ESCALATE

  if route duplicates the immediately previous route:
    choose an alternate approved representation
    if none exists: STOP_AND_DEFER

  return route with fresh-context transfer check
```

## 8. Rescue success and mastery are separate

A rescue succeeds when the learner passes a fresh item for the same objective in a different context. This resolves the current error for the session; it does not by itself mark the target mastered.

The result is appended as evidence with:
- target ID/version, task ID, attempt ID and UTC server timestamp;
- diagnosis and confidence;
- route ID and route version;
- fresh task ID and context ID;
- response result and scoring source;
- asset IDs actually used, if any.

The spaced-retrieval scheduler remains responsible for the next due time. The mastery engine remains responsible for mastery gates. The mentor cannot directly mutate either.

## 9. Safety, accessibility and fairness

- Never shame, label, or infer intelligence, motivation, disability, or personal traits from mistakes.
- Do not penalize accent differences when intelligibility is the target; use the pronunciation rubric.
- Do not use speech recognition as sole evidence for phoneme accuracy.
- Offer text alternatives when audio is unavailable; do not claim the listening dimension is complete.
- Respect the learner's selected explanation language without translating away the English target examples.
- Do not generate unsupported cultural claims, answer keys, media URLs, or citations.
- Avoid exposing correct answers in hints or distractors before the learner's first attempt.
- Keep feedback concise, specific, and actionable.

## 10. Acceptance criteria

- [ ] Same validated input and rules version produce the same route decision.
- [ ] A prerequisite failure is diagnosed before an advanced skill label.
- [ ] Audio playback failure cannot be diagnosed as learner listening failure.
- [ ] Speech-to-text alone cannot produce a pronunciation diagnosis.
- [ ] Three rescue actions trigger defer/escalate, never a fourth loop.
- [ ] Repeating the same route is prevented when an alternate approved route exists.
- [ ] Missing audio/image assets never count as evidence.
- [ ] Rescue success uses a fresh context and does not directly mark mastery.
- [ ] The scheduler alone computes due dates.
- [ ] The mastery engine alone evaluates mastery gates.
- [ ] Duplicate attempt replay is idempotent.
- [ ] Low-confidence evidence triggers neutral clarification, not a confident diagnosis.

## 11. Non-goals

This document does not implement an AI chat interface, select an LLM provider, store recordings, create learner profiles, alter API/database schemas, change current mentor rules, or approve any generated content for publication.

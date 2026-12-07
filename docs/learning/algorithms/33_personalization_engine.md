# Algorithm 33 — Personalization Engine

**Status:** Specification draft · **Version:** 1.0

## Purpose
Select an appropriate mix of exercise types, session length, challenge level, supporting skills and review timing for an individual learner while preserving learner agency and curriculum order.

## Inputs
Current curriculum stage and prerequisites; validated mastery evidence and confidence; recent errors by skill/objective; due reviews; declared goals and available session time; accessibility and language preferences; fatigue/skip signals voluntarily supplied; content availability and quality status.

## Procedure
1. Apply hard curriculum prerequisites and safety/accessibility constraints.
2. Identify the highest-value learning objectives from due reviews, weak-but-supported skills and the current path.
3. Choose a session duration within the learner's selected time budget; never extend it to maximize engagement.
4. Select activity formats that fit the objective and avoid repeating the same format excessively.
5. Set difficulty using calibrated evidence and confidence; use a diagnostic item when evidence is insufficient.
6. Include a balanced mix of new learning, retrieval, transfer and feedback.
7. Explain the plan and allow the learner to shorten, pause or choose an equivalent accessible activity.
8. Record the plan version and evidence used so the choice can be audited.

## Output
A versioned session plan containing objective IDs, activity IDs, skill coverage, estimated duration band, difficulty band, review actions, rationale codes and fallback options.

## Guardrails
Do not infer sensitive traits, diagnose conditions, or use private social messages. A single wrong answer must not permanently lower a learner's level. Personalization cannot skip required curriculum prerequisites or silently change the 90-day map.

## Metrics
Objective attainment, transfer success, learner-rated fit, activity variety, session completion without pressure, and calibration error.

## Acceptance tests
- Same inputs and policy version yield the same plan.
- Insufficient evidence triggers a diagnostic, not arbitrary difficulty.
- Learner time limit is respected.
- Accessibility preferences are honored.
- Personalization cannot bypass prerequisites or rewrite the official curriculum.

# Algorithm 35 — Conversation Practice Engine

**Status:** Specification draft · **Version:** 1.0

## Purpose
Generate level-appropriate conversation practice that measures comprehension, relevance and communicative response rather than memorized scripts alone.

## Inputs
CEFR stage; target communicative function; known vocabulary and grammar prerequisites; scenario metadata; learner language preference; turn history within the practice session; rubric version; accessibility and modality options.

## Procedure
1. Select a familiar, safe scenario aligned to the learner's level and objective.
2. Define the communicative intent and acceptable response range before presenting the prompt.
3. Present one clear turn at a time; control vocabulary and grammatical complexity.
4. Interpret the learner's response for meaning, task completion, intelligibility and target-form evidence.
5. Ask a clarification or follow-up only when it advances the scenario or tests a defined skill.
6. Distinguish a valid alternative answer from an error; do not require exact wording.
7. Give concise corrective feedback with one priority improvement and a chance to retry.
8. End with a rubric-based summary and suggested transfer scenario.

## Output
Conversation session, scenario ID, turn-level evidence, rubric scores by dimension, confidence, feedback and next-practice suggestion.

## Guardrails
Do not score accent identity or penalize legitimate dialect variation. Never expose learner audio/transcripts publicly by default. Avoid unsafe role-play and personal-data requests. Human review is required for high-impact certification use.

## Metrics
Intent completion, comprehension accuracy, response relevance, retry improvement, rubric agreement and learner comfort.

## Acceptance tests
- Semantically valid paraphrases receive credit.
- An unclear response can trigger clarification rather than automatic failure.
- Scores cite rubric evidence.
- Scenario difficulty respects prerequisites.
- Audio/transcript retention follows explicit privacy policy.

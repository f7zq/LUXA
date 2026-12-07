# Algorithm 39 — Reading Comprehension

**Status:** Specification draft · **Version:** 1.0

## Purpose
Measure understanding of explicit information, inference, reference, structure and author purpose with texts appropriate to the learner's stage.

## Inputs
Text ID/version; level and topic; lexical/grammar prerequisites; target comprehension construct; question bank metadata; reading mode; learner responses and optional timing bands.

## Procedure
1. Verify text quality, rights, level and accessibility.
2. Select a construct blueprint (literal, inference, reference, sequence, main idea or purpose).
3. Ensure questions are answerable from the text and have defensible keys.
4. Avoid requiring outside cultural knowledge unless it is the explicit objective.
5. Present the text and questions with accessible navigation.
6. Score each construct separately; do not treat speed as comprehension.
7. For incorrect responses, provide evidence location and a concise explanation.
8. Use results to select a follow-up text with controlled difficulty progression.

## Output
Reading evidence by construct, item IDs, answer rationale, text version, confidence and recommended next action.

## Guardrails
No trick questions, ambiguous answer keys or inaccessible layout. Do not penalize assistive reading tools unless the assessment explicitly measures unaided reading and offers an equivalent accommodation.

## Metrics
Item discrimination, answer-key challenge rate, construct coverage, unseen-text transfer and accessibility completion.

## Acceptance tests
- Every scored answer is supported by a text span.
- Ambiguous items are removed from scoring.
- Reading speed is not substituted for comprehension.
- Text version and question version are recorded.
- Assistive technology can access the passage and questions.

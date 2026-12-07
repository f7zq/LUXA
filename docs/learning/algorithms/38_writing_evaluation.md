# Algorithm 38 — Writing Evaluation

**Status:** Specification draft · **Version:** 1.0

## Purpose
Evaluate learner writing with CEFR-aligned rubrics while distinguishing communicative success, organization, grammar, vocabulary and mechanics.

## Inputs
Writing prompt and intended genre; learner response; stage and prerequisites; rubric/version; permitted support level; target word range; language variety; plagiarism/attribution signals where relevant.

## Procedure
1. Validate prompt, response encoding and minimum evidence length.
2. Identify task completion and communicative purpose before surface errors.
3. Evaluate organization/cohesion, lexical range/appropriacy, grammatical control and mechanics as separate dimensions.
4. Quote short evidence spans for each major correction.
5. Distinguish critical meaning-blocking errors from minor errors and acceptable variants.
6. Calibrate confidence and abstain when the response is too short, ambiguous or outside supported language coverage.
7. Provide a limited set of prioritized revisions and one opportunity to rewrite.
8. Compare revisions using the same rubric version.

## Output
Dimension-level rubric bands, evidence spans, correction suggestions, confidence, prompt/rubric version and revision delta.

## Guardrails
Do not fabricate citations or claim plagiarism from similarity alone. Do not rewrite the entire response unless requested. High-impact placement/certification decisions require human review. Respect dialect and genre conventions.

## Metrics
Human-rater agreement, correction usefulness, rewrite improvement, false-positive correction rate and confidence calibration.

## Acceptance tests
- Task completion is scored separately from grammar.
- Valid variants are not flagged as errors.
- Short responses can be marked insufficient evidence.
- Each correction points to an actual span.
- Rubric versions are stable across retries.

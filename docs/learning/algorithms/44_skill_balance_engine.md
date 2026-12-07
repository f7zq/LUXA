# Algorithm 44 — Skill Balance Engine

**Status:** Specification draft · **Version:** 1.0

## Purpose
Prevent progress in vocabulary or grammar alone from being mistaken for overall proficiency when listening, speaking, reading, writing or pronunciation remain under-practiced.

## Inputs
Skill evidence and confidence; curriculum targets; recent activity distribution; learner goals; assessment rubric; due reviews; accommodations; available activity bank.

## Procedure
1. Maintain separate evidence states for each skill and relevant subskill.
2. Compute coverage and confidence—not only average scores.
3. Identify under-practiced skills separately from low-performing skills.
4. Compare the learner's evidence with stage-appropriate coverage targets.
5. Recommend a balanced next activity without blocking unrelated strengths unnecessarily.
6. Require minimum evidence coverage before reporting an overall level.
7. Prevent a strong vocabulary score from compensating for missing speaking/listening evidence.
8. Recalculate after new validated evidence and retain historical snapshots.

## Output
Skill coverage matrix, evidence sufficiency flags, imbalance reasons, recommended activity IDs and overall-level eligibility.

## Guardrails
No overall B2 claim from vocabulary-only evidence. Lack of access to a modality is not automatically failure; provide an accessible alternative and mark the evidence limitation. Do not infer disability.

## Metrics
Skill coverage parity, evidence sufficiency, transfer across skills and false overall-level claims.

## Acceptance tests
- Missing skill evidence blocks unsupported overall-level claims.
- Practice recommendations distinguish low coverage from low performance.
- Accessible alternatives preserve the target construct where possible.
- Historical skill evidence is not overwritten.
- Overall level requires the defined multi-skill rubric.

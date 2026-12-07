# Algorithm 48 — Mastery Evidence and CEFR Progression

**Status:** Specification draft · **Version:** 1.0  
**Depends on:** 04 Mastery & Weakness, 05 Assessment & Progress, 17 Calibration & Pilot, 31 Learning Analytics, 44 Skill Balance, 46 Difficulty Calibration

## Purpose
Determine whether a learner has sufficient, recent and varied evidence to claim mastery of an objective or progress within a CEFR stage. Prevent exposure, attendance or one strong skill from being mistaken for proficiency.

## Inputs
Objective and skill graph; validated assessment events; task and rubric versions; evidence provenance; attempt conditions; confidence and sample size; recency; accessibility conditions; CEFR skill descriptors and minimum coverage rules.

## Evidence classes
Separate exposure, guided practice, retrieval, productive use, transfer, delayed retention and controlled assessment. Only eligible evidence classes contribute to mastery. Passive views and unverified client completion never count as proof.

## Procedure
1. Validate event provenance, content version, rubric version and assessment conditions.
2. Reject duplicates, invalid attempts and evidence from unreviewed content.
3. Group evidence by objective, skill and construct; preserve separate dimensions.
4. Weight evidence by validity, independence, difficulty fit, recency and transfer—not by raw volume.
5. Require a minimum count and variety of evidence contexts.
6. Estimate mastery with confidence bounds; if evidence is sparse or contradictory, return INSUFFICIENT_EVIDENCE or NEEDS_MORE_EVIDENCE.
7. Mark an objective mastered only after the configured threshold and delayed/transfer evidence are met.
8. Determine stage progression only after all required skill coverage and CEFR descriptor gates pass.
9. Preserve a full decision trace and allow reassessment when new evidence arrives.

## Output
Objective mastery state, evidence references, confidence band, skill coverage, unmet gates, progression eligibility, rubric/model versions and decision timestamp.

## Guardrails
No automatic B2 claim from vocabulary-only or grammar-only performance. No hidden compensatory average that masks a weak or unmeasured skill. Certification decisions require calibrated assessments and human governance.

## Metrics
Mastery false-positive rate, delayed retention, transfer success, calibration, progression reversals and skill coverage.

## Acceptance tests
- Exposure alone never contributes to mastery.
- Insufficient evidence cannot produce a mastered state.
- Contradictory evidence lowers confidence and requests more evidence.
- Overall CEFR progression requires all mandatory skills.
- Every decision is reproducible from immutable evidence and versions.

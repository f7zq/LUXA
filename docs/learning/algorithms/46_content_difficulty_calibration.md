# Algorithm 46 — Content Difficulty Calibration

**Status:** Specification draft · **Version:** 1.0

## Purpose
Calibrate the difficulty of vocabulary, questions, stories and activities using expert-reviewed metadata and learner response evidence without letting noisy performance redefine CEFR levels.

## Inputs
Content ID/version; expert CEFR estimate; lexical/grammar features; task construct; pilot response data; sample size; item discrimination/difficulty estimates; subgroup fairness diagnostics; accessibility conditions.

## Procedure
1. Confirm content and answer-key quality before statistical calibration.
2. Separate expert CEFR judgement from empirical item difficulty.
3. Collect pilot evidence with known learner stage and assessment conditions.
4. Estimate item difficulty and discrimination only when sample-size and fit thresholds are met.
5. Inspect differential performance across supported language/device/accessibility conditions.
6. Flag ambiguous or biased items for editorial review; do not auto-rewrite CEFR metadata.
7. Version calibrated difficulty bands and record uncertainty.
8. Recalibrate after substantive content changes or drift.

## Output
Content calibration record with expert level, empirical difficulty band, confidence, sample size, model version, fairness review and release status.

## Guardrails
No automatic CEFR reassignment from a small sample. Do not equate difficult wording with educational value. Remove defective items rather than compensating with scoring adjustments. High-stakes assessments require qualified review.

## Metrics
Calibration error, item fit, subgroup fairness, challenge rate, content revision rate and drift.

## Acceptance tests
- Small samples remain provisional.
- Defective answer keys block calibration.
- Expert CEFR metadata is preserved separately.
- Material content edits invalidate the prior calibration.
- Unfair item behavior triggers review.

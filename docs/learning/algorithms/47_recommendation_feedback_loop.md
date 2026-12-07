# Algorithm 47 — Recommendation Feedback Loop

**Status:** Specification draft · **Version:** 1.0

## Purpose
Improve recommendation relevance using explicit, interpretable feedback while preventing feedback loops that narrow discovery, amplify popularity or confuse clicks with learning success.

## Inputs
Recommendation impression and reason code; domain; open/save/start/complete/dismiss/report events; optional user rating; candidate quality; exposure history; model and policy version; consent/retention settings.

## Procedure
1. Record each event with an idempotent event ID and recommendation version.
2. Distinguish passive impression, click, meaningful use, completion, dismissal and report.
3. Give explicit user feedback more weight than inferred behavior.
4. Update only the relevant recommendation domain and feature family.
5. Apply exposure caps and diversity constraints to prevent popularity lock-in.
6. Treat completion as evidence of engagement, not mastery unless the learning assessment independently validates it.
7. Use controlled exploration and holdout evaluation to detect feedback-loop drift.
8. Monitor negative outcomes, language/level coverage and creator exposure inequality.
9. Roll back model versions when safety, fairness or quality thresholds regress.

## Output
Versioned feedback event stream, aggregate domain signals, model-update proposal, evaluation report and rollback reference.

## Guardrails
No private-message mining, sensitive-trait inference or public disclosure of learner needs. Reports route to moderation and are not merely negative preference signals. No automatic self-training on unreviewed UGC.

## Metrics
Recommendation usefulness, completion quality, dismissal/report rates, diversity, exposure concentration, cold-start coverage and offline/online evaluation agreement.

## Acceptance tests
- Duplicate events are counted once.
- Clicks alone do not mark learning success.
- Dismissals reduce repeat exposure.
- Reports trigger moderation routing.
- New model must pass safety/diversity evaluation before rollout.

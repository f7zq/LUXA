# LUXA — Executable Assessment Engine

**Status:** Pure reference implementation; runtime integration pending  
**Date:** 2026-12-07

## Implemented modules

- `assembleAssessment({request,candidates})`: strict hard filters, coverage-first selection, due/weak target relevance, exposure recency, exposure count, context novelty, deterministic seeded tie-break, and learner-safe item projection with answer keys removed.
- `scoreObjectiveResponse({item,response})`: approved key-only scoring for single-choice, true/false, and explicitly normalized short answers. No implicit partial credit. Technical failures are unscorable, not incorrect.
- `evaluateProductionScore(...)`: versioned-rubric boundary and 0–4 dimension score validation; low confidence or dispute routes to human review.
- `aggregateAssessmentScores(...)`: dimension-to-skill aggregation, required-skill completeness, overall threshold and core-skill floor. Does not award mastery or official certification.
- `resolveSubmissionIdempotency(...)`: returns an existing result for a duplicate submission ID rather than generating another score event.

## Request and item contracts

The caller supplies a frozen assessment request (assessment ID, level, target IDs, required dimensions, requested count, policy version, seed, locale and accessibility requirements) and candidate item records. Candidate records must explicitly identify approval/review status, version, target mapping, dimension, task type, context, required assets, answer-key/rubric validity, and exposure metadata. These are reference fields, not a claim about the current production content schema.

## Selection and scoring safety

Hard filters are applied before ranking and are never relaxed to fill a test. Missing coverage returns `insufficient-item-pool`. Answer keys and accepted-answer sets are stripped from the learner-facing selection output. Objective scoring is deterministic and uses only the supplied approved key. Production assessment requires a separate trusted rubric scorer; low confidence cannot be silently passed.

## Boundaries

The engine has no learner database, API, clock, random source, or frontend dependency. The caller must authenticate the learner, load authoritative item keys and exposure records server-side, freeze the assessment version, and persist submissions transactionally. This work does not implement proctoring, AI grading, item generation, production APIs, database changes, or official CEFR certification.

## Tests

Run `node --test content/tools/assessment-engine.test.mjs`. Twenty tests cover selection filters, coverage, deterministic order, retests, answer-key secrecy, objective scoring, production review routing, skill aggregation, and submission idempotency.

# Specification Quality Standard

**Purpose:** Define when an algorithm document is detailed enough to hand to an implementation engineer.

## Required sections
Every algorithm specification must include:
1. Status and scope boundary.
2. Goal and explicit non-goals.
3. Actors, trust boundaries, and authorization.
4. Typed inputs, outputs, and versioning.
5. State machine and allowed transitions.
6. Deterministic processing steps or pseudocode.
7. Idempotency, concurrency, ordering, and pagination behavior where relevant.
8. Privacy, consent, retention, and deletion behavior.
9. Security and abuse cases.
10. Failure modes, retries, fallback, and recovery.
11. Events emitted/consumed and schema compatibility.
12. Metrics with precise numerator/denominator where applicable.
13. Acceptance tests including negative and adversarial cases.
14. Dependencies and implementation gate.
15. Open questions and decisions requiring product/legal/educator review.

## Contract quality
- IDs and timestamps have explicit semantics.
- Nullability, limits, enum values, and error codes are defined.
- Client-controlled fields are identified and never trusted for authoritative state.
- Mutations specify idempotency behavior.
- Pagination cursors are opaque and bound to the caller/filter context.
- Breaking changes require versioning and compatibility plan.

## Test quality
Each requirement maps to one or more tests. Include authorization matrix, duplicate/retry, concurrent requests, stale state, deletion/revocation, malformed input, service outage, and accessibility/privacy cases. A checklist without executable evidence is a test plan, not a passing test.

## Calibration and evidence
Thresholds, weights, ranking formulas, mastery rules, and model confidence cutoffs remain provisional until piloted and calibrated. Documents must label proposals as such. Avoid fabricated precision and unsupported claims.

## Review gates
- Engineering: architecture, data integrity, reliability.
- Security/privacy: authorization, minimization, retention, threat model.
- Education: curriculum validity, skill evidence, rubric.
- Safety/moderation: user protection, appeals, age-appropriate design.
- Accessibility/localization: usable alternatives and correct RTL/LTR behavior.

## Completion labels
- **Draft:** written but not reviewed against implementation.
- **Reviewed:** named reviewers completed documented review.
- **Ready for implementation:** contracts, tests, dependencies, and gates are approved.
- **Implemented:** code exists on a stated commit.
- **Verified:** reproducible tests/evidence pass on a stated environment.
Never use “complete” to blur these states.

# 31 — Learning Analytics & Experimentation

**Status:** Specification draft. Analytics supports learning quality and reliability, not surveillance.

## Separate measurement domains
1. Learning outcomes: item retention, transfer, skill evidence, error reduction, assessment reliability, progression by skill.
2. Product experience: discoverability, completion friction, accessibility, latency, crashes, opt-in feature usage.
3. Social health: meaningful participation, safety reports, unwanted contact, community quality.
Do not collapse these into one engagement score or equate time-on-site with learning.

## Event contract
Every event has event ID, event name, schema version, occurred/received timestamps, pseudonymous actor key, session/request correlation ID, source surface, consent/purpose flags, and minimal typed properties. Learning events additionally reference content ID/revision, activity type, skill, attempt ID, outcome category, assistance level, and algorithm version. Never include raw message text, audio bytes, passwords, tokens, or unnecessary personal data.

## Collection and validation
Validate schema and allowed property sets at ingestion. Reject unknown versions or quarantine them; do not silently coerce invalid values. Enforce size limits, timestamp bounds, actor authorization, deduplication by event ID, and server-side event generation for authoritative outcomes. Client events are telemetry, not proof of completion or score.

## Privacy
Use pseudonymous identifiers in analytics stores; keep identity mapping in a separately controlled service. Minimize granularity, restrict access by role and purpose, apply retention/deletion policy, and honor consent/opt-out where applicable. Do not collect sensitive traits for ranking or experimentation. Aggregate small cohorts to reduce re-identification risk; suppress low-count slices.

## Metric definitions
- Review success = correct unaided due reviews / eligible due review attempts.
- Transfer success = correct performance on fresh-context items / eligible fresh-context attempts.
- Skill evidence coverage = core skills with valid recent evidence / required core skills.
- Recovery rate = learners returning to eligible learning state after catch-up / learners entering catch-up.
- Activity completion = server-validated required components completed / required components assigned.
Publish numerator, denominator, exclusions, time window, cohort, and version with every metric. Missing evidence is unknown, not failure.

## Experiment lifecycle
Register hypothesis, primary metric, guardrails, target population, eligibility, exposure event, allocation unit, duration, stopping rule, analysis plan, and owner before launch. Randomize at a stable unit (usually account) to avoid cross-device contamination. Persist assignment and exposure separately; analyze intention-to-treat. Exclude users who opted out or are in safety-critical flows.

## Guardrails
Monitor learning outcomes, accessibility, error rates, latency, moderation reports, unwanted notifications, privacy incidents, and subgroup harm. A variant cannot win on clicks if it worsens learning or safety. Never withhold essential learning content, safety controls, or accessibility support.

## Sample size and inference
Estimate sample size from baseline rate/variance, minimum detectable effect, alpha, power, allocation ratio, and expected attrition before starting. Use predeclared analysis; avoid repeatedly checking ordinary p-values and stopping when a result looks favorable. If sequential methods are used, document a valid sequential design. Report uncertainty intervals and practical effect size, not only statistical significance. Account for novelty effects and multiple comparisons.

## Bias and data quality
Check missingness, bot/abuse traffic, device/network differences, language proficiency mix, selection bias, and differential attrition. Do not infer causal effects from observational correlations. Do not use experiment results to label individual learners.

## Pseudocode
Register experiment → validate eligibility/consent → assign stable variant → record assignment → record actual exposure → collect events → deduplicate/validate → compute predeclared metrics → run guardrail checks → analyze with declared method → document decision and limitations.

## Failure modes
If assignment service fails, serve control/default experience. If event ingestion fails, queue bounded retries with stable IDs; never block learning. Missing exposure means user is not counted as exposed. Backfills preserve original event time and record provenance. Late events update aggregates idempotently.

## Tests
Schema rejects unknown fields; duplicate event ingested once; opt-out honored; assignment stable across sessions; exposure distinct from assignment; no cross-user leakage; low-count cohorts suppressed; late backfill deterministic; control fallback safe; guardrail breach halts/flags experiment; raw content absent from analytics export.

## Dependencies
Event contracts, identity/consent, learning runtime, moderation, observability, feature flags, privacy/retention policy.

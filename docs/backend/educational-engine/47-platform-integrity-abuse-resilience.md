# 47 — Platform Integrity, Abuse Detection & Resilience

**Status:** Specification draft. Complements algorithm 23 integrity controls and algorithm 30 moderation; it does not replace human safety review.

## Threat domains
Credential abuse, account enumeration, spam automation, scraping, fake engagement, referral/reward farming, API abuse, replay, resource exhaustion, malicious uploads, coordinated manipulation, and service degradation.

## Signal policy
Use minimal, purpose-limited signals: request velocity, repeated failed actions, idempotency collisions, impossible state transitions, verified abuse reports, and server-side integrity violations. Avoid invasive fingerprinting, hidden surveillance, or sensitive-trait inference. A single weak signal triggers friction or review, not automatic permanent punishment.

## Risk response ladder
Allow → rate-limit → step-up verification → temporary feature restriction → queue for human review → proportionate enforcement. Each action has a reason code, expiry/reassessment policy, appeal route where consequential, and audit record. Never expose internal detection thresholds to ordinary clients.

## Abuse-resistant APIs
Require authentication/authorization per object; validate schemas and sizes; enforce per-account and per-resource quotas; use idempotency keys for mutations; bound pagination and query cost; reject replayed/stale tokens; protect webhooks with signature verification and replay windows. Rate limits must account for legitimate shared networks and accessibility needs.

## Resilience
Use timeouts, bounded retries with jitter, circuit breakers, queue backpressure, dead-letter review, and graceful degradation. Fail closed for authorization, privacy, reward issuance, and assessment finalization; fail open only for explicitly noncritical presentation features with safe cached data. Never serve stale private data after permission revocation.

## Incident handling
Define severity, on-call ownership, evidence preservation, containment, user communication, recovery, and post-incident review. Keep secrets out of logs. Audit access to sensitive evidence. Reconcile asynchronous side effects after recovery.

## Tests
Enumeration prevented; rate limits do not bypass object authorization; replay rejected; shared-network false positives handled; authorization outage fails closed; public feed degrades safely; reward worker retry does not double-award; private cache revoked; incident audit trail complete.

## Dependencies
Identity, API gateway, rate limits, algorithm 23, moderation 30, rewards 43, media pipeline 40, observability, incident response.

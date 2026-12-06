# LUXA Social & Learning Event Contracts

**Status:** Draft contract for future implementation.

## Envelope
Illustrative envelope fields:
- event_id: UUID
- event_name: stable domain.entity.action name
- schema_version: positive integer
- occurred_at and received_at: UTC timestamps
- actor_id: authorized or pseudonymous actor key; nullable for system events
- subject_type and subject_id: opaque entity reference
- request_id: correlation identifier
- source: api, worker, or client_telemetry
- purpose: explicit processing purpose list
- data: minimal typed payload

## Event naming
Use lowercase domain.entity.action: feed.post_impressed, message.created, game.result_finalized, learning.review_submitted, moderation.report_created. Names are immutable; breaking changes require a new schema version.

## Required invariants
- Globally unique event ID; consumers are idempotent.
- Server time is authoritative for persisted outcomes.
- Event source and actor authorization are validated.
- Event payload contains minimum required fields only.
- No secrets, tokens, raw private message text, voice recordings, or unnecessary personal data.
- Consumers tolerate duplicate and out-of-order delivery.
- Sensitive events have explicit purpose, retention, and access policy.

## Domain payloads
- Feed: post ID/revision, viewer pseudonymous key, surface, rank version, reason code, qualified impression flag.
- Messaging: conversation ID, message ID, sequence, sender ID, recipient scope; content is not copied into analytics events.
- Games: match ID, rules version, round ID, server-validated result ID, score ledger reference.
- Learning: learner key, activity ID/revision, skill, attempt ID, outcome class, assistance level, algorithm version.
- Moderation: report ID, target type/ID, category, severity band, workflow state; evidence remains in protected storage.
- Search: query category/length bucket, result-count bucket, index/ranker version; raw query omitted by default.

## Delivery semantics
Use at-least-once delivery with consumer-side idempotency. Exactly-once delivery is not assumed. Transactional outbox is preferred for events emitted from database transactions. A consumer records event ID and processing outcome atomically with its side effect where possible.

## Schema evolution
Add optional fields compatibly. Do not change meaning or type in place. Breaking changes require a new major schema version. Maintain contract fixtures and compatibility tests.

## Privacy and retention
Classify event families by purpose and retention. Provide deletion propagation for user-linked events where required. Restrict raw event access; publish only aggregates to broad analytics audiences.

## Required tests
Duplicate event; out-of-order event; unknown schema; unauthorized actor; missing required field; oversized payload; retention expiry; deletion propagation; consumer retry; event replay; private data scan.

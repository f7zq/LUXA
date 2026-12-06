# 33 — Identity, Profile & Account State

**Status:** Specification draft. Authentication provider remains the identity authority; this algorithm governs application profile state only.

## Purpose and boundaries
Resolve a signed-in principal to the minimum application profile needed by a request. Separate authentication identity, public profile, private account settings, moderation state, and learning profile. A profile is not proof of legal identity or age unless a separately approved verification process exists.

## Inputs and outputs
Inputs: authenticated subject, requested operation, profile version, account lifecycle state, visibility settings, role grants, suspension/restriction state. Output: authorized profile projection, capability set, profile version, and reason-coded denial where applicable. Never return the raw auth record or private fields by default.

## Lifecycle
Account states: pending_setup, active, restricted, suspended, deletion_pending, deleted. State transitions are server-authorized and audited. Deletion is a workflow with a defined grace/retention policy, not a client-side row deletion. Suspended/deletion-pending accounts retain only the access needed for notice, appeal, export, or deletion flows.

## Profile projections
Build separate projections: public card, connection-only view, self view, moderator view. Each field has an explicit visibility class. The caller must not choose arbitrary columns or request a moderator projection. Avoid exposing email, phone, exact birth date, private learning history, or internal risk flags.

## Update algorithm
Validate field allowlist and length/format constraints → check field-specific permission → normalize locale/timezone → enforce uniqueness where required → apply moderation restrictions → write with optimistic version check → emit profile.updated event → return safe projection. Reject stale updates rather than silently overwriting newer edits.

## Privacy and safety
Support profile discoverability opt-out, block-aware visibility, export and deletion requests, and field-level privacy. Never infer sensitive identity traits from name, photo, language, or activity. Public profile counters must not reveal hidden/private objects.

## Failure behavior
Missing auth or profile state fails closed for private operations. Profile read outage may return a minimal cached public projection only if its visibility version is current; otherwise return unavailable. Do not cache private projections across users.

## Tests and acceptance
Cross-user private field access denied; suspended account capabilities restricted; stale profile version rejected; unknown field rejected; block hides configured profile surfaces; deletion workflow preserves required audit/legal state only; cache cannot cross principals; moderator-only fields never appear in public DTO.

## Dependencies
Identity provider, account lifecycle, privacy settings, moderation, event contracts, audit trail, notification preferences.

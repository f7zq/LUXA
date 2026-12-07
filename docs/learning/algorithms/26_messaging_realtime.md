# Algorithm 26 — Messaging and Realtime Delivery

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent product/learning-engine contract  
**Depends on:** 13 Content Quality Gate, 18 Accessibility, 23 Integrity & Anti-Cheat, 30 Moderation

## 1. Purpose
Define reliable, privacy-preserving messaging and realtime event delivery for peer practice, study groups and ordinary social conversation. Delivery semantics must be explicit and resilient to retries, reconnects and duplicate events.

## 2. Message lifecycle
`DRAFT → SUBMITTED → VALIDATED → ACCEPTED → QUEUED → DELIVERED → READ`
Alternative terminal states: REJECTED, RETRACTED (where policy permits), EXPIRED, QUARANTINED. “Delivered” means accepted by the recipient delivery channel; “read” means a client acknowledged display, not proof the recipient understood it.

## 3. Inputs
Authenticated sender and device; conversation membership and permissions; recipient state; message payload and attachment references; client-generated idempotency key; timestamp; rate-limit state; safety signals; retention policy.

## 4. Validation and delivery
1. Authenticate sender and validate current membership/role.
2. Enforce block, mute, age/guardian, club and conversation restrictions.
3. Validate payload size, encoding, attachment ownership, media signatures and quotas.
4. Apply per-user, per-conversation and per-device rate limits.
5. Run required abuse checks; uncertain high-risk payloads are held for review, not silently delivered.
6. Persist accepted message with a unique idempotency key.
7. Publish an event through an outbox so database commit and event publication cannot diverge.
8. Deliver at-least-once; clients deduplicate by immutable event ID and sequence.
9. On reconnect, request events after the last acknowledged sequence.
10. Emit delivery/read receipts only where allowed by privacy settings.

## 5. Ordering and consistency
Guarantee monotonic sequence order within a conversation, not global order across all conversations. Retries must not create duplicate messages. Realtime events are hints; persisted conversation state is authoritative.

## 6. Peer-practice controls
For structured practice, attach optional activity_id, language, skill and session expiry. Do not expose assessment answers or private mastery estimates to peers. Learners can leave, block, report or disable invitations without losing unrelated progress.

## 7. Failure handling
- Queue outage: persist accepted message and retry through outbox.
- Duplicate submission: return the original message by idempotency key.
- Stale membership: reject and require refresh.
- Recipient offline: retain according to policy and deliver on reconnect.
- Malformed event: quarantine and alert; do not crash the conversation stream.

## 8. Security and privacy
Use least-privilege access, encrypted transport and approved at-rest protection. Never put message bodies, tokens or private learning profiles in push payloads or logs. Respect retention/deletion policy and legal holds. Do not train personalization from private messages by default.

## 9. Metrics
Acceptance-to-delivery latency, duplicate rate, reconnect recovery, failed authorization attempts, abuse reports, outbox age and delivery failure rate.

## 10. Acceptance tests
- Replayed idempotency key produces one message.
- Events arrive in monotonic conversation order.
- Unauthorized users cannot subscribe or fetch history.
- Block/mute and membership revocation take effect on the next authorization check.
- Reconnect replays missing events without duplication.
- Push payloads contain no message body or sensitive learning data.

# 34 — Social Graph & Relationship Lifecycle

**Status:** Specification draft.

## Relationship types
Follow, connection request/accepted connection, close-friend/list membership (if product-approved), mute, block, and pending invitation are distinct edge types. Do not overload a single friendship boolean to represent all states.

## State model
Connection request: pending, accepted, declined, cancelled, expired. Follow: active or removed. Block: active or removed by the blocker. Mute: active or removed. Every transition records actor, target, time, source, and policy version.

## Command processing
Authenticate actor → validate target and self-action rules → apply rate limits → check account and age/safety restrictions → enforce block precedence → validate transition → write edge transactionally with idempotency key → emit relationship event → enqueue notification if allowed. Duplicate commands return the existing outcome.

## Block precedence
A block must override follow, suggestions, messaging, tagging, invitations, and relevant visibility surfaces. Define product policy for existing shared communities and group conversations; do not silently expose the blocker or reveal private membership. Blocking is not undone by unfollowing or cache expiry.

## Graph reads
Return only edges the caller is allowed to know. Use bounded pagination and opaque cursors. Counts must not leak hidden relationships. Discovery algorithms consume a privacy-filtered graph projection, never raw unrestricted edges.

## Consistency and concurrency
Use unique constraints for one active edge per actor/target/type. Concurrent accept/decline or follow/unfollow requests must resolve deterministically using row/version checks. Emit events through an outbox so notifications cannot precede durable state.

## Tests
Block prevents message and suggestion; self-follow rejected; duplicate request idempotent; stale accept rejected; private follower list hidden; concurrent edge writes do not duplicate; unblock does not auto-follow; blocked group interactions follow the published policy.

## Dependencies
Identity/profile, messaging, discovery, feed eligibility, notification preferences, community membership, moderation, event contracts.

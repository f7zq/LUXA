# Algorithm 27 — Notification Prioritization and Delivery

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent product/learning-engine contract  
**Depends on:** 18 Accessibility, 23 Integrity & Anti-Cheat, 26 Messaging & Realtime, 30 Moderation

## 1. Purpose
Deliver timely, useful notifications without creating pressure, spam or learning anxiety. Separate event generation, eligibility, priority, batching and channel delivery.

## 2. Event classes
Safety/security; direct communication; explicit social interactions; group/community activity; learning reminders; due reviews; achievements; product announcements. Safety/security events have policy-defined priority and cannot be demoted by engagement optimization.

## 3. Inputs
Event ID/type/created_at; actor and target; recipient preferences; quiet hours and timezone; channel permissions; relationship and conversation state; urgency/expiry; deduplication key; rate-limit and delivery history.

## 4. Eligibility
Reject events for deleted/blocked actors, inaccessible resources, revoked membership, disabled channels, expired events or duplicate idempotency keys. Respect user notification preferences, quiet hours, age-specific restrictions and legal requirements. Essential security notices follow a separate narrowly defined policy.

## 5. Priority and batching
1. Assign policy class, not a learned score alone.
2. Apply urgency floor/ceiling by event type.
3. Group repetitive low-priority events into digests.
4. Collapse duplicate reactions and repeated group events.
5. Apply per-category and global frequency caps.
6. Schedule non-urgent reminders in the user's local timezone.
7. Re-evaluate queued events before dispatch so stale or revoked events are dropped.
8. Provide clear controls to pause, mute or tune categories.

Do not use guilt, streak-loss threats or false scarcity to increase opens. Learning reminders must be opt-in or clearly configurable.

## 6. Delivery contract
Persist notification record before dispatch. Use idempotent delivery jobs and retry with bounded exponential backoff. Channel outcomes: SENT, DELIVERED (if supported), FAILED, SUPPRESSED, EXPIRED. A push-provider acceptance is not equivalent to a device display.

## 7. Output
Notification ID, category, concise safe payload, deep-link target validated for recipient access, scheduled_at, expiry_at and delivery state. Push payloads must not include private message content or learning weakness data.

## 8. Metrics
Useful-open rate, mute/unsubscribe rate, notification volume per user, delayed/expired rate, duplicate rate, security-notice delivery and user satisfaction. Optimize usefulness and low annoyance, not opens alone.

## 9. Acceptance tests
- Quiet hours defer non-urgent reminders.
- Security events follow the separate essential-notice policy.
- Duplicate events collapse by idempotency key.
- Revoked/private targets are never linked.
- Digest grouping preserves actor/event attribution.
- Disabling a category suppresses future non-essential events.

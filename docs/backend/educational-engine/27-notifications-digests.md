# 27 — Notifications & Learning Digests

**Status:** Specification draft.

## Event families
Social interactions, replies/mentions, follows/friendships, messages, community events, learning reviews, daily missions, challenge outcomes, achievements, and security/account events.

## Pipeline
Receive event → validate schema and source authorization → resolve recipients → apply recipient visibility and block rules → apply preferences/consent → deduplicate → group/aggregate → schedule by priority and timezone → deliver through enabled channel → record provider outcome.

## Channels
In-app inbox; push; email only when opted in and verified; daily/weekly digest. Each channel has independent consent and unsubscribe controls. Security-critical account alerts follow a separately documented policy and must not be silently suppressed by marketing preferences.

## Deduplication and aggregation
Use deterministic notification key (recipient, event family, source entity, aggregation window). Retries reuse the same key. Group repeated low-priority reactions; do not aggregate urgent safety/security notices. Notification content is a minimal preview, not a copy of private message bodies.

## Quiet hours and timing
Store timezone as an IANA identifier and calculate quiet windows server-side. If timezone is missing, use a conservative default and let the user set it. Do not infer timezone from sensitive location. Avoid stale reminders after the underlying task is complete.

## Learning digests
Include due reviews, overdue required tasks, weekly skill evidence, and completed milestones. Do not present engagement metrics as proficiency. Provide controls to pause, reduce, or disable non-essential digests.

## Delivery model
Use an outbox with retryable provider adapters. Record attempt status, provider message ID, timestamps, and error class; never store provider secrets in event payloads. Provider outage must not lose in-app notifications.

## Tests
Preference off blocks channel; email unsubscribe honored; quiet hours honored across DST; duplicate events create one notification; private message preview hidden by default; completed task not reminded; urgent security alert uses approved policy; provider failure retries without duplication; digest timezone correct; user can disable digest.

## Dependencies
Event contracts, user preferences, identity, messaging, learning progress, provider adapters, observability.

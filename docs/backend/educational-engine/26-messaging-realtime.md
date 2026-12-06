# 26 — Messaging & Realtime

**Status:** Specification draft; not an implementation claim.

## Domain model
Conversation, participant, message, attachment, delivery receipt, read receipt, membership event, moderation/safety event. Conversation types: direct, group, community channel, and system-generated conversation where explicitly supported.

## Message lifecycle
draft → submitted → validated → persisted → delivered → read. Side/terminal states include rejected, failed, edited, deleted, and expired. Persist before broadcasting. Server assigns canonical sequence and timestamp; client timestamps are display hints only.

## Write contract
Require authenticated sender, active membership, conversation permission, valid message type, size limits, attachment authorization, block policy, and rate limits. Require a client-generated idempotency key scoped to sender and conversation. Repeating the same key returns the original result; reusing it with a different payload is rejected.

## Ordering and delivery
Assign monotonically increasing per-conversation sequence numbers transactionally. Broadcast only after durable persistence. Delivery/read receipts are separate from message creation. A disconnected client requests messages after its last acknowledged sequence. Typing/presence events are ephemeral, not durable messages.

## Attachments
Use private storage, short-lived authorized reads, MIME sniffing, size limits, malware scanning where supported, metadata stripping for images where appropriate, and orphan cleanup. A storage object URL is never authorization. Avoid public buckets for private messages.

## Events
message.created, message.edited, message.deleted, message.delivered, message.read, conversation.member_added, conversation.member_removed, conversation.updated, typing.started, typing.stopped, presence.changed. Events carry IDs, sequence/version, actor, timestamps, and minimal metadata; private content is never broadcast to unauthorized subscribers.

## Privacy and safety
Re-authorize subscription and every fetch/write. Do not log message bodies or attachment URLs in routine telemetry. Define retention, export, deletion, reporting, and legal-hold policy before production. Do not claim end-to-end encryption without reviewed design and implementation.

## Failure handling
If broadcast fails after persistence, an outbox/retry worker republishes by event ID. Client reconnect uses sequence sync. Duplicate event delivery is expected; consumers deduplicate by event ID/version. Stale authorization invalidates the subscription.

## Tests
Non-member cannot read/send; removed member loses access; blocked direct messaging follows policy; duplicate send creates one message; concurrent sends receive unique ordered sequence; failed broadcast is recovered; stale subscription is rejected; private attachment cannot be fetched by unrelated user; read receipts do not expose hidden presence; deleted message follows retention policy.

## Dependencies
Auth, relationship/block policy, storage, moderation, notification preferences, event contracts, realtime gateway, audit logging.

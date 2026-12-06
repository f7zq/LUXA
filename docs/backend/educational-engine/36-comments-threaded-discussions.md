# 36 — Comments & Threaded Discussions

**Status:** Specification draft.

## Data model
Comment belongs to one target entity and optional parent comment. Store stable ID, parent/root ID, depth, author, revision, moderation state, visibility, created/updated timestamps, and deletion tombstone. Enforce one target per comment and bounded thread depth.

## Write algorithm
Authenticate → authorize target visibility and comment capability → check blocks/mutes and target state → validate body and allowed attachments → enforce length/rate limits → validate parent belongs to same target and is replyable → persist idempotently → emit comment.created → update derived counters asynchronously. Client counters and author fields are never trusted.

## Thread reads
Return root comments with bounded child pages; use stable cursor ordering. Re-authorize every page and each parent/child. Deleted parents may remain as tombstones where needed to preserve thread structure, without exposing removed content. Moderation-hidden comments must not leak through reply counts or previews.

## Edit/delete
Only the author or authorized moderator may edit/remove. Edits create revisions; material edits can trigger re-moderation. Author deletion should preserve a minimal tombstone and required audit evidence under the retention policy. Moderator removal carries a reason code and appeal path where applicable.

## Ranking
Default ordering should be transparent and user-controllable (e.g. newest / relevant). Do not use outrage or reply volume as a quality proxy. Apply diversity and safety constraints after candidate ranking.

## Tests
Cross-post parent rejected; unauthorized target denied; duplicate submit once; hidden comment absent from previews/counts; depth cap enforced; stale cursor safe; author cannot edit another's comment; deleted parent thread remains navigable without leaking text.

## Dependencies
Posts, identity, social graph/block policy, moderation, feed, notifications, event contracts.

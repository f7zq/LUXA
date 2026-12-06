# 35 — Post Composition & Publishing Lifecycle

**Status:** Specification draft.

## Post types
Text, image set, video, poll-backed post, learning prompt, shared approved learning resource, and event announcement. Type-specific payloads are validated against a versioned schema. A post is not an official lesson merely because it contains educational text.

## Lifecycle
draft → scheduled (optional) → submitted → validation → published → edited/revisioned → hidden/removed/expired. Failed validation returns a reason-coded state. Scheduled publishing rechecks authorization, account status, media readiness, and moderation at publish time.

## Create/update algorithm
Validate principal and author capability → validate payload schema → validate visibility and audience → verify media ownership/readiness → apply rate/abuse limits → run policy checks → persist post and revision atomically → enqueue moderation/index/feed events → return canonical post projection. Client-provided author ID, counters, ranking score, and moderation state are ignored.

## Editing and deletion
Keep revision history for audit and learner references. Editing a published post creates a new revision; policy-sensitive edits may require re-review or temporarily restrict distribution. Deletion tombstones the post and propagates to feed, search, caches, and notifications. Define retention for reports and legal holds separately.

## Audience and visibility
Support public, followers/connections, community, and private/self audiences only when the corresponding authorization model exists. Audience changes require re-evaluation of existing shares, cached copies, and previews. Never treat an opaque post ID as authorization.

## Tests
Forged author rejected; scheduled post rechecks permissions; private audience cannot be widened by client; media from another user rejected; revision retains old content reference; delete propagates; retry does not duplicate post; quarantined media blocks publication.

## Dependencies
Identity, social graph, media pipeline, moderation, feed ranking, search, notification, event contracts.

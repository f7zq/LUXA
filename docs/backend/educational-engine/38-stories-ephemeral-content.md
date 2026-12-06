# 38 — Stories & Ephemeral Content

**Status:** Specification draft.

## Lifecycle
draft → upload_pending → ready_for_review → active → expired, with removed/quarantined states. Expiry is server-time based and configurable by product policy; the UI countdown is advisory only. Expired stories disappear from ordinary surfaces while any legally required report evidence follows a separate retention rule.

## Audience and sequence
Each story item has an explicit audience snapshot or a policy-defined live audience evaluation. The chosen policy must be consistent across story list, playback, replies, and viewer list. Recheck block, account, and privacy state on every read. Story sequence uses stable ordering and opaque cursors.

## View events
A view is recorded only after a defined visibility/playback threshold, not merely when a list is fetched. Deduplicate per viewer/story under the product's view-count policy. Viewer lists are private to the author and must not be exposed for private audiences. Do not infer emotional interest from passive views.

## Replies and interactions
Story replies route through authorized messaging or a constrained reaction endpoint. Respect blocks, age-safety rules, and message preferences. Do not create a conversation silently if the user has not authorized that interaction.

## Media
Stories use the private media pipeline, short-lived delivery authorization, safe transcoding, and metadata stripping. A story cannot become active while required media checks are pending or failed.

## Tests
Expired story unavailable; blocked viewer excluded; private audience respected; view deduplicated; list fetch does not count as view; deleted story removed from cache; unauthorized viewer list denied; story reply respects messaging permissions.

## Dependencies
Media pipeline, identity, social graph, privacy, messaging, moderation, notifications, event contracts.

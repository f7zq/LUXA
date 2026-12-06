# 41 — Communities, Groups & Membership

**Status:** Specification draft.

## Community model
Community, group, membership, invitation, role assignment, rules revision, join request, and moderation case are distinct records. Roles are scoped to a community and cannot imply platform-wide authority.

## Visibility and join modes
Support public discoverable, private discoverable, and hidden/invite-only communities only when each mode has complete read and search enforcement. Join modes: open, request approval, invite only. Validate visibility and join mode combinations at creation/update.

## Membership lifecycle
invited, requested, active, muted, restricted, banned, left. Every transition is authorized and reason-coded. Rejoining after ban requires the configured appeal/review path. A user cannot grant themselves a role or approve their own request.

## Role checks
Resolve membership and role server-side for every read/write. Owner/admin/moderator/member capabilities are explicit permission sets. High-impact actions (role escalation, ban, rule changes, ownership transfer) require stronger checks and audit events. Prevent last-owner lockout with a controlled transfer/recovery flow.

## Community content
Posts and learning resources inherit community visibility and moderation rules. Removing a member revokes access to restricted content according to policy, including cached and indexed results. Community popularity does not confer official curriculum status.

## Tests
Non-member cannot read private content; hidden community absent from discovery; member cannot self-promote; concurrent last-owner transfer safe; banned user cannot rejoin through invite; role removal takes effect in realtime; private community search counts do not leak.

## Dependencies
Identity, social graph, feed, posts, search, moderation, messaging, notifications, event contracts.

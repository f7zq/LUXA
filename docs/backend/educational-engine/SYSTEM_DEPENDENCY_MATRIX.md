# LUXA System Dependency Matrix

**Status:** Planning map. Dependencies must be verified against source before implementation.

| System | Depends on | Emits / serves | Hard invariants |
|---|---|---|---|
| 33 Identity/Profile | Auth provider, account lifecycle, roles | Safe profile projections, account events | Per-field visibility; fail closed |
| 34 Social graph | Identity, block policy | Follow/connection events | Block precedence; idempotent edges |
| 35 Posts | Identity, media, moderation | Post revisions, feed/search events | Audience authorization; server-owned author |
| 36 Comments | Posts, identity, moderation | Comment events, derived counts | Parent belongs to same target |
| 37 Reactions/Polls | Identity, target visibility | Reaction/vote events | Unique ballot/edge; server counts |
| 38 Stories | Media, privacy, social graph | Story/view/reply events | Expiry by server time |
| 39 Reels | Media, moderation, feed | Rendition manifest, qualified impressions | Only ready/authorized media |
| 40 Media pipeline | Identity, storage, scanning workers | Asset state events | No public access before gates |
| 41 Communities | Identity, roles, moderation | Membership/community events | Role scoped; visibility on every read |
| 42 Events | Identity, community, notifications | Registration/session events | Capacity atomic; attendance ≠ proficiency |
| 43 Rewards | Validated learning/game events | Ledger entries, achievement events | Append-only, idempotent ledger |
| 44 Preferences | Identity, consent, privacy policy | Preference-version events | Conservative defaults |
| 45 Localization | Content CMS, learner preferences | Locale-resolved content | Preserve target-language assessment |
| 46 Accessibility | Preferences, media/content manifests | Delivery capability hints | No silent validity downgrade |
| 47 Integrity | Identity, API gateway, moderation | Risk/action audit events | Proportionate response; appeals |
| 24 Feed | Posts, social graph, communities, moderation | Ranked eligible feed | Eligibility before ranking |
| 25 Discovery | Public profiles, graph, communities | Suggestions | Opt-in; no auto-follow |
| 26 Messaging | Identity, graph, media, moderation | Durable messages/realtime events | Persist before broadcast |
| 27 Notifications | Events, preferences, timezone | Channel delivery | Consent, dedup, quiet hours |
| 28 Games | Question bank, identity, ledger | Finalized match result | Server scoring |
| 29 UGC | Content schema, media, moderation | Community learning content | Never auto-promote to Official |
| 30 Moderation | Reports, evidence, roles | Decisions/appeals | Human review for severe actions |
| 31 Analytics | Event contracts, consent | Aggregates/experiments | Purpose limitation and minimization |
| 32 Search | Source entities, visibility, moderation | Search results | Re-authorize indexed hits |

## Cross-cutting dependency order
1. Identity, account lifecycle, preferences, and authorization.
2. Social graph, block/mute, roles, and visibility policy.
3. Media and content lifecycle.
4. Moderation and audit.
5. Feature surfaces (posts, comments, stories, communities, events, messaging).
6. Feed, discovery, search, and notifications.
7. Learning/game outcomes and reward ledger.
8. Analytics, experimentation, observability, and operations.

## Event flow rule
Use transactional outbox for events emitted from durable writes. Consumers assume at-least-once delivery, deduplicate by event ID, tolerate out-of-order arrival, and re-check current authorization before exposing data. Events are signals, not authorization grants.

## Critical cycles to avoid
- Feed ranking must not depend on analytics aggregation being online.
- Notifications must not be required for a successful post/message write.
- Reward projections must not be the source of truth for reward ledger entries.
- Search indexes must never become authorization authorities.
- Media processing completion must not publish a post without a final visibility/moderation check.

## Verification required
Before implementation, map every row to current repository modules, SQL objects, edge handlers, workers, tests, and frontend call sites. Mark each dependency as existing/partial/missing/unknown with source evidence. This matrix is not a schema proposal or a claim that these systems exist.

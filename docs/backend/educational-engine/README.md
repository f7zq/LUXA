# LUXA Educational & Social Engine — v0.8

**Branch:** `work/luxa-educational-engine-v08`  
**Status:** Documentation/specification package only. No runtime code, SQL, RLS, Storage, production data, or deployment changes.

## Scope
- v0.6: algorithms 24–32, event contracts, release readiness.
- v0.7: algorithms 33–47, cross-system dependency map, architecture decisions, and specification quality standard.

## Algorithm index

### Social and learning platform core
- [24 — Social feed ranking](24-social-feed-ranking.md)
- [25 — People, communities, and learning discovery](25-people-communities-discovery.md)
- [26 — Messaging and realtime](26-messaging-realtime.md)
- [27 — Notifications and learning digests](27-notifications-digests.md)
- [28 — Games and competition fairness](28-games-competition-fairness.md)
- [29 — User-generated learning content](29-user-generated-learning-content.md)
- [30 — Moderation, enforcement, and appeals](30-moderation-enforcement-appeals.md)
- [31 — Learning analytics and experimentation](31-learning-analytics-experimentation.md)
- [32 — Search and content retrieval](32-search-content-retrieval.md)

### Platform foundations and feature engines
- [33 — Identity, profile, and account state](33-identity-profile-state.md)
- [34 — Social graph and relationships](34-social-graph-relationships.md)
- [35 — Post composition and publishing](35-post-composition-publishing.md)
- [36 — Comments and threaded discussions](36-comments-threaded-discussions.md)
- [37 — Reactions, saves, and polls](37-reactions-saves-polls.md)
- [38 — Stories and ephemeral content](38-stories-ephemeral-content.md)
- [39 — Short video and Reels delivery](39-short-video-reels-delivery.md)
- [40 — Media ingestion, processing, and delivery](40-media-ingestion-processing.md)
- [41 — Communities, groups, and membership](41-communities-groups-membership.md)
- [42 — Live events and learning sessions](42-live-events-learning-sessions.md)
- [43 — Rewards, XP, and achievement ledger](43-rewards-xp-achievement-ledger.md)
- [44 — User preferences and privacy controls](44-user-preferences-privacy-controls.md)
- [45 — Localization and translation delivery](45-localization-translation-delivery.md)
- [46 — Accessibility and low-bandwidth delivery](46-accessibility-low-bandwidth-delivery.md)
- [47 — Platform integrity, abuse detection, and resilience](47-platform-integrity-abuse-resilience.md)
- [48 — Skill evidence, mastery, and CEFR progression](48-skill-evidence-mastery.md)
- [49 — Adaptive pacing and composite daily planner](49-adaptive-pacing-composite-planner.md)
- [50 — Mouth Coach viseme synchronization and speech feedback](50-mouth-coach-viseme-synchronization.md)

## Educational content additions in v0.8
- Integrated skills curriculum and 25 draft activities across Foundation–B2 are indexed in `../../learning/INDEX.md`.
- Content production pipeline and composite-pack requirements are documented in the learning package.

## Shared contracts and operations
- [Social and learning event contracts](SOCIAL_EVENT_CONTRACTS.md)
- [Release readiness checklist](RELEASE_READINESS_CHECKLIST.md)
- [System dependency matrix](SYSTEM_DEPENDENCY_MATRIX.md)
- [Architecture decision records](ARCHITECTURE_DECISION_RECORDS.md)
- [Specification quality standard](SPECIFICATION_QUALITY_STANDARD.md)
- [Master progress tracker](MASTER_PROGRESS_TRACKER.md)

## Non-negotiable implementation discipline
1. Inspect the active source and map existing APIs before implementation.
2. Keep the server authoritative for access, scores, rewards, progress, and moderation state.
3. Treat privacy, blocks, consent, and retention as hard eligibility constraints.
4. Version ranking/scoring/experiment rules and retain explainable reason codes.
5. Make writes idempotent and safe under retries/concurrency.
6. Implement only after Phase 0 audit closure and the applicable work-package gate.
7. This package is not approval to run migrations, change RLS, or deploy.

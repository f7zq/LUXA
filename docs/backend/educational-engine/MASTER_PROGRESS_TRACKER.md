# LUXA Educational Engine — Progress Tracker

**Current package:** v0.8  
**Branch:** work/luxa-educational-engine-v08  
**Scope:** documentation/specification additions only. No application/runtime or database changes.

## Algorithm documents

| Range | Area | State |
|---|---|---|
| 24–32 | Feed, discovery, messaging, notifications, games, UGC, moderation, analytics, search | Draft created |
| 33–47 | Identity, social graph, posts, comments, reactions/polls, stories, reels, media, communities, live events, rewards, preferences, localization, accessibility, integrity | Draft created |
| 48–50 | Skill evidence/mastery, adaptive pacing/composite planner, Mouth Coach viseme synchronization | Draft created |

## Shared artifacts

| Artifact | State |
|---|---|
| Social and learning event contracts | Draft created |
| Release readiness checklist | Draft created |
| System dependency matrix | Draft created |
| Architecture decision records | Proposed |
| Specification quality standard | Draft created |
| Integrated skills activity bank (25 drafts) | Structurally validated; editorial review pending |
| 90-day integrated skill coverage overlay | Structurally validated (90 days); content/CEFR review pending |
| Content production pipeline | Draft created |
| Story bank (45) structural audit | Completed; editorial and asset gates open |
| Five missing story questions | Patch authored; not merged into canonical source |
| Vocabulary enrichment batches 01–02 (40 entries) | Structurally validated; editorial review and merge pending |
| Composite pack requirements | Draft created |

## Not claimed as complete
- No runtime implementation.
- No production/staging database changes.
- No migrations, RLS, grants, or Storage policy changes.
- No frontend changes.
- No build, test suite, or deployment was run by this package creation.
- No content has been imported or published.
- No educator, security, privacy, safety, or accessibility review is claimed.

## Next required work
1. Compare every specification with current frontend screens, actual API/RPC contracts, SQL objects, and existing tests.
2. Build the verified system dependency and ownership map from source evidence.
3. Convert the drafts into typed request/response/event schemas and deterministic test vectors.
4. Review the content/curriculum and Mouth Coach requirements with qualified specialists.
5. Close Phase 0 and resolve high-risk security gaps before runtime implementation.
6. Implement in small vertical slices, with separate approval for schema, RLS, Storage, production, and deployment changes.

## Version history
- **v0.8.1 continuation:** Story bank audit, five-question repair patch, and first 20-entry vocabulary enrichment patch. Both content patches remain separate from canonical source pending review/size-safe merge.
- **v0.8:** Algorithms 48–50, 25 integrated skill activity drafts, skills curriculum specification, content production pipeline, and composite-pack requirements.
- **v0.6:** Algorithms 24–32, social/learning event contracts, release readiness checklist.
- **v0.7:** Algorithms 33–47, system dependency matrix, architecture decision records, specification quality standard.

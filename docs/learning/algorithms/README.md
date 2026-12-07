# LUXA Educational Algorithms

**Branch:** `work/luxa-educational-engine-v08`  
**Status:** Independent specification drafts; not runtime implementations and not connected to the site or database.

## Current addition — Algorithms 24–32

| # | Specification | Responsibility |
|---|---|---|
| 24 | [Social Feed Ranking](24_social_feed_ranking.md) | Safe, diverse ranking of eligible social and learning feed items |
| 25 | [Personalized Recommendations](25_personalized_recommendations.md) | Optional recommendations across people, clubs, resources and activities |
| 26 | [Messaging & Realtime](26_messaging_realtime.md) | Idempotent message lifecycle, ordering, outbox and reconnect recovery |
| 27 | [Notification Prioritization](27_notification_prioritization.md) | Quiet hours, deduplication, batching and safe delivery |
| 28 | [Game Fairness & Matchmaking](28_game_fairness_and_matchmaking.md) | Skill-equivalent rounds, accessible scoring and integrity controls |
| 29 | [User-Generated Learning Content](29_user_generated_learning_content.md) | Submission, rights, quality review and curriculum separation |
| 30 | [Content Moderation & Safety](30_content_moderation_and_safety.md) | Risk triage, human review, enforcement and appeals |
| 31 | [Learning Analytics & Insights](31_learning_analytics_and_insights.md) | Evidence-based aggregates with confidence and privacy controls |
| 32 | [Learning Search & Discovery](32_learning_search_and_discovery.md) | Multilingual, level-aware search with strict access filtering |

## Shared design rules
- Eligibility, authorization, privacy and safety gates run before ranking or optimization.
- Client events are not authoritative proof of mastery, delivery, fairness or completion.
- Every output is versioned and traceable; retries use idempotency keys.
- User-generated social content is not canonical curriculum without editorial approval.
- Learner-level weaknesses remain private and are never exposed in public social ranking.
- Missing/uncertain signals degrade safely rather than fabricating results.

## Verification boundary
Each specification contains purpose, inputs, processing, output contract, failure/privacy handling, metrics and acceptance tests. These are design contracts only. No executable algorithm, API, React code, SQL, migration, Supabase setting or live data was changed. Runtime implementation and tests must wait for the separately supplied new-site/backend contract.

## Sequence note
The wider roadmap references earlier algorithms 01–23 and later groups 33–50. The 24–32 gap is now documented here. Before authoring 33–47, recover and reconcile their original names and dependency order so the numbering is not invented or duplicated.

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


## Continued sequence — Algorithms 33–50

| # | Specification | Responsibility |
|---|---|---|
| 33 | [Personalization Engine](33_personalization_engine.md) | Select activity mix, session length, challenge and review timing |
| 34 | [Learning Motivation](34_learning_motivation.md) | Support sustainable, non-coercive learner motivation |
| 35 | [Conversation Practice](35_conversation_practice_engine.md) | Scenario-based comprehension and spoken response practice |
| 36 | [Pronunciation Evaluation](36_pronunciation_evaluation.md) | Confidence-aware phoneme, intelligibility and rhythm feedback |
| 37 | [Listening Adaptation](37_listening_adaptation.md) | Adapt audio complexity, replay and listening constructs |
| 38 | [Writing Evaluation](38_writing_evaluation.md) | CEFR-aligned writing rubric and evidence-based feedback |
| 39 | [Reading Comprehension](39_reading_comprehension.md) | Measure literal, inferential and structural comprehension |
| 40 | [Grammar Adaptation](40_grammar_adaptation.md) | Sequence contextual grammar practice from evidence |
| 41 | [Vocabulary Acquisition](41_vocabulary_acquisition.md) | Sense-level recognition, recall, transfer and retention |
| 42 | [Learning Session Planner](42_learning_session_planner.md) | Assemble prerequisite-safe daily learning sessions |
| 43 | [Social Learning Challenges](43_social_learning_challenges.md) | Optional fair peer challenges tied to learning objectives |
| 44 | [Skill Balance Engine](44_skill_balance_engine.md) | Ensure proficiency claims use evidence across skills |
| 45 | [Learning Continuity Support](45_dropout_risk_and_support.md) | Detect learning friction and offer respectful support |
| 46 | [Content Difficulty Calibration](46_content_difficulty_calibration.md) | Calibrate item difficulty separately from expert CEFR labels |
| 47 | [Recommendation Feedback Loop](47_recommendation_feedback_loop.md) | Improve recommendations with explicit, balanced feedback |
| 48 | [Mastery Evidence & CEFR Progression](48_mastery_evidence_and_cefr_progression.md) | Require sufficient validated evidence for mastery and progression |
| 49 | [Adaptive Pacing & Composite Planner](49_adaptive_pacing_and_composite_planner.md) | Preserve atomic tasks while fitting workload and day gates |
| 50 | [Mouth Coach Viseme Synchronization](50_mouth_coach_viseme_synchronization.md) | Align reviewed phoneme/viseme timeline with audio playback |

## Catalogue audit and test vectors

- [Algorithm catalogue audit, dependency hypotheses, runtime requirements and test matrix](ALGORITHM_CATALOGUE_AUDIT.md)
- [Algorithm 48 — mastery evidence test cases](test-vectors/algorithm_48_mastery_evidence_cases.json) (5 cases)
- [Algorithm 49 — composite planner test cases](test-vectors/algorithm_49_composite_planner_cases.json) (6 cases)
- [Algorithm 50 — Mouth Coach synchronization test cases](test-vectors/algorithm_50_viseme_sync_cases.json) (6 cases)

**Validation:** the three JSON files were fetched back from GitHub and parsed successfully; all 17 case IDs are unique and each case includes expected behavior. These are test vectors, not executable runtime tests.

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
The wider roadmap references earlier algorithms 01–23 and later groups 33–50. The 24–50 sequence is documented here. The v0.8 changelog explicitly names 48–50; specifications 24–47 are draft additions whose canonical numbering and dependencies must be reconciled against the original v0.5–v0.7 roadmap. Algorithms 01–23 are not present in this folder and must be recovered from their source.

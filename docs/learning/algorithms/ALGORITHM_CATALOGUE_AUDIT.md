# LUXA Educational Algorithms — Catalogue Audit & Verification Plan

**Branch:** `work/luxa-educational-engine-v08`  
**Status:** Architecture audit draft; no runtime implementation  
**Scope:** Algorithms 24–50 currently stored in this folder

## 1. Evidence-based catalogue status

Repository documents currently make the following distinctions necessary:

- The v0.8 changelog explicitly names Algorithms 48, 49 and 50.
- The current algorithm folder contains specifications numbered 24–50.
- This folder does not contain 01–23.
- The v0.8 learning index and phase-1 audit describe learning-path, adaptive learning, mastery, assessment, content quality, spaced review, audio/visual and integrity concerns, but do not provide a complete canonical numbered catalogue for 01–47.

Therefore:
- 48–50 have explicit v0.8 roadmap provenance.
- 24–47 are useful standalone specifications added to close a planning gap, but their exact numbering, names and dependency order must be reconciled against the authoritative v0.5–v0.7 roadmap before they are treated as canonical.
- 01–23 must be recovered from their original source rather than recreated from memory.
- No missing algorithm is silently declared implemented.

## 2. Current specifications

| Range | Current coverage | Status |
|---|---|---|
| 24–32 | Feed, recommendations, messaging, notifications, game fairness, UGC, moderation, analytics, search | Draft; numbering provenance needs reconciliation |
| 33–41 | Personalization, motivation, conversation, pronunciation, listening, writing, reading, grammar, vocabulary | Draft; numbering provenance needs reconciliation |
| 42–47 | Session planning, social challenges, skill balance, continuity support, difficulty calibration, recommendation feedback | Draft; numbering provenance needs reconciliation |
| 48–50 | Mastery evidence/CEFR progression, adaptive pacing/composite planner, Mouth Coach viseme synchronization | Explicitly named in v0.8 changelog; specifications drafted |

## 3. Cross-algorithm invariants

All runtime implementations must satisfy these shared rules:

1. **Server authority:** completion, mastery, progression, match outcomes and protected moderation decisions cannot be trusted from client assertions.
2. **Evidence before claims:** views, clicks, time-on-page and activity starts are not mastery evidence.
3. **Versioned determinism:** every result records algorithm, policy, content and rubric versions; same normalized inputs and versions should reproduce the same result where deterministic behavior is promised.
4. **Idempotency:** retries of event ingestion, messaging, notifications and assessment submissions must not duplicate state transitions.
5. **Privacy separation:** private learning weaknesses never enter public profiles, social recommendations or peer-facing ranking.
6. **Safety before optimization:** access, block/mute, moderation, age and eligibility gates run before ranking or delivery.
7. **Accessibility parity:** accessible alternatives are provided without exposing diagnoses or treating unavailable modalities as learner failure.
8. **Safe degradation:** missing, stale or low-confidence signals trigger explicit fallback/abstention, not fabricated certainty.
9. **Curriculum integrity:** original CEFR metadata and published curriculum versions remain immutable; enrichment patches are not imported implicitly.
10. **Auditability:** state-changing decisions have reason codes and traceable evidence references.

## 4. Dependency map (logical, not a claim about canonical numbering)

- **Social distribution:** 30 Moderation → 24 Feed Ranking → 25 Recommendations → 47 Recommendation Feedback.
- **Communication:** 30 Moderation + access policy → 26 Messaging → 27 Notifications.
- **Community-created learning:** 13 Content Quality Gate + 30 Moderation → 29 UGC → 32 Search/Discovery; only editorially approved material may enter canonical curriculum.
- **Learning evidence:** 36 Pronunciation / 37 Listening / 38 Writing / 39 Reading / 40 Grammar / 41 Vocabulary → 31 Analytics → 48 Mastery Evidence.
- **Planning and adaptation:** 48 Mastery Evidence + 44 Skill Balance + due-review policy → 33 Personalization → 42 Session Planner → 49 Adaptive Pacing/Composite Planner.
- **Social practice:** 28 Game Fairness and 43 Social Challenges depend on moderation, integrity and age/access rules.
- **Speech coaching:** 36 Pronunciation Evaluation + reviewed phoneme/viseme assets → 50 Mouth Coach Synchronization.
- **Difficulty control:** 46 Content Difficulty Calibration informs 33, 35–41 and 42; it must not rewrite expert CEFR labels.

These are dependency hypotheses for implementation planning. Confirm them against the canonical 01–23 contracts and the supplied new-site/backend architecture before coding.

## 5. Runtime contract required before implementation

For each algorithm, define:
- Typed input and output schemas with stable IDs.
- Required/optional fields, validation and normalization.
- Authoritative source of each field.
- State transitions and idempotency key strategy.
- Error taxonomy and retry/fallback behavior.
- Privacy classification and retention requirements.
- Versioning and migration compatibility.
- Unit, property, integration, abuse and accessibility tests.
- Observability events that do not leak private data.

No API route, database schema, SQL migration or frontend integration should be invented before the new site/backend contract is supplied.

## 6. Minimum test matrix

| Area | Required tests |
|---|---|
| Ranking/recommendations (24–25, 47) | Block/mute exclusion, privacy leakage, deterministic ranking, diversity, cold start, feedback-loop regression |
| Messaging/notifications (26–27) | Duplicate retries, sequence ordering, reconnect recovery, quiet hours, revoked access, payload privacy |
| Games/UGC/moderation (28–30, 43) | Server-authoritative scores, variant equivalence, content rights, quarantine propagation, appeal and false-positive handling |
| Analytics/mastery (31, 48) | Duplicate evidence, exposure-only rejection, insufficient sample, delayed retention, multi-skill progression gates |
| Search/discovery (32) | Arabic/English mixed queries, exact match, access filtering, stable pagination, hidden-content leakage |
| Adaptive learning (33–42, 44–46, 49) | Prerequisite preservation, time-budget fit, no task truncation, skill balance, calibration drift, learner override |
| Speech (36, 50) | Consent, poor-audio abstention, phoneme alignment confidence, seek/pause/resume sync, static fallback, reduced motion |

## 7. Known implementation blockers

- Canonical numbered catalogue 01–47 and original dependency graph not yet recovered in this branch.
- New website and backend contract not yet supplied for this workstream.
- Composite pack behavior is not implemented; existing engine limit is 20 activity IDs/day.
- Production assessment, multi-skill B2 calibration and certification governance are not established.
- Audio, image, phoneme timing and viseme animation assets require production and specialist review.
- Editorial, CEFR, Arabic, accessibility and learner-pilot reviews remain outstanding.

## 8. Next safe sequence

1. Recover and compare v0.5–v0.7 algorithm catalogue and original dependency graph.
2. Reconcile names/numbers and mark superseded or duplicate specifications.
3. Complete typed contracts for the canonical algorithms.
4. Build pure reference implementations and automated tests in an isolated package, without touching the website or database.
5. Run deterministic, property, security/privacy and accessibility tests.
6. Only after the new site/backend is supplied, map contracts to its actual architecture and request approval before any production data/schema changes.

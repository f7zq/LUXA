# Algorithm 25 — Personalized Recommendations

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent educational-engine contract  
**Depends on:** 02 Adaptive Learning, 04 Mastery & Weakness, 10 Social Recommendations, 13 Content Quality Gate, 17 Calibration & Pilot, 24 Feed Ranking

## 1. Purpose
Recommend people, clubs, learning activities, stories, games and discussion topics that are relevant, safe, explainable and diverse. Recommendations are optional suggestions; they must never silently enroll, follow, message, or alter a learner's plan.

## 2. Recommendation domains
- People and clubs: based on explicit shared interests, mutual community context and language compatibility.
- Learning resources: based on declared goals, current stage, skill gaps and due reviews.
- Activities/games: based on skill coverage, recent repetition and accessibility preferences.
- Topics/discussions: based on followed tags and recent voluntary interactions.

## 3. Inputs
Candidate catalogues; explicit user-selected interests and goals; coarse learning profile; interaction history with consent and retention limits; block/mute/report graph; candidate quality and availability; prior recommendation impressions and dismissals.

## 4. Hard exclusions
Never recommend blocked/muted accounts, inaccessible/private resources, removed content, unsafe or age-inappropriate items, already-dismissed items within the suppression window, or content whose prerequisites are unmet. Do not infer sensitive traits or use private-message content.

## 5. Candidate generation and scoring
1. Generate candidates independently per domain.
2. Apply access, safety, prerequisite and availability gates.
3. Score explicit preference match, learning/skill utility, relationship context, novelty, quality, recency and diversity.
4. Penalize repeated exposure, dismissals and excessive creator concentration.
5. Reserve controlled exploration for high-quality candidates outside the user's usual cluster.
6. Calibrate confidence; low-confidence candidates are omitted rather than presented as certain matches.
7. Produce a small slate per domain and rotate candidates across sessions.

Recommendation scores must be domain-specific. A social follow suggestion must not be ranked using the learner's weakness profile; educational recommendations may use coarse skill needs but must not expose those needs to other users.

## 6. Output
Each suggestion contains candidate_id, domain, opaque rank, concise reason_code, confidence_band, expiry, policy_version and dismissal token. Client copy is authored separately and must not reveal private inferences.

## 7. Feedback loop
Record impression, open, save, start, completion, dismiss and report as distinct events. A click is not proof of satisfaction or mastery. Dismissal suppresses the candidate; reports route to moderation. Update only the relevant domain model.

## 8. Cold start
Use explicitly chosen interests, language and starter goals. Offer broad popular resources only after quality/safety gates. Never fabricate social proof or claim “people like you” without a valid, privacy-safe cohort.

## 9. Metrics and safeguards
Track acceptance, completion, dismissal, report rate, novelty, coverage across domains, and exposure inequality. Audit performance across language, level, device and accessibility settings without using protected traits for individual ranking.

## 10. Acceptance tests
- Every suggestion has an explainable reason code.
- Blocked, muted, dismissed and inaccessible candidates are excluded.
- A learner's private skill gap is never disclosed in social recommendations.
- Repeated dismissals reduce future exposure.
- Recommendations do not mutate follows, enrollment or learning plans.
- Low confidence returns fewer suggestions rather than fabricated certainty.

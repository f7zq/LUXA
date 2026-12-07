# Algorithm 24 — Educational Social Feed Ranking

**Status:** Specification draft · **Version:** 1.0 · **Scope:** Independent educational-engine contract  
**Depends on:** 01 Learning Path, 02 Adaptive Learning, 04 Mastery & Weakness, 10 Social Recommendations, 13 Content Quality Gate, 18 Accessibility

## 1. Purpose
Rank eligible feed items so the social feed remains social-first while surfacing useful learning opportunities without turning every session into a lesson queue. Ranking must balance relationship relevance, freshness, explicit user intent, learning value, content quality, safety, and diversity.

## 2. Non-goals
This algorithm does not decide whether content is allowed (moderation owns that), create recommendations, infer sensitive traits, or guarantee learning outcomes. It never uses protected traits, private messages, or inferred health/political/religious data.

## 3. Inputs
- Candidate items with author, type, created_at, visibility, moderation_state, language, topic tags, media/accessibility metadata.
- Viewer-author relationship signals: follows, blocks, mutes, close-friend/list membership, prior meaningful interactions.
- Viewer preferences explicitly selected: followed topics, muted topics, language, content controls.
- Learning context: current stage, declared goals, recent skill practice and due-review topics, represented only as coarse non-sensitive tags.
- Exposure log: impressions, dwell bands, hides, reports, repeated exposure and recent author/topic frequency.
- Runtime policy: freshness half-life, diversity caps, safety thresholds and experiment allocation.

## 4. Eligibility gate
1. Reject items the viewer cannot access under visibility rules.
2. Reject deleted, blocked, muted, removed, quarantined, or unresolved high-risk items.
3. Exclude content failing the Content Quality Gate or missing mandatory language/accessibility fields for the selected surface.
4. Apply age/guardian and regional restrictions before scoring.
5. Deduplicate canonical item IDs and near-identical reposts.

## 5. Ranking procedure
For each eligible item compute normalized features in [0,1]:
- relationship affinity (explicit follow/club relationship and recent meaningful interaction);
- freshness decay using a configurable half-life;
- declared-topic relevance;
- learning utility (alignment to a due review or active goal, capped to prevent educational content dominating);
- quality confidence;
- conversation health (constructive replies, not raw engagement volume);
- novelty and format diversity;
- negative feedback and overexposure penalties.

Use a documented weighted score with versioned weights. Apply hard safety/eligibility gates before scoring. Then:
1. Score candidates.
2. Reserve a small configurable exploration quota for eligible new creators/topics.
3. Re-rank with diversity constraints (author, topic, format, repeated phrase/media).
4. Interleave followed-community content and discovery content.
5. Apply frequency caps and suppress items already dismissed.
6. Return ranked IDs, score explanation codes, policy version and cursor.

Raw likes or dwell time must not dominate. Reports, hides and negative feedback carry stronger penalties than passive engagement carries rewards.

## 6. Output contract
`RankedFeed`: ordered item IDs; opaque cursor; ranking_version; generated_at; per-item reason codes (e.g. FOLLOWED_AUTHOR, DUE_REVIEW_TOPIC, RECENT, NEW_CREATOR); and experiment bucket. Do not expose private feature values or exact weights to clients.

## 7. Cold start and fallback
For new viewers, use followed creators, selected interests, language and chronological ordering. If feature computation fails, fall back to safe chronological ranking—not an empty feed and not an unsafe cached ranking.

## 8. Privacy and abuse controls
Enforce block/mute immediately; do not let engagement farms boost ranking; rate-limit repeated interactions; detect coordinated spam; retain only the minimum exposure data required by retention policy. Do not infer sensitive characteristics.

## 9. Metrics
Meaningful session satisfaction, hides/reports per 1,000 impressions, creator/topic diversity, repeat-exposure rate, followed-content freshness, learning-action completion, and user-reported relevance. Optimize a balanced objective; never optimize time-on-site alone.

## 10. Acceptance tests
- Blocked/muted/private-ineligible items never appear.
- Ranking is deterministic for the same inputs and policy version.
- A high-like spam item cannot bypass safety or quality gates.
- Diversity caps prevent one author/topic monopolizing a page.
- A due-review item can gain relevance but cannot overwhelm social content.
- Missing ranking features trigger chronological fallback.
- Explanation codes contain no private user data.

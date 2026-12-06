# 24 — Social Feed Ranking

**Status:** Specification draft. **Authority:** server-side eligibility and ranking.

## Goal
Produce a useful, varied feed combining friends, followed creators, communities, learning posts, questions, challenges, games, and approved events without turning learning into an engagement-maximization loop.

## Inputs
Authenticated viewer; candidate post IDs; author and relationship state; community membership/visibility; post visibility and moderation state; viewer preferences; explicitly supplied language/learning interests; impression and interaction history; freshness; ranking version.

## Hard eligibility (before scoring)
Exclude deleted, expired, quarantined, or unpublished posts; posts the viewer cannot read; blocked/muted relationships according to product policy; suspended accounts; posts hidden by viewer controls; and candidates outside community access. Re-check authorization when serving each page.

## Candidate generation
Build bounded pools from followed accounts, accepted connections, joined communities, opted-in topic interests, official learning prompts, and safe discovery inventory. Deduplicate by post ID and cap each source contribution.

## Ranking signals
Use normalized, bounded features: relationship affinity; topical/language relevance; freshness; meaningful quality signals such as saves and substantive replies; learning utility of approved content; diversity contribution; and fatigue from recent impressions. Do not use sensitive traits, inferred health/politics/religion, private message content, contact-book data, or covert profiling. Popularity is not proof of quality.

## Initial scoring model
score = w_affinity*affinity + w_topic*topic + w_freshness*freshness + w_quality*quality + w_learning*learning + w_variety*variety - w_fatigue*fatigue

Normalize features to [0,1]. Weights are versioned configuration and require calibration; no proposed value is validated. Apply hard diversity constraints after scoring (author/topic repetition caps).

## Serving and pagination
Return post ID, score bucket, reason code, rank version, and opaque cursor. Cursor binds viewer, filters, ranking version, and last stable sort tuple. Re-authorize every page. On ranking failure, return a safe chronological feed of eligible candidates; never return unfiltered cached results.

## Feedback loop
Count impressions only after a defined visibility threshold. Distinguish seen, opened, reacted, saved, reported, and hidden. Negative feedback updates future eligibility/ranking promptly. Do not optimize solely for click-through or session length.

## Pseudocode
1. Load viewer authorization and preferences.
2. Generate bounded candidate pools.
3. Apply visibility, block, moderation, and safety gates.
4. Deduplicate and remove overexposed candidates.
5. Compute versioned feature vector and score.
6. Apply diversity/fatigue constraints.
7. Return page plus reason codes and stable cursor.
8. Record qualified impressions asynchronously and idempotently.

## Failure and security
Missing relationship data means fail closed for restricted posts. Missing ranking service means eligible chronological fallback. Cache keys are scoped to viewer and filters. Rate-limit refresh and discovery requests.

## Acceptance tests
Private post never leaks; blocked author excluded; quarantined post excluded; pagination has no duplicates; cursor cannot be replayed for another viewer; ranking outage uses eligible fallback; negative feedback changes subsequent results; new account receives safe starter feed; one author cannot dominate; impression retries are idempotent.

## Dependencies
Identity/authorization, relationship graph, moderation, notifications, discovery, event contracts, observability.

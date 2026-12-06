# 28 — Games & Competition Fairness

**Status:** Specification draft.

## Supported modes
Solo practice, asynchronous challenge, live match, team event, tournament. A mode is not exposed until its full lifecycle, reconnect behavior, scoring contract, and abuse controls are implemented and tested.

## Server authority
Server selects/version-controls question set and rules; records match start/end; validates answer shape and timing; computes score; stores result; awards points through an idempotent ledger. Client-submitted totals, elapsed time, winner, XP, or rank are never authoritative.

## Scoring
Each game defines correctness, partial credit, hints, attempts, timeout, and tie-break rules. Correctness and learning evidence take priority over speed. Speed is secondary only when network latency and accessibility effects are bounded and disclosed. Competitive score is separate from CEFR proficiency and mastery.

## Fairness
Use server timestamps and per-round sequence numbers. Define pause/disconnect grace, reconnect token, abandoned-match handling, and result finalization. Do not penalize learners for platform outages. Do not infer cheating from one anomalous response; combine explainable signals and use proportionate review.

## Rewards and leaderboards
Award via append-only/idempotent ledger. Prevent duplicate award on retry. Leaderboards are scoped by event/period and disclose scoring rules. Exclude invalidated results with an audit reason; preserve appeals. Avoid permanent public ranking of minors or users who opted out.

## Abuse controls
Rate-limit attempts, protect question banks from bulk scraping, rotate equivalent item forms, detect replayed submissions, and log rule-version/result hashes. Avoid invasive fingerprinting. Human review is required for consequential sanctions.

## Tests
Forged score rejected; duplicate award once; stale round rejected; concurrent result finalizes once; reconnect preserves valid progress; disconnection not unfairly scored; tie rules deterministic; accessibility mode does not silently disadvantage; leaderboard excludes private/opted-out users; score never alters CEFR level directly.

## Dependencies
Question bank, assessment/item metadata, identity, event contracts, anti-abuse, reward ledger, notifications.

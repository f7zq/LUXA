# LUXA Educational & Social Engine — v0.6

**Branch:** work/luxa-educational-engine-v06  
**Status:** Documentation/specification package only. No runtime code, SQL, RLS, Storage, production data, or deployment changes.

## Scope
Algorithms 24–32, shared social event contracts, release gates, and a progress register. These documents define expected behavior; they do not claim that any feature is implemented.

## Algorithm index
- 24 — Social feed ranking
- 25 — People, communities, and learning discovery
- 26 — Messaging and realtime delivery
- 27 — Notifications and learning digests
- 28 — Games and competition fairness
- 29 — User-generated learning content
- 30 — Moderation, enforcement, and appeals
- 31 — Learning analytics and experimentation
- 32 — Search and content retrieval

## Required implementation discipline
1. Read current source and map existing APIs before implementation.
2. Keep the server authoritative for access, scores, rewards, progress, and moderation state.
3. Treat privacy, blocks, consent, and retention as hard eligibility constraints.
4. Version ranking/scoring/experiment rules and retain explainable reason codes.
5. Make writes idempotent and safe under retries/concurrency.
6. Implement only after Phase 0 audit closure and the applicable work-package gate.
7. This package is not approval to run migrations, change RLS, or deploy.

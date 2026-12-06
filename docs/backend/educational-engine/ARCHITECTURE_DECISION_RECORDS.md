# LUXA Architecture Decision Records

**Status:** Proposed decisions for review. These records do not authorize implementation.

## ADR-001 — Existing backend remains the source of truth
**Decision:** Extend the verified existing Supabase/PostgreSQL and Cloudflare Pages Functions architecture where it fits. Do not introduce a parallel service stack without an evidence-backed need.  
**Reason:** Avoid duplicate auth, data ownership, and deployment complexity.  
**Consequences:** First map existing RPCs, SQL, handlers, policies, and tests. Revisit only with measured constraints.

## ADR-002 — Server authority for consequential state
**Decision:** Authorization, visibility, learning progress, mastery, assessment outcomes, game results, rewards, moderation, and account restrictions are server-authoritative.  
**Reason:** Client state is mutable and replayable.  
**Consequences:** Client submissions are requests/evidence, not trusted final state.

## ADR-003 — Transactional outbox and at-least-once events
**Decision:** Durable mutations that produce asynchronous side effects use an outbox or equivalent reliable mechanism. Consumers are idempotent.  
**Reason:** Avoid lost notifications/index updates and false exactly-once assumptions.  
**Consequences:** Event IDs, schema versions, retries, dead-letter review, and reconciliation are required.

## ADR-004 — Private by default for sensitive user data
**Decision:** Private messages, saved content, voice data, precise activity, and non-public profile fields require explicit access rules and retention.  
**Reason:** Avoid accidental disclosure through feeds, search, analytics, caches, or previews.  
**Consequences:** Search/index/cache layers re-authorize at read time and honor revocation.

## ADR-005 — Separate instructional Mouth Coach from speech scoring
**Decision:** Animated articulation and reviewed audio are an instructional media feature; automated learner speech evaluation is a separate optional capability.  
**Reason:** Media synchronization does not establish validated pronunciation scoring.  
**Consequences:** Consent, model validation, uncertainty, retention, and fallback are required before speech scoring.

## ADR-006 — Learning evidence is multidimensional
**Decision:** Store evidence by skill, task type, content revision, assistance level, and recency. Do not infer CEFR proficiency from vocabulary count, attendance, XP, or one test.  
**Reason:** Recognition and engagement do not prove productive skill.  
**Consequences:** Certificates require reviewed rubrics and evidence across relevant skills.

## ADR-007 — Official and community content remain distinct
**Decision:** Community votes and AI suggestions cannot promote material to official curriculum.  
**Reason:** Popularity is not educational correctness or rights clearance.  
**Consequences:** Editorial review, provenance, immutable revisions, and takedown workflow are required.

## ADR-008 — Documentation-first branch isolation
**Decision:** Educational engine preparation stays on the isolated work branch until the project owner approves integration.  
**Reason:** Preserve active frontend work and avoid premature migrations or production changes.  
**Consequences:** No merge, migration, RLS change, or deployment is implied by these documents.

## Revisit criteria
Reopen an ADR only with a concrete requirement, source evidence, alternatives, operational/security impact, migration/rollback implications, and an identified owner. Record status changes and date rather than silently editing history.

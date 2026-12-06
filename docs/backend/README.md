# LUXA Backend Preparation

**Status:** Draft / preparation only  
**Branch:** `work/luxa-backend-preparation`  
**Base:** `work/luxa-social-experience`  
**Purpose:** Prepare backend contracts, implementation sequence, security work, learning algorithms, and test coverage while the frontend is being completed.

## Important boundary

This branch is isolated from the active frontend coordination branch. The current project handoff keeps Phase 0 audit-only until its evidence-based closeout. Therefore this preparation package is documentation-only: it does not change application code, SQL migrations, RLS, Storage policies, production data, secrets, deployment settings, or PR #1.

No migration in this package is approved to apply. No API contract is considered implemented merely because it is documented here.

## Documents

| Document | Purpose | State |
|---|---|---|
| [Implementation roadmap](IMPLEMENTATION_ROADMAP.md) | Backend work packages, dependencies, gates, and sequencing | Draft |
| [API contracts](API_CONTRACTS_DRAFT.md) | Existing RPC surface, contract conventions, and planned feature boundaries | Draft |
| [Data model and migrations](DATA_MODEL_AND_MIGRATION_PLAN.md) | Schema ownership, migration rules, and proposed data domains | Draft |
| [Learning algorithms](LEARNING_ALGORITHMS_SPEC.md) | Mastery, spaced repetition, adaptive pacing, assessment, Mentor, and Mouth Coach data | Draft |
| [Security remediation register](SECURITY_REMEDIATION_REGISTER.md) | Source-level findings and required hardening/verification | Draft |
| [Backend test matrix](TEST_MATRIX.md) | Required automated, integration, authorization, and concurrency tests | Draft |\n| [Existing backend traceability](EXISTING_BACKEND_TRACEABILITY.md) | Maps current learning RPCs, Pages handlers, test coverage, and implementation gaps | Draft |\n| [Learning runtime contracts](LEARNING_RUNTIME_CONTRACTS_DRAFT.md) | Proposed typed contracts for activities, mastery, reviews, daily packs, and Mouth Coach | Draft |

## Educational engine package v0.6

The expanded social and learning algorithm specifications are maintained in [Educational Engine v0.6](educational-engine/README.md). This package adds algorithms 24–32, social/learning event contracts, a release-readiness checklist, and a progress tracker. It remains documentation-only and does not authorize runtime, database, migration, RLS, Storage, or deployment changes.

## Educational engine package v0.7

The isolated [Educational Engine package](educational-engine/README.md) now includes algorithms 24–47, shared social/learning event contracts, release-readiness gates, a dependency matrix, proposed architecture decisions, a specification quality standard, and a progress tracker. This is documentation only; it does not represent runtime implementation or authorize migrations, RLS/Storage changes, production data changes, or deployment.

## Source-of-truth rules

1. The repository source and migration history remain authoritative for what exists today.
2. Existing client RPC names are inventory evidence, not permission to change their signatures.
3. Every new API/RPC must have a typed request/response contract, authorization rule, error model, rate limit, and tests before frontend integration.
4. The server is authoritative for identity, access, progress, scores, rewards, mastery, locks, and assessment outcomes.
5. Preserve existing user data, content IDs, multi-sense vocabulary entries, and working features.
6. Keep all credentials and environment values out of Git and chat.
7. Treat findings in the register as source-level risks until reproduced in a controlled test environment.
8. Do not call a feature complete until the backend, frontend, error states, tests, and operational behavior form a verified vertical slice.

## Current known baseline

The existing project uses React + TypeScript with Supabase/PostgreSQL and Cloudflare Pages Functions. The backend package currently declares PGlite for migration-based tests and has a numbered test runner. The latest audit inventory recorded 163 SQL migration files and 85 numbered backend test files; these counts must be refreshed before implementation because the active branch may advance.

The learning client already exposes RPC wrappers for overview, units, lessons, practice, tests, reviews, weakest-skill practice, drills, Q&A, and the 90-day curriculum. The current learning API types are not yet a complete runtime-validated schema for the newer content packs.

## Definition of ready for backend implementation

- Phase 0 audit is formally closed with a report and actual test evidence or explicitly recorded environment blockers.
- The exact branch head and all concurrent frontend changes are rechecked.
- Existing tables, functions, triggers, policies, grants, and tests are mapped before any schema change.
- Each work package has acceptance criteria and rollback/compatibility notes.
- Any production, staging, permission, migration, or deployment action follows the project approval rules.

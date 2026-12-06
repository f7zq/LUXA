# LUXA Backend Implementation Roadmap

**Status:** Draft; blocked on Phase 0 closeout for runtime changes.

## Delivery principle

Build the backend in vertical slices that can be connected to the frontend as soon as each matching screen is stable. Do not build a second parallel backend architecture. Extend the existing Supabase/PostgreSQL RPC and Cloudflare Pages Functions design only after the current implementation is fully mapped.

## Work packages

### B0 — Audit closeout and reproducible environment
- Complete the read-only review of all migrations, API handlers, RPC authorization, RLS, Storage policies, grants, and SECURITY DEFINER functions.
- Refresh branch inventory and confirm current migration/test counts.
- Resolve the backend dependency reproducibility gap: backend package currently has no lockfile.
- Establish a supported Node version and repeatable test commands.
- Obtain a runnable checkout and execute backend tests plus the static SQL check; record exact output.
- Separate source-only findings from verified runtime behavior.

**Exit:** Phase 0 report signed off; no unknown high-risk schema or permission change is carried into implementation.

### B1 — API and data contracts
- Inventory every frontend RPC wrapper and map it to its SQL function, arguments, response, authorization, and test.
- Define stable DTOs and runtime validation at trust boundaries.
- Standardize errors, pagination cursors, idempotency keys, timestamps, locale handling, and request limits.
- Keep compatibility with current clients; introduce versioned or additive changes rather than silently changing payloads.
- Generate a frontend/backend contract checklist from the actual source, not from mock names.

**Exit:** Each current frontend API call has a verified contract and tests; no untyped or undocumented new endpoint is added.

### B2 — Account, profile, and social core
- Verify existing authentication, profile, follow, feed, post, poll, comment, reaction, notification, and messaging flows.
- Add missing Stories/Reels/media backend capabilities only after the product scope and uncovered screens are approved.
- Design media lifecycle end-to-end: upload reservation, signed/authorized read, moderation state, metadata, deletion, compensation on RPC failure, and orphan reconciliation.
- Preserve privacy for private messages, drafts, scheduled posts, and hidden/deleted content.

**Exit:** Member-to-member flows pass authorization tests for owner, recipient, unrelated member, blocked member, anonymous visitor, and staff where relevant.

### B3 — Community, games, and rewards integrity
- Verify community membership and role checks across every read/write path.
- Make game outcomes server-authoritative or verify replay-resistant signed result proofs.
- Make XP awards idempotent and safe under concurrent requests.
- Ensure leaderboards derive from validated results and do not trust client-submitted score totals.
- Keep unsupported multiplayer modes blocked until their full engine and tests exist.

**Exit:** Repeated, concurrent, forged, stale, and cross-user submissions cannot duplicate rewards or alter another member's result.

### B4 — Learning runtime foundation
- Build validated adapters from the existing JSON source files to the current learning runtime.
- Resolve the 20-activity-per-day engine limit without truncating the 90-day packs.
- Keep original Oxford CEFR separate from LUXA learning stage.
- Add per-skill evidence, item-level mastery, review scheduling, catch-up states, and adaptive difficulty.
- Treat content exposure and guessed answers as insufficient evidence of mastery.

**Exit:** A learner's progress is reproducible from server-side events and is consistent across devices and sessions.

### B5 — Learning algorithms and assessment
- Implement spaced repetition, mastery tracking, weakness detection, adaptive pacing, catch-up/recovery, assessment, and Mentor integration as deterministic server rules with versioned parameters.
- Record the algorithm version and decision reason for important progression decisions.
- Require evidence across core skills; vocabulary score must not compensate for absent speaking/listening evidence.
- Calibrate thresholds using reviewed item banks and learner pilots; do not advertise guaranteed B2 attainment in 90 days.

**Exit:** Algorithm tests cover normal, edge, adversarial, time-zone, retry, and concurrent scenarios; assessment has skill-level evidence and explainable results.

### B6 — Pronunciation and Mouth Coach services
- Keep phoneme/viseme content and media assets in a versioned manifest.
- Provide audio/animation metadata and deterministic playback selection to the frontend.
- If learner speech scoring is introduced, define consent, retention, processing location, model limitations, confidence, and a safe fallback before implementation.
- Never return a fabricated pronunciation score when speech capture, model inference, or audio quality is unavailable.
- Distinguish animated articulatory teaching from automated evaluation of the learner's speech.

**Exit:** Every supported phoneme has reviewed instructional content and synchronized media; any speech feedback is validated against a reference set and reports uncertainty honestly.

### B7 — Security, privacy, and operations
- Resolve the findings in the security register according to severity and deployment ownership.
- Add structured, privacy-safe audit events for sensitive operations.
- Add abuse/rate-limit monitoring and idempotent background reconciliation.
- Define retention/deletion rules for voice recordings, chat media, receipts, and user exports.
- Verify backups and recovery procedures without touching production data during development.

**Exit:** Authorization, privacy, abuse, operational recovery, and deletion tests pass in staging.

### B8 — Integration and release readiness
- Connect each completed frontend screen to its matching backend contract.
- Verify loading, empty, success, retry, offline, and permission-denied states.
- Run full migration tests, backend tests, frontend checks, browser E2E, and staging smoke tests.
- Compare actual Cloudflare/Supabase deployment configuration with checked-in documentation.
- No production migration or deployment without explicit approval.

**Exit:** Release checklist is current, all critical checks pass, and rollback steps are tested or documented.

## Priority order

1. B0 audit and reproducibility.
2. B1 contracts.
3. B3 reward/game integrity and B7 critical security remediation.
4. B2 social feature slices aligned to approved frontend screens.
5. B4 learning runtime compatibility.
6. B5 algorithms and assessment.
7. B6 Mouth Coach service integration and media pipeline.
8. B8 end-to-end verification.

This order may be adjusted if the frontend exposes a blocking integration dependency, but security and data-integrity work must not be postponed behind visual polish.

## Change boundaries

- Documentation and test plans may be prepared on this isolated branch.
- Application code changes wait for Phase 0 closeout.
- SQL migrations, RLS, grants, Storage policy changes, production data, secrets, and deployment settings require explicit approval and coordination.
- Do not merge this branch or PR #1 automatically.

# Backend Readiness Gaps and Final Preparation Checklist

**Status:** Open checklist. This document prevents the preparation package from being mistaken for a finished backend or a closed audit.

## Current status

The backend preparation folder contains nine planning/contract documents. They are documentation artifacts only. No application implementation, migration, RLS/Storage policy, deployment setting, or production data has been changed on this branch. The backend test suite has not been executed in this environment.

## Remaining work before implementation can be called ready

### A. Close Phase 0 audit
- [ ] Complete inventory of every SQL table, view, trigger, function, grant, RLS policy, Storage bucket/policy, and SECURITY DEFINER function.
- [ ] Map every frontend API/RPC wrapper to its exact SQL or Pages Function implementation, grants, authorization rule, and tests.
- [ ] Verify the actual deployed entrypoints: Pages Functions versus standalone Worker, environment bindings, routing, and production/staging ownership.
- [ ] Review every API handler, including auth, account closure, payments, certificates, admin, notifications, and media.
- [ ] Verify authentication lifecycle, session refresh/revocation, MFA/AAL2, account recovery, and reauthentication for sensitive actions.
- [ ] Complete migration ordering/repeatability and data-integrity review.
- [ ] Record source findings separately from issues reproduced in an isolated runtime.
- [ ] Run backend tests and static checks from a reproducible checkout; record exact commit, Node/package-manager versions, commands, and output.
- [ ] Close or explicitly carry forward every high-risk finding with an owner and acceptance decision.

### B. Complete product/API inventory
- [ ] Social: feed, posts, polls, comments, reactions, reposts, scheduling, stories/reels (only if approved), profiles, follows, blocks, search, notifications.
- [ ] Messaging: rooms, membership, unread state, typing/presence if supported, attachments, moderation, privacy, retention.
- [ ] Communities: discovery, membership, roles, private access, bans, reports, community activity.
- [ ] Games: solo game sessions, multiplayer room lifecycle, server-validated results, leaderboard, XP/rewards.
- [ ] Learning: curriculum, lessons, practice, tests, reviews, flashcards, drills, speed challenges, placement, certificates, Q&A/team learning.
- [ ] Account and operations: registration, verification, password reset, Google auth, sessions, exports/deletion, payments/receipts, support, bot, admin/moderation.
- [ ] For every screen/API pair, document request/response, auth, authorization, pagination, limits, errors, retries, idempotency, and acceptance tests.

### C. Complete learning engine design
- [ ] Resolve the 20 direct-activity limit for 90-day packs without dropping any atomic activity IDs.
- [ ] Validate all 90 daily packs, prerequisites, workload, optional/required activities, and 6+1 rescue-day rules.
- [ ] Specify and test per-skill mastery evidence; distinguish recognition, recall, listening, speaking, writing, pronunciation, interaction, and creativity.
- [ ] Finalize spaced-repetition behavior for hints, guesses, lapses, late reviews, and transfer tasks.
- [ ] Define deterministic adaptive difficulty, weakness detection, catch-up/recovery, and Mentor decision rules.
- [ ] Calibrate assessment thresholds with reviewed item banks and rubrics; no automatic B2 guarantee.
- [ ] Specify content versioning and behavior when a lesson, answer key, or media asset changes.

### D. Mouth Coach and media pipeline
- [ ] Complete phoneme inventory for the target American English scope and review IPA/phoneme contrasts.
- [ ] Define a versioned viseme/articulation schema and timing units for lips, jaw, tongue, teeth, airflow, and voicing.
- [ ] Produce and review actual animation models/assets and synchronized normal/slow American audio.
- [ ] Define asset hosting, cache/version invalidation, missing-asset fallback, and licensing/ownership.
- [ ] Keep teaching animation separate from learner speech scoring.
- [ ] If speech scoring is approved: validate model performance, confidence thresholds, consent, processing provider/location, retention, deletion, and failure fallback.

### E. Security, privacy, and operations
- [ ] Resolve and test bot safety-gate fail-open behavior.
- [ ] Verify Storage-side authorization for private chat images and receipts.
- [ ] Implement/test upload compensation and orphan cleanup.
- [ ] Reproduce and fix XP daily-cap concurrency and client-submitted score trust issues.
- [ ] Verify proxy/DB rate limits and outage behavior.
- [ ] Define abuse prevention, moderation/report flows, audit events, and privacy-safe observability.
- [ ] Define data retention and deletion for chat media, voice, receipts, exports, and account closure.
- [ ] Verify backup/restore and staging recovery procedures.
- [ ] Add dependency lockfile, supported runtime version, CI, Pages Function tests, and staging smoke tests.

### F. Integration and release
- [ ] Build runtime validators for all request/response boundaries; TypeScript types alone are not validation.
- [ ] Create contract tests that match actual frontend consumers.
- [ ] Verify loading, empty, error, retry, offline, permission-denied, and success states.
- [ ] Test RTL Arabic and LTR English where locale affects content or API behavior.
- [ ] Complete browser end-to-end tests against a staging backend.
- [ ] Confirm migration/deployment ownership, rollback/compensation, monitoring, and release checklist.
- [ ] Obtain explicit approval before shared/production migrations, permission changes, or deployment.

## Definition of backend preparation complete

Backend preparation is complete only when:
1. Phase 0 has an evidence-based closeout.
2. All existing frontend API calls have traceable server contracts.
3. All missing screen capabilities have agreed scope and backend contracts.
4. Learning algorithms and content runtime contracts are testable and versioned.
5. Security/privacy/operations work has acceptance tests and owners.
6. CI and test execution are reproducible.
7. No unresolved high-risk assumption is silently treated as a completed feature.

## What can proceed while frontend work continues

- Finish source-level traceability and contract definitions.
- Add isolated test plans and non-invasive test fixtures.
- Draft runtime schemas and compatibility adapters without wiring them into production.
- Prepare security fixes as reviewed proposals, not applied migrations.
- Produce the Mouth Coach asset manifest and content production checklist.

Runtime changes remain gated by Phase 0 closeout and the project's approval rules.

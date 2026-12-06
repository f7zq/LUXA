# LUXA Backend Test Matrix

**Status:** Planned coverage; none of these rows should be read as a test result.

## Current test harness observations

- Backend `package.json` exposes `npm test` through `tests/run-all.mjs` and `npm run check:security`.
- The runner discovers numbered `tNNN_*.mjs` files and runs each in a separate Node process.
- PGlite migration-based tests are useful for SQL behavior and repeatability but do not replace real Supabase Auth, Storage, Cloudflare runtime, concurrency, or deployment verification.
- Latest audit inventory recorded tests through `t085`; refresh the branch before relying on this count.
- The test suite and static scan were read during the audit but were not executed in this environment.

## Test matrix

| ID | Domain | Required scenarios | Test layer |
|---|---|---|---|
| T-AUTH | Identity | Anonymous denial, expired token, revoked session, refresh retry, MFA/AAL2, multi-tab refresh race | Unit + Pages integration + staging |
| T-PROFILE | Profiles | Owner edit, public/private visibility, blocked viewer, deleted user, pagination | PGlite + API |
| T-FEED | Feed | Author ownership, hidden/deleted/scheduled states, poll validation, pagination race, stale cursor | PGlite + frontend contract |
| T-MEDIA | Uploads | Size/signature mismatch, quota exhaustion, finalize failure, orphan cleanup, unauthorized direct read | PGlite + Pages + Storage staging |
| T-MSG | Messaging | Room membership on list/read/send, revoked member, attachment access, duplicate send | PGlite + API + Storage staging |
| T-COMM | Communities | Join/leave, private group, role escalation, ban, moderator actions | PGlite + API |
| T-GAME | Games | Forged score, replay, stale run, cross-user score, unsupported game, duplicate finish | PGlite + API |
| T-XP | Rewards | Sequential cap, concurrent cap, duplicate award, day boundary, timezone boundary | PGlite concurrency + staging |
| T-LEARN | Learning | Locked item, prerequisite, server scoring, stale session, retry, duplicated submit | PGlite + contract |
| T-PACK | 90-day packs | More than 20 atomic IDs, composite bundle expansion, no truncation, missing prerequisite, partial completion | Unit + PGlite |
| T-REVIEW | Spaced review | 1/3/7/14/30/60/120 schedule, lapse, hint, guess, late review, duplicate attempt, timezone | Unit + PGlite |
| T-MASTERY | Mastery | Recognition vs recall, listening vs speaking, transfer task, evidence expiry, mastery reversal | Unit + PGlite |
| T-ADAPT | Adaptation | Weak skill, prerequisite gap, low time budget, catch-up/recovery, safe unaffected activities | Unit + PGlite |
| T-ASSESS | Assessment | Overall threshold, independent skill minimums, fresh items, rubric version, no certificate with missing evidence | PGlite + expert-reviewed fixtures |
| T-MENTOR | Adaptive Mentor | Prompt injection, restricted test assistance, learner data isolation, unavailable safety gate, no fabricated progress | Pages integration + policy tests |
| T-PRON | Mouth Coach | Phoneme/viseme mapping, asset version, audio-animation sync metadata, unavailable asset fallback, consent and speech-data deletion | Unit + browser + staging |
| T-NOTIFY | Notifications | Ownership, unread count, deduplication, pagination, retry idempotency | PGlite + API |
| T-ADMIN | Admin | Role check, AAL2, least privilege, audit event, denied non-staff | PGlite + staging |
| T-OPS | Operations | Reservation expiry, orphan reconciliation, backup restore drill, migration repeatability, structured safe logs | Integration + staging |

## Test design rules

- Prefer negative authorization tests alongside every successful path.
- Test retries and duplicate requests for every write operation.
- Use independent fixtures for owner, unrelated user, recipient, blocked user, and staff.
- Test both expected success and backend failure behavior.
- Use fixed clocks and deterministic algorithm parameters for learning tests.
- Use new questions/items for retests; do not let memorized answers pass a mastery gate.
- Test Arabic RTL and English LTR only at the integration boundary where locale affects server output or stored content.
- Never place real user data, credentials, voice recordings, or payment data in fixtures.
- Keep staging tests isolated and non-destructive.

## Required execution report

For each run record:
- Branch and exact commit SHA.
- Node and package-manager versions.
- Install command and lockfile state.
- Exact test command.
- Passed/failed/skipped counts.
- Full failing test names and relevant sanitized diagnostics.
- Whether the run was PGlite, Pages runtime, browser, or live Supabase staging.
- Any tests not run and the reason.

A green PGlite run must not be reported as proof of production RLS, Storage, Auth, or Cloudflare deployment correctness.

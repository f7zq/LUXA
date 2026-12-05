# LUXA — Next completion pass

Date: 2026-12-05

## Work completed in this pass

### Scheduled post management
- Added migration `code/backend/migrations/163_scheduled_post_management.sql`.
- Added `api.my_scheduled_posts()` so each signed-in member can see only their own future scheduled posts, with poll options.
- Added `api.scheduled_post_cancel(p_id)` so only the author can cancel a post that is still scheduled for a future time. The operation is rate-limited and rejects other users, published posts, and unavailable IDs.
- Added backend test `code/backend/tests/t085_scheduled_post_management.mjs` for privacy, ownership, cancellation, repeated cancellation, and anonymous access.
- Added a bilingual scheduled-post management panel to the Community feed, with publication times, poll options, refresh, and cancel actions.
- Tightened client-side scheduling validation to match the database rule: at least five minutes and no more than 30 days ahead. The database remains authoritative.

## Static checks completed

- `npm run check:architecture`: PASS — 75 unique routes and one app root/router/shell/route tree.
- `npm run check:translations`: PASS — Arabic/English dictionaries match and every literal translation key exists.
- `node code/backend/scripts/check-sql-security.mjs`: PASS — 163 migrations and 667 `SECURITY DEFINER` functions declare `SET search_path=''`; dollar-quote tags are balanced.
- TypeScript syntax transpilation: PASS for `Feed.tsx`, `feed/api.ts`, and `feed/strings.ts`.
- TypeScript/TSX syntax transpilation: PASS — all 161 frontend TS/TSX files, zero syntax diagnostics.
- JavaScript/MJS syntax: PASS — all 88 backend test files pass `node --check`.
- CSS parsing: PASS — 6 stylesheets. JSON parsing: PASS — 20 files.
- `node --check code/backend/tests/t085_scheduled_post_management.mjs`: PASS.
- ZIP integrity: PASS (`unzip -t`).

## Not verified

- Test `t085` was not executed because `@electric-sql/pglite` is unavailable. No database assertion pass is claimed.
- Migration 163 has not been applied to Staging or production.
- Full TypeScript typecheck, frontend production build and ESLint remain unverified because dependencies are not installed completely in this environment.
- Browser/mobile visual QA, E2E, room concurrency, security review, deployment and release acceptance were not performed.

## Remaining major deliverables

1. Four additional genuine multiplayer game engines (only Bus Complete currently has a dedicated full room game loop).
2. Community post image/video uploads, profile photos/covers and general attachments, including real storage validation, quota reservations, moderation, and retention lifecycle.
3. Final owner-reviewed day-by-day 90-day curriculum mapping; the engine exists but the educational mapping remains unpublished pending review.
4. Full robot facial rig, eye tracking, lip-sync, pointer/touch interaction, polished animations and LUXA WORLD.
5. Complete Free/Premium feature matrix and safe minors/guardian-consent/age-assurance lifecycle. Payments remain disabled.
6. Full owner analytics, referral/reward operations, provider hard-limit checks and orphan-file lifecycle.
7. Full Arabic editorial review, RTL/LTR accessibility and responsive visual QA.
8. Dependency installation, all 88 backend tests, complete build/lint, staging migrations/rollback, E2E, security review and release acceptance.

## Safety and release status

- No paid provider, paid API or auto-renewing trial was activated.
- No existing member content or progress was deleted. A member-initiated cancellation deletes only that member's future scheduled post.
- Migration 163 was not applied to a live database; no deployment was made.

**Release status: NOT production-ready.** This pass adds a real scheduled-post management workflow, but the database test, full build, browser QA, staging migration and remaining major deliverables are outstanding.

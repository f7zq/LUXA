# LUXA — Scheduled post management update

Date: 2026-12-05

## Implemented

- Added migration `163_scheduled_post_management.sql`.
- Added authenticated `api.my_scheduled_posts()` which returns only the current member's future, non-deleted scheduled posts (maximum 50), including poll options. Other members cannot inspect those drafts.
- Added authenticated `api.scheduled_post_cancel(p_id)` which permits cancellation only by the author and only while the post is still scheduled in the future. It rate-limits requests and refuses missing, published, or other-member posts.
- Added frontend RPC bindings and a bilingual "My scheduled posts" panel on the Community feed.
- Members can review the planned publication time and poll options, refresh the list, and cancel an upcoming post. Cancellation updates the panel immediately after the server confirms it.
- Composer now enforces the server's 5-minute to 30-day scheduling window before sending. The date input's minimum is set slightly beyond five minutes to account for minute rounding in `datetime-local` controls.
- Updated the post-scheduled confirmation so it points members to the new management panel.

## Static checks passed

- Architecture guard: 75 unique routes; single app root/router/shell/route tree.
- Arabic/English translation parity and literal translation-key check.
- SQL security scan: 163 migrations and 667 `SECURITY DEFINER` functions; every function has `SET search_path=''`; dollar-quote delimiters balanced.
- TypeScript transpile syntax check passed for `Feed.tsx`, `feed/api.ts`, and `feed/strings.ts`.
- All 161 frontend TS/TSX files pass syntax transpilation with zero diagnostics.
- All 88 backend test files pass `node --check`.
- CSS parsing passed for 6 stylesheets; JSON parsing passed for 20 files.
- `node --check` passed for `t085_scheduled_post_management.mjs`.

## Not verified

- Test `t085` is authored but was not executed because `@electric-sql/pglite` is unavailable.
- Migration 163 was not applied to Staging or production.
- Full frontend typecheck/build and ESLint were not run because the frontend dependencies are not installed in this environment.
- No browser, mobile, E2E, concurrency, or deployment verification was performed.

## Constraints preserved

- No paid provider or API was activated.
- No live database was modified.
- No existing member content or progress was deleted. The new cancellation endpoint only deletes the exact future scheduled post after its author explicitly requests cancellation.

**Release status remains NOT production-ready.**

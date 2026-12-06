# Existing Backend Traceability — Source Inventory

**Status:** Source-mapped draft, not a runtime verification report.  
**Branch inspected:** `work/luxa-backend-preparation` (branched from `work/luxa-social-experience`).  
**Primary source:** `code/frontend/src/learn/api.ts`, `code/frontend/functions/api/*`, and the Phase 0 handoff.

## 1. Learning RPC surface mapped from the current frontend client

The learning client is a thin RPC wrapper. Its comments explicitly state that the server decides locks, scores, and gates. The current TypeScript interfaces are compile-time declarations and casts; they do not validate data received over the network.

| Capability | Current RPCs exposed by frontend |
|---|---|
| Overview and path | `learn_overview`, `learn_today`, `week_stamps`, `learn_units`, `learn_unit`, `learn_open` |
| Lessons and practice | `learn_start`, `practice_start`, `practice_answer` |
| Tests | `test_start`, `test_touch`, `test_leave`, `test_submit`, `test_retry` |
| Review | `review_due`, `review_answer` |
| Weakness and mistakes | `weakest`, `weakest_practice`, `mistakes_list`, `placement_easier` |
| Notes and favorites | `note_set`, `fav_toggle` |
| Flashcards | `flash_deck`, `flash_mark`, `flash_themes` |
| Speed activity | `speed_start`, `speed_answer`, `speed_finish` |
| Drills | `drill_new`, `drill_check` |
| Community Q&A | `q_ask`, `q_list`, `q_get`, `q_answer`, `q_vote`, `q_accept` |
| Team activity | `squad_today`, `squad_submit`, `squad_vote` |
| 90-day curriculum | `curriculum_today`, `curriculum_day_view`, `curriculum_day_start`, `curriculum_day_submit` |
| Placement | `comp_start`, `comp_submit` |

### Contract quality gaps

- Most wrappers use `as Promise<T>`; this does not check the server's actual JSON.
- `LessonCard.payload` is `Record<string, unknown>`, not a validated discriminated union by activity type.
- `Question.options` accepts either a string array or a record, while `answers` are sent as a generic record. The server contract must define accepted answer types per question.
- `ReviewAnswer` returns a single `mastered` boolean and streak fields; the client contract does not expose skill-level evidence, assistance/guess status, transfer evidence, or algorithm version.
- `CurriculumToday` only exposes a compact item state; it does not expose the complete 90-day pack, composite-task structure, skill coverage, required/optional status, or recovery mode.
- `SubmitResult` is shared across activity types and has many optional fields. New endpoints should use activity-specific response schemas rather than expanding this loose shape indefinitely.

## 2. Current Pages Function entrypoints inspected

### `code/frontend/functions/api/[[path]].ts`
- Generic same-origin proxy forwards auth and RPC calls to Supabase using environment-provided URL and anon key.
- Removes the incoming cookie header and uses bearer authorization where present.
- Has attempt limits for certificate verification, payment-order lookup, admin user search, and device registration.
- The IP-ban precheck intentionally fails open if it cannot answer; it is defense-in-depth, not a guaranteed write barrier.
- It does not provide a complete centralized schema validation layer for all RPC payloads.

### `code/frontend/functions/api/bot.ts`
- `bot_begin` is the admission and context RPC; if it fails, the handler returns unavailable.
- `bot_help_blocked` is queried after usage reservation. If that RPC fails, the handler catches the error and continues to the model. This is the documented fail-open assessment/challenge gate.
- `bot_finish` errors are swallowed; the answer may be returned even when usage completion did not persist.
- Provider timeout is 12 seconds and provider secrets remain in server environment.
- Follow-up implementation must make the restricted-help gate fail closed and make usage completion durable/idempotent without double charging or leaving stale reservations.

### `code/frontend/functions/api/chat-image.ts`
- Requires a bearer session and validates the current user through Supabase Auth.
- Limits uploads to 2 MiB, checks MIME and file signature, reserves quota, uploads to the private bucket, then calls `chat_image_send`.
- If the upload succeeds but `chat_image_send` fails, the object can remain orphaned; reservation release alone does not delete the object.
- GET uses `chat_image_open` before fetching the object, but the inspected Storage policy separately allows broad authenticated reads from the private bucket. The authorization design must be enforced at Storage level or direct reads must be prevented.
- Add tests for all failure points and actual Supabase Storage policy behavior.

### `code/frontend/functions/api/receipt.ts`
- Requires a bearer session, validates the current user, validates order UUID, limits uploads to 5 MiB, and checks image signatures.
- Reserves quota, uploads, then calls `payment_mark_receipt`.
- If stamping the order fails after upload, the object may remain orphaned.
- GET delegates to `admin_receipt_open` and streams the authorized object.
- Add compensation/reconciliation and actual Storage integration tests.

### Deployment boundary warning
`code/proxy/worker.js` is a separate standalone Worker with a narrower explicit allowlist and a separate test file. The repository handoff does not prove that it is deployed or is the active browser path. Do not apply findings from its test suite to the Pages Function proxy without deployment evidence.

## 3. Existing social and account backend responsibilities (from Phase 0 source audit)

The inspected repository contains source for authentication, profiles, follows, feed posts, comments, reactions, polls, messaging, communities, notifications, admin/moderation, XP, achievements, learning, and the 3D robot.

Important boundaries:
- Feed client currently models text posts, polls, reposts, comments, reactions, and scheduling; no active feed media upload route was found in the inspected frontend/API surface.
- Stories/Reels/Explore are not present as frontend routes/modules in the inspected branch. A later backend implementation must not invent them as shipped features.
- Multiplayer is currently gated to Bus Complete; solo games cannot be assumed to have a multiplayer engine.
- Current points/score functions accept client-provided score values within bounds in sampled SQL. Server authority or replay-resistant proof is required before treating competitive scores as trustworthy.
- Account closure has a UI password prompt but the inspected final RPC signature does not enforce fresh password reauthentication. Treat as a high-priority account-security fix, not a UI-only task.
- Scheduled post cancellation is owner-scoped and future-only. FK cascades remove related poll/vote/comment/reaction rows; however the scheduled-poll cancellation case is not directly tested. Post undo does not restore poll/votes/reactions from its current snapshot.

## 4. Current test evidence map

| Existing test | What its source covers | What it does not prove |
|---|---|---|
| `t081_resource_control.mjs` | Owner/AAL2 settings, upload reservations, quota, exact object size/path, fail-closed when storage usage unavailable | Real Supabase Storage RLS evaluation, deployed bucket config, actual object upload/read |
| `t084_supported_multiplayer_only.mjs` | Rejects unsupported multiplayer games; creates/joins/lists Bus Complete room | Score authenticity, duplicate XP idempotency, concurrent XP cap |
| `t085_scheduled_post_management.mjs` | Owner-only future scheduled-post listing/cancellation and anonymous denial | Scheduled poll cancellation cascade, orphan media cleanup |
| `t008_bot.mjs`, `t053_bot_families.mjs` | DB-side bot quotas, masking, role/AAL2 settings, no-answer and usage logic | Pages handler behavior when `bot_help_blocked` RPC fails |
| `t015_points.mjs` | Sequential daily XP cap and once-per-day treasure claim | Concurrent cap race and repeated game-score XP race |
| `t068_scheduled_posts.mjs` | Valid scheduled poll creation | Invalid/blank/overlong option negative cases and trimming persistence |
| `t046_account_retention.mjs` | Account retention, session revocation, restore and purge | Fresh password/recent-auth requirement and frontend/RPC argument compatibility |

These test files were read, not executed in this environment. PGlite source tests do not replace live Supabase Auth, Storage, or Cloudflare runtime verification.

## 5. Immediate backend preparation queue

1. Create a complete client RPC → SQL function → grants/RLS → tests map for all frontend domains.
2. Map every Pages Function to its deployed route and environment binding.
3. Add test plans for the identified fail-open, orphan cleanup, XP concurrency, score authenticity, account reauthentication, and Storage direct-read cases.
4. Add runtime-validated contracts for learning activity payloads and results.
5. Resolve the 90-day activity-count limit without dropping atomic activity IDs.
6. Keep Mouth Coach animation metadata and speech evaluation as separate service capabilities.
7. Establish a backend lockfile and reproducible Node baseline before running the test suite.
8. Do not apply schema or permission changes until the full RLS/migration review and approval gate are complete.

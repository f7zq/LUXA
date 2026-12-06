# LUXA API Contracts — Draft

**Status:** Contract preparation; not an implementation claim.

## Contract rules

Every API/RPC contract must define:

- Stable operation name and owner (frontend, Pages Function, SQL function).
- Authentication requirement and exact authorization predicate.
- Request schema, limits, normalization, and rejected input cases.
- Response schema with nullable/optional fields explicitly distinguished.
- Error codes that do not leak secrets or private record existence.
- Pagination and deterministic ordering where lists can grow.
- Idempotency behavior for retries and duplicate submissions.
- Rate-limit and abuse controls.
- Audit/telemetry behavior for sensitive actions.
- Tests for anonymous, owner, recipient, unrelated user, blocked user, staff, stale session, malformed input, and backend failure as applicable.

The frontend must not decide whether a learner has unlocked a lesson, passed a test, earned XP, mastered an item, or may access another user's private data. These decisions belong to trusted server-side logic.

## Existing learning client surface observed in `code/frontend/src/learn/api.ts`

The following are existing client wrappers in the inspected source. This inventory does not certify the underlying SQL function's current security or runtime behavior.

| Domain | Existing client operations |
|---|---|
| Learning overview | `learn_overview`, `learn_today`, `week_stamps`, `learn_units`, `learn_unit` |
| Lessons and practice | `learn_open`, `learn_start`, `practice_start`, `practice_answer` |
| Tests | `test_start`, `test_submit`, `test_retry`, `test_touch`, `test_leave` |
| Reviews and weaknesses | `review_due`, `review_answer`, `weakest`, `weakest_practice`, `mistakes_list`, `placement_easier` |
| Personal learning tools | `note_set`, `fav_toggle`, `flash_deck`, `flash_mark`, `flash_themes` |
| Drills and speed | `drill_new`, `drill_check`, `speed_start`, `speed_answer`, `speed_finish` |
| Community Q&A | `q_ask`, `q_list`, `q_get`, `q_answer`, `q_vote`, `q_accept` |
| Team practice | `squad_today`, `squad_submit`, `squad_vote` |
| 90-day curriculum | `curriculum_today`, `curriculum_day_view`, `curriculum_day_start`, `curriculum_day_submit` |
| Placement | `comp_start`, `comp_submit` |

Other social/account APIs must be inventoried from the current frontend, Pages Functions, SQL migrations, and tests before defining any new contract.

## Contract gaps to close

1. Several TypeScript wrappers use casts such as `as Promise<T>`; a cast is not runtime validation.
2. `LessonCard.payload` is `Record<string, unknown>`, so activity payloads do not yet have a discriminated, validated schema at the client boundary.
3. The proposed 90-day JSON pack, lexicon map, story catalogue, media manifest, and Mentor rules do not yet have a verified adapter into the runtime.
4. Error response shapes and retry/idempotency rules must be checked across the actual RPC functions.
5. A complete map from client wrapper to SQL implementation, grants, RLS, and tests remains required.

## Proposed shared envelope

Use this only for new HTTP endpoints where an envelope is useful; do not wrap existing RPC responses without a compatibility plan.

```ts
export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "NOT_READY"
  | "TEMPORARILY_UNAVAILABLE"
  | "INTERNAL";

export type ApiError = {
  code: ApiErrorCode;
  message: string; // safe, user-facing; no SQL/provider internals
  retryable: boolean;
  request_id: string;
};

export type ApiResult<T> =
  | { ok: true; data: T; request_id: string }
  | { ok: false; error: ApiError };
```

## Required validation behavior

- Validate unknown JSON at the server boundary; never trust TypeScript types supplied by a browser.
- Normalize human text consistently (Unicode normalization, trim, length, control characters) while preserving the original text only when product requirements explicitly require it.
- Validate arrays by both item count and per-item size.
- Reject unknown enum values rather than silently coercing them.
- Use integer/range checks for scores and counters; reject NaN, infinity, negative values, and oversized payloads.
- Use server timestamps for rewards, review scheduling, and assessment completion.
- Use stable IDs rather than display strings as foreign keys.
- Avoid leaking whether a private resource exists to unauthorized callers.

## Frontend integration checklist

- API method matches an implemented server contract.
- Request and response are runtime-validated.
- Authentication refresh and retry behavior cannot duplicate a write.
- Loading, empty, permission-denied, validation-error, retry, and success states exist.
- No score, XP, progress, role, or privacy decision is computed only in the browser.
- Contract test covers the exact response shape consumed by the page.

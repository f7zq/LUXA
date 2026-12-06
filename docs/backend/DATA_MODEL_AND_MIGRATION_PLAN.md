# LUXA Data Model and Migration Plan

**Status:** Design notes only. No SQL is approved or included here.

## Existing architecture to preserve

- Supabase PostgreSQL is the primary persistent data store.
- Existing SQL migrations define schemas, RPC functions, constraints, triggers, grants, RLS, and Storage policies.
- Cloudflare Pages Functions provide same-origin API/proxy and selected upload/bot flows.
- The frontend consumes server operations through typed RPC wrappers.
- PGlite tests build an in-memory database from the migration chain; this is useful regression coverage but is not a substitute for staging Supabase verification.

## Data domains to map before changing schema

| Domain | Existing product responsibility | Backend preparation required |
|---|---|---|
| Identity and sessions | Authentication, MFA, session management | Trace auth lifecycle, token handling, revocation, CSRF/XSS boundaries |
| Profiles and relationships | Profiles, follows, blocks, privacy | Verify visibility predicates on every list/detail query |
| Feed and publishing | Posts, polls, comments, reactions, scheduling | Validate owner scope, moderation, undo semantics, media lifecycle |
| Messaging | Rooms, members, messages, private images | Verify membership on reads, writes, attachments, and Storage direct access |
| Communities | Membership, roles, community activity | Verify role transitions, bans, private group access |
| Games and rewards | Game sessions, results, XP, leaderboards | Server-authoritative result validation and idempotent rewards |
| Learning | Activities, sessions, progress, tests, reviews | Item-level evidence, mastery, adaptive schedules, content adapters |
| Media assets | Audio, images, animation, voice submissions | Manifest IDs, authorization, retention, signed reads, orphan cleanup |
| Notifications | In-app notifications and counters | Ownership, deduplication, unread state, pagination |
| Admin and moderation | Privileged review and settings | AAL2, role checks, audit trails, least privilege |

This is a domain map, not a claim that all listed tables or features have the same schema names.

## Learning data model requirements

A learner's progression should be reconstructable from server-owned evidence. The eventual model must distinguish:

- Content item identity and version.
- Original source CEFR metadata versus LUXA learning band.
- Attempt/session identity and the specific activity/item version.
- Skill demonstrated (vocabulary, grammar, listening, speaking, reading, writing, pronunciation, interaction, creativity).
- Answer/response evidence and scoring rubric version.
- Confidence/guessing signal where supported; guessed recognition must not count as full production mastery.
- Mastery state and the evidence supporting it.
- Review due time, interval, lapse count, and schedule version.
- Adaptation decision, reason, and algorithm version.
- Catch-up/recovery state and prerequisite dependency.
- Audio/visual asset identity and review/publication status.

Avoid storing sensitive raw voice recordings by default. If raw speech must be processed, specify consent, retention, deletion, encryption, access, and provider/model boundaries first.

## Social media lifecycle requirements

For every uploaded asset, design the full lifecycle:

1. Authenticate and authorize the uploader.
2. Reserve quota and create a short-lived upload intent.
3. Validate size, content signature, media type, dimensions/duration where relevant.
4. Upload into a non-public/private location.
5. Finalize through a server RPC that checks ownership and reservation.
6. Attach to a post/story/reel/message only after the relevant moderation and authorization checks.
7. Generate authorized read URLs or enforce Storage RLS independently of a route-only check.
8. On any failed finalize step, compensate by deleting the orphan or enqueueing a durable cleanup task.
9. Reconcile expired reservations and orphaned objects idempotently.
10. Enforce deletion, retention, report, and moderation behavior.

No media route should be advertised as ready until every step is implemented and tested.

## Migration safety rules

- Never edit an already-applied migration.
- Add forward-only migrations with clear preconditions and postconditions.
- Inspect the complete current schema and migration head before drafting SQL.
- Include rollback/compensation notes; do not promise rollback when data transformations are irreversible.
- Make data backfills resumable and idempotent.
- Preserve existing IDs and rows; no destructive cleanup without explicit approval.
- Add RLS, grants, indexes, constraints, and SECURITY DEFINER search_path explicitly where needed.
- Test migrations twice where the harness expects repeatability, and test against a disposable staging database before production.
- Include negative authorization tests for every new read/write path.
- Never store real credentials, production dumps, or personal user data in Git.

## Compatibility gate

Before a migration is proposed:
- List every frontend/API consumer affected.
- State whether the change is additive or breaking.
- Provide a data backfill plan if needed.
- Provide old-client compatibility behavior.
- Add PGlite tests and a staging verification checklist.
- Obtain explicit approval before applying any migration to a shared or production database.

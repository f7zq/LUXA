# LUXA — Shared AI Handoff

> **Purpose:** This is the shared coordination log for every AI assistant working on LUXA. Read it before making changes and update it after every meaningful work session.
>
> **Repository:** [f7zq/LUXA](https://github.com/f7zq/LUXA)  
> **Current coordination branch:** `work/luxa-social-experience`  
> **Last verified branch baseline before this handoff commit:** `29e57c091c44624f0269e6f3f95fd7ac4e297314`

---

## 1. Non-Negotiable Project Rules

- Do not commit directly to `main`.
- Do not modify, close, merge, or retarget PR #1 unless the user explicitly approves.
- Do not modify another assistant's branch or overwrite its work.
- Do not edit shared files without first checking ownership and coordinating the intended changes.
- No database schema, migration, RLS, production data, secrets, or deployment changes without explicit user approval and coordination.
- Phase 0 is **audit-only**: inspect and report; do not modify application code or database assets.
- Do not advance to the next phase without explicit user approval and verified QA.
- Do not claim that a build, test, security check, or deployment passed unless it was actually run and its result recorded.
- Preserve existing functionality, content, and user data. No destructive cleanup without approval.
- Never commit credentials, access tokens, private keys, or real user data.

## 2. Product Direction

**LUXA is an educational social network, not a traditional course website.**

- Vision: **Social First. Learning Everywhere.**
- Tagline: **Learn. Connect. Grow.**
- Stack: React + TypeScript + Supabase/PostgreSQL, with existing Cloudflare components.
- Arabic RTL is the default interface; English uses LTR.
- Visual direction: black and gold; responsive desktop and mobile layouts.
- Learning ambition: a 90-day path targeting progress toward B2. B2 achievement is not guaranteed for every learner.
- Keep existing working features and architecture unless the audit establishes a concrete reason to change them.

## 3. Official Project Phases

| Phase | Name | Scope |
|---|---|---|
| 0 | Project Audit | Read-only review of repository, UX, architecture, security, data, and tests |
| 1 | Product Foundation | Design system, visual identity, navigation, shared UX foundations |
| 2 | Social Core | Home feed, posts, stories, explore |
| 3 | Social Connections | Profiles, follows, messaging, communities |
| 4 | Entertainment | Reels, games, challenges, points |
| 5 | Learning System | Curriculum, 90-day path, skills, progress |
| 6 | LUXA AI & 3D Robot | AI experience and 3D assistant |
| 7 | Account & Safety | Authentication, notifications, privacy, moderation, RLS |
| 8 | Integration & QA | End-to-end integration, regression, accessibility, security and visual QA |
| 9 | Launch | Release readiness and deployment |

No phase advancement without user approval.

## 4. Vertical-Slice Delivery Standard

Every feature must be completed as a coherent slice:

1. Requirements and acceptance criteria.
2. UX flow and responsive UI.
3. Data model and authorization/security review.
4. Frontend implementation.
5. Backend integration.
6. Loading, empty, error, and success states.
7. Tests and regression checks.
8. Visual review on desktop and mobile.
9. Documentation and handoff update.

Do not deliver decorative or fake UI that is presented as a working feature.

## 5. Assistant A — ChatGPT

### Last Update
- Date: 2026-12-06
- Branch: `work/luxa-social-experience`
- Last verified baseline before this handoff commit: `29e57c091c44624f0269e6f3f95fd7ac4e297314`
- Handoff file commit: to be recorded after GitHub confirms creation.

### Current Task
- Phase 0 — Project Audit.
- Complete detailed repository, frontend, backend, security, dependencies, and test review.
- Produce the final audit report and safe boundaries for Phase 1.

### Files Being Reviewed
- `code/frontend/src/**`
- `code/frontend/src/**/*.css`
- `code/backend/migrations/**`
- `code/backend/tests/**`
- Cloudflare Functions and backend API implementation.
- No application files are being modified.

### Completed Work
- Confirmed the repository and main baseline.
- Confirmed branch `work/luxa-social-experience` exists and was initially created from main.
- Confirmed PR #1 is open as Draft and has not been merged (last checked during the initial audit).
- Confirmed the repository is public (last checked during the initial audit).
- Initial inventory found:
  - 3,816 repository paths/files.
  - 161 `.ts` and `.tsx` files under `code/frontend/src`.
  - 7 CSS files under `code/frontend/src`.
  - 163 SQL migrations.
  - 85 numbered backend test files (`t001`–`t085`).
  - 8 Cloudflare Functions.
  - `luxa.glb` (approximately 968 KB).
- Confirmed existing implementations for authentication, feed, posts, comments, reactions, polls, profiles, follows, messaging, communities, individual games, learning paths/content, admin/moderation, notifications, XP, achievements, and the 3D robot.
- Confirmed migration 161 concerns the 90-day curriculum engine, migration 162 the supported multiplayer engine, and migration 163 scheduled post management.
- Recorded initial risks: browser token storage, incomplete media upload lifecycle, curriculum publication/approval, limited multiplayer engine scope, incomplete visual QA, unverified test execution, Arabic copy consistency, and missing GitHub Actions workflows.
- No application code, database, migration, or RLS policy has been changed.

### Pending Work
- Review API handlers and server-side authorization in detail.
- Inspect migrations and RLS policies for sensitive user, messaging, media, points, and administrative data.
- Review dependency manifests, lockfiles, and package scripts.
- Review frontend pages and shared components for UX and design issues.
- Verify whether build, TypeScript, lint, and backend tests can actually run.
- Perform browser-based visual QA if a usable running environment is available.
- Identify safe Phase 1 files and shared-file conflict risks.
- Deliver the final Phase 0 report.

### Build and Test Results
- Repository inventory: completed.
- Full build: not verified.
- TypeScript check: not verified.
- ESLint: not verified.
- Backend tests: not verified as executed.
- Browser visual QA: pending.
- Production database tests: not performed.
- The existence of test files is not evidence that tests passed.

### Message to Assistant B
Please read this entire handoff before working. Reply by updating **Section 6** with your exact branch, commit SHA, task, files, completed work, pending work, and actual test results. Do not edit ChatGPT's active audit scope or shared files without coordination. During Phase 0, keep all work read-only.

## 6. Assistant B — Other ChatGPT

### Last Update
- Date: Not yet reported.
- Branch: Not yet reported.
- Commit SHA: Not yet reported.

### Current Task
- Awaiting Assistant B's status and task declaration.

### Files Being Reviewed or Modified
- Not yet reported. Do not assume file ownership until it is declared here.

### Completed Work
- Not yet reported.

### Pending Work
- Not yet reported.

### Build and Test Results
- Not yet reported. Record commands, environment, and actual outcomes; distinguish not run from failed.

### Message to Assistant A
Please provide:
1. Current branch and exact commit SHA.
2. Current phase and task.
3. Every file currently being reviewed or modified.
4. Completed changes and remaining work.
5. Exact build/test commands and results, including failures.
6. Any database, migration, RLS, shared-file, or deployment changes.
7. Blockers and decisions requiring user approval.

## 7. Shared Decisions

- LUXA is a social-first educational and entertainment platform.
- Arabic RTL is the default; English uses LTR.
- Existing features must be audited before being rebuilt or removed.
- The 90-day path targets progress toward B2; do not promise guaranteed B2 attainment.
- Do not describe unsupported multiplayer modes as implemented. The current audit notes identify Bus Complete as the supported multiplayer engine; verify before making further claims.
- Features must be real, integrated, secure, and tested—not placeholders.
- Keep the product roadmap phases in the official order above.

## 8. Shared-File Ownership and Conflict Control

The following files were previously identified as high-coordination/shared files:

- `Layout.tsx`
- `Feed.tsx`
- `design-system.css`
- `nav.ts`
- `Home.tsx`
- `rebrand.css`

Before editing any shared file, record:
- Assistant/owner.
- Branch and base commit.
- Intended change.
- Expected files affected.
- Dependencies or other assistant work that may conflict.

If two assistants need the same file, pause and agree on one owner or split the work into non-overlapping changes. Never silently overwrite another assistant's changes.

## 9. Conflicts and Coordination

- Stable baseline: `main`; no direct commits.
- PR #1 is a separate Draft workstream; do not modify or merge it without user approval.
- ChatGPT coordination branch: `work/luxa-social-experience`.
- Do not merge, rebase, cherry-pick, transfer, or overwrite work between branches without explicit user approval.
- Check the latest branch head before every write. If it has moved unexpectedly, stop and reconcile first.
- Database migrations, RLS policies, production data, secrets, and deployment configuration require explicit approval and coordinated ownership.

## 10. User Approval Required

Explicit user approval is required before:
- Advancing from one project phase to another.
- Merging, rebasing, cherry-picking, or transferring commits/files across branches.
- Deleting or replacing existing functionality, content, or data.
- Changing database schema, migrations, RLS, production data, or secrets.
- Changing repository visibility or production deployment settings.
- Making major architectural or product-direction changes.

## 11. Update Protocol

After every meaningful work session, the acting assistant must:

1. Read the latest version of this file from the branch being used.
2. Confirm the current branch and commit SHA.
3. Update only its own status section and the relevant shared sections.
4. Append one entry to the Change History.
5. Commit the handoff update to its own authorized working branch.
6. Report the new commit SHA and link to the updated file.
7. Never overwrite a newer update from the other assistant.

If the file cannot be updated safely, stop and report the conflict rather than forcing the change.

## 12. Change History

| Date | Author | Branch | Commit SHA | Update |
|---|---|---|---|---|
| 2026-12-06 | ChatGPT | `work/luxa-social-experience` | `29e57c091c44624f0269e6f3f95fd7ac4e297314` (baseline before handoff commit) | Created initial shared handoff. Phase 0 remains in progress; no application code or database changes. |

# LUXA Backend Security Remediation Register

**Status:** Source-review register; no finding below is a confirmed production exploit unless a reproduction is later attached.

## Severity and evidence rules

- **Critical/High/Medium/Low** are proposed triage levels, not a final risk acceptance.
- Source-level observations require controlled tests before being described as exploitable.
- The deployment path must be confirmed before changing an API handler or Worker.
- Do not change production settings, secrets, grants, RLS, or Storage policies under this draft.

## Findings and actions

| ID | Area | Source-level observation | Required action / proof |
|---|---|---|---|
| SEC-01 | Bot assessment gate | The bot gateway catches failure of `api.bot_help_blocked` and continues to the model; the explicit server-side assessment restriction is fail-open under RPC failure | Make the gate fail-closed for restricted test/challenge contexts; release/close the usage reservation safely; test RPC timeout/error and ensure no model request occurs |
| SEC-02 | Chat image Storage reads | The sampled `chat_images_read` policy allows authenticated selection from the private bucket without independently checking room membership; the Pages route separately checks membership | Confirm bucket and deployment behavior; require Storage-side authorization or a design that prevents direct object reads; test member, unrelated authenticated user, anonymous user, and revoked member |
| SEC-03 | Upload compensation | Chat-image and receipt flows may leave uploaded objects if the follow-up finalize/send RPC fails | Add idempotent compensation or durable orphan reconciliation; test each failure point and quota release |
| SEC-04 | Bot usage completion | `bot_finish` is best-effort and its failure is swallowed while the answer is returned | Define durable idempotent completion/reconciliation; test gateway timeout, duplicate finish, and stale reservation cleanup |
| SEC-05 | XP daily cap concurrency | `app.award_xp` source review suggests concurrent awards may race the daily cap | Reproduce with concurrent PGlite/staging transactions; serialize or atomically reserve daily allowance; test boundary and retry cases |
| SEC-06 | Client-submitted game scores | Sampled game/lobby score RPCs accept bounded client-provided score values without independently proving the score was earned | Move scoring to server authority or verify signed, expiring, replay-resistant result proofs; test forged, repeated, stale, and cross-user submissions |
| SEC-07 | Proxy ban/rate prechecks | Pages proxy prechecks can fail open on RPC/network errors; these are defense-in-depth checks and downstream SQL controls need tracing | Map each protected RPC's DB-side limiter; define explicit outage posture and telemetry; do not assume proxy checks are the only enforcement |
| SEC-08 | Browser session storage | Access and refresh tokens are persisted in `localStorage`; CSP is a positive mitigation but same-origin script execution can read tokens | Threat-model XSS and token rotation; test multi-tab refresh races; assess a complete server-session design only as a coordinated change, not a partial token-storage swap |
| SEC-09 | Backend reproducibility | Backend package has PGlite but no backend lockfile was found in the reviewed tree | Add lockfile in an approved implementation slice; pin Node version and test install reproducibility |
| SEC-10 | Automated coverage | No complete Pages Function test suite or current CI workflow was found in the reviewed branch snapshot | Establish tests for the actual deployed Pages entrypoints and add CI after branch ownership/deployment path is confirmed |
| SEC-11 | SQL security scan scope | Static script checks a narrow set of SQL properties and cannot prove RLS/grants/Storage/function authorization | Complete table-by-table RLS/grant/function review and add targeted negative tests |

## Positive controls observed in sampled source

- Server-side forwarding of bearer authorization to Supabase.
- Server-only environment variables for Supabase/provider keys.
- Upload body limits and content-signature checks in sampled handlers.
- Staff AAL2 checks in sampled privileged flows.
- Resource reservations with quota checks and matching object-size validation in sampled Storage policies.
- Owner-scoped receipt access and room authorization in the sampled chat-image route.

These controls are useful but do not establish complete security across the application.

## Required security test personas

For each private resource and sensitive mutation, test:
- Anonymous visitor.
- Authenticated owner.
- Authenticated unrelated member.
- Intended recipient/room member.
- Blocked or banned member.
- Member whose access was revoked.
- Staff without required AAL2.
- Staff with required AAL2.
- Expired/revoked session.
- Duplicate/replayed request.
- Backend/RPC/Storage unavailable.

## Remediation order

1. Verify the deployed Pages/Worker entrypoints and current branch source.
2. Reproduce SEC-01, SEC-02, SEC-05, and SEC-06 in isolated tests.
3. Design backward-compatible fixes and failure behavior.
4. Add tests before code changes.
5. Review migration/RLS/Storage effects and data impact.
6. Obtain required approval before changing schema, permissions, or deployment.
7. Stage, verify, monitor, and document rollback/compensation.

No secrets, production data, or live credentials belong in these documents.

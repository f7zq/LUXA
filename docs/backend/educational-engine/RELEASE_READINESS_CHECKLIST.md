# Educational Engine — Release Readiness Checklist

**Status:** Gate template; nothing is marked passed until evidence is attached.

## Product and learning
- [ ] Scope and learner-facing claims approved; no guaranteed B2 claim.
- [ ] Foundation/A1/A2/B1/B2 progression reviewed by qualified educator.
- [ ] Every activity has stable ID, revision, skill, CEFR intent, prerequisites, and completion evidence.
- [ ] Daily workload pilot completed; 45–59 new vocabulary senses/day risk addressed.
- [ ] Composite packs supported without dropping required activity IDs.
- [ ] Original Oxford CEFR metadata preserved separately from LUXA learning band.
- [ ] Speaking/listening/writing evidence included where level claims require it.

## Content and media
- [ ] Human review of words, examples, grammar, stories, translations, and answer keys.
- [ ] Rights/license/attribution recorded for every asset.
- [ ] Audio files checked for accent, quality, timing, and transcript alignment.
- [ ] Mouth Coach phoneme/viseme assets reviewed by pronunciation specialist.
- [ ] Missing assets degrade gracefully; no fake playback or scores.
- [ ] Official vs community content labels and revision history verified.

## Runtime and data integrity
- [ ] API contracts match actual frontend calls and backend handlers.
- [ ] Server is authoritative for progress, mastery, scores, rewards, and certificates.
- [ ] Idempotency and concurrency tests pass.
- [ ] Timezone, retry, offline, stale content, and partial completion cases pass.
- [ ] Data migration/rollback plan reviewed separately; no production action implied here.

## Privacy, security, and safety
- [ ] RLS, grants, Storage, function authorization, and private search rechecked.
- [ ] Blocks, mutes, private communities, and visibility rules enforced server-side.
- [ ] Voice/audio consent, retention, deletion, and processing disclosure approved.
- [ ] Moderation and appeal workflows staffed and tested.
- [ ] Rate limits, abuse controls, audit logs, and secret handling reviewed.
- [ ] Accessibility and low-bandwidth fallbacks verified.

## Quality evidence
- [ ] Backend tests pass with exact commit and command recorded.
- [ ] Frontend lint/typecheck/build pass with exact commit and command recorded.
- [ ] Browser E2E and mobile/desktop responsive checks pass.
- [ ] Load/concurrency and failure-recovery tests pass where relevant.
- [ ] Metrics definitions and dashboards reviewed; privacy-safe.
- [ ] Open blockers and known limitations published.

## Release authorization
- [ ] Staging smoke test complete.
- [ ] Backup and restore procedure tested.
- [ ] Rollback owner and procedure confirmed.
- [ ] Explicit owner approval recorded for production migration/deployment.
- [ ] Release notes and support/escalation plan prepared.

**Rule:** A checked box must link to reproducible evidence. A plan, source inspection, or draft document is not a passing test.

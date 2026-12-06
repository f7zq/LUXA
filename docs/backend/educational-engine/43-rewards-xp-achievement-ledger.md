# 43 — Rewards, XP & Achievement Ledger

**Status:** Specification draft. Rewards are motivational product state, not evidence of CEFR proficiency.

## Ledger model
Use append-only award/reversal entries with source event, rule version, recipient, amount/type, idempotency key, timestamp, and audit reason. Current balance is a projection, never the source of truth. Do not allow arbitrary client balance writes.

## Award evaluation
Accept only server-validated source events (completed eligible activity, finalized fair game, approved milestone). Validate event uniqueness, eligibility, account state, reward rule version, caps, and prior award. Write ledger entry atomically with an outbox event. Retries return the prior award.

## Anti-farming
Apply per-source caps, repeat-attempt rules, cooldowns, and anomaly review. Do not punish learners automatically from one signal. Rewards should not encourage spam, unsafe social contact, excessive daily workload, or meaningless clicks.

## Reversals
A reversal is a new compensating ledger entry linked to the original award; never edit historical ledger rows. Require reason and authorization. Disputed results use the appeals process. A reversal must update projections and leaderboards idempotently.

## Achievements
Achievement definitions are versioned and have explicit criteria, visibility, and revocation policy. Evaluate from validated evidence. A public badge must not reveal private learning history or imply a formal qualification.

## Tests
Client-forged event rejected; duplicate award once; concurrent awards respect caps; reversal preserves history; deleted account privacy handled; achievement not granted from attendance alone; XP cannot directly promote CEFR level.

## Dependencies
Learning progress, games, missions, event contracts, moderation, privacy, leaderboard projections, notification.

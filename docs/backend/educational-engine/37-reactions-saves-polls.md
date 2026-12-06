# 37 — Reactions, Saves & Polls

**Status:** Specification draft.

## Reactions
Allow only a configured reaction vocabulary. Enforce one active reaction per actor/target (or explicitly versioned multi-reaction policy). Upsert/remove is idempotent. Counts are derived, eventually consistent, and never accepted from clients. Private target visibility applies to reaction lists and counts.

## Saves/bookmarks
A save is private to its owner by default. It must not notify the content author unless an explicit product decision says otherwise. Saved collections have separate visibility and deletion behavior. Search/feed ranking must not expose another user's saved items.

## Poll lifecycle
Poll configuration is immutable after first vote except for safe display edits. Define single/multiple choice, close time, anonymous/public result policy, eligibility, and whether vote changes are allowed. Validate options and maximum selections server-side. One voter has one canonical ballot per poll; idempotency prevents duplicate counts.

## Vote processing
Authorize poll visibility and open state → validate option IDs and selection count → enforce audience and anti-abuse limits → write ballot and update derived aggregate transactionally or via reliable projection → emit poll.vote_recorded. Never accept client totals or winner. Anonymous polls store only the minimum identity linkage needed for one-vote enforcement and retention obligations.

## Results and privacy
Respect poll creator's configured visibility. Do not show small-cohort results that can reveal a person's choice. After close, freeze ballot changes unless an explicit audited correction process applies.

## Tests
Duplicate reaction creates one edge; private save never public; closed poll rejects vote; forged option rejected; multiple-select cap enforced; concurrent votes count once; hidden poll cannot leak via totals; vote-change policy consistent.

## Dependencies
Posts, identity, privacy, moderation, social graph, event contracts, analytics.

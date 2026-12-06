# 25 — People, Communities & Learning Discovery

**Status:** Specification draft.

## Surfaces
People suggestions, community/group discovery, learning-partner suggestions, events/challenges discovery. Each surface has distinct eligibility and ranking policies.

## Inputs
Viewer ID; explicitly declared interests and learning goals; optional verified skill evidence; language preference; candidate public profile fields; community visibility/membership rules; blocks, mutes, dismissed suggestions, report/safety state; opt-out settings.

## Eligibility first
Exclude blocked/suspended accounts, private profiles not discoverable by viewer, communities the viewer cannot discover, dismissed candidates during cooldown, and candidates who opted out. Do not expose private membership, exact activity times, email, phone, or hidden profile fields.

## Matching
Use declared interests, compatible goals, shared public communities, language practice preferences, and appropriate skill compatibility. Skill compatibility is a soft matching signal, not a judgment of worth. Do not infer identity or sensitive traits. Availability must be explicitly published, not inferred from online status.

match_score = weighted_sum(declared_interest_overlap, goal_compatibility, language_fit, activity_fit, level_fit)

Normalize features; store model version and human-readable reason codes. Weights require pilot calibration.

## User control
Suggestions are recommendations only. Never auto-follow, auto-friend, auto-join, or auto-message. Provide dismiss, mute, block, report, and “why am I seeing this?” controls. Repeated dismissal reduces recurrence.

## Learning partner safeguards
Match only users who opted in. Apply age-appropriate safety rules, avoid exposing contact details, provide report/block controls, and do not recommend private one-to-one contact where safety policy disallows it. Do not claim a suggested partner is verified or safe without a real verification process.

## Pseudocode
Load viewer settings → build public candidate pool → enforce visibility/block/opt-out gates → compute compatible features → apply diversity/exposure caps → return limited suggestions with reasons → record impressions/dismissals idempotently.

## Tests
Private profile hidden; private community membership not leaked; blocked users never suggested; opt-out respected; dismissal cooldown works; no auto-follow; no sensitive attributes in features; empty candidate pool returns useful empty state; pagination stable; impressions deduplicated.

## Dependencies
Identity, privacy/visibility, relationships, communities, moderation, event contracts, feed ranking.

# 44 — User Preferences & Privacy Controls

**Status:** Specification draft. Preference state is a policy input and must be enforced at the server boundary.

## Preference domains
Profile discoverability, audience defaults, follow/message permissions, activity visibility, read receipts, online status, notification channels, autoplay/data saver, personalization, analytics consent where required, language/locale, timezone, accessibility settings, and account export/deletion requests.

## Resolution algorithm
Load authenticated user's current preference version → resolve defaults and explicit overrides → apply legal/platform safety requirements → apply relationship/block rules → return a capability/policy snapshot. Missing preference state uses conservative privacy defaults. Client-only toggles do not count as enforcement.

## Change handling
Validate allowlisted keys and value types. Require re-authentication for high-risk security settings. Use optimistic versioning to avoid lost updates. Changes to visibility, discoverability, or consent emit events that invalidate relevant caches, indexes, suggestions, notification queues, and analytics eligibility.

## Consent and purpose
Record what was consented to, purpose, policy version, timestamp, and withdrawal. Consent for voice capture, external AI processing, email, push, and analytics must not be bundled into one blanket switch. Withdrawal stops future processing where applicable and starts the documented deletion/retention workflow.

## Privacy defaults
Private message previews hidden on lock screens by default; exact activity times and online status opt-in; saved items private; profile fields individually controlled; personalization opt-out respected. Do not use sensitive traits to personalize feeds or recommendations.

## Tests
Missing preferences fail private; opt-out removes user from new experiments; consent withdrawal stops new voice processing; privacy change invalidates cached search/feed; unauthorized user cannot read settings; stale update rejected; channel consent independent.

## Dependencies
Identity/profile, social graph, messaging, notifications, analytics, search, media processing, retention/deletion policy.

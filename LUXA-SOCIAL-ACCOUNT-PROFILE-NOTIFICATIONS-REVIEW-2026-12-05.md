# LUXA social/account/profile review — 2026-12-05

## Scope reviewed
Source-level inspection of the current `main` branch and the six screenshots supplied in the conversation. This pass focuses on account entry points, public member profiles, feed publishing/rendering, and notifications.

## Implemented on this branch
- Added a persistent notification shortcut to the signed-in top bar, with an unread badge sourced from the existing server notification list. The count refreshes on entry and every 30 seconds; the request is cancelled from updating state after unmount/sign-out.
- Styled the top-bar notification shortcut and unread badge, including compact mobile sizing.
- Made feed list loading race-safe: an older in-flight initial feed request can no longer replace the list after a successful publish.
- Added duplicate protection when prepending a newly published post.
- Guarded pagination against repeated concurrent clicks, deduplicated appended posts, and exposed a busy state on the load-more control.
- Improved responsive wrapping and long-text handling in profile editing and profile post sections.

## Architecture findings
- There is one authentication provider and one sign-in/register flow (`AuthProvider`, `/login`, `/register`).
- `/account` is the authenticated account/settings center; `/u/:username` is a public member profile. These are different views of the same identity, not two authentication systems. The signed-in header avatar already routes to `/account`.
- Account appearance currently has a separate `/account/style` screen. The server migration `028_profile_style.sql` only persists an avatar frame and display-name color. The public profile editor currently persists display name, bio, and location visibility. The inspected schema/API does not currently provide profile avatar upload or editable cover persistence. A full cover/avatar editor must not be faked in the UI; it requires a real storage/API/database implementation and access rules.
- The profile page also exposes learning metrics, achievements, social counts, and duels. Those should remain sections of the public profile, not duplicate account settings.
- Notifications currently have a dedicated `/notifications` route. This pass adds top-bar access rather than duplicating the notification center on every page.

## Feed publication visibility: source-level finding
- The composer calls the authenticated `post_create` RPC and inserts the returned post into local state after success.
- The initial `feed_list` request was able to resolve after the publish request and replace the local list. This is now guarded by a request generation counter.
- Pagination now prevents concurrent duplicate requests and de-duplicates returned post IDs.
- This does not yet prove that every published post is visible to every other account after deployment. That depends on server-side `feed_list` visibility rules, moderation/pending status, RLS/RPC behavior, and production configuration. Those need multi-account integration/browser checks against a staging backend.

## Not yet verified
- No production build, ESLint run, browser QA, mobile-device QA, or deployed Supabase test was run in this pass.
- No backend migrations or production settings were changed.
- No avatar/cover upload feature was added because the inspected API/schema does not support it.
- Screenshot-based issues are only partially addressed; a full route-by-route visual review remains.

## Next required QA
1. Run frontend architecture, translation, UI-contract, TypeScript, lint, and production build checks with dependencies installed.
2. In staging, publish as account A and verify the post appears for A and account B in all-feed, following-feed where applicable, and the author's public profile.
3. Test moderation/pending posts, scheduled posts, polls, reposts, pagination, and refresh/back navigation.
4. Verify notification badge count, read-all, grouped reads, quiet hours, muted kinds, and unread state across navigation and sessions.
5. Test profile edit/save/cancel and visibility settings as owner and visitor, plus RTL/LTR at mobile/tablet/desktop widths.
6. Implement avatar and cover editing only after a secure storage upload path and server-side validation are designed.

# LUXA Community Composer UI Update

Date: 2026-12-05

## Updated files
- `code/frontend/src/feed/Feed.tsx`
- `code/frontend/src/feed/strings.ts`
- `code/frontend/src/rebrand.css`

## Implemented
- Rebuilt the community post composer as a social-style card with author identity, community audience label, larger writing area, clear character counter, and responsive tool groups.
- Added a styled poll editor with 2–4 options, option removal, and add-option control.
- Replaced the plain preview box with a feed-like post preview showing author, body, poll choices, and social actions.
- Kept emoji insertion, draft persistence, server-side publishing, poll creation, and scheduled publishing wired to existing APIs.
- Improved publishing button disabled/loading states and prevented submission when a poll has fewer than two non-empty options.
- Reworded the image-upload note and left image upload explicitly disabled because no working image-upload flow is wired into feed posts.
- Added Arabic and English strings; maintained RTL/LTR through existing application direction handling.

## Existing backend verified by source inspection
- `api.post_create` supports body, poll options, and `p_scheduled_for`.
- Migration `152_premium_entitlements_capacity.sql` defines scheduled post support and validates the schedule window.
- Backend test `t068_scheduled_posts.mjs` covers scheduling and poll scheduling.
- Feed post image upload is not implemented in this composer; image action is intentionally disabled.

## Checks
- Translation dictionary check: PASS.
- Architecture check: PASS.
- TypeScript/JSX syntax transpilation for `Feed.tsx` and `strings.ts`: PASS.
- Full `npm run build`: BLOCKED because frontend dependencies are not installed (`@types/node` and `vite/client` type definitions missing). No successful production build is claimed.
- Browser visual test: NOT RUN.
- Deployment: NOT PUBLISHED; changes are in this local working copy only.

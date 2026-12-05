# LUXA vNext — build notes

## Implemented in this pass

- Replaced the previous navy/gold visual skin with a teal, slate and soft-neutral identity.
- Replaced the text-only brand mark with a new connected-node L mark and a new wordmark treatment.
- Rebuilt the public landing page around the social-learning product promise.
- Changed the signed-in `/` route to open the social feed directly and redirected successful sign-in/profile-completion flows to that feed.
- Rebuilt the authenticated shell: labeled left navigation, search entry, profile/messages/notifications actions, and a discovery rail on wide screens.
- Updated the public profile presentation with a cover, avatar, follow action, follower/following counts and learning-achievement sections.
- Replaced the site favicon and PWA app icons/manifest name to match the new visual identity.
- Simplified mobile navigation to the six most-used destinations and removed the guest bottom bar.
- Changed the community navigation destination to the community hub so it is distinct from the home feed.
- Limited the floating robot to learning and games routes so it does not cover the feed, profiles or private messages.
- Routed feed draft persistence through the safe storage wrapper, which fails softly when browser storage is blocked.
- Added `frontend/check.sh` for lint + production build and `backend/tests/run-all.mjs` to run every numbered backend test in a separate process.

## Existing capabilities retained

This pass keeps the existing authentication, learning paths, games, community, profile, chat, payment, moderation, certificates, points, bot APIs, migrations and Cloudflare functions. It is a visual/product-shell rebuild, not a replacement of the backend or database schema.

## Not implemented yet

These require backend/API/storage work and must not be presented as active features just because the new design refers to them:

- Image/video upload inside feed posts.
- Member-uploaded profile cover/photo storage lifecycle.
- Owner-controlled infrastructure tier switch connected to the actual storage provider and quota enforcement.
- Final Free/Premium entitlement matrix across every feature.
- Full new mascot artwork/animation and mascot minimization controls.

## Validation status

- TypeScript/TSX transpile syntax check: passed for the modified TSX files.
- CSS parser check: passed for the new rebrand stylesheet and existing shared stylesheets.
- `sh -n frontend/check.sh`: passed.
- `node --check backend/tests/run-all.mjs`: passed.
- Full Vite/TypeScript type build and automated lint/tests: not run; `npm ci` did not complete in the available environment. The existing `frontend/dist/` is the previous build and does not contain these vNext source changes. Rebuild before deployment.

Run `cd frontend && npm ci && npm run check`, then `cd ../backend && npm install && npm test` before deployment.


## Initial implementation work after owner approval

- Corrected the learning roadmap's hard-coded level display: it now renders the levels and progress returned by the server, including Foundation, and no longer advertises unsupported C1.
- Rewrote the Arabic learning-module interface strings in Modern Standard Arabic.
- Expanded the solo arcade catalogue from 8 to 10 English-learning games while preserving existing game IDs and score history: the arithmetic and number-pattern games are now Vocabulary Sprint and Sentence Builder; Definition Match and Listen and Choose were added.
- Added browser speech playback for the listening game and sentence reconstruction from dictionary examples.
- Added migrations 157–158 and database tests t079–t080 for the English game catalogue and expanded Foundation path. Test execution still requires the backend dependency installation.
- Added a Foundation curriculum audit: the current 11 lessons are retained, with a recommended expansion plan.

- Expanded the Foundation curriculum from 11 to 24 activities and added Arabic question support lines for Arabic learners; see `code/audit/FOUNDATION-COURSE-AUDIT.md`.
- Replaced the robot's full-page link with a compact floating chat panel; the robot is hidden on placement, level-test and unit-assessment routes.

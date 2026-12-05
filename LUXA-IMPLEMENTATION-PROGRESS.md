# LUXA — implementation progress

Updated: 2026-12-05 (continued work)

## Owner-approved decisions

- Quality first; no phase is accepted without verification.
- Premium combines exclusive features with advanced tools and a more comfortable experience.
- Arabic (Modern Standard Arabic) is the default; English remains selectable.
- Preserve the existing project, content, media and progress records. Do not delete user content as a storage-management shortcut.

## Implemented in the current working copy

1. **Foundation path:** preserved the original 11 activities and added 13 beginner lessons, for 24 Foundation activities total. New topics include short vowel sounds, CVC words, common letter teams, pronouns, the verb *be*, negatives and questions, articles and plurals, colors, family, everyday objects and verbs, question words, and first sentences. The path now extends through Unit 16.
2. **Arabic learning support:** authored questions now return `q_ar`; Arabic-language learners see the Arabic prompt beneath the English question. The learning-module and robot UI dictionaries were revised into Modern Standard Arabic.
3. **Assessment correctness:** optional activities are excluded from required unit-test question pools.
4. **Solo games:** expanded the catalogue from 8 to 10 English-learning games. Existing IDs were retained to preserve score history. The former arithmetic and number-pattern slots now teach vocabulary and sentence ordering; Definition Match and Listen and Choose were added.
5. **Group play entry points:** added five room-based group challenge choices (Word Match, Quick Quiz, Definition Match, Listen and Choose, and the existing Bus Complete). These use the existing room/scoreboard flow; they are not yet five separate real-time game engines.
6. **Robot:** replaced the full-page robot link with a draggable compact chat panel that keeps the current page open. It is hidden on placement, level-test, and unit routes that host assessments, and on the standalone bot route.
7. **Storage quota:** added an owner-only Resource Control panel with a 500 MiB default quota, usage measurement, alerts, chat-image and receipt switches, and upload reservations to prevent concurrent quota overspend. The existing upload routes enforce the checks, and Storage RLS also requires a matching reservation so direct uploads cannot bypass the quota.
8. **Database source:** added migrations 157–161 and tests t079–t083. Content exports, restore SQL and counts were updated in sync where applicable.
9. **Owner game access:** added an owner-only, AAL2-protected control panel at `/admin/games`. The owner can set each game or all games to Free, Premium, or Disabled. `game_list`, score submission, and multiplayer room create/join/start/score endpoints enforce the access mode on the server. Existing games remain Free by default; no paid feature or provider was enabled.


9. **User-space navigation pass:** grouped Practice into Smart Review, Quick Practice, Challenges, and Progress; Community Hub into Daily Question, Discussions, Clubs, Ideas, and Success Stories; Games into Solo, Group, Leagues, and My Rooms; and Notifications into Activity and Preferences. The underlying API calls and data remain in the existing components.

## Checks that passed

- Translation dictionary completeness.
- Architecture guard (single app root, router, shell, route tree; 73 unique routes).
- SQL security static scan: 161 migrations and 660 `SECURITY DEFINER` definitions have explicit `search_path` settings; dollar-quote tags are balanced.
- TS/TSX syntax transpilation: 159 files, zero syntax diagnostics (including the newly added admin game access screen and updated arcade files).
- JavaScript/MJS syntax: 99 files, zero failures.
- JSON parsing: 15 files, zero failures.
- CSS parsing: 6 files, zero errors.
- Shell syntax.
- Content/restore parity for learning content (3,111 rows), learning path (3,111 rows), and games (10 rows).
- New Foundation lesson data: 13 activities and 52 questions validated for four unique options, a correct answer, Arabic prompt, and matching path row.

## Not yet verified

- `npm ci` did not complete because a required registry package was unavailable in the environment.
- Production build and full TypeScript type-check: blocked by missing `@types/node` and `vite/client` dependencies.
- ESLint: blocked because the ESLint binary is not installed.
- Backend PGlite tests: blocked because `@electric-sql/pglite` is not installed. The 83 test files have not been executed; the test runner currently reports 0/83 because `@electric-sql/pglite` is missing, not because the assertions failed.
- Browser/device visual tests, live database migrations, staging deployment, payment provider, storage provider and real ad network: not tested.

## Still to implement

- Extend Resource Control to the future post-image, video, profile-image and attachment upload routes when those routes are implemented; add provider-specific upgrade checks and a tested retention/cleanup workflow for temporary and orphaned files.
- Full Free/Premium entitlement matrix, child/teen discounted plan safeguards, subscription lifecycle and payment integration.
- Revenue-optimized, low-disruption ad placement and reporting.
- Remaining Arabic dictionaries across all site modules; the language revision so far covers learning and bot modules only.
- The complete adaptive 90-day learning plan, diagnostic calibration, skill analytics and validated B2 outcome measures.
- The premium LUXA WORLD experience and five distinct group-game mechanics. Current group choices are room-based competitive variants, not five bespoke real-time games.
- Social photo/video/profile uploads, media moderation and storage lifecycle.
- Complete owner dashboard, analytics, referrals/rewards, storage administration and provider upgrade controls.
- Full route/back-button review, icon-system redesign, accessibility and responsive visual QA.
- Full security review, real database tests, production build, browser E2E, performance and deployment verification.
- The new owner game-access migration and test (`160`, `t082`) are authored but not executed against PGlite or staging because `@electric-sql/pglite` is not installed in this environment.

## 90-day curriculum engine (migration 161)

- Added an owner-curated 90-day plan builder at `/admin/curriculum`; no activities are automatically batched.
- Added Cairo-time enrollment, server-side daily unlocks, 80% daily assessment, late-completion hold until the next Cairo midnight, and previous-day review.
- The plan remains unpublished until all 90 days are manually mapped and pass server validation. Once published or learners enroll, the map is frozen.
- Added `/learn/day-test` and the learner roadmap day view.
- Added `t083_ninety_day_curriculum.mjs`; syntax checked, but not executed because PGlite is unavailable.
- Static checks now cover 161 migrations / 660 `SECURITY DEFINER` functions and 75 routes.

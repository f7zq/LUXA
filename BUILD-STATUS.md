# LUXA — حالة البناء والتسليم

راجع `FINAL-RELEASE-STATUS.md` للتقرير الشامل المحدث لهذه الحزمة.

**الخلاصة:** تم دمج مصدر LUXA الكامل مع vNext وتعديلات Free/Premium المحددة، مع الحفاظ على محتوى الدروس والصوتيات والهجرات والاختبارات. لكن لم يكتمل بناء Vite النهائي أو تشغيل اختبارات PGlite بسبب تعذر تثبيت الحزم في بيئة التنفيذ. `frontend/dist/` قديم ولا يجوز نشره كما هو.

لا تعتبر هذه الحزمة إصدارًا إنتاجيًا جاهزًا حتى تنجح أوامر التحقق في `code/DEPLOY-CHECKLIST.md` وتُستكمل فجوات الرفع والتخزين ومصفوفة Premium الموضحة في التقرير.


## Structural guard and CSS token consolidation (2026-12-05)

- Consolidated dark/light theme palettes and shared shell sizing tokens in `frontend/src/tokens.css` only.
- Removed duplicate theme palette blocks from `frontend/src/rebrand.css`; it now owns page/component styling, not theme token definitions.
- Added `frontend/scripts/check-architecture.mjs` and `npm run check:architecture`; `frontend/check.sh` runs it before lint/build.
- Architecture guard passed: one React root, one BrowserRouter, one shared shell, one Routes tree, 72 unique literal route paths, one global CSS import entry point, one theme-token source.
- CSS parsing passed for all 7 stylesheet files.
- Full build and backend tests remain blocked by unavailable npm dependencies in this environment; see `FINAL-RELEASE-STATUS.md`.


## Language, social profile, and security review (2026-12-05)

- Added 75 missing English translations in Admin and 3 in Pay were completed (78 total); translation audit passes.
- Missing translations no longer silently fall back to Arabic in the English UI.
- Added migrations 153–156 and backend tests t076–t078 for public social profile data, editable profile bio/privacy, follower/following pagination, paid entitlement consistency, and the active subscription window.
- Expanded the public profile UI and gated secondary public data requests behind successful public-profile visibility.
- Fixed Data Saver token consistency for the 3D robot.
- Fixed three Arabic-only date formatting locations (learning roadmap, student questions, and moderation) to follow the selected locale; added a translation-audit guard against Arabic-only date formatters.
- Architecture check, translation check, 162-file TS/TSX syntax transpile, 6-file CSS parsing, and `node --check` for the three new tests passed.
- Full type-check/build, ESLint, database test execution, SQL migration execution, browser E2E, uploaded profile/post media, complete Premium quotas, and live deployment are still outstanding. See `FINAL-RELEASE-STATUS.md` and `LUXA-EXTERNAL-PRODUCTION-COMPLETION-PROMPT.md`.


## Additional upload-route hardening and SQL security guard (2026-12-05)

- Hardened the existing private chat-image and payment-receipt upload routes: request bodies are read with a strict streaming byte ceiling, actual JPEG/PNG/WebP signatures are checked instead of trusting the Content-Type header, and receipt extensions must match the detected media type. This does not add profile-picture or social-post upload flows and does not replace full image decode/re-encoding and EXIF stripping.
- Added `backend/scripts/check-sql-security.mjs` and `npm run check:security`. The current guard passes across 161 migrations and 660 `SECURITY DEFINER` functions; all declare `SET search_path`, and dollar-quote delimiters are balanced.
- Added a second profile visibility gate so comparison and duel data are not requested until the requested username matches a successfully loaded public profile.
- Latest static results: architecture check passed; translation check passed; 162 TS/TSX files transpiled with zero syntax diagnostics; 88 JS/MJS files passed `node --check`; 6 CSS files parsed with zero parser errors; 4 JSON files parsed; SQL security check passed.
- Full production build, ESLint, PGlite database assertions, SQL execution against Supabase Staging, visual browser testing and live deployment remain unverified.


## Owner-approved implementation update (2026-12-05)

- Corrected the roadmap to display Foundation through B2 from the server's level list, replacing the incorrect hard-coded A1–C1 ladder.
- Revised the learning module's Arabic interface copy to Modern Standard Arabic.
- Updated the arcade to 10 English-learning games, preserving existing game IDs and score history; added Definition Match and Listen and Choose, and repurposed arithmetic/pattern slots into vocabulary/sentence learning.
- Added migrations 157–158 and backend tests t079–t080. They are authored but not executed because the PGlite dependency is unavailable.
- Foundation now has 24 activities in the working source, including 13 new beginner lessons; see `code/audit/FOUNDATION-COURSE-AUDIT.md` for the content inventory and remaining quality checks.
- Passed architecture, translation, SQL security, TS/TSX syntax, JS syntax, and JSON parsing checks. Full build, lint, database tests, and browser verification remain blocked/unverified.


## Foundation and robot implementation update (2026-12-05)

- Expanded Foundation from 11 to 24 activities with 13 new short lessons covering short vowels, CVC words, letter teams, pronouns, the verb be, articles/plurals, descriptions, family, objects, verbs, question words and first sentences.
- Added Arabic question support lines to authored questions and render them for Arabic learners.
- Fixed unit-test question selection so optional reference activities are not included in required unit tests.
- Replaced the robot's full-page navigation with a draggable floating chat panel that keeps the current page open. It is hidden on placement, level-test, unit routes (which also host the unit examination), and the standalone bot page.
- Rewrote the robot's Arabic UI text in Modern Standard Arabic.
- Added t080 for Foundation ordering, optional-question exclusion and Arabic question support; not run because PGlite is unavailable.


## Storage quota controls update (2026-12-05)

- Added an owner-only Resource Control page with a 500 MiB default storage quota, usage measurement, 70/85/95% alerts, and switches for chat images and payment receipts.
- Added quota reservations before uploads so simultaneous uploads cannot spend the same remaining bytes; reservations expire after ten minutes if a client disappears.
- Enforced the quota and feature switches in the existing chat-image and receipt upload routes. Uploads fail closed if actual storage usage cannot be measured.
- The quota measures Supabase Storage objects, not database size or deployed application files. Post images, videos and profile media still have no upload routes and are clearly marked as not active. No member content is auto-deleted to free space.
- Added migration 159 and test t081. The test is authored but cannot run until PGlite dependencies are installed.


## One-pass user-space review — 2026-12-05

- Practice, Community Hub, Games and Notifications were reorganized into compact bilingual section tabs; existing APIs and actions remain wired in the original page components.
- New component styling is in `frontend/src/rebrand.css`; no new router, app root, global CSS entry point, or database migration was introduced.
- Current verification: architecture and translation guards pass; TS/TSX syntax transpilation passes for 159 files; JavaScript syntax passes for 99 files; JSON parsing passes for 20 files; CSS parsing passes for 7 files; SQL security scan passes for 161 migrations / 660 SECURITY DEFINER functions; robot GLB is structurally valid with 20 animation clips.
- Full build remains blocked by missing `@types/node` and `vite/client`; lint by missing ESLint; Backend tests by missing `@electric-sql/pglite` (0/83 executed). No browser E2E, staging migration, or deployment was performed.
- See `LUXA-FINAL-ONE-PASS-REVIEW-2026-12-05.md` for the consolidated acceptance register and remaining gaps.

## Continued implementation — 90-day engine

- Migration 161 adds the owner-curated 90-day curriculum engine, enrollment, Cairo-midnight day gate, 80% daily assessment, previous-day review, and frozen mappings after enrolment.
- Added owner page `/admin/curriculum`, learner route `/learn/day-test`, and roadmap integration.
- The plan remains unpublished: the exact educational day-by-day activity mapping still needs expert/owner review. No arbitrary batching was applied.
- Added test t083; `node --check` passes. The full backend suite remains blocked: `npm test` reports 0/83 because `@electric-sql/pglite` is not installed.
- Latest static checks: 75 routes, Arabic/English dictionary parity, 161 migrations / 660 SECURITY DEFINER functions, and zero TS/TSX syntax diagnostics across 10 changed files.

## Scheduled post management — 2026-12-05

- Added migration 163 and backend test t085 for private scheduled-post listing and author-only cancellation before publication.
- Community feed now includes a bilingual scheduled-post manager with publish time, poll options, refresh and cancel actions.
- Composer checks the server's 5-minute to 30-day scheduling window before submitting.
- Architecture, translation and SQL security guards pass (75 routes; 163 migrations / 667 SECURITY DEFINER functions). Changed feed TypeScript files pass syntax transpilation; t085 passes `node --check`.
- PGlite assertions, applying migration 163, full build/typecheck/lint, browser QA and deployment remain unverified. See `LUXA-SCHEDULED-POST-MANAGEMENT-UPDATE-2026-12-05.md`.

# LUXA full export — 2026-12-05

One package with the site code, the learning content from the database, and the audio and image files from storage. The original content and media export are preserved in this updated package.

## Where it came from

- Code base: the staging site build (`luxa-ready-v2-2026-12-05`) under `code/`; the frontend source and selected app assets were subsequently updated to LUXA vNext. See `BUILD-STATUS.md`.
- Content: read-only export of schema `app` from the staging project `apzpclgbypniyso` (LUXA-staging), taken 2026-12-05.
- Lesson audio: read-only download from the production project `tbvutorpkeikrpzbkxkx`, bucket `lesson-audio`. Nothing was changed, uploaded or deleted in either project.
- Foundation audio: the 44 public clips that shipped with the old site (`site/audio/af_heart/`).

## content/ row counts

| table | rows exported | file | sha256 |
| --- | --- | --- | --- |
| app.bus_words | 272 | `content/bus_words.json` | `069a74d95665bb3f575d75cbc18ceffaa6e48e6f56c3cc9c2a547a6114c306b0` |
| app.counts | - | `content/counts.json` | `cd18963ed9f68420f45d8f2e826935a0b08cee02e4743b3bcf07be09a08cd798` |
| app.daily_questions | 1 | `content/daily_questions.json` | `ae3b18419ff086a3617baabe51a2bb0ab6b713ee0ac1aa1f796d4e2ce2dcb1b2` |
| app.dictionary | 2977 | `content/dictionary.json` | `d755d379a76a340aeef4e944fa820d30cafbf9e98a6c5b64e7706b24f52c78bf` |
| app.events | 6 | `content/events.json` | `aa7f139906d5d22acb11d0fd2e20fddb8040a0fc61f9bd330940a2ef1e0e411d` |
| app.games | 10 | `content/games.json` | `729fd51a4ecce7964e2f5f7566d80fba637368fe69779b422be85a2fac600646` |
| app.learn_content | 3111 | `content/learn_content.json` | `a69feb82139159ecfc7a8e889d4e167cfb248253216b807418dd94f672b04803` |
| app.learn_path | 3111 | `content/learn_path.json` | `93e7ecb0b36086f699db6171698c01c74dc8db95684f4c86979c0344ac5f5d18` |
| app.library_items | 1 | `content/library_items.json` | `912835ee7adcf2a6cd40593099a7bd7157772693eb7a28a8a4f0093aad0191d3` |
| app.restor | - | `content/restore.sql` | `6260eee257ce37f6cc1af8c3de804f328e0c2aa7bda76ced8923d20003c9650a` |
| app.sche | - | `content/schema.md` | `9dd79bfb2ac633a1a68de84ecc7a48cfbe2f33c31a8bdd7fffc74a3fa0c8a362` |
| app.settings_text | 45 | `content/settings_text.json` | `e9cb71c0de404a3b0e9fe2921db832181d2f39c6473a468511200ee1c4c07431` |
| app.success_stories | 1 | `content/success_stories.json` | `09c6286b647767486fa50a0e8df85f46b4475b339cd9da04775470ba15dd3597` |

`content/restore.sql` inserts every row (one statement per table, `on conflict do nothing`, safe to re-run). `content/schema.md` lists every column with its type and the primary key. `content/counts.json` is the machine-readable row count per table.

## media/ storage

| folder | objects | bytes | sha256 list |
| --- | --- | --- | --- |
| lesson-audio (bucket `lesson-audio`, paths `af_heart/<LEVEL>/<key>.mp3`) | 3177 | 13,392,844 | `media/lesson-audio/SHA256SUMS` |
| foundation clips (old site `site/audio/af_heart/`) | 46 | 223,296 | `media/foundation-audio/SHA256SUMS` |

Paths under `media/lesson-audio/` are the bucket paths character for character: `media/lesson-audio/af_heart/A1/<key>.mp3` and so on through B2, plus `index.json` in each level folder. Re-uploading the contents of `media/lesson-audio/` to the `lesson-audio` bucket needs no renaming.

Other staging storage buckets, checked at export time: `chat-images` 6 objects / 288,688 bytes (chat pictures, not learning content, not included), `receipts` 0 objects. Production bucket `student-work`: 0 objects.

## How the audio files are named

`<key>` is the FNV-1a 32-bit hash, as 8 lowercase hex characters, of the lesson text lower-cased with runs of whitespace collapsed to one space. The old site used it as `audio/<voice>/<LEVEL>/<key>.mp3` with voice `af_heart`; the same key resolves the same clip today.

## Sizes

| part | files | bytes |
| --- | ---: | ---: |
| code/ | 489 | 6,292,338 |
| content/ | 13 | 14,753,877 |
| media/ | 3,223 | 13,616,140 |
| root documents | 8 | 128,426 |
| whole package, unpacked | 3,733 | 34,790,781 |

## Secrets

No keys, tokens, `.env` files, vault paths, passwords or service-role values are in this package. `code/env.example` lists the variable names the site needs, with no values.

## Note on audio playback

The current rebuilt site speaks with the browser voice (`speechSynthesis`) and does not request these mp3 files. The recordings are here so they can be wired back in or restored to the bucket unchanged.


## Updated structure and build notes — 2026-12-05

- Added `MASTER-PROMPT-LUXA-IMPLEMENTATION.md`, `LUXA-EXTERNAL-PRODUCTION-COMPLETION-PROMPT.md`, and `OWNER-ACTIONS-REQUIRED.md` at the package root.
- Added `code/frontend/ARCHITECTURE.md` and `code/frontend/scripts/check-architecture.mjs`.
- The global visual palette and shell tokens are now defined in `code/frontend/src/tokens.css`; `rebrand.css` contains page/component styling only. High-contrast rules are ordered after user accent rules so high contrast takes precedence.
- The architecture guard currently confirms one React root, one Router, one shared Layout, one route tree, 72 unique literal paths, one global CSS entry point and one theme-token source.
- The current source contains 160 SQL migrations and 82 database tests. See `FINAL-RELEASE-STATUS.md` for actual checks and remaining deployment blockers.


## Latest language, profile and security updates

- Added the social profile editor, follower/following lists, server-derived Free/PLUS badge, and visibility gates; see `FINAL-RELEASE-STATUS.md` for limits.
- Completed 75 Admin and 3 Pay English translations and added a translation completeness guard.
- Added the backend SQL security guard (`backend/scripts/check-sql-security.mjs`): 161 migrations and 660 `SECURITY DEFINER` functions passed the explicit `search_path` scan.
- Added strict streaming size limits and actual image signature checks to existing chat-image and receipt uploads. Profile and community-post media uploads remain incomplete.
- Full build, lint, database assertions, browser E2E, Staging and live deployment remain outstanding; do not use this package as a verified production release yet.


## Production configuration safety — 2026-12-05

The export's staging-only contact and payment settings were cleared before packaging. `contact_address`, `contact_email`, `contact_phone`, and `pay_wallet_number` are blank; `pay_enabled=0`; `preview_mode=0`; and `preview_owner_no_mfa=0`. This prevents a production copy from publishing staging contact/payment details or carrying preview bypass settings. The owner must enter the correct production contact and payment details in the owner panel, verify them, and only then enable manual payment. No provider secrets are included.

The 3,098-row `app.learn_content` payload inside `content/restore.sql` was compared byte-for-byte with the original export and is unchanged. The 45-row settings payload was sanitized as described above. Media checksum lists were re-verified successfully.

- Migration 160 adds owner/AAL2 game access controls (Free/Premium/Disabled), enforced by server-side game and lobby APIs; all current games default to Free. Test t082 is included but not yet executed.

## 90-day learning engine update

- Migration `161_ninety_day_curriculum_engine.sql` and backend test `t083_ninety_day_curriculum.mjs`.
- Owner-curated day mapping UI: `frontend/src/admin/Curriculum.tsx` (`/admin/curriculum`).
- Learner daily assessment: `frontend/src/learn/CurriculumDayTest.tsx` (`/learn/day-test`).
- Roadmap integration: `frontend/src/learn/Roadmap.tsx`.
- Implementation details and publication requirements: `LUXA-90-DAY-CURRICULUM-ENGINE-REPORT.md`.

## Scheduled post management update — 2026-12-05

- Migration `163_scheduled_post_management.sql`; test `t085_scheduled_post_management.mjs`.
- Added member-private listing and author-only cancellation for scheduled posts, plus a bilingual Community feed management panel.
- Scheduling UI validates the same 5-minute to 30-day window as the database.
- Current source contains 163 SQL migrations and 88 backend test files. Architecture, translations and SQL security static checks pass; PGlite execution, full frontend build/lint, browser QA and deployment remain outstanding.

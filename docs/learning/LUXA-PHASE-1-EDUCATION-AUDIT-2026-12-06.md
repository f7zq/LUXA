# LUXA — Phase 1 Educational Content Audit
Date: 2026-12-06
Repository: f7zq/LUXA
Branch: work/luxa-social-experience
Scope: read-only audit of educational content, plans, JSON structures, and current integration contracts.
Status: findings recorded; content is not approved for publication or database import.

## Executive result
The branch contains a substantial educational-content package. Core exports contain 3,111 learning rows and 3,111 path rows, with 3,000 vocabulary-sense records, 65 grammar activities, 24 Foundation activities, and 22 existing story activities. A separate 23-story draft and a 45-story catalogue bring the planned story inventory to 45. The 90-day composite plan, review policy, assessment blueprint, Adaptive Mentor rules, Mouth Coach phoneme inventory, and asset manifest are present.

This is a content-preparation baseline, not a publishable curriculum. JSON syntax validity does not establish pedagogical accuracy, CEFR alignment, answer-key quality, audio availability, or runtime compatibility.

## Verified inventory and integrity
- content/learn_content.json: valid JSON array, 3,111 rows; 3,000 vocabulary, 65 grammar, 24 Foundation, 22 story rows.
- content/learn_path.json: valid JSON array, 3,111 rows. Correct join key is activity_id (not item_id); all 3,111 content IDs match exactly, with no duplicate IDs or orphan path rows.
- content/lexicon_learning_stage_map.json: valid JSON, 3,000 entries; 1,000 each in proposed A1/A2/B1 learning bands; all 3,000 IDs match source learning content; no duplicate IDs.
- Vocabulary records have word, part of speech, IPA, English definition, Arabic explanation/note/pronunciation, and one example each.
- content/dictionary.json: 2,977 unique written forms. The 3,000 vocabulary-sense rows preserve 23 additional sense entries for homographs/polysemy; these must not be deduplicated away.
- content/learning_90_day_packs.json: valid JSON, exactly 90 daily packs.
- content/library_story_catalogue_45_draft.json: valid JSON, exactly 45 story catalogue entries with distribution Foundation 5 / A1 10 / A2 10 / B1 10 / B2 10.
- content/stories_additional_23.json: valid JSON, 23 draft story payloads, 184 bilingual sentence pairs, 92 comprehension questions. Distribution: Foundation 5 / A1 3 / A2 5 / B1 5 / B2 5.
- The 22 existing stories plus 23 new drafts reconcile to the 45-story catalogue. All story references in daily packs exist in the catalogue. The 23 additional story IDs are intentionally not yet in learn_content.json; they remain drafts and are not import-ready.
- content/games.json: 10 existing game catalogue entries.
- Foundation inventory contains 24 activities, including alphabet, letter case, numbers, days/months/seasons, time, greetings, classroom instructions, short vowels, CVC words, letter teams, pronouns, be, articles/plurals, people, objects, action verbs, question words, and first sentences.

## Critical blockers
1. Daily pack / engine capacity mismatch: the existing 90-day engine administration supports a maximum of 20 activity IDs per day. The proposed daily packs include up to 62 direct activity IDs; 56 days exceed the 20-item cap. The pack format cannot be published through the existing engine without reviewed composite-pack/bundling capability or a carefully designed mapping. Do not truncate or silently drop activities.
2. Vocabulary load: 3,000 senses are allocated across 56 vocabulary-learning days (A1 17, A2 17, B1 22), averaging about 53.6 new senses per such day (range 45–59). This is a very high load and requires learner pilots, retention evidence, and adaptive pacing. Exposure must not be treated as mastery.
3. Vocabulary completeness: no embedded vocabulary questions, collocations, audio, or images are populated in the source vocabulary records. The current question engine may generate some questions, but generated variety and answer quality have not been validated in this audit.
4. Story publication readiness: the 45-story catalogue and 23 added story payloads are drafts. The new stories are not yet in the source activity table/path and require editorial, CEFR, answer-key, and media review before integration.
5. Skills coverage: the source learning activity types are vocabulary, grammar, Foundation, and stories. No dedicated listening, speaking, or writing activity collection was identified in the reviewed content export. Story skill tasks and assessment rubrics are useful seeds, but do not yet demonstrate a complete, balanced skills curriculum.
6. Media readiness: Mouth Coach data describes 24 consonants, 17 vowels, 4 connected-speech phenomena, and 9 minimal-pair sets. Its status explicitly says no audio or visual assets are created. The asset manifest is a production plan, not produced media: 3,000 word recordings, 45 story narrations, 360 sentence recordings, 45 illustrations, and 41 phoneme samples/slow samples/diagrams remain planned.
7. Review policy not connected: the proposed policy covers 1/3/7/14/30/60/120-day intervals and separate evidence by skill, but is marked proposed-not-applied. The existing review UI/API is a server RPC flow and does not prove the proposed evidence model is implemented.
8. Adaptive Mentor not connected: the rules file is marked proposed-not-connected. The bot API has general modes, but this audit found no evidence that the new rules are connected to learner mastery history, repeated errors, or prerequisite diagnosis.
9. Assessment not connected/calibrated: the blueprint proposes 80% overall and 65% minimum per core skill, but is proposed-not-connected. The engine report documents server-side daily checks at 80%; this does not validate independent speaking/writing/CEFR assessment or B2 certification.
10. Games gap: only 10 game catalog entries exist against the 16 target game concepts. Some are related but not equivalent. math_sprint is labeled “Vocabulary sprint” in the UI catalogue, creating an ID/name consistency issue to review.
11. Foundation coverage review: 24 items provide a useful base, but the activity map needs an explicit coverage matrix against every requested Foundation outcome (letter names vs sounds, phoneme blending, vowel/consonant concepts, dates/age/personal details, spelling/reading/writing evidence). Grammar Terms: A1 should be reviewed for suitability in a zero-level Foundation path.
12. CEFR sequence validation: the 1,000-per-band learning map is based on thematic group ordering and preserves original CEFR metadata. The source-level mix includes cross-level and B2-tagged senses in earlier learning bands. This is not a data-integrity defect, but it requires expert sequencing review before representing the bands as CEFR-aligned mastery stages.

## TypeScript and integration contract findings
- docs/learning/LUXA-CONTENT-DATA-CONTRACT.md exists as a proposed integration specification.
- code/frontend/src/learn/api.ts exposes typed RPC response types (LessonCard.payload remains Record<string, unknown>); it does not define a validated TypeScript schema for the new 90-day pack, lexicon map, story catalogue, asset manifest, or Mentor rules.
- The current learning API is server-RPC oriented. This audit did not verify an adapter that loads the new JSON packs into the existing runtime.
- code/frontend/package.json and lockfile root declare React ^19.3.1, React Router DOM ^7.18.7, Vite ^8.4.1, and TypeScript ^6.0.3. This differs from the owner-supplied TypeScript 5.9 assumption. Tailwind CSS, Framer Motion, and Radix UI are not declared in the reviewed frontend package manifest. No package changes were made.
- The content contract describes proposed VocabularyItem fields; actual source payloads contain legacy field shapes (including empty-string collocations rather than a populated string array). A schema validator and explicit migration/adapter mapping are needed before strict typing/import.

## Existing documentation/specifications found
- docs/learning/LUXA-EDUCATION-MASTER-PLAN-90D.md
- docs/learning/LUXA-90-DAY-DAILY-MAP.md
- content/lexicon_learning_stage_map.json
- content/learning_90_day_packs.json
- content/stories_additional_23.json
- content/library_story_catalogue_45_draft.json
- content/learning_review_policy.json
- content/adaptive_mentor_rules.json
- content/lesson_template_v1.json
- content/learning_assessment_blueprint.json
- content/mouth_coach_phonemes.json
- content/learning_asset_manifest.json
- docs/learning/LUXA-CONTENT-DATA-CONTRACT.md
- docs/learning/LUXA-CEFR-ASSESSMENT-RUBRICS.md
- docs/learning/LUXA-LEARNING-QA-CHECKLIST.md
- docs/learning/LUXA-PRONUNCIATION-MOUTH-COACH-SPEC.md
- docs/learning/INDEX.md

## Runtime / build verification status
This was a repository-content and contract audit using GitHub file reads. No local dependency installation, TypeScript build, Vite build, browser E2E, backend test suite, or SQL migration was run as part of this phase. The prior engine report dated 2026-12-05 records architecture and translation checks as passing, but the full backend test suite and full build were not verified there. Do not infer a fresh PASS from this audit.

## What is ready / needs work / missing
Ready as source material: 3,000 vocabulary-sense rows with core language metadata; 65 grammar activities; 24 Foundation activities; 22 existing story activities; proposed 90-day map; 45-story catalogue structure; review/assessment/Mentor/Mouth Coach specifications.

Present but needs repair/validation: vocabulary sequence and load; Foundation coverage; grammar progression and exercise quality; 45-story editorial and CEFR review; content schema alignment; game catalogue naming/coverage; review and assessment policies against current backend behavior.

Missing production assets/content: word and story audio, story illustrations, Mouth Coach recordings/diagrams/animations, dedicated listening materials and skill-specific speaking/writing tasks, additional game concepts, and validated question pools for vocabulary checkpoints.

Requires implementation after approval: composite daily-pack compatibility with the 20-activity engine cap; schema validation and JSON-to-runtime adapter; per-skill evidence and review scheduling; adaptive Mentor integration; skill-balanced assessment and production scoring.

Waits for page ZIP/mockups: visual placement, lesson/story/listening/speaking/writing/Mouth Coach/assessment/game screens, UI-to-content binding, RTL/LTR behavior, responsive layout, and end-to-end UI acceptance.

## Phase 1 decision
Do not import or publish this package yet. Preserve all source IDs and multi-sense entries. Next work should be a content-only repair plan: map each requirement to existing IDs, resolve pack/engine incompatibility, produce the missing skills/media inventory, and define runtime JSON schemas before any import. React pages and database were not modified by this audit.

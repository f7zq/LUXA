# LUXA Educational Engine — v0.8 changelog

**Base:** `work/luxa-educational-engine-v07`  
**Branch:** `work/luxa-educational-engine-v08`  
**Scope:** Educational content specifications and draft content files only.

## Added
- `content/skill_activity_bank_v0.8.json`: 25 concrete draft activities (five per stage: Foundation, A1, A2, B1, B2) covering listening, speaking, reading, writing, and pronunciation.
- `docs/learning/LUXA-SKILLS-CURRICULUM-SPEC.md`: stage-by-stage integrated skills progression and weekly balance.
- `docs/learning/LUXA-CONTENT-PRODUCTION-PIPELINE.md`: editorial, vocabulary enrichment, audio, story, assessment, accessibility, and release workflow.
- `docs/learning/LUXA-COMPOSITE-PACK-REQUIREMENTS.md`: non-runtime requirements to resolve the 20-activity daily cap without dropping content.

## Explicitly not done
- No site code, React components, CSS, or UI changed.
- No SQL, migrations, RLS, Storage, or database changed.
- No content imported or published.
- No audio, image, video, or animation assets fabricated.
- No existing learning content or learner progress changed.
- No B2 outcome or certification claimed.

## Verification required
- Parse and validate the JSON file.
- Confirm unique activity IDs and all required fields.
- Confirm each stage has exactly one task per target primary skill.
- Editorial, CEFR, Arabic, assessment, pronunciation, accessibility, and learner-pilot reviews remain pending.


## Algorithm additions
- Algorithm 48: skill evidence, mastery, and CEFR progression.
- Algorithm 49: adaptive pacing and composite daily planner.
- Algorithm 50: Mouth Coach viseme synchronization and speech feedback.

## Verification
See [v0.8 verification report](LUXA-EDUCATIONAL-ENGINE-V0.8-VERIFICATION.md). The 25-activity JSON bank passed structural validation. Editorial, CEFR, Arabic, audio, accessibility, and learner-pilot reviews remain pending.

- Added content/skill_coverage_90_day_v0.8.json and LUXA-SKILL-COVERAGE-90D.md: a 90-day skills overlay aligned to the existing 6+1 map, with 12 catch-up days and a final integrated assessment.


## v0.8.1 continuation — story and vocabulary work
- Added a structural/editorial audit of the 45-story bank.
- Added a separate five-question repair patch for the five existing stories with only three questions. It is not merged into the canonical 3.78 MB content file.
- Added a first vocabulary enrichment patch for 20 exact sense IDs: two collocations with Arabic meanings, a second bilingual example, and one retrieval question per entry.
- Added verification reports and index links. All new content remains draft pending editorial review and safe merge.

- Added vocabulary enrichment batch 02: 20 additional exact sense IDs, with 40 total vocabulary entries across batches 01–02. Both batches are separate draft patches; neither is merged into the canonical content file.
- Added per-batch structural verification reports and index links.


- Added vocabulary enrichment batch 31: 20 next uncovered sense IDs after `cool` (batches 01–31 now contain 620 draft enrichment records). The patch includes two bilingual collocations, a second bilingual example, and one four-option retrieval question per entry. It remains separate from canonical `learn_content.json` pending editorial review.


- Added vocabulary enrichment batch 32: 20 next uncovered sense IDs after `court` (batches 01–32 now contain 640 draft enrichment records). Each entry has two bilingual collocations, a second bilingual example, and one four-option retrieval question. The patch remains separate from canonical `learn_content.json` pending editorial review.


- Added vocabulary enrichment batch 33: 20 next uncovered sense IDs after `criticism` (batches 01–33 now contain 660 draft enrichment records). Each entry has two bilingual collocations, a distinct additional bilingual example, and one four-option retrieval question. The patch remains separate from canonical `learn_content.json` pending editorial review.


- Added vocabulary enrichment batch 34: the next 20 uncovered canonical sense IDs after `curved`. Batches 01–34 now contain 680 draft enrichment records. Each entry has two bilingual collocations, a distinct bilingual example, and a four-option retrieval question. The patch remains separate from canonical `learn_content.json` pending editorial review.

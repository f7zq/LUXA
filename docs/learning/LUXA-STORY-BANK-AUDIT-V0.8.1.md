# Story Bank Audit — v0.8.1

**Status:** Structural audit completed; editorial approval pending.  
**Canonical files inspected:**  
- content/library_story_catalogue_45_draft.json
- content/learn_content.json
- content/stories_additional_23.json
- content/learn_path.json
- content/learning_asset_manifest.json

## 1. Inventory and integrity

- Catalogue: 45 stories.
- Existing canonical learning-content rows: 22.
- Additional authored story rows: 23.
- Combined coverage: 45 unique story IDs, with no overlap between the 22 existing and 23 new rows.
- Distribution: Foundation 5, A1 10, A2 10, B1 10, B2 10.
- All catalogue entries contain English and Arabic story bodies.
- All 23 additional story records have eight bilingual sentence pairs, four comprehension questions, and all five declared skill-task prompts.
- All 23 additional story IDs have corresponding path rows.
- Their prerequisites resolve either to another new story or to an existing path activity.

## 2. Story-length profile

| Level | Count | English word-count range | Median |
|---|---:|---:|---:|
| Foundation | 5 | 36–44 | 42 |
| A1 | 10 | 43–72 | 60 |
| A2 | 10 | 61–85 | 79 |
| B1 | 10 | 64–110 | 102 |
| B2 | 10 | 76–127 | 117 |

These are descriptive counts, not CEFR validation. A qualified reviewer must assess vocabulary load, syntax, cohesion, inference demand, and task difficulty. In particular, review the shorter B1 and B2 stories to confirm they genuinely meet their assigned level rather than relying on length alone.

## 3. Question-count gap

Five existing stories currently have only three questions:
- st-a1-05 — My Day
- st-a1-06 — At the Market
- st-a1-07 — My Family
- st-a2-04 — The New Neighbor
- st-a2-05 — A Lost Phone

A separate patch file was created:
- content/story_question_repairs_v0.8.1.json

It contains one additional question per story. Each answer matches exactly one of four options and is grounded in the story text.

**Important:** The patch has not been applied to content/learn_content.json. That canonical JSON file is approximately 3.78 MB and the attempted full-file update did not complete. The original source remains unchanged. Apply the patch through a size-safe, reviewed content transformation, then update the catalogue question_count values. Do not mark the five stories as repaired until both canonical content and catalogue agree.

## 4. Similarity and editorial flags

- st-a2-01 “The Lost Phone” and st-a2-05 “A Lost Phone” have similar titles and a shared lost-phone theme. Review both full narratives for plot overlap, not just title similarity. If they teach different language functions, make the distinction explicit in their descriptions and learning objectives; otherwise rewrite one story.
- The existing B1 stories are noticeably shorter than the five new B1 stories. Review their language and comprehension demand.
- The first five B2 stories are shorter than the five new B2 stories. Confirm the full set progresses in complexity and not just word count.
- Existing story catalogue flags still show narration and illustrations as not produced.
- No story audio or illustration should be treated as available merely because an asset manifest path exists.

## 5. Asset readiness

Planned assets include 45 full-story narrations, 360 sentence recordings, 45 illustrations, 3,000 word recordings, and 41 Mouth Coach phoneme samples/diagrams. These are planned asset counts, not delivered assets.

Before publication, require:
- General American pronunciation review;
- native-level English editing and Arabic translation review;
- question/answer key verification;
- level-fit review by qualified CEFR-aware editors;
- audio rights and recording approval;
- illustration rights and accessibility descriptions;
- final technical playback and timing checks.

## 6. Release gate

The story bank remains draft until:
1. the five question patches are safely applied;
2. the two lost-phone stories pass distinctness review;
3. B1/B2 level-fit review is complete;
4. Arabic and English editorial review is complete;
5. audio and illustration assets are produced and reviewed;
6. story completion and scoring behavior is tested against the existing runtime contract.

No database, migration, frontend, or production data was changed in this audit.

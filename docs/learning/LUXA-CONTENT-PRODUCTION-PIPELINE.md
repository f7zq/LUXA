# LUXA — Content Production and Editorial Pipeline (v0.8)

**Status:** Operating specification for preparing content files only.  
**Boundary:** No Supabase import, migrations, frontend changes, storage upload, or publication.

## 1. Content lifecycle

`idea → drafted → structurally_validated → language_reviewed → CEFR_reviewed → assessment_reviewed → asset_ready → accessibility_reviewed → piloted → approved → published`

Every state transition must record reviewer, timestamp, version, and evidence. A failed review returns the item to `drafted` with actionable feedback. A JSON-valid item is not automatically approved.

## 2. Vocabulary record enrichment

The audited source contains 3,000 vocabulary-sense rows but 2,977 written forms. Preserve all 3,000 sense IDs, including the 23 additional homograph/polysemy sense entries.

For each sense, the production target is:
- part of speech and sense-specific English definition;
- original Oxford CEFR metadata unchanged;
- separate LUXA Learning Stage;
- General American IPA reviewed against the intended sense and pronunciation;
- Arabic explanation and learner-friendly pronunciation support;
- two natural examples where possible: one simple context and one transfer context;
- 2–4 common collocations with grammatical pattern labels;
- word family/forms only when pedagogically useful;
- one recognition item, one no-options recall item, one listening item, and one independent sentence-use prompt;
- optional image only when it clarifies a concrete meaning and has alt text;
- audio asset ID only after recording, rights, and human pronunciation review.

Do not mechanically generate collocations, examples, IPA, or Arabic explanations and label them approved. Automated generation may create drafts only.

## 3. Audio pipeline

1. Freeze the exact source text and stable asset ID.
2. Record or license an en-US General American model.
3. Keep a lossless master and create delivery encodings after device testing.
4. Verify text/audio match, word boundaries, clipping, loudness, noise, and speaker consistency.
5. Have a qualified reviewer check pronunciation and naturalness.
6. Produce a slower version without changing phoneme quality unnaturally.
7. Record rights, provider/performer, license, permitted uses, and expiry.
8. Publish only after the manifest state is `approved`.

Planned inventory from the existing manifest remains a production target, not completed media: 3,000 word recordings; 45 story narrations; 360 story sentence clips; 45 illustrations; and 41 Mouth Coach samples, slow samples, and articulation diagrams.

## 4. Story pipeline

For each of the 45 catalogue stories:
- confirm CEFR fit using grammar, vocabulary, syntax, length, and inference load;
- edit English for naturalness and narrative coherence;
- review Arabic translation for meaning rather than word-for-word matching;
- validate every comprehension answer and distractor;
- include at least one retrieval task and one transfer task;
- add retelling, writing, speaking, or creative continuation prompts;
- produce full narration and sentence-level clips only after script freeze;
- produce one coherent illustration with alt text and rights metadata.

The 23 additional stories remain drafts and must not be merged into the live activity/path export before review.

## 5. Assessment item QA

For every objective:
- map each question to one skill and one target;
- ensure one defensible answer for single-answer items;
- verify accepted-answer variants for short response;
- audit distractors for ambiguity and accidental clues;
- add an explanation that teaches the reason;
- include at least one no-options retrieval or production item;
- retry with a different context and rotated item;
- test keyboard, screen reader, RTL/LTR, and low-bandwidth alternatives.

## 6. Review roles

| Review | Responsibility |
|---|---|
| English editor | Naturalness, grammar, spelling, register |
| CEFR reviewer | Level fit and prerequisite sequence |
| Arabic reviewer | Meaning, clarity, learner-friendly explanation |
| Assessment reviewer | Answer keys, distractors, rubric validity |
| Pronunciation reviewer | IPA, accent model, recordings |
| Accessibility reviewer | Captions, transcripts, alt text, keyboard and screen-reader access |
| Content owner | Final approval and release decision |

One person may perform more than one role only where qualified; automated checks do not replace specialist review.

## 7. Quality metrics

Track by level, skill, and item version:
- first-attempt accuracy;
- delayed recall after 1, 7, and 30 days;
- item discrimination and distractor selection;
- completion time and abandonment;
- speaking/writing rubric agreement between reviewers;
- audio replay and comprehension outcomes;
- learner-reported clarity;
- subgroup/device/accessibility failure rates.

Do not optimize solely for completion rate or daily streaks. Pause or revise items with ambiguity, unexpectedly high failure, answer leakage, or systematic subgroup/device disadvantage.

## 8. Required outputs per batch

Each content batch must include source data, stable IDs, schema version, change log, machine validation report, editorial checklist, unresolved issues, and explicit status. No item may silently move from draft to approved.

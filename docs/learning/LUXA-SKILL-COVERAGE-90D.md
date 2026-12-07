# LUXA — 90-Day Integrated Skill Coverage Overlay (v0.8)

**Status:** Proposed overlay; not imported or published.  
**Source map:** LUXA-90-DAY-DAILY-MAP.md.  
**Machine data:** content/skill_coverage_90_day_v0.8.json.

## Purpose

The original 90-day map describes daily vocabulary, grammar, and story goals but does not assign a concrete primary skill task to every learning day. This overlay fills that planning gap without changing the existing day assignments, word IDs, grammar IDs, story IDs, enrollment rules, or the database.

## Weekly rotation

Each six-day learning block rotates through:
1. Listening.
2. Reading.
3. Speaking.
4. Writing.
5. Pronunciation.
6. Integrated listening + speaking performance.

The seventh day remains catch-up/review. It introduces no fixed new vocabulary quota and selects work from due reviews and the learner's weakest independently evidenced skill.

The exact catch-up days remain 7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, and 84. Day 90 remains the final integrated performance assessment.

## Stage mapping

Each stage references the matching five sample activities in skill_activity_bank_v0.8.json. These are reusable task patterns, not permission to repeat the same exact prompt as evidence of mastery. Each daily use must receive a fresh content context, answer set, or prompt variant at the correct level.

- Foundation: sound/word listening, decoding, simple personal speech, spelling, and phoneme contrast.
- A1: practical messages, notices, simple requests, personal writing, and word stress.
- A2: changed plans, past experiences, practical emails, advice writing, and -ed endings.
- B1: short talks, comparison/argument, evidence reading, balanced opinion writing, and thought groups.
- B2: viewpoint synthesis, nuanced debate, tone/evidence analysis, synthesis writing, and prosody.

## Scoring and mastery

- The primary skill is scored independently.
- Supporting skills are not automatically counted as independent evidence.
- A daily task is not a level-exit test.
- Mastery requires varied task types, independent responses, delayed retrieval, and transfer.
- Final B2 decisions require a reviewed assessment and human review of production evidence.

## Time and workload

No fixed duration is asserted yet. Measure median and 90th-percentile time in learner pilots. If the total day becomes too heavy, reduce optional enrichment or extend the plan through an approved version; do not silently drop required content or claim completion.

## Verification

The v0.8 structural check confirms:
- 90 unique day records;
- 12 catch-up days matching the existing map;
- 77 active skill-practice/integrated days;
- one final assessment day;
- all referenced activity IDs exist in the 25-task bank;
- no new-vocabulary flag on catch-up days.

This is structural validation only. It does not prove educational effectiveness or readiness to publish.

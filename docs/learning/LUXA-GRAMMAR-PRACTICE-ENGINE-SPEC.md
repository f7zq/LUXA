# LUXA Grammar Practice Engine — Specification

**Status:** Draft reference engine; not connected, imported, or published.  
**Source:** Existing `content/learn_content.json` rows where `ctype = grammar`.

## Purpose
Provide a deterministic practice and feedback layer over the existing grammar curriculum without duplicating grammar lessons or changing the curriculum sequence.

## Curriculum boundary
- Foundation has no standalone grammar syllabus. Essential structures may appear as guided phrases and usage patterns inside Foundation activities.
- A1, A2, B1, and B2 use the 65 existing grammar records.
- The engine validates and serves only records with matching IDs/levels, instructional text, and valid objective questions. It never fabricates missing content.
- Summary-only records are excluded with explicit reason codes.

## Runtime contract
1. `validateGrammarBank(rows)` audits grammar records and reports eligible/rejected counts.
2. `createGrammarLesson({ rows, lessonId })` returns a learner-safe lesson preview.
3. `scoreGrammarSubmission({ rows, lessonId, responses })` scores objective responses after submission.
4. Unknown/duplicate task IDs fail closed; unanswered questions count as incorrect.
5. The preview excludes answer keys and question explanations. Feedback is available only in the post-submission result.

## Current task scope
The current source schema contains multiple-choice questions. The engine supports this existing form only. Fill-gap, reorder, transformation, error correction, and guided production are future content expansions, not claimed as implemented. Open-ended production requires a human rubric and is not automatically scored.

## Safety and integration
Pure functions only. No database, network, learner state, persistence, progression, mastery, adaptive scheduling, or certification behavior. Existing mastery and learning-path systems remain authoritative. Content remains draft pending editorial, CEFR, and answer-key review.

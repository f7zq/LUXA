# LUXA Reading Comprehension Engine — Specification

## Purpose
Provide a safe, deterministic reading-task adapter over the existing graded story corpus, with answer-key concealment before submission and transparent formative scoring after submission.

## Source and coverage
The source of truth is `content/stories_additional_23.json`. The current manifest indexes 23 stories and 92 existing multiple-choice comprehension questions across Foundation, A1, A2, B1, and B2. The engine does not duplicate or rewrite story text.

## Behavior
- Validate story level, passage, question structure, unique options, answer-option consistency, explanation, pass threshold, and editorial gate.
- Prepare an editorial preview containing English passage text and question options only.
- Do not expose Arabic translation, answer key, or explanations in the prepared preview.
- Grade a submitted answer map; normalize Unicode, case, basic punctuation, and whitespace.
- Treat unanswered questions as incorrect and reject unknown question IDs.
- Reveal correct answers and explanations only in the post-submission result.
- Use each story's existing pass_score.

## Explicit limits
No persistence, audio playback, text-to-speech, learner tracking, automatic mastery, progression authorization, or production learner delivery. Existing content remains pending editorial review. This engine is not an approval or publication tool.

## Test
`node --test content/tools/reading-comprehension-engine.test.mjs`

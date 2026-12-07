# LUXA — Writing Performance Engine

**Status:** Draft task bank and human-rubric reference evaluator; not connected to runtime.

## Contents

Twenty-five original writing prompts: five each for Foundation, A1, A2, B1, and B2. Tasks include guided sentences, messages, descriptions, emails, narratives, opinions, summaries, reviews, reports, arguments, and proposals.

Each task defines a real purpose, audience, prompt, instructions, level-appropriate language targets, self-check list, and word-count guidance. The bank contains no memorized sample answers.

## Scoring

The reference evaluator aggregates human reviewer scores on five dimensions:
- Task achievement — 25%
- Organization — 20%
- Vocabulary — 20%
- Grammar — 20%
- Mechanics — 15%

Each dimension uses a 0–4 scale. Low scores require an evidence note. Word count is reported as guidance only and does not change the quality score.

## API

- \`validateWritingTask(task)\`: checks task structure and rejects answer keys/sample answers.
- \`auditWritingTaskBank(bank, rubrics)\`: checks task IDs, rubric references, draft status, and level distribution.
- \`prepareWritingTask(task)\`: returns approved learner-facing prompts only.
- \`evaluateWritingReview(...)\`: aggregates human rubric scores; it does not automatically correct grammar or infer authorship.

## Boundaries

This engine does not use AI to score writing, detect AI authorship, persist learner text, award mastery, or unlock progression. Human review and calibration are required before scored use.

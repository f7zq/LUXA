# LUXA — Integrated Skills Curriculum Specification (v0.8)

**Status:** Draft content specification. No runtime, database, or UI implementation.  
**Purpose:** Close the audited gap where the exported learning set contains vocabulary, grammar, Foundation, and stories but no dedicated listening, speaking, writing, and systematic pronunciation activity collection.

## 1. Design rule

Every learning stage must develop receptive and productive skills. A learner must not advance by completing vocabulary cards alone. Each lesson or composite pack should combine a small number of focused activities and should score the primary skill separately from supporting skills.

- Receptive: listening and reading.
- Productive: speaking and writing.
- Language resources: vocabulary, grammar, pronunciation.
- Communicative performance: interaction, mediation, and creative transfer.

The framework must not equate exposure, time-on-task, number of words viewed, or multiple-choice recognition with mastery.

## 2. Skill coverage by stage

| Stage | Listening | Speaking | Reading | Writing | Pronunciation | Interaction |
|---|---|---|---|---|---|---|
| Foundation | Sound/word discrimination; simple instructions | Name, needs, familiar objects | Letter-sound decoding; labels and short sentences | Letter formation, spelling, sentence frames | Phoneme contrasts; CVC blending | Greeting and one-turn response |
| A1 | Time, place, routine, short dialogues | Requests, introductions, simple descriptions | Notices, messages, short factual text | 4–5 sentence personal paragraph | Word stress; clear final sounds | Ask/answer predictable follow-ups |
| A2 | Plan changes, reasons, short narratives | Past experience, advice, comparison | Emails, practical articles, inference | Connected paragraph and practical message | -ed endings; sentence rhythm | Maintain a short exchange |
| B1 | Main claim, supporting detail, attitude | Compare, explain, justify, respond | Argument, evidence, implied meaning | Organized opinion text and summary | Thought groups, sentence stress, linking | Handle follow-up and disagreement |
| B2 | Synthesize viewpoints, tone, assumptions | Defend nuanced position, respond spontaneously | Evaluate stance, qualification, evidence | Synthesis and balanced argument | Prosody for stance, emphasis, qualification | Negotiate meaning and repair misunderstanding |

These are curriculum targets, not a claim that one short task proves a CEFR level.

## 3. Activity structure

The machine-readable draft bank is `content/skill_activity_bank_v0.8.json`. It contains five task drafts per stage (25 total), each with:
- stable activity ID;
- primary and secondary skills;
- learner-facing prompt;
- stimulus requirements;
- response mode and expected length;
- scoring dimensions or proposed rubric ID;
- targeted feedback;
- editorial status.

The task bank deliberately marks missing audio and visual material as `not-produced`. The UI must not expose playback or recording controls until the asset exists and has passed review.

## 4. Lesson sequence

Recommended reusable sequence:
1. Retrieve one prerequisite.
2. Present a short model in context.
3. Check comprehension before showing a transcript or translation.
4. Give one guided attempt.
5. Ask for independent production.
6. Give skill-specific feedback.
7. Repeat with a different context.
8. Schedule delayed retrieval separately for the exact target and skill.

Do not force every micro-lesson to contain every skill. Balance the composite day and week instead.

## 5. Assessment rules

- Store separate evidence for listening, reading, speaking, and writing.
- Use recognition and recall for vocabulary; add listening recognition and independent sentence use.
- Speaking rubrics measure task completion, intelligibility, fluency, language control, and interaction. Native-accent similarity is not a criterion.
- Writing rubrics measure task completion, organization, range, accuracy, and register as appropriate to the level.
- Listening items must use unseen or rotated recordings and must not reveal answers in the transcript before the attempt.
- Reading tasks must include more than word lookup: main idea, detail, inference, tone, or argument as appropriate.
- Automated scoring must expose uncertainty and allow human review for high-stakes or final B2 decisions.
- No single activity or one 80% quiz establishes CEFR mastery.

## 6. Weekly balance

For each six-day learning block, include at least:
- 2 listening tasks;
- 2 speaking or interaction tasks;
- 2 reading tasks;
- 2 writing tasks;
- 2 pronunciation-focused micro-practices;
- one integrated performance task.

These are minimum coverage targets across the week, not a requirement to add ten separate full lessons. A single activity may support a secondary skill but must not be double-counted as independent evidence for both skills.

The seventh day is catch-up/review and should prioritize overdue weak skills rather than introducing a full new vocabulary load.

## 7. Release gates

A task is not publishable until its language, level, prompt, answer key/rubric, translation, assets, rights, accessibility, and learner-pilot evidence have been reviewed. The content bank is draft-only and must not be imported or published as-is.

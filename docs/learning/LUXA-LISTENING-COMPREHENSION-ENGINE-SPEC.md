# LUXA — Listening Comprehension Engine

**Status:** Draft engine and task bank; no listening audio is released or attached.

## Learner experience

A learner plays a short General American English recording, answers questions without seeing the transcript, then submits. Only after submission does the result reveal the transcript, correct answers, and feedback.

Question families: gist, detail, inference, sequence, speaker intent, and note completion. Supported answer forms: multiple choice, true/false, short answer, and ordered sequence.

## Level progression

- Foundation: familiar words and one-step instructions.
- A1: introductions, simple facts, and short announcements.
- A2: everyday exchanges, plans, reasons, and short narratives.
- B1: main ideas, supporting details, and straightforward inference.
- B2: arguments, qualifications, speaker intention, claims, evidence, and implications.

## API

- \`validateListeningTaskDraft(task)\`: checks content shape without pretending media exists.
- \`validateListeningTask(task)\`: requires approved, reviewed, rights-cleared audio and approved task status.
- \`prepareListeningTask(task)\`: returns learner-facing fields only; strips transcript, answer keys, and feedback.
- \`evaluateListeningAttempt({task, responses})\`: evaluates submitted answers and reveals transcript/feedback only in the result.
- \`auditListeningTaskBank(bank)\`: checks the draft task inventory and confirms missing audio remains blocked.

## Draft task bank

Ten tasks cover Foundation, A1, A2, B1, and B2. The bank includes transcripts, questions, answer keys, and feedback. Every audio asset is deliberately marked missing. The tasks are content drafts, not learner-ready lessons.

## Boundaries

This engine does not play media, record learner audio, perform speech recognition, persist attempts, award mastery, or unlock progression. Playback errors must be treated as unscorable technical failures—not incorrect answers.

# Algorithm 34 — Learning Motivation and Support

**Status:** Specification draft · **Version:** 1.0

## Purpose
Support sustainable motivation through meaningful goals, visible progress, autonomy and constructive encouragement—not guilt, coercion or compulsive streak mechanics.

## Inputs
Learner-selected goals; completed objectives; validated progress evidence; learner feedback on difficulty and confidence; optional reminder preferences; recent opt-outs and dismissals; achievement definitions.

## Procedure
1. Identify a meaningful, near-term milestone connected to the learner's chosen goal.
2. Select one supportive message style from a reviewed, non-shaming library.
3. Show progress only when supported by validated evidence and include uncertainty where needed.
4. Offer a small next action with an estimated time band.
5. If the learner declines, reduce reminders and respect the preference.
6. Treat missed days neutrally; offer a recovery route without loss threats.
7. Separate celebration from competitive ranking and avoid public disclosure of weaknesses.

## Output
A motivation suggestion with goal reference, evidence reference, optional next action, message template ID, expiry and opt-out state.

## Guardrails
No guilt, fear, false scarcity, streak-loss threats, deceptive countdowns or repeated prompts after dismissal. Do not infer emotional or mental-health states. No reward should encourage unsafe overuse.

## Metrics
Learner-reported helpfulness, voluntary return, reminder opt-out, completion of learner-chosen actions and negative-pressure reports.

## Acceptance tests
- A missed day never creates a punitive message.
- Dismissed prompts are suppressed.
- Progress claims link to valid evidence.
- Users can disable motivational prompts.
- No sensitive-state inference is used.

# Algorithm 45 — Learning Continuity Risk and Support

**Status:** Specification draft · **Version:** 1.0

## Purpose
Detect observable learning-continuity friction early and offer respectful support that helps learners resume without labeling, surveillance or pressure.

## Inputs
Recent voluntary learning activity; missed planned sessions; repeated task abandonment; learner-selected reminders; explicit difficulty feedback; content/accessibility failures; opt-outs and notification preferences.

## Procedure
1. Use only first-party learning events and explicit feedback; exclude private messages, social graph inference and sensitive traits.
2. Detect simple patterns such as repeated session interruption, inaccessible tasks or multiple missed planned sessions.
3. Separate product friction (broken audio, failed load) from learner behavior.
4. Require minimum observations and confidence before triggering a support suggestion.
5. Offer one neutral option: shorten the session, review a prerequisite, change modality or pause reminders.
6. Respect dismissal and suppress repeated outreach.
7. Never downgrade level, remove progress or penalize the learner because of a risk signal.
8. Allow learners to inspect and disable continuity prompts.

## Output
A coarse continuity-support state, evidence categories, confidence band, suggested support action, expiry and suppression status. No public risk label is created.

## Guardrails
Do not infer mental health, motivation, family circumstances or personal hardship. Do not expose a “dropout risk” score to peers, advertisers or public profiles. Do not use punitive streak mechanics.

## Metrics
Helpful-support acceptance, false-alert rate, reminder opt-out, successful learner-chosen resumption and accessibility issue resolution.

## Acceptance tests
- A risk signal never changes mastery or curriculum eligibility.
- Dismissed prompts are suppressed.
- Broken content is routed as product friction.
- No sensitive or social-graph data is used.
- Learner can disable continuity support.

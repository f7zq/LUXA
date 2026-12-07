# Algorithm 37 — Listening Adaptation

**Status:** Specification draft · **Version:** 1.0

## Purpose
Adapt listening tasks by speech rate, vocabulary load, speaker variation, context and replay support while keeping the target skill measurable.

## Inputs
Learner stage; listening objective; validated comprehension evidence; transcript and audio asset versions; vocabulary familiarity; playback history; declared speed preference; accessibility settings.

## Procedure
1. Choose an audio asset whose language, accent variety and content have passed review.
2. Set task difficulty from comprehension objective, not audio speed alone.
3. Control unknown vocabulary density, sentence length, speaker count and discourse complexity.
4. Offer normal-speed first where appropriate, with optional slower replay and segmented playback.
5. Ask comprehension questions tied to explicit evidence in the audio.
6. Distinguish listening comprehension from reading assistance; hide transcript during audio-only measurement unless the task tests multimodal comprehension.
7. Adapt the next task based on validated answer evidence and confidence.
8. Rotate voices and contexts gradually without making unfamiliar accent exposure a penalty.

## Output
Listening task plan with asset/version, target skill, difficulty band, playback options, question IDs and evidence result.

## Guardrails
Do not use unlicensed audio or synthetic voice without disclosure. Captions/transcripts must be available as accessibility support, but assessment mode must clearly state when they are disabled. Playback speed changes must not distort the assessed construct.

## Metrics
Comprehension accuracy, replay dependence, transfer to unseen audio, asset quality reports and performance across devices.

## Acceptance tests
- Transcript visibility is logged as an assessment condition.
- Broken/missing audio never counts as failure.
- Replay controls work with keyboard and assistive technology.
- Difficulty changes are traceable to evidence.
- Accent variation is introduced progressively and fairly.

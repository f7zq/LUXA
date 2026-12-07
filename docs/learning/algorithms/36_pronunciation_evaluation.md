# Algorithm 36 — Pronunciation Evaluation

**Status:** Specification draft · **Version:** 1.0

## Purpose
Evaluate intelligibility and target pronunciation features using transparent, phoneme-aware feedback. Accent imitation is not the goal.

## Inputs
Prompt text and phoneme sequence; language/variety model; learner audio with consent; audio quality diagnostics; expected stress/intonation features; model version; task-specific rubric.

## Procedure
1. Obtain explicit microphone permission and explain audio processing/retention.
2. Check clipping, noise, duration and speech presence; request a retry if unusable.
3. Align recognized speech to the expected prompt while allowing valid variants.
4. Estimate phoneme/word intelligibility, omissions, substitutions, stress and rhythm with confidence.
5. Separate recognition uncertainty from learner error.
6. Select at most a small number of actionable corrections.
7. Link feedback to mouth/phoneme guidance only when the mapping is validated.
8. Offer replay, slow model audio and another attempt; preserve a no-recording text alternative.

## Output
Pronunciation evidence with prompt ID, recognized tokens, phoneme-level confidence bands, intelligibility score band, detected issue codes, model/version and consent/retention metadata.

## Guardrails
Do not label a learner by nationality or accent. Do not claim clinical diagnosis. Low-confidence audio must return “unable to assess.” Raw audio is not retained unless explicitly authorized and governed by a retention policy.

## Metrics
Human-rated intelligibility agreement, false correction rate, confidence calibration, device/noise robustness and learner improvement.

## Acceptance tests
- Poor-quality audio returns retry/unassessable, not a low score.
- Valid accent variants are accepted.
- Uncertain phoneme alignment is not presented as fact.
- Microphone denial leaves an alternative practice route.
- No audio is stored without the required consent.

# Algorithm 50 — Mouth Coach Viseme Synchronization and Speech Feedback

**Status:** Specification draft · **Version:** 1.0  
**Depends on:** 07 Speaking & Mouth Coach, 12 Audio & Visual Pipeline, 18 Accessibility, 36 Pronunciation Evaluation

## Purpose
Coordinate reviewed phoneme-to-viseme guidance, audio playback and mouth animation so learners can observe articulation timing. This is a pronunciation-learning aid, not a medical or anatomical diagnostic system.

## Inputs
Reviewed phoneme sequence; validated phoneme-viseme mapping; word/phoneme timestamps from the audio asset; voice/audio version; animation rig and viseme set version; optional learner recording and pronunciation evidence; device/render capability; reduced-motion and accessibility preferences.

## Procedure
1. Validate that the audio, transcript, phoneme sequence and timestamps share the same content version.
2. Confirm every phoneme maps to an approved viseme or a documented neutral/transition state.
3. Normalize timestamps and detect gaps, overlaps and out-of-range values.
4. Build a deterministic timeline of viseme events with start/end time, blending weight and transition easing.
5. Synchronize playback and animation using the audio clock as the authoritative timeline; do not rely on independent frame timers.
6. Apply coarticulation transitions and blend adjacent visemes to avoid abrupt mouth jumps.
7. On pause, seek, playback-rate change or interruption, recompute the current viseme from the audio position.
8. If timing or mapping confidence is insufficient, show a static articulation diagram or text cue instead of fabricated lip motion.
9. If learner audio is evaluated, use Algorithm 36's confidence-aware evidence and display differences only when reliable.
10. Provide captions, phoneme labels, replay/slow controls and reduced-motion behavior.

## Output
Versioned viseme timeline, phoneme alignment confidence, asset compatibility result, current playback position and optional pronunciation feedback references.

## Guardrails
Do not fabricate recordings, anatomical diagrams or animation assets. Do not claim exact lip-sync when only approximate word timing exists. Do not store learner recordings without explicit consent. Avoid presenting one accent's articulation as universal.

## Metrics
Audio-animation synchronization error, mapping coverage, user comprehension, replay success, reduced-motion compliance and false pronunciation-feedback rate.

## Acceptance tests
- Seek/pause/resume always restores the correct viseme.
- Missing timestamps trigger safe static fallback.
- Audio/transcript/phoneme version mismatch blocks animation.
- Reduced-motion users receive an accessible alternative.
- Uncertain pronunciation analysis is labeled unassessable.

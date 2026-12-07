# Algorithm 50 — Mouth Coach Viseme Synchronization and Speech Feedback

**Status:** Proposed specification; requires speech-language specialist review and real media assets.  
**Scope:** Coordinate reviewed General American audio with instructional mouth animation and define safe boundaries for optional learner speech feedback.  
**Non-goal:** Do not claim that audio alone reveals exact tongue position or that automated pronunciation scoring is a clinical assessment.

## 1. Separate two products

### A. Instructional articulation animation
A pre-authored, reviewed animation synchronized to a reference recording. It teaches a target phoneme or phrase using mouth/lip/jaw/tongue cues.

### B. Learner speech feedback
An optional evaluation of a learner's recorded attempt. It may provide confidence-qualified feedback on supported acoustic features. It must not pretend to observe articulatory anatomy from audio alone.

The first feature can work without a learner microphone. The second requires explicit consent, privacy/retention rules, and a validated speech evaluation pipeline.

## 2. Reference asset package

Each reviewed phoneme or phrase package contains:
- stable phoneme/phrase ID and content version;
- dialect label (en-US General American reference);
- reviewed reference transcript and IPA;
- approved normal-speed audio;
- approved slow audio, if produced;
- time-aligned viseme sequence;
- articulation cue IDs for lips, jaw, tongue, airflow, and voicing;
- contrast/minimal-pair references;
- reviewer identity, license, and approval date;
- captions/transcript and accessible non-animation alternative.

A JSON manifest is not proof that any media asset exists.

## 3. Synchronization algorithm

1. Load only an approved manifest and its exact audio/animation assets.
2. Verify audio duration, manifest duration, and monotonically increasing timestamps.
3. Normalize timeline origin to audio start.
4. For each frame, interpolate between adjacent viseme keyframes.
5. Clamp normalized visual parameters to declared ranges.
6. Keep phoneme transitions and coarticulation smooth; avoid abrupt mouth jumps.
7. Pause animation when audio pauses; resume from the correct offset.
8. On seek/replay, recompute the frame from audio current time rather than advancing an independent animation timer.
9. On buffering or audio failure, freeze or hide the animation and expose a clear retry state.
10. On reduced-motion preference, provide a static diagram and audio controls.

## 4. Coarticulation and dialect

Visemes are visual groupings, not one-to-one phoneme identities. Several phonemes may share a visible mouth shape. The manifest must represent coarticulation across neighboring sounds and must not imply that every IPA symbol has a unique lip pose.

General American varies by speaker and region. The product should use a consistent reference model while noting common mergers/allophones (for example, /ɑ/–/ɔ/ merger) where relevant. Do not mark a learner wrong for a valid regional variant when intelligibility is preserved.

## 5. Optional learner speech evaluation

Before capture:
- explain purpose and limitations;
- request explicit opt-in;
- offer a non-recording alternative;
- disclose retention, deletion, and any third-party processing.

Evaluation output should include:
- supported target segments only;
- confidence per result;
- model/reference version;
- audio-quality status;
- feedback code and practice suggestion;
- explicit unavailable/low-confidence states.

Do not infer tongue placement, health status, identity, or accent quality from a voice recording. Do not penalize a learner solely for not matching the reference speaker.

## 6. Failure behavior

- Missing asset or invalid timeline: disable synchronization; never play a mismatched clip.
- Unsupported phoneme or regional variant: show educational guidance without a score.
- Low signal/noise or clipped recording: return low confidence and ask for an optional retry.
- Consent absent: do not capture or upload audio.
- Provider/model outage: retain no fabricated score; offer text/contrast practice.
- Reduced motion: use static articulation illustration and accessible text cues.

## 7. Acceptance tests

- Every viseme timestamp is finite, ordered, and within audio duration.
- Seeking, replaying, pausing, and buffering keep animation aligned to audio.
- No audio/animation asset appears before approval.
- Reduced-motion and keyboard controls work.
- No recording occurs without explicit consent.
- Low-confidence or unsupported speech returns no misleading pass/fail.
- Regional variation does not trigger an automatic error when intelligibility is adequate.
- Animation metadata never claims to measure hidden anatomical movement from audio.

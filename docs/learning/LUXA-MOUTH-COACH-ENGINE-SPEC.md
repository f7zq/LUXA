# LUXA Mouth Coach — Executable Practice Engine

**Status:** Draft reference engine; not connected to the website.  
**Source inventory:** \`content/mouth_coach_phonemes.json\` (24 consonants, 17 vowels, 9 minimal pairs, 4 connected-speech phenomena).

## What the learner practices

The intended sequence is: listen → observe → isolate → discriminate → word → phrase → sentence → connected speech → self-check → transfer.

The planner maps each phoneme to its articulation cues, example words, and available minimal pairs. It creates ten ordered steps, but it does not pretend missing recordings, diagrams, or prompts exist. A step requiring unavailable or unapproved media is explicitly \`blocked_missing_evidence\`.

## Level progression

- Foundation: letter names/sounds and early sound awareness; selected familiar consonants only.
- A1: core consonants and common short vowels.
- A2: remaining vowel qualities, tense/lax contrasts, diphthongs, and rhotic vowels.
- B1: stress, linking, flap, schwa reduction, and phrases/sentences.
- B2: natural connected speech, intonation, rhythm, register, and transfer to spontaneous speech.

## API

### \`validateMouthCoachInventory(inventory)\`

Checks phoneme identifiers, duplicates, example words, articulatory fields, minimal-pair references, and the ten required training stages.

### \`buildMouthCoachSession({inventory, phoneme, learner_level, assets, session_id})\`

Returns a draft session with ten steps and per-step readiness. Assets are considered usable only when approved, reviewed, and rights-cleared. Isolation requires normal and slow audio; discrimination requires a curated pair plus approved pair audio. Example-word and text-cue practice can be ready without audio.

### \`evaluateMouthCoachReflection({session_id, phoneme, reflection})\`

Scores five learner self-reflection answers. This is a practice reflection only—not acoustic analysis, pronunciation accuracy, mastery, or progression evidence.

## Asset contract

Audio/slow audio records use \`{asset_id, status, reviewed_by, license_status}\`. Phrase, sentence, connected-speech, and pair assets must be curated and approved before release. The draft bank contains 41 phoneme records, 82 original phrase/sentence prompts, and five connected-speech prompts; `toMouthCoachAssets` exports only records carrying approved status, reviewer identity, and cleared rights. Missing media remains blocked; no fake playback control or generated placeholder asset is allowed.

## Safety and pedagogical boundaries

- No audio recording by default; explicit consent is required if recording is later introduced.
- Camera is never required.
- Audio alone cannot establish tongue placement or anatomical movement.
- A self-check score is not a pronunciation score.
- General American is the reference model, not a claim that all US speakers sound identical.
- A qualified pronunciation/phonetics reviewer must approve the phoneme descriptions and media before publication.

## Verification

Run \`node --test content/tools/mouth-coach-engine.test.mjs\`.

# Learning Runtime Contracts — Draft TypeScript Shapes

**Status:** Proposed boundary contracts only. These types are not wired to the current application and do not describe an approved SQL schema.

The current frontend's `LessonCard.payload: Record<string, unknown>` is too permissive for a growing activity catalogue. The following is a starting point for a runtime-validated discriminated union. The final shape must be reconciled against actual `learn_content.json`, the 90-day packs, existing migrations, and page implementations before code changes.

## 1. Shared primitives

```ts
export type CEFR = "Pre-A1" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type LuxaStage = "foundation" | "a1" | "a2" | "b1" | "b2";
export type Skill =
  | "vocabulary" | "grammar" | "listening" | "speaking"
  | "reading" | "writing" | "pronunciation" | "interaction" | "creativity";

export type ContentVersion = {
  content_id: string;
  version: number;
  status: "draft" | "in_review" | "approved" | "published" | "needs_revision";
};
```

Keep original Oxford CEFR as source metadata. `LuxaStage` is the product's progression grouping and must not overwrite or infer the original CEFR field.

## 2. Activity payload union

```ts
type BaseActivity = ContentVersion & {
  activity_id: string;
  title: string;
  skill: Skill;
  estimated_minutes: number;
  required: boolean;
  prerequisites: string[];
};

export type VocabularyActivity = BaseActivity & {
  type: "vocabulary";
  items: Array<{
    sense_id: string;
    word: string;
    part_of_speech: string;
    meaning_ar: string;
    ipa?: string;
    audio_asset_id?: string;
    examples: Array<{ en: string; ar?: string; audio_asset_id?: string }>;
    collocations: string[];
    source_cefr: CEFR;
    luxa_stage: LuxaStage;
  }>;
};

export type ListeningActivity = BaseActivity & {
  type: "listening";
  audio_asset_id: string;
  transcript_id?: string;
  questions: Array<{ id: string; prompt: string; answer_key_id: string }>;
};

export type SpeakingActivity = BaseActivity & {
  type: "speaking";
  prompt: string;
  rubric_id: string;
  reference_audio_asset_ids?: string[];
  response_mode: "recorded" | "live" | "guided";
};

export type ReadingActivity = BaseActivity & {
  type: "reading";
  passage_id: string;
  questions: Array<{ id: string; prompt: string; answer_key_id: string }>;
};

export type WritingActivity = BaseActivity & {
  type: "writing";
  prompt: string;
  rubric_id: string;
  min_words?: number;
  max_words?: number;
};

export type GrammarActivity = BaseActivity & {
  type: "grammar";
  concept_id: string;
  explanation_id: string;
  questions: Array<{ id: string; prompt: string; answer_key_id: string }>;
};

export type PronunciationActivity = BaseActivity & {
  type: "pronunciation";
  phoneme_ids: string[];
  articulation_manifest_version: number;
  exercise_ids: string[];
};

export type ActivityPayload =
  | VocabularyActivity | ListeningActivity | SpeakingActivity
  | ReadingActivity | WritingActivity | GrammarActivity | PronunciationActivity;
```

This sample intentionally omits unknown activity types until the current catalogue is fully inventoried. Do not force an existing activity into a wrong type just to satisfy the union; add a reviewed type with its own validator.

## 3. Learner evidence event

```ts
export type EvidenceEvent = {
  event_id: string;             // server-issued idempotency identity
  learner_id: string;           // server derives from auth, never trusts body
  activity_id: string;
  content_version: number;
  item_id?: string;
  skill: Skill;
  task_type: string;
  attempted_at: string;         // server timestamp
  correctness?: number;        // normalized 0..1 where applicable
  rubric_score?: number;       // rubric-defined, not a generic percentage
  assisted: boolean;
  hint_count: number;
  response_mode: "recognition" | "recall" | "listening" | "speaking" | "writing" | "pronunciation" | "interaction";
  transfer_context_id?: string;
  algorithm_version: string;
};
```

The client may submit the learner's response and interaction metadata, but the server must derive learner identity, timestamps, correctness where answer keys exist, reward eligibility, and final mastery decisions.

## 4. Mastery response

```ts
export type MasteryState = "not_seen" | "learning" | "practicing" | "provisional" | "mastered" | "needs_recovery";

export type MasterySummary = {
  item_id: string;
  state: MasteryState;
  evidence_count: number;
  independent_evidence_count: number;
  skills: Partial<Record<Skill, {
    assessed: boolean;
    score?: number;
    last_evidence_at?: string;
    confidence: "low" | "medium" | "high";
  }>>;
  next_review_at: string | null;
  algorithm_version: string;
  reason_code: string;
};
```

A skill without evidence is `assessed: false`, not an assumed zero or pass. A vocabulary recognition result cannot mark speaking or listening mastered.

## 5. Review scheduling

```ts
export type ReviewGrade = "again" | "hard" | "good" | "easy";

export type ReviewSubmission = {
  item_id: string;
  response: string;
  grade?: ReviewGrade;
  hint_used: boolean;
  elapsed_ms?: number;
  content_version: number;
  idempotency_key: string;
};

export type ReviewSchedule = {
  item_id: string;
  due_at: string;
  interval_days: number;
  repetitions: number;
  lapses: number;
  ease_factor?: number;
  schedule_version: string;
};
```

The user-facing current API has `review_answer(item, correct)`; any richer grading contract is a future additive/versioned change, not a silent signature replacement.

## 6. Daily curriculum manifest

```ts
export type DailyManifest = {
  plan_version: string;
  day_number: number; // 1..90
  luxa_stage: LuxaStage;
  mode: "on_track" | "catch_up" | "recovery" | "review_only";
  required_components: Array<{
    component_id: string;
    source_activity_ids: string[]; // preserve every original atomic ID
    skills: Skill[];
    estimated_minutes: number;
    prerequisite_ids: string[];
  }>;
  optional_activity_ids: string[];
  review_item_ids: string[];
  target_minutes: number;
  completion_rule_version: string;
};
```

A component may group several atomic activities to fit the existing engine's direct activity cap. It must not discard, merge away, or mark uncompleted atomic source IDs as done.

## 7. Mouth Coach articulation manifest

```ts
export type PhonemeArticulation = {
  phoneme_id: string;
  ipa: string;
  dialect: "en-US";
  reviewed_by: string;
  content_version: number;
  audio_asset_id: string;
  viseme_sequence: Array<{
    viseme_id: string;
    start_ms: number;
    end_ms: number;
    jaw_open: number;       // normalized 0..1
    lip_round: number;      // normalized 0..1
    lip_spread: number;     // normalized 0..1
    tongue_pose_id?: string;
    airflow_cue?: "oral" | "nasal" | "continuous" | "stop";
    voicing?: "voiced" | "unvoiced";
  }>;
  slow_audio_asset_id?: string;
  contrast_phoneme_ids: string[];
  instructional_notes_id: string;
};
```

The backend returns references and timing metadata; the frontend renders the animation. A manifest entry is not proof that the audio, animation, or model asset has been produced.

## 8. Speech evaluation must be a separate optional contract

```ts
export type SpeechEvaluation = {
  evaluation_id: string;
  status: "scored" | "low_confidence" | "unavailable" | "not_supported";
  phoneme_feedback: Array<{
    phoneme_id: string;
    confidence: number;
    feedback_code: string;
  }>;
  model_version: string;
  reference_set_version: string;
  limitations: string[];
};
```

No speech score should be fabricated when consent is absent, audio quality is insufficient, the model is unavailable, or the phoneme is unsupported. Define retention/deletion and provider processing before accepting raw voice data.

## 9. Validation and compatibility requirements

- Implement runtime validators at the API boundary; TypeScript types alone are insufficient.
- Validate maximum array counts, string lengths, enum values, numeric ranges, IDs, and content versions.
- Keep the current RPC response shape until a compatibility plan and frontend migration exist.
- Include unknown/missing asset behavior in every media-backed contract.
- Keep server-side scoring and progression authoritative.
- Version every algorithm and content manifest used to make a learner decision.
- Add deterministic fixtures for each activity type and every negative validation path.

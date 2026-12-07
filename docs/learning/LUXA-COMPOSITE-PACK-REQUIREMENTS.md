# LUXA — Composite Learning Pack Requirements (v0.8)

**Status:** Requirements only. No backend or frontend implementation.  
**Reason:** The current 90-day administration flow limits a day to 20 activity IDs, while the proposed learning packs may contain up to 62 direct content references. Truncating the pack would silently omit learning content.

## 1. Required model

A daily pack is a container, not a lesson activity. It may contain ordered sections, and each section may reference multiple content items. The learner-facing activity count must be distinct from the number of underlying content references.

Suggested logical structure:

```ts
type PackSectionKind =
  | "retrieval" | "vocabulary" | "grammar" | "listening"
  | "reading" | "speaking" | "writing" | "pronunciation"
  | "story" | "social-transfer" | "assessment";

interface CompositeLearningPack {
  schema_version: string;
  pack_id: string;
  day: number;
  stage: "Foundation" | "A1" | "A2" | "B1" | "B2" | "Final";
  estimated_minutes: number;
  objectives: string[];
  sections: Array<{
    section_id: string;
    kind: PackSectionKind;
    required: boolean;
    estimated_minutes: number;
    content_refs: Array<{ content_type: string; content_id: string }>;
    assessment_refs: string[];
  }>;
  completion_policy: {
    required_sections: string[];
    pass_threshold: number;
    retry_uses_new_items: boolean;
  };
  editorial_status: "draft" | "reviewed" | "approved";
}
```

This is a proposed content contract, not an approved runtime schema.

## 2. Runtime behavior that must be designed before implementation

- Server validates the pack version, publication status, learner enrollment, Cairo day gate, and section eligibility.
- A content reference is resolved by stable ID and version; missing or retired references fail closed with a recoverable error.
- Progress is recorded at both section and target-skill level. Reopening a completed section must not duplicate XP or completion events.
- Idempotency keys protect section completion, assessment submission, and retry creation.
- Assessment question pools are selected from the pack's eligible content, but answer keys remain server-side.
- Retries use fresh items and preserve the original attempt record.
- Due review items may be inserted as a separate review section; they must not silently replace required new content.
- Completion is not awarded because a pack was opened or every card was viewed.
- A late completion does not unlock the next Cairo day early; existing agreed daily gate behavior remains authoritative.
- Pack changes are frozen after publication/enrollment or require an explicit version migration that preserves learner progress.

## 3. Workload and pacing safeguards

The current proposal distributes 3,000 vocabulary senses over 56 new-vocabulary days, approximately 45–59 senses per learning day. This is a high-load hypothesis, not a proven learning rate.

Before publishing:
1. Pilot representative Foundation, A1, A2, B1, and B2 weeks with actual learners.
2. Measure median and 90th-percentile completion time by section and skill.
3. Measure delayed retrieval after 1, 7, and 30 days.
4. Reduce new items or extend the plan when recall falls below the agreed threshold.
5. Keep review and production time in the day budget.
6. Do not promise B2 in 90 days as a guaranteed outcome.

## 4. Migration and compatibility gates

Before any runtime work:
- inspect the new website and its actual API/database contracts;
- compare this proposed structure with current learning-day APIs;
- design backward-compatible read behavior for existing learners;
- define rollback and versioning without deleting progress;
- write unit, integration, concurrency, authorization, and regression tests;
- use a clean staging environment and explicit owner approval before migrations.

No SQL, RLS, frontend, or production change is authorized by this requirements document.

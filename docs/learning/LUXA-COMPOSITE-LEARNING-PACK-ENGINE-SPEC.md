# LUXA — Composite Learning Pack Engine

**Status:** Proposed algorithm specification; not runtime-integrated, not imported, not published.  
**Scope:** Learning-content packaging only. No frontend, backend, database, Supabase, or production changes.

## 1. Problem

The 90-day curriculum contains logical daily packs whose child activity count can exceed the current consumer's 20-direct-ID limit. The read-only audit found 56 affected days; the largest observed pack has 62 direct item IDs. A direct list limit is a transport/consumer constraint, not a pedagogical limit.

The engine must preserve every intended child and the original teaching sequence while exposing bounded pages/segments to consumers that cannot accept a large flat list.

## 2. Core model

- **Logical pack:** the original day-level learning unit (stable `pack_id`, day, phase, objectives, target minutes, review policy, assessment contract).
- **Child activity:** one existing canonical activity identified by stable `activity_id`; it is never copied into a new canonical content record.
- **Segment:** a deterministic, ordered window of child references. Default maximum is 20 direct child references per segment.
- **Manifest:** a derived, immutable description of the logical pack, ordered child IDs, segment boundaries, counts, source hashes, and checksum.
- **Expansion:** resolving a segment's IDs to canonical content at read time; no mutation or duplication of source records.

A segment is a delivery unit only. It is not a new lesson, a new mastery target, or a new completion authority.

## 3. Input contract

Required input:
- one logical pack with stable `pack_id` and integer day;
- ordered child references grouped by their pedagogical role (Foundation, vocabulary, grammar, story, project, assessment/review);
- a declared expected child count;
- a pinned canonical content snapshot and its source hash;
- a policy version and segment size.

Reject input if the pack ID is blank, day is outside 1–90, IDs are duplicated, required child references do not resolve, declared counts disagree, or source identity is not pinned. Preserve the original arrays and order; do not silently sort by ID.

## 4. Deterministic segmentation algorithm

1. Validate the logical pack and resolve each child reference against the pinned content snapshot.
2. Construct one ordered stream using the explicit pedagogical group order declared by the pack schema. Preserve within-group order exactly.
3. Assign each child a zero-based `global_index` and retain its `group_key` and original group index.
4. Partition the stream into contiguous windows of at most `max_children_per_segment` (default 20). Never reorder, filter, truncate, or deduplicate as a repair.
5. Give each segment a stable ID: `{pack_id}:S{1-based-two-digit-index}`.
6. Record each segment's inclusive start/end indices, ordered child IDs, child count, and checksum.
7. Record a manifest total equal to the original expected child count and verify that concatenating all segments reproduces the exact original ordered ID stream.
8. Resolve child payloads lazily when requested. The manifest stores references, not duplicated canonical lesson payloads.
9. Return an explicit `legacy_compatible=false` result when the consumer only supports a flat list of at most 20 IDs and the logical pack has more than 20 children.

The segmentation is a lossless representation of one logical pack. A consumer must not interpret each segment as a separate day or separately award completion.

## 5. Runtime-independent pseudocode

```text
buildManifest(pack, snapshot, policy):
  assertPinned(snapshot.commit, snapshot.sourceHashes)
  stream = flattenInDeclaredGroupOrder(pack)
  assert stream.length == pack.expected_child_count
  assert all IDs are non-empty and unique
  assert every ID resolves in snapshot
  segments = []
  for start in range(0, stream.length, policy.max_children_per_segment):
    children = stream[start : start + policy.max_children_per_segment]
    segments.append(segment(pack.id, segments.length + 1, start, children))
  assert concat(segments.child_ids) == stream.ids
  assert total(segments.child_count) == stream.length
  return manifest(pack, segments, checksum(snapshot, pack, stream))
```

## 6. Ordering and pedagogy

- Preserve explicit source order; never sort alphabetically or by database retrieval order.
- Preserve checkpoints and their intended word boundaries.
- Keep story and grammar activities in their declared pedagogical positions.
- Do not split an indivisible activity. Segmentation splits only between child IDs.
- If the source schema declares atomic groups, keep each group intact. If an atomic group exceeds the segment limit, mark the pack `requires_atomic_group_policy_review`; do not break it automatically.
- Catch-up/review days remain review-only and cannot acquire new content through expansion.
- Assessment thresholds and production evidence remain attached to the logical pack.

## 7. Identity, progress, and completion invariants

- Canonical activity IDs remain the only mastery targets.
- Segment IDs are transport identifiers and must never be written as activity IDs.
- Completing a segment does not complete the logical pack.
- A logical pack is complete only when all required child activities have valid completion evidence under the relevant learning rules.
- Mastery remains owned by the Mastery Evidence Engine; due dates remain owned by Spaced Retrieval; scoring remains owned by Assessment.
- Replaying or retrying a segment is idempotent and cannot create duplicate progress evidence.
- Partial completion must survive segment navigation and retry.
- A child appearing in multiple practice contexts retains one canonical identity; pack membership alone does not grant mastery.

## 8. Checksums and reproducibility

Use canonical JSON serialization (UTF-8, stable object-key ordering, no insignificant whitespace) and SHA-256. The manifest checksum covers:
- policy/schema version;
- logical pack identity and day;
- pinned source commit and relevant source blob hashes;
- ordered child IDs with group keys and global indices;
- segment size and segment boundaries.

A changed child order, child ID, source version, group boundary, or policy version must change the checksum. A retry on identical pinned inputs must produce byte-equivalent manifest data, excluding generated timestamp metadata.

## 9. Compatibility and release gates

- Legacy flat-list consumer: compatible only when total direct child count is within its limit.
- Composite-aware consumer: must understand manifest, segments, logical pack identity, ordered expansion, and aggregate completion.
- No import/publish until a consumer contract and its tests explicitly support composite manifests.
- All children must resolve; IDs must be unique; checksums and expected counts must match; no child may be dropped to fit the legacy limit.
- A consumer must acknowledge the full manifest checksum before accepting a segment.
- Human curriculum review remains required for pedagogical appropriateness and workload.

## 10. Failure behavior

Fail closed with stable reason codes:
- `PACK_ID_MISSING`
- `PACK_DAY_OUT_OF_RANGE`
- `CHILD_ID_EMPTY`
- `CHILD_ID_DUPLICATE`
- `CHILD_REFERENCE_MISSING`
- `EXPECTED_COUNT_MISMATCH`
- `SOURCE_SNAPSHOT_UNPINNED`
- `ATOMIC_GROUP_EXCEEDS_LIMIT`
- `MANIFEST_CHECKSUM_MISMATCH`
- `SEGMENT_SEQUENCE_GAP`
- `LEGACY_CONSUMER_LIMIT_EXCEEDED`
- `VOCABULARY_CHECKPOINT_MISMATCH`
- `B2_PROJECT_REQUIRED_FIELD_MISSING`
- `CANONICAL_CONTENT_ID_DUPLICATE`
- `DUPLICATE_PACK_ID`
- `DUPLICATE_PACK_DAY`
- `PACK_DAY_COVERAGE_INVALID`
- `NEW_CONTENT_ON_CATCHUP_DAY`

Do not auto-repair, silently skip, truncate, reorder, or mark a failed pack ready.

## 11. Explicit non-goals

This specification does not implement API endpoints, React components, database tables, Supabase functions, migrations, learner-progress persistence, or production imports. It defines the content packaging contract and deterministic reference algorithm for later integration after the owner supplies the site/backend implementation plan.

## 6.1 Existing curriculum structures

- Vocabulary checkpoints in `vocabulary_checkpoints` are atomic pedagogical groups. The packer must preserve each checkpoint as one unit and must not split it across segments. The flattened checkpoint IDs must exactly equal `vocabulary_item_ids` in order; otherwise emit `VOCABULARY_CHECKPOINT_MISMATCH`.
- The inline `b2_project` object is retained as logical-pack metadata and included in the manifest checksum. It is not falsely resolved as a canonical `learn_content.item_id`; a later consumer must preserve its project ID, title, and output contract. The existing day-90 capstone does not define a `skill` field, so `skill` is optional metadata and must not be invented or required by structural validation.
- Canonical references and inline project definitions remain distinct source types.

## 6.2 Machine-readable manifest contract

The machine-readable output contract is defined in `content/schemas/composite-learning-pack-manifest.schema.json` using JSON Schema 2020-12. The schema describes the derived manifest, per-segment checksums, source snapshot hashes, inline B2 project metadata, and validation findings. Schema validity does not imply pedagogical approval, consumer compatibility, learner completion, or permission to import/publish.

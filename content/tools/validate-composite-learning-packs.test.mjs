import test from "node:test";
import assert from "node:assert/strict";
import { buildPackManifest } from "./validate-composite-learning-packs.mjs";

const known = new Set(["a", "b", "c", "d"]);
const source = { sourceCommit: "abcdef1234567", sourceHashes: { packs: "p", content: "c", stories: "s" } };
const pack = (ids) => ({
  pack_id: "LP-D11", day: 11, phase: "A1", type: "learning",
  foundation_item_ids: [], vocabulary_item_ids: ids,
  grammar_item_ids: [], story_item_ids: [],
});

test("keeps an exact 20-child pack in one segment", () => {
  const ids = Array.from({ length: 20 }, (_, i) => `v${i}`);
  const result = buildPackManifest(pack(ids), new Set(ids), source);
  assert.equal(result.segments.length, 1);
  assert.equal(result.segments[0].child_count, 20);
  assert.equal(result.legacy_compatible, true);
});

test("splits 62 children into contiguous lossless segments", () => {
  const ids = Array.from({ length: 62 }, (_, i) => `v${i}`);
  const result = buildPackManifest(pack(ids), new Set(ids), source);
  assert.deepEqual(result.segments.map((s) => s.child_count), [20, 20, 20, 2]);
  assert.deepEqual(result.segments.flatMap((s) => s.child_ids), ids);
  assert.equal(result.legacy_compatible, false);
});

test("preserves original order rather than sorting IDs", () => {
  const ids = ["c", "a", "d", "b"];
  const result = buildPackManifest(pack(ids), known, { ...source, maxChildren: 2 });
  assert.deepEqual(result.ordered_child_ids, ids);
  assert.deepEqual(result.segments.flatMap((s) => s.child_ids), ids);
});

test("rejects duplicate child IDs", () => {
  const result = buildPackManifest(pack(["a", "b", "a"]), known, source);
  assert.equal(result.validation.valid, false);
  assert.ok(result.validation.findings.some((f) => f.code === "CHILD_ID_DUPLICATE"));
});

test("rejects missing child references", () => {
  const result = buildPackManifest(pack(["a", "missing"]), known, source);
  assert.ok(result.validation.findings.some((f) => f.code === "CHILD_REFERENCE_MISSING"));
});

test("keeps segment completion separate from mastery contract", () => {
  const result = buildPackManifest(pack(["a", "b"]), known, source);
  assert.equal(result.policy_id, "luxa-composite-learning-pack-v1");
  assert.equal(result.ordered_child_ids.length, 2);
  assert.equal("mastered" in result, false);
});

test("is deterministic for identical pinned inputs", () => {
  const input = pack(["b", "a", "c"]);
  const first = buildPackManifest(input, known, source);
  const second = buildPackManifest(input, known, source);
  assert.equal(first.manifest_checksum, second.manifest_checksum);
});

test("keeps each vocabulary checkpoint intact across segment boundaries", () => {
  const input = {
    ...pack(["a", "b", "c", "d"]),
    vocabulary_checkpoints: [["a", "b", "c"], ["d"]],
  };
  const result = buildPackManifest(input, known, { ...source, maxChildren: 3 });
  assert.deepEqual(result.segments.map((s) => s.child_ids), [["a", "b", "c"], ["d"]]);
  assert.equal(result.validation.valid, true);
});

test("flags checkpoint mismatch instead of silently reordering", () => {
  const input = {
    ...pack(["a", "b", "c"]),
    vocabulary_checkpoints: [["b", "a"], ["c"]],
  };
  const result = buildPackManifest(input, known, source);
  assert.ok(result.validation.findings.some((f) => f.code === "VOCABULARY_CHECKPOINT_MISMATCH"));
});

test("retains an oversized atomic group in an explicitly invalid manifest", () => {
  const ids = ["a", "b", "c", "d"];
  const input = { ...pack(ids), vocabulary_checkpoints: [ids] };
  const result = buildPackManifest(input, known, { ...source, maxChildren: 3 });
  assert.equal(result.segments[0].child_count, 4);
  assert.deepEqual(result.segments.flatMap((segment) => segment.child_ids), ids);
  assert.ok(result.validation.findings.some((f) => f.code === "ATOMIC_GROUP_EXCEEDS_LIMIT"));
});

test("validates inline B2 projects without treating them as canonical lesson IDs", () => {
  const input = {
    ...pack(["a", "b"]),
    b2_project: {
      id: "B2-PROJECT-01",
      title: "Portfolio presentation",
      output: "A short recorded presentation",
      skill: "speaking",
    },
  };
  const result = buildPackManifest(input, known, source);
  assert.equal(result.validation.valid, true);
  assert.deepEqual(result.inline_projects, [input.b2_project]);
  assert.ok(result.ordered_child_ids.includes("B2-PROJECT-01"));
});

test("rejects incomplete inline B2 project contracts", () => {
  const input = { ...pack(["a"]), b2_project: { id: "B2-PROJECT-02", title: "Project" } };
  const result = buildPackManifest(input, known, source);
  assert.ok(result.validation.findings.some((f) => f.code === "B2_PROJECT_REQUIRED_FIELD_MISSING" && f.field === "output"));
});

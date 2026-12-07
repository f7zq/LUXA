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

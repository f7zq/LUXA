import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCoverage } from "./learning-coverage-balance.mjs";

const base = {
  learningRows: [
    { item_id: "v1", ctype: "vocabulary", level: "A1", payload: { level: "A1", skill: "vocabulary", difficulty: "beginner" } },
    { item_id: "g1", ctype: "grammar", level: "A1", payload: { level: "A1", skills: ["grammar"] } },
    { item_id: "v2", ctype: "vocabulary", level: "A2", payload: { level: "A2", skill: "vocabulary" } },
  ],
  learningPath: [{ activity_id: "v1", level: "A1" }, { activity_id: "g1", level: "A1" }, { activity_id: "v2", level: "A2" }],
  packs: [{ day: 1, pack_id: "D1", phase: "A1", objectives: ["x"], vocabulary_item_ids: ["v1"], story_item_ids: [], assessment: { pass_threshold: 80 } }],
  stories: [],
};
test("counts canonical rows by level and type without inventing levels", () => {
  const r = analyzeCoverage(base);
  assert.equal(r.summary.canonical_rows, 3);
  assert.equal(r.summary.level_type_distribution.A1.vocabulary, 1);
  assert.equal(r.summary.level_type_distribution.A1.grammar, 1);
  assert.equal(r.summary.level_totals.B2, 0);
});
test("counts explicit skill and difficulty metadata only", () => {
  const r = analyzeCoverage(base);
  assert.equal(r.summary.skills.untagged_rows, 0);
  assert.equal(r.summary.difficulty.untagged_rows, 2);
  assert.equal(r.summary.difficulty.distribution.beginner, 1);
});
test("flags duplicate canonical IDs and cross-file mismatches", () => {
  const r = analyzeCoverage({ ...base, learningRows: [...base.learningRows, base.learningRows[0]], learningPath: [...base.learningPath, { activity_id: "orphan", level: "B1" }] });
  assert.ok(r.findings.some(f => f.code === "DUPLICATE_CONTENT_ID"));
  assert.ok(r.findings.some(f => f.code === "PATH_TARGET_NOT_IN_CONTENT_CATALOG"));
});
test("flags unassigned canonical content and unknown pack references", () => {
  const r = analyzeCoverage({ ...base, packs: [{ ...base.packs[0], vocabulary_item_ids: ["v1", "missing"] }] });
  assert.ok(r.findings.some(f => f.code === "PACK_VOCAB_TARGET_UNKNOWN"));
  assert.equal(r.summary.vocabulary.assigned_unique, 2);
});
test("detects duplicate assignments and duplicate pack days", () => {
  const r = analyzeCoverage({ ...base, packs: [...base.packs, { ...base.packs[0], pack_id: "D2" }] });
  assert.ok(r.findings.some(f => f.code === "VOCAB_ASSIGNED_MULTIPLE_TIMES"));
  assert.ok(r.findings.some(f => f.code === "DUPLICATE_PACK_DAY"));
});
test("does not treat volume imbalance as an automatic quality failure", () => {
  const r = analyzeCoverage({ ...base, learningRows: [...base.learningRows, { item_id: "v3", ctype: "vocabulary", level: "A1", payload: {} }] });
  assert.equal(r.summary.level_totals.A1, 3);
  assert.ok(!r.findings.some(f => f.code === "LEVEL_VOLUME_IMBALANCE"));
});
test("detects missing or unsupported level and content type", () => {
  const r = analyzeCoverage({ ...base, learningRows: [...base.learningRows, { item_id: "x", ctype: "audio", level: "C1", payload: {} }] });
  assert.ok(r.findings.some(f => f.code === "UNKNOWN_LEVEL"));
  assert.ok(r.findings.some(f => f.code === "UNKNOWN_CONTENT_TYPE"));
});
test("detects row/payload level disagreement", () => {
  const r = analyzeCoverage({ ...base, learningRows: [{ item_id: "x", ctype: "vocabulary", level: "A1", payload: { level: "B1" } }] });
  assert.ok(r.findings.some(f => f.code === "ROW_PAYLOAD_LEVEL_MISMATCH"));
});
test("detects unresolved story references", () => {
  const r = analyzeCoverage({ ...base, packs: [{ ...base.packs[0], story_item_ids: ["story-missing"] }] });
  assert.ok(r.findings.some(f => f.code === "PACK_STORY_TARGET_UNRESOLVED"));
});
test("reports source commit and deterministic findings", () => {
  const a = analyzeCoverage({ ...base, sourceCommit: "abc" });
  const b = analyzeCoverage({ ...base, sourceCommit: "abc" });
  assert.equal(a.source_commit, "abc");
  assert.deepEqual(a.findings, b.findings);
});
test("supports missing objectives and assessment metadata", () => {
  const r = analyzeCoverage({ ...base, packs: [{ day: 1, pack_id: "D1", phase: "A1" }] });
  assert.ok(r.findings.some(f => f.code === "PACK_OBJECTIVES_MISSING"));
  assert.ok(r.findings.some(f => f.code === "PACK_ASSESSMENT_METADATA_MISSING"));
});
test("does not mutate input arrays or rows", () => {
  const copy = structuredClone(base);
  analyzeCoverage(base);
  assert.deepEqual(base, copy);
});

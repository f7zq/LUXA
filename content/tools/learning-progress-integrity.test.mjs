import test from "node:test";
import assert from "node:assert/strict";
import { validateLearningProgressBatch } from "./learning-progress-integrity.mjs";

const targets = [
  { target_id: "foundation-01", version: "v1", path_order: 1, prerequisites: [] },
  { target_id: "foundation-02", version: "v1", path_order: 2, prerequisites: ["foundation-01"] },
  { target_id: "a1-01", version: "v2", path_order: 3, prerequisites: ["foundation-02"] },
];
const now = "2026-12-07T12:00:00.000Z";
const event = (id, type, target, sequence, extra = {}) => ({
  event_id: id, event_type: type, target_id: target, target_version: targets.find((x) => x.target_id === target)?.version ?? "v1",
  occurred_at: `2026-12-07T11:00:${String(sequence).padStart(2, "0")}.000Z`, sequence, ...extra,
});
const input = (events, extra = {}) => ({ now_utc: now, canonical_targets: targets, events, ...extra });

test("accepts canonical ordered completions and records no mastery", () => {
  const result = validateLearningProgressBatch(input([
    event("e1", "activity_completed", "foundation-01", 1),
    event("e2", "activity_completed", "foundation-02", 2),
    event("e3", "assessment_submitted", "a1-01", 3, { passed: true }),
  ]));
  assert.equal(result.summary.accepted, 3);
  assert.equal(result.progress_projection.completed_count, 3);
  assert.equal(result.accepted_events[2].mastery_effect, "none");
});

test("rejects completion that skips an earlier canonical target", () => {
  const result = validateLearningProgressBatch(input([event("skip", "activity_completed", "a1-01", 1)]));
  assert.equal(result.quarantined_events[0].reason, "prerequisites-incomplete");
});

test("enforces all prerequisites, not just immediate previous day", () => {
  const altered = [{ ...targets[2], prerequisites: ["foundation-01"] }];
  const result = validateLearningProgressBatch(input([
    event("one", "activity_completed", "foundation-01", 1),
    event("three", "assessment_submitted", "a1-01", 2, { passed: true }),
  ], { canonical_targets: [targets[0], altered[0], targets[1]] }));
  assert.equal(result.quarantined_events[0].reason, "canonical-path-order-not-satisfied");
});

test("enforces every declared prerequisite before accepting a completion", () => {
  const altered = { ...targets[2], prerequisites: ["foundation-01", "foundation-02"] };
  const result = validateLearningProgressBatch(input([
    event("one", "activity_completed", "foundation-01", 1),
    event("three", "assessment_submitted", "a1-01", 2, { passed: true }),
  ], { canonical_targets: [targets[0], targets[1], altered] }));
  assert.equal(result.quarantined_events[0].reason, "prerequisites-incomplete");
  assert.deepEqual(result.quarantined_events[0].missing_prerequisites, ["foundation-02"]);
});

test("same event ID and same payload is ignored as replay", () => {
  const e = event("same", "activity_started", "foundation-01", 1);
  const result = validateLearningProgressBatch(input([e, { ...e }]));
  assert.equal(result.summary.accepted, 1);
  assert.equal(result.summary.ignored_replays, 1);
});

test("same event ID with changed payload is quarantined", () => {
  const e = event("same", "activity_started", "foundation-01", 1);
  const result = validateLearningProgressBatch(input([e, { ...e, target_id: "foundation-02" }]));
  assert.equal(result.quarantined_events[0].reason, "event-id-payload-conflict");
});

test("repeated completion of same target version is not counted twice", () => {
  const result = validateLearningProgressBatch(input([
    event("complete-1", "activity_completed", "foundation-01", 1),
    event("complete-2", "activity_completed", "foundation-01", 2),
  ]));
  assert.equal(result.progress_projection.completed_count, 1);
  assert.equal(result.quarantined_events[0].reason, "duplicate-target-completion");
});

test("started activity never counts as completed", () => {
  const result = validateLearningProgressBatch(input([event("start", "activity_started", "foundation-01", 1)]));
  assert.equal(result.progress_projection.completed_count, 0);
  assert.deepEqual(result.progress_projection.started_target_versions, ["foundation-01@v1"]);
});

test("failed assessment is recorded as attempt but not completion", () => {
  const result = validateLearningProgressBatch(input([
    event("failed", "assessment_submitted", "foundation-01", 1, { passed: false }),
  ]));
  assert.equal(result.accepted_events[0].progress_effect, "attempt-recorded-not-completed");
  assert.equal(result.progress_projection.completed_count, 0);
});

test("target version mismatch and unknown target are quarantined", () => {
  const result = validateLearningProgressBatch(input([
    { ...event("old", "activity_completed", "a1-01", 1), target_version: "v1" },
    event("unknown", "activity_completed", "missing", 2),
  ]));
  assert.deepEqual(result.quarantined_events.map((x) => x.reason), ["target-version-mismatch", "unknown-target"]);
});

test("future events beyond permitted skew are quarantined", () => {
  const result = validateLearningProgressBatch(input([
    { ...event("future", "activity_started", "foundation-01", 1), occurred_at: "2026-12-07T12:10:00.000Z" },
  ]));
  assert.equal(result.quarantined_events[0].reason, "future-event");
});

test("sequence order and timestamp order are checked", () => {
  const result = validateLearningProgressBatch(input([
    { ...event("later-seq", "activity_started", "foundation-01", 2), occurred_at: "2026-12-07T11:00:02.000Z" },
    { ...event("earlier-seq", "activity_started", "foundation-02", 1), occurred_at: "2026-12-07T11:00:03.000Z" },
  ]));
  assert.equal(result.accepted_events.length, 1);
  assert.equal(result.quarantined_events[0].reason, "event-time-regression");
});

test("previously completed prerequisite allows next target", () => {
  const result = validateLearningProgressBatch(input([
    event("next", "activity_completed", "foundation-02", 1),
  ], { previously_completed_target_versions: ["foundation-01@v1"] }));
  assert.equal(result.progress_projection.completed_count, 2);
});

test("out-of-order event input is deterministically sorted by sequence", () => {
  const result = validateLearningProgressBatch(input([
    event("second", "activity_completed", "foundation-02", 2),
    event("first", "activity_completed", "foundation-01", 1),
  ]));
  assert.deepEqual(result.accepted_events.map((x) => x.event_id), ["first", "second"]);
});

test("duplicate completion event cannot unlock a later target twice", () => {
  const result = validateLearningProgressBatch(input([
    event("one", "activity_completed", "foundation-01", 1),
    event("one-again", "activity_completed", "foundation-01", 2),
    event("two", "activity_completed", "foundation-02", 3),
  ]));
  assert.equal(result.accepted_events.length, 2);
  assert.equal(result.progress_projection.completed_count, 2);
});

test("invalid envelope, timestamp, target catalog and duplicate target are rejected", () => {
  assert.equal(validateLearningProgressBatch(input([{ event_id: "bad" }])).quarantined_events[0].reason, "invalid-event-envelope");
  assert.throws(() => validateLearningProgressBatch(input([{
    ...event("bad-date", "activity_started", "foundation-01", 1), occurred_at: "2026-02-30T00:00:00Z",
  }])), /valid UTC timestamp/);
  assert.throws(() => validateLearningProgressBatch(input([], { canonical_targets: [] })), /non-empty array/);
  assert.throws(() => validateLearningProgressBatch(input([], { canonical_targets: [targets[0], targets[0]] })), /duplicate canonical target/);
});

test("same input always produces the same audit projection", () => {
  const sample = input([event("one", "activity_completed", "foundation-01", 1)]);
  assert.deepEqual(validateLearningProgressBatch(sample), validateLearningProgressBatch(sample));
});

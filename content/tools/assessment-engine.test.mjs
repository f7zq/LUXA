import test from "node:test";
import assert from "node:assert/strict";
import {
  assembleAssessment, scoreObjectiveResponse, evaluateProductionScore,
  aggregateAssessmentScores, resolveSubmissionIdempotency,
} from "./assessment-engine.mjs";

const baseRequest = {
  assessment_id: "daily-01", level: "A1", target_ids: ["greetings", "numbers"],
  required_dimensions: ["recognition", "listening"], requested_item_count: 2,
  policy_version: "p1", seed: "daily-01|p1", locale: "en-US",
};
const item = (id, dimension, extra = {}) => ({
  item_id: id, item_version: "v1", status: "approved", review_valid: true,
  level: "A1", target_ids: ["greetings"], skill: "vocabulary", dimension,
  task_type: "single-choice", context_id: `ctx-${id}`, locales: ["en-US"],
  assets_ready: true, key_valid: true, single_key_valid: true,
  options: ["hello", "goodbye"], answer_index: 0, points: 1,
  accessibility: [], ...extra,
});

test("selects approved items and strips answer keys from learner payload", () => {
  const result = assembleAssessment({ request: baseRequest, candidates: [item("r1", "recognition"), item("l1", "listening")] });
  assert.equal(result.status, "ready");
  assert.equal(result.selected_items.length, 2);
  assert.equal("answer_index" in result.selected_items[0], false);
  assert.equal(result.answer_keys_exposed, false);
});

test("hard filters exclude draft, unreviewed and missing key items", () => {
  const result = assembleAssessment({ request: baseRequest, candidates: [
    item("draft", "recognition", { status: "draft" }),
    item("unreviewed", "recognition", { review_valid: false }),
    item("badkey", "listening", { key_valid: false }),
  ] });
  assert.equal(result.status, "insufficient-item-pool");
  assert.equal(result.excluded_candidate_counts["not-approved"], 2);
  assert.equal(result.excluded_candidate_counts["invalid-answer-key"], 1);
});

test("required dimension mismatch is never relaxed", () => {
  const result = assembleAssessment({ request: baseRequest, candidates: [item("read", "reading"), item("rec", "recognition")] });
  assert.equal(result.status, "insufficient-item-pool");
  assert.deepEqual(result.missing_dimensions, ["listening"]);
});

test("same frozen input and seed produces identical order", () => {
  const candidates = [item("a", "recognition"), item("b", "listening"), item("c", "recognition")];
  assert.deepEqual(
    assembleAssessment({ request: baseRequest, candidates }).selection_trace,
    assembleAssessment({ request: baseRequest, candidates }).selection_trace,
  );
});

test("exposure cooldown and repeated item are hard exclusions", () => {
  const result = assembleAssessment({ request: { ...baseRequest, exposed_item_versions: ["old@v1"] }, candidates: [
    item("old", "recognition"), item("new", "listening"),
  ] });
  assert.equal(result.excluded_candidate_counts["exposure-cooldown"], 1);
  assert.equal(result.selected_items.length, 1);
});

test("retest excludes exact prior item version and context", () => {
  const result = assembleAssessment({ request: {
    ...baseRequest, retest: true, prior_item_versions: ["old@v1"], prior_context_ids: ["ctx-same"],
  }, candidates: [item("old", "recognition"), item("same", "listening", { context_id: "ctx-same" }), item("fresh", "listening")] });
  assert.equal(result.selected_items.some((x) => x.item_id === "fresh"), true);
  assert.equal(result.excluded_candidate_counts["prior-item-version"], 1);
  assert.equal(result.excluded_candidate_counts["reused-prior-context"], 1);
});

test("invalid single-choice distractor/key contract is rejected", () => {
  const result = assembleAssessment({ request: baseRequest, candidates: [
    item("bad", "recognition", { single_key_valid: false }),
  ] });
  assert.equal(result.excluded_candidate_counts["invalid-distractors-or-key"], 1);
});

test("unsupported locale and accessibility requirements are excluded", () => {
  const result = assembleAssessment({ request: { ...baseRequest, locale: "ar", accessibility_requirements: ["captions"] }, candidates: [
    item("x", "recognition"),
  ] });
  assert.ok(result.excluded_candidate_counts["unsupported-locale"] || result.excluded_candidate_counts["accessibility-mismatch"]);
});

test("due weak target relevance ranks before exposure recency", () => {
  const result = assembleAssessment({ request: { ...baseRequest, requested_item_count: 1, due_or_weak_target_ids: ["numbers"] }, candidates: [
    item("old-due", "recognition", { target_ids: ["numbers"], last_exposed_at_ms: 1 }),
    item("fresh-not-due", "recognition", { target_ids: ["greetings"], last_exposed_at_ms: 999 }),
  ] });
  assert.equal(result.selected_items[0].item_id, "old-due");
});

test("single choice scoring uses approved answer index only", () => {
  const result = scoreObjectiveResponse({ item: { task_type: "single-choice", key_valid: true, answer_index: 1, points: 2 }, response: { answer_index: 1 } });
  assert.equal(result.earned_points, 2);
  assert.equal(result.correct, true);
});

test("short answer normalization follows explicit item rules", () => {
  const result = scoreObjectiveResponse({ item: {
    task_type: "short-answer", key_valid: true, points: 1,
    accepted_answers: ["Good morning!"], normalization: { ignore_terminal_punctuation: true },
  }, response: { answer: " GOOD MORNING " } });
  assert.equal(result.correct, true);
});

test("no implicit partial credit is awarded", () => {
  const result = scoreObjectiveResponse({ item: { task_type: "short-answer", key_valid: true, points: 2, accepted_answers: ["one two"] }, response: { answer: "one" } });
  assert.equal(result.earned_points, 0);
});

test("technical failure is unscorable and not incorrect", () => {
  const result = scoreObjectiveResponse({ item: {}, response: { technical_failure: true } });
  assert.equal(result.status, "unscorable");
  assert.equal(result.counts_as_incorrect, false);
});

test("production low confidence requires human review", () => {
  const result = evaluateProductionScore({ rubric_valid: true, dimension_scores: { organization: 3, clarity: 2 }, confidence: "low" });
  assert.equal(result.status, "needs-human-review");
});

test("production scoring rejects out-of-range rubric scores", () => {
  const result = evaluateProductionScore({ rubric_valid: true, dimension_scores: { fluency: 5 }, confidence: "high" });
  assert.equal(result.status, "unscorable");
});

test("core skill floor blocks an otherwise high overall score", () => {
  const result = aggregateAssessmentScores({
    dimension_scores: { r: { score: 90, weight: 1 }, l: { score: 90, weight: 1 }, w: { score: 90, weight: 1 }, s: { score: 64, weight: 1 } },
    dimension_to_skill: { r: "reading", l: "listening", w: "writing", s: "speaking" },
  });
  assert.equal(result.passed, false);
  assert.deepEqual(result.failed_core_skills, ["speaking"]);
});

test("missing required skill returns incomplete", () => {
  const result = aggregateAssessmentScores({
    dimension_scores: { r: { score: 90, weight: 1 }, l: { score: 90, weight: 1 }, w: { score: 90, weight: 1 } },
    dimension_to_skill: { r: "reading", l: "listening", w: "writing" },
  });
  assert.equal(result.status, "incomplete");
  assert.deepEqual(result.missing_skills, ["speaking"]);
});

test("overall threshold is applied without premature rounding", () => {
  const result = aggregateAssessmentScores({
    dimension_scores: { r: { score: 79.9, weight: 1 }, l: { score: 79.9, weight: 1 }, w: { score: 79.9, weight: 1 }, s: { score: 79.9, weight: 1 } },
    dimension_to_skill: { r: "reading", l: "listening", w: "writing", s: "speaking" },
  });
  assert.equal(result.passed, false);
  assert.equal(result.overall_score, 79.9);
});

test("duplicate submission returns the existing result without a second event", () => {
  const result = resolveSubmissionIdempotency({ submission_id: "sub1", processed_submissions: [{ submission_id: "sub1", result: { score: 90 } }] });
  assert.equal(result.action, "return-prior-result");
  assert.equal(result.create_second_score_event, false);
  assert.deepEqual(result.prior_result, { score: 90 });
});

test("assessment aggregation never grants mastery or official CEFR certificate", () => {
  const result = aggregateAssessmentScores({
    dimension_scores: { r: { score: 90, weight: 1 }, l: { score: 90, weight: 1 }, w: { score: 90, weight: 1 }, s: { score: 90, weight: 1 } },
    dimension_to_skill: { r: "reading", l: "listening", w: "writing", s: "speaking" },
  });
  assert.equal(result.mastery_effect, "none");
  assert.equal(result.official_cefr_certificate, false);
});

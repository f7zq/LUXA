import test from "node:test";
import assert from "node:assert/strict";
import { auditLearningContent } from "./learning-content-quality-audit.mjs";

const vocab = (id, extra = {}) => ({
  item_id: id, ctype: "vocabulary", level: "A1",
  payload: { id, word: "apple", def: "A fruit.", ipa: "/ˈæpəl/", ar_expl: "فاكهة.", ar_pron: "آبُل",
    examples: [{ en: "I ate an apple.", ar: "أكلت تفاحة." }], questions: [], ...extra },
});
const story = (id, extra = {}) => ({
  item_id: id, payload: { title: "A Day", title_ar: "يوم", sentences: [
    { en: "This is Sam.", ar: "هذا سام." }, { en: "Sam has a bag.", ar: "مع سام حقيبة." },
    { en: "The bag is blue.", ar: "الحقيبة زرقاء." }, { en: "Sam is happy.", ar: "سام سعيد." },
  ], questions: [{ q: "What is blue?", answer: "The bag", options: ["The bag", "The car"], explanation: "The story says the bag is blue." }],
  content_review: { status: "approved" }, ...extra },
});

test("valid bilingual vocabulary and story produce no findings", () => {
  const result = auditLearningContent({ contentRows: [vocab("v1")], storyRows: [story("s1")] });
  assert.equal(result.summary.critical_count, 0);
  assert.equal(result.summary.high_count, 0);
  assert.equal(result.summary.source_mutations, 0);
});

test("missing required vocabulary example fields are blocking", () => {
  const result = auditLearningContent({ contentRows: [vocab("v1", { examples: [{ en: "Only English." }] })], storyRows: [] });
  assert.equal(result.findings.some((f) => f.rule_id === "VOCAB_EXAMPLE_TRANSLATION_MISSING" && f.severity === "high"), true);
});

test("missing core vocabulary definition is high severity", () => {
  const result = auditLearningContent({ contentRows: [vocab("v1", { def: "" })], storyRows: [] });
  assert.equal(result.findings.some((f) => f.rule_id === "VOCAB_REQUIRED_FIELD_EMPTY" && f.field_path === "payload.def"), true);
});

test("duplicate canonical IDs are critical", () => {
  const result = auditLearningContent({ contentRows: [vocab("same"), vocab("same")], storyRows: [] });
  assert.equal(result.summary.critical_count, 1);
});

test("story answer key must match exactly one option", () => {
  const result = auditLearningContent({ contentRows: [], storyRows: [story("s1", {
    questions: [{ q: "Question?", answer: "A", options: ["A", " A "], explanation: "x" }],
  })] });
  assert.equal(result.findings.some((f) => f.rule_id === "STORY_QUESTION_ANSWER_KEY_INVALID"), true);
  assert.equal(result.findings.some((f) => f.rule_id === "STORY_QUESTION_DUPLICATE_OPTIONS"), true);
});

test("story requires bilingual sentence pairs", () => {
  const result = auditLearningContent({ contentRows: [], storyRows: [story("s1", {
    sentences: [{ en: "Only English." }],
  })] });
  assert.equal(result.findings.some((f) => f.rule_id === "STORY_SENTENCE_TRANSLATION_MISSING"), true);
});

test("unapproved editorial status is a medium review gate", () => {
  const result = auditLearningContent({ contentRows: [], storyRows: [story("s1", {
    content_review: { status: "editorial-review-required" },
  })] });
  assert.equal(result.findings.some((f) => f.rule_id === "STORY_EDITORIAL_REVIEW_PENDING" && f.severity === "medium"), true);
});

test("finding order and IDs are deterministic", () => {
  const input = { contentRows: [vocab("v1", { ipa: "" }), vocab("v2", { def: "" })], storyRows: [] };
  const a = auditLearningContent(input), b = auditLearningContent(input);
  assert.deepEqual(a.findings, b.findings);
});

test("exact example reuse is a low severity editorial signal", () => {
  const result = auditLearningContent({ contentRows: [vocab("v1"), vocab("v2")], storyRows: [] });
  assert.equal(result.findings.some((f) => f.rule_id === "EXAMPLE_EXACT_REUSE" && f.severity === "low"), true);
});

test("heuristic target absence is informational only", () => {
  const result = auditLearningContent({ contentRows: [vocab("v1", {
    examples: [{ en: "The fruit is delicious.", ar: "الفاكهة لذيذة." }],
  })], storyRows: [] });
  assert.equal(result.findings.some((f) => f.rule_id === "EXAMPLE_TARGET_NOT_LITERAL" && f.severity === "info"), true);
});

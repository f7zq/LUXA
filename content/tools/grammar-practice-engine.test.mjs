import test from "node:test";
import assert from "node:assert/strict";
import {
  validateGrammarBank, createGrammarLesson, scoreGrammarSubmission,
} from "./grammar-practice-engine.mjs";

const rows = [
  { ctype: "grammar", level: "A1", item_id: "g-a1-01", payload: {
    id: "g-a1-01", level: "A1", order: 1, title: "Verb be", category: "Grammar · A1",
    rules: "I am; she is; they are.", recap: ["Use am with I."],
    examples: [{ en: "I am ready.", ar: "أنا مستعد." }],
    explanation_ar: "شرح عربي", explanation_eg: "شرح مصري", explanation_en: "English explanation",
    questions: [
      { q: "I ___ ready.", answer: "am", options: ["am", "is", "are"], explanation: "Use am with I." },
      { q: "They ___ here.", answer: "are", options: ["am", "is", "are"] },
    ],
  }},
  { ctype: "grammar", level: "A2", item_id: "g-terms-a2", payload: { id: "g-terms-a2", level: "A2", title: "Terms" } },
];

test("validates real lesson structure and excludes summary-only rows", () => {
  const result = validateGrammarBank(rows);
  assert.equal(result.source_lesson_count, 2);
  assert.equal(result.eligible_lesson_count, 1);
  assert.equal(result.eligible_question_count, 2);
  assert.equal(result.rejected[0].lesson_id, "g-terms-a2");
});

test("learner preview does not expose answer keys or question explanations", () => {
  const result = createGrammarLesson({ rows, lessonId: "g-a1-01" });
  assert.equal(result.status, "ready");
  assert.equal(result.tasks.length, 2);
  assert.equal(result.answer_keys_exposed, false);
  assert.equal("answer" in result.tasks[0], false);
  assert.equal("explanation" in result.tasks[0], false);
  assert.equal("questions" in result.lesson, false);
});

test("unavailable or unreviewable lesson is not served", () => {
  assert.equal(createGrammarLesson({ rows, lessonId: "g-terms-a2" }).status, "not-available");
});

test("scores correct answers and reveals explanations only after submission", () => {
  const result = scoreGrammarSubmission({ rows, lessonId: "g-a1-01", responses: [
    { task_id: "g-a1-01::q1", answer: " AM " },
    { task_id: "g-a1-01::q2", answer: "are" },
  ] });
  assert.equal(result.status, "scored");
  assert.equal(result.score_percent, 100);
  assert.equal(result.results[0].correct, true);
  assert.equal(result.answer_keys_exposed_after_submission, true);
});

test("unanswered tasks count as incorrect; no implicit partial credit", () => {
  const result = scoreGrammarSubmission({ rows, lessonId: "g-a1-01", responses: [
    { task_id: "g-a1-01::q1", answer: "am" },
  ] });
  assert.equal(result.answered_questions, 1);
  assert.equal(result.correct_answers, 1);
  assert.equal(result.incorrect_or_unanswered, 1);
  assert.equal(result.score_percent, 50);
});

test("unknown and duplicate task IDs are rejected", () => {
  const unknown = scoreGrammarSubmission({ rows, lessonId: "g-a1-01", responses: [{ task_id: "other", answer: "am" }] });
  assert.equal(unknown.status, "rejected");
  const duplicate = scoreGrammarSubmission({ rows, lessonId: "g-a1-01", responses: [
    { task_id: "g-a1-01::q1", answer: "am" }, { task_id: "g-a1-01::q1", answer: "am" },
  ] });
  assert.equal(duplicate.status, "rejected");
});

test("ambiguous options and answer-key mismatches exclude a lesson", () => {
  const bad = [{ ...rows[0], payload: { ...rows[0].payload, questions: [
    { q: "Pick.", answer: "yes", options: ["yes", " YES " ] },
  ] } }];
  assert.equal(validateGrammarBank(bad).eligible_lesson_count, 0);
});

test("empty or malformed inputs fail explicitly", () => {
  assert.throws(() => validateGrammarBank(null), /rows/);
  assert.throws(() => createGrammarLesson({ rows, lessonId: "" }), /lessonId/);
  assert.throws(() => scoreGrammarSubmission({ rows, lessonId: "g-a1-01", responses: null }), /required/);
});

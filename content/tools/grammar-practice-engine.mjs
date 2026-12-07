/**
 * LUXA Grammar Practice Engine.
 * Pure, deterministic helpers over the existing learn_content.json grammar rows.
 * No persistence, progression, mastery claims, network, or learner-profile access.
 */
const LEVELS = new Set(["A1", "A2", "B1", "B2"]);
const ALLOWED_TASK_TYPES = new Set(["single-choice", "short-answer"]);

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function normalizeAnswer(value) {
  return String(value ?? "").normalize("NFKC").trim().toLocaleLowerCase("en-US")
    .replace(/[’‘]/g, "'").replace(/[.!?。！？]+$/u, "").replace(/\s+/gu, " ");
}
function validQuestion(q) {
  return q && nonEmpty(q.q) && nonEmpty(q.answer)
    && Array.isArray(q.options) && q.options.length >= 2
    && q.options.every(nonEmpty)
    && new Set(q.options.map(normalizeAnswer)).size === q.options.length
    && q.options.some((option) => normalizeAnswer(option) === normalizeAnswer(q.answer));
}
function safeLesson(row) {
  const p = row.payload;
  return {
    lesson_id: row.item_id,
    level: row.level,
    order: p.order,
    title: p.title,
    category: p.category,
    recap: Array.isArray(p.recap) ? [...p.recap] : [],
    rules: p.rules,
    examples: Array.isArray(p.examples) ? p.examples.map(({ en, ar }) => ({ en, ar })) : [],
    explanation_ar: p.explanation_ar ?? "",
    explanation_eg: p.explanation_eg ?? "",
    explanation_en: p.explanation_en ?? "",
  };
}

/** Strictly validates eligible grammar lessons; summary-only rows are reported, not guessed. */
export function validateGrammarBank(rows) {
  if (!Array.isArray(rows)) throw new TypeError("rows must be an array");
  const lessons = rows.filter((row) => row?.ctype === "grammar");
  const accepted = [];
  const rejected = [];
  const seen = new Set();
  for (const row of lessons) {
    const p = row?.payload ?? {};
    const reasons = [];
    if (!nonEmpty(row.item_id) || !nonEmpty(p.id) || row.item_id !== p.id) reasons.push("invalid-id");
    if (!LEVELS.has(row.level) || p.level !== row.level) reasons.push("invalid-level");
    if (!nonEmpty(p.title) || !nonEmpty(p.rules)) reasons.push("missing-instructional-content");
    if (!Array.isArray(p.questions) || p.questions.length === 0) reasons.push("no-practice-questions");
    if (seen.has(row.item_id)) reasons.push("duplicate-lesson-id");
    if (Array.isArray(p.questions)) {
      p.questions.forEach((q, index) => {
        if (!validQuestion(q)) reasons.push(`invalid-question-${index}`);
      });
    }
    if (reasons.length) rejected.push({ lesson_id: row.item_id ?? null, reasons });
    else {
      seen.add(row.item_id);
      accepted.push(row);
    }
  }
  return {
    status: rejected.length ? "valid-with-exclusions" : "valid",
    source_lesson_count: lessons.length,
    eligible_lesson_count: accepted.length,
    eligible_question_count: accepted.reduce((sum, row) => sum + row.payload.questions.length, 0),
    lessons: accepted,
    rejected,
  };
}

/** Builds a learner-safe lesson view. Answer keys and explanations for questions are omitted. */
export function createGrammarLesson({ rows, lessonId }) {
  if (!nonEmpty(lessonId)) throw new TypeError("lessonId is required");
  const result = validateGrammarBank(rows);
  const row = result.lessons.find((item) => item.item_id === lessonId);
  if (!row) return { status: "not-available", lesson: null, tasks: [] };
  return {
    status: "ready",
    lesson: safeLesson(row),
    tasks: row.payload.questions.map((q, index) => ({
      task_id: `${row.item_id}::q${index + 1}`,
      task_type: "single-choice",
      prompt: q.q,
      options: [...q.options],
      points: 1,
    })),
    answer_keys_exposed: false,
  };
}

/** Scores only objective, bank-validated tasks. Unknown IDs and duplicate submissions fail closed. */
export function scoreGrammarSubmission({ rows, lessonId, responses }) {
  if (!nonEmpty(lessonId) || !Array.isArray(responses)) throw new TypeError("lessonId and responses are required");
  const result = validateGrammarBank(rows);
  const row = result.lessons.find((item) => item.item_id === lessonId);
  if (!row) return { status: "not-scorable", reason: "lesson-not-available" };
  const expected = new Map(row.payload.questions.map((q, index) => [`${lessonId}::q${index + 1}`, q]));
  const submitted = new Map();
  for (const response of responses) {
    if (!response || !nonEmpty(response.task_id) || submitted.has(response.task_id)
      || !expected.has(response.task_id)) {
      return { status: "rejected", reason: "invalid-or-duplicate-task-id" };
    }
    submitted.set(response.task_id, response);
  }
  let correct = 0;
  const results = [];
  for (const [taskId, q] of expected) {
    const response = submitted.get(taskId);
    const answer = response?.answer;
    const isCorrect = nonEmpty(answer)
      && q.options.some((option) => normalizeAnswer(option) === normalizeAnswer(answer))
      && normalizeAnswer(answer) === normalizeAnswer(q.answer);
    if (isCorrect) correct += 1;
    results.push({
      task_id: taskId,
      answered: nonEmpty(answer),
      correct: isCorrect,
      correct_answer: q.answer,
      explanation: q.explanation ?? "",
    });
  }
  const total = expected.size;
  return {
    status: "scored",
    lesson_id: lessonId,
    total_questions: total,
    answered_questions: submitted.size,
    correct_answers: correct,
    incorrect_or_unanswered: total - correct,
    score_percent: Math.round((correct / total) * 100),
    results,
    answer_keys_exposed_after_submission: true,
  };
}

export const grammarPracticeLevels = Object.freeze([...LEVELS]);

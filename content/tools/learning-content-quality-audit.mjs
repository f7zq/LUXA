#!/usr/bin/env node
/**
 * Read-only pedagogical quality signal auditor for LUXA content.
 * Findings are review cues, never automatic editorial judgments or source edits.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULTS = {
  content: "content/learn_content.json",
  stories: "content/stories_additional_23.json",
};
const VERSION = "1.0.0";
const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

function sha256(value) { return createHash("sha256").update(value).digest("hex"); }
function normalize(value) {
  return String(value ?? "").normalize("NFC").replace(/\s+/gu, " ").trim();
}
function nonEmpty(value) { return typeof value === "string" && normalize(value).length > 0; }
function argsFrom(argv) {
  const args = { ...DEFAULTS, out: null, sourceCommit: "un-pinned" };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === "--help") args.help = true;
    else if (key === "--content") args.content = argv[++i];
    else if (key === "--stories") args.stories = argv[++i];
    else if (key === "--out") args.out = argv[++i];
    else if (key === "--source-commit") args.sourceCommit = argv[++i];
    else throw new Error(`Unknown argument: ${key}`);
  }
  return args;
}
function readJson(path) {
  const absolute = resolve(path);
  const bytes = readFileSync(absolute);
  return { path: realpathSync(absolute), sha256: sha256(bytes), value: JSON.parse(bytes.toString("utf8")) };
}
function finding(list, { rule, severity, source, entity, field, message, evidence }) {
  const evidenceHash = sha256(normalize(evidence).toLocaleLowerCase("en-US"));
  const key = [rule, source, entity, field, evidenceHash].join("|");
  list.push({
    finding_id: sha256(key).slice(0, 20), rule_id: rule, severity,
    blocks_import: ["critical", "high", "medium"].includes(severity),
    blocks_publish: ["critical", "high", "medium"].includes(severity),
    source_path: source, entity_id: entity, field_path: field,
    message, evidence: String(evidence ?? "").slice(0, 180),
  });
}
function inspectVocabulary(row, source, findings, exampleIndex) {
  const p = row.payload ?? {}, id = row.item_id ?? p.id ?? "(missing-id)";
  const required = ["word", "def", "ipa", "ar_expl", "ar_pron"];
  for (const field of required) {
    if (!nonEmpty(p[field])) finding(findings, {
      rule: "VOCAB_REQUIRED_FIELD_EMPTY", severity: "high", source, entity: id,
      field: `payload.${field}`, message: `Required vocabulary field ${field} is empty.`, evidence: p[field] ?? "",
    });
  }
  const examples = Array.isArray(p.examples) ? p.examples : [];
  if (!examples.length && !p.ex) finding(findings, {
    rule: "VOCAB_EXAMPLE_MISSING", severity: "high", source, entity: id,
    field: "payload.examples", message: "No bilingual example is attached to this vocabulary sense.", evidence: "",
  });
  for (const [index, example] of examples.entries()) {
    for (const lang of ["en", "ar"]) {
      if (!nonEmpty(example?.[lang])) finding(findings, {
        rule: "VOCAB_EXAMPLE_TRANSLATION_MISSING", severity: "high", source, entity: id,
        field: `payload.examples[${index}].${lang}`, message: `Example ${index + 1} is missing its ${lang} text.`, evidence: JSON.stringify(example ?? {}),
      });
    }
    if (nonEmpty(example?.en)) {
      const key = normalize(example.en).toLocaleLowerCase("en-US");
      const previous = exampleIndex.get(key);
      if (previous && previous !== id) finding(findings, {
        rule: "EXAMPLE_EXACT_REUSE", severity: "low", source, entity: id,
        field: `payload.examples[${index}].en`, message: `Exact English example also appears on ${previous}; review whether reuse is pedagogically intentional.`, evidence: key,
      });
      else exampleIndex.set(key, id);
      const word = normalize(p.word).toLocaleLowerCase("en-US");
      const sentence = normalize(example.en).toLocaleLowerCase("en-US");
      if (word && word.length > 2 && !sentence.includes(word)) finding(findings, {
        rule: "EXAMPLE_TARGET_NOT_LITERAL", severity: "info", source, entity: id,
        field: `payload.examples[${index}].en`, message: "Target form is not a literal substring of the example; inflection/synonym/context may still be valid.", evidence: example.en,
      });
      const words = sentence.split(/[^\p{L}\p{N}']+/u).filter(Boolean).length;
      if (words > 30) finding(findings, {
        rule: "EXAMPLE_LENGTH_REVIEW", severity: "low", source, entity: id,
        field: `payload.examples[${index}].en`, message: "Example exceeds 30 tokens; review cognitive load and target focus.", evidence: example.en,
      });
    }
  }
  if (!Array.isArray(p.questions)) finding(findings, {
    rule: "VOCAB_QUESTION_SHAPE_INVALID", severity: "medium", source, entity: id,
    field: "payload.questions", message: "Question field must be an array.", evidence: typeof p.questions,
  });
  // An empty questions array is expected in this export: questions may be generated by a separate engine.
  if (row.level && p.level && row.level !== p.level) finding(findings, {
    rule: "CONTENT_LEVEL_DISAGREEMENT", severity: "high", source, entity: id,
    field: "level", message: "Row level and payload level disagree.", evidence: `${row.level}|${p.level}`,
  });
}
function inspectStory(row, source, findings) {
  const p = row.payload ?? {}, id = row.item_id ?? p.id ?? "(missing-id)";
  const sentences = Array.isArray(p.sentences) ? p.sentences : [];
  if (!nonEmpty(p.title) || !nonEmpty(p.title_ar)) finding(findings, {
    rule: "STORY_TITLE_TRANSLATION_MISSING", severity: "high", source, entity: id,
    field: "payload.title", message: "Story title or Arabic title is missing.", evidence: `${p.title ?? ""}|${p.title_ar ?? ""}`,
  });
  if (sentences.length < 4) finding(findings, {
    rule: "STORY_TOO_FEW_SENTENCES", severity: "low", source, entity: id,
    field: "payload.sentences", message: "Story has fewer than four sentence pairs; review whether it provides enough connected input.", evidence: sentences.length,
  });
  for (const [index, sentence] of sentences.entries()) {
    for (const lang of ["en", "ar"]) if (!nonEmpty(sentence?.[lang])) finding(findings, {
      rule: "STORY_SENTENCE_TRANSLATION_MISSING", severity: "high", source, entity: id,
      field: `payload.sentences[${index}].${lang}`, message: `Story sentence ${index + 1} is missing ${lang} text.`, evidence: JSON.stringify(sentence ?? {}),
    });
  }
  const questions = Array.isArray(p.questions) ? p.questions : [];
  if (!questions.length) finding(findings, {
    rule: "STORY_QUESTIONS_MISSING", severity: "medium", source, entity: id,
    field: "payload.questions", message: "Story has no comprehension questions.", evidence: "",
  });
  for (const [index, q] of questions.entries()) {
    const field = `payload.questions[${index}]`;
    if (!nonEmpty(q?.q) || !nonEmpty(q?.answer)) finding(findings, {
      rule: "STORY_QUESTION_REQUIRED_FIELD_MISSING", severity: "high", source, entity: id,
      field, message: "Question prompt or answer is missing.", evidence: JSON.stringify(q ?? {}),
    });
    if (!Array.isArray(q?.options) || q.options.length < 2) finding(findings, {
      rule: "STORY_QUESTION_OPTIONS_INVALID", severity: "high", source, entity: id,
      field: `${field}.options`, message: "Comprehension question needs at least two answer options.", evidence: JSON.stringify(q?.options ?? null),
    });
    else {
      const options = q.options.map(normalize);
      const answer = normalize(q.answer);
      const answerCount = options.filter((option) => option === answer).length;
      if (new Set(options).size !== options.length) finding(findings, {
        rule: "STORY_QUESTION_DUPLICATE_OPTIONS", severity: "high", source, entity: id,
        field: `${field}.options`, message: "Question contains duplicate options after Unicode/whitespace normalization.", evidence: JSON.stringify(options),
      });
      if (answerCount !== 1) finding(findings, {
        rule: "STORY_QUESTION_ANSWER_KEY_INVALID", severity: "critical", source, entity: id,
        field: `${field}.answer`, message: "Answer must match exactly one option.", evidence: `${answer}|${answerCount}`,
      });
    }
    if (!nonEmpty(q?.explanation)) finding(findings, {
      rule: "STORY_QUESTION_EXPLANATION_MISSING", severity: "low", source, entity: id,
      field: `${field}.explanation`, message: "Question has no learner-facing explanation.", evidence: "",
    });
  }
  if (p.content_review?.status !== "approved") finding(findings, {
    rule: "STORY_EDITORIAL_REVIEW_PENDING", severity: "medium", source, entity: id,
    field: "payload.content_review.status", message: "Story is not marked as editorially approved; this is a workflow status, not a semantic judgment.", evidence: p.content_review?.status ?? "missing",
  });
}
export function auditLearningContent({ contentRows, storyRows, sourceHashes = {}, sourceCommit = "un-pinned" }) {
  if (!Array.isArray(contentRows) || !Array.isArray(storyRows)) throw new TypeError("contentRows and storyRows must be arrays");
  const findings = [], exampleIndex = new Map();
  const counts = { vocabulary_rows: 0, story_rows: storyRows.length, findings_by_severity: {} };
  const ids = new Map();
  for (const row of contentRows) {
    if (row?.ctype === "vocabulary") {
      counts.vocabulary_rows += 1;
      inspectVocabulary(row, "content/learn_content.json", findings, exampleIndex);
    }
    const id = row?.item_id;
    if (nonEmpty(id)) {
      if (ids.has(id)) finding(findings, {
        rule: "DUPLICATE_CANONICAL_CONTENT_ID", severity: "critical", source: "content/learn_content.json",
        entity: id, field: "item_id", message: "Canonical content ID appears more than once.", evidence: ids.get(id),
      });
      else ids.set(id, String(row.ctype ?? ""));
    }
  }
  for (const row of storyRows) {
    inspectStory(row, "content/stories_additional_23.json", findings);
    const id = row?.item_id;
    if (nonEmpty(id) && ids.has(id)) finding(findings, {
      rule: "DUPLICATE_CANONICAL_CONTENT_ID", severity: "critical", source: "content/stories_additional_23.json",
      entity: id, field: "item_id", message: "Story ID collides with an existing canonical content ID.", evidence: ids.get(id),
    });
    else if (nonEmpty(id)) ids.set(id, "story");
  }
  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
    || a.rule_id.localeCompare(b.rule_id) || a.entity_id.localeCompare(b.entity_id)
    || a.field_path.localeCompare(b.field_path) || a.finding_id.localeCompare(b.finding_id));
  for (const f of findings) counts.findings_by_severity[f.severity] = (counts.findings_by_severity[f.severity] ?? 0) + 1;
  return {
    schema_version: "1.0",
    validator_version: VERSION,
    status: "read-only-review-signals-not-approval",
    source_commit: sourceCommit,
    source_hashes: sourceHashes,
    summary: {
      ...counts, finding_count: findings.length,
      critical_count: counts.findings_by_severity.critical ?? 0,
      high_count: counts.findings_by_severity.high ?? 0,
      medium_count: counts.findings_by_severity.medium ?? 0,
      semantic_review_required: true,
      auto_fixes: 0,
      source_mutations: 0,
    },
    findings,
    limitations: [
      "Heuristic signals do not determine grammaticality, naturalness, CEFR suitability, translation fidelity, factual accuracy, or pedagogical effectiveness.",
      "Literal target-word absence may be valid through inflection, synonymy, or contextual teaching.",
      "Exact example reuse is a review cue, not proof of a defect.",
      "No source content is changed, approved, quarantined, or published by this tool.",
    ],
  };
}
export function runContentQualityAudit(options) {
  const content = readJson(options.content);
  const stories = readJson(options.stories);
  const report = auditLearningContent({
    contentRows: content.value,
    storyRows: stories.value.content_rows,
    sourceCommit: options.sourceCommit,
    sourceHashes: {
      [options.content]: content.sha256,
      [options.stories]: stories.sha256,
    },
  });
  if (options.out) writeFileSync(resolve(options.out), `${JSON.stringify(report, null, 2)}\n`, { flag: "w" });
  return report;
}
function main() {
  const options = argsFrom(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node content/tools/learning-content-quality-audit.mjs [--content path] [--stories path] [--source-commit sha] [--out report.json]");
    return;
  }
  const report = runContentQualityAudit(options);
  console.log(JSON.stringify(report.summary, null, 2));
  if (report.summary.critical_count > 0 || report.summary.high_count > 0) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

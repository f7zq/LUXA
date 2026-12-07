#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const LEVELS = ["Foundation", "A1", "A2", "B1", "B2"];
const KNOWN_TYPES = ["vocabulary", "grammar", "stories", "foundation"];
const norm = (v) => typeof v === "string" ? v.trim() : "";
const arr = (v) => Array.isArray(v) ? v : [];
const hash = (v) => createHash("sha256").update(v).digest("hex");
function addFinding(out, severity, code, message, evidence = {}) {
  out.push({ severity, code, message, evidence });
}
function rowsOf(value, key) {
  if (Array.isArray(value)) return value;
  if (key && Array.isArray(value?.[key])) return value[key];
  return [];
}
function analyzeCoverage({ learningRows, learningPath = [], packs = [], stories = [], sourceCommit = null }) {
  const findings = [];
  const sourceIds = new Map();
  const levelType = Object.fromEntries(LEVELS.map(l => [l, Object.fromEntries(KNOWN_TYPES.map(t => [t, 0]))]));
  const levelTotals = Object.fromEntries(LEVELS.map(l => [l, 0]));
  const skillCounts = {};
  const difficultyCounts = {};
  const unknownLevels = {};
  const unknownTypes = {};
  let missingSkill = 0, missingDifficulty = 0;

  for (const row of learningRows) {
    const p = row?.payload ?? {};
    const id = norm(row?.item_id || p.id);
    const level = norm(row?.level || p.level);
    const type = norm(row?.ctype);
    if (!id) addFinding(findings, "high", "CONTENT_ID_MISSING", "A canonical content row has no item_id/payload.id.");
    else if (sourceIds.has(id)) addFinding(findings, "critical", "DUPLICATE_CONTENT_ID", "Canonical content ID occurs more than once.", { id, firstIndex: sourceIds.get(id), duplicateIndex: sourceIds.size });
    else sourceIds.set(id, sourceIds.size);

    if (LEVELS.includes(level)) levelTotals[level]++;
    else unknownLevels[level || "(missing)"] = (unknownLevels[level || "(missing)"] || 0) + 1;

    if (KNOWN_TYPES.includes(type)) {
      if (LEVELS.includes(level)) levelType[level][type]++;
    } else unknownTypes[type || "(missing)"] = (unknownTypes[type || "(missing)"] || 0) + 1;

    const skills = [...new Set([...(Array.isArray(row?.skills) ? row.skills : []), ...(Array.isArray(p.skills) ? p.skills : []), norm(row?.skill), norm(p.skill)].filter(Boolean))];
    if (!skills.length) missingSkill++;
    for (const skill of skills) skillCounts[skill] = (skillCounts[skill] || 0) + 1;

    const difficulty = norm(row?.difficulty || p.difficulty || row?.difficulty_band || p.difficulty_band);
    if (!difficulty) missingDifficulty++;
    else difficultyCounts[difficulty] = (difficultyCounts[difficulty] || 0) + 1;

    if (row?.level && p.level && row.level !== p.level) addFinding(findings, "high", "ROW_PAYLOAD_LEVEL_MISMATCH", "Top-level and payload levels disagree.", { id, rowLevel: row.level, payloadLevel: p.level });
  }

  for (const [level, count] of Object.entries(unknownLevels)) addFinding(findings, "high", "UNKNOWN_LEVEL", "Rows have missing or unsupported learning-stage labels.", { level, count });
  for (const [type, count] of Object.entries(unknownTypes)) addFinding(findings, "medium", "UNKNOWN_CONTENT_TYPE", "Rows have missing or unsupported content-type labels.", { type, count });

  const pathIds = new Set();
  const pathLevelCounts = Object.fromEntries(LEVELS.map(l => [l, 0]));
  for (const row of learningPath) {
    const id = norm(row?.activity_id || row?.item_id);
    const level = norm(row?.level);
    if (id) pathIds.add(id);
    if (LEVELS.includes(level)) pathLevelCounts[level]++;
  }
  const missingFromPath = [...sourceIds.keys()].filter(id => !pathIds.has(id));
  const pathOnly = [...pathIds].filter(id => !sourceIds.has(id));
  if (missingFromPath.length) addFinding(findings, "medium", "CONTENT_NOT_IN_LEARNING_PATH", "Canonical content rows are absent from the current learning path.", { count: missingFromPath.length, sample: missingFromPath.slice(0, 20) });
  if (pathOnly.length) addFinding(findings, "medium", "PATH_TARGET_NOT_IN_CONTENT_CATALOG", "Learning-path targets do not resolve to the canonical content catalog.", { count: pathOnly.length, sample: pathOnly.slice(0, 20) });

  const assignedVocab = new Set();
  const packDays = new Set();
  const packIds = new Set();
  const packLevelCounts = Object.fromEntries(LEVELS.map(l => [l, 0]));
  let packsWithoutObjectives = 0, packsWithoutAssessment = 0, duplicateAssignments = 0;
  const assignmentOwner = new Map();
  for (const pack of packs) {
    const day = pack?.day;
    if (Number.isInteger(day)) {
      if (packDays.has(day)) addFinding(findings, "high", "DUPLICATE_PACK_DAY", "More than one pack uses the same day.", { day });
      packDays.add(day);
    }
    const pid = norm(pack?.pack_id);
    if (pid) {
      if (packIds.has(pid)) addFinding(findings, "high", "DUPLICATE_PACK_ID", "Pack ID is duplicated.", { pack_id: pid });
      packIds.add(pid);
    }
    const phase = norm(pack?.phase);
    if (LEVELS.includes(phase)) packLevelCounts[phase]++;
    if (!arr(pack?.objectives).length) packsWithoutObjectives++;
    if (!pack?.assessment || !Number.isFinite(pack.assessment.pass_threshold)) packsWithoutAssessment++;
    for (const id of arr(pack?.vocabulary_item_ids).map(norm).filter(Boolean)) {
      if (assignedVocab.has(id)) {
        duplicateAssignments++;
        addFinding(findings, "medium", "VOCAB_ASSIGNED_MULTIPLE_TIMES", "A vocabulary target is assigned to multiple daily packs.", { id, currentPack: pid, previousPack: assignmentOwner.get(id) });
      }
      assignedVocab.add(id);
      assignmentOwner.set(id, pid);
    }
  }
  const assignedUnknown = [...assignedVocab].filter(id => !sourceIds.has(id));
  const canonicalVocab = learningRows.filter(r => r?.ctype === "vocabulary").length;
  const vocabAssignedKnown = [...assignedVocab].filter(id => sourceIds.has(id)).length;
  if (assignedUnknown.length) addFinding(findings, "high", "PACK_VOCAB_TARGET_UNKNOWN", "Daily packs reference vocabulary IDs absent from the canonical content file.", { count: assignedUnknown.length, sample: assignedUnknown.slice(0, 20) });
  if (packs.length !== 90) addFinding(findings, "medium", "PLAN_DAY_COUNT_MISMATCH", "The proposed daily-pack file does not contain exactly 90 daily entries.", { observed: packs.length, expected: 90 });
  if (packsWithoutObjectives) addFinding(findings, "low", "PACK_OBJECTIVES_MISSING", "Some daily packs have no stated learning objectives.", { count: packsWithoutObjectives });
  if (packsWithoutAssessment) addFinding(findings, "medium", "PACK_ASSESSMENT_METADATA_MISSING", "Some daily packs lack a numeric assessment threshold.", { count: packsWithoutAssessment });

  const storyIds = new Set(stories.map(r => norm(r?.item_id || r?.payload?.id)).filter(Boolean));
  const packStoryIds = new Set(packs.flatMap(p => arr(p?.story_item_ids).map(norm).filter(Boolean)));
  const unresolvedStories = [...packStoryIds].filter(id => !storyIds.has(id));
  if (unresolvedStories.length) addFinding(findings, "medium", "PACK_STORY_TARGET_UNRESOLVED", "Some story references in daily packs do not resolve in the supplied story catalog.", { count: unresolvedStories.length, sample: unresolvedStories.slice(0, 20) });

  const distribution = LEVELS.map(level => ({
    level, total: levelTotals[level], path_targets: pathLevelCounts[level], pack_days: packLevelCounts[level],
    by_type: levelType[level],
  }));
  const summary = {
    canonical_rows: learningRows.length,
    canonical_unique_ids: sourceIds.size,
    level_totals: levelTotals,
    level_type_distribution: levelType,
    path_target_distribution: pathLevelCounts,
    pack_day_distribution: packLevelCounts,
    vocabulary: { canonical: canonicalVocab, assigned_unique: assignedVocab.size, assigned_known: vocabAssignedKnown, coverage_percent: canonicalVocab ? Number((vocabAssignedKnown / canonicalVocab * 100).toFixed(2)) : 0, duplicate_assignments: duplicateAssignments },
    skills: { explicit_tagged_rows: learningRows.length - missingSkill, untagged_rows: missingSkill, distribution: skillCounts },
    difficulty: { explicitly_tagged_rows: learningRows.length - missingDifficulty, untagged_rows: missingDifficulty, distribution: difficultyCounts },
    pack_count: packs.length, story_catalog_count: stories.length,
    finding_count: findings.length,
    counts_by_severity: Object.fromEntries(["critical","high","medium","low","info"].map(s => [s, findings.filter(f => f.severity === s).length])),
  };
  findings.sort((a,b) => ["critical","high","medium","low","info"].indexOf(a.severity)-["critical","high","medium","low","info"].indexOf(b.severity) || a.code.localeCompare(b.code) || JSON.stringify(a.evidence).localeCompare(JSON.stringify(b.evidence)));
  return { schema_version: "1.0", audit_type: "read-only-learning-coverage-and-difficulty-balance", source_commit: sourceCommit, summary, distribution, findings };
}
function parseArgs(argv) {
  const out = {};
  for (let i=0;i<argv.length;i++) if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[++i];
  return out;
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.out) { console.error("Usage: node learning-coverage-balance.mjs --out <report.json> [--source-commit <sha>]"); process.exit(2); }
  const files = {
    learningRows: resolve(args.learning || "content/learn_content.json"),
    learningPath: resolve(args.path || "content/learn_path.json"),
    packFile: resolve(args.packs || "content/learning_90_day_packs.json"),
    storyFile: resolve(args.stories || "content/stories_additional_23.json"),
  };
  const output = resolve(args.out);
  if (Object.values(files).includes(output)) { console.error("Refusing to overwrite a source file."); process.exit(2); }
  const read = (p) => readFileSync(p, "utf8");
  const learningText = read(files.learningRows), pathText = read(files.learningPath), packText = read(files.packFile), storyText = read(files.storyFile);
  const learningRows = rowsOf(JSON.parse(learningText));
  const learningPath = rowsOf(JSON.parse(pathText));
  const packRoot = JSON.parse(packText);
  const storyRoot = JSON.parse(storyText);
  const report = analyzeCoverage({ learningRows, learningPath, packs: rowsOf(packRoot, "daily_packs"), stories: rowsOf(storyRoot, "content_rows"), sourceCommit: args["source-commit"] || null });
  report.source_sha256 = { learn_content: hash(learningText), learn_path: hash(pathText), learning_90_day_packs: hash(packText), stories_additional_23: hash(storyText) };
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n", { flag: "w" });
  console.log(JSON.stringify(report.summary, null, 2));
}
export { analyzeCoverage };
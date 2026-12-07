#!/usr/bin/env node
/**
 * Offline, read-only Composite Learning Pack manifest builder.
 * Run from repository root:
 * node content/tools/validate-composite-learning-packs.mjs --source-commit <git-sha>
 *
 * Optional:
 *   --packs <path>    default content/learning_90_day_packs.json
 *   --content <path>  default content/learn_content.json
 *   --stories <path>  default content/stories_additional_23.json
 *   --out <path>      write derived manifest (never overwrites an input)
 *   --max <number>    default 20
 *
 * No network, database, frontend, backend, or source mutation.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULTS = {
  packs: "content/learning_90_day_packs.json",
  content: "content/learn_content.json",
  stories: "content/stories_additional_23.json",
};
const GROUPS = [
  ["foundation", "foundation_item_ids"],
  ["vocabulary", "vocabulary_item_ids"],
  ["grammar", "grammar_item_ids"],
  ["story", "story_item_ids"],
];

function parseArgs(argv) {
  const args = { ...DEFAULTS, max: 20, out: null, sourceCommit: null };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === "--help") args.help = true;
    else if (key === "--packs") args.packs = argv[++i];
    else if (key === "--content") args.content = argv[++i];
    else if (key === "--stories") args.stories = argv[++i];
    else if (key === "--out") args.out = argv[++i];
    else if (key === "--source-commit") args.sourceCommit = argv[++i];
    else if (key === "--max") args.max = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${key}`);
  }
  return args;
}

function readJson(path) {
  const absolute = resolve(path);
  const bytes = readFileSync(absolute);
  return { absolute: realpathSync(absolute), bytes, value: JSON.parse(bytes.toString("utf8")) };
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function collectCanonicalIds(contentRows, storyRows) {
  const ids = new Set();
  const duplicates = [];
  for (const [source, rows] of [["learn_content", contentRows], ["additional_stories", storyRows]]) {
    if (!Array.isArray(rows)) throw new Error(`${source} must be an array`);
    for (const row of rows) {
      const id = row?.item_id;
      if (typeof id !== "string" || !id.trim()) continue;
      if (ids.has(id)) duplicates.push({ id, source });
      ids.add(id);
    }
  }
  return { ids, duplicates };
}

function orderedChildren(pack) {
  const children = [];
  const appendSingles = (group, field) => {
    const ids = pack[field] ?? [];
    if (!Array.isArray(ids)) throw new Error(`${pack.pack_id}.${field} must be an array`);
    ids.forEach((id, groupIndex) => children.push({ id, group, groupIndex, atomic_group_id: null, source_type: "canonical-reference" }));
  };
  appendSingles("foundation", "foundation_item_ids");

  const vocabulary = pack.vocabulary_item_ids ?? [];
  if (!Array.isArray(vocabulary)) throw new Error(`${pack.pack_id}.vocabulary_item_ids must be an array`);
  const checkpoints = pack.vocabulary_checkpoints ?? [];
  if (!Array.isArray(checkpoints)) throw new Error(`${pack.pack_id}.vocabulary_checkpoints must be an array`);
  const flattenedCheckpoints = checkpoints.flat();
  const checkpointsMatch = checkpoints.length > 0
    && canonicalJson(flattenedCheckpoints) === canonicalJson(vocabulary);
  if (checkpointsMatch) {
    checkpoints.forEach((checkpoint, checkpointIndex) => {
      if (!Array.isArray(checkpoint)) throw new Error(`${pack.pack_id}.vocabulary_checkpoints[${checkpointIndex}] must be an array`);
      checkpoint.forEach((id, groupIndex) => children.push({
        id, group: "vocabulary", groupIndex, source_type: "canonical-reference",
        atomic_group_id: `${pack.pack_id}:VOCAB-CHECKPOINT-${String(checkpointIndex + 1).padStart(2, "0")}`,
      }));
    });
  } else {
    vocabulary.forEach((id, groupIndex) => children.push({ id, group: "vocabulary", groupIndex, atomic_group_id: null, source_type: "canonical-reference" }));
  }

  appendSingles("grammar", "grammar_item_ids");
  appendSingles("story", "story_item_ids");
  const projectFindings = [];
  if (pack.b2_project) {
    const project = pack.b2_project;
    for (const field of ["id", "title", "output", "skill"]) {
      if (typeof project[field] !== "string" || !project[field].trim()) {
        projectFindings.push({ code: "B2_PROJECT_REQUIRED_FIELD_MISSING", field });
      }
    }
    if (project.id) children.push({
      id: project.id,
      group: "project",
      groupIndex: 0,
      atomic_group_id: null,
      source_type: "inline-project",
    });
  }
  return { children, checkpointsMatch: vocabulary.length === 0 || checkpoints.length === 0 || checkpointsMatch, projectFindings };
}

function segmentChildren(packId, children, maxChildren) {
  const units = [];
  for (let i = 0; i < children.length;) {
    const child = children[i];
    if (child.atomic_group_id) {
      const unit = [];
      while (i < children.length && children[i].atomic_group_id === child.atomic_group_id) {
        unit.push(children[i]);
        i += 1;
      }
      units.push(unit);
    } else {
      units.push([child]);
      i += 1;
    }
  }

  const segments = [];
  let current = [];
  const flush = () => {
    if (!current.length) return;
    const number = segments.length + 1;
    const start = segments.length ? segments[segments.length - 1].end_index + 1 : 0;
    segments.push({
      segment_id: `${packId}:S${String(number).padStart(2, "0")}`,
      segment_index: number - 1,
      start_index: start,
      end_index: start + current.length - 1,
      child_count: current.length,
      child_ids: current.map((entry) => entry.id),
      groups: current.map((entry) => entry.group),
      atomic_group_ids: [...new Set(current.map((entry) => entry.atomic_group_id).filter(Boolean))],
      checksum: sha256(canonicalJson(current)),
    });
    current = [];
  };

  const oversizedAtomicGroups = [];
  for (const unit of units) {
    if (unit.length > maxChildren) {
      flush();
      oversizedAtomicGroups.push({ group_id: unit[0].atomic_group_id, child_count: unit.length });
      current.push(...unit);
      flush();
      continue;
    }
    if (current.length && current.length + unit.length > maxChildren) flush();
    current.push(...unit);
  }
  flush();
  return { segments, oversizedAtomicGroups };
}

export function buildPackManifest(pack, knownIds, { maxChildren = 20, sourceCommit, sourceHashes }) {
  const findings = [];
  if (!pack?.pack_id) findings.push({ code: "PACK_ID_MISSING" });
  if (!Number.isInteger(pack?.day) || pack.day < 1 || pack.day > 90) findings.push({ code: "PACK_DAY_OUT_OF_RANGE" });
  if (!sourceCommit) findings.push({ code: "SOURCE_SNAPSHOT_UNPINNED" });

  const { children, checkpointsMatch, projectFindings } = orderedChildren(pack);
  const ids = children.map((child) => child.id);
  findings.push(...projectFindings);
  if (!checkpointsMatch) findings.push({ code: "VOCABULARY_CHECKPOINT_MISMATCH" });
  if (ids.some((id) => typeof id !== "string" || !id.trim())) findings.push({ code: "CHILD_ID_EMPTY" });
  if (new Set(ids).size !== ids.length) findings.push({ code: "CHILD_ID_DUPLICATE" });

  const missing = [...new Set(children.filter((child) => child.source_type === "canonical-reference" && !knownIds.has(child.id)).map((child) => child.id))];
  if (missing.length) findings.push({ code: "CHILD_REFERENCE_MISSING", ids: missing });

  const declared = pack.expected_child_count ?? pack.direct_activity_count;
  if (Number.isInteger(declared) && declared !== ids.length) {
    findings.push({ code: "EXPECTED_COUNT_MISMATCH", declared, actual: ids.length });
  }
  if (pack.type === "catch-up-review" && ids.length > 0) {
    findings.push({ code: "NEW_CONTENT_ON_CATCHUP_DAY", actual: ids.length });
  }

  const { segments, oversizedAtomicGroups } = segmentChildren(pack.pack_id ?? "INVALID-PACK", children, maxChildren);
  if (oversizedAtomicGroups.length) findings.push({ code: "ATOMIC_GROUP_EXCEEDS_LIMIT", groups: oversizedAtomicGroups });
  const reconstructed = segments.flatMap((segment) => segment.child_ids);
  if (canonicalJson(reconstructed) !== canonicalJson(ids)) findings.push({ code: "SEGMENT_SEQUENCE_GAP" });

  const core = {
    schema_version: "1.0",
    policy_id: "luxa-composite-learning-pack-v1",
    source_commit: sourceCommit,
    source_hashes: sourceHashes,
    pack_id: pack.pack_id ?? null,
    day: pack.day ?? null,
    phase: pack.phase ?? null,
    type: pack.type ?? null,
    target_minutes: pack.target_minutes ?? null,
    expected_child_count: ids.length,
    max_children_per_segment: maxChildren,
    ordered_child_ids: ids,
    inline_projects: pack.b2_project ? [pack.b2_project] : [],
    segments,
  };
  const manifestChecksum = sha256(canonicalJson(core));
  return {
    ...core,
    manifest_checksum: manifestChecksum,
    legacy_compatible: ids.length <= 20,
    consumer_status: ids.length <= 20 ? "within-legacy-limit" : "requires-composite-aware-consumer",
    validation: { valid: findings.length === 0, findings },
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write("Use --source-commit <git-sha> [--packs path] [--content path] [--stories path] [--max 20] [--out path]\n");
    return;
  }
  if (!args.sourceCommit || !/^[0-9a-f]{7,40}$/i.test(args.sourceCommit)) {
    throw new Error("--source-commit must be a pinned Git commit SHA (7–40 hex characters)");
  }
  if (!Number.isInteger(args.max) || args.max < 1 || args.max > 20) {
    throw new Error("--max must be an integer from 1 to 20");
  }

  const packsFile = readJson(args.packs);
  const contentFile = readJson(args.content);
  const storiesFile = readJson(args.stories);
  const packs = packsFile.value.daily_packs;
  const storyRows = storiesFile.value.content_rows;
  if (!Array.isArray(packs) || packs.length !== 90) throw new Error("Expected exactly 90 daily_packs");
  if (!Array.isArray(contentFile.value) || !Array.isArray(storyRows)) {
    throw new Error("Canonical content and additional story content_rows must be arrays");
  }

  const { ids: knownIds, duplicates } = collectCanonicalIds(contentFile.value, storyRows);
  const sourceHashes = {
    packs: sha256(packsFile.bytes),
    canonical_content: sha256(contentFile.bytes),
    additional_stories: sha256(storiesFile.bytes),
  };
  const manifests = packs.map((pack) => buildPackManifest(pack, knownIds, {
    maxChildren: args.max,
    sourceCommit: args.sourceCommit,
    sourceHashes,
  }));

  const findings = manifests.flatMap((manifest) => manifest.validation.findings.map((finding) => ({
    pack_id: manifest.pack_id, day: manifest.day, ...finding,
  })));
  if (duplicates.length) findings.push({ code: "CANONICAL_CONTENT_ID_DUPLICATE", duplicates });

  const result = {
    schema_version: "1.0",
    status: "derived-offline-validation-not-import-approval",
    generated_at: new Date().toISOString(),
    source_commit: args.sourceCommit,
    source_hashes: sourceHashes,
    policy: { max_children_per_segment: args.max, group_order: GROUPS.map(([group]) => group) },
    summary: {
      pack_count: manifests.length,
      canonical_id_count: knownIds.size,
      packs_over_legacy_limit: manifests.filter((m) => !m.legacy_compatible).length,
      largest_pack_child_count: Math.max(0, ...manifests.map((m) => m.expected_child_count)),
      segment_count: manifests.reduce((n, m) => n + m.segments.length, 0),
      finding_count: findings.length,
      valid_pack_count: manifests.filter((m) => m.validation.valid).length,
    },
    findings,
    manifests,
    release_gate: {
      import_approved: false,
      publish_approved: false,
      reason: "Offline structural validation is not consumer integration, human editorial approval, or production authorization.",
    },
  };

  const output = JSON.stringify(result, null, 2) + "\n";
  if (args.out) {
    const outPath = resolve(args.out);
    const protectedInputs = [packsFile.absolute, contentFile.absolute, storiesFile.absolute];
    if (protectedInputs.includes(outPath)) throw new Error("--out cannot overwrite a source input");
    writeFileSync(outPath, output, "utf8");
  } else {
    process.stdout.write(output);
  }
  process.stderr.write(JSON.stringify(result.summary) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); }
  catch (error) { process.stderr.write(`ERROR: ${error.message}\n`); process.exitCode = 1; }
}

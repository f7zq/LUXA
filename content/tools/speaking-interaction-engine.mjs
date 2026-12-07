/**
 * LUXA Speaking & Interaction Engine
 * Deterministic task delivery and human-evidence rubric; no live voice or ASR.
 */
import { readFile } from "node:fs/promises";

export const LEVELS = ["Foundation", "A1", "A2", "B1", "B2"];
export const CRITERIA = [
  { id: "task_achievement", weight: 30 },
  { id: "interaction", weight: 25 },
  { id: "clarity", weight: 20 },
  { id: "language_range", weight: 15 },
  { id: "fluency", weight: 10 }
];

export function validateSpeakingTask(task) {
  const errors = [];
  if (!task || typeof task !== "object") return ["task must be an object"];
  for (const key of ["id","level","title","scenario","learner_role","partner_role","communicative_goal","opening_prompt","follow_up_prompts","success_criteria","status"]) {
    if (task[key] === undefined || task[key] === null || task[key] === "") errors.push(`missing ${key}`);
  }
  if (!LEVELS.includes(task.level)) errors.push("unsupported level");
  if (!Array.isArray(task.follow_up_prompts) || task.follow_up_prompts.length < 2) errors.push("at least two follow-up prompts are required");
  if (!Array.isArray(task.success_criteria) || task.success_criteria.length < 2) errors.push("at least two success criteria are required");
  if (task.status !== "draft") errors.push("speaking tasks must remain draft until reviewed");
  if (task.audio_asset_status !== "missing" && task.audio_asset_status !== "approved") errors.push("invalid audio asset status");
  if (task.live_voice_enabled !== false) errors.push("live voice must not be implied by this content engine");
  return errors;
}

export function prepareSpeakingSession(task, { learnerLevel, includeCoachHints = true } = {}) {
  const errors = validateSpeakingTask(task);
  if (errors.length) return { ok:false, errors };
  if (!LEVELS.includes(learnerLevel)) return { ok:false, errors:["valid learnerLevel is required"] };
  const levelGap = LEVELS.indexOf(task.level) - LEVELS.indexOf(learnerLevel);
  if (levelGap > 1) return { ok:false, errors:["task is above the learner's permitted challenge band"] };
  return {
    ok:true,
    session:{
      task_id:task.id, level:task.level, title:task.title, scenario:task.scenario,
      learner_role:task.learner_role, partner_role:task.partner_role,
      communicative_goal:task.communicative_goal, opening_prompt:task.opening_prompt,
      follow_up_prompts:[...task.follow_up_prompts],
      success_criteria:[...task.success_criteria],
      coach_hints:includeCoachHints ? [...(task.coach_hints ?? [])] : [],
      status:"ready_for_facilitated_practice",
      delivery_mode:"text_or_facilitator_led",
      voice_capture:false, speech_recognition:false, automatic_mastery:false
    }
  };
}

export function scoreSpeakingEvidence(evidence) {
  const errors=[];
  if (!evidence || typeof evidence !== "object") return {ok:false,errors:["evidence is required"]};
  if (evidence.assessor_type !== "human") errors.push("only human-assessed evidence is supported");
  if (evidence.consent !== true) errors.push("explicit learner consent is required");
  if (!evidence.observations || typeof evidence.observations !== "object") errors.push("criterion observations are required");
  const scores={};
  for (const c of CRITERIA) {
    const item=evidence.observations?.[c.id];
    if (!item || !Number.isInteger(item.score) || item.score<0 || item.score>4 || typeof item.note!=="string" || item.note.trim().length<8) {
      errors.push(`${c.id} requires a 0-4 score and an evidence note of at least 8 characters`);
    } else scores[c.id]={score:item.score,note:item.note.trim(),weight:c.weight};
  }
  if (errors.length) return {ok:false,errors};
  const weighted=CRITERIA.reduce((sum,c)=>sum+scores[c.id].score/4*c.weight,0);
  return {
    ok:true, result:{
      score:Math.round(weighted*10)/10, max_score:100,
      criterion_scores:scores, assessed_by:"human",
      interpretation:"formative_feedback_only",
      pronunciation_assessed:false, automatic_mastery:false, progression_authorized:false
    }
  };
}

export async function loadSpeakingTaskBank(path) {
  const bank=JSON.parse(await readFile(path,"utf8"));
  if (!Array.isArray(bank.tasks)) throw new Error("speaking task bank must contain tasks[]");
  const ids=new Set();
  const findings=[];
  for (const task of bank.tasks) {
    for (const error of validateSpeakingTask(task)) findings.push(`${task?.id ?? "unknown"}: ${error}`);
    if (ids.has(task.id)) findings.push(`${task.id}: duplicate id`);
    ids.add(task.id);
  }
  return {bank, findings, summary:{task_count:bank.tasks.length, valid:findings.length===0, draft_count:bank.tasks.filter(t=>t.status==="draft").length}};
}

/**
 * LUXA Reading Comprehension Engine.
 * Read-only adapter for the existing graded story corpus; no persistence or progression.
 */
import { readFile } from "node:fs/promises";

export const READING_LEVELS = ["Foundation","A1","A2","B1","B2"];

function normalizeAnswer(value) {
  return String(value ?? "").normalize("NFC").toLocaleLowerCase("en-US")
    .replace(/[’‘]/gu,"'").replace(/[.,!?;:…]/gu,"")
    .replace(/\s+/gu," ").trim();
}

export function validateReadingStory(story) {
  const errors=[];
  if (!story || typeof story !== "object") return ["story must be an object"];
  for (const key of ["id","level","title","sentences","questions","pass_score","content_review"]) {
    if (story[key] === undefined || story[key] === null) errors.push(`missing ${key}`);
  }
  if (!READING_LEVELS.includes(story.level)) errors.push("unsupported reading level");
  if (typeof story.title !== "string" || !story.title.trim()) errors.push("title must be non-empty");
  if (!Array.isArray(story.sentences) || story.sentences.length < 2 ||
      story.sentences.some(s=>!s || typeof s.en!=="string" || !s.en.trim())) errors.push("sentences must contain at least two English sentence objects");
  if (!Array.isArray(story.questions) || story.questions.length < 2) errors.push("at least two reading questions are required");
  if (!Number.isInteger(story.pass_score) || story.pass_score < 1 || story.pass_score > 100) errors.push("pass_score must be an integer from 1 to 100");
  if (story.content_review?.status !== "editorial-review-required") errors.push("story must remain pending editorial review");
  for (const [index,q] of (Array.isArray(story.questions)?story.questions:[]).entries()) {
    if (!q || typeof q!=="object") { errors.push(`question ${index+1} must be an object`); continue; }
    if (typeof q.q!=="string" || !q.q.trim()) errors.push(`question ${index+1} prompt is missing`);
    if (!Array.isArray(q.options) || q.options.length<2 || q.options.length>6) errors.push(`question ${index+1} must have 2-6 options`);
    else {
      const normalized=q.options.map(normalizeAnswer);
      if (normalized.some(x=>!x) || new Set(normalized).size!==normalized.length) errors.push(`question ${index+1} options must be non-empty and unique`);
      if (normalized.filter(x=>x===normalizeAnswer(q.answer)).length!==1) errors.push(`question ${index+1} answer must match exactly one option`);
    }
    if (typeof q.explanation!=="string" || !q.explanation.trim()) errors.push(`question ${index+1} explanation is missing`);
  }
  return errors;
}

export function prepareReadingTask(story) {
  const errors=validateReadingStory(story);
  if(errors.length) return {ok:false,errors};
  return {ok:true,task:{
    story_id:story.id,level:story.level,title:story.title,
    passage:story.sentences.map(s=>s.en.trim()),
    questions:story.questions.map((q,index)=>({question_id:`${story.id}-q${index+1}`,prompt:q.q,type:"mcq",options:[...q.options]})),
    pass_score:story.pass_score,status:"editorial_review_preview",
    learner_delivery_allowed:false,translation_included:false,
    answer_key_included:false,persistence_enabled:false
  }};
}

export function gradeReadingAttempt(story, answers) {
  const errors=validateReadingStory(story);
  if(errors.length) return {ok:false,errors};
  if(!answers || typeof answers!=="object" || Array.isArray(answers)) return {ok:false,errors:["answers must be an object keyed by question_id"]};
  const validIds=new Set(story.questions.map((_,i)=>`${story.id}-q${i+1}`));
  const unknown=Object.keys(answers).filter(id=>!validIds.has(id));
  if(unknown.length) return {ok:false,errors:[`unknown question ids: ${unknown.join(", ")}`]};
  let correctCount=0;
  const questionResults=story.questions.map((q,index)=>{
    const questionId=`${story.id}-q${index+1}`,selected=answers[questionId];
    const isCorrect=typeof selected==="string"&&q.options.some(option=>normalizeAnswer(option)===normalizeAnswer(selected))&&normalizeAnswer(selected)===normalizeAnswer(q.answer);
    if(isCorrect)correctCount+=1;
    return {question_id:questionId,selected_answer:typeof selected==="string"?selected:null,correct:isCorrect,correct_answer:q.answer,explanation:q.explanation};
  });
  const score=Math.round(correctCount/story.questions.length*100);
  return {ok:true,result:{
    story_id:story.id,score,max_score:100,correct_count:correctCount,
    question_count:story.questions.length,pass_score:story.pass_score,
    passed:score>=story.pass_score,question_results:questionResults,
    feedback_type:"formative_reading_feedback",automatic_mastery:false,
    progression_authorized:false,persisted:false
  }};
}

export async function loadReadingStoryBank(path) {
  const source=JSON.parse(await readFile(path,"utf8"));
  if(!Array.isArray(source.content_rows))throw new Error("story source must contain content_rows[]");
  const stories=source.content_rows.map(row=>row.payload),findings=[],ids=new Set();
  for(const story of stories){
    for(const error of validateReadingStory(story))findings.push(`${story?.id??"unknown"}: ${error}`);
    if(ids.has(story.id))findings.push(`${story.id}: duplicate story id`);
    ids.add(story.id);
  }
  return {stories,findings,summary:{
    story_count:stories.length,question_count:stories.reduce((sum,s)=>sum+(s.questions?.length??0),0),
    all_pending_editorial_review:stories.every(s=>s.content_review?.status==="editorial-review-required"),
    valid:findings.length===0
  }};
}

const LEVELS=["Foundation","A1","A2","B1","B2"];
const TYPES=new Set(["guided_sentences","short_message","description","paragraph","email","formal_email","narrative","opinion","summary","review","report","argument","proposal"]);
const CRITERIA=["task_achievement","organization","vocabulary","grammar","mechanics"];
const WEIGHTS={task_achievement:25,organization:20,vocabulary:20,grammar:20,mechanics:15};
function required(value,name){if(typeof value!=="string"||!value.trim())throw new TypeError(name+" must be a non-empty string");return value.trim();}
function wordCount(value){return value.trim()?value.trim().match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length??0:0;}
export function validateWritingTask(task){
  if(!task||typeof task!=="object")throw new TypeError("task must be an object");
  required(task.task_id,"task_id");required(task.prompt,"prompt");required(task.purpose,"purpose");required(task.audience,"audience");required(task.rubric_id,"rubric_id");
  if(!LEVELS.includes(task.level))throw new TypeError("unsupported writing level");
  if(!TYPES.has(task.task_type))throw new TypeError("unsupported writing task type");
  if(!Number.isInteger(task.word_count_min)||!Number.isInteger(task.word_count_max)||task.word_count_min<1||task.word_count_max<task.word_count_min)throw new TypeError("invalid word-count guidance");
  if(!Array.isArray(task.instructions)||task.instructions.length===0||task.instructions.some(x=>typeof x!=="string"||!x.trim()))throw new TypeError("task instructions are required");
  if(!Array.isArray(task.language_targets)||task.language_targets.length===0)throw new TypeError("language_targets are required");
  if(!Array.isArray(task.self_check)||task.self_check.length===0)throw new TypeError("self_check prompts are required");
  if(task.status!=="draft"&&task.status!=="approved")throw new TypeError("task status must be draft or approved");
  if(task.sample_answer||task.answer_key)throw new TypeError("writing tasks must not expose a memorized sample answer or answer key");
  return {valid:true,task_id:task.task_id,level:task.level,word_count_guidance:{min:task.word_count_min,max:task.word_count_max},status:task.status};
}
export function auditWritingTaskBank(bank,rubrics){
  if(!bank||!Array.isArray(bank.tasks))throw new TypeError("bank.tasks must be an array");
  const rubricIds=new Set((rubrics?.rubrics??[]).map(x=>x.rubric_id)),ids=new Set(),findings=[];
  for(const task of bank.tasks){
    if(ids.has(task.task_id))findings.push({code:"DUPLICATE_WRITING_TASK_ID",task_id:task.task_id});
    ids.add(task.task_id);
    try{validateWritingTask(task);}catch(error){findings.push({code:"INVALID_WRITING_TASK",task_id:task.task_id??null,message:error.message});}
    if(!rubricIds.has(task.rubric_id))findings.push({code:"UNKNOWN_WRITING_RUBRIC",task_id:task.task_id??null,rubric_id:task.rubric_id??null});
    if(task.status!=="draft")findings.push({code:"BANK_CONTAINS_NON_DRAFT_TASK",task_id:task.task_id});
  }
  return {valid:findings.length===0,summary:{task_count:bank.tasks.length,level_distribution:Object.fromEntries(LEVELS.map(level=>[level,bank.tasks.filter(x=>x.level===level).length])),rubric_count:rubricIds.size,finding_count:findings.length},findings};
}
/** Draft items are never returned as learner-ready tasks. */
export function prepareWritingTask(task){
  validateWritingTask(task);
  if(task.status!=="approved")throw new TypeError("writing task must be approved before learner delivery");
  const {editorial_review,...learnerTask}=task;
  return learnerTask;
}
/** Aggregate a human review; no automatic grammar or AI judgement is implied. */
export function evaluateWritingReview({task,learner_text,rubric_scores,reviewer_id,evidence_notes={}}){
  validateWritingTask(task);
  if(task.status!=="approved")throw new TypeError("writing task must be approved before scoring");
  required(learner_text,"learner_text");required(reviewer_id,"reviewer_id");
  if(!rubric_scores||typeof rubric_scores!=="object")throw new TypeError("rubric_scores are required");
  const dimensions={};
  let weighted=0;
  for(const criterion of CRITERIA){
    const score=rubric_scores[criterion];
    if(!Number.isInteger(score)||score<0||score>4)throw new RangeError(criterion+" must be an integer from 0 to 4");
    const note=evidence_notes[criterion];
    if(score<=1&&(!note||typeof note!=="string"||!note.trim()))throw new TypeError("evidence note required for low score: "+criterion);
    dimensions[criterion]={score,max_score:4,weight_percent:WEIGHTS[criterion],weighted_points:score/4*WEIGHTS[criterion],evidence_note:typeof note==="string"?note:null};
    weighted+=dimensions[criterion].weighted_points;
  }
  const count=wordCount(learner_text);
  const lengthStatus=count<task.word_count_min?"below_guidance":count>task.word_count_max?"above_guidance":"within_guidance";
  return {
    schema_version:"1.0",task_id:task.task_id,evaluation_type:"human_rubric_review",
    score:{overall_percent:Math.round(weighted*100)/100,dimensions},
    writing_diagnostics:{word_count:count,target_min:task.word_count_min,target_max:task.word_count_max,length_status:lengthStatus,length_affects_rubric_score:false},
    reviewer:{reviewer_id,review_required:true},
    feedback:{strengths:CRITERIA.filter(x=>rubric_scores[x]>=3),priority_for_revision:CRITERIA.filter(x=>rubric_scores[x]<=2),evidence_notes:evidence_notes},
    authority:{automated_grammar_correction:false,ai_authorship_detection:false,mastery_awarded:false,progression_unlocked:false,learner_text_persisted:false}
  };
}

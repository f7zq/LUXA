const LEVELS=new Set(["Foundation","A1","A2","B1","B2"]);
const TASK_TYPES=new Set(["dialogue","monologue","story","announcement","instruction","interview","conversation"]);
const SKILLS=new Set(["gist","detail","inference","sequence","speaker_intent","note_completion"]);
const QUESTION_TYPES=new Set(["mcq","true_false","short_answer","sequence"]);
function required(value,name){if(typeof value!=="string"||!value.trim())throw new TypeError(name+" must be a non-empty string");return value.trim();}
function normalize(value){return String(value).normalize("NFC").toLocaleLowerCase("en-US").replace(/[’‘]/gu,"'").replace(/[.,!?;:…]/gu,"").replace(/\s+/gu," ").trim();}
function audioApproved(asset){return !!asset&&asset.status==="approved"&&typeof asset.asset_id==="string"&&!!asset.asset_id.trim()&&typeof asset.reviewed_by==="string"&&!!asset.reviewed_by.trim()&&asset.license_status==="cleared"&&Number.isFinite(asset.duration_seconds)&&asset.duration_seconds>0;}
function validateQuestion(question,index){
  if(!question||typeof question!=="object")throw new TypeError("question "+index+" must be an object");
  required(question.question_id,"question_id");required(question.prompt,"question.prompt");
  if(!SKILLS.has(question.skill))throw new TypeError("unsupported listening skill: "+question.skill);
  if(!QUESTION_TYPES.has(question.type))throw new TypeError("unsupported question type: "+question.type);
  required(question.feedback,"question.feedback");
  if(question.type==="mcq"){
    if(!Array.isArray(question.options)||question.options.length<2)throw new TypeError("MCQ requires at least two options");
    if(new Set(question.options.map(normalize)).size!==question.options.length)throw new TypeError("MCQ options must be unique");
    if(!question.options.some(x=>normalize(x)===normalize(question.correct_answer)))throw new TypeError("MCQ answer must match exactly one option");
  }else if(question.type==="true_false"){
    if(typeof question.correct_answer!=="boolean")throw new TypeError("true_false correct_answer must be boolean");
  }else if(question.type==="short_answer"){
    if(!Array.isArray(question.accepted_answers)||!question.accepted_answers.length||question.accepted_answers.some(x=>typeof x!=="string"||!x.trim()))throw new TypeError("short_answer requires accepted_answers");
  }else if(question.type==="sequence"){
    if(!Array.isArray(question.correct_answer)||question.correct_answer.length<2||question.correct_answer.some(x=>typeof x!=="string"||!x.trim()))throw new TypeError("sequence requires at least two ordered answers");
  }
  return true;
}
export function validateListeningTaskDraft(task){
  if(!task||typeof task!=="object")throw new TypeError("task must be an object");
  required(task.task_id,"task_id");required(task.transcript,"transcript");
  if(!LEVELS.has(task.level))throw new TypeError("unsupported CEFR learning level");
  if(!TASK_TYPES.has(task.task_type))throw new TypeError("unsupported listening task_type");
  required(task.accent,"accent");
  if(task.transcript_hidden_until_attempt!==true)throw new TypeError("transcript must remain hidden until submission");
  if(!Array.isArray(task.questions)||task.questions.length===0)throw new TypeError("task requires at least one question");
  const ids=new Set();
  task.questions.forEach((q,i)=>{validateQuestion(q,i);if(ids.has(q.question_id))throw new TypeError("duplicate question_id");ids.add(q.question_id);});
  return {valid:true,task_id:task.task_id,level:task.level,question_count:task.questions.length,media_ready:audioApproved(task.audio_asset)};
}
export function validateListeningTask(task){
  const draft=validateListeningTaskDraft(task);
  if(task.status!=="approved")throw new TypeError("listening task must be approved");
  if(!audioApproved(task.audio_asset))throw new TypeError("listening audio asset must be approved, reviewed, rights-cleared, and have a valid duration");
  return {...draft,media_ready:true};
}
/** Return only learner-facing fields. Transcript, answer keys, and feedback stay server-side until submission. */
export function prepareListeningTask(task){
  validateListeningTask(task);
  return {
    task_id:task.task_id,level:task.level,task_type:task.task_type,accent:task.accent,
    audio:{asset_id:task.audio_asset.asset_id,duration_seconds:task.audio_asset.duration_seconds},
    transcript_hidden:true,
    questions:task.questions.map(({question_id,skill,type,prompt,options})=>({question_id,skill,type,prompt,...(options?{options:[...options]}:{})}))
  };
}
function isCorrect(question,response){
  if(response===undefined||response===null)return false;
  if(question.type==="mcq")return typeof response==="string"&&normalize(response)===normalize(question.correct_answer);
  if(question.type==="true_false")return response===question.correct_answer;
  if(question.type==="short_answer")return typeof response==="string"&&question.accepted_answers.some(x=>normalize(x)===normalize(response));
  if(question.type==="sequence")return Array.isArray(response)&&response.length===question.correct_answer.length&&response.every((x,i)=>normalize(x)===normalize(question.correct_answer[i]));
  return false;
}
export function evaluateListeningAttempt({task,responses}){
  validateListeningTask(task);
  if(!responses||typeof responses!=="object"||Array.isArray(responses))throw new TypeError("responses must be an object keyed by question_id");
  const results=task.questions.map(q=>{
    const response=responses[q.question_id],correct=isCorrect(q,response);
    const answer=q.type==="short_answer"?q.accepted_answers[0]:q.correct_answer;
    return {question_id:q.question_id,skill:q.skill,type:q.type,correct,submitted:response??null,correct_answer:answer,feedback:correct?q.feedback:(q.retry_hint??"Listen again and focus on the information requested.")};
  });
  const correct=results.filter(x=>x.correct).length,total=results.length;
  const bySkill={};
  for(const item of results){bySkill[item.skill]??={correct:0,total:0};bySkill[item.skill].total++;if(item.correct)bySkill[item.skill].correct++;}
  for(const value of Object.values(bySkill))value.percent=Math.round(value.correct/value.total*10000)/100;
  return {
    schema_version:"1.0",task_id:task.task_id,status:"evaluated",
    score:{correct,total,percent:Math.round(correct/total*10000)/100},
    skill_breakdown:bySkill,question_results:results,
    transcript_after_submission:task.transcript,
    authority:{speech_recognition_performed:false,audio_recorded:false,mastery_awarded:false,progression_unlocked:false,learner_data_persisted:false}
  };
}
export function auditListeningTaskBank(bank){
  if(!bank||!Array.isArray(bank.tasks))throw new TypeError("bank.tasks must be an array");
  const ids=new Set(),findings=[];
  for(const task of bank.tasks){
    if(ids.has(task.task_id))findings.push({code:"DUPLICATE_TASK_ID",task_id:task.task_id});
    ids.add(task.task_id);
    try{validateListeningTaskDraft(task);}catch(error){findings.push({code:"DRAFT_TASK_INVALID",task_id:task.task_id??null,message:error.message});}
    if(task.status!=="draft")findings.push({code:"DRAFT_BANK_CONTAINS_NON_DRAFT_TASK",task_id:task.task_id??null});
    if(audioApproved(task.audio_asset))findings.push({code:"DRAFT_TASK_HAS_RELEASED_AUDIO",task_id:task.task_id});
  }
  return {valid:findings.length===0,summary:{task_count:bank.tasks.length,levels:Object.fromEntries([...LEVELS].map(l=>[l,bank.tasks.filter(t=>t.level===l).length])),audio_ready_count:bank.tasks.filter(t=>audioApproved(t.audio_asset)).length,finding_count:findings.length},findings};
}

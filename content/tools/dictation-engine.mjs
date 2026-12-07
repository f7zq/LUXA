/**
 * LUXA Dictation Engine — deterministic, privacy-minimal reference evaluator.
 * Compares a learner transcript with an approved prompt after the attempt.
 * It does not record audio, perform speech recognition, or award mastery.
 */
const TASK_TYPES = new Set(["word","sentence","paragraph"]);
const DEFAULT_MAX_CHARS=12000;
function requiredText(value,field){
  if(typeof value!=="string"||!value.trim())throw new TypeError(field+" must be a non-empty string");
  if(value.length>DEFAULT_MAX_CHARS)throw new RangeError(field+" exceeds the maximum supported length");
  return value;
}
function normalizeText(value){
  return String(value).normalize("NFC").replace(/[’‘]/gu,"'")
    .replace(/[‐‑‒–—]/gu,"-").replace(/\u00a0/gu," ").replace(/\s+/gu," ").trim();
}
function tokenize(value,caseSensitive){
  const matches=normalizeText(value).match(/[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*/gu)??[];
  return matches.map(surface=>({surface,key:caseSensitive?surface:surface.toLocaleLowerCase("en-US")}));
}
function editDistance(left,right){
  const matrix=Array.from({length:left.length+1},()=>new Array(right.length+1).fill(0));
  for(let i=0;i<=left.length;i++)matrix[i][0]=i;
  for(let j=0;j<=right.length;j++)matrix[0][j]=j;
  for(let i=1;i<=left.length;i++)for(let j=1;j<=right.length;j++){
    const cost=left[i-1]===right[j-1]?0:1;
    matrix[i][j]=Math.min(matrix[i-1][j]+1,matrix[i][j-1]+1,matrix[i-1][j-1]+cost);
  }
  return matrix[left.length][right.length];
}
function alignTokens(reference,attempt){
  const rows=reference.length+1,cols=attempt.length+1;
  const cost=Array.from({length:rows},()=>new Array(cols).fill(0));
  const step=Array.from({length:rows},()=>new Array(cols).fill(null));
  for(let i=1;i<rows;i++){cost[i][0]=i;step[i][0]="missing";}
  for(let j=1;j<cols;j++){cost[0][j]=j;step[0][j]="extra";}
  for(let i=1;i<rows;i++)for(let j=1;j<cols;j++){
    const same=reference[i-1].key===attempt[j-1].key;
    const choices=[
      {value:cost[i-1][j-1]+(same?0:1),op:same?"match":"substitution",priority:0},
      {value:cost[i-1][j]+1,op:"missing",priority:1},
      {value:cost[i][j-1]+1,op:"extra",priority:2}
    ].sort((a,b)=>a.value-b.value||a.priority-b.priority);
    cost[i][j]=choices[0].value;step[i][j]=choices[0].op;
  }
  const aligned=[];let i=reference.length,j=attempt.length;
  while(i>0||j>0){
    const op=step[i][j];
    if(op==="match"||op==="substitution"){
      const expected=reference[i-1].surface,actual=attempt[j-1].surface;
      const distance=op==="substitution"?editDistance(expected.toLocaleLowerCase("en-US"),actual.toLocaleLowerCase("en-US")):0;
      const limit=Math.max(expected.length,actual.length)<=5?1:2;
      aligned.push({operation:op,expected,actual,possible_spelling_error:op==="substitution"&&distance>0&&distance<=limit,character_edit_distance:distance});
      i--;j--;
    }else if(op==="missing"){aligned.push({operation:op,expected:reference[i-1].surface,actual:null});i--;}
    else if(op==="extra"){aligned.push({operation:op,expected:null,actual:attempt[j-1].surface});j--;}
    else throw new Error("Unable to reconstruct token alignment");
  }
  return aligned.reverse();
}
function punctuation(value){return normalizeText(value).match(/[.,!?;:…(){}\[\]"“”]/gu)??[];}
function scoreSequence(reference,attempt){
  if(reference.length===0&&attempt.length===0)return 100;
  return Math.max(0,Math.round((1-editDistance(reference,attempt)/Math.max(reference.length,attempt.length,1))*10000)/100);
}
function percentage(correct,total){return total===0?100:Math.round(correct/total*10000)/100;}
/** Evaluate one submitted transcript against the authoritative target text. */
export function evaluateDictationAttempt({target_text,transcript,task_type="sentence",policy_version="1.0",case_sensitive=false}){
  const target=requiredText(target_text,"target_text"),answer=requiredText(transcript,"transcript");
  if(!TASK_TYPES.has(task_type))throw new TypeError("task_type must be word, sentence, or paragraph");
  if(typeof policy_version!=="string"||!policy_version.trim())throw new TypeError("policy_version must be a non-empty string");
  if(typeof case_sensitive!=="boolean")throw new TypeError("case_sensitive must be boolean");
  const expected=tokenize(target,case_sensitive),actual=tokenize(answer,case_sensitive);
  if(!expected.length)throw new TypeError("target_text must contain at least one word");
  if(!actual.length)throw new TypeError("transcript must contain at least one word");
  const alignment=alignTokens(expected,actual);
  const exact=alignment.filter(x=>x.operation==="match").length;
  const substitutions=alignment.filter(x=>x.operation==="substitution").length;
  const missing=alignment.filter(x=>x.operation==="missing").length;
  const extra=alignment.filter(x=>x.operation==="extra").length;
  const lexical=percentage(exact,Math.max(expected.length,actual.length));
  const pairs=alignment.filter(x=>x.operation==="match"||x.operation==="substitution");
  const caseErrors=pairs.filter(x=>x.expected!==x.actual&&x.expected.toLocaleLowerCase("en-US")===x.actual.toLocaleLowerCase("en-US")).length;
  const capitalization=percentage(pairs.length-caseErrors,pairs.length);
  const expectedMarks=punctuation(target),actualMarks=punctuation(answer);
  const punctuationScore=scoreSequence(expectedMarks,actualMarks);
  const weights=task_type==="word"?{lexical:1,capitalization:0,punctuation:0}:{lexical:0.8,capitalization:0.1,punctuation:0.1};
  const overall=Math.round((lexical*weights.lexical+capitalization*weights.capitalization+punctuationScore*weights.punctuation)*100)/100;
  return {
    schema_version:"1.0",policy_version,status:"evaluated",task_type,
    scores:{overall_percent:overall,lexical_accuracy_percent:lexical,capitalization_accuracy_percent:capitalization,punctuation_accuracy_percent:punctuationScore},
    counts:{reference_words:expected.length,submitted_words:actual.length,exact_words:exact,substitutions,missing_words:missing,extra_words:extra,capitalization_mismatches:caseErrors,reference_punctuation_marks:expectedMarks.length,submitted_punctuation_marks:actualMarks.length},
    alignment,
    feedback:{
      possible_spelling_errors:alignment.filter(x=>x.possible_spelling_error).map(x=>({expected:x.expected,submitted:x.actual})),
      missing_words:alignment.filter(x=>x.operation==="missing").map(x=>x.expected),
      extra_words:alignment.filter(x=>x.operation==="extra").map(x=>x.actual),
      note:"Possible spelling errors are heuristic hints, not definitive diagnoses. Review the audio and context before correcting a learner."
    },
    authority:{audio_recorded:false,speech_recognition_performed:false,mastery_awarded:false,progression_unlocked:false,learner_data_persisted:false}
  };
}
export function validateDictationTask(task){
  if(!task||typeof task!=="object")throw new TypeError("task must be an object");
  requiredText(task.task_id,"task_id");requiredText(task.level,"level");requiredText(task.prompt_asset_id,"prompt_asset_id");requiredText(task.target_text,"target_text");
  if(!TASK_TYPES.has(task.task_type))throw new TypeError("unsupported task_type");
  if(task.status!=="approved")throw new TypeError("dictation task must be approved");
  if(task.transcript_hidden_until_attempt!==true)throw new TypeError("target transcript must remain hidden until the attempt is submitted");
  return {valid:true,task_id:task.task_id,level:task.level,task_type:task.task_type,prompt_asset_id:task.prompt_asset_id,transcript_hidden_until_attempt:true};
}

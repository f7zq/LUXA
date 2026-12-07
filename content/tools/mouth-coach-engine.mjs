const STAGES=["listen","observe","isolate","discriminate","word","phrase","sentence","connected_speech","self_check","transfer"];
const LEVELS=["Foundation","A1","A2","B1","B2"];
const LEVEL_ORDER=new Map(LEVELS.map((x,i)=>[x,i]));
const MAX_ASSET_ID=160;
function text(value,name){if(typeof value!=="string"||!value.trim())throw new TypeError(name+" must be a non-empty string");return value.trim();}
function assetReady(asset){
  return !!asset&&typeof asset==="object"&&asset.status==="approved"&&typeof asset.asset_id==="string"&&asset.asset_id.trim().length>0&&asset.reviewed_by&&asset.license_status==="cleared";
}
function getInventoryRecords(inventory){
  if(!inventory||typeof inventory!=="object"||!Array.isArray(inventory.consonants)||!Array.isArray(inventory.vowels))throw new TypeError("inventory must include consonants and vowels arrays");
  return [...inventory.consonants.map(x=>({...x,kind:"consonant"})),...inventory.vowels.map(x=>({...x,kind:"vowel"}))];
}
export function validateMouthCoachInventory(inventory){
  const records=getInventoryRecords(inventory),ids=new Set(),findings=[];
  for(const record of records){
    if(typeof record.ipa!=="string"||!record.ipa.trim())findings.push({code:"PHONEME_ID_MISSING",ipa:null});
    else if(ids.has(record.ipa))findings.push({code:"PHONEME_ID_DUPLICATE",ipa:record.ipa});
    else ids.add(record.ipa);
    if(!Array.isArray(record.example_words)||record.example_words.length<2||record.example_words.some(x=>typeof x!=="string"||!x.trim()))findings.push({code:"EXAMPLE_WORDS_INCOMPLETE",ipa:record.ipa??null});
    if(record.kind==="consonant"&&(!record.manner||!record.place||typeof record.voiced!=="boolean"||!record.tongue||!record.lips_and_jaw||!record.airflow))findings.push({code:"CONSONANT_CUE_INCOMPLETE",ipa:record.ipa??null});
    if(record.kind==="vowel"&&(!record.category||!record.tongue||!record.lips||!record.jaw))findings.push({code:"VOWEL_CUE_INCOMPLETE",ipa:record.ipa??null});
  }
  const pairs=Array.isArray(inventory.minimal_pairs)?inventory.minimal_pairs:[];
  for(const pair of pairs){
    if(!pair.a||!pair.b||!ids.has(pair.phoneme_a)||!ids.has(pair.phoneme_b))findings.push({code:"MINIMAL_PAIR_REFERENCE_INVALID",pair:{a:pair.a??null,b:pair.b??null,phoneme_a:pair.phoneme_a??null,phoneme_b:pair.phoneme_b??null}});
    if(pair.a&&pair.b&&pair.a.toLocaleLowerCase("en-US")===pair.b.toLocaleLowerCase("en-US"))findings.push({code:"MINIMAL_PAIR_WORDS_IDENTICAL",pair:{a:pair.a,b:pair.b}});
  }
  const stages=inventory.training_stages;
  if(!Array.isArray(stages)||STAGES.some(x=>!stages.includes(x)))findings.push({code:"TRAINING_STAGE_COVERAGE_INCOMPLETE"});
  return {valid:findings.length===0,summary:{phoneme_count:records.length,consonant_count:inventory.consonants.length,vowel_count:inventory.vowels.length,minimal_pair_count:pairs.length,required_stage_count:STAGES.length,finding_count:findings.length},findings};
}
function stageAvailability(stage,record,pairs,assets){
  const audio=assets.audio?.[record.ipa],slow=assets.slow_audio?.[record.ipa],diagram=assets.diagrams?.[record.ipa];
  const pair=pairs.find(x=>x.phoneme_a===record.ipa||x.phoneme_b===record.ipa);
  const gates={
    listen:{ready:assetReady(audio),requires:["approved-audio"],reason:"A reviewed General American reference recording is required."},
    observe:{ready:!!(record.tongue&&(record.lips||record.lips_and_jaw)&&record.jaw||record.tongue&&record.lips_and_jaw),requires:["articulation-cues"],reason:"A reviewed articulatory cue is available as text; an anatomical diagram is optional and not implied."},
    isolate:{ready:assetReady(audio)&&assetReady(slow),requires:["approved-audio","approved-slow-audio"],reason:"Normal and slow reference recordings are required."},
    discriminate:{ready:!!pair&&assetReady(assets.minimal_pairs?.[pair.a+"|"+pair.b]),requires:["curated-minimal-pair","approved-pair-audio"],reason:pair?"The pair exists, but approved pair audio is not attached.":"No curated minimal pair is available for this sound."},
    word:{ready:Array.isArray(record.example_words)&&record.example_words.length>=2,requires:["reviewed-example-words"],reason:"Reviewed example words are available."},
    phrase:{ready:Array.isArray(assets.phrases?.[record.ipa])&&assets.phrases[record.ipa].length>0,requires:["reviewed-phrase-prompts"],reason:"Reviewed phrase prompts are not attached."},
    sentence:{ready:Array.isArray(assets.sentences?.[record.ipa])&&assets.sentences[record.ipa].length>0,requires:["reviewed-sentence-prompts"],reason:"Reviewed sentence prompts are not attached."},
    connected_speech:{ready:Array.isArray(assets.connected_speech?.[record.ipa])&&assets.connected_speech[record.ipa].length>0,requires:["reviewed-connected-speech-prompts"],reason:"A sound-specific connected-speech prompt is not attached."},
    self_check:{ready:true,requires:["learner-reflection"],reason:"A self-reflection checklist can be completed without recording audio."},
    transfer:{ready:true,requires:["new-context-practice"],reason:"The learner can attempt the sound in a new word or context; this is not an objective pronunciation score."}
  };
  return {...gates[stage],status:gates[stage].ready?"ready":"blocked_missing_evidence"};
}
function levelFor(record){
  if(record.kind==="consonant")return ["p","b","t","d","k","g","m","n"].includes(record.ipa)?"Foundation":"A1";
  if(["i","ɪ","ɛ","æ","ɑ","ʊ","ʌ","ə"].includes(record.ipa))return "A1";
  return "A2";
}
/** Build a transparent session plan; missing media stays blocked rather than receiving fake playable controls. */
export function buildMouthCoachSession({inventory,phoneme,learner_level="A1",assets={},session_id="mouth-session-draft"}){
  text(phoneme,"phoneme");text(session_id,"session_id");
  if(!LEVEL_ORDER.has(learner_level))throw new TypeError("learner_level must be Foundation, A1, A2, B1, or B2");
  const validation=validateMouthCoachInventory(inventory);
  if(!validation.valid)throw new TypeError("inventory validation failed: "+validation.findings.map(x=>x.code).join(", "));
  const record=getInventoryRecords(inventory).find(x=>x.ipa===phoneme);
  if(!record)throw new RangeError("phoneme is not present in the approved inventory");
  const minimum=levelFor(record);
  if(LEVEL_ORDER.get(learner_level)<LEVEL_ORDER.get(minimum))throw new RangeError("phoneme is scheduled from "+minimum+"; learner level "+learner_level+" is too early");
  const pairs=(inventory.minimal_pairs??[]).filter(x=>x.phoneme_a===phoneme||x.phoneme_b===phoneme);
  const steps=STAGES.map((stage,index)=>{
    const gate=stageAvailability(stage,record,pairs,assets);
    let content={};
    if(stage==="observe")content={tongue:record.tongue,lips:record.lips??record.lips_and_jaw,jaw:record.jaw??null,airflow:record.airflow??null,voicing:typeof record.voiced==="boolean"?(record.voiced?"voiced":"voiceless"):null,training_note:record.training_note??null};
    if(stage==="discriminate")content={minimal_pairs:pairs};
    if(stage==="word")content={example_words:record.example_words};
    if(stage==="phrase")content={prompts:assets.phrases?.[phoneme]??[]};
    if(stage==="sentence")content={prompts:assets.sentences?.[phoneme]??[]};
    if(stage==="connected_speech")content={prompts:assets.connected_speech?.[phoneme]??[]};
    if(stage==="self_check")content={questions:["Could I hear the target sound clearly?","Did I attempt it slowly before using normal speed?","Could I tell it apart from the contrast sound, when a pair was available?","Which word still feels difficult?"]};
    if(stage==="transfer")content={instruction:"Choose a new, familiar word containing the target sound and try it in a new sentence. Ask for human feedback if unsure."};
    return {step_id:session_id+"-"+String(index+1).padStart(2,"0"),order:index+1,stage,...gate,content};
  });
  const ready=steps.filter(x=>x.status==="ready").length,blocked=steps.length-ready;
  return {schema_version:"1.0",session_id,status:"draft",accent:inventory.accent??"en-US-General-American",phoneme,phoneme_kind:record.kind,learner_level,minimum_level:minimum,steps,summary:{total_steps:steps.length,ready_steps:ready,blocked_steps:blocked,can_claim_complete:blocked===0},authority:{audio_recorded:false,speech_recognition_performed:false,objective_pronunciation_score:false,mastery_awarded:false,progression_unlocked:false}};
}
/** Score only learner reflection; never infer sound quality from self-report. */
export function evaluateMouthCoachReflection({session_id,phoneme,reflection}){
  text(session_id,"session_id");text(phoneme,"phoneme");
  if(!reflection||typeof reflection!=="object")throw new TypeError("reflection must be an object");
  const fields=["heard_target","attempted_slowly","attempted_normal_speed","noticed_contrast","used_in_new_context"];
  for(const key of fields)if(typeof reflection[key]!=="boolean")throw new TypeError("reflection."+key+" must be boolean");
  const score=fields.filter(key=>reflection[key]).length;
  return {schema_version:"1.0",session_id,phoneme,evaluation_type:"learner_self_reflection",score:{earned:score,possible:fields.length,percent:Math.round(score/fields.length*100)},reflection:{...reflection},feedback:score===5?"You completed every reflection step. This records practice completion, not verified pronunciation accuracy.": "Repeat the steps you marked as not yet achieved. Slow practice and clear contrasts matter more than speed.",authority:{objective_pronunciation_score:false,mastery_awarded:false,progression_unlocked:false,audio_recorded:false}};
}

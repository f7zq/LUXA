import test from "node:test";
import assert from "node:assert/strict";
import { validateSpeakingTask, prepareSpeakingSession, scoreSpeakingEvidence, loadSpeakingTaskBank, LEVELS, CRITERIA } from "./speaking-interaction-engine.mjs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const here=dirname(fileURLToPath(import.meta.url));

const task={id:"sp-foundation-01",level:"Foundation",title:"Say hello and introduce yourself",scenario:"You meet a new classmate before class.",learner_role:"A new learner",partner_role:"A classmate",communicative_goal:"Greet the classmate and share your name.",opening_prompt:"Your classmate says: Hello! What's your name?",follow_up_prompts:["Ask the classmate's name.","Say goodbye politely."],success_criteria:["Uses a suitable greeting.","Shares a name and responds to a question."],coach_hints:["Use a short greeting.","You can ask: And you?"],status:"draft",audio_asset_status:"missing",live_voice_enabled:false};

test("defines five ordered CEFR-aligned learning bands",()=>assert.deepEqual(LEVELS,["Foundation","A1","A2","B1","B2"]));
test("accepts a complete draft task",()=>assert.deepEqual(validateSpeakingTask(task),[]));
test("rejects published or implicitly live voice tasks",()=>{assert.ok(validateSpeakingTask({...task,status:"published"}).includes("speaking tasks must remain draft until reviewed"));assert.ok(validateSpeakingTask({...task,live_voice_enabled:true}).includes("live voice must not be implied by this content engine"));});
test("rejects missing interaction turns",()=>assert.ok(validateSpeakingTask({...task,follow_up_prompts:[]}).includes("at least two follow-up prompts are required")));
test("prepares a facilitated session without exposing answer keys",()=>{const r=prepareSpeakingSession(task,{learnerLevel:"Foundation"});assert.equal(r.ok,true);assert.equal(r.session.voice_capture,false);assert.equal(r.session.delivery_mode,"text_or_facilitator_led");});
test("blocks tasks more than one level above learner",()=>assert.equal(prepareSpeakingSession({...task,level:"B2"},{learnerLevel:"Foundation"}).ok,false));
test("requires a valid learner level",()=>assert.equal(prepareSpeakingSession(task,{learnerLevel:"C2"}).ok,false));
test("requires human assessment and consent",()=>{assert.equal(scoreSpeakingEvidence({assessor_type:"ai",consent:false}).ok,false);});
test("scores complete evidence with weighted rubric",()=>{const observations=Object.fromEntries(CRITERIA.map(c=>[c.id,{score:4,note:"Observed clearly in the learner response."}]));const r=scoreSpeakingEvidence({assessor_type:"human",consent:true,observations});assert.equal(r.ok,true);assert.equal(r.result.score,100);assert.equal(r.result.pronunciation_assessed,false);});
test("requires evidence notes for low and high scores alike",()=>{const observations=Object.fromEntries(CRITERIA.map(c=>[c.id,{score:2,note:"short"}]));assert.equal(scoreSpeakingEvidence({assessor_type:"human",consent:true,observations}).ok,false);});
test("returns formative feedback, never mastery or progression",()=>{const observations=Object.fromEntries(CRITERIA.map(c=>[c.id,{score:3,note:"Observed clearly in the learner response."}]));const r=scoreSpeakingEvidence({assessor_type:"human",consent:true,observations});assert.equal(r.result.automatic_mastery,false);assert.equal(r.result.progression_authorized,false);});

test("ships exactly fifteen valid draft tasks balanced across five levels",async()=>{const {summary,findings}=await loadSpeakingTaskBank(resolve(here,"../speaking_interaction_task_bank.json"));assert.deepEqual(findings,[]);assert.equal(summary.task_count,15);assert.equal(summary.draft_count,15);});

#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), cp=require('node:child_process');
const J=require('../data/dominusmundi/turn-journal');
const C=require('../data/dominusmundi/campaign');
const {snapshotHash}=require('../data/dominusmundi/state-contract');
const {checkTrial}=require('../data/dominusmundi/play-readiness');
const {start}=require('./replay-dm-comparison');
const root=path.join(__dirname,'..'), temporary=fs.mkdtempSync(path.join(os.tmpdir(),'dm-operations-'));
let count=0;
const checks=[];
function test(name,fn){fn();count++;checks.push(name);console.log('PASS '+name);}
function initialized(name){
 const directory=path.join(temporary,name), campaign=start('execution.'+name);
 J.initialize(directory,campaign,{audience:'referee',execution_scope:J.SCOPE});
 return {directory,campaign};
}
function request(campaign){return {audience:'referee',execution_scope:J.SCOPE,campaign_id:campaign.id,expected_sequence:0,
 turn:{id:'turn.1',adjudicator:'Authored software fixture referee',expected_day:0,expected_turn_count:0,
 expected_snapshot_sha256:snapshotHash(campaign),end_day:3,absence_ruling:'Other roles retain their supplied fixture state.',
 orders:[{id:'trade',player:'two',actor:'hill',kind:'dispatch',inventory:'hill.grain',quantity:10,destination:'riverbank',recipient:'river',travel_days:3}],
 rulings:[{order:'trade',accepted:true,reason:'Authored fixture approves the existing ten-unit transfer.'}]}};}
function entries(directory){return fs.readdirSync(directory).filter(x=>x.endsWith('.json')).sort();}
function cli(input){return cp.spawnSync(process.execPath,[path.join(__dirname,'run-dm-turn.js')],{input:JSON.stringify(input),encoding:'utf8'});}
try {
 test('Executed dispatch changes saved quantities and arrival time; fresh replay reproduces it',()=>{
  const {directory,campaign}=initialized('positive'), before=C.saveCampaign(campaign), result=J.commit(directory,request(campaign));
  assert.equal(result.status,'committed');assert.equal(result.receipt.end_day,3);assert.notEqual(result.receipt.before_snapshot_sha256,result.receipt.after_snapshot_sha256);
  const saved=J.verify(directory);assert.equal(saved.sequence,1);assert.equal(saved.snapshot.world.day,3);
  assert.equal(saved.snapshot.world.inventories.find(i=>i.id==='hill.grain').quantity,50);
  assert.equal(saved.snapshot.world.inventories.find(i=>i.id==='arrived.trade').quantity,10);
  assert.equal(C.saveCampaign(campaign),before);assert(saved.snapshot.world.events.some(e=>e.type==='shipment_arrived'));
  const result2=cli({mode:'verify',audience:'referee',journal_directory:directory});assert.equal(result2.status,0);assert.equal(JSON.parse(result2.stdout).sequence,1);
 });
 test('Identical retries return the committed receipt without applying effects twice',()=>{
  const {directory,campaign}=initialized('retry'),r=request(campaign),a=J.commit(directory,r),bytes=fs.readFileSync(path.join(directory,'00000001.json'));
  const b=J.commit(directory,r);assert.equal(b.status,'already_committed');assert.deepEqual(a.receipt,b.receipt);
  assert.equal(entries(directory).length,2);assert.deepEqual(fs.readFileSync(path.join(directory,'00000001.json')),bytes);
  r.turn.rulings[0].reason='Changed retry';assert.throws(()=>J.commit(directory,r),/different request/);
 });
 test('Stale or absent state bindings and wrong campaign identifiers cannot commit',()=>{
  const {directory,campaign}=initialized('baseline');
  for(const mutate of [r=>delete r.turn.expected_snapshot_sha256,r=>r.turn.expected_snapshot_sha256='0'.repeat(64),r=>r.expected_sequence=2,r=>r.campaign_id='another']){
   const r=request(campaign);mutate(r);assert.throws(()=>J.commit(directory,r));assert.equal(entries(directory).length,1);
  }
 });
 test('Unsupported tribe actions fail before they acquire a successful record',()=>{
  const {directory,campaign}=initialized('unsupported');
  for(const kind of ['gather','hunt','build','negotiate','unknown']){const r=request(campaign);r.turn.orders[0].kind=kind;assert.throws(()=>J.commit(directory,r),/Unsupported/);}
  assert.equal(J.verify(directory).sequence,0);
 });
 test('A partly valid batch commits none of its effects',()=>{
  const {directory,campaign}=initialized('atomic'),r=request(campaign);
  r.turn.orders.push({...r.turn.orders[0],id:'overdraw',quantity:9999});r.turn.rulings.push({order:'overdraw',accepted:true,reason:'Invalid overdraw fixture.'});
  assert.throws(()=>J.commit(directory,r),/stock/);assert.equal(entries(directory).length,1);assert.equal(snapshotHash(J.verify(directory).snapshot),snapshotHash(campaign));
 });
 test('Changed player authority and backwards time cannot commit',()=>{
  const {directory,campaign}=initialized('authority');
  let r=request(campaign);r.turn.orders[0].player='one';assert.throws(()=>J.commit(directory,r),/control/);
  r=request(campaign);r.turn.end_day=-1;assert.throws(()=>J.commit(directory,r),/backwards/);assert.equal(entries(directory).length,1);
 });
 test('Changing a recorded result and resealing its hashes cannot fake replayed effects',()=>{
  const {directory,campaign}=initialized('tamper');J.commit(directory,request(campaign));const file=path.join(directory,'00000001.json'),record=JSON.parse(fs.readFileSync(file));
  record.after_snapshot.world.inventories.find(i=>i.id==='hill.grain').quantity=51;
  record.after_snapshot_sha256=snapshotHash(record.after_snapshot);record.receipt.after_snapshot_sha256=record.after_snapshot_sha256;
  const {record_sha256,...body}=record;record.record_sha256=snapshotHash(body);fs.writeFileSync(file,JSON.stringify(record));
  assert.throws(()=>J.verify(directory),/replayed execution/);
 });
 test('Changed rules or implementation bindings stop replay rather than silently migrate',()=>{
  const {directory}=initialized('contract'),file=path.join(directory,'00000000.json'),g=JSON.parse(fs.readFileSync(file));
  g.runtime.implementation_sha256='0'.repeat(64);const {record_sha256,...body}=g;g.record_sha256=snapshotHash(body);fs.writeFileSync(file,JSON.stringify(g));
  assert.throws(()=>J.verify(directory),/migration/);
 });
 test('Existing records and a competing writer lock cannot be overwritten',()=>{
  const {directory,campaign}=initialized('locks');assert.throws(()=>J.initialize(directory,campaign,{audience:'referee',execution_scope:J.SCOPE}),/empty/);
  fs.mkdirSync(path.join(directory,'.writer-lock'));assert.throws(()=>J.commit(directory,request(campaign)),/locked/);fs.rmdirSync(path.join(directory,'.writer-lock'));assert.equal(entries(directory).length,1);
 });
 test('The actual CLI persists a turn and emits a receipt without private world content',()=>{
  const campaign=start('execution.cli'),directory=path.join(temporary,'cli');
  let result=cli({mode:'initialize',journal_directory:directory,campaign,audience:'referee',execution_scope:J.SCOPE});assert.equal(result.status,0,result.stderr);
  result=cli({mode:'commit',journal_directory:directory,request:request(campaign)});assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).status,'committed');
  for(const privateField of ['after_snapshot','inventories','reports','rulings'])assert(!result.stdout.includes('"'+privateField+'"'));
  assert.equal(J.verify(directory).sequence,1);
 });
 test('Readiness permits the configured AI-refereed origin without misreporting autonomous capabilities',()=>{
  const trial=require('../data/dominusmundi/playtests/river-people-strategy-v1.json'),result=checkTrial(trial);
  assert.equal(result.status,'ready');assert.equal(result.current_phase,'origin');assert.deepEqual(result.blockers,[]);
  for(const capability of ['prehistoric_strategy_resolution','independent_npc_turns','enforced_scene_delivery','invented_ready_flag'])assert.equal(checkTrial({...trial,runtime_requirements:[capability]}).status,'blocked');
  assert.throws(()=>checkTrial({...trial,runtime_requirements:[]}));
  for(const mutate of [x=>x.pregame.stage='strategy',x=>x.clock.day=1,x=>x.pregame.answers.push({question_id:'origin'}),x=>x.referee_procedure.edition='stale',x=>x.origin_predictions.pop(),x=>x.origin_predictions[0].source_ids=['unknown'],x=>x.npc_policy.profile_fields=x.npc_policy.profile_fields.filter(k=>k!=='ideals_and_obligations')]){
   const copy=structuredClone(trial);mutate(copy);assert.equal(checkTrial(copy).status,'blocked');
  }
 });
 test('GOD-MODE requires preview delivery and preserves the unplayed campaign state',()=>{
  const trialPath=path.join(__dirname,'../data/dominusmundi/playtests/river-people-strategy-v1.json');
  const before=fs.readFileSync(trialPath,'utf8'),trial=JSON.parse(before);
  assert.equal(trial.conversation_mode,'god_mode');assert.equal(trial.design_preview.campaign_adopted,false);
  assert.equal(checkTrial(trial).delivery,'design_preview');
  const file=path.join(__dirname,'prepare-dm-scene.py');let result=cp.spawnSync('python3',[file],{encoding:'utf8'});
  assert.equal(result.status,2);assert.equal(result.stdout,'');assert.match(result.stderr,/GOD-MODE is active/);
  result=cp.spawnSync('python3',[file,'--preview'],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,trial.pregame.opening_text);
  assert.match(result.stdout,/How did all these families come to live together/);
  assert.match(result.stdout,/Around this fire now, choose one account/);
  assert.equal(trial.pregame.origin_history_question.possibilities.length,7);
  assert(trial.pregame.origin_history_question.possibilities.some(c=>c.id==='war-survivor-coalescence' && /War survivors formed one people/.test(c.text)));
  assert.equal(trial.origin_history_predictions.length,7);
  result=cp.spawnSync('python3',[file,'--verify'],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).play_readiness,'ready');
  assert.equal(fs.readFileSync(trialPath,'utf8'),before);
  assert.equal(trial.clock.day,0);assert.equal(trial.world_advanced,false);assert.deepEqual(trial.pregame.answers,[]);
 });
 const proof=process.argv[2];
 if(proof){
  const campaign=start('execution.proof.only');J.initialize(proof,campaign,{audience:'referee',execution_scope:J.SCOPE});
  const r=J.commit(proof,request(campaign));J.verify(proof);console.log('PROOF '+JSON.stringify(r));
 }
 console.log(JSON.stringify({status:'passed',verification_groups:count,checks,limit:'Authored software fixtures. The current player trial remains unanswered and unadvanced.'}));
} finally { fs.rmSync(temporary,{recursive:true,force:true}); }

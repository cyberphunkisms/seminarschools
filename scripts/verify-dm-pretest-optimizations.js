#!/usr/bin/env node
'use strict';

const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const C=require('../data/dominusmundi/campaign'),R=require('../data/dominusmundi/review');
const {buildDMContext}=require('./lib/dm-session-context');
const {prepare}=require('./prepare-dm-review');
const {start}=require('./replay-dm-comparison');
const {snapshotHash}=require('../data/dominusmundi/state-contract');
const historical=require('../data/dominusmundi/historical-households-opening.json');
const root=path.join(__dirname,'..');let count=0;
const selection={player:'one',role_kind:'actor',role_target:'river'};
const packet=(c,snapshot=c)=>buildDMContext('resume DM*',{root,dm_input:{audience:'player',campaign_id:c.id,snapshot,...selection}});
const order=(extra={})=>({id:'policy',player:'one',actor:'river',intent:'Protect seed and give relief priority.',earliest_day:0,...extra});
const review=(c,orders)=>({audience:'referee',expected_day:c.world.day,expected_turn_count:c.turns.length,end_day:7,model:'referee_judgment',orders});
function setup(){return {
 play_agreement:{mode:'group',referee:'Fixture human referee; confirms every consequential ruling.',ai_authority:'Draft suggestions only; no accepted world effects.'},
 id:'pretest-households',opening:structuredClone(historical),rules:{id:'dm-star',version:'0.3.0'},
 kind:'A bounded test using the declared household defaults',cadence:{count:7,unit:'day'},
 roles:historical.world.actors.map(actor=>({player:'player.'+actor.id,kind:'actor',target:actor.id})),
 absence_policy:'Continue existing accepted instructions and preserve new choices for the referee.',
 resolution_conventions:'The fixture referee confirms consequences. Unspecified rates and methods stay pending.'
};}
function test(name,body){body();count++;console.log('PASS '+name);}
function cli(script,input,args=[]){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dm-pretest-'));
 try{const file=path.join(dir,'input.json');fs.writeFileSync(file,JSON.stringify(input));
  return JSON.parse(cp.execFileSync(process.execPath,[path.join(root,'scripts',script),...args,file],{cwd:root,encoding:'utf8',maxBuffer:2*1024*1024}));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}

test('Both player report routes omit internal fields, recipient lists and undelivered or unpermitted claims',()=>{
 const c=start('projection-check');
 c.world.reports.push(
  {id:'safe-note',sender:'fixture clerk',recipients:['river','hill'],event_day:0,received_day:0,claim:'A permitted claim.',confidence:'uncertain',referee_truth:'PRIVATE_CANARY',private_plan:{secret:'PLAN_CANARY'}},
  {id:'future-note',recipients:['river'],event_day:0,received_day:2,claim:'FUTURE_CANARY'},
  {id:'other-note',recipients:['hill'],event_day:0,received_day:0,claim:'OTHER_CANARY'},
  {id:'string-public',public:'false',recipients:['hill'],event_day:0,received_day:0,claim:'STRING_PUBLIC_CANARY'}
 );
 const before=C.saveCampaign(c),player=packet(c),notes=R.projectReports(c,selection);
 assert.deepEqual(player.view.reports,notes.reports);
 assert.deepEqual(player.view.reports.find(r=>r.id==='safe-note'),{id:'safe-note',sender:'fixture clerk',event_day:0,received_day:0,claim:'A permitted claim.',confidence:'uncertain'});
 for(const output of [player,notes]){
  const text=JSON.stringify(output);for(const hidden of ['PRIVATE_CANARY','PLAN_CANARY','FUTURE_CANARY','OTHER_CANARY','STRING_PUBLIC_CANARY'])assert(!text.includes(hidden));
 }
 assert.equal(C.saveCampaign(c),before);
});

test('The legacy player launcher now rejects nested claim payloads under the shared report contract',()=>{
 const c=start('nested-note');c.world.reports.push({id:'nested',recipients:['river'],event_day:0,received_day:0,claim:{text:'A claim',referee_truth:'SECRET'}});
 assert.throws(()=>packet(c),/plain text/);assert.throws(()=>R.projectReports(c,selection),/plain text/);
 c.world.reports.at(-1).claim='A plain claim';c.world.reports.at(-1).sender={private:'SECRET'};
 assert.throws(()=>packet(c),/plain text/);assert.throws(()=>R.projectReports(c,selection),/plain text/);
});

test('Serialized saves and object snapshots resume to identical role output through the packaged launcher',()=>{
 const c=start('serialized-resume'),serialized=C.saveCampaign(c);
 assert.deepEqual(packet(c,serialized),packet(c,c));
 const input={audience:'player',campaign_id:c.id,snapshot:serialized,...selection};
 const output=cli('build-ai-access-pack.js',input,['--query','resume DM*','--dm-input']);
 assert.deepEqual(output,packet(c,c));assert.equal(C.saveCampaign(c),serialized);
});

test('Setup checking reports all missing campaign choices in one response without filling them',()=>{
 const input={mode:'check_setup',audience:'referee',setup:{}},before=JSON.stringify(input),result=prepare(input);
 assert.equal(result.status,'setup_needs_input');
 assert.deepEqual(new Set(result.issues.map(x=>x.field)),new Set(['id','kind','absence_policy','resolution_conventions','play_agreement','opening','cadence','roles']));
 assert.equal(result.human_confirmation_required,true);assert.equal(result.world_mutated,false);assert.equal(result.snapshot_returned,false);
 assert.equal(JSON.stringify(input),before);
});

test('A complete historical setup retains unknown parameters and leaves its world unchanged',()=>{
 const input=setup(),before=JSON.stringify(input),result=C.checkSetup(input);
 assert.equal(result.status,'setup_fields_complete');assert.equal(result.issues.length,0);
 assert(result.declared_unknowns.some(x=>x.name==='Daily grain requirement'&&x.value===null));
 assert(result.declared_unknowns.some(x=>x.name==='Task work rate'&&x.value===null));
 assert.equal(JSON.stringify(input),before);
 const invalid=setup();invalid.roles[0].target='missing-actor';
 const diagnosis=C.checkSetup(invalid);assert.equal(diagnosis.status,'setup_needs_input');assert(diagnosis.issues.some(x=>/Role must reference/.test(x.message)));
});

test('The setup CLI uses the referee audience and the current rules edition',()=>{
 const input={mode:'check_setup',audience:'referee',setup:setup()};input.setup.rules={id:'ignored-user-edition',version:'old'};
 const output=cli('prepare-dm-review.js',input);assert.equal(output.status,'setup_fields_complete');
 assert.deepEqual(output,prepare(input));
 assert.throws(()=>prepare({...input,audience:'player'}),/referee audience/);
 assert.throws(()=>prepare({...input,setup:[]}),/Setup must be a record/);
});

test('An intelligible policy can enter joint review with its means explicitly unresolved',()=>{
 const c=start('unresolved-means');
 const orders=[order({resources:[{inventory:'river.grain',quantity:80}]}),order({id:'army',method:'Use the established store.',resources:[{inventory:'river.grain',quantity:50}]})];
 const request=review(c,orders),source=JSON.stringify(request),before=C.saveCampaign(c),result=R.reviewInterval(c,request);
 assert.equal(result.orders.find(x=>x.id==='policy').method,null);assert.equal(result.orders.find(x=>x.id==='policy').method_state,'unknown');
 assert(result.issues.some(x=>x.order==='policy'&&x.kind==='unknown_method'));assert.equal(result.resource_review[0].possible_contention,true);
 assert.equal(result.world_mutated,false);assert.deepEqual(result.accepted_world_effects,[]);
 assert.equal(JSON.stringify(request),source);assert.equal(C.saveCampaign(c),before);
});

test('Unknown means remain pending while invalid or contradictory method data fail without effects',()=>{
 const c=start('method-types'),before=C.saveCampaign(c);
 for(const method of [null,'   '])assert.equal(R.reviewInterval(c,review(c,[order({method})])).orders[0].method_state,'unknown');
 assert.throws(()=>R.reviewInterval(c,review(c,[order({method:{claim:'a method'}})])),/Order method/);
 assert.throws(()=>R.reviewInterval(c,review(c,[order({method:null,method_state:'known'})])),/cannot be declared known/);
 assert.throws(()=>R.reviewInterval(c,review(c,[order({method:'Use the store.',method_state:'unknown'})])),/conflicts/);
 assert.equal(C.saveCampaign(c),before);
});

test('A review freezes one source copy while preserving snapshot guards and an independent referee snapshot',()=>{
 const c=start('one-freeze'),request=review(c,[order({method:'Use the established store.'})]);
 const before=C.saveCampaign(c),expected=snapshotHash(c),save=C.saveCampaign,resume=C.resumeCampaign;let saves=0,resumes=0,result;
 try{
  C.saveCampaign=(...args)=>{saves++;return save(...args);};C.resumeCampaign=(...args)=>{resumes++;return resume(...args);};
  result=R.reviewInterval(c,request);
 }finally{C.saveCampaign=save;C.resumeCampaign=resume;}
 assert.equal(saves,1);assert.equal(resumes,1);assert.equal(result.baseline.snapshot_sha256,expected);
 result.referee_snapshot.world.inventories[0].quantity=0;assert.equal(C.saveCampaign(c),before);
 c.world.reports.push({id:'new-same-day',recipients:['river'],event_day:0,received_day:0,claim:'A later accepted report.'});
 assert.throws(()=>R.reviewInterval(c,{...request,expected_snapshot_sha256:expected}),/snapshot/);
});

console.log('PASS '+count+' pretest optimization verification groups');

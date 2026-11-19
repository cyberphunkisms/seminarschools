#!/usr/bin/env node
'use strict';

const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const C=require('../data/dominusmundi/campaign'),R=require('../data/dominusmundi/review');
const {snapshotHash}=require('../data/dominusmundi/state-contract');
const E=require('../dominusmundi/mindmap/assets/campaign-engine');
const {start,orders}=require('./replay-dm-comparison');
const {buildDMContext}=require('./lib/dm-session-context');
const root=path.join(__dirname,'..');let count=0;
function test(name,body){body();count++;console.log('PASS '+name);}
const select={player:'one',role_kind:'actor',role_target:'river'};
const review=c=>({audience:'referee',expected_day:c.world.day,expected_turn_count:c.turns.length,end_day:7,model:'institutional_procedures',orders:orders(0)});
const draft=(id='report.new')=>({id,sender:'clerk',recipients:['river'],text:'A report requiring review.',event_day:0,delivery_day:2,confidence:'uncertain',referee_truth:'HIDDEN REFEREE DATA'});
const batch=(c,drafts=[draft()],id='draft.batch')=>R.prepareDraftReports(c,{audience:'referee',id,drafts});
const approval=(b,decisions=b.drafts.map(d=>({id:d.id,decision:'accept',reason:'Fixture referee confirms the report and dates.'})))=>({audience:'referee',id:'decision.1',adjudicator:'Fixture referee',expected_snapshot_sha256:b.baseline.snapshot_sha256,decisions});

test('The frozen handoff shows post-dispatch stock and a single recorded cargo',()=>{
  const c=start('boundary'),before=snapshotHash(c);
  assert.throws(()=>R.reviewInterval(c,{...review(c),recorded_shipments:['trade']}),/must exist/);
  c.world.shipments.push({id:'phantom',state:'in_transit',commodity:'grain',quantity:10,departed:0,due:3,transit_inventory:'missing'});
  assert.throws(()=>R.freezeBaseline(c),/physical inventory/);c.world.shipments.pop();
  E.dispatch(c.world,{id:'trade',inventory:'hill.grain',actor:'hill',quantity:10,destination:'riverbank',recipient:'river',travel_days:3});
  const saved=C.saveCampaign(c),packet=R.reviewInterval(c,{...review(c),recorded_shipments:['trade']});
  assert.notEqual(packet.baseline.snapshot_sha256,before);assert.equal(packet.day,0);assert.equal(packet.baseline.accepted_turn_count,0);
  assert.equal(packet.baseline.recorded_shipments.length,1);assert.equal(packet.baseline.recorded_shipments[0].state,'in_transit');
  assert.equal(packet.referee_snapshot.world.inventories.find(i=>i.id==='hill.grain').quantity,50);
  assert.equal(packet.referee_snapshot.world.inventories.find(i=>i.id==='transit.trade').quantity,10);
  assert.equal(E.totals(packet.referee_snapshot.world).grain,160);
  packet.referee_snapshot.world.inventories[0].quantity=999;assert.equal(C.saveCampaign(c),saved);
  E.loseShipment(c.world,'trade',2,'Supplied test loss');
  const later=R.freezeBaseline(c).baseline.recorded_shipments[0];assert.equal(later.dispatched_quantity,10);assert.equal(later.remaining_quantity,8);
});
test('Same-day changes invalidate a review and an anchored structured turn',()=>{
  const c=start('same.clock'),expected=R.freezeBaseline(c).baseline.snapshot_sha256;
  E.reserve(c.world,{id:'seed',inventory:'river.grain',actor:'river',quantity:30});
  const saved=C.saveCampaign(c);assert.equal(c.world.day,0);assert.equal(c.turns.length,0);
  assert.throws(()=>R.reviewInterval(c,{...review(c),expected_snapshot_sha256:expected}),/snapshot changed/);
  assert.throws(()=>C.applyTurn(c,{id:'stale',adjudicator:'Fixture referee',expected_day:0,expected_turn_count:0,expected_snapshot_sha256:expected,end_day:1,orders:[],rulings:[]}),/snapshot changed/);
  assert.equal(C.saveCampaign(c),saved);
  const fresh=C.applyTurn(c,{id:'fresh',adjudicator:'Fixture referee',expected_day:0,expected_turn_count:0,expected_snapshot_sha256:snapshotHash(c),end_day:3,
    absence_ruling:'Continue the received River seed reservation.',orders:[{id:'trade',player:'two',actor:'hill',kind:'dispatch',inventory:'hill.grain',quantity:10,destination:'riverbank',recipient:'river',travel_days:3}],
    rulings:[{order:'trade',accepted:true,reason:'Fixture referee accepts the trade.'}]});
  assert.equal(fresh.world.day,3);assert.equal(fresh.world.inventories.find(i=>i.id==='arrived.trade').quantity,10);assert.equal(C.saveCampaign(c),saved);
});
test('Harmless JSON object-key order preserves the same snapshot anchor',()=>{
  const c=start(),reordered=Object.fromEntries(Object.entries(c).reverse());
  reordered.world=Object.fromEntries(Object.entries(c.world).reverse());
  assert.equal(snapshotHash(c),snapshotHash(reordered));
  assert.equal(R.reviewInterval(c,{...review(c),expected_snapshot_sha256:snapshotHash(reordered)}).baseline.snapshot_sha256,snapshotHash(c));
});
test('Legacy text and delivery fields normalize without changing claims or state',()=>{
  const c=start(),source=draft(),before=C.saveCampaign(c),b=batch(c,[source]);
  assert.equal(b.drafts[0].claim,source.text);assert.deepEqual(b.drafts[0].timing,{state:'known',event_day:0,received_day:2});
  assert.deepEqual(b.drafts[0].original,source);assert.equal(b.drafts[0].status,'proposed');
  b.drafts[0].original.text='Altered copy';assert.equal(source.text,'A report requiring review.');assert.equal(C.saveCampaign(c),before);
});
test('Symbolic and unknown times remain unresolved and zero stays a valid date',()=>{
  const c=start();
  for(const [event,received] of [['p','p + 1'],[null,1],['0','1']]){
    const b=batch(c,[{...draft(),event_day:event,delivery_day:received}]);assert.equal(b.drafts[0].timing.state,'unresolved');
    assert.equal(b.drafts[0].timing.event_reference,event);
  }
  const b=batch(c,[{...draft(),event_day:0,delivery_day:0}]);assert.deepEqual(b.drafts[0].timing,{state:'known',event_day:0,received_day:0});
});
test('Contradictory fields, dates and audiences fail before a batch can be accepted',()=>{
  const c=start(),before=C.saveCampaign(c);
  for(const source of [{...draft(),claim:'Different claim'},{...draft(),received_day:3},{...draft(),event_day:-1},
    {...draft(),event_day:3,delivery_day:2},{...draft(),delivery_day:Infinity},{...draft(),public:'yes'},
    {...draft(),public:true},{...draft(),recipients:['missing']},{...draft(),recipients:['river','river']}])assert.throws(()=>batch(c,[source]));
  assert.throws(()=>batch(c,[draft(),draft()]),/distinct/);assert.throws(()=>batch(c,[{...draft('river.stale')}]),/Existing reports/);
  assert.equal(C.saveCampaign(c),before);
});
test('Every draft needs an explicit referee decision against the exact baseline',()=>{
  const c=start(),b=batch(c),a=approval(b),before=C.saveCampaign(c);
  for(const change of [{audience:'player'},{adjudicator:''},{expected_snapshot_sha256:undefined},{decisions:[]}])assert.throws(()=>R.acceptDraftReports(c,b,{...a,...change}));
  assert.equal(C.saveCampaign(c),before);
});
test('Non-JSON metadata cannot silently change when hashing or saving a draft',()=>{
  const c=start(),before=C.saveCampaign(c),cyclic={};cyclic.self=cyclic;
  for(const extra of [undefined,NaN,Infinity,()=>true,new Date(),cyclic])assert.throws(()=>batch(c,[{...draft(),extra}]),/plain JSON/);
  const array=[];array.hidden='Unsupported array metadata';assert.throws(()=>batch(c,[{...draft(),extra:array}]),/plain JSON/);
  const accessor={...draft()};Object.defineProperty(accessor,'extra',{enumerable:true,get(){throw new Error('Getter should not run.');}});
  assert.throws(()=>batch(c,[accessor]),/plain JSON/);assert.equal(C.saveCampaign(c),before);
});
test('Accepted notes wait for delivery and exclude referee-only data in both role views',()=>{
  const c=start('delivery'),b=batch(c),a=approval(b);a.decisions[0].reason='HIDDEN ACCEPTANCE REASON';
  const before=C.saveCampaign(c),accepted=R.acceptDraftReports(c,b,a);assert.equal(C.saveCampaign(c),before);
  assert(!R.projectReports(accepted.campaign,select).reports.some(x=>x.id==='report.new'));
  assert.equal(accepted.campaign.world.inventories[0].quantity,c.world.inventories[0].quantity);
  assert.deepEqual(accepted.campaign.world.events,c.world.events);
  E.advance(accepted.campaign.world,2);
  const view=R.projectReports(accepted.campaign,select);assert(view.reports.some(x=>x.id==='report.new'&&x.confidence==='uncertain'));
  const legacy=buildDMContext('Resume Dominium Mundi',{root,dm_input:{audience:'player',campaign_id:c.id,snapshot:accepted.campaign,...select}});
  for(const output of [view,legacy])for(const secret of ['HIDDEN REFEREE DATA','HIDDEN ACCEPTANCE REASON','report_imports','original'])assert(!JSON.stringify(output).includes(secret),secret);
  assert(!R.projectReports(accepted.campaign,{player:'two',role_kind:'actor',role_target:'hill'}).reports.some(x=>x.id==='report.new'));
});
test('Conditional drafts need observed conditions and resolved dates or remain deferred',()=>{
  const c=start(),b=batch(c,[{...draft(),event_day:'p',delivery_day:'p + 1',condition:'A presenter reaches the officer.'}]),a=approval(b);
  assert.throws(()=>R.acceptDraftReports(c,b,a),/conditional event/);
  a.decisions[0].condition_satisfied=true;assert.throws(()=>R.acceptDraftReports(c,b,a),/Resolve the report dates/);
  const held=R.acceptDraftReports(c,b,{...a,decisions:[{id:'report.new',decision:'defer',reason:'Presentation time is not established.'}]});
  assert(!held.campaign.world.reports.some(x=>x.id==='report.new'));
  const resumed=C.resumeCampaign(C.saveCampaign(held.campaign),c.id);assert.equal(resumed.report_imports[0].batch.drafts[0].timing.event_reference,'p');
  a.decisions[0].timing={event_day:0,received_day:1};assert.equal(R.acceptDraftReports(c,b,a).result.accepted.length,1);
  const future=batch(c,[{...draft(),event_day:3,delivery_day:4}]);assert.throws(()=>R.acceptDraftReports(c,future,approval(future)),/future event/);
});
test('A changed draft or same-clock campaign cannot reuse an old approval',()=>{
  const c=start(),b=batch(c),a=approval(b),changed=structuredClone(b);changed.drafts[0].claim='Changed after review';
  assert.throws(()=>R.acceptDraftReports(c,changed,a),/batch changed/);
  assert.throws(()=>R.acceptDraftReports(c,b,{...a,decisions:[{...a.decisions[0],recipients:['hill']}]}),/Revise the draft/);
  E.reserve(c.world,{id:'new.commitment',inventory:'river.grain',actor:'river',quantity:1});
  assert.throws(()=>R.acceptDraftReports(c,b,a),/snapshot changed/);
});
test('One invalid acceptance leaves the whole source campaign unchanged',()=>{
  const c=start(),b=batch(c,[draft('first'),{...draft('second'),event_day:'p',delivery_day:'p+1'}]),before=C.saveCampaign(c);
  assert.throws(()=>R.acceptDraftReports(c,b,approval(b)),/conditional event/);assert.equal(C.saveCampaign(c),before);
  assert.equal(c.report_imports,undefined);assert(!c.world.reports.some(x=>x.id==='first'));
});
test('Decision retries stay idempotent after save and resume while conflicting retries fail',()=>{
  const c=start(),b=batch(c),a=approval(b),first=R.acceptDraftReports(c,b,a);
  const resumed=C.resumeCampaign(C.saveCampaign(first.campaign),c.id);E.advance(resumed.world,2);const before=C.saveCampaign(resumed);
  const retry=R.acceptDraftReports(resumed,b,a);assert(retry.result.replayed);assert.equal(C.saveCampaign(retry.campaign),before);
  assert.equal(retry.campaign.world.reports.filter(x=>x.id==='report.new').length,1);assert.equal(retry.campaign.report_imports.length,1);
  const conflict=structuredClone(a);conflict.decisions[0].reason='A different decision';assert.throws(()=>R.acceptDraftReports(resumed,b,conflict),/different request/);
  assert.throws(()=>batch(resumed),/Existing reports/);
});
test('Public delivery requires an explicit public audience',()=>{
  const c=start(),b=batch(c,[{id:'public.notice',sender:'messenger',public:true,claim:'A public claim.',timing:{state:'known',event_day:0,received_day:0}}]);
  const accepted=R.acceptDraftReports(c,b,approval(b)).campaign;
  for(const selection of [select,{player:'two',role_kind:'actor',role_target:'hill'}])assert(R.projectReports(accepted,selection).reports.some(x=>x.id==='public.notice'));
});
test('Unresolved raw notes cannot be silently inserted into delivered-report storage',()=>{
  const c=start();c.world.reports.push(draft());assert.throws(()=>R.projectReports(c,select),/Keep unresolved notes/);
  const other=start();other.world.reports.push({...draft(),recipients:'river'});assert.throws(()=>R.projectReports(other,select),/explicit array/);
});
test('The recorded fresh-AI conditional note stages without inventing a presentation date',()=>{
  const record=require('../data/dominusmundi/rehearsal-2026-11-05.json');
  const c=JSON.parse(record.inputs.referee_resume.raw_utf8).snapshot;
  const source=JSON.parse(record.responses.referee_resume.raw_utf8).proposed_private_notes[1];
  const b=batch(c,[source],'actual.ai.note');assert.equal(b.drafts[0].claim,source.text);assert.equal(b.drafts[0].timing.state,'unresolved');
  assert.equal(b.drafts[0].timing.event_reference,source.event_day);
  assert.throws(()=>R.acceptDraftReports(c,b,approval(b)),/conditional event/);
  const result=R.acceptDraftReports(c,b,approval(b,[{id:source.id,decision:'defer',reason:'The encounter date is unconfirmed.'}]));
  assert.deepEqual(result.campaign.world.reports,c.world.reports);assert.deepEqual(E.totals(result.campaign.world),E.totals(c.world));
});
test('CLI prepares and accepts one batch and refuses player-facing import output',()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'dm-note-contract-'));
  function cli(input){const file=path.join(folder,'input.json');fs.writeFileSync(file,JSON.stringify(input));return cp.spawnSync(process.execPath,[path.join(__dirname,'prepare-dm-review.js'),file],{encoding:'utf8'});}
  try{
    const c=start('cli.notes'),base={audience:'referee',campaign_id:c.id,snapshot:c};
    const prepared=cli({...base,mode:'prepare_drafts',draft_request:{audience:'referee',id:'cli.batch',drafts:[draft()]}});assert.equal(prepared.status,0,prepared.stderr);
    const b=JSON.parse(prepared.stdout),accepted=cli({...base,mode:'accept_drafts',batch:b,approval:approval(b)});assert.equal(accepted.status,0,accepted.stderr);
    assert.equal(JSON.parse(accepted.stdout).snapshot.world.reports.filter(x=>x.id==='report.new').length,1);
    const wrong=cli({...base,audience:'player',mode:'accept_drafts',batch:b,approval:approval(b)});assert.equal(wrong.status,1);assert.equal(wrong.stdout,'');
  }finally{fs.rmSync(folder,{recursive:true,force:true});}
});
console.log(`${count} DM report-contract verification groups passed.`);

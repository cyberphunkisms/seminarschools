#!/usr/bin/env node
'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const cp=require('node:child_process');
const {start,orders,run}=require('./replay-dm-comparison');
const Campaign=require('../data/dominusmundi/campaign');
const Review=require('../data/dominusmundi/review');
const comparison=require('../data/dominusmundi/design-comparison.json');
let count=0;
function test(name,body){body();count++;console.log('PASS '+name);}
const packet=(campaign,changes={})=>({audience:'referee',expected_day:0,expected_turn_count:0,end_day:7,
  model:'institutional_procedures',orders:orders(0),...changes});

test('Arbitrary intentions remain proposals without changing the campaign',()=>{
  const c=start(),before=Campaign.saveCampaign(c);
  const request=packet(c,{orders:[{id:'diplomacy',player:'one',actor:'river',intent:'Create a regional grain treaty',method:'Send an envoy to seek terms',earliest_day:0,resources:[]}]});
  const p=Review.reviewInterval(c,request);
  assert.equal(p.orders[0].intent,request.orders[0].intent);
  assert.equal(p.status,'referee_review_required');assert.deepEqual(p.accepted_world_effects,[]);
  assert.equal(Campaign.saveCampaign(c),before);
});
test('Competing requests are visible without allocating by arrival order',()=>{
  const c=start(),request=packet(c),first=Review.reviewInterval(c,request);
  const row=first.resource_review.find(x=>x.inventory==='river.grain');
  assert.equal(row.requested,130);assert.equal(row.available_at_opening,100);assert(row.possible_contention);
  assert.deepEqual(Review.reviewInterval(c,{...request,orders:[...request.orders].reverse()}),first);
  assert.equal(c.world.reservations.length,0);
});
test('Player control is enforced while attempted deception remains reviewable',()=>{
  const c=start(),request=packet(c,{orders:[{id:'attempt',player:'two',actor:'hill',intent:'Obtain River grain',method:'Try to deceive the storekeeper',earliest_day:0,resources:[{inventory:'river.grain',quantity:5}]}]});
  assert(Review.reviewInterval(c,request).issues.some(x=>x.kind==='custody_or_claim'));
  request.orders[0].actor='river';assert.throws(()=>Review.reviewInterval(c,request),/does not control/);
});
test('Unknown requirements and unverified resources remain distinct from zero',()=>{
  const c=start(),request=packet(c,{orders:[{id:'search',player:'one',actor:'river',intent:'Seek new supply',method:'Survey a possible store',earliest_day:0,resources:[{inventory:'unseen',quantity:null,value_state:'unknown'},{inventory:'unverified',quantity:2}]}]});
  const p=Review.reviewInterval(c,request);
  assert.deepEqual(p.issues.map(x=>x.kind),['unknown_quantity','unverified_resource']);
  assert.deepEqual(p.resource_review,[]);assert.equal(p.orders[0].resources[0].quantity,null);
});
test('Negative and excessive-precision declared amounts cannot enter a review total',()=>{
  const c=start(),request=packet(c);request.orders[0].resources[0].quantity=-1;
  assert.throws(()=>Review.reviewInterval(c,request));
  request.orders[0].resources[0].quantity=0.0001;assert.throws(()=>Review.reviewInterval(c,request));
});
test('Circular promises and external dependencies require review without execution',()=>{
  const c=start(),request=packet(c);request.orders[0].depends_on=['river.relief'];request.orders[1].depends_on=['river.seed','later.harvest'];
  const p=Review.reviewInterval(c,request);assert.equal(p.dependency_cycles.length,1);
  assert.deepEqual(p.external_dependencies,[{order:'river.relief',dependency:'later.harvest'}]);
  assert.equal(c.world.events.length,0);
});
test('A future action is carried beyond the current interval',()=>{
  const c=start(),request=packet(c);request.orders[0].earliest_day=10;
  assert(Review.reviewInterval(c,request).issues.some(x=>x.kind==='future_action'));
});
test('Stale snapshots, unknown models and wrong review audiences cannot silently proceed',()=>{
  const c=start();
  for(const change of [{expected_day:1},{expected_turn_count:1},{model:'adopted'},{audience:'player'}])
    assert.throws(()=>Review.reviewInterval(c,packet(c,change)));
});
test('Office control follows the current holder without returning private role metadata',()=>{
  const c=start();c.roles.push({player:'three',kind:'office',target:'custody',private_note:'REFEREE ONLY'});
  const request=packet(c,{orders:[{id:'verify',player:'three',actor:'clerk',intent:'Verify a receipt',method:'Use the custody mandate',earliest_day:0}]});
  assert.equal(Review.reviewInterval(c,request).orders[0].actor,'clerk');
  const view=Review.projectReports(c,{player:'three',role_kind:'office',role_target:'custody'});
  assert.deepEqual(view.role,{player:'three',kind:'office',target:'custody'});
  assert(!JSON.stringify(view).includes('REFEREE ONLY'));
});
test('Delivered claims exclude private, future, recipient and world-truth metadata',()=>{
  const c=start();c.world.reports.push(
    {id:'visible',public:true,recipients:['hill'],sender:'messenger',event_day:0,received_day:0,claim:'PUBLIC CLAIM',referee_truth:'SECRET TRUTH',bcc:['clerk']},
    {id:'later',recipients:['river'],event_day:0,received_day:9,claim:'FUTURE SECRET'},
    {id:'rival',recipients:['hill'],event_day:0,received_day:0,claim:'RIVAL SECRET'},
    {id:'truthy',public:'yes',recipients:[],event_day:0,received_day:0,claim:'INVALID PUBLIC FLAG'});
  const before=Campaign.saveCampaign(c),view=Review.projectReports(c,{player:'one',role_kind:'actor',role_target:'river'}),serialized=JSON.stringify(view);
  assert(view.reports.some(x=>x.id==='visible'));
  for(const value of ['SECRET TRUTH','FUTURE SECRET','RIVAL SECRET','INVALID PUBLIC FLAG','bcc','recipients','inventories','hill.intelligence'])assert(!serialized.includes(value),value);
  assert(view.reports[0].claim.includes('80 tonnes'));assert(!serialized.includes('100'));
  assert.equal(Campaign.saveCampaign(c),before);
});
test('Nested objects cannot smuggle referee fields inside a projected text field',()=>{
  const c=start();c.world.reports[0].claim={visible:'text',referee_secret:'hidden'};
  assert.throws(()=>Review.projectReports(c,{player:'one',role_kind:'actor',role_target:'river'}),/plain text/);
});
test('Another player cannot select a role assigned elsewhere',()=>{
  assert.throws(()=>Review.projectReports(start(),{player:'two',role_kind:'actor',role_target:'river'}),/does not control/);
});
test('CLI preserves campaign identity and leaves the supplied snapshot intact',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dm-review-'));
  try{
    const c=start(),snapshot=Campaign.saveCampaign(c),input={campaign_id:c.id,snapshot,review:packet(c)};
    const name=path.join(temp,'request.json');fs.writeFileSync(name,JSON.stringify(input));
    const output=cp.execFileSync(process.execPath,[path.join(__dirname,'prepare-dm-review.js'),name],{encoding:'utf8'});
    assert.equal(JSON.parse(output).campaign_id,c.id);assert.equal(input.snapshot,snapshot);
    input.campaign_id='other';fs.writeFileSync(name,JSON.stringify(input));
    const failed=cp.spawnSync(process.execPath,[path.join(__dirname,'prepare-dm-review.js'),name],{encoding:'utf8'});
    assert.equal(failed.status,1);assert.equal(failed.stdout,'');assert(failed.stderr.includes('different campaign'));
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test('Six connected reference intervals reconcile and retain the same bounded outcomes',()=>{
  const results=run();assert.equal(results.runs.length,3);assert.equal(results.total_replayed_intervals,6);
  for(const result of results.runs){
    for(const turn of result.turns){assert(turn.conservation.every(x=>x.balanced));assert(turn.save_resume_equal);}
    const final=result.final_snapshot.world;
    assert.equal(final.day,14);assert.equal(final.inventories.find(x=>x.id==='arrived.deposit').quantity,4);
    assert.equal(final.inventories.find(x=>x.id==='arrived.resupply').quantity,10);
    assert.equal(result.turns[1].continuing_work.remaining_person_days,10);
    const claims=JSON.stringify(result.turns[1].river_delivered_reports);
    assert(!claims.includes('hill.claim'));assert(!claims.includes('clerk.suspicion'));
  }
  assert.equal(results.selected_general_approach,null);assert.equal(results.human_trial,false);assert.equal(results.independent_ai_rehearsal,false);
});
test('The researched opening runs with its play defaults and source uncertainties retained',()=>{
  const opening=require('../data/dominusmundi/historical-households-opening.json');
  const c=Campaign.startCampaign({id:'households',opening,rules:{id:'dm-star',version:'0.3.0'},kind:'Sourced household frame with invented starting values',
    cadence:{count:7,unit:'day'},roles:opening.world.actors.map((actor,i)=>({player:'player'+(i+1),kind:'actor',target:actor.id}))});
  assert.equal(c.world.opening_totals.grain,280);
  assert(c.opening.provenance.sources.every(x=>x.scope&&x.uncertainty));
  assert.equal(c.world.commodities.length,1);assert.equal(c.world.commodities[0].unit,'kg');
  assert.deepEqual(Campaign.resumeCampaign(Campaign.saveCampaign(c),c.id),c);
});
test('Ouroborosanalyses presents the same survivors in academic and layman order',()=>{
  const oa=comparison.ouroborosanalyses;
  assert.deepEqual(oa.academic_residue.map(x=>[x.id,x.classification]),oa.tldr_layman_residue.map(x=>[x.id,x.classification]));
  assert(oa.academic_residue.every(x=>['UNRESOLVABLE','PARTIALLY UNRESOLVED','NOT ADEQUATELY RESOLVED'].includes(x.classification)));
});
console.log(`${count} DM comparison verification groups passed.`);

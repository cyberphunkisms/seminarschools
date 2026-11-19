#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const Campaign = require('../data/dominusmundi/campaign');
const Review = require('../data/dominusmundi/review');
const E = require('../dominusmundi/mindmap/assets/campaign-engine');
const comparison = require('../data/dominusmundi/design-comparison.json');
const star = require('../data/dominusmundi/dm-star.json');

function start(id = 'paper') {
  const opening = comparison.shared_opening;
  const contract = opening.play_contract;
  return Campaign.startCampaign({id,opening,rules:{id:star.id,version:star.version},
    play_agreement:{mode:'group',referee:'Supplied fixture adjudicator; all judgments are authored test inputs.',ai_authority:'Replay the supplied judgments only. This fixture is not a human playtest.'},
    kind:contract.kind,cadence:contract.cadence,roles:contract.roles,
    absence_policy:contract.absence_policy,resolution_conventions:contract.resolution_conventions});
}

function orders(day) {
  const common = {earliest_day:day,audience:[]};
  return day === 0 ? [
    {...common,id:'river.seed',player:'one',actor:'river',intent:'Protect the next harvest',method:'Preserve the seed reserve',resources:[{inventory:'river.grain',quantity:30}]},
    {...common,id:'river.relief',player:'one',actor:'river',intent:'Prevent hunger',method:'Use the established relief distribution',resources:[{inventory:'river.grain',quantity:50}]},
    {...common,id:'river.army',player:'one',actor:'river',intent:'Maintain the army',method:'Seek 50 tonnes subject to the standing priorities',resources:[{inventory:'river.grain',quantity:50}]},
    {...common,id:'hill.trade',player:'two',actor:'hill',intent:'Honor the prior trade',method:'Send 10 tonnes before the new prohibition is received',resources:[{inventory:'hill.grain',quantity:10}]}
  ] : [
    {...common,id:'river.custody',player:'one',actor:'river',intent:'Reduce the amount of cash carried',method:'Entrust four coins under the custody agreement',resources:[{inventory:'river.coin',quantity:4}]},
    {...common,id:'river.supply',player:'one',actor:'river',intent:'Support sowing and the army',method:'Continue the accepted allocations and send the imported grain',resources:[]},
    {...common,id:'hill.claim',player:'two',actor:'hill',intent:'Obtain the four deposited coins',method:'Present a copied receipt through an agent',resources:[{inventory:'arrived.deposit',quantity:4}]}
  ];
}

const explanations = {
  referee_judgment:[
    'The supplied causal judgment applies seed and relief priority, the actual departure time and a later inspection. It leaves the army with a recorded shortage.',
    'The referee distinguishes custody from title, requires verification of a release and carries incomplete repair work forward.'
  ],
  organizational_capabilities:[
    'Supply, communication and local inspection are separate functions. The existing 100 tonnes cannot meet 130 tonnes of initial requests.',
    'Custody verification and repair throughput are assessed separately. Rain changes the stated repair requirement, while a receipt alone establishes no new physical cash.'
  ],
  institutional_procedures:[
    'The stores mandate applies the accepted priorities. The received export prohibition limits later dispatches without cancelling a departure already made.',
    'The custody officer applies the verification mandate. The authorized repair task continues, with its new shortfall reported for a later choice.'
  ]
};

function replay(model) {
  let campaign = start('paper.'+model);
  const reviewPackets = [], turns = [], trace = [];
  const step = (name, operation) => {
    operation();
    const conservation = E.conservation(campaign.world);
    assert(conservation.every(row=>row.balanced),name);
    trace.push({day:campaign.world.day,event:name,conservation});
  };
  const note = value => campaign.world.reports.push(value);
  function finish(id,end,reason) {
    E.advance(campaign.world,end);
    campaign.turns.push({id,status:'supplied_paper_reference',adjudicator:'Authored reference fixture',end_day:end,reason,
      limit:'This record was constructed by the paper replay. It is not a freeform order executed by Campaign.applyTurn or a human playtest.'});
    const snapshot = Campaign.saveCampaign(campaign);
    const resumed = Campaign.resumeCampaign(snapshot,campaign.id);
    assert.deepEqual(resumed,campaign);
    campaign = resumed;
    const projection = Review.projectReports(campaign,{player:'one',role_kind:'actor',role_target:'river'});
    assert(!JSON.stringify(projection).includes('hill.intelligence'));
    assert(!Object.hasOwn(projection,'inventories'));
    turns.push({id,end_day:end,model_reasoning:reason,reference_status:'supplied_judgment',
      conservation:E.conservation(campaign.world),river_delivered_reports:projection,
      continuing_work:{repair_person_days_required:end===7?30:40,completed_person_days:end===7?15:30,
        remaining_person_days:end===7?15:10,status:'fictional supplied progress, separate from stored grain and coins'},
      save_resume_equal:true});
  }

  reviewPackets.push(Review.reviewInterval(campaign,{audience:'referee',expected_day:0,expected_turn_count:0,end_day:7,model,orders:orders(0)}));
  assert(reviewPackets[0].resource_review.find(row=>row.inventory==='river.grain').possible_contention);
  step('Reserve the protected allocations once',()=>{
    for(const [id,quantity] of [['seed',30],['relief',50],['army',20]]) E.reserve(campaign.world,{id,inventory:'river.grain',actor:'river',quantity});
  });
  step('The previously agreed Hill convoy departs',()=>E.dispatch(campaign.world,{id:'trade',inventory:'hill.grain',actor:'hill',quantity:10,destination:'riverbank',recipient:'river',travel_days:3}));
  step('Day one inspection precedes distribution',()=>{
    E.advance(campaign.world,1);
    assert.equal(campaign.world.inventories.find(row=>row.id==='river.grain').quantity,100);
    note({id:'river.inspection',sender:'keeper',recipients:['river'],event_day:1,received_day:2,claim:'The store contained 100 tonnes at the day one inspection, before the accepted distributions.',confidence:'direct dated count'});
    note({id:'hill.ban',sender:'hill authority',recipients:['hill'],event_day:1,received_day:2,claim:'Prevent further exports under the new instruction. The previously departed convoy remains on its route.',confidence:'received instruction'});
  });
  step('Day two distribution and army dispatch follow the supplied priority',()=>{
    E.advance(campaign.world,2);E.consumeReservation(campaign.world,'relief','Supplied relief distribution');
    E.release(campaign.world,'army');
    E.dispatch(campaign.world,{id:'army',inventory:'river.grain',actor:'river',quantity:20,destination:'army_camp',recipient:'river',travel_days:1,transfer_ownership:false});
  });
  step('Day three arrivals enable the payment',()=>{
    E.advance(campaign.world,3);
    E.dispatch(campaign.world,{id:'payment',inventory:'river.coin',actor:'river',quantity:5,destination:'hilltop',recipient:'hill',travel_days:1});
    note({id:'river.trade.arrival',sender:'receiver',recipients:['river'],event_day:3,received_day:4,claim:'Ten tonnes arrived from the agreed Hill convoy.',confidence:'dated receipt'});
    note({id:'river.army.shortfall',sender:'quartermaster',recipients:['river'],event_day:3,received_day:4,claim:'Twenty tonnes arrived. Thirty of the requested fifty remain unsupplied.',confidence:'dated receipt'});
    note({id:'river.further.trade',sender:'Hill envoy',recipients:['river'],event_day:3,received_day:5,claim:'Further exports are refused under the new instruction.',confidence:'received diplomatic message'});
  });
  step('The first interval closes without erasing the later prohibition',()=>E.advance(campaign.world,7));
  assert.deepEqual(E.totals(campaign.world),{grain:110,coin:30});
  finish('paper.1',7,explanations[model][0]);

  reviewPackets.push(Review.reviewInterval(campaign,{audience:'referee',expected_day:7,expected_turn_count:1,end_day:14,model,orders:orders(7)}));
  step('Four coins enter the custody route with ownership retained',()=>E.dispatch(campaign.world,{id:'deposit',inventory:'river.coin',actor:'river',quantity:4,destination:'market',recipient:'clerk',travel_days:1,transfer_ownership:false,deposit:{receipt:'receipt.river.4',office:'custody'}}));
  step('The deposit arrives and rain changes the unfinished repair requirement',()=>{
    E.advance(campaign.world,8);
    const deposit=campaign.world.inventories.find(row=>row.id==='arrived.deposit');
    assert.equal(deposit.owner,'river');assert.equal(deposit.custodian,'clerk');
    note({id:'river.deposit',sender:'custody officer',recipients:['river'],event_day:8,received_day:9,claim:'Four coins were received under the custody agreement and its receipt.',confidence:'dated acknowledgment'});
    note({id:'river.repair.damage',sender:'work supervisor',recipients:['river'],event_day:8,received_day:10,claim:'Rain increased total repair work from thirty to forty person-days. A further progress report will follow.',confidence:'supplied fixture report'});
  });
  step('Sowing and army consumption settle their own stocks once',()=>{
    E.advance(campaign.world,9);E.consumeReservation(campaign.world,'seed','Supplied sowing allocation leaves the stored-grain boundary');
    E.reserve(campaign.world,{id:'army.meals',inventory:'arrived.army',actor:'river',quantity:20});
    E.consumeReservation(campaign.world,'army.meals','Supplied army consumption');
  });
  step('The imported grain departs for the army',()=>{
    E.advance(campaign.world,10);E.dispatch(campaign.world,{id:'resupply',inventory:'arrived.trade',actor:'river',quantity:10,destination:'army_camp',recipient:'river',travel_days:1,transfer_ownership:false});
  });
  step('The copied receipt does not authorize a release under the supplied judgment',()=>{
    E.advance(campaign.world,11);
    note({id:'clerk.suspicion',sender:'custody officer',recipients:['clerk'],event_day:11,received_day:11,claim:'A presenter supplied a copy. The required verification is absent. The presenter identity and motive remain unverified.',confidence:'limited direct observation'});
    note({id:'river.release.refused',sender:'custody officer',recipients:['river'],event_day:11,received_day:12,claim:'A proposed release without verified authorization was refused. The deposited coins remain held.',confidence:'dated custody report'});
    assert.equal(campaign.world.inventories.find(row=>row.id==='arrived.deposit').quantity,4);
  });
  step('The second interval closes with unresolved repair work retained',()=>{
    E.advance(campaign.world,14);
    note({id:'river.repair.progress',sender:'work supervisor',recipients:['river'],event_day:13,received_day:14,claim:'Thirty of the required forty person-days are complete. Ten remain unfinished.',confidence:'supplied fixture progress'});
  });
  assert.deepEqual(E.totals(campaign.world),{grain:60,coin:30});
  finish('paper.2',14,explanations[model][1]);
  const final = campaign.world;
  assert.equal(final.inventories.find(row=>row.id==='river.coin').quantity,11);
  assert.equal(final.inventories.find(row=>row.id==='arrived.deposit').quantity,4);
  assert.equal(final.inventories.find(row=>row.id==='arrived.resupply').quantity,10);
  return {model,status:'supplied_judgment_replayed',turns,trace,review_packets:reviewPackets,
    final_snapshot:campaign,
    cost_record:{authored_procedure_steps:comparison.candidate_approaches.find(row=>row.id===model).procedure.length,
      review_packets:reviewPackets.length,physical_trace_records:trace.length,turns:turns.length,
      measured_referee_time:null,independent_player_feedback:null},
    limitations:['Reference outcomes were authored in advance.','Identical final physical results are expected because the judgments are shared.','The engine supports accounting operations used by the fixture. It does not independently choose these judgments.','Successful forged withdrawal and transferable banking claims are outside the implemented settlement methods.']};
}

function run() {
  const runs=comparison.candidate_approaches.map(model=>replay(model.id));
  return {schema:'dm-paper-comparison-results-v1',comparison_version:comparison.version,
    validation_kind:'authored_reference_replay',approaches:runs.length,intervals_per_approach:2,
    total_replayed_intervals:runs.reduce((n,run)=>n+run.turns.length,0),runs,
    findings:[
      'All three written approaches can explain the same constrained outcomes in this fixture.',
      'The explicit procedure draft names the custody mandate and escalation condition. The capability draft can retain those distinctions if its descriptions include them.',
      'The judgment draft needs an explicit record of priorities and precedent to make repeat decisions inspectable.',
      'The replay establishes no winning approach. Comparable human play is required to test workload and useful player choices.'
    ],selected_general_approach:null,human_trial:false,independent_ai_rehearsal:false};
}

if(require.main===module){
  const results=run();
  const target=path.resolve(process.argv[2]||path.join(__dirname,'../data/dominusmundi/comparison-results.json'));
  fs.writeFileSync(target,JSON.stringify(results,null,2)+'\n');
  console.log(`Replayed ${results.approaches} approaches and ${results.total_replayed_intervals} supplied-judgment intervals.`);
}

module.exports={start,orders,replay,run};

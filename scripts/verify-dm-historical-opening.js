#!/usr/bin/env node
'use strict';

const assert=require('node:assert/strict');
const path=require('node:path');
const C=require('../data/dominusmundi/campaign');
const {buildDMContext}=require('./lib/dm-session-context');
const {projectReports}=require('../data/dominusmundi/review');
const opening=require('../data/dominusmundi/historical-households-opening.json');
const predecessor=require('../data/dominusmundi/history/historical-households-opening-v1.json');
const root=path.join(__dirname,'..');let count=0;
function test(name,body){body();count++;console.log('PASS '+name);}
function start(source=opening){return C.startCampaign({
  id:'historical-'+source.version,opening:source,rules:{id:'dm-star',version:'0.3.0'},
  kind:'Bounded historical frame with declared play defaults',cadence:{count:7,unit:'day'},
  roles:source.world.actors.map(a=>({player:'player.'+a.id,kind:'actor',target:a.id})),
  absence_policy:'Keep established activity. Record missing orders explicitly.',
  resolution_conventions:'Human referee accepts effects. Unknown quantities require an explicit assumption or pending ruling.'
});}

test('New provenance leaves the prior opening world intact and both saved versions resume without migration',()=>{
  const earlier=start(predecessor),current=start();
  assert.equal(earlier.opening.version,'1');assert.equal(current.opening.version,'2');
  assert.deepEqual(current.world,earlier.world);
  for(const c of [earlier,current])assert.deepEqual(C.resumeCampaign(C.saveCampaign(c),c.id),c);
  assert.equal(earlier.opening.provenance.calibration,undefined);
  current.opening.provenance.calibration.parameters[0].value='changed in the campaign copy';
  assert.equal(opening.provenance.calibration.parameters[0].value,'circa 6500 BCE');
});

test('An accepted transfer preserves calibration unknowns and units through continuing save and resume',()=>{
  const c=start(),before=C.saveCampaign(c);
  const next=C.applyTurn(c,{
    id:'household-transfer',adjudicator:'Fixture human referee',expected_day:0,expected_turn_count:0,end_day:7,
    orders:[{id:'gift',player:'player.north',actor:'north',kind:'dispatch',inventory:'north.grain',quantity:1,destination:'south.home',recipient:'south',travel_days:0.25,transfer_ownership:true}],
    rulings:[{order:'gift',accepted:true,reason:'The fixture explicitly authorizes one kilogram and the declared travel allowance.'}],
    absence_ruling:'West and south issue no additional orders under the fixture absence policy.'
  });
  const resumed=C.resumeCampaign(C.saveCampaign(next),next.id);
  assert.equal(C.saveCampaign(c),before);
  assert.deepEqual(resumed.opening.provenance,opening.provenance);
  const holdings=Object.fromEntries(['north','west','south'].map(owner=>[owner,resumed.world.inventories.filter(i=>i.owner===owner&&i.place===owner+'.home').reduce((sum,i)=>sum+i.quantity,0)]));
  assert.deepEqual(holdings,{north:89,west:120,south:71});
  assert.equal(resumed.world.opening_totals.grain,280);
  assert.equal(resumed.world.commodities.find(x=>x.id==='grain').unit,'kg');
  const ledger=resumed.opening.provenance.calibration;
  assert.equal(ledger.evidence.find(x=>x.id==='E1').unit,'litre');
  const examples=ledger.evidence.find(x=>x.id==='E1').examples;
  assert.equal(examples.find(x=>x.building==='48').built_bin_count,null);
  assert.equal(examples.find(x=>x.building==='52 final phase, also numbered 51').built_bin_count,0);
  assert(ledger.parameters.filter(x=>x.status==='unknown').every(x=>x.value===null));
  assert.equal(resumed.world.sinks.length,0);assert.equal(resumed.world.production.length,0);
});

test('Restricted historical player projections keep referee calibration and rival stocks out of their output',()=>{
  for(const source of [predecessor,opening]){
    const c=start(source),selection={player:'player.north',role_kind:'actor',role_target:'north'};
    const player=buildDMContext('resume DM*',{root,dm_input:{audience:'player',campaign_id:c.id,snapshot:c,...selection}});
    assert.deepEqual(player.state.opening,{id:source.id,version:source.version});
    const text=JSON.stringify(player);
    assert(!text.includes('calibration'));assert(!text.includes('west.grain'));assert(!text.includes('south.grain'));
    const reports=projectReports(c,selection);
    const reportText=JSON.stringify(reports);
    assert(reportText.includes('90 kg'));assert(!reportText.includes('120 kg'));assert(!reportText.includes('70 kg'));
    assert(!reportText.includes('source_registry'));
  }
});
console.log('PASS '+count+' historical opening integration groups');

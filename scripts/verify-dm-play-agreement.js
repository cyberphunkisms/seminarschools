#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const C=require('../data/dominusmundi/campaign');
const {buildDMContext}=require('./lib/dm-session-context');
const historical=require('../data/dominusmundi/historical-households-opening.json');
const star=require('../data/dominusmundi/dm-star.json');
const register=require('../data/dominusmundi/campaigns.json');
const root=path.join(__dirname,'..');let count=0;
function setup(mode='solo') {return {id:'agreement-check',opening:structuredClone(historical),rules:{id:star.id,version:star.version},kind:'Fictional test in sourced frame',cadence:{count:7,unit:'day'},roles:[{player:'human',kind:'actor',target:historical.world.actors[0].id}],absence_policy:'Pause for the player.',resolution_conventions:'Review consequences before acceptance.',play_agreement:{mode,referee:mode==='solo'?'AI proposes rulings; the human confirms consequences.':'The named human fixture referee accepts rulings.',ai_authority:'Represent other powers using delivered information; propose consequences only.'}};}
function test(name,fn){fn();count++;console.log('PASS '+name);}
test('New campaign cannot bypass play mode and authority through the launcher or core',()=>{
 const s=setup();delete s.play_agreement;const before=JSON.stringify(s);
 assert.equal(C.checkSetup(s).status,'setup_needs_input');
 assert.throws(()=>C.startCampaign(s),/Play agreement/);
 assert.throws(()=>buildDMContext('start DM*',{root,dm_input:{audience:'referee',setup:s}}),/play_agreement/);
 assert.equal(JSON.stringify(s),before);
});
test('All incomplete agreement fields are returned together without defaults',()=>{
 const s=setup();s.play_agreement={mode:'unspecified',referee:'',ai_authority:''};
 assert.deepEqual(C.checkSetup(s).issues.map(i=>i.field),['play_agreement.mode','play_agreement.referee','play_agreement.ai_authority']);
});
test('Both declared play modes preserve exact agreed authority through start save and resume',()=>{
 for(const mode of ['solo','group']){
  const s=setup(mode),before=JSON.stringify(s);
  const output=buildDMContext('start DM*',{root,dm_input:{audience:'referee',setup:s}});
  assert.deepEqual(output.snapshot.play_agreement,s.play_agreement);
  const saved=C.saveCampaign(output.snapshot),resumed=C.resumeCampaign(saved,s.id);
  assert.deepEqual(resumed.play_agreement,s.play_agreement);assert.equal(JSON.stringify(s),before);
  output.snapshot.play_agreement.referee='Changed copy';assert.equal(JSON.stringify(s),before);
 }
});
test('An older campaign remains readable without fabricated authority or silent migration',()=>{
 const s=setup();delete s.play_agreement;s.rules.version='0.3.0';const c=C.startCampaign(s);
 const resumed=buildDMContext('resume DM*',{root,dm_input:{audience:'referee',campaign_id:c.id,snapshot:C.saveCampaign(c)}});
 assert.equal(resumed.state.play_agreement,null);assert.equal(resumed.snapshot.rules.version,'0.3.0');assert.equal(resumed.rules_text,null);
 assert.throws(()=>buildDMContext('resolve DM*',{root,dm_input:{audience:'referee',campaign_id:c.id,snapshot:c,turn:{}}}),/exact operating edition/);
});
test('Campaign classification does not choose a campaign, player domain or historical opening',()=>{
 assert.equal(register.selected_campaign,null);assert.equal(register.campaigns.length,1);
 const campaign=register.campaigns[0];assert.equal(campaign.id,'scramble-for-africa');
 assert.equal(campaign.player_domain_selected,null);assert.equal(campaign.versioned_opening,null);
 const catalog=require('../games/catalog.json');assert(!catalog.games.some(g=>g.id==='scramble-for-africa'));
 assert(catalog.games.find(g=>g.id==='dominus-mundi').campaigns.some(c=>c.id==='scramble-for-africa'));
 assert(catalog.games.some(g=>g.id==='archipelagos'));
});
console.log('PASS '+count+' play agreement verification groups');

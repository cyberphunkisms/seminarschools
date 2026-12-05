#!/usr/bin/env node
'use strict';
const assert=require('assert/strict'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const bb=require('./lib/bb-session-context');
const {parseDeclaredArray}=require('./lib/parse-seed-with-addenda');
const root=path.resolve(__dirname,'..'),sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const fixtures=JSON.parse(fs.readFileSync(path.join(root,'scripts/fixtures/bb-session-context-cases.json'),'utf8'));
const checks=[];
function check(name,fn){fn();checks.push({name,status:'pass'});}
function rejects(name,fn,code){check(name,()=>assert.throws(fn,error=>error.code===code,`Expected ${code}`));}
const context=bb.buildBBContext(fixtures.original_start,{root});
const namedContext=bb.buildBBContext(fixtures.original_start,{root,party_name:'Lantern Readers'});
const players=[['p1','Alex'],['p2','Sam'],['p3','Jordan']].map(([id,name])=>({id,name,source_kind:'fictional-demo',wormcard_ref:'fictional-demo:'+id,translation:'A fictional boarding-house resident compatible with this module'}));
const namingTurn={context_sha256:context.integrity_sha256,module_id:bb.MODULE_ID,players,state_kind:'fresh-demonstration',resumed_party_id:null,
  origin_owner:'dm-115',story_relation:'on-rainbow-ship',crossing:'awaiting-party-name',choice_format:'open'};
const valid={context_sha256:namedContext.integrity_sha256,module_id:bb.MODULE_ID,players,state_kind:'fresh-demonstration',resumed_party_id:null,
  origin_owner:'dm-115',party_name:'Lantern Readers',
  opening_owner:'cc-cmp001-landing-after',story_relation:'after',module_day:'Sunday',crossing:'first-entry-rainbow-magic',choice_format:'open',forced_choices:[],
  threshold_source_record:'cc-cmp001-emergence-point',page_engagement:'page-as-threshold',character_claims:players.map(player=>player.id)};
const copy=value=>structuredClone(value);
check('exact original request loads three fictional players without assigning source NPCs',()=>{
  assert.equal(context.intent.player_count,3);assert.equal(context.intent.demonstration,true);assert.equal(context.context_status,'loaded');
  assert.equal(context.startup.start_command_already_given,true);assert.equal(context.startup.reuse_saved_party,false);assert.equal(context.startup.saved_state,null);
  assert.equal(context.authority.current_module,bb.MODULE_ID);assert(context.owners.find(x=>x.id==='dm-115').body.includes('three-person demonstration'));
});
check('all required operating and preparation bodies are complete and source-bound',()=>{
  assert(bb.assertBBContext(context,root));
  for(const id of bb.BB_IDS)assert(context.owners.some(x=>x.id===id));
  for(const id of bb.PREPARATION_IDS)assert(context.preparation.some(x=>x.id===id));
  assert(context.preparation.find(x=>x.id==='cc-cmp001-landing-after').body.includes('SUNDAY MORNING'));
  assert(context.preparation.find(x=>x.id==='cc-cmp001-engine-brief').body.length>9000);
});
check('NEW GAME GO recovers module and count from the actual earlier request',()=>{
  const c=bb.buildBBContext(fixtures.continued_start,{root,prior_query:fixtures.original_start});
  assert.equal(c.intent.module_id,bb.MODULE_ID);assert.equal(c.intent.player_count,3);assert.equal(c.intent.demonstration,true);assert.equal(c.context_status,'loaded');assert(c.startup.start_command_already_given);
});
check('latest explicit count overrides the prior three-player request',()=>{
  const c=bb.buildBBContext('Start a new BB demo in Thank You, Ma’am with five players',{root,prior_query:fixtures.original_start});assert.equal(c.intent.player_count,5);
});
check('a clear current count discharges an ambiguous earlier request',()=>{
  const c=bb.buildBBContext('Start a BB demo in Thank You Mam with three players',{root,prior_query:'Start BB with four players and five players'});assert.equal(c.context_status,'loaded');assert.equal(c.intent.player_count,3);
});
check('an ungrounded contextual start remains blocked',()=>{
  const c=bb.buildBBContext('NEW GAME GO',{root});assert.equal(c.context_status,'blocked');assert.equal(c.intent.module_id,null);assert.equal(c.intent.player_count,null);
});
check('unknown module is not silently replaced by Thank You Maam',()=>{
  const c=bb.buildBBContext('Start a BB demo with three players',{root,module_id:'mc-another-module'});assert.equal(c.context_status,'blocked');
});
check('quoted commands and analytical questions do not authorize play',()=>{
  assert.equal(bb.requestIntent('"START BB GAME" is the quoted failure').action,'lookup');
  assert.equal(bb.requestIntent('Why did you start the BB game that way?').action,'lookup');
});
rejects('conflicting player counts are not guessed',()=>bb.buildBBContext('Start BB with three players and four players in Thank You Mam',{root}),'BB_AMBIGUOUS_PLAYER_COUNT');
check('the unnamed party can stop on the ship with its original identities',()=>{
  const preCrossing = copy(namingTurn);
  preCrossing.players.forEach(player=>{delete player.translation;});
  assert(bb.assertBBTurn(context,preCrossing,root).ok);
});
rejects('no crossing or invented name before the players make the choice',()=>{
  bb.assertBBTurn(context,{...valid,context_sha256:context.integrity_sha256},root);
},'BB_PARTY_NAME_REQUIRED');
rejects('a confirmed party name does not replace the ship opening',()=>{
  bb.assertBBTurn(namedContext,{...valid,origin_owner:undefined},root);
},'BB_SHIP_OPENING');
rejects('the crossing must use the supplied party name',()=>{
  bb.assertBBTurn(namedContext,{...valid,party_name:'Another Party'},root);
},'BB_PARTY_NAME_REQUIRED');
check('valid named demo crossing passes the structural guard',()=>assert(bb.assertBBTurn(namedContext,valid,root).ok));
check('the Harlem packet binds the current SS-0 card alongside its distinct ship, teaching and landing owners',()=>{
  const card=context.preparation.find(entry=>entry.id==='cc-cmp001-ss-0');
  assert(card.body.includes('End the turn aboard the ship if they have not named it.'));
  assert.equal(context.startup.current_startup_card,card.id);
  assert.equal(context.startup.crossing_owner,'dm-115');
  assert.equal(context.startup.ritual_owner,'dm-011');
  assert(context.startup.opening_scope.includes('around 9 AM on Sunday, September 21, 1958'));
});
check('the required first-entry dependency includes the actual two-layer burrow ritual',()=>{
  const ritual=context.owners.find(entry=>entry.id==='dm-011');assert(ritual);assert(ritual.body.includes('LAYER 1. PAGE-AS-THRESHOLD.'));assert(ritual.body.includes('LAYER 2. CHARACTER-CLAIM.'));
  assert(context.preparation.some(entry=>entry.id==='cc-cmp001-emergence-point'));assert(context.startup.ritual_precedence.includes('later landing-after'));
});
check('a player may independently have the same first name as a source NPC',()=>{
  const t=copy(valid);t.players[0].name='Roger';assert(bb.assertBBTurn(namedContext,t,root).ok);
});
for(const [name,change,code] of [
  ['wrong player count',t=>t.players.pop(),'BB_TURN_PLAYER_COUNT'],
  ['Roger assigned as the source NPC',t=>{t.players[0].source_npc_id='cc-cmp001-npc-roger';},'BB_NPC_AS_PLAYER'],
  ['Mrs Jones assigned as the source NPC',t=>{t.players[1].source_kind='source-npc';},'BB_NPC_AS_PLAYER'],
  ['actual student substituted into a fictional demo',t=>{t.players[0].source_kind='actual-student';},'BB_STUDENT_REUSE'],
  ['unprepared character',t=>{delete t.players[0].translation;},'BB_CHARACTER_PREPARATION'],
  ['superseded Saturday opening',t=>{t.module_day='Saturday';t.story_relation='before';},'BB_OLD_OPENING'],
  ['old party resumed on new game',t=>{t.resumed_party_id='another-party';},'BB_WRONG_PARTY'],
  ['first crossing omitted',t=>{t.crossing='saved-reentry';},'BB_FIRST_CROSSING'],
  ['page-as-threshold omitted',t=>{delete t.threshold_source_record;},'BB_THRESHOLD_MISSING'],
  ['one character claim omitted',t=>{t.character_claims.pop();},'BB_CHARACTER_CLAIM'],
  ['compulsory multiple-choice opening',t=>{t.choice_format='menu';t.forced_choices=['Apologize','Escape'];},'BB_FORCED_MENU'],
  ['another context substituted',t=>{t.context_sha256='0'.repeat(64);},'BB_TURN_CONTEXT'],
]) rejects(name,()=>{const t=copy(valid);change(t);bb.assertBBTurn(namedContext,t,root);},code);
const saved={module_id:bb.MODULE_ID,party_id:'demo-party-a',players,location:'outside the boarding house',time:'Monday 1958-09-22 08:15',accepted_events:[{id:'e1',action:'The party spoke with a neighbour'}]};
check('conversational BB restart resumes only the selected party and does not start another game',()=>{
  const request='alright so lets restart where we are at with BB* "Cyberpunk warriors" -';
  const c=bb.buildBBContext(request,{root,party_id:saved.party_id,session:saved});
  assert.equal(c.intent.action,'resume');
  assert.equal(c.intent.explicit_start,false);
  assert.equal(c.context_status,'loaded');
  assert.deepEqual(c.startup.saved_state,saved);
  assert.equal(c.startup.journey,null);
  assert(bb.assertBBContext(c,root));
  for(const options of [{},{party_id:'different-fixture',session:saved},{session:saved}]){
    const blocked=bb.buildBBContext(request,{root,...options});
    assert.equal(blocked.context_status,'blocked');
    assert.equal(blocked.startup.saved_state,null);
  }
});
check('conversational spelling also works with an apostrophe and a selected party',()=>{
  assert.equal(bb.requestIntent("Okay, let's pick up where we left off with Bookworm Burrows",{party_id:saved.party_id,session:saved}).module_id,bb.MODULE_ID);
});
check('quoted, conditional and technical uses of restart stay lookups',()=>{
  const prior_query='Resume the BB game in Thank You Mam';
  for(const q of [
    '"restart where we are at with BB" is the test sentence',
    'what if we just continue it from this conversation',
    'do not restart where we are at with BB',
    'restart where we are at with BB archive packaging',
    'restart where we are at with a BB router review',
  ]) assert.equal(bb.requestIntent(q,{prior_query}).action,'lookup',q);
});
const resumed=bb.buildBBContext('Resume the BB game in Thank You Mam',{root,party_id:saved.party_id,session:saved});
const resumeTurn={context_sha256:resumed.integrity_sha256,module_id:bb.MODULE_ID,players,resumed_party_id:saved.party_id,location:saved.location,time:saved.time,crossing:'saved-reentry',prior_events_sha256:sha(JSON.stringify(saved.accepted_events))};
check('resume preserves the identified party, its later time, location and event record',()=>assert(bb.assertBBTurn(resumed,resumeTurn,root).ok));
check('fresh game ignores a supplied saved party',()=>{
  const fresh=bb.buildBBContext(fixtures.original_start,{root,session:saved});assert.equal(fresh.startup.saved_state,null);assert.equal(fresh.startup.reuse_saved_party,false);
});
check('resume without identified CC state remains blocked',()=>assert.equal(bb.buildBBContext('Resume BB Thank You Mam',{root}).context_status,'blocked'));
check('resume requires the selected party rather than accepting any supplied state',()=>{
  assert.equal(bb.buildBBContext('Resume BB Thank You Mam',{root,session:saved}).context_status,'blocked');
  assert.equal(bb.buildBBContext('Resume BB Thank You Mam',{root,session:saved,party_id:'different-party'}).context_status,'blocked');
});
check('a blocked Harlem pickup exposes no other party or foreign module state',()=>{
  for (const [party_id,session] of [['other',saved],[saved.party_id,{...saved,module_id:'other'}]]) {
    const c=bb.buildBBContext('Resume BB Thank You Mam',{root,session,party_id});
    assert.equal(c.context_status,'blocked');
    assert.equal(c.startup.saved_state,null);
    assert(!JSON.stringify(c).includes(saved.location));
    assert(!JSON.stringify(c).includes(saved.accepted_events[0].action));
    assert.throws(()=>bb.assertBBTurn(c,null,root),e=>e.code==='BB_STARTUP_BLOCKED');
  }
});
check('an explicitly named different entry does not inherit the earlier module',()=>{
  const c=bb.buildBBContext('Start BB with three players entering Macbeth',{root,prior_query:fixtures.original_start});assert.equal(c.context_status,'blocked');assert.equal(c.intent.module_id,null);
});
check('resume with another module remains blocked',()=>{
  const state={...saved,module_id:'other'};assert.equal(bb.buildBBContext('Resume BB Thank You Mam',{root,session:state}).context_status,'blocked');
});
for(const [name,change,code]of [
  ['wrong resumed party',t=>{t.resumed_party_id='other';},'BB_WRONG_PARTY'],
  ['saved time replaced by the default opening',t=>{t.time='Sunday morning';},'BB_SAVED_POSITION'],
  ['first crossing repeated on re-entry',t=>{t.crossing='first-entry-rainbow-magic';},'BB_REPEATED_CROSSING'],
  ['saved players replaced',t=>{t.players=copy(players);t.players[0].id='other';},'BB_SAVED_PLAYERS'],
  ['saved event history omitted',t=>{delete t.prior_events_sha256;},'BB_SAVED_EVENTS'],
])rejects(name,()=>{const t=copy(resumeTurn);change(t);bb.assertBBTurn(resumed,t,root);},code);
check('stop holds state',()=>{
  const c=bb.buildBBContext('STOP BB GAME',{root,module_id:bb.MODULE_ID});assert(bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:bb.MODULE_ID,advances_state:false},root));
  assert.throws(()=>bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:bb.MODULE_ID,advances_state:true},root),e=>e.code==='BB_HOLD');
});
check('primary reading and historical verification are not invented',()=>{
  assert(context.source_status.primary_text.includes('not a claim to have read'));assert(context.source_status.historical_claims.includes('No new historical verification'));
});
check('image questions distinguish inspected page media from whole-site absence',()=>{
  const c=bb.buildBBContext('Is this picture in our Thank You Maam website module?',{root});
  assert.equal(c.media.length,2);assert(c.media.every(x=>Array.isArray(x.embedded_media)&&Array.isArray(x.linked_images)&&x.limitation.includes('whole website')));
});
check('the image guard permits a bounded unresolved answer',()=>{
  const c=bb.buildBBContext('Is this picture in our website?',{root,module_id:bb.MODULE_ID});
  assert(bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:bb.MODULE_ID,media_answer:{conclusion:'unresolved',reason:'The displayed photograph has not yet been identified against the module references and assets'}},root).ok);
});
rejects('a page containing only a QR image cannot establish whole-site photograph absence',()=>{
  const c=bb.buildBBContext('Is this picture in our website?',{root,module_id:bb.MODULE_ID});
  bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:bb.MODULE_ID,media_answer:{conclusion:'absent',category:'whole-site',page:'campaigns/thank-you-mam/index.html',image_url:'https://example.invalid/harlem-photo.jpg'}},root);
},'BB_MEDIA_SCOPE');
rejects('conclusive image claims require an identified image',()=>{
  const c=bb.buildBBContext('Is this picture in our website?',{root,module_id:bb.MODULE_ID});
  bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:bb.MODULE_ID,media_answer:{conclusion:'present',category:'embedded',page:c.media[0].page}},root);
},'BB_MEDIA_IDENTITY');
check('actual embedded source evidence supports its own bounded category',()=>{
  const c=bb.buildBBContext('Is this picture in our website?',{root,module_id:bb.MODULE_ID}),page=c.media.find(item=>item.embedded_media.length);
  assert(page);assert(bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:bb.MODULE_ID,media_answer:{conclusion:'present',category:'embedded',page:page.page,image_url:page.embedded_media[0].url}},root).ok);
});
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'bb-context-'));
try{
  function write(rel,content){const target=path.join(fixture,rel);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);}
  const originals=new Map(context.sources.map(x=>[x.path,fs.readFileSync(path.join(root,x.path))]));
  const manifest={files:context.sources.map(source=>({...source}))};
  function reset(){for(const [rel,bytes]of originals)write(rel,bytes);write('PACKAGE_CONTENTS_SHA256.json',JSON.stringify(manifest));}
  function rebind(rel,content){write(rel,content);const m=copy(manifest),r=m.files.find(x=>x.path===rel);r.bytes=Buffer.byteLength(content);r.sha256=sha(content);write('PACKAGE_CONTENTS_SHA256.json',JSON.stringify(m));}
  reset();
  rejects('missing module fails closed',()=>{fs.unlinkSync(path.join(fixture,bb.MODULE_SOURCE));bb.buildBBContext(fixtures.original_start,{root:fixture});},'BB_SOURCE_MISSING');reset();
  rejects('changed source without manifest update is rejected',()=>{write(bb.BB_SOURCE,originals.get(bb.BB_SOURCE)+' ');bb.buildBBContext(fixtures.original_start,{root:fixture});},'BB_SOURCE_INTEGRITY');reset();
  rejects('missing startup owner is rejected even with a matching manifest',()=>{
    const html=originals.get(bb.BB_SOURCE).toString(),entries=parseDeclaredArray(html,'const SEED');
    const literal='const SEED = '+JSON.stringify(entries.filter(x=>x.id!=='dm-115'))+';';rebind(bb.BB_SOURCE,literal);bb.buildBBContext(fixtures.original_start,{root:fixture});
  },'BB_OWNER_MISSING_OR_DUPLICATE');reset();
  rejects('duplicate module record is rejected',()=>{
    const d=JSON.parse(originals.get(bb.MODULE_SOURCE));d.records.push(copy(d.records[0]));rebind(bb.MODULE_SOURCE,JSON.stringify(d));bb.buildBBContext(fixtures.original_start,{root:fixture});
  },'BB_MODULE_DUPLICATE');reset();
  rejects('missing preparation record is rejected',()=>{
    const d=JSON.parse(originals.get(bb.MODULE_SOURCE));d.records=d.records.filter(x=>x.id!=='cc-cmp001-landing-after');rebind(bb.MODULE_SOURCE,JSON.stringify(d));bb.buildBBContext(fixtures.original_start,{root:fixture});
  },'BB_OWNER_MISSING_OR_DUPLICATE');reset();
  rejects('stale prepared context is rejected after its source changes',()=>{
    const c=bb.buildBBContext(fixtures.original_start,{root:fixture});rebind(bb.BB_SOURCE,originals.get(bb.BB_SOURCE)+' ');bb.assertBBContext(c,fixture);
  },'BB_STALE_CONTEXT');reset();
  rejects('rehashed fake instructions cannot replace current source bodies',()=>{
    const c=copy(context);c.preparation[0].body='Open before the story';delete c.integrity_sha256;c.integrity_sha256=sha(JSON.stringify(c));bb.assertBBContext(c,root);
  },'BB_CONTEXT_SOURCE_BINDING');
  check('the actual CLI carries the earlier request into NEW GAME GO',()=>{
    // The current builder always expands the canonical writing owner. Copy
    // that dependency as well as the BB sources into the isolated CLI fixture.
    write('polymyth/methodologylist/index.html',fs.readFileSync(path.join(root,'polymyth/methodologylist/index.html')));
    write(bb.FILE_MAP,fs.readFileSync(path.join(root,bb.FILE_MAP)));
    const indexPath=path.join(fixture,'hf_export/search/meaninglib_search_index.json');fs.mkdirSync(path.dirname(indexPath),{recursive:true});
    fs.symlinkSync(path.join(root,'hf_export/search/meaninglib_search_index.json'),indexPath);
    require('child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-ai-access-pack.js'),'--query',fixtures.continued_start,
      '--bb-module',bb.MODULE_ID,'--bb-prior-query',fixtures.original_start],{cwd:fixture,env:{...process.env,MEPHISTODATA_GENERATED_AT:'2026-10-26T00:50:53.962Z'},stdio:'pipe'});
    const result=JSON.parse(fs.readFileSync(path.join(fixture,'hf_export/ai_access_pack/latest_access_pack.json'),'utf8'));
    assert.equal(result.bb_context.context_status,'loaded');assert.equal(result.bb_context.intent.player_count,3);assert(result.bb_context.intent.demonstration);
  });
  check('the actual CLI resumes only the selected saved party',()=>{
    write('party.json',JSON.stringify(saved));
    require('child_process').execFileSync(process.execPath,[path.join(root,'scripts/build-ai-access-pack.js'),'--query','Resume BB Thank You Mam',
      '--bb-session',path.join(fixture,'party.json'),'--bb-party',saved.party_id],{cwd:fixture,env:{...process.env,MEPHISTODATA_GENERATED_AT:'2026-10-26T00:50:53.962Z'},stdio:'pipe'});
    const result=JSON.parse(fs.readFileSync(path.join(fixture,'hf_export/ai_access_pack/latest_access_pack.json'),'utf8'));
    assert.equal(result.bb_context.context_status,'loaded');assert.equal(result.bb_context.startup.saved_state.party_id,saved.party_id);
  });
}finally{fs.rmSync(fixture,{recursive:true,force:true});}
const index=JSON.parse(fs.readFileSync(path.join(root,'hf_export/search/meaninglib_search_index.json'),'utf8'));
for(const q of [fixtures.original_start,...fixtures.architecture_questions])check('required current owners precede lexical results for '+q,()=>{
  const hits=bb.controlledSearch(q,index,root).results;assert(hits.some(r=>r.doc.canonical_id==='dm-115'));assert.equal(hits[0].doc.canonical_id,bb.requestIntent(q).module_id?bb.MODULE_ID:'mc-cc-bb-substrate-boundary');
  assert(hits.every(r=>r.doc.full_body && sha(r.doc.full_body)===r.doc.body_sha256));
});
check('exact dm-115 lookup bypasses lexical ranking',()=>assert.equal(bb.controlledSearch('dm-115',index,root).results[0].doc.canonical_id,'dm-115'));
check('direct BB lookup uses the normal search entry without opening the index or an unselected module',()=>{
  const query = require('./query-meaninglib');
  const excluded = [bb.MC_SOURCE, bb.MODULE_SOURCE, 'hf_export/search/meaninglib_search_index.json'].map(file => path.join(root, file));
  const readFile = fs.readFileSync;
  fs.readFileSync = function (file, ...args) {
    assert(!excluded.includes(file), `Direct BB lookup opened ${file}`);
    return readFile.call(this, file, ...args);
  };
  try {
    for (const [question, ids] of [
      ['Are we ready to play BB?', ['dm-115', 'dm-119', 'dm-047', 'mlx-954', 'char-006', 'dim-034']],
      ['After I give you three BB characters, what is your next step?', ['dm-115', 'char-031', 'char-033', 'char-034']],
      ['dm-115', ['dm-115']],
    ]) {
      const hits = query.search(question, 10);
      assert.deepEqual(hits.map(hit => hit.doc.canonical_id), ids);
      assert(hits.every(hit => sha(hit.doc.full_body) === hit.doc.body_sha256));
      const context = bb.buildBBContext(question, {root});
      assert.deepEqual(context.sources.map(source => source.path), [bb.BB_SOURCE]);
      assert.equal(context.preparation.length, 0);
      assert.equal(context.intent.action, 'lookup');
      assert.equal(context.startup.new_game_state, null);
      assert(bb.assertBBTurn(context, undefined, root).ok);
    }
  } finally {
    fs.readFileSync = readFile;
  }
});
rejects('direct lookup cannot advance play',()=>{
  const context = bb.buildBBContext('Are we ready to play BB?', {root});
  bb.assertBBTurn(context, {advances_state:true}, root);
},'BB_LOOKUP_STATE');
rejects('a rehashed direct lookup still requires its canonical rule',()=>{
  const context = bb.buildBBContext('dm-115', {root});
  context.owners[0].body = 'Start playing immediately.';
  context.owners[0].body_sha256 = sha(context.owners[0].body);
  delete context.integrity_sha256;
  context.integrity_sha256 = sha(JSON.stringify(context));
  bb.assertBBContext(context, root);
},'BB_CONTEXT_SOURCE_BINDING');
check('the actual query entry point returns required startup sources without lexical filler',()=>{
  const hits=require('./query-meaninglib').search(fixtures.original_start,8);assert.equal(hits.length,8);
  for(const id of ['mc-thank-you-maam','mc-cc-bb-substrate-boundary','dm-115','cc-cmp001-landing-after'])assert(hits.some(result=>result.doc.canonical_id===id));
  assert(hits.every(result=>result.doc.full_body && result.score>9000));
});
check('unrelated BB content retains normal retrieval',()=>assert.equal(bb.controlledSearch('BB rainbow glasses',index,root),null));
check('unrelated nonproject content does not receive a BB packet',()=>assert.equal(bb.buildBBContext('What is a Turkish coffee pot?',{root}),null));
check('portable packet contains complete required bodies beyond the former preview cutoff',()=>{
  const text=bb.renderBBContext(context);assert(text.includes('three-person demonstration'));assert(text.includes('SUNDAY MORNING'));assert(text.includes(context.preparation.find(x=>x.id==='cc-cmp001-engine-brief').body));
});
const g=require('./lib/mephistodata-runtime-gate');
const owners=g.canonicalOwnerRecords(root);
check('normal runtime planning treats readiness and character receipt questions as lookups',()=>{
  const readiness = 'Are we ready to play BB?';
  const ready = g.planRequest({ml_active:true, current_message:readiness}, {root, owner_records:owners});
  assert.equal(ready.bb_context.intent.direct_lookup.kind, 'readiness');
  const next = g.planRequest({
    ml_active:true,
    current_message:'Alright so lets say I built 3 characters and just gave them to you, what is your next step?',
    intent_context:{original_goal:readiness},
  }, {root, owner_records:owners});
  assert.equal(next.bb_context.intent.direct_lookup.kind, 'character-receipt');
  assert.equal(next.bb_context.intent.character_count, 3);
  assert.equal(next.bb_context.intent.player_count, null);
  assert.equal(next.bb_context.startup.start_command_already_given, false);
  assert(next.bb_context.owners[0].body.includes('one group picture of those supplied characters'));
  const both = bb.requestIntent('We are two players. After I give you three BB heroes, what is your next step?');
  assert.equal(both.player_count, 2);
  assert.equal(both.character_count, 3);
});
check('existing runtime planner binds the BB context before generation',()=>{
  const plan=g.planRequest({ml_active:true,current_message:fixtures.original_start},{root,owner_records:owners});assert.equal(plan.bb_context.integrity_sha256,context.integrity_sha256);assert(Object.isFrozen(plan.bb_context));
});
check('runtime continuation uses the original goal already frozen for task fidelity',()=>{
  const plan=g.planRequest({ml_active:true,current_message:fixtures.continued_start,intent_context:{original_goal:fixtures.original_start}},{root,owner_records:owners});
  assert.equal(plan.bb_context.intent.module_id,bb.MODULE_ID);assert.equal(plan.bb_context.intent.player_count,3);assert.equal(plan.bb_context.intent.demonstration,true);
});
check('runtime uses the clear current count after the earlier count was ambiguous',()=>{
  const plan=g.planRequest({ml_active:true,current_message:'Start a new BB demo in Thank You Mam with three players',intent_context:{original_goal:'Start BB in Thank You Mam with four players and five players'}},{root,owner_records:owners});
  assert.equal(plan.bb_context.intent.player_count,3);assert.equal(plan.bb_context.context_status,'loaded');
});
check('starting BB implementation is not misclassified as starting a game',()=>{
  const plan=g.planRequest({ml_active:true,current_message:'Start BB implementation',intent_context:{original_goal:fixtures.original_start}},{root,owner_records:owners});assert.equal(plan.bb_context,undefined);
});
check('continuing a BB review is not misclassified as resuming play',()=>{
  const plan=g.planRequest({ml_active:true,current_message:'Continue the BB review',intent_context:{original_goal:fixtures.original_start}},{root,owner_records:owners});assert.equal(plan.bb_context,undefined);
});
rejects('runtime planning blocks an unidentified re-entry',()=>g.planRequest({ml_active:true,current_message:'Resume BB Thank You Mam'},{root,owner_records:owners}),'BB_STARTUP_BLOCKED');
rejects('runtime delivery rejects the original NPC-assignment defect before delivery',()=>{
  const plan=g.planRequest({ml_active:true,current_message:fixtures.original_start},{root,owner_records:owners});const bad=copy(namingTurn);bad.players[0].source_kind='source-npc';
  g.assertDeliverable(plan,'Mephistodata would say: '+fixtures.original_bad_role_assignment,{bb_turn:bad});
},'BB_NPC_AS_PLAYER');
check('a correct structural trace still requires the existing trusted semantic reviewers',()=>{
  const plan=g.planRequest({ml_active:true,current_message:fixtures.original_start},{root,owner_records:owners});
  assert.throws(()=>g.assertDeliverable(plan,'Mephistodata would say: The group gathers beside the chambers of the Rainbow ship.',{bb_turn:namingTurn}),error=>error.code==='UNRESOLVED_DRAFT_WORK_STATUS_SCAN');
});
// Exact recovered failures and one bounded corrected fixture. The trusted
// review checks actual draft bytes as well as the structural trace. This is
// curated regression evidence, not a general natural-language adjudicator.
const {SCHEMA:TASK_SCHEMA,CHECKS}=require('./lib/task-fidelity');
const legacyHost=require('./fixtures/ml-execution-gates/legacy-concept-fixture-host');
const fixtureRequest={ml_active:true,current_message:fixtures.original_start};
const goodBody='In this fictional trial, Alex, Sam and Jordan step out of their chambers aboard the Rainbow ship and see their own chosen forms taking shape in the holographic beam. The Rainbow Spirit formed them to fight the Mindflayer, who planted an earworm in each of them. The Spirit explains that an easy win can feed both the Mindflayer and the earworm inside whoever takes it. What name do the three of you choose for your party?';
const goodDraft=g.DEFAULT_OPENER+' '+goodBody;
const semanticHost={...legacyHost('bb-exact-source-fixtures'),
  taskFidelityVerifierId:'bb-exact-draft-review.v1',draftVerifierId:'bb-exact-draft-scan.v1',
  verifyDraftWorkStatusAttestation(q){return {schema_version:g.DRAFT_SCAN_ATTESTATION_SCHEMA,verifier_id:'bb-exact-draft-scan.v1',
    plan_integrity_sha256:q.plan_integrity_sha256,draft_sha256:q.draft_sha256,evidence_sha256:q.evidence_sha256,
    complete_scan_verified:true,no_unmapped_work_status_claims:true,
    claim_bindings:q.local_claims.map(item=>({...item,classification:'nonclaim',evidence_verdict:'not-applicable'}))};},
  verifyTaskFidelityAttestation(q){
    const correct=q.draft_bytes===goodDraft && q.request_sha256===sha(JSON.stringify(fixtureRequest));
    return {schema_version:TASK_SCHEMA,verifier_id:'bb-exact-draft-review.v1',
      plan_integrity_sha256:q.plan_integrity_sha256,request_sha256:q.request_sha256,draft_sha256:q.draft_sha256,evidence_sha256:q.evidence_sha256,
      complete_final_draft_reviewed:true,result_status:'answered',checks:Object.fromEntries(CHECKS.map(key=>[key,correct])),
      basis:'Exact curated source comparison against dm-115 and cc-cmp001-landing-after. No general semantic or external-host certification.'};
  }};
const integratedGate=g.createRuntimeGate(semanticHost),integratedPlan=integratedGate.planRequest(fixtureRequest,{root,owner_records:owners});
function fixtureEvidence(bodyText){return {bb_turn:copy(namingTurn),task_answer:bodyText,evidence_status:'source-grounded',data_basis:context.sources,
  mephisto_status:'no-defect',no_defect_basis:bodyText};}
check('configured runtime permits the corrected bounded draft through existing semantic review',()=>assert(integratedGate.assertDeliverable(integratedPlan,goodDraft,fixtureEvidence(goodBody)).ok));
rejects('correct metadata cannot hide the original wrong roles in the actual draft',()=>{
  integratedGate.assertDeliverable(integratedPlan,g.DEFAULT_OPENER+' '+fixtures.original_bad_role_assignment,fixtureEvidence(fixtures.original_bad_role_assignment));
},'TASK_FIDELITY_FAILURE');
rejects('correct metadata cannot hide the original wrong opening in the actual draft',()=>{
  integratedGate.assertDeliverable(integratedPlan,g.DEFAULT_OPENER+' '+fixtures.original_bad_opening,fixtureEvidence(fixtures.original_bad_opening));
},'TASK_FIDELITY_FAILURE');
check('First Letters binds the current invitation and opens through the named-party gate',()=>{
  const q='Start a new Bookworm Burrows game with First Letters for 1 player.';
  const c=bb.buildBBContext(q,{root});
  assert.equal(c.context_status,'loaded');
  assert.equal(c.intent.player_count,1);
  assert.equal(c.intent.module_id,'bb-first-letters');
  assert.equal(c.startup.opening_owner,'dm-115');
  assert.equal(c.startup.handoff_owner,'dm-119');
  assert.match(c.startup.opening_scope,/cryochambers/);
  assert.equal(c.startup.opening_trial,undefined);
  assert.equal(c.startup.draft_path,undefined);
  assert.deepEqual(c.sources.map(x=>x.path),['polymyth/bookwormburrows/index.html',
    'public/bbinvite/index.html','public/bbinvite/guide/index.html','public/bookwormcard/pdf/books/first-letters-writing-edition.pdf']);
  assert.deepEqual(c.owners.map(row=>row.id),['dm-115','dm-119','dm-047','mlx-954','char-006','dim-034']);
  assert.equal(c.preparation.length,0);
  assert(bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:c.intent.module_id,players:[{id:'reader'}],
    state_kind:'fresh-playthrough',resumed_party_id:null,origin_owner:'dm-115',story_relation:'on-rainbow-ship',
    crossing:'awaiting-party-name',choice_format:'open'},root).ok);
  assert.throws(()=>bb.assertBBTurn(c,{context_sha256:c.integrity_sha256,module_id:c.intent.module_id,players:[{id:'reader'}],
    state_kind:'fresh-playthrough',resumed_party_id:null,origin_owner:'dm-115',story_relation:'in-burrows',
    crossing:'first-entry-rainbow-magic',choice_format:'open'},root),e=>e.code==='BB_PARTY_NAME_REQUIRED');
  const named = bb.buildBBContext(q,{root,party_name:'Lantern Reader'});
  assert(bb.assertBBTurn(named,{context_sha256:named.integrity_sha256,module_id:named.intent.module_id,players:[{id:'reader'}],
    state_kind:'fresh-playthrough',resumed_party_id:null,origin_owner:'dm-115',party_name:'Lantern Reader',
    opening_owner:'dm-115',story_relation:'in-burrows',crossing:'first-entry-rainbow-magic',choice_format:'open'},root).ok);
  assert.equal(bb.buildBBContext('Start a new Dominium Mundi game with 2 players.',{root}),null);
});
check('First Letters resume retains the accepted party position and prior events without a new opening',()=>{
  const q='Resume Bookworm Burrows First Letters.';
  const session={party_id:'test-party',module_id:'bb-first-letters',location:'Test burrow nook',time:'After the paper fold',
    players:[{id:'test-reader'}],accepted_events:[{id:'test-event'}]};
  const c=bb.buildBBContext(q,{root,party_id:session.party_id,session});
  assert.equal(c.context_status,'loaded');
  assert.deepEqual(c.startup.saved_state,session);
  assert.equal(c.startup.journey,null);
  assert.equal(c.startup.opening_scope,null);
  assert.equal(c.startup.new_game_state,null);
  const turn={context_sha256:c.integrity_sha256,module_id:session.module_id,resumed_party_id:session.party_id,
    location:session.location,time:session.time,players:session.players,crossing:'saved-reentry',
    prior_events_sha256:sha(JSON.stringify(session.accepted_events))};
  assert(bb.assertBBTurn(c,turn,root).ok);
  assert.throws(()=>bb.assertBBTurn(c,{...turn,crossing:'first-entry-rainbow-magic'},root),e=>e.code==='BB_REPEATED_CROSSING');
  const wrongParty=bb.buildBBContext(q,{root,party_id:'other-test-party',session});
  assert.equal(wrongParty.context_status,'blocked');
  assert.equal(wrongParty.startup.saved_state,null);
  assert(!JSON.stringify(wrongParty).includes(session.location));
});
check('First Letters access pack and Meaning Library lookup bind the same current sources',()=>{
  const q='Start a new Bookworm Burrows game with First Letters for 1 player.';
  const results=require('./query-meaninglib').search('Bookworm Burrows First Letters',8);
  const pack=require('./build-ai-access-pack').renderPack(q,results,{root});
  const owners=pack.bb_context.owners.map(row=>row.id);
  assert.deepEqual(results.map(row=>row.doc.canonical_id),owners);
  for(const result of results) assert.deepEqual(result.doc.source_bindings,pack.bb_context.sources);
  assert(!pack.markdown.includes('BB_FIRST_LETTERS_2026-11-03/source.json'));
});
const report={schema:'bb-session-context-verification.v1.2026-10-27',checks,passed:checks.length,
  source_bindings:context.sources,scope:'Current-source retrieval, packet generation, explicit state and structural runtime failure tests',
  live_model_playthrough_executed:false,external_chat_host_invocation_verified:false,semantic_gameplay_certified:false};
const reportPath=path.join(root,'scripts/reports/bb-session-context-2026-10-27.json');fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:report.passed,scope:report.scope,live_model_playthrough_executed:false,external_chat_host_invocation_verified:false},null,2));

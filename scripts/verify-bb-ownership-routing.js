#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const bb=require('./lib/bb-session-context'),query=require('./query-meaninglib'),pack=require('./build-ai-access-pack');
const root=path.resolve(__dirname,'..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const cases=JSON.parse(fs.readFileSync(path.join(root,'scripts/fixtures/bb-session-context-cases.json')));
const checks=[];
function check(name,fn){fn();checks.push({name,status:'pass'});}
for(const [star,aliases]of Object.entries({bb:['bb','BB*','BookwormBurrows'],mc:['mc','MC*','ModuleCanon'],cc:['cc','CC*','CampaignCodex']})){
 for(const q of aliases)check('exact identity uses the current file map before old templates '+q,()=>{
  const hits=query.search(q,4),first=hits[0].doc;
  assert.equal(first.canonical_id,star+'-current-identity');assert.equal(first.star_file,star);
  assert.equal(first.source_path,bb.FILE_MAP);assert.equal(first.current_owner,star+'*');
  assert(hits.some(h=>h.doc.canonical_id==='mc-cc-bb-substrate-boundary'));
  assert(hits.every(h=>h.doc.full_body&&sha(h.doc.full_body)===h.doc.body_sha256));
  const c=bb.buildBBContext(q,{root});assert.equal(c.intent.action,'lookup');assert.equal(c.intent.ownership_query,true);
  assert.equal(c.identity.star_file,star);assert(bb.assertBBContext(c,root));
 });
}
for(const q of cases.architecture_questions)check('the actual ownership question retains all three current roles '+q,()=>{
 const hits=query.search(q,5);for(const id of ['mc-cc-bb-substrate-boundary','mc-thank-you-maam','dm-115'])assert(hits.some(h=>h.doc.canonical_id===id));
 const c=bb.buildBBContext(q,{root});assert.equal(c.intent.action,'lookup');
 assert.equal(c.authority.cc,'This party’s accepted playthrough state and history');assert(c.authority.mc.startsWith('Reusable module'));assert(c.authority.bb.startsWith('Game mechanics'));
});
for(const id of ['cc-cmp001-engine-brief','cc-cmp001-canon','cc-cmp001-landing-after'])check('an exact preserved dossier identifier resolves the complete MC record '+id,()=>{
 const first=query.search(id,1)[0].doc;
 assert.equal(first.canonical_id,id);assert.equal(first.current_owner,'mc*');assert.equal(first.source_path,bb.MODULE_SOURCE);
 assert(first.full_body.length>200);assert.equal(sha(first.full_body),first.body_sha256);
});
check('the actual saved player remains a CC record',()=>{
 const id='cc-cmp001-party-oscar',dossier=JSON.parse(fs.readFileSync(path.join(root,bb.MODULE_SOURCE)));
 assert(!dossier.records.some(e=>e.id===id));assert(dossier.retained_in_cc.some(e=>e.id===id));
 const first=query.search(id,1)[0].doc;assert.equal(first.id,'cc:'+id);assert.equal(first.star_file,'cc');assert.notEqual(first.current_owner,'mc*');
});
check('legacy search previews carry the current routing before the old body',()=>{
 const index=JSON.parse(fs.readFileSync(path.join(root,'hf_export/search/meaninglib_search_index.json')));
 const docs=index.docs.filter(d=>d.star_file==='cc'&&d.current_status.startsWith('CURRENT ROUTING.'));
 assert.equal(docs.length,185);
 for(const d of docs)assert(d.preview.startsWith(d.current_status));
});
check('complete BB context precedes the long writing bundle and ranked excerpts',()=>{
 const q=cases.architecture_questions.at(-1),out=pack.renderPack(q,pack.search(q,8));
 assert(out.markdown.indexOf('## BB SESSION CONTEXT')<out.markdown.indexOf('## COMPLETE CURRENT WRITING SOURCES'));
 assert(out.markdown.indexOf('## BB SESSION CONTEXT')<out.markdown.indexOf('## RETRIEVED RULES'));
 assert.equal((out.markdown.match(/^## BB SESSION CONTEXT$/gm)||[]).length,1);
});
check('portable activation states the current split before long bundles',()=>{
 const text=pack.renderActivation();assert(text.indexOf('## BB OWNERSHIP AND STARTUP')<text.indexOf('## COMPLETE CURRENT WRITING SOURCES'));
 for(const s of ['MC* owns reusable Thank You, Ma’am material.','BB* owns game mechanics and play instructions.','CC* records a particular party’s accepted playthrough state and history.','Keep the individual party’s saved state in CC after correcting module ownership.'])assert(text.includes(s));
});
check('the exact new-game continuation carries the original three fictional players',()=>{
 const c=bb.buildBBContext(cases.continued_start,{root,prior_query:cases.original_start});
 assert.equal(c.context_status,'loaded');assert.equal(c.intent.player_count,3);assert.equal(c.intent.demonstration,true);
 assert.equal(c.startup.saved_state,null);assert.equal(c.startup.new_game_state.owner,'cc*');assert.equal(c.startup.default_day,'Sunday');
});
check('unrelated questions and unknown legacy records retain their existing scope',()=>{
 assert.equal(bb.buildBBContext('What is a Turkish coffee pot?',{root}),null);
 const index=JSON.parse(fs.readFileSync(path.join(root,'hf_export/search/meaninglib_search_index.json')));
 assert.equal(bb.controlledSearch('cc-cmp999-unreviewed-record',index,root),null);
});
const result={schema:'bb-ownership-routing-verification-v1',checks,passed:checks.length,
 scope:'Exact identity and ownership retrieval, preserved identifiers, party separation, complete-context ordering and new-game continuation',
 live_model_playthrough_executed:false,external_chat_host_invocation_verified:false};
fs.writeFileSync(path.join(root,'scripts/reports/bb-ownership-routing-2026-10-29.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({passed:result.passed,scope:result.scope,live_model_playthrough_executed:false,external_chat_host_invocation_verified:false},null,2));

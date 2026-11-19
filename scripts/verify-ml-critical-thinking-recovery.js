#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {KEY,BASE,ID,sha,amendment,projectRecoveryPredecessor,currentRecoveryArtifactHash,equalEntries}=require('./lib/critical-thinking-recovery-binding');
const {OWNER_ID,buildCriticalThinkingContext,renderCriticalThinkingContext}=require('./lib/critical-thinking-context');
const {createConceptControls,CONTEXT_SCHEMA}=require('./lib/mephistodata-concept-application');
const {canonicalEntrySha}=require('./lib/mephistodata-runtime-gate');
const {search}=require('./query-meaninglib');
const root=path.resolve(__dirname,'..'),read=p=>require('./lib/preserved-payload').readArchivePath(root,p);
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),u=amendment(manifest);assert(u);
const c=JSON.parse(read(u.preservation_contract));assert.equal(sha(read(u.preservation_contract)),u.contract_sha256);
assert.equal(c.predecessor_sha256,BASE);assert.equal(c.canonical_archive_library_file_id,ID);assert.equal(c.input_version,28);
const before=JSON.parse(read(c.canonical_before.path)),after=JSON.parse(read(c.canonical_after.path));
assert.equal(sha(read(c.canonical_before.path)),c.canonical_before.sha256);assert.equal(sha(read(c.canonical_after.path)),c.canonical_after.sha256);
const current=require('./lib/ml-writing-reconciliation-release-binding').projectCanonicalPredecessor(parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString()),manifest);
assert.equal(current.length,1276);assert.equal(before.length,1275);assert(equalEntries(current,after));assert(equalEntries(projectRecoveryPredecessor(current,root,{requireCurrent:true}),before));
const key=e=>e.id||e.s+'\0'+e.t,old=new Map(before.map(e=>[key(e),e])),now=new Map(current.map(e=>[key(e),e]));
assert.equal(now.size,current.length);assert.equal(current.filter(e=>!old.has(key(e))).length,1);let extended=0;
for(const b of before){const n=now.get(key(b));assert(n,'Original owner lost '+b.t);if(JSON.stringify(b)!==JSON.stringify(n)){extended++;assert(n.b.startsWith(b.b),'Original body lost '+b.t);assert.deepEqual({...n,b:b.b},b,'An unrelated field changed '+b.t);}}
assert.equal(extended,7);
const entry=now.get(OWNER_ID);assert.equal(entry.t,'Critical thinking');
for(const needle of ['John Dewey','Robert H. Ennis','Facione','reflective thought','attributed retrieval summaries','original build and full canonical wording remain unavailable','TRINITY AND NEO STATUS','no completed finder'])assert(entry.b.includes(needle),'Missing source/status boundary '+needle);
const ctx=buildCriticalThinkingContext('ML* critical thinking externalized dialectic',{root});assert.equal(ctx.owners.length,7);
for(const row of ctx.owners){const e=current.find(e=>e.id&&e.id===row.id)||current.find(e=>e.s===row.section&&e.t===row.title);assert(e);assert.equal(row.body,e.b);assert.equal(row.canonical_record_sha256,sha(JSON.stringify(e)));assert(renderCriticalThinkingContext(ctx).includes(e.b));}
assert.equal(buildCriticalThinkingContext('general question about gardening',{root}),null);
for(const q of ['critical thinking','critical-thinking','"critical thinking"'])assert.equal(search(q,8)[0].doc.id,OWNER_ID,'Wrong retrieval owner '+q);
const {renderPack}=require('./build-ai-access-pack');const pack=renderPack('ML* critical thinking',search('ML* critical thinking',8));
assert.equal(pack.critical_thinking_context.owners.length,7);for(const e of ctx.owners)assert(pack.markdown.includes(e.body),'Access pack truncated '+e.title);
let reciprocal=0;
for(const row of ctx.owners.slice(1)){assert(row.body.includes('https://seminarschools.com/polymyth/methodologylist/methodology/#'+OWNER_ID));reciprocal++;}
let physical=0;for(const match of entry.b.matchAll(/https:\/\/seminarschools\.com\/polymyth\/methodologylist\/[^\s]+/g)){
 const url=new URL(match[0]);const rel=url.pathname.replace(/^\//,'')+'index.html';assert(read(rel).toString().includes('id="'+url.hash.slice(1)+'"'),'Broken concept permalink '+url.href);physical++;
}assert.equal(physical,6);
for(const rel of ['polymyth/methodologylist.txt','polymyth/methodologylist-methodology.txt'])assert(read(rel).toString().includes(entry.b),'Missing text owner '+rel);
assert(read('public/polymyth/methodologylist/index.html').equals(read('polymyth/methodologylist/index.html')));
assert(read('public/polymyth/methodologylist/methodology/index.html').equals(read('polymyth/methodologylist/methodology/index.html')));
const frames=JSON.parse(read(c.primary_source_frames.path));assert.equal(frames.sources.length,3);assert.equal(sha(read(c.primary_source_frames.path)),c.primary_source_frames.sha256);
assert.equal(c.original_v11_bytes_recovered,false);assert.equal(u.full_site_certification_passed,false);assert.equal(u.live_model_playthrough_executed,false);
for(const f of c.pdfs)assert.equal(sha(read(f.path)),currentRecoveryArtifactHash(manifest,f.path,f.sha256),'Unbound PDF follow-up '+f.path);
const prior=JSON.parse(read(c.predecessor_release_manifest.path)),projected=structuredClone(require('./lib/audit-repair-release-binding').projectHistoricalMetadata(manifest));delete projected.conversation_synthesis_2026_10_27[KEY];delete projected.audit_repair_2026_10_29;delete projected.polymythcal_repair_as_of;assert.deepEqual(projected,prior,'Historical release fields changed');
const oldInventory=JSON.parse(read(c.predecessor_package_inventory.path)),oldIndex=JSON.parse(read(c.payload_index.path));
const registerPath='polymyth/methodologylist/mephistodata-register-fixtures.json';
const registerBefore=JSON.parse(require('./lib/preserved-payload').readPreservedPayload(root,oldIndex.payloads[oldInventory.files.find(f=>f.path===registerPath).sha256])),registerNow=JSON.parse(read(registerPath));
assert.deepEqual(registerNow.fixtures,registerBefore.fixtures,'Register fixture cases changed');assert.deepEqual(registerNow.source.spans,registerBefore.source.spans,'Register source spans changed');
assert.equal(registerNow.source.path,registerBefore.source.path);assert.equal(registerNow.source.allowed_root,registerBefore.source.allowed_root);
for(const [rel,h]of Object.entries(u.artifact_sha256))assert.equal(sha(fs.readFileSync(path.join(root,rel))),currentRecoveryArtifactHash(manifest,rel,h),'Stale recovery artifact '+rel);
let hostile=0;
for(const mutate of [es=>es.splice(es.findIndex(e=>e.id===OWNER_ID),1),es=>es.push(structuredClone(es[0])),es=>{es.find(e=>e.t==='Hegelianegirl').b+=' forged';},es=>{es.find(e=>e.t==='Arendtianfeminism').b=old.get(key(es.find(e=>e.t==='Arendtianfeminism'))).b;}]){const bad=structuredClone(current);mutate(bad);assert.throws(()=>projectRecoveryPredecessor(bad,root,{requireCurrent:true}));hostile++;}
assert.throws(()=>projectRecoveryPredecessor(before,root,{requireCurrent:true}));hostile++;
const invalid=structuredClone(manifest);invalid.conversation_synthesis_2026_10_27[KEY].input_version=27;assert.throws(()=>amendment(invalid));hostile++;
const first=Object.keys(u.predecessor_artifact_sha256)[0],missing=structuredClone(manifest);delete missing.conversation_synthesis_2026_10_27[KEY].artifact_sha256[first];assert.throws(()=>currentRecoveryArtifactHash(missing,first,u.predecessor_artifact_sha256[first]));hostile++;
for(const values of [current.filter(e=>e.t!=='Hegelianegirl'),[...current,structuredClone(entry)]]){assert.throws(()=>buildCriticalThinkingContext('critical thinking',{root,entries:values}));hostile++;}
// Use the existing source-bound application controls. A historical assistant
// summary cannot silently become a user-authored defining condition.
const controls=createConceptControls({reject:(code,message)=>{throw Object.assign(Error(message),{code});},sha256:sha,deepFreeze:x=>x,canonicalEntrySha});
const text=controls.ownerText(entry),ref=q=>{const start=text.indexOf(q);assert(start>=0);return {source_id:'critical-owner',start,end:start+q.length,quote:q};};
const source={id:'critical-owner',kind:'canonical-record',locator:'polymyth/methodologylist/index.html#'+OWNER_ID,version:u.generated_at,text,sha256:sha(text),authority:'canonical-definition',author:'canonical',owner:{id:OWNER_ID,semantic_sha256:canonicalEntrySha(entry)}};
const context={schema_version:CONTEXT_SCHEMA,scope:'Source binding of the recovered definition owner',coverage_basis:'One complete current owner',limitations:'Structural source/authority test. No fresh-case semantic classification is certified.',mode:'selected',sources:[source],nonapplications:[],obligations:[{id:'critical-lens',concept:'Critical thinking',scope:'Definition/source separation',selection_basis:'The frozen task requests this owner',definition_limits:'The three lenses and project proposal keep distinct authority',depends_on:[],definition_refs:[ref('The three source lenses below retain their own wording and purposes.')],criterion_refs:[ref('Separate each source definition, the attributed author request, a supported project application and any unresolved mapping.')],evidence_refs:[],prior_ruling_refs:[]}]};
controls.validateContext(context,current);let sourceHostile=0;
for(const mutate of [x=>{x.sources[0].owner.semantic_sha256='0'.repeat(64);},x=>{x.obligations[0].definition_refs[0].start++;},x=>{x.sources[0].authority='user-ruling';x.sources[0].author='assistant';},x=>{x.sources[0].authority='source-claim';x.sources[0].author='external';}]){const bad=structuredClone(context);mutate(bad);assert.throws(()=>controls.validateContext(bad,current));sourceHostile++;}
let payloads=0,masters=0;if(!process.argv.includes('--sources-pending')){
 const index=JSON.parse(read(c.payload_index.path));assert.equal(sha(read(c.payload_index.path)),currentRecoveryArtifactHash(manifest,c.payload_index.path,c.payload_index.sha256));assert.equal(index.source_archive_sha256,BASE);
 const inventory=JSON.parse(read(c.predecessor_package_inventory.path));const list=[...inventory.files,{path:'PACKAGE_CONTENTS_SHA256.json',sha256:sha(read(c.predecessor_package_inventory.path))}];const seen=new Set();
 for(const f of list){const obj=index.payloads[f.sha256];assert(obj,'Missing original source route '+f.path);if(!seen.has(f.sha256)){assert.equal(sha(require('./lib/preserved-payload').readPreservedPayload(root,obj)),f.sha256,'Lost original v28 bytes '+f.path);seen.add(f.sha256);}assert(fs.existsSync(path.join(root,f.path)),'Original path removed '+f.path);if(f.path.startsWith('EDITABLE_MASTERS/')){assert.equal(sha(read(f.path)),f.sha256);masters++;}payloads++;}
 assert.equal(payloads,22022);assert.equal(masters,116);
}
console.log(JSON.stringify({passed:true,canonical_entries:current.length,prior_owners_preserved:before.length,existing_owners_extended:extended,new_owners:1,primary_definition_frames:3,full_owner_context_records:ctx.owners.length,reciprocal_concept_links:reciprocal,physical_concept_permalinks:physical,keyword_queries_verified:3,recovery_mutations_rejected:hostile,source_authority_mutations_rejected:sourceHostile,recovery_stage_pdf_versions_preserved:2,current_pdf_follow_up_applied:Boolean(u.follow_up_writing_boxes_2026_10_27),v28_payload_references_verified:payloads,editable_masters_unchanged:masters,source_preservation_verified:!process.argv.includes('--sources-pending'),fresh_semantic_application_verified:false,original_v11_bytes_recovered:false,live_gameplay_verified:false,full_site_certification_passed:false},null,2));

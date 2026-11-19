#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {KEY,BASE,ID,sha,amendment,currentSynthesisArtifactHash,projectSynthesisPredecessor,equalEntries}=require('./lib/conversation-synthesis-release-binding');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {projectRecoveryPredecessor,currentRecoveryArtifactHash}=require('./lib/critical-thinking-recovery-binding');
const root=path.resolve(__dirname,'..'),read=p=>require('./lib/preserved-payload').readArchivePath(root,p);
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),u=amendment(manifest);assert(u);
const c=JSON.parse(read(u.preservation_contract));assert.equal(sha(read(u.preservation_contract)),u.contract_sha256);
assert.equal(c.predecessor_sha256,BASE);assert.equal(c.canonical_archive_library_file_id,ID);assert.equal(c.input_version,27);
const before=JSON.parse(read(c.canonical_before.path)),after=JSON.parse(read(c.canonical_after.path));
assert.equal(sha(read(c.canonical_before.path)),c.canonical_before.sha256);assert.equal(sha(read(c.canonical_after.path)),c.canonical_after.sha256);
const live=parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString());
const current=projectRecoveryPredecessor(live,root,{requireCurrent:true});
assert(equalEntries(current,after));assert.equal(current.length,1275);assert.equal(before.length,1271);
assert(equalEntries(projectSynthesisPredecessor(current,root,{requireCurrent:true}),before));
const key=e=>e.id||e.s+'\0'+e.t,old=new Map(before.map(e=>[key(e),e])),now=new Map(current.map(e=>[key(e),e]));
assert.equal(now.size,current.length);assert.equal(current.filter(e=>!old.has(key(e))).length,4);
let changed=0;for(const b of before){const n=now.get(key(b));assert(n,'Missing original canonical owner '+b.t);if(JSON.stringify(b)!==JSON.stringify(n))changed++;}
assert.equal(changed,11);
for(const source of c.source_canonical_entries){
 assert.equal(sha(read(source.path)),source.sha256);const entries=JSON.parse(read(source.path));
 for(const e of entries){
  const b=old.get(key(e)),n=now.get(key(e));assert(n,'Lost branch owner '+source.branch+' '+e.t);
  if(!b){assert.deepEqual(n,e,'Changed added branch owner '+e.t);continue;}
  for(const field of new Set([...Object.keys(b),...Object.keys(e)])){
   if(JSON.stringify(b[field])===JSON.stringify(e[field]))continue;
   if(typeof e[field]==='string'&&typeof b[field]==='string'&&e[field].startsWith(b[field])){
    assert(n[field].startsWith(b[field]),'Lost original prefix '+e.t+' '+field);
    assert(n[field].includes(e[field].slice(b[field].length)),'Lost exact branch addition '+source.branch+' '+e.t+' '+field);
   }else assert.deepEqual(n[field],e[field],'Unreconciled branch field '+e.t+' '+field);
  }
 }
}
const full=read('polymyth/methodologylist.txt').toString();
for(const e of current){assert(full.includes(e.b),'Text export lost owner '+e.t);if(fs.existsSync(path.join(root,'polymyth/methodologylist-'+e.s+'.txt')))assert(read('polymyth/methodologylist-'+e.s+'.txt').toString().includes(e.b),'Section export lost owner '+e.t);}
const ironman=current.find(e=>e.t==='Ironmanning');assert(ironman.b.includes('Apply full charity to everyone'));
const sabachtan=current.find(e=>e.t==='Sabachtan gnosticism');assert(sabachtan.b.includes('AS IF')||sabachtan.b.includes('as-if intention'));assert(sabachtan.b.includes('FULL CHARITY FOR EVERYONE'));
const snake=current.find(e=>e.t==='Snakelogic');assert(snake.b.includes('The observable root is criterion substitution.'));
assert(current.find(e=>e.id==='coreplus-handler-mephistodata-execution-gates-2026-08-26').b.includes('CRITERION SUBSTITUTION BAN'));
assert(current.find(e=>e.id==='method-ouroborossyntheses-2026-08-23').b.includes('SERPENT AND SUN RESEARCH COMPARISON'));
assert.equal((current.find(e=>e.id==='citation-synthesis-reading-list-2026-10-27').b.match(/^\d+\. /gm)||[]).length,580);
const creator=JSON.parse(read('bookwormcard/creation-content.json'));assert.equal(creator.questionBank.length,120);
const canonInventory=c.input_inventories.find(x=>x.branch==='bb-startup-v26');assert(canonInventory);
const v26=JSON.parse(read(canonInventory.path));let masters=0;
for(const f of v26.files){
 assert(fs.existsSync(path.join(root,f.path)),'Lost v26 file '+f.path);
 if(f.path.startsWith('EDITABLE_MASTERS/')){assert.equal(sha(read(f.path)),f.sha256,'Editable master changed '+f.path);masters++;}
}
assert.equal(masters,116);
for(const [p,h]of Object.entries(u.artifact_sha256))assert.equal(sha(fs.readFileSync(path.join(root,p))),currentRecoveryArtifactHash(manifest,p,h),'Unbound combined-stage artifact '+p);
assert.equal(sha(read('CHARTER.txt')),v26.files.find(f=>f.path==='CHARTER.txt').sha256);
let sourcePayloads=0,preservedVariants=0;
if(!process.argv.includes('--sources-pending')){
 const objectIndex=JSON.parse(read(c.object_index));
 assert.equal(objectIndex.schema,'conversation-synthesis-payload-preservation-v1');
 const objects=objectIndex.payloads,cache=new Map();
 const digest=o=>{const k=(o.encoding||'raw')+' '+o.path+' '+(o.key||'');if(!cache.has(k))cache.set(k,sha(require('./lib/preserved-payload').readPreservedPayload(root,o)));return cache.get(k);};
 for(const source of c.input_inventories){
  assert.equal(sha(read(source.path)),source.sha256);const inventory=JSON.parse(read(source.path));assert.equal(inventory.files.length,source.payload_count);
  for(const f of inventory.files){sourcePayloads++;const object=objects[f.sha256];assert(object,'No preservation route for source payload '+source.branch+' '+f.path);assert.equal(digest(object),f.sha256,'Lost original branch bytes '+source.branch+' '+f.path);}
 }
 preservedVariants=objectIndex.preserved_object_count;
}
// Negative tests retain enforcement after the branch projections are combined.
let hostile=0;
for(const mutate of [es=>es.pop(),es=>es.push(structuredClone(es[0])),es=>{es.find(e=>e.t==='Snakelogic').b+=' forged';},es=>{es.find(e=>e.t==='Sabachtan gnosticism').b=old.get(key(es.find(e=>e.t==='Sabachtan gnosticism'))).b;},es=>{es.find(e=>e.id==='citation-synthesis-reading-list-2026-10-27').b=es.find(e=>e.id==='citation-synthesis-reading-list-2026-10-27').b.replace(/^580\..+$/m,'');}]){
 const bad=structuredClone(current);mutate(bad);assert.throws(()=>projectSynthesisPredecessor(bad,root,{requireCurrent:true}));hostile++;
}
assert.throws(()=>projectSynthesisPredecessor(before,root,{requireCurrent:true}));hostile++;
const invalid=structuredClone(manifest);invalid[KEY].input_version=25;assert.throws(()=>amendment(invalid));hostile++;
const first=Object.keys(u.artifact_sha256)[0],missing=structuredClone(manifest);delete missing[KEY].artifact_sha256[first];assert.throws(()=>currentSynthesisArtifactHash(missing,first,u.source_artifact_sha256[first][0]));hostile++;
const result={passed:true,canonical_entries:live.length,synthesis_stage_entries:current.length,scope:'Seven recovered input branches at the verified synthesis stage, projected through the current follow-up',original_owners_preserved:before.length,changed_existing_owners:changed,added_owners:4,editable_masters_unchanged:masters,citation_positions_preserved:580,optional_questions_preserved:120,source_payloads_verified:sourcePayloads,preserved_variant_objects:preservedVariants,hostile_mutations_rejected:hostile,source_bytes_verified:!process.argv.includes('--sources-pending'),fresh_chat_gameplay_verified:false,unseen_conversation_coverage_verified:false};
console.log(JSON.stringify(result,null,2));

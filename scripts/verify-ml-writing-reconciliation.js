'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {buildWritingContext}=require('./lib/writing-rule-context');
const binding=require('./lib/ml-writing-reconciliation-release-binding');
const root=path.resolve(__dirname,'..'),base='UPDATE_SOURCES/ML_WRITING_RECONCILIATION_2026-10-29/';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p));
const release=json('RELEASE_MANIFEST.json'),update=binding.amendment(release);assert(update);
assert.equal(update.method_release_promoted,false);assert.equal(update.deployment_performed,false);
const entries=parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString());
const baseline=json(base+'canonical-baseline.json').records,changes=json(base+'canonical-changes.json').changes;
assert.equal(entries.length,1276);assert.equal(changes.length,3);assert.equal(baseline.length,entries.length);
let changed=0;
for(let i=0;i<entries.length;i++){
 const e=entries[i],b=baseline[i];assert.equal(e.id||null,b.id);assert.equal(e.s,b.section);assert.equal(e.t,b.title);
 const c=changes.find(x=>x.id&&x.id===e.id);
 if(c){assert.deepEqual(e,c.after);assert.equal(sha(JSON.stringify(c.before)),b.sha256);assert(e.b.startsWith(c.before.b),'Original body lost '+e.id);changed++;}
 else assert.equal(sha(JSON.stringify(e)),b.sha256,'Unapproved canonical change '+e.t);
}
assert.equal(changed,3);
const preservation=binding.receipt(release,'preservation');assert.equal(preservation.payloads.length,23234);
let masters=0;const cache=new Map();
for(const row of preservation.payloads){
 const key=row.storage_path+'\0'+(row.storage_encoding||'raw');
 let record=cache.get(key);
 if(!record){const raw=binding.readPredecessorFile(release,row.path);record={bytes:raw.length,sha256:sha(raw)};cache.set(key,record);}
 assert.equal(record.bytes,row.bytes,row.path);assert.equal(record.sha256,row.sha256,row.path);
 if(row.path.startsWith('EDITABLE_MASTERS/')){assert.equal(sha(read(row.path)),row.sha256);masters++;}
}
assert.equal(masters,116);
const corpus=json(base+'reviewed-corpus-reading.json');assert.equal(corpus.sheets.length,16);assert.equal(corpus.formula_count,398);assert.equal(corpus.formula_execution_performed,false);assert.equal(sha(read(corpus.source)),corpus.sha256);assert.equal(corpus.sha256,'bc653770de1aed50903378f33ffacf924ab3a6e36f79199153cd9670ea3cf6f9');
assert.equal(corpus.sheets.reduce((n,s)=>n+s.cells.length,0),9010);
function walk(p){return fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);}
assert.equal(walk(path.join(root,'EDITABLE_MASTERS')).length,117);
const context=buildWritingContext({root});assert.equal(context.current_sources.length,31);assert.equal(context.provenance_sources.length,4);
assert.deepEqual(json('polymyth/methodologylist-writing.json'),context);
assert.deepEqual(json('hf_export/data/manifest/writing-rule-context.json'),context);
assert.deepEqual(json('hf_export/ai_access_pack/latest_access_pack.json').writing_context,context);
for(const rel of ['polymyth/methodologylist-writing.txt','hf_export/data/manifest/writing-rule-reading.txt','polymyth/mephistodata-activation.md','hf_export/ai_access_pack/MEPHISTODATA_ACTIVATION.md','hf_export/ai_access_pack/latest_access_pack.md']){
 const s=read(rel).toString();for(const e of context.current_sources){assert(s.includes(e.body),'Incomplete writing source '+rel+' '+e.title);assert(s.includes(e.scope));if(e.current_status)assert(s.includes(e.current_status));if(e.source_extension)assert(s.includes(e.source_extension));}
}
const docs=json('hf_export/search/meaninglib_search_index.json').docs,cc=docs.filter(x=>x.star_file==='cc'&&x.current_status?.includes('mc-thank-you-maam'));
assert.equal(cc.length,185,'Reusable CC records lack current MC owner routing');
assert(read('polymyth-file-map.txt').toString().includes('mc-thank-you-maam'));
const catalog=json('data/polymyth-coherence-version-catalog.json');assert.equal(catalog.established_version,'5.1.2');assert.equal(catalog.latest_candidate_version,'6.15.0');assert.equal(catalog.archived_workbooks.length,10);
let variants=0;for(const v of catalog.archived_workbooks){assert.equal(v.release_authorized,false);for(const a of v.variants){assert.equal(a.formula_execution_performed,false);for(const p of a.copy_paths){const b=read(p);assert.equal(b.length,a.bytes);assert.equal(sha(b),a.sha256);assert(!fs.existsSync(path.join(root,'public',p)));}variants++;}}
assert.equal(variants,16);
for(const p of ['polymyth/coherence/Polymyth_Coherence_Assessment_Instrument_V5.1.2.xlsx','polymyth/coherence/Polymyth_Coherence_AI_Application_Protocol_V5.1.2.md','polymyth/coherence/Polymyth_Coherence_Assessment_Schema_V5.1.2.json','bookwormcard.pdf','bookwormcard-more.pdf','CHARTER.txt'])assert.equal(sha(read(p)),require('./lib/bookwormcard-wording-release-binding').currentArtifactHash(release,p,sha(binding.readPredecessorFile(release,p))),p);
binding.projectedManifest(release);binding.publicReceipt(release);
assert(read('START_HERE_CURRENT_RELEASE.md').toString().includes('version 34'));
console.log(JSON.stringify({passed:true,canonical_records:entries.length,canonical_owners_changed:changed,full_current_writing_sources:31,earlier_provenance_routes:4,mc_routed_legacy_cc_sources:cc.length,archival_version_groups:10,archival_variants:variants,predecessor_payloads_verified:preservation.payloads.length,original_editable_masters_unchanged:masters,new_native_master:corpus.source,deployed:false,method_release_promoted:false,external_ai_compliance_verified:false}));

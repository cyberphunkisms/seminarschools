'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {KEY,BASE,CONTRACT,sha,currentCharityArtifactHash,loadContract,projectCharityPredecessor}=require('./lib/ml-charity-stone-release-binding');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p));
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),u=manifest[KEY];
assert(u);assert.equal(u.input_version,25);assert.equal(u.predecessor_sha256,BASE);
const c=loadContract(ROOT,manifest);
assert(Array.isArray(c.baseline_payloads));assert.equal(c.baseline_payloads.length,21602);
const historical=require('./lib/audit-repair-release-binding').projectHistoricalMetadata(manifest);
for(const [key,hash]of Object.entries(c.prior_release_fields))assert.equal(sha(JSON.stringify(historical[key])),hash,'Historical release field changed '+key);
let masters=0;
for(const old of c.baseline_payloads){
 assert(fs.existsSync(path.join(ROOT,old.path)),'Lost predecessor path '+old.path);
 if(old.path==='RELEASE_MANIFEST.json')continue;
 const mapped=u.predecessor_artifact_sha256[old.path];
 if(mapped)assert.equal(mapped,old.sha256,'Wrong predecessor artifact hash '+old.path);
 assert.equal(sha(read(old.path)),currentCharityArtifactHash(manifest,old.path,old.sha256),'Unlisted predecessor mutation '+old.path);
 if(old.path.startsWith('EDITABLE_MASTERS/')){masters++;assert(!mapped,'Editable master changed '+old.path);}
}
assert.equal(masters,116);assert.equal(sha(read('CHARTER.txt')),c.protected_CORE_sha256);
for(const [relative,hash]of Object.entries(u.artifact_sha256))assert.equal(sha(read(relative)),currentCharityArtifactHash(manifest,relative,hash),'Current artifact mismatch '+relative);
const entries=require('./lib/critical-thinking-recovery-binding').projectRecoveryPredecessor(parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString()),ROOT,{requireCurrent:true});
assert.equal(entries.length,1275);
const predecessor=projectCharityPredecessor(entries,ROOT,manifest,{requireCurrent:true});assert.equal(predecessor.length,1271);
const source=JSON.parse(read(c.source));assert.equal(sha(read(c.source)),c.source_record_sha256);
for(const a of source.attachments)assert.equal(sha(read(a.path)),a.sha256,'Original attachment changed');
const ranking=JSON.parse(read('data/author-sources/stone-charity-2026-10-27/citation-synthesis-reading-list.json'));
assert.equal(ranking.count,580);assert.equal(ranking.records.length,580);assert.equal(ranking.omitted_positions.length,0);
assert.equal(ranking.deduplication_performed,false);assert.equal(ranking.reranking_performed,false);
const raw=read('data/author-sources/stone-charity-2026-10-27/citation-synthesis-reading-list-original.md').toString();
const rawRows=[...raw.matchAll(/^(\d+)\.\s+(.+)$/gm)].map(m=>({position:Number(m[1]),text:m[2]}));
assert.equal(rawRows.length,580);
const listEntry=entries.find(e=>e.id==='citation-synthesis-reading-list-2026-10-27');assert(listEntry);
const displayedRows=[...listEntry.b.matchAll(/^(\d+)\.\s+(.+)$/gm)];assert.equal(displayedRows.length,580);
function withoutTracking(record){
 return record.replace(/\]\((https?:\/\/[^)]+)\)/g,(_match,href)=>{
  const parts=href.replace(/[.,;]+$/,'').match(/^([^?#]+)(?:\?([^#]*))?(#.*)?$/);
  const query=new URLSearchParams(parts[2]||'');
  for(const key of [...query.keys()])if(key.toLowerCase().startsWith('utm_'))query.delete(key);
  const suffix=query.toString();return ']('+parts[1]+(suffix?'?'+suffix:'')+(parts[3]||'')+')';
 });
}
ranking.records.forEach((r,i)=>{
 assert.equal(r.position_as_supplied,i+1);assert.equal(r.position_as_supplied,rawRows[i].position);assert.equal(r.record_as_supplied,rawRows[i].text);
 assert.equal(Number(displayedRows[i][1]),i+1);assert.equal(displayedRows[i][2],withoutTracking(r.record_as_supplied),'Canonical reading list lost or altered position '+(i+1));
});
assert.equal(ranking.records.filter(r=>r.placement_uncertain_as_supplied).length,177);
const ironman=entries.find(e=>e.s==='degorgonification'&&e.t==='Ironmanning');
for(const text of ['Apply full charity to everyone','Heidegger','Arendt','Eliade','this is how we deal with everyone, we seperate the ironman they contribute from the strawman they were pontificating about.'])assert(ironman.b.includes(text),'Universal charity lost '+text);
const seminar=entries.find(e=>e.id==='method-connected-seminar-collective-process-control-2026-08-23');
assert(seminar.b.includes('An expanding synthesis through participants and their works enacts the form the argument describes.'));
const note=entries.find(e=>e.id==='analysis-stone-thompson-eliade-notes-2026-10-27');
assert.equal((note.b.match(/^T\d\d\./gm)||[]).length,12);assert.equal((note.b.match(/^M\d\d\./gm)||[]).length,8);
for(const id of ['analysis-stone-thompson-eliade-notes-2026-10-27','citation-synthesis-reading-list-2026-10-27','citation-stone-thompson-eliade-source-ledger-2026-10-27','learnings-stone-form-content-charity-2026-10-27']){
 const entry=entries.find(e=>e.id===id);assert(entry);
 assert(read('polymyth/methodologylist.txt').toString().includes(entry.b),'Text mirror lost body '+id);
 assert(read('polymyth/methodologylist-'+entry.s+'.txt').toString().includes(entry.b),'Section mirror lost body '+id);
}
// Negative probes must reject omitted notes, unapproved edits, duplicate owners
// and broken release bindings rather than silently projecting them away.
assert.throws(()=>projectCharityPredecessor(predecessor,ROOT,manifest,{requireCurrent:true}));
const changed=structuredClone(entries);changed.find(e=>e.id===note.id).b+=' altered';assert.throws(()=>projectCharityPredecessor(changed,ROOT,manifest));
assert.throws(()=>projectCharityPredecessor([...entries.slice(0,-1),entries[0]],ROOT,manifest));
const bad=structuredClone(manifest);bad[KEY].input_version=24;assert.throws(()=>loadContract(ROOT,bad));
const mappedPath=Object.keys(u.predecessor_artifact_sha256)[0],missing=structuredClone(manifest);delete missing[KEY].artifact_sha256[mappedPath];assert.throws(()=>currentCharityArtifactHash(missing,mappedPath,u.predecessor_artifact_sha256[mappedPath]));
console.log('PASS canonical charity and Stone amendment, 8 body appends, 4 new owners, 580 exact reading positions, 177 uncertainty labels, original attachments, 116 unchanged masters, all predecessor payloads, historical release fields and five tamper rejections.');

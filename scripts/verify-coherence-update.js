'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {amendment}=require('./lib/coherence-update-release-binding');
const {readArchivePath}=require('./lib/preserved-payload');
const successor=require('./lib/ml-writing-reconciliation-release-binding');
const root=path.resolve(__dirname,'..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'))),u=amendment(m);assert(u);assert.equal(u.method_release_promoted,false);
const raw=fs.readFileSync(path.join(root,u.preservation_path));assert.equal(sha(raw),u.preservation_sha256);const c=JSON.parse(raw);
assert.equal(c.input_version,33);assert.equal(c.predecessor_sha256,u.predecessor_sha256);assert.equal(c.payloads.length,22641);
const cache=new Map();let masters=0;
for(const r of c.payloads){const key=r.storage_path+'\0'+(r.storage_encoding||'raw');let h=cache.get(key);if(!h){const b=r.storage_encoding==='lossless-reference-v1'?readArchivePath(root,r.storage_path):require('./lib/bookwormcard-wording-release-binding').readPredecessorPath(root,r.storage_path);assert.equal(b.length,r.bytes,r.path);h=sha(b);cache.set(key,h);}assert.equal(h,r.sha256,'Lost v33 payload '+r.path);if(r.path.startsWith('EDITABLE_MASTERS/')){assert.equal(sha(fs.readFileSync(path.join(root,r.path))),r.sha256);masters++;}}
assert.equal(masters,116);
const before=JSON.parse(fs.readFileSync(path.join(root,'UPDATE_SOURCES/COHERENCE_UPDATE_2026-10-29/v33-package-manifest.json')));
for(const rel of ['polymyth/methodologylist/index.html','polymyth/methodologylist/polymyth-coherence-routing-addendum.js','polymyth/coherence/Polymyth_Coherence_Assessment_Instrument_V5.1.2.xlsx','polymyth/coherence/Polymyth_Coherence_AI_Application_Protocol_V5.1.2.md','polymyth/coherence/Polymyth_Coherence_Assessment_Schema_V5.1.2.json','bookwormcard.pdf','bookwormcard-more.pdf']){
 assert.equal(sha(successor.readPredecessorFile(m,rel)),before.files.find(r=>r.path===rel).sha256,'Predecessor canonical stage changed '+rel);
}
const entries=parseSeedWithAddenda(fs.readFileSync(path.join(root,'polymyth/methodologylist/index.html'),'utf8'));assert.equal(entries.length,1276);
for(const f of before.files.filter(f=>f.path.startsWith('polymyth/methodologylist/')&&f.path.endsWith('.js'))){assert.equal(sha(successor.readPredecessorFile(m,f.path)),f.sha256,'Predecessor canonical addendum changed '+f.path);}
const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/polymyth-coherence-version-catalog.json')));assert.equal(catalog.versions.length,12);
let candidates=0;for(const v of catalog.versions.filter(v=>v.archive)){assert.equal(sha(fs.readFileSync(path.join(root,v.archive.path))),v.archive.sha256);assert.equal(v.release_authorized,false);assert(!fs.existsSync(path.join(root,'public',v.archive.path)));candidates++;}
assert.equal(candidates,11);
assert(successor.readPredecessorFile(m,'START_HERE_CURRENT_RELEASE.md').toString('utf8').includes('version 33'));
console.log(JSON.stringify({passed:true,input_version:33,predecessor_payloads_verified:c.payloads.length,editable_masters_unchanged:masters,canonical_records:entries.length,scope:successor.amendment(m)?'v33 payload preservation and exact v34 canonical predecessor stage; current authorized changes require the successor verifier':'current v34 stage',established_instrument_unchanged:true,standalone_pdfs_unchanged:true,recovered_candidate_archives:candidates,method_release_promoted:false,full_site_certification_claimed:false,unseen_conversation_coverage_claimed:false}));

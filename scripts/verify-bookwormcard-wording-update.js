'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const binding=require('./lib/bookwormcard-wording-release-binding');
const root=path.resolve(__dirname,'..'),combined=require('./lib/bookwormcard-combined-release-binding'),currentRelease=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'))),release=combined.projectedManifest(currentRelease),read=p=>combined.readPredecessorPath(root,p),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const update=binding.amendment(release),receipt=binding.receipt(release);assert(update);
binding.projectedManifest(release);
for(const r of receipt.changes){const old=binding.readPredecessorPath(root,r.path);assert.equal(old.length,r.before_bytes);assert.equal(sha(old),r.before_sha256);if(r.after_sha256){const current=read(r.path);assert.equal(current.length,r.after_bytes);assert.equal(sha(current),r.after_sha256);assert.equal(binding.currentArtifactHash(release,r.path,r.before_sha256),r.after_sha256);}}
const previous=JSON.parse(binding.readPredecessorPath(root,'PACKAGE_CONTENTS_SHA256.json'));assert.equal(previous.files.length,23354);
let masters=0;for(const r of previous.files){const b=binding.readPredecessorPath(root,r.path);assert.equal(b.length,r.bytes,r.path);assert.equal(sha(b),r.sha256,r.path);if(r.path.startsWith('EDITABLE_MASTERS/')){assert.equal(sha(read(r.path)),r.sha256);masters++;}}
assert.equal(masters,117);
const current=JSON.parse(read('bookwormcard/creation-content.json')),before=JSON.parse(binding.readPredecessorPath(root,'bookwormcard/creation-content.json'));
for(const key of ['core','identity','routes','extraFields','modules','questionTopics','questionBank'])assert.deepEqual(current[key].map(x=>x.id),before[key].map(x=>x.id),key);
assert.deepEqual(current.groups.map(g=>g.fields.map(f=>f[0])),before.groups.map(g=>g.fields.map(f=>f[0])));
assert.deepEqual(current.evidence,before.evidence);assert.equal(current.evidenceStatement,before.evidenceStatement);
for(let i=0;i<current.questionBank.length;i++){const a=current.questionBank[i],b=before.questionBank[i];assert.deepEqual({...a,prompt:b.prompt},b);}
assert.equal(current.questionBank.length,120);assert.equal(current.questionTopics.length,12);
for(const rel of ['bookwormcard/index.html','bookwormcard/pdf/index.html','bookwormcard/creation-content.json','bookwormcard/pdf/bookwormcard.pdf','bookwormcard/pdf/bookwormcard-more.pdf'])assert(read(rel).equals(read('public/'+rel)),rel);
for(const rel of previous.files.filter(r=>r.path.startsWith('polymyth/methodologylist/')||r.path==='polymyth/bookwormburrows/index.html'||r.path==='CHARTER.txt'||r.path.startsWith('polymyth/coherence/')))assert.equal(sha(read(rel.path)),rel.sha256,'Protected current owner changed '+rel.path);
assert.throws(()=>binding.amendment({...release,[binding.KEY]:{...update,input_version:34}}));
assert.throws(()=>binding.receipt({...release,[binding.KEY]:{...update,receipt_sha256:'0'.repeat(64)}}));
assert.throws(()=>binding.projectedManifest({...release,unlisted_metadata_change:true}));
assert.throws(()=>binding.readPredecessorPath(root,'../escape'));
console.log(JSON.stringify({passed:true,scope:combined.amendment(currentRelease)?'historical v36 wording stage; current combined document verified separately':'current v36 wording stage',input_version:35,predecessor_payloads_verified:previous.files.length,original_integrity_inventory_verified:true,editable_masters_unchanged:masters,question_identities_preserved:120,topic_identities_preserved:12,canonical_owner_changes:0,public_card_parity:true,negative_fixtures_rejected:4,all_conversations_certified:false,human_comprehension_certified:false,deployed:false}));

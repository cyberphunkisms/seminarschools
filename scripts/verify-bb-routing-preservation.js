#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const binding=require('./lib/bb-routing-activation-release-binding');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),receipt=binding.receipt(manifest);
assert(receipt,'Missing BB routing update receipt');assert(binding.projectedManifest(manifest));
const prior=JSON.parse(binding.readPredecessorPath(root,'PACKAGE_CONTENTS_SHA256.json'));
const changes=new Map(receipt.changes.map(r=>[r.path,r]));
let unchanged=0,changed=0,masters=0;
for(const r of prior.files){
 const actual=read(r.path),change=changes.get(r.path);
 if(r.path==='RELEASE_MANIFEST.json'){assert.equal(sha(binding.readPredecessorPath(root,r.path)),r.sha256);changed++;continue;}
 if(change){assert.equal(sha(actual),change.after_sha256,'Changed artifact '+r.path);assert.equal(sha(binding.readPredecessorPath(root,r.path)),r.sha256,'Preserved predecessor '+r.path);changed++;}
 else{assert.equal(actual.length,r.bytes,'Preserved bytes '+r.path);assert.equal(sha(actual),r.sha256,'Preserved artifact '+r.path);unchanged++;}
 if(r.path.startsWith('EDITABLE_MASTERS/')){masters++;assert(!change,'Editable master changed '+r.path);}
}
for(const [p,h]of Object.entries(manifest[binding.KEY].artifact_sha256))assert.equal(sha(read(p)),h,'Update artifact '+p);
for(const r of receipt.canonical_sources)assert.equal(sha(read(r.path)),r.sha256,'Current canonical source '+r.path);
assert.equal(masters,receipt.editable_masters_preserved);
assert(read('polymyth/mephistodata-activation.md').equals(read('public/polymyth/mephistodata-activation.md')));
const current=JSON.parse(read('PACKAGE_CONTENTS_SHA256.json'));
assert.equal(current.file_count,current.files.length);
for(const r of current.files){const raw=read(r.path);assert.equal(raw.length,r.bytes,'Package byte count '+r.path);assert.equal(sha(raw),r.sha256,'Package content '+r.path);}
console.log(JSON.stringify({passed:true,prior_payloads:prior.files.length,unchanged,changed,editable_masters_preserved:masters,current_manifest_files:current.files.length,canonical_sources_unchanged:true},null,2));

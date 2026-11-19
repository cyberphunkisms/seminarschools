#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const g=require('./lib/mephistodata-runtime-gate');
const {KEY,BASE_ARCHIVE,CONTRACT,projectTaskPredecessor}=require('./lib/ml-task-fidelity-release-binding');
const {currentEssayTopicArtifactHash,projectEssayTopicPredecessor}=require('./lib/ml-essay-topic-release-binding');
const ROOT=path.resolve(__dirname,'..'),sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const c=JSON.parse(fs.readFileSync(path.join(ROOT,CONTRACT))),m=JSON.parse(fs.readFileSync(path.join(ROOT,'RELEASE_MANIFEST.json'))),u=m[KEY];
const entries=g.canonicalOwnerRecords(ROOT),copy=v=>JSON.parse(JSON.stringify(v));
function assert(ok,message){if(!ok)throw Error(message);}
function checkOwners(es){const prior=projectTaskPredecessor(es,ROOT),map=new Map(prior.map(e=>[e.s+'\0'+e.t,e]));
 assert(prior.length===c.before_count&&c.before_count===1234&&projectEssayTopicPredecessor(es,ROOT).length===1235,'Canonical population mismatch');
 for(const r of c.canonical_records){const e=map.get(r.section+'\0'+r.title);assert(e&&(e.id||null)===(r.id||null)&&g.canonicalEntrySha(e)===r.semantic_sha256,'Predecessor owner changed: '+r.title);}
}
assert(u&&u.predecessor_archive_sha256===BASE_ARCHIVE,'Archive lineage mismatch');checkOwners(entries);
assert(c.changed_records.length===6&&c.added_records.length===1,'Wrong rule update scope');
const core=entries.find(e=>e.id==='core-personal-rules-current-2026-08-12'),history=entries.find(e=>e.id==='corehistory-portable-core-pre-task-fidelity-2026-10-15');
assert((core.b+'\n').length<=5000&&fs.readFileSync(path.join(ROOT,'CHARTER.txt'),'utf8')===core.b+'\n','Portable CORE mismatch');
assert(sha(history.b+'\n')==='b0461c3b15c4843cdbfba87219a7230435f803f7bb6b598640ca9d096f5e5254','Prior CORE not preserved exactly');
const expanded=entries.find(e=>e.id==='coreplus-portable-core-expanded-handler-2026-08-12');
const cross=expanded.b.slice(expanded.b.indexOf('LOSSLESS PORTABLE COMPRESSION CROSSWALK, 2026-10-15.'));
assert(cross.includes('Ask only if authority/irreducible contradiction/authorship/costly default/choice blocks; exhaust fixes.'),'Displaced blocking-question condition lost');
assert(u.account_wide_instructions_installed===false&&u.external_host_invocation_verified===false&&u.deployment_performed===false,'Unsupported installation or deployment claim');
let unchanged=0,changed=0;
for(const r of c.predecessor_payloads){const p=path.join(ROOT,r.path);assert(fs.existsSync(p)&&fs.lstatSync(p).isFile()&&!fs.lstatSync(p).isSymbolicLink(),'Missing predecessor payload: '+r.path);
 if(['RELEASE_MANIFEST.json','PACKAGE_CONTENTS_SHA256.json'].includes(r.path))continue;
 const hash=sha(fs.readFileSync(p));if(hash===r.sha256){unchanged++;continue;}
 const expected=u.artifact_sha256[r.path]||r.sha256;
 assert((expected===r.sha256||u.predecessor_artifact_sha256[r.path]===r.sha256)&&currentEssayTopicArtifactHash(m,r.path,expected)===hash,'Unbound changed payload: '+r.path);changed++;
}
for(const [rel,digest]of Object.entries(u.artifact_sha256))assert(sha(fs.readFileSync(path.join(ROOT,rel)))===currentEssayTopicArtifactHash(m,rel,digest),'Stale task-fidelity binding: '+rel);
let hostile=0;
for(const mutate of [es=>es.pop(),es=>es.push(copy(es[0])),es=>{es.find(e=>e.t==='Mearsheimer test (two conditions)').b+=' Third condition.';},es=>{es.find(e=>e.t==='Gorgonification').b+=' FORGED';},es=>{es.find(e=>e.id===core.id).b+=' altered';},es=>{es.find(e=>e.id===history.id).b+=' altered';}]){
 const fake=copy(entries);mutate(fake);let rejected=false;try{checkOwners(fake);}catch{rejected=true;}assert(rejected,'Hostile canonical mutation accepted');hostile++;
}
console.log(JSON.stringify({passed:true,current_owners:entries.length,unchanged_predecessor_owners:1228,preserved_predecessor_payloads:c.predecessor_payloads.length,unchanged_payloads:unchanged,bound_changes:changed,hostile_mutations_rejected:hostile,account_wide_installation:false,host_invocation:false},null,2));

#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {KEY,BASE,CONTRACT,currentCriterionArtifactHash,projectCriterionPredecessor}=require('./lib/ml-snakelogic-criterion-release-binding');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const m=JSON.parse(read('RELEASE_MANIFEST.json')),u=m[KEY],c=JSON.parse(read(CONTRACT));
assert(u);assert.equal(u.predecessor_sha256,BASE);assert.equal(u.input_version,26);
const entries=parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString());
const predecessor=projectCriterionPredecessor(entries,root);assert.equal(predecessor.length,1271);
for(const [key,h]of Object.entries(c.prior_release_fields))assert.equal(sha(JSON.stringify(m[key])),h,'Historical release metadata changed '+key);
let unchanged=0,changed=0,masters=0;
for(const f of c.baseline_payloads){
 if(f.path==='RELEASE_MANIFEST.json'||f.path==='PACKAGE_CONTENTS_SHA256.json')continue;
 const actual=sha(read(f.path));assert.equal(actual,currentCriterionArtifactHash(m,f.path,f.sha256),'Unbound changed payload '+f.path);
 if(actual===f.sha256)unchanged++;else changed++;
 if(f.path.startsWith('EDITABLE_MASTERS/')){masters++;assert.equal(actual,f.sha256,'Editable master changed');}
}
for(const [p,h]of Object.entries(u.artifact_sha256))assert.equal(sha(read(p)),currentCriterionArtifactHash(m,p,h),'Criterion artifact changed '+p);
for(const p of c.protected_concept_owners){const e=entries.find(e=>e.s===p.section&&e.t===p.title);assert(e);assert.equal(sha(JSON.stringify(e)),p.semantic_sha256,'Concept definition changed '+p.title);}
const source=JSON.parse(read(u.source));assert.equal(source.adopted_diagnosis,'The observable root is criterion substitution. I keep replacing the requested operation with a familiar kind of criticism, then attach your category name to it.');
const snake=entries.find(e=>e.t==='Snakelogic'),rule=entries.find(e=>e.id==='coreplus-handler-mephistodata-execution-gates-2026-08-26');
assert(snake.b.includes(source.adopted_diagnosis));assert(rule.b.includes('CRITERION SUBSTITUTION BAN, user rule 2026-10-27.'));
const full=read('polymyth/methodologylist.txt').toString();assert(full.includes(source.adopted_diagnosis));assert(full.includes('CRITERION SUBSTITUTION BAN, user rule 2026-10-27.'));
let hostile=0;
for(const mutate of [es=>es.pop(),es=>es.push(structuredClone(es[0])),es=>{es.find(e=>e.t==='Snakelogic').b+=' FORGED';},es=>{es.find(e=>e.t==='Mearsheimer test (two conditions)').b+=' New condition.';},es=>{es.find(e=>e.id===rule.id).b=es.find(e=>e.id===rule.id).b.replace('Never replace','Sometimes replace');}]){const bad=structuredClone(entries);mutate(bad);assert.throws(()=>projectCriterionPredecessor(bad,root));hostile++;}
const first=Object.keys(u.predecessor_artifact_sha256)[0],missing=structuredClone(m);delete missing[KEY].artifact_sha256[first];assert.throws(()=>currentCriterionArtifactHash(missing,first,u.predecessor_artifact_sha256[first]));hostile++;
console.log(JSON.stringify({passed:true,canonical_entries:entries.length,criterion_amendment_changed_existing_owners:2,criterion_amendment_unchanged_existing_owners:1269,unchanged_payloads:unchanged,bound_changes:changed,protected_editable_masters:masters,hostile_mutations_rejected:hostile,semantic_classifier_validation:false,external_host_invocation:false},null,2));

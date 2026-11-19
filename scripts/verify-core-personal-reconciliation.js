#!/usr/bin/env node
'use strict';
const fs=require('fs'),p=require('path'),crypto=require('crypto');
const R=p.resolve(__dirname,'..'),sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const g=require('./lib/mephistodata-runtime-gate');
const {KEY,CONTRACT,projectCorePredecessor,currentCoreArtifactHash}=require('./lib/ml-core-reconciliation-release-binding');
const m=JSON.parse(fs.readFileSync(p.join(R,'RELEASE_MANIFEST.json'))),u=m[KEY],c=JSON.parse(fs.readFileSync(p.join(R,CONTRACT)));
const source=JSON.parse(fs.readFileSync(p.join(R,'UPDATE_SOURCES/CORE_PERSONAL_RULES_USER_BASELINE_RECONCILIATION_2026-10-15.json')));
const es=g.canonicalOwnerRecords(R),core=es.find(e=>e.id==='core-personal-rules-current-2026-08-12');
function assert(ok,msg){if(!ok)throw Error(msg);}
assert(u&&u.input_version===8&&u.portable_CORE_sha256==='5f7431f45c0310f79726bff660aa664394021e477ff0e73f401668138315d1e0','Unverified release identity');
const doc=core.b+'\n';assert(doc.length===4988&&doc.replace(/\n/g,'\r\n').length===4998&&doc.length<=5000,'Exact CORE length mismatch');
assert(sha(doc)===u.portable_CORE_sha256&&source.final_core===core.b&&source.final_document_sha256===sha(doc),'Final CORE is not the audited copy');
assert(fs.readFileSync(p.join(R,'CHARTER.txt'),'utf8')===doc&&fs.readFileSync(p.join(R,'Mephistodata_CORE_Personal_Rules_2026-08-12.md'),'utf8')===doc,'Portable mirrors differ');
const activation=fs.readFileSync(p.join(R,'hf_export/ai_access_pack/MEPHISTODATA_ACTIVATION.md'),'utf8');
assert(activation.split('<!-- BEGIN EXACT CORE -->\n')[1]?.split('\n<!-- END EXACT CORE -->')[0]===core.b,'Activation CORE differs');
assert(source.user_baseline.length===4998&&sha(source.user_baseline)===source.user_baseline_sha256,'User baseline corrupted');
assert(es.find(e=>e.id==='corehistory-user-supplied-personal-rules-baseline-2026-10-15').b===source.user_baseline,'User baseline history differs');
assert(sha(es.find(e=>e.id==='corehistory-portable-core-pre-personal-reconciliation-2026-10-15').b+'\n')==='87f5d52976c66787fc1e9b15b10305ff7c6379d0973d272f7518f6e651bc73c9','Saved predecessor history differs');
let replay=source.user_baseline;for(const op of source.operations){assert(replay.split(op.from).length===2,'Replay source not unique');replay=replay.replace(op.from,op.to);assert(es.some(e=>e.id===op.owner&&e.s!=='corehistory'),'Missing active change owner');}assert(replay===core.b,'Baseline replay differs');
const archive=es.find(e=>e.id==='coreplus-legacy-slot-24').b;
for(const needle of ['newest verified full ZIP','parseability, package class, manifest, counts, content, derived surfaces, and hashes','Filename, date, size','The full archive is primary. Repositories, deployments, and Hugging Face are mirrors.','deployable site plus editable masters unless a subset is explicit','Keep private masters outside public deployment unless authorized.','Ask for that ZIP only when it is genuinely absent.'])assert(archive.includes(needle),'Archive requirement lost: '+needle);
assert(core.b.includes('load coreplus-legacy-slot-24;missing handler blocks dependent work.'),'Archive trigger lost');
const map=es.find(e=>e.id==='coreplus-current-map').b;
assert(map.includes('CORE+ is the complete rule system, CORE Personal Rules together with all expanded rules.')&&!map.includes('When ML* is inactive, use CORE alone.'),'Current naming/applicability remains inconsistent');
assert(!core.b.includes('AI-generated question=>Ouroborosanalyses first.')&&core.b.includes('Named method=>current owner.')&&core.b.includes('ML* ZIP=libfile_08b0551ef0b0819190a92a05888c2118.'),'Named method or primary retrieval boundary failed');
const oa=es.find(e=>e.id==='method-ouroborosanalyses-current-2026-08-23');assert(oa.b.includes('This bounded check does not invoke the full Ouroborosanalyses method.'),'Routine questions still invoke the full method');
assert(es.find(e=>e.id==='corehistory-portable-core-pre-personal-reconciliation-2026-10-15').xc.includes('66c71372cd3b8fbea27b167eb15905600dfc918f7b1c4c53f87f5dfa2b368b01'),'Intermediate CORE history missing');
assert(projectCorePredecessor(es,R).length===1269&&c.changed_records.length===14&&c.added_records.length===2,'Predecessor restoration or synthesis scope differs');
for(const [key,digest]of Object.entries(c.predecessor_manifest_field_sha256)){const currentExpected=c.revision_predecessor.manifest_field_sha256[key]||digest;assert(sha(JSON.stringify(m[key]))===currentExpected,'Earlier manifest field changed without an intervening-version binding: '+key);}
const rp=c.revision_predecessor,priorMap=new Map(rp.canonical_records.map(r=>[r.section+'\0'+r.title,r])),revisionChanges=new Map(rp.changed_records.map(r=>[r.section+'\0'+r.title,r]));
for(const e of es){const {semantic_sha256,...raw}=e,k=e.s+'\0'+e.t,old=revisionChanges.get(k)?.before||raw;assert(priorMap.get(k)?.raw_sha256===sha(JSON.stringify(old)),'Revision predecessor owner changed outside revision: '+e.t);}
for(const [k,digest]of Object.entries(rp.manifest_field_sha256))assert(sha(JSON.stringify(m[k]))===digest,'Revision predecessor manifest field changed: '+k);
for(const r of rp.payloads){const file=p.join(R,r.path);assert(fs.existsSync(file),'Revision predecessor payload missing: '+r.path);if(['RELEASE_MANIFEST.json','PACKAGE_CONTENTS_SHA256.json',CONTRACT].includes(r.path))continue;const hash=sha(fs.readFileSync(file));assert(hash===r.sha256||rp.changed_payloads[r.path]===hash,'Unbound revision predecessor payload revision: '+r.path);}
let unchanged=0,changed=0;
for(const r of c.predecessor_payloads){const file=p.join(R,r.path);assert(fs.existsSync(file)&&fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink(),'Predecessor payload missing: '+r.path);if(['RELEASE_MANIFEST.json','PACKAGE_CONTENTS_SHA256.json'].includes(r.path))continue;const hash=sha(fs.readFileSync(file));if(hash===r.sha256)unchanged++;else{assert(currentCoreArtifactHash(m,r.path,r.sha256)===hash,'Unbound payload change: '+r.path);changed++;}}
for(const [rel,digest]of Object.entries(u.artifact_sha256))assert(sha(fs.readFileSync(p.join(R,rel)))===digest,'Stale reconciliation binding: '+rel);
let hostile=0;
for(const fn of [a=>a.pop(),a=>a.push(JSON.parse(JSON.stringify(a[0]))),a=>{a.find(e=>e.id===core.id).b+=' changed';},a=>{a.find(e=>e.t==='Mearsheimer test (two conditions)').b+=' Third condition';},a=>{a.find(e=>e.id==='corehistory-user-supplied-personal-rules-baseline-2026-10-15').b+=' changed';}]){const fake=JSON.parse(JSON.stringify(es));fn(fake);let rejected=false;try{projectCorePredecessor(fake,R);}catch{rejected=true;}assert(rejected,'Hostile owner mutation accepted');hostile++;}
const {validateCoreLength}=require('./sync-core-personal-rules');validateCoreLength('x'.repeat(5000));let rejected=false;try{validateCoreLength('x'.repeat(5001));}catch{rejected=true;}assert(rejected,'Length limit not enforced');
assert(u.account_wide_instructions_installed===false&&u.external_host_invocation_verified===false&&u.deployment_performed===false,'Unsupported installation claim');
console.log(JSON.stringify({passed:true,canonical_owners:es.length,unchanged_predecessor_owners:1255,changed_owners:14,exact_history_copies:2,replay_operations:source.operations.length,CORE_utf16_units:4988,CORE_crlf_units:4998,preserved_predecessor_paths:c.predecessor_payloads.length,unchanged_payloads:unchanged,bound_changed_payloads:changed,hostile_owner_mutations_rejected:hostile,account_installation_verified:false,host_invocation_verified:false},null,2));

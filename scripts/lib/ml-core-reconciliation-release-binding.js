'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {projectBloomPredecessor}=require('./ml-bloom-bb-release-binding');
const KEY='ml_star_core_reconciliation_2026_10_15';
const BASE_ARCHIVE='c461607dde20056f0ba99bfd96573972e35e2587372c73104173b3065dc10237';
const CONTRACT='data/futureproofing/ml-core-reconciliation-preservation-2026-10-15.json';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function update(m){const u=m[KEY];if(!u)return null;if(u.schema!=='ml-star-core-reconciliation-v1'||u.predecessor_archive_sha256!==BASE_ARCHIVE)throw Error('CORE reconciliation predecessor mismatch');return u;}
function currentCoreArtifactHash(m,rel,expected){const u=update(m);if(!u||!Object.prototype.hasOwnProperty.call(u.predecessor_artifact_sha256,rel))return expected;if(u.predecessor_artifact_sha256[rel]!==expected)throw Error('CORE reconciliation predecessor artifact mismatch: '+rel);const next=u.artifact_sha256[rel];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing CORE reconciliation artifact binding: '+rel);return next;}
// Later authorized notes are projected only for the historical comparison.
// The source pins and exact after hashes prevent this from accepting arbitrary edits.
function projectLaterNotesPredecessor(entries,root,manifest){
 const sources=[
  ['ml_star_operation_first_retrieval_2026_10_17','UPDATE_SOURCES/ML_STAR_OPERATION_FIRST_RETRIEVAL_2026-10-17.json','255005d79172bf3785e94ed502d19360bd950f981bc017651d267be2a0af27bc','operation'],
  ['ml_star_james_war_note_2026_10_17','UPDATE_SOURCES/ML_STAR_JAMES_WAR_NOTE_2026-10-17.json','9b88d6692dec4116ed381f3b08a9ea90ad65b03e891ef7faa2017bf2ecf3b547','research'],
  ['medusa_research_audit_2026_10_18','UPDATE_SOURCES/MEDUSA_FINAL_AUDIT_2026-10-18.json','23528403938d231bd79d396de4ede3bbeb300f7bfe5b3a2f30c3cec7726c802a','medusa']
 ];
 const changes=new Map();
 for(const [key,rel,pin,kind] of sources){
  if(!manifest[key])continue;
  const raw=fs.readFileSync(path.join(root,rel));if(sha(raw)!==pin)throw Error('Later CORE projection source changed: '+rel);
  const source=JSON.parse(raw);let rows;
  if(kind==='operation')rows=source.changed_owners.map(r=>({before:r.before,beforeHash:r.before_sha256,afterHash:r.after_sha256}));
  else if(kind==='research')rows=[{before:source.before_owner,beforeHash:source.before_owner_sha256,afterHash:source.after_owner_sha256}];
  else {const before=source.changed_owner_before,after={...before,b:before.b+'\n\n'+source.owner_body_addition};rows=[{before,beforeHash:sha(JSON.stringify(before)),afterHash:sha(JSON.stringify(after))}];}
  for(const row of rows){
   const owner=row.before.s+'\0'+row.before.t;
   if(changes.has(owner)||sha(JSON.stringify(row.before))!==row.beforeHash||!/^[0-9a-f]{64}$/.test(row.afterHash))throw Error('Invalid later CORE projection record');
   changes.set(owner,row);
  }
 }
 const seen=new Set();const out=entries.map(entry=>{
  const {semantic_sha256,...record}=entry,key=record.s+'\0'+record.t,change=changes.get(key);
  if(!change)return entry;
  if(seen.has(key)||sha(JSON.stringify(record))!==change.afterHash)throw Error('Later CORE projection owner changed: '+record.t);
  seen.add(key);return change.before;
 });
 if(seen.size!==changes.size)throw Error('Missing later CORE projection owner');return out;
}
function projectCorePredecessor(es,root){
 es=projectBloomPredecessor(es,root);
 const m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8')),u=update(m);if(!u)return es;
 es=projectLaterNotesPredecessor(es,root,m);
 const raw=fs.readFileSync(path.join(root,CONTRACT));if(sha(raw)!==u.artifact_sha256[CONTRACT])throw Error('CORE reconciliation contract mismatch');
 const c=JSON.parse(raw);if(c.predecessor_archive_sha256!==BASE_ARCHIVE||es.length!==c.after_count)throw Error('CORE reconciliation population mismatch');
 const prior=new Map(c.canonical_records.map(r=>[r.section+'\0'+r.title,r])),seen=new Set(),out=[];
 let changes=0,additions=0;
 for(const e of es){const {semantic_sha256,...record}=e,key=e.s+'\0'+e.t;if(seen.has(key))throw Error('Duplicate CORE reconciliation owner');seen.add(key);
  const added=c.added_records.find(r=>r.section===e.s&&r.title===e.t);if(added){if(record.id!==added.id||sha(JSON.stringify(record))!==added.after_sha256)throw Error('CORE reconciliation history changed');additions++;continue;}
  const change=c.changed_records.find(r=>r.section===e.s&&r.title===e.t),previous=change?change.before:record,p=prior.get(key);
  if(change){if(sha(JSON.stringify(record))!==change.after_sha256)throw Error('CORE reconciliation amended owner changed: '+e.t);changes++;}
  if(!p||(previous.id||null)!==(p.id||null)||sha(JSON.stringify(previous))!==p.semantic_sha256)throw Error('CORE reconciliation predecessor owner changed: '+e.t);
  out.push(change?change.before:e);
 }
 if(out.length!==c.before_count||changes!==c.changed_records.length||additions!==c.added_records.length)throw Error('Missing CORE reconciliation owner');return out;
}
module.exports={KEY,BASE_ARCHIVE,CONTRACT,currentCoreArtifactHash,projectCorePredecessor};

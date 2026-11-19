'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {currentEssayTopicArtifactHash,projectEssayTopicPredecessor}=require('./ml-essay-topic-release-binding');
const KEY='ml_star_task_fidelity_update_2026_10_15';
const BASE_ARCHIVE='e6efd213a2e93bfebc2d0ed90a9ac0973c318ca8538999d2494badadd7431583';
const CONTRACT='data/futureproofing/ml-task-fidelity-preservation-2026-10-15.json';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function update(m){const u=m[KEY];if(!u)return null;
 if(u.schema!=='ml-star-task-fidelity-v1'||u.predecessor_archive_sha256!==BASE_ARCHIVE)throw Error('Task-fidelity predecessor mismatch');return u;}
function taskArtifactHash(m,relative,expected){
 const u=update(m);if(!u)return expected;
 if(Object.prototype.hasOwnProperty.call(u.predecessor_artifact_sha256||{},relative)){
  if(u.predecessor_artifact_sha256[relative]!==expected&&u.predecessor_declared_artifact_sha256?.[relative]!==expected)throw Error('Task-fidelity predecessor artifact mismatch: '+relative);
  const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing task-fidelity artifact binding: '+relative);return next;
 }return expected;
}
function projectTaskPredecessor(entries,root){
 entries=projectEssayTopicPredecessor(entries,root);
 const m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8')),u=update(m);if(!u)return entries;
 const raw=fs.readFileSync(path.join(root,CONTRACT));if(sha(raw)!==u.artifact_sha256?.[CONTRACT])throw Error('Task-fidelity preservation contract mismatch');
 const c=JSON.parse(raw);if(c.schema!=='ml-star-task-fidelity-preservation-v1'||c.predecessor_archive_sha256!==BASE_ARCHIVE||entries.length!==c.after_count)throw Error('Task-fidelity population mismatch');
 const seen=new Set(),out=[];
 for(const e of entries){const {semantic_sha256,...record}=e,key=e.s+'\0'+e.t;
  if(seen.has(key))throw Error('Duplicate task-fidelity owner');seen.add(key);
  const added=(c.added_records||[]).find(r=>r.section===e.s&&r.title===e.t);
  if(added){if(sha(JSON.stringify(record))!==added.after_sha256)throw Error('Task-fidelity history snapshot changed');continue;}
  const change=c.changed_records.find(r=>r.section===e.s&&r.title===e.t);
  if(change){if(sha(JSON.stringify(record))!==change.after_sha256)throw Error('Task-fidelity changed owner mismatch: '+e.t);out.push(change.before);}
  else out.push(e);
 }
 if(out.length!==c.before_count||!c.changed_records.concat(c.added_records||[]).every(r=>seen.has(r.section+'\0'+r.title)))throw Error('Missing task-fidelity owner');return out;
}
const currentTaskArtifactHash=(m,r,e)=>currentEssayTopicArtifactHash(m,r,taskArtifactHash(m,r,e));
module.exports={KEY,BASE_ARCHIVE,CONTRACT,currentTaskArtifactHash,projectTaskPredecessor};

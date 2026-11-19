'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {currentBookNoteArtifactHash,projectBookNotePredecessor}=require('./ml-book-note-recovery-release-binding');
const KEY='ml_star_canonical_target_lock_update_2026_10_13';
const BASE_ARCHIVE='1a7b9a5143d3f8443a80aef38050d7248b26cf4cd4d712164cdec416c5d7b733';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function currentMLTargetArtifactHash(manifest,relative,expected){
 const u=manifest[KEY];if(!u)return expected;
 if(u.schema!=='ml-star-canonical-target-lock-v1'||u.predecessor_archive_sha256!==BASE_ARCHIVE)throw Error('ML target predecessor mismatch');
 if(Object.prototype.hasOwnProperty.call(u.predecessor_artifact_sha256||{},relative)){
  if(u.predecessor_artifact_sha256[relative]!==expected && u.predecessor_declared_artifact_sha256?.[relative]!==expected)throw Error('ML target predecessor artifact mismatch: '+relative);
  const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('ML target successor artifact missing: '+relative);
  return next;
 }
 return expected;
}
function projectMLTargetPredecessor(entries,root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 const u=manifest[KEY];if(!u)return entries;
 const rel='data/futureproofing/ml-canonical-target-preservation-2026-10-13.json';
 const raw=fs.readFileSync(path.join(root,rel));
 if(sha(raw)!==u.artifact_sha256?.[rel])throw Error('ML target canonical contract hash mismatch');
 const c=JSON.parse(raw);
 if(c.schema!=='ml-star-canonical-target-preservation-v1'||c.predecessor_archive_sha256!==BASE_ARCHIVE||entries.length!==c.after_count)throw Error('ML target canonical population mismatch');
 const seen=new Set(),out=[];
 for(const e of entries){
  const {semantic_sha256,...record}=e,key=e.s+'\u0000'+e.t;
  if(seen.has(key))throw Error('Duplicate ML target canonical owner');seen.add(key);
  const prior=c.changed_records.find(r=>r.section===e.s&&r.title===e.t);
  if(prior){if(sha(JSON.stringify(record))!==prior.after_sha256)throw Error('ML target changed owner mismatch: '+e.t);out.push(prior.before);}
  else out.push(e);
 }
 if(out.length!==c.before_count||!c.changed_records.every(r=>seen.has(r.section+'\u0000'+r.title)))throw Error('Missing ML target owner');
 return out;
}
module.exports={KEY,BASE_ARCHIVE,currentMLTargetArtifactHash:(m,r,e)=>currentBookNoteArtifactHash(m,r,currentMLTargetArtifactHash(m,r,e)),projectMLTargetPredecessor:(es,r)=>projectMLTargetPredecessor(projectBookNotePredecessor(es,r),r)};


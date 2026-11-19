'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {currentMLTargetArtifactHash,projectMLTargetPredecessor}=require('./ml-canonical-target-lock-release-binding');
const {currentBloomArtifactHash}=require('./ml-bloom-bb-release-binding');
const KEY='ml_star_ironman_update_2026_10_09';
const BASE_ARCHIVE='1b9487817382d856ce494ad376a09199438a5f3fac45b689505afa0c0cdcd1f0';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function currentIronmanArtifactHash(manifest,relative,expected){
 const update=manifest[KEY];if(!update)return expected;
 if(update.schema!=='ml-star-ironman-source-fidelity-v1'||update.predecessor_archive_sha256!==BASE_ARCHIVE)throw Error('Ironman predecessor binding mismatch');
 if(Object.prototype.hasOwnProperty.call(update.predecessor_artifact_sha256,relative)){
  if(update.predecessor_artifact_sha256[relative]!==expected)throw Error('Ironman predecessor artifact mismatch: '+relative);
  const next=update.artifact_sha256[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Ironman successor artifact missing: '+relative);
  return next;
 }
 return expected;
}
function projectIronmanPredecessor(entries,root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 if(!manifest[KEY])return entries;
 const rel='data/futureproofing/ml-ironman-preservation-2026-10-09.json';
 const raw=fs.readFileSync(path.join(root,rel));
 if(sha(raw)!==manifest[KEY].artifact_sha256[rel])throw Error('Ironman canonical contract hash mismatch');
 const c=JSON.parse(raw);if(c.predecessor_archive_sha256!==BASE_ARCHIVE||entries.length!==c.after_count)throw Error('Ironman canonical population mismatch');
 const seen=new Set(),out=[];
 for(const e of entries){
  const {semantic_sha256,...record}=e;
  const key=e.s+'\u0000'+e.t;if(seen.has(key))throw Error('Duplicate Ironman successor owner');seen.add(key);
  const known=c.changed_records.find(r=>r.section===e.s&&r.title===e.t);
  if(known){if(sha(JSON.stringify(record))!==known.after_sha256)throw Error('Ironman changed owner mismatch: '+e.t);out.push(known.before);continue;}
  const added=c.added_records.find(r=>r.section===e.s&&r.title===e.t);
  if(added){if(sha(JSON.stringify(record))!==added.after_sha256)throw Error('Ironman added owner mismatch');continue;}
  out.push(e);
 }
 if(out.length!==c.before_count||!c.changed_records.concat(c.added_records).every(r=>seen.has(r.section+'\u0000'+r.title)))throw Error('Missing Ironman owner');
 return out;
}
module.exports={KEY,BASE_ARCHIVE,currentIronmanArtifactHash:(m,r,e)=>currentBloomArtifactHash(m,r,currentMLTargetArtifactHash(m,r,currentIronmanArtifactHash(m,r,e))),projectIronmanPredecessor:(es,r)=>projectIronmanPredecessor(projectMLTargetPredecessor(es,r),r)};

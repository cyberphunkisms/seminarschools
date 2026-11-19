'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {currentTaskArtifactHash,projectTaskPredecessor}=require('./ml-task-fidelity-release-binding');
const KEY='ml_star_book_note_recovery_2026_10_15';
const BASE_ARCHIVE='ff279ad9cc8bdd8373c87ad4f220f420071fadd3f7ac23c253e4ebb97acfbafe';
const CONTRACT='data/futureproofing/ml-book-note-recovery-preservation-2026-10-15.json';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function update(manifest){
 const u=manifest[KEY];if(!u)return null;
 if(u.schema!=='ml-star-book-note-recovery-v1'||u.predecessor_archive_sha256!==BASE_ARCHIVE)throw Error('Book-note recovery predecessor mismatch');
 return u;
}
function currentBookNoteArtifactHash(manifest,relative,expected){
 const u=update(manifest);if(!u)return expected;
 if(Object.prototype.hasOwnProperty.call(u.predecessor_artifact_sha256||{},relative)){
  if(u.predecessor_artifact_sha256[relative]!==expected && u.predecessor_declared_artifact_sha256?.[relative]!==expected)throw Error('Book-note recovery predecessor artifact mismatch: '+relative);
  const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Book-note recovery successor artifact missing: '+relative);
  return next;
 }
 return expected;
}
function projectBookNotePredecessor(entries,root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 const u=update(manifest);if(!u)return entries;
 const raw=fs.readFileSync(path.join(root,CONTRACT));
 if(sha(raw)!==u.artifact_sha256?.[CONTRACT])throw Error('Book-note recovery contract hash mismatch');
 const c=JSON.parse(raw);
 if(c.schema!=='ml-star-book-note-recovery-preservation-v1'||c.predecessor_archive_sha256!==BASE_ARCHIVE||entries.length!==c.after_count||c.canonical_records.length!==c.after_count)throw Error('Book-note recovery population mismatch');
 const prior=new Map(c.canonical_records.map(e=>[e.section+'\0'+e.title,e]));
 const changed=new Map(c.changed_records.map(e=>[e.section+'\0'+e.title,e]));
 if(prior.size!==c.after_count||changed.size!==c.changed_records.length)throw Error('Duplicate book-note recovery contract owner');
 const seen=new Set();
 const out=entries.map(e=>{
  const {semantic_sha256,...record}=e,key=e.s+'\0'+e.t,p=prior.get(key);
  if(!p||seen.has(key)||(e.id||null)!==p.id||sha(JSON.stringify(record))!==p.after_sha256)throw Error('Book-note recovery owner mismatch: '+e.t);
  seen.add(key);const change=changed.get(key);if(!change)return e;
  if(change.after_sha256!==p.after_sha256||change.before_sha256!==p.before_sha256||sha(JSON.stringify(change.before))!==p.before_sha256)throw Error('Book-note recovery before/after mismatch: '+e.t);
  return change.before;
 });
 if(out.length!==c.before_count||!c.changed_records.every(r=>seen.has(r.section+'\0'+r.title)))throw Error('Missing book-note recovery owner');
 return out;
}
module.exports={KEY,BASE_ARCHIVE,CONTRACT,currentBookNoteArtifactHash:(m,r,e)=>currentTaskArtifactHash(m,r,currentBookNoteArtifactHash(m,r,e)),projectBookNotePredecessor:(es,r)=>projectBookNotePredecessor(projectTaskPredecessor(es,r),r)};

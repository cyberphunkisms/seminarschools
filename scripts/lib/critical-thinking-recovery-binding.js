'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const KEY='follow_up_critical_thinking_2026_10_27';
const BASE='78595eafc6293d074721bee77c3134eb21f0f2cb2a65a053ded39b49aa586bcf';
const ID='libfile_08b0551ef0b0819190a92a05888c2118';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const WRITING_KEY='follow_up_writing_boxes_2026_10_27';
const WRITING_BASE='96ae951d3fdb46eeec4d15a2ee2aa41819e4f10523e0c13e4db85714eded20e4';
function legacyWritingBoxArtifactHash(manifest,relative,expected){
 const u=manifest.conversation_synthesis_2026_10_27?.[KEY]?.[WRITING_KEY];if(!u)return expected;
 if(u.schema!=='bb-writing-boxes-v1'||u.input_version!==30||u.predecessor_sha256!==WRITING_BASE||u.canonical_archive_library_file_id!==ID)throw Error('Writing boxes predecessor mismatch');
 if(u.predecessor_artifact_sha256?.[relative]!==expected)return expected;
 const h=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(h||''))throw Error('Missing writing boxes artifact '+relative);return h;
}
function currentWritingBoxArtifactHash(manifest,relative,expected){return require('./audit-repair-release-binding').currentAuditArtifactHash(manifest,relative,legacyWritingBoxArtifactHash(manifest,relative,expected));}
function amendment(manifest){
 const u=manifest.conversation_synthesis_2026_10_27?.[KEY];if(!u)return null;
 if(u.schema!=='critical-thinking-recovery-v1'||u.input_version!==28||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!==ID)throw Error('Critical thinking recovery predecessor mismatch');
 return u;
}
function currentRecoveryArtifactHash(manifest,relative,expected){
 const u=amendment(manifest);let h=expected;
 if(u&&u.predecessor_artifact_sha256?.[relative]===expected){
  h=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(h||''))throw Error('Missing critical thinking recovery artifact '+relative);
 }
 return currentWritingBoxArtifactHash(manifest,relative,h);
}
const cache=new Map();
function bound(root,record){
 const p=path.join(root,record.path),s=fs.statSync(p),key=p+'\0'+s.size+'\0'+s.mtimeMs+'\0'+record.sha256;
 if(cache.has(key))return cache.get(key);const raw=require('./preserved-payload').readArchivePath(root,record.path);if(sha(raw)!==record.sha256)throw Error('Critical thinking recovery evidence hash mismatch '+record.path);
 const value=JSON.parse(raw);cache.set(key,value);return value;
}
function equalEntries(a,b){
 const key=e=>e.id||e.s+'\0'+e.t,map=new Map(b.map(e=>[key(e),e]));
 return a.length===b.length&&map.size===b.length&&new Set(a.map(key)).size===a.length&&a.every(e=>map.has(key(e))&&require('node:util').isDeepStrictEqual(e,map.get(key(e))));
}
function projectRecoveryPredecessor(entries,root,{requireCurrent=false}={}){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8')),u=amendment(manifest);if(!u)return entries;
 entries=require('./ml-writing-reconciliation-release-binding').projectCanonicalPredecessor(entries,manifest);
 const c=bound(root,{path:u.preservation_contract,sha256:u.contract_sha256});
 if(c.schema!=='critical-thinking-recovery-preservation-v1'||c.input_version!==28||c.predecessor_sha256!==BASE||c.canonical_archive_library_file_id!==ID)throw Error('Critical thinking recovery contract identity mismatch');
 const before=bound(root,c.canonical_before),after=bound(root,c.canonical_after);
 const actual=entries.map(e=>{const{semantic_sha256,...record}=e;return record;});
 if(equalEntries(actual,after))return structuredClone(before);
 if(!requireCurrent&&equalEntries(actual,before))return entries;
 throw Error('Canonical owners differ from the verified critical thinking recovery');
}
module.exports={KEY,BASE,ID,sha,amendment,currentRecoveryArtifactHash,currentWritingBoxArtifactHash,WRITING_KEY,WRITING_BASE,projectRecoveryPredecessor,equalEntries};

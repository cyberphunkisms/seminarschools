'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const KEY='conversation_synthesis_2026_10_27';
const BASE='2592316918148cdc8ac16def0836af1a43fd65836abdfc309f1668a72df093e5';
const ID='libfile_08b0551ef0b0819190a92a05888c2118';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function amendment(m){
 const u=m[KEY];if(!u)return null;
 if(u.schema!=='conversation-synthesis-v1'||u.input_version!==27||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!==ID)throw Error('Conversation synthesis predecessor mismatch');
 return u;
}
function currentSynthesisArtifactHash(m,relative,expected){
 const u=amendment(m);if(!u)return require('./critical-thinking-recovery-binding').currentRecoveryArtifactHash(m,relative,expected);
 const from=u.source_artifact_sha256?.[relative];
 if(!from?.includes(expected))return require('./critical-thinking-recovery-binding').currentRecoveryArtifactHash(m,relative,expected);
 const to=u.artifact_sha256?.[relative];
 if(!/^[0-9a-f]{64}$/.test(to||''))throw Error('Missing conversation synthesis artifact binding '+relative);
 return require('./critical-thinking-recovery-binding').currentRecoveryArtifactHash(m,relative,to);
}
const cache=new Map();
function readBound(root,relative,expected){
 const file=path.join(root,relative),s=fs.statSync(file),key=file+'\0'+s.size+'\0'+s.mtimeMs+'\0'+expected;
 if(cache.has(key))return cache.get(key);
 const bytes=require('./preserved-payload').readArchivePath(root,relative);if(sha(bytes)!==expected)throw Error('Conversation synthesis evidence hash mismatch '+relative);
 const value=JSON.parse(bytes);cache.set(key,value);return value;
}
function normalized(es){return es.map(e=>{const{semantic_sha256,...record}=e;return record;});}
function equalEntries(a,b){
 if(a.length!==b.length)return false;
 const key=e=>e.id||e.s+'\0'+e.t,map=new Map(b.map(e=>[key(e),e]));
 if(map.size!==b.length)return false;
 const seen=new Set();for(const e of a){const k=key(e);if(seen.has(k)||!map.has(k)||sha(JSON.stringify(e))!==sha(JSON.stringify(map.get(k))))return false;seen.add(k);}return true;
}
function projectSynthesisPredecessor(entries,root,{requireCurrent=false}={}){
 entries=require('./critical-thinking-recovery-binding').projectRecoveryPredecessor(entries,root);
 const m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8')),u=amendment(m);if(!u)return entries;
 const c=readBound(root,u.preservation_contract,u.contract_sha256);
 if(c.schema!=='conversation-synthesis-preservation-v1'||c.input_version!==27||c.predecessor_sha256!==BASE||c.canonical_archive_library_file_id!==ID)throw Error('Conversation synthesis contract identity mismatch');
 const before=readBound(root,c.canonical_before.path,c.canonical_before.sha256),after=readBound(root,c.canonical_after.path,c.canonical_after.sha256),actual=normalized(entries);
 if(equalEntries(actual,after))return structuredClone(before);
 if(!requireCurrent&&equalEntries(actual,before))return entries;
 throw Error('Canonical owners differ from the verified conversation synthesis');
}
module.exports={KEY,BASE,ID,sha,amendment,currentSynthesisArtifactHash,projectSynthesisPredecessor,equalEntries};

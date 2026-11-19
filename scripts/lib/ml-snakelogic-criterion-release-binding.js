'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const KEY='ml_star_snakelogic_criterion_substitution_2026_10_27';
const BASE='41e24306773f69819550c976a40cb055078a51e9380fcc56b9d1825d2c2b1494';
const CONTRACT='data/futureproofing/ml-snakelogic-criterion-preservation-2026-10-27.json';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function amendment(m){const u=m[KEY];if(!u)return null;if(u.schema!=='ml-snakelogic-criterion-update-v1'||u.input_version!==26||u.predecessor_sha256!==BASE||u.changed_canonical_owners!==2)throw Error('Snakelogic criterion predecessor mismatch');return u;}
function legacycurrentCriterionArtifactHash(m,relative,expected){
 const u=amendment(m);if(!u)return expected;
 if(!Object.prototype.hasOwnProperty.call(u.predecessor_artifact_sha256,relative))return expected;
 if(u.predecessor_artifact_sha256[relative]!==expected)return expected;
 const next=u.artifact_sha256[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing criterion successor artifact '+relative);return next;
}
function projectCriterionPredecessor(entries,root){
 const m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8')),u=amendment(m);if(!u)return entries;
 const raw=fs.readFileSync(path.join(root,CONTRACT));if(sha(raw)!==u.artifact_sha256[CONTRACT])throw Error('Criterion preservation contract mismatch');
 if(m.conversation_synthesis_2026_10_27)return require('./conversation-synthesis-release-binding').projectSynthesisPredecessor(entries,root);
 const c=JSON.parse(raw);if(c.schema!=='ml-snakelogic-criterion-preservation-v1'||c.predecessor_archive_sha256!==BASE||c.input_library_version!==26||c.before_count!==1271||entries.length!==c.after_count||c.after_count!==c.before_count)throw Error('Criterion canonical population mismatch');
 const old=new Map(c.canonical_records.map(r=>[r.section+'\0'+r.title,r])),changes=new Map(c.changed_records.map(r=>[r.section+'\0'+r.title,r])),seen=new Set();
 const allowed=new Set(['gorgonification\0Snakelogic','coreplus\0Mephistodata execution gates, fail-closed current owner (2026-08-26)']);
 if(old.size!==1271||changes.size!==2)throw Error('Criterion owner inventory mismatch');
 const result=entries.map(e=>{
  const {semantic_sha256,...record}=e,k=record.s+'\0'+record.t,prior=old.get(k),change=changes.get(k);
  if(seen.has(k)||!prior||(record.id||null)!==prior.id)throw Error('Unknown or duplicate criterion owner');seen.add(k);
  if(sha(JSON.stringify(record))!==(change?change.after_sha256:prior.semantic_sha256))throw Error('Owner changed outside criterion amendment '+record.t);
  if(!change)return e;
  const noBody=v=>Object.fromEntries(Object.entries(v).filter(([k])=>k!=='b'));
  if(!allowed.has(k)||sha(JSON.stringify(change.before))!==prior.semantic_sha256||JSON.stringify(noBody(record))!==JSON.stringify(noBody(change.before))||record.b!==change.before.b+'\n\n'+change.appended_text)throw Error('Invalid criterion append '+record.t);
  return change.before;
 });
 if(seen.size!==1271)throw Error('Missing criterion predecessor owner');return result;
}
function currentCriterionArtifactHash(m,relative,expected){return require('./conversation-synthesis-release-binding').currentSynthesisArtifactHash(m,relative,legacycurrentCriterionArtifactHash(m,relative,expected));}
module.exports={KEY,BASE,CONTRACT,currentCriterionArtifactHash,projectCriterionPredecessor};

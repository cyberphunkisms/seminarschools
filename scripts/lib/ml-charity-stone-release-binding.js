'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const KEY='ml_star_charity_stone_update_2026_10_27';
const BASE='10b081522270af362009e12336dd392be1ab2bcf0d11ccb76bee0be741348953';
const CONTRACT='data/futureproofing/ml-charity-stone-preservation-2026-10-27.json';
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
function amendment(manifest){
 const u=manifest[KEY];if(!u)return null;
 if(u.schema!=='ml-charity-stone-update-v1'||u.input_version!==25||u.predecessor_sha256!==BASE)throw Error('Charity and Stone predecessor mismatch');
 return u;
}
function legacycurrentCharityArtifactHash(manifest,relative,expected){
 const u=amendment(manifest);if(!u||u.predecessor_artifact_sha256?.[relative]!==expected)return expected;
 const next=u.artifact_sha256?.[relative];
 if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing charity and Stone successor artifact '+relative);
 return next;
}
function loadContract(root,manifest){
 const u=amendment(manifest);if(!u)return null;
 const raw=fs.readFileSync(path.join(root,CONTRACT));
 if(sha(raw)!==u.artifact_sha256?.[CONTRACT])throw Error('Charity and Stone contract hash mismatch');
 const c=JSON.parse(raw);
 if(c.schema!=='ml-charity-stone-preservation-v1'||c.input_library_version!==25||c.predecessor_archive_sha256!==BASE||c.before_count!==1271||c.after_count!==1275||c.changed_records.length!==8||c.added_records.length!==4||c.reading_list_positions!==580||c.supplied_uncertain_positions!==177)throw Error('Charity and Stone contract identity or population mismatch');
 return c;
}
function projectCharityPredecessor(entries,root,manifest,{requireCurrent=false}={}){
 const c=loadContract(root,manifest);if(!c)return entries;
 if(manifest.conversation_synthesis_2026_10_27)return require('./conversation-synthesis-release-binding').projectSynthesisPredecessor(entries,root,{requireCurrent});
 const old=new Map(c.canonical_records.map(x=>[x.section+'\0'+x.title,x]));
 const changes=new Map(c.changed_records.map(x=>[x.section+'\0'+x.title,x]));
 const added=new Map(c.added_records.map(x=>[x.section+'\0'+x.title,x]));
 if(old.size!==1271||changes.size!==8||added.size!==4)throw Error('Charity and Stone inventory mismatch');
 const predecessor=entries.length===c.before_count;
 if(entries.length!==c.after_count&&(!predecessor||requireCurrent))throw Error('Charity and Stone canonical population mismatch');
 if(requireCurrent&&predecessor)throw Error('Current charity and Stone amendment missing');
 const seen=new Set(),out=[];
 for(const entry of entries){
  const {semantic_sha256,...record}=entry,key=record.s+'\0'+record.t;
  if(seen.has(key))throw Error('Duplicate charity and Stone owner '+record.t);seen.add(key);
  const prior=old.get(key),change=changes.get(key),addition=added.get(key);
  if(!prior){
   if(predecessor||!addition||record.id!==addition.id||sha(JSON.stringify(record))!==addition.after_sha256)throw Error('Unknown charity and Stone canonical owner '+record.t);
   continue;
  }
  const expected=predecessor?prior.semantic_sha256:(change?change.after_sha256:prior.semantic_sha256);
  if((record.id||null)!==prior.id||sha(JSON.stringify(record))!==expected)throw Error('Unapproved charity and Stone canonical change '+record.t);
  if(change&&!predecessor){
   const withoutBody=e=>Object.fromEntries(Object.entries(e).filter(([k])=>k!=='b'));
   if(sha(JSON.stringify(change.before))!==prior.semantic_sha256||change.before_sha256!==prior.semantic_sha256||JSON.stringify(withoutBody(record))!==JSON.stringify(withoutBody(change.before))||!record.b.startsWith(change.before.b+'\n\n'))throw Error('Charity and Stone amendment must append only to existing body '+record.t);
  }
  out.push(change&&!predecessor?change.before:entry);
 }
 if(out.length!==1271||seen.size!==(predecessor?1271:1275))throw Error('Missing charity and Stone canonical owner');
 return out;
}
function currentCharityArtifactHash(manifest,relative,expected){return require('./conversation-synthesis-release-binding').currentSynthesisArtifactHash(manifest,relative,legacycurrentCharityArtifactHash(manifest,relative,expected));}
module.exports={KEY,BASE,CONTRACT,sha,amendment,currentCharityArtifactHash,loadContract,projectCharityPredecessor};

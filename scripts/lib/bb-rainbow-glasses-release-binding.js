'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {parseDeclaredArray}=require('./parse-seed-with-addenda');
const {currentCreationArtifactHash,projectCreationBB}=require('./bb-character-creation-release-binding');
const {currentInputArtifactHash,projectCdpNotePredecessor}=require('./bb-input-flow-release-binding');
const KEY='bb_rainbow_glasses_2026_10_26';
const CONTRACT='data/futureproofing/bb-rainbow-glasses-preservation-2026-10-26.json';
const BASE_ARCHIVE='e4fb92202cac58fe4718b60e88d6ac84e42169bf975470c1e87e1cf7affb4540';
const BASE_RELEASE_SEMANTIC_SHA256='eab51e78bb94eff72be7ab61b36009e4dbfbe2c66b27ef1468a6aa8cdc9f75d9';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function amendment(manifest){
 const u=manifest[KEY];if(!u)return null;
 if(u.schema!=='bb-rainbow-glasses-update-v1'||u.predecessor_sha256!==BASE_ARCHIVE||u.input_version!==20)throw Error('Rainbow-glasses predecessor identity mismatch');
 return u;
}
function currentGlassesArtifactHash(manifest,relative,expected){
 const u=amendment(manifest);if(!u)return currentCreationArtifactHash(manifest,relative,expected);
 const before=u.predecessor_artifact_sha256?.[relative];
 if(before!==expected){
  const row=u.legacy_final_artifact_continuations?.[relative];
  if(!row||row.from!==expected)return currentCreationArtifactHash(manifest,relative,expected);
  verifyHistoricalManifest(manifest,u);
  if(row.to!==before||!/^[0-9a-f]{64}$/.test(row.from))throw Error('Invalid final historical artifact continuation '+relative);
 }
 const next=u.artifact_sha256?.[relative];
 if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing rainbow-glasses successor artifact '+relative);
 return currentCreationArtifactHash(manifest,relative,next);
}
function verifyHistoricalManifest(manifest,u){
 manifest=require('./audit-repair-release-binding').projectHistoricalMetadata(manifest);
 const keys=u.baseline_release_manifest_keys;
 if(!Array.isArray(keys)||keys.length!==54||new Set(keys).size!==54)throw Error('Historical release inventory mismatch');
 const history={};for(const key of keys){if(!Object.prototype.hasOwnProperty.call(manifest,key)||key===KEY)throw Error('Historical release field missing');history[key]=manifest[key];}
 if(sha(JSON.stringify(history))!==BASE_RELEASE_SEMANTIC_SHA256)throw Error('Historical release metadata changed');
}
function bridgeHistoricalArtifact(manifest,relative,expected,stage){
 const u=amendment(manifest);if(!u)return expected;
 const row=u.historical_artifact_continuations?.[stage]?.[relative];
 if(!row||row.from!==expected)return expected;
 verifyHistoricalManifest(manifest,u);
 let target,checkpoint;
 if(stage==='before_bloom'){
  target=manifest.ml_star_bloom_bb_update_2026_10_23?.predecessor_artifact_sha256?.[relative];
  for(const key of ['ml_star_concept_application_update_2026_10_05','ml_star_ironman_update_2026_10_09','ml_star_canonical_target_lock_update_2026_10_13','ml_star_book_note_recovery_2026_10_15','ml_star_task_fidelity_update_2026_10_15','ml_star_essay_topic_2026_10_15','ml_star_article_recovery_2026_10_15','ml_star_core_reconciliation_2026_10_15'])checkpoint=manifest[key]?.artifact_sha256?.[relative]||checkpoint;
 }
 else if(stage==='before_continuing'){
  target=manifest.bb_continuing_party_story_2026_10_24?.predecessor_artifact_sha256?.[relative];
  checkpoint=manifest.ml_star_bloom_bb_update_2026_10_23?.artifact_sha256?.[relative];
 }
 else throw Error('Unknown historical artifact continuation stage');
 if(row.from!==checkpoint||row.to!==target||!/^[0-9a-f]{64}$/.test(row.to))throw Error('Invalid historical artifact continuation '+relative);
 return row.to;
}
function projectInventory(entries,inventory,allowed){
 if(entries.length!==inventory.after_count||inventory.before_count!==inventory.after_count)throw Error('Rainbow-glasses population mismatch');
 const old=new Map(inventory.canonical_records.map(e=>[e.section+'\0'+e.title,e]));
 const changes=new Map(inventory.changed_records.map(e=>[e.section+'\0'+e.title,e]));
 if(old.size!==inventory.before_count||changes.size!==allowed.size)throw Error('Rainbow-glasses inventory mismatch');
 const seen=new Set(),out=[];
 for(const entry of entries){
  const {semantic_sha256,...record}=entry,key=record.s+'\0'+record.t;
  const prior=old.get(key),change=changes.get(key);
  if(seen.has(key)||!prior||(record.id||null)!==prior.id)throw Error('Unknown or duplicate rainbow-glasses owner '+record.t);
  seen.add(key);
  if(sha(JSON.stringify(record))!==(change?change.after_sha256:prior.semantic_sha256))throw Error('Canonical owner changed outside rainbow-glasses amendment '+record.t);
  if(change){
   const withoutBody=e=>Object.fromEntries(Object.entries(e).filter(([k])=>k!=='b'));
   if(!allowed.has(record.id)||sha(JSON.stringify(change.before))!==prior.semantic_sha256||JSON.stringify(withoutBody(record))!==JSON.stringify(withoutBody(change.before))||!record.b.startsWith(change.before.b+'\n\n'))throw Error('Invalid rainbow-glasses append '+record.t);
  }
  out.push(change?change.before:entry);
 }
 if(seen.size!==old.size)throw Error('Missing rainbow-glasses owner');
 return out;
}
function projectGlassesState(entries,root,manifest){
 const u=amendment(manifest);if(!u)return {entries,bb:null};
 const raw=fs.readFileSync(path.join(root,CONTRACT));
 if(sha(raw)!==u.artifact_sha256?.[CONTRACT])throw Error('Rainbow-glasses contract mismatch');
 const c=JSON.parse(raw);
 if(c.schema!=='bb-rainbow-glasses-preservation-v1'||c.predecessor_archive_sha256!==BASE_ARCHIVE||c.input_library_version!==20||c.accepted_new_encounters!==0||c.prior_optional_counts.powers!==9||c.prior_optional_counts.victories!==10||c.prior_optional_counts.growth!==10)throw Error('Rainbow-glasses contract identity or status mismatch');
 for(const [rel,expected] of Object.entries(c.protected_artifact_sha256)){
  if(sha(fs.readFileSync(path.join(root,rel)))!==currentInputArtifactHash(manifest,rel,expected))throw Error('Protected rainbow-glasses artifact changed '+rel);
 }
 const bb=parseDeclaredArray(fs.readFileSync(path.join(root,'polymyth/bookwormburrows/index.html'),'utf8'),'const SEED');
 return {entries:projectInventory(projectCdpNotePredecessor(entries,root,manifest),c.ml,new Set()),bb:projectInventory(projectCreationBB(bb,root,manifest),c.bb,new Set(['bw-012','mlx-954']))};
}
function projectGlassesPredecessor(entries,root){
 return projectGlassesState(entries,root,JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'))).entries;
}
module.exports={KEY,CONTRACT,BASE_ARCHIVE,currentGlassesArtifactHash,bridgeHistoricalArtifact,projectGlassesState,projectGlassesPredecessor};


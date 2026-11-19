'use strict';
const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const {parseDeclaredArray}=require('./parse-seed-with-addenda');
const {currentGlassesArtifactHash,bridgeHistoricalArtifact,projectGlassesState}=require('./bb-rainbow-glasses-release-binding');
const KEY='bb_continuing_party_story_2026_10_24';
const CONTRACT='data/futureproofing/bb-continuing-party-story-preservation-2026-10-24.json';
const BASE_ARCHIVE='112c26a19d89b1d744ddd62111732a812ac905ef61e668e0f5901de2734cca0e';
const SCENARIO_KEY='bb_scenario_priority_2026_10_24';
const SCENARIO_CONTRACT='data/futureproofing/bb-scenario-priority-preservation-2026-10-24.json';
const SCENARIO_BASE='482e564b8b5e9faa84e3f861dc2de507c2544c592ee88cb60d81035dd9310123';
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
function scenarioAmendment(manifest){
 const item=manifest[SCENARIO_KEY];if(!item)return null;
 if(item.schema!=='bb-scenario-priority-update-v1'||item.predecessor_sha256!==SCENARIO_BASE||item.input_version!==19)throw Error('Scenario-priority predecessor identity mismatch');
 return item;
}
function currentScenarioArtifactHash(manifest,relative,expected){
 const item=scenarioAmendment(manifest);if(!item)return currentGlassesArtifactHash(manifest,relative,expected);
 const before=item.predecessor_artifact_sha256||{};
 if(!Object.prototype.hasOwnProperty.call(before,relative)||before[relative]!==expected)return currentGlassesArtifactHash(manifest,relative,expected);
 const next=item.artifact_sha256?.[relative];
 if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing scenario-priority successor artifact '+relative);
 return currentGlassesArtifactHash(manifest,relative,next);
}
function amendment(manifest){
 const item=manifest[KEY];if(!item)return null;
 if(item.schema!=='bb-continuing-party-story-update-v1'||item.predecessor_sha256!==BASE_ARCHIVE||item.input_version!==18)throw Error('Continuing-story predecessor identity mismatch');
 return item;
}
function currentContinuingArtifactHash(manifest,relative,expected){
 expected=bridgeHistoricalArtifact(manifest,relative,expected,'before_continuing');
 const item=amendment(manifest);if(!item)return currentScenarioArtifactHash(manifest,relative,expected);
 const before=item.predecessor_artifact_sha256||{};
 if(!Object.prototype.hasOwnProperty.call(before,relative)||before[relative]!==expected)return currentScenarioArtifactHash(manifest,relative,expected);
 const next=item.artifact_sha256?.[relative];
 if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing continuing-story successor artifact '+relative);
 return currentScenarioArtifactHash(manifest,relative,next);
}
function projectInventory(entries,inventory,allowed){
 if(entries.length!==inventory.after_count||inventory.before_count!==inventory.after_count)throw Error('Continuing-story canonical inventory count mismatch');
 const old=new Map(inventory.canonical_records.map(e=>[e.section+'\0'+e.title,e]));
 const changes=new Map(inventory.changed_records.map(e=>[e.section+'\0'+e.title,e]));
 if(old.size!==inventory.before_count||changes.size!==allowed.size)throw Error('Continuing-story duplicate or changed-owner count mismatch');
 const seen=new Set(),result=[];
 for(const entry of entries){
  const {semantic_sha256,...record}=entry;const key=record.s+'\0'+record.t;
  if(seen.has(key))throw Error('Duplicate continuing-story owner');seen.add(key);
  const prior=old.get(key),change=changes.get(key);
  if(!prior||(record.id||null)!==prior.id)throw Error('Unknown continuing-story owner '+record.t);
  const expected=change?change.after_sha256:prior.semantic_sha256;
  if(sha(JSON.stringify(record))!==expected)throw Error('Canonical record changed outside continuing-story amendment '+record.t);
  if(change){
   if(!allowed.has(record.id||record.t)||sha(JSON.stringify(change.before))!==prior.semantic_sha256)throw Error('Invalid continuing-story predecessor record '+record.t);
   const withoutBody=e=>Object.fromEntries(Object.entries(e).filter(([k])=>k!=='b'));
   if(JSON.stringify(withoutBody(record))!==JSON.stringify(withoutBody(change.before))||!record.b.startsWith(change.before.b+'\n\n'))throw Error('Continuing-story update must append to the existing owner '+record.t);
  }
  result.push(change?change.before:entry);
 }
 if(seen.size!==old.size)throw Error('Missing continuing-story canonical owner');
 return result;
}
function projectScenarioState(entries,root,manifest){
 const glasses=projectGlassesState(entries,root,manifest);entries=glasses.entries;
 const item=scenarioAmendment(manifest);if(!item)return glasses;
 const raw=fs.readFileSync(path.join(root,SCENARIO_CONTRACT));
 if(sha(raw)!==item.artifact_sha256?.[SCENARIO_CONTRACT])throw Error('Scenario-priority preservation contract mismatch');
 const contract=JSON.parse(raw);
 if(contract.schema!=='bb-scenario-priority-preservation-v1'||contract.predecessor_archive_sha256!==SCENARIO_BASE||contract.input_library_version!==19)throw Error('Scenario-priority preservation identity mismatch');
 if(contract.prior_optional_counts.powers!==9||contract.prior_optional_counts.victories!==10||contract.prior_optional_counts.growth!==10||contract.accepted_new_encounters!==0)throw Error('Scenario-priority proposal status changed');
 for(const [relative,expected] of Object.entries(contract.protected_artifact_sha256)){
  if(sha(fs.readFileSync(path.join(root,relative)))!==expected)throw Error('Protected scenario-priority artifact changed '+relative);
 }
 const bb=glasses.bb||parseDeclaredArray(fs.readFileSync(path.join(root,'polymyth/bookwormburrows/index.html'),'utf8'),'const SEED');
 return {
  entries:projectInventory(entries,contract.ml,new Set(['Campaign Codex (adventure catalog)'])),
  bb:projectInventory(bb,contract.bb,new Set(['bw-012','dm-047','mlx-954']))
 };
}
function projectScenarioPredecessor(entries,root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 return projectScenarioState(entries,root,manifest).entries;
}
function projectContinuingPredecessor(entries,root){
 entries=require('./conversation-synthesis-release-binding').projectSynthesisPredecessor(entries,root);
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 const projected=projectScenarioState(entries,root,manifest);entries=projected.entries;
 const item=amendment(manifest);if(!item)return entries;
 const raw=fs.readFileSync(path.join(root,CONTRACT));
 if(sha(raw)!==item.artifact_sha256?.[CONTRACT])throw Error('Continuing-story preservation contract mismatch');
 const contract=JSON.parse(raw);
 if(contract.schema!=='bb-continuing-party-story-preservation-v1'||contract.predecessor_archive_sha256!==BASE_ARCHIVE||contract.input_library_version!==18)throw Error('Continuing-story preservation identity mismatch');
 if(contract.optional_counts.powers!==9||contract.optional_counts.victories!==10||contract.optional_counts.growth!==10)throw Error('Continuing-story proposal inventory mismatch');
 for(const [relative,expected] of Object.entries(contract.protected_artifact_sha256)){
  if(sha(fs.readFileSync(path.join(root,relative)))!==currentContinuingArtifactHash(manifest,relative,expected))throw Error('Protected artifact changed '+relative);
 }
 const bb=projected.bb||parseDeclaredArray(fs.readFileSync(path.join(root,'polymyth/bookwormburrows/index.html'),'utf8'),'const SEED');
 projectInventory(bb,contract.bb,new Set(['bw-012','mlx-954','dm-119']));
 return projectInventory(entries,contract.ml,new Set(['Campaign Codex (adventure catalog)']));
}
module.exports={KEY,CONTRACT,BASE_ARCHIVE,SCENARIO_KEY,SCENARIO_CONTRACT,SCENARIO_BASE,currentContinuingArtifactHash,projectContinuingPredecessor,projectScenarioPredecessor};

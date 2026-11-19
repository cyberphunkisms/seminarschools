#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const {KEY,BASE,currentSessionArtifactHash}=require('./lib/bb-session-release-binding');
const root=path.resolve(__dirname,'..'),read=relative=>fs.readFileSync(path.join(root,relative)),sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),update=manifest[KEY];
assert(update && update.input_version===25 && update.predecessor_sha256===BASE,'Wrong predecessor archive');
const contractBytes=read(update.preservation_contract);assert.equal(sha(contractBytes),update.artifact_sha256[update.preservation_contract]);
const contract=JSON.parse(contractBytes);
assert.equal(contract.predecessor_archive_sha256,BASE);assert.equal(contract.input_library_version,25);
assert.equal(contract.baseline_files.length,21602);assert.equal(new Set(contract.baseline_files.map(item=>item.path)).size,21602);
const historical=require('./lib/audit-repair-release-binding').projectHistoricalMetadata(manifest);
assert.deepEqual(Object.keys(historical).filter(key=>key!==KEY&&key!=='audit_repair_2026_10_29'&&key!=='polymythcal_repair_as_of'&&key!=='conversation_synthesis_2026_10_27'&&!manifest.conversation_synthesis_2026_10_27?.imported_release_keys.includes(key)).sort(),Object.keys(contract.prior_release_fields).sort(),'Prior release fields added or removed');
for(const [key,digest]of Object.entries(contract.prior_release_fields))assert.equal(sha(JSON.stringify(historical[key])),digest,'Prior release field changed '+key);
const baseline=new Map(contract.baseline_files.map(item=>[item.path,item]));
let masters=0,unchanged=0,changed=0;
for(const item of contract.baseline_files) {
  if(['RELEASE_MANIFEST.json','PACKAGE_CONTENTS_SHA256.json'].includes(item.path)) continue;
  const absolute=path.join(root,item.path);assert(fs.existsSync(absolute) && fs.lstatSync(absolute).isFile() && !fs.lstatSync(absolute).isSymbolicLink(),'Lost predecessor path '+item.path);
  const actual=sha(read(item.path)),expected=currentSessionArtifactHash(manifest,item.path,item.sha256);
  assert.equal(actual,expected,'Unapproved predecessor change '+item.path);
  if(actual===item.sha256)unchanged++;else changed++;
  if(item.path.startsWith('EDITABLE_MASTERS/')){masters++;assert.equal(actual,item.sha256,'Editable master changed '+item.path);}
}
for(const [relative,digest]of Object.entries(update.artifact_sha256))assert.equal(sha(read(relative)),currentSessionArtifactHash(manifest,relative,digest),'Amendment artifact changed '+relative);
for(const [relative,digest]of Object.entries(update.predecessor_artifact_sha256))assert.equal(baseline.get(relative)?.sha256,digest,'Incorrect predecessor binding '+relative);
for(const relative of contract.protected_canonical_paths)assert.equal(sha(read(relative)),currentSessionArtifactHash(manifest,relative,baseline.get(relative)?.sha256),'Canonical source changed outside synthesis '+relative);
assert.equal(masters,116);assert.deepEqual(update.changed_canonical_owners,{bb:[],mc:[],cc:[],ml:[]});
assert.equal(update.external_chat_host_invocation_verified,false);assert.equal(update.live_model_playthrough_executed,false);assert.equal(update.deployment_performed,false);
assert(read('polymyth/mephistodata-activation.md').equals(read('public/polymyth/mephistodata-activation.md')),'Activation public mirror differs');
const first=Object.keys(update.predecessor_artifact_sha256)[0];assert(first,'No scoped amendment changes');
const invalid=structuredClone(manifest);invalid[KEY].predecessor_sha256='0'.repeat(64);assert.throws(()=>currentSessionArtifactHash(invalid,first,update.predecessor_artifact_sha256[first]));
const missing=structuredClone(manifest);delete missing[KEY].artifact_sha256[first];assert.throws(()=>currentSessionArtifactHash(missing,first,update.predecessor_artifact_sha256[first]));
console.log(JSON.stringify({passed:true,preserved_predecessor_payloads:contract.baseline_files.length,unchanged_payloads:unchanged,bound_changed_payloads:changed,
  editable_masters_preserved:masters,canonical_source_predecessors_preserved:contract.protected_canonical_paths.length,source_public_activation_parity:true,
  external_host_invocation_verified:false,live_model_playthrough_executed:false},null,2));

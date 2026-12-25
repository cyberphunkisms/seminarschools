'use strict';
const crypto=require('crypto');
const fs=require('node:fs'),path=require('node:path');
const {currentIronmanArtifactHash}=require('./ml-ironman-release-binding');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const KEY='ml_star_concept_application_update_2026_10_05';
const BASE_ARCHIVE='4df57cd3e132f97a49694e03ce302663dbaedb727ab838d098d17ac6afcb18e1';
// The historical binding is insertion-order-sensitive. Recover the exact
// predecessor representation from the verified November 18 Git artifact;
// allow only semantically identical reordered JSON, never a changed value.
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 return value;
}
function maintenanceBindingMatches(manifest,expected){
 const current=manifest.polymythcal_maintenance_20261001;
 if(!current||!/^[a-f0-9]{64}$/.test(expected||''))return false;
 if(sha(JSON.stringify(current))===expected)return true;
 const original=fs.readFileSync(path.resolve(__dirname,'../../data/futureproofing/preserved-maintenance-binding-2026-10-01.json'),'utf8');
 if(expected!=='92e5d654d7cf3a6e3d9ab56881c20d3d3dc7d1fbbcf31da6f8db565fdc3f0dc0'||sha(original)!==expected)return false;
 return JSON.stringify(canonical(JSON.parse(original)))===JSON.stringify(canonical(current));
}
function currentConceptArtifactHash(manifest,relative,expected){
  const update=manifest[KEY];if(!update)return currentIronmanArtifactHash(manifest,relative,expected);
  if(update.schema!=='seminar-schools-ml-concept-application-update-v1'
    ||update.release_id!=='2026-10-05-ml-concept-application-v9'
    ||update.predecessor_archive_sha256!==BASE_ARCHIVE
    ||!maintenanceBindingMatches(manifest,update.predecessor_maintenance_binding_sha256))throw Error('Invalid ML concept successor/predecessor binding');
  if(Object.prototype.hasOwnProperty.call(update.predecessor_artifact_sha256||{},relative)){
    if(update.predecessor_artifact_sha256[relative]!==expected && update.predecessor_declared_artifact_sha256?.[relative]!==expected)throw Error('ML concept predecessor artifact mismatch: '+relative);
    if(!/^[0-9a-f]{64}$/.test(update.artifact_sha256?.[relative]||''))throw Error('Missing ML concept successor hash: '+relative);
    return currentIronmanArtifactHash(manifest,relative,update.artifact_sha256[relative]);
  }
  return currentIronmanArtifactHash(manifest,relative,expected);
}
module.exports={KEY,BASE_ARCHIVE,currentConceptArtifactHash,maintenanceBindingMatches};

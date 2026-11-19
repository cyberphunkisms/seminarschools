'use strict';
const KEY='audit_repair_2026_10_29';
const BASE='676bb3ae75b4cc984a89a7e623c267da409f66d1f3b96cc8982dddbef835d742';
const ID='libfile_08b0551ef0b0819190a92a05888c2118';
function amendment(m){const u=m[KEY];if(!u)return null;if(u.schema!=='seminar-schools-audit-repair-v1'||u.input_version!==32||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!==ID)throw Error('Audit repair identity or predecessor mismatch');return u;}
function currentAuditArtifactHash(m,relative,expected){const u=amendment(m);if(u){expected=inheritedArtifactHash(m,relative,expected);if(u.predecessor_artifact_sha256?.[relative]===expected){const h=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(h||''))throw Error('Audit repair lacks artifact hash '+relative);expected=h;}}return require('./coherence-update-release-binding').currentCoherenceArtifactHash(m,relative,expected);}
let transitionCache=null;
function inheritedArtifactHash(manifest,relative,expected){
 const u=amendment(manifest);if(!u)return expected;
 if(!transitionCache||transitionCache.digest!==u.inherited_artifact_transitions_sha256){
  const fs=require('fs'),path=require('path'),crypto=require('crypto'),raw=fs.readFileSync(path.resolve(__dirname,'../../data/source-evidence/audit-repair-2026-10-29/inherited-artifact-transitions.json')),digest=crypto.createHash('sha256').update(raw).digest('hex');
  if(digest!==u.inherited_artifact_transitions_sha256)throw Error('Inherited artifact transition receipt changed');
  const c=JSON.parse(raw);if(c.schema!=='verified-v32-artifact-transitions-v1'||c.input_version!==32||c.base_zip_sha256!==BASE)throw Error('Inherited artifact transition predecessor mismatch');
  transitionCache={digest,records:new Map(c.records.map(r=>[r.path+'\0'+r.historical_expected_sha256,r.verified_v32_sha256]))};
 }
 return transitionCache.records.get(relative+'\0'+expected)||expected;
}
function projectHistoricalMetadata(manifest){
 const u=amendment(manifest);if(!u)return manifest;
 const fs=require('fs'),path=require('path'),crypto=require('crypto'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
 const root=path.resolve(__dirname,'../..'),raw=fs.readFileSync(path.join(root,'data/source-evidence/audit-repair-2026-10-29/inherited-release-metadata.json'));
 if(sha(raw)!==u.inherited_metadata_projection_sha256)throw Error('Inherited metadata receipt hash mismatch');
 const c=JSON.parse(raw);if(c.schema!=='verified-v32-historical-metadata-projection-v1'||c.input_version!==32||c.base_zip_sha256!==BASE)throw Error('Inherited metadata predecessor mismatch');
 const oldRaw=fs.readFileSync(path.join(root,c.historical_source));if(sha(oldRaw)!==c.historical_source_sha256)throw Error('Historical metadata source changed');
 const prior=JSON.parse(oldRaw),view=require('./coherence-update-release-binding').projectedManifest(manifest);
 for(const [key,expected]of Object.entries(c.overrides)){if(sha(JSON.stringify(view[key]))!==expected)throw Error('Unlisted current metadata change '+key);view[key]=prior[key];}
 return view;
}
module.exports={KEY,BASE,ID,amendment,currentAuditArtifactHash,projectHistoricalMetadata};

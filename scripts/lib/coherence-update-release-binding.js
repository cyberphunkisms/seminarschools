'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function amendment(m){const u=m.coherence_update_2026_10_29;if(!u)return null;if(u.schema!=='polymyth-coherence-site-update-v1'||u.input_version!==33||u.predecessor_sha256!=='645bb1837cf692f7f395e8c29296d5c0fd0d613f81a8002fa236c3a8f3f9de2f'||u.canonical_archive_library_file_id!=='libfile_08b0551ef0b0819190a92a05888c2118')throw Error('Coherence update predecessor mismatch');return u;}
function currentCoherenceArtifactHash(m,relative,expected){
 const u=amendment(m);if(!u||!u.artifact_transitions_sha256)return expected;
 const raw=fs.readFileSync(path.join(root,u.artifact_transitions_path));if(sha(raw)!==u.artifact_transitions_sha256)throw Error('Coherence transition receipt changed');
 const c=JSON.parse(raw);if(c.input_version!==33||c.predecessor_sha256!==u.predecessor_sha256)throw Error('Coherence transition identity mismatch');
 const r=c.records.find(r=>r.path===relative&&r.before_sha256===expected);return require('./ml-writing-reconciliation-release-binding').currentArtifactHash(m,relative,r?r.after_sha256:expected);
}
function projectedManifest(m){m=require('./ml-writing-reconciliation-release-binding').projectedManifest(m);amendment(m);const out={...m};delete out.coherence_update_2026_10_29;return out;}
function currentPublicDebt(m,tree,bytes){
 if(require('./ml-writing-reconciliation-release-binding').currentPublicDebt(m,tree,bytes))return true;
 const u=amendment(m);if(!u?.public_asset_receipt_sha256)return false;
 const raw=fs.readFileSync(path.join(root,u.public_asset_receipt_path));if(sha(raw)!==u.public_asset_receipt_sha256)throw Error('Coherence public change receipt changed');
 const c=JSON.parse(raw);if(c.input_version!==33||c.predecessor_sha256!==u.predecessor_sha256||c.canonical_records_changed!==0||c.unknown_public_changes!==0)throw Error('Coherence public change scope mismatch');
 return c.after.tree_sha256===tree&&c.after.bytes===bytes;
}
module.exports={amendment,currentCoherenceArtifactHash,projectedManifest,currentPublicDebt};

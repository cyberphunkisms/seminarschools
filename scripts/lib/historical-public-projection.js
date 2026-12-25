'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const RECEIPT='data/source-evidence/audit-repair-2026-10-29/historical-public-projection.json';
const RECEIPT_SHA='f58a46abb19be4b8f70f747f8877de673d4bc6ed263c8169f6d9e6d9b5dd1542';
const PRIVATE_SOURCE='UPDATE_SOURCES/CRITICAL_THINKING_RECOVERY_2026-10-27/v28-RELEASE_MANIFEST.json';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),jsonsha=x=>sha(JSON.stringify(x));
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
function receipt(root){
 const raw=fs.readFileSync(path.join(root,RECEIPT));
 assert.equal(sha(raw),RECEIPT_SHA,'Public historical receipt has changed');
 const c=JSON.parse(raw);
 assert.equal(c.schema,'verified-v28-v37-historical-public-projection-v1');
 assert.equal(c.archive_manifest_sha256,'fbacc9b9ba40fe94174b8e88aca9cd9fa959200d6ebb2032f046d969d4f798ae');
 assert.equal(c.v37_manifest_sha256,'d383a1c09115c80eb56914e4e4848783bcb82b56d25e45bffeed83e64512cce3');
 assert.equal(c.original_54_field_sha256,'eab51e78bb94eff72be7ab61b36009e4dbfbe2c66b27ef1468a6aa8cdc9f75d9');
 assert.equal(c.historical_keys.length,67);
 assert.equal(new Set(c.historical_keys).size,67);
 return {...c,private_source_path:PRIVATE_SOURCE};
}
function exactEditableGenerated(manifest,root,c,generatedHash){
 if(process.env.SS_RELEASE_ARTIFACT_PROFILE!=='editable-authoring')return false;
 const rel='data/source-evidence/audit-repair-2026-10-29/editable-generated-successor-v18.json',raw=fs.readFileSync(path.join(root,rel));
 assert.equal(sha(raw),'319be4bf64723a368df294d77825db0c4bbd2344339bcec220a2ac27be6a52a4','Reviewed editable generated receipt changed');
 const e=JSON.parse(raw);
 assert.equal(e.schema,'verified-editable-generated-successor-v18');assert.equal(e.profile,'editable-authoring');
 assert.equal(e.historical_receipt_sha256,RECEIPT_SHA);
 assert.deepEqual(Object.keys(e.field_sha256),c.generated_keys);
 if(generatedHash!==e.generated_sha256)return false;
 for(const k of c.generated_keys)assert.equal(jsonsha(manifest[k]),e.field_sha256[k],'Editable generated field changed '+k);
 const identity=require('./release-asset-identity'),actual=identity.computeReleaseAssetIdentity(root),pub=JSON.parse(fs.readFileSync(path.join(root,'public/site-release.json')));
 for(const k of identity.RELEASE_IDENTITY_FIELDS)assert.deepEqual(manifest[k],actual[k],'Editable source identity differs '+k);
 for(const k of c.generated_keys)assert.deepEqual(pub[k],manifest[k],'Editable public marker differs '+k);
 return true;
}
function project(manifest,root){
 const c=receipt(root);
 assert.deepEqual(Object.keys(manifest),c.current_keys,'Current release metadata inventory changed without an explicit successor receipt');
 const fixed=c.current_keys.filter(k=>!c.generated_keys.includes(k));
 assert.equal(jsonsha(pick(manifest,fixed)),c.current_non_generated_sha256,'Non-generated release metadata changed without an explicit successor receipt');
 const generatedHash=jsonsha(pick(manifest,c.generated_keys));
 assert(c.known_generated_sha256.includes(generatedHash)||exactEditableGenerated(manifest,root,c,generatedHash),'Generated asset identities differ from verified source/native release or exact editable successor');
 const view=structuredClone(pick(manifest,c.historical_keys));
 Object.assign(view,c.safe_scalar_overrides);
 view.asset_digests=structuredClone(c.historical_asset_digests);
 view.notes=view.notes.slice(0,c.historical_notes_prefix_length);
 view.bb_creation_revision_2026_10_26=structuredClone(view.bb_creation_revision_2026_10_26);
 view.bb_creation_revision_2026_10_26.artifact_sha256['scripts/reports/asset-weight-report.json']=c.historical_bb_asset_report_sha256;
 view.conversation_synthesis_2026_10_27=structuredClone(view.conversation_synthesis_2026_10_27);
 assert(Object.hasOwn(view.conversation_synthesis_2026_10_27,c.remove_conversation_amendment),'Missing exact later conversation amendment');
 delete view.conversation_synthesis_2026_10_27[c.remove_conversation_amendment];
 // Permutations contain only indices into keys already present in the
 // public manifest. Reproduce the original byte-order-sensitive JSON digests.
 for(const {at,order} of c.property_order){
  assert(at.length>0,'Invalid historical property order path');
  const parent=at.slice(0,-1).reduce((o,k)=>{assert(Object.hasOwn(o,k));return o[k];},view);
  const key=at.at(-1);assert(Object.hasOwn(parent,key));
  const obj=parent[key],keys=Object.keys(obj);
  assert(!Array.isArray(obj)&&order.length===keys.length&&new Set(order).size===keys.length&&order.every(i=>Number.isInteger(i)&&i>=0&&i<keys.length),'Invalid historical property permutation');
  parent[key]=Object.fromEntries(order.map(i=>[keys[i],obj[keys[i]]]));
 }
 for(const k of c.historical_keys)assert.equal(jsonsha(view[k]),c.historical_field_hashes[k],'Historical field changed '+k);
 assert.equal(jsonsha(view),c.projected_67_field_sha256,'Historical 67-field digest differs');
 const keys=manifest.bb_rainbow_glasses_2026_10_26.baseline_release_manifest_keys;
 assert.equal(keys.length,54);
 assert.equal(new Set(keys).size,54);
 assert.equal(jsonsha(pick(view,keys)),c.original_54_field_sha256,'Original 54-field digest differs');
 return view;
}
module.exports={project,receipt};

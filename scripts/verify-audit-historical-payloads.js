#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {readArchivePath,readPreservedPayload}=require('./lib/preserved-payload');
const root=path.resolve(__dirname,'..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),read=p=>readArchivePath(root,p),json=p=>JSON.parse(read(p));
const ledger=json('data/source-evidence/audit-repair-2026-10-29/historical-recovery.json');
const known=new Map(ledger.unrecovered_historical_routes.map(r=>[r.expected_sha256,r]));assert.equal(known.size,8);
const m=json('RELEASE_MANIFEST.json'),s=m.conversation_synthesis_2026_10_27,c=json(s.preservation_contract),u=s.follow_up_critical_thinking_2026_10_27,v=json(u.preservation_contract);
assert.equal(sha(read(s.preservation_contract)),s.contract_sha256);assert.equal(sha(read(u.preservation_contract)),u.contract_sha256);
const stages=[{name:'seven recovered branches',index:c.object_index,inventories:c.input_inventories},{name:'v28 predecessor',index:v.payload_index.path,inventories:[v.predecessor_package_inventory]}];
const verified=new Set(),gaps=new Map(),results=[];
for(const stage of stages){
 const objects=json(stage.index).payloads;let refs=0,ok=0,unavailable=0;
 for(const pin of stage.inventories){
  const filename=pin.path;assert.equal(sha(read(filename)),pin.sha256,'Source inventory changed '+filename);
  const inv=json(filename),rows=inv.files.slice();
  if(stage.name==='v28 predecessor')rows.push({path:'PACKAGE_CONTENTS_SHA256.json',sha256:sha(read(filename))});
  for(const row of rows){
   refs++;const object=objects[row.sha256];assert(object,'Missing preservation index entry '+row.path);
   if(!verified.has(row.sha256)){
    try{const value=readPreservedPayload(root,object,row.sha256);assert.equal(sha(value),row.sha256);verified.add(row.sha256);}
    catch(error){
     const allowed=known.get(row.sha256);if(!allowed)throw error;
     // A known pre-existing gap must still refer to the documented old route.
     assert.equal(object.path.replace(/^public\//,''),allowed.path.replace(/^public\//,''));gaps.set(row.sha256,{...allowed,reason:'No exact matching historical bytes in the available v32 or v9 archives. Current version retained.'});
    }
   }
   if(verified.has(row.sha256))ok++;else unavailable++;
  }
 }
 results.push({stage:stage.name,payload_references:refs,verified_references:ok,unavailable_historical_references:unavailable});
}
assert.equal(gaps.size,8);assert.equal(ledger.recovered_inherited_variants,6185);
const bundle=json('UPDATE_SOURCES/AUDIT_REPAIR_2026-10-29/historical-byte-splices.json');
for(const [key,recipe]of Object.entries(bundle.recipes)){const value=readPreservedPayload(root,{encoding:'byte-splices-v1',path:'UPDATE_SOURCES/AUDIT_REPAIR_2026-10-29/historical-byte-splices.json',key},key);assert.equal(value.length,recipe.bytes);}
const result={schema:'audit-historical-payload-verification-v1',all_available_payloads_verified:true,all_historical_payloads_recovered:false,stages:results,distinct_historical_payloads_verified:verified.size,recovered_exact_variants:Object.keys(bundle.recipes).length,known_unavailable_versions:[...gaps.values()],unseen_conversation_coverage_verified:false,scope:'Hash-checked available source payloads and explicit pre-existing historical gaps. This is not a claim of complete chat access.'};
console.log(JSON.stringify(result,null,2));

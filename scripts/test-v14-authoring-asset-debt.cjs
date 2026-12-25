'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),fixture=fs.mkdtempSync(path.join(os.tmpdir(),'v14-authoring-debt-'));
const rel='data/futureproofing/dec24-v14-authoring-asset-transition.json',receipt=require(path.join(root,rel)),a=receipt.aggregate;
const targets=receipt.changed_paths.flatMap(r=>[r.path,'public/'+r.path]);
const files=['scripts/lib/dec23-authoring-asset-debt.js','scripts/lib/release-artifact-profile.cjs','data/futureproofing/dec23-exact-authoring-asset-debt.json','data/futureproofing/dec24-v13-authoring-asset-transition.json',rel,'scripts/reports/asset-weight-budget.json','RELEASE_ID.txt','public/site-release.json','js/polymythcal-discovery.js','public/js/polymythcal-discovery.js','public/js/polymythcal-discovery.min.js',...Object.keys(receipt.inverse_files),...targets];
const previous=process.env.SS_RELEASE_ARTIFACT_PROFILE;let n=0;
try{
 for(const f of files){const p=path.join(fixture,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(root,f),p)}
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';
 const lib=require(path.join(fixture,files[0]));const gate=()=>lib.exactAggregate(a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes);
 assert(gate());n++;
 for(const args of [['0'.repeat(64),a.bytes,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes+1,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files+1,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes+1]]){assert(!lib.exactAggregate(...args));n++}
 for(const f of [...targets,...Object.keys(receipt.inverse_files),'public/js/polymythcal-discovery.min.js','scripts/reports/asset-weight-budget.json']){
  const p=path.join(fixture,f),old=fs.readFileSync(p),bad=Buffer.from(old);bad[0]^=1;fs.writeFileSync(p,bad);assert(!gate(),f+' changed bytes');n++;fs.writeFileSync(p,old);
 }
 process.env.SS_RELEASE_ARTIFACT_PROFILE='native';assert(!gate());n++;
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';assert(gate());n++;
 console.log('Exact v14 authoring asset controls:',n,'passed; original ceilings, prior raw/compiled parity, six exact source/public inverse paths, and native separation retained.');
}finally{if(previous===undefined)delete process.env.SS_RELEASE_ARTIFACT_PROFILE;else process.env.SS_RELEASE_ARTIFACT_PROFILE=previous;fs.rmSync(fixture,{recursive:true,force:true})}

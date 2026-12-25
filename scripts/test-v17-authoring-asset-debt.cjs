'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),fixture=fs.mkdtempSync(path.join(os.tmpdir(),'v17-authoring-debt-'));
const rel='data/futureproofing/dec24-v17-authoring-asset-transition.json',prev16='data/futureproofing/dec24-v16-authoring-asset-transition.json',prev15='data/futureproofing/dec24-v15-authoring-asset-transition.json',prev14='data/futureproofing/dec24-v14-authoring-asset-transition.json';
const r=require(path.join(root,rel)),v16=require(path.join(root,prev16)),v15=require(path.join(root,prev15)),v14=require(path.join(root,prev14)),a=r.aggregate;
const targets=[...v14.changed_paths,...v15.changed_paths,...r.changed_paths].flatMap(r=>[r.path,'public/'+r.path]);
const deps=['scripts/lib/dec23-authoring-asset-debt.js','scripts/lib/release-artifact-profile.cjs','data/futureproofing/dec23-exact-authoring-asset-debt.json','data/futureproofing/dec24-v13-authoring-asset-transition.json',prev14,prev15,prev16,rel,'scripts/reports/asset-weight-budget.json','RELEASE_ID.txt','public/site-release.json','js/polymythcal-discovery.js','public/js/polymythcal-discovery.js','public/js/polymythcal-discovery.min.js',...Object.keys(v14.inverse_files),...Object.keys(v15.payload_hashes),...Object.keys(v16.payload_hashes),...Object.keys(r.payload_hashes),'data/audit45-translation-governance.json','saul/downloads/saul-karim-nassau-complete-career-archive-cv.pdf','public/saul/downloads/saul-karim-nassau-complete-career-archive-cv.pdf',...targets];
const original=process.env.SS_RELEASE_ARTIFACT_PROFILE;let n=0;
try{
 for(const f of new Set(deps)){const p=path.join(fixture,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(root,f),p)}
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';
 const lib=require(path.join(fixture,deps[0])),gate=()=>lib.exactAggregate(a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes);
 assert(gate());n++;
 for(const args of [['0'.repeat(64),a.bytes,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes+1,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files+1,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes+1]]){assert(!lib.exactAggregate(...args));n++}
 for(const f of new Set([...targets,...Object.keys(v14.inverse_files),...Object.keys(v15.payload_hashes),...Object.keys(v16.payload_hashes),...Object.keys(r.payload_hashes),'data/audit45-translation-governance.json','saul/downloads/saul-karim-nassau-complete-career-archive-cv.pdf','public/saul/downloads/saul-karim-nassau-complete-career-archive-cv.pdf',rel,prev15,prev16,'public/js/polymythcal-discovery.min.js','scripts/reports/asset-weight-budget.json'])){
  const p=path.join(fixture,f),old=fs.readFileSync(p),bad=Buffer.from(old);bad[0]^=1;fs.writeFileSync(p,bad);assert(!gate(),f+' changed bytes');n++;fs.writeFileSync(p,old)
 }
 process.env.SS_RELEASE_ARTIFACT_PROFILE='native';assert(!gate());n++;process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';assert(gate());n++;
 console.log('Exact v17 authoring asset controls:',n,'passed; five CV archive routes and translation provenance, original ceiling and all earlier source pins preserved.');
}finally{if(original===undefined)delete process.env.SS_RELEASE_ARTIFACT_PROFILE;else process.env.SS_RELEASE_ARTIFACT_PROFILE=original;fs.rmSync(fixture,{recursive:true,force:true})}

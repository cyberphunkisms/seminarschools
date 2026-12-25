'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),fixture=fs.mkdtempSync(path.join(os.tmpdir(),'v13-authoring-debt-'));
const files=['scripts/lib/dec23-authoring-asset-debt.js','scripts/lib/release-artifact-profile.cjs','data/futureproofing/dec23-exact-authoring-asset-debt.json','data/futureproofing/dec24-v13-authoring-asset-transition.json','scripts/reports/asset-weight-budget.json','RELEASE_ID.txt','public/site-release.json','js/polymythcal-discovery.js','public/js/polymythcal-discovery.js','public/js/polymythcal-discovery.min.js','data/futureproofing/dec24-v14-authoring-asset-transition.json'];
const previous=process.env.SS_RELEASE_ARTIFACT_PROFILE;let passed=0;
try{
 for(const rel of files){const p=path.join(fixture,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(root,rel),p)}
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';
 const r=require(path.join(fixture,files[3])),lib=require(path.join(fixture,files[0])),a=r.aggregate,x=r.asset;
 const aggregate=()=>lib.exactAggregate(a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes);
 const asset=()=>lib.exactAsset(x.path,x.public_bytes,x.original_ceiling_bytes,true);
 assert(aggregate());passed++;assert(asset());passed++;
 for(const args of [[a.tree_sha256,a.bytes+1,a.files,a.original_ceiling_bytes],['0'.repeat(64),a.bytes,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files+1,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes+1]]){assert(!lib.exactAggregate(...args));passed++}
 for(const args of [[x.path,x.public_bytes+1,x.original_ceiling_bytes,true],[x.path,x.public_bytes,x.original_ceiling_bytes+1,true],[x.path,x.public_bytes,x.original_ceiling_bytes,false],['unknown.js',x.public_bytes,x.original_ceiling_bytes,true]]){assert(!lib.exactAsset(...args));passed++}
 for(const rel of ['js/polymythcal-discovery.js','public/js/polymythcal-discovery.js','public/js/polymythcal-discovery.min.js']){
  const p=path.join(fixture,rel),old=fs.readFileSync(p),bad=Buffer.from(old);bad[0]^=1;fs.writeFileSync(p,bad);assert(!asset()&&!aggregate());passed++;fs.writeFileSync(p,old);
 }
 process.env.SS_RELEASE_ARTIFACT_PROFILE='native';assert(!asset()&&!aggregate());passed++;
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';
 const marker=path.join(fixture,'public/site-release.json'),actual=fs.readFileSync(marker),changed=JSON.parse(actual);changed.layout_continuity={fake:true};fs.writeFileSync(marker,JSON.stringify(changed));assert.throws(()=>aggregate(),/distinct source projection/);passed++;
 console.log('Exact v13 authoring debt controls:',passed,'checks passed; source/compiled byte mutations, unknown assets, changed ceiling and native scopes refused.');
}finally{if(previous===undefined)delete process.env.SS_RELEASE_ARTIFACT_PROFILE;else process.env.SS_RELEASE_ARTIFACT_PROFILE=previous;fs.rmSync(fixture,{recursive:true,force:true})}

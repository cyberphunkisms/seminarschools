'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),fixture=fs.mkdtempSync(path.join(os.tmpdir(),'v16-authoring-debt-'));
const rel='data/futureproofing/dec24-v16-authoring-asset-transition.json',prev15='data/futureproofing/dec24-v15-authoring-asset-transition.json',prev14='data/futureproofing/dec24-v14-authoring-asset-transition.json';
const r=require(path.join(root,rel)),v15=require(path.join(root,prev15)),v14=require(path.join(root,prev14)),a=r.aggregate;
const targets=[...v14.changed_paths,...v15.changed_paths,...r.changed_paths].flatMap(r=>[r.path,'public/'+r.path]);
const deps=['scripts/lib/dec23-authoring-asset-debt.js','scripts/lib/release-artifact-profile.cjs','data/futureproofing/dec23-exact-authoring-asset-debt.json','data/futureproofing/dec24-v13-authoring-asset-transition.json',prev14,prev15,rel,'scripts/reports/asset-weight-budget.json','RELEASE_ID.txt','public/site-release.json','js/polymythcal-discovery.js','public/js/polymythcal-discovery.js','public/js/polymythcal-discovery.min.js',...Object.keys(v14.inverse_files),...Object.keys(v15.payload_hashes),...Object.keys(r.payload_hashes),...targets];
const original=process.env.SS_RELEASE_ARTIFACT_PROFILE;let n=0;
try{
 for(const f of new Set(deps)){const p=path.join(fixture,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.copyFileSync(path.join(root,f),p)}
 // Historical fixture: V17's reviewed archive-link successor legitimately
 // overwrote all five V16 CV pages. Recreate only that exact predecessor in
 // the disposable test tree; do not substitute hashes or alter the real gate.
 const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
 const rows=r.changed_paths.flatMap(x=>[[x.path,'authoring_source',x.source.sha256],[`public/${x.path}`,'authoring_public',x.new.sha256]]);
 const stale=rows.filter(([f,k,want])=>sha(fs.readFileSync(path.join(fixture,f)))!==want);
 if(stale.length){
  assert.equal(stale.length,rows.length,'Mixed historical V16/V17 source; refuse fixture reconstruction');
  const successor='data/futureproofing/dec24-v17-authoring-asset-transition.json',contractPath='release/saul-map-archive-fallback/contract.json';
  const next=require(path.join(root,successor)),raw=fs.readFileSync(path.join(root,contractPath));
  assert.equal(sha(raw),next.payload_hashes[contractPath],'Unreviewed V17 archive inverse');
  const c=JSON.parse(raw);assert.equal(c.schema,'saul-map-archive-fallback-translation-dec24-v1');
  for(const [f,k,want] of rows){const cv=f.replace(/^public\//,''),v=c.kinds[k][cv],p=path.join(fixture,f),before=fs.readFileSync(p);assert.equal(v.before,want);assert.equal(sha(before),v.after,'Not an exact V17 successor '+f);let t=before.toString('utf8');const pairs=[...c.replacements];if(cv!=='saul/index.html')pairs.push([v.meta_before,v.meta_after]);for(const [from,to] of pairs.reverse()){assert.equal(t.split(to).length,2);t=t.replace(to,()=>from)}const restored=Buffer.from(t);assert.equal(sha(restored),want);fs.writeFileSync(p,restored);}
 }
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';
 const lib=require(path.join(fixture,deps[0])),gate=()=>lib.exactAggregate(a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes);
 assert(gate());n++;
 for(const args of [['0'.repeat(64),a.bytes,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes+1,a.files,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files+1,a.original_ceiling_bytes],[a.tree_sha256,a.bytes,a.files,a.original_ceiling_bytes+1]]){assert(!lib.exactAggregate(...args));n++}
 for(const f of new Set([...targets,...Object.keys(v14.inverse_files),...Object.keys(v15.payload_hashes),...Object.keys(r.payload_hashes),rel,prev15,'public/js/polymythcal-discovery.min.js','scripts/reports/asset-weight-budget.json'])){
  const p=path.join(fixture,f),old=fs.readFileSync(p),bad=Buffer.from(old);bad[0]^=1;fs.writeFileSync(p,bad);assert(!gate(),f+' changed bytes');n++;fs.writeFileSync(p,old)
 }
 process.env.SS_RELEASE_ARTIFACT_PROFILE='native';assert(!gate());n++;process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';assert(gate());n++;
 console.log('Exact v16 authoring asset controls:',n,'passed; five CV headings, original ceiling and all earlier source pins preserved.');
}finally{if(original===undefined)delete process.env.SS_RELEASE_ARTIFACT_PROFILE;else process.env.SS_RELEASE_ARTIFACT_PROFILE=original;fs.rmSync(fixture,{recursive:true,force:true})}

'use strict';
// Repair two concrete rendered failures while preserving all earlier exact
// generated-owner receipts and reader-wrap predecessor evidence.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const here=__dirname,root=path.resolve(here,'../../..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const receipt=require('./receipt.json');
function safe(base,rel){assert(typeof rel==='string'&&rel.startsWith('public/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'),rel);let p=path.resolve(base,rel);assert(p.startsWith(base+path.sep)&&fs.realpathSync(p)===p&&fs.lstatSync(p).isFile(),rel);return p}
function replace(s,a,b){assert.equal(s.split(a).length,2,a);return s.replace(a,b);}
function rows(){assert.equal(receipt.assets.length,2);assert.equal(receipt.pages.length,17);let r=[...receipt.assets,...receipt.pages];assert.equal(new Set(r.map(x=>x.path)).size,19);for(const x of r)assert(/^[a-f0-9]{64}$/.test(x.before)&&/^[a-f0-9]{64}$/.test(x.after));return r}
function validateFinal(base=root,layoutRows=new Map()){
 const out=new Map();
 for(const r of rows()){
  const p=safe(base,r.path),late=layoutRows.get(r.path);if(late)assert.equal(late.before,r.after,'Layout predecessor is not exact runtime successor '+r.path);const s=late?late.previous:fs.readFileSync(p,'utf8');assert(typeof s==='string','Missing layout inverse '+r.path);
  assert.equal(sha(s),r.after,'Runtime repair successor mismatch '+r.path);
  const previous=replace(s,r.new,r.old);assert.equal(sha(previous),r.before,'Runtime inverse mismatch '+r.path);out.set(r.path,{...r,previous});
 }
 return out;
}
function run(base=root,check=false){
 if(check){
  const marker=JSON.parse(fs.readFileSync(safe(base,'public/site-release.json'),'utf8'));
  if(marker.layout_continuity){
   const layout=require('../layout-continuity/validate.cjs').validateFinal(base);
   const finalRoutes=require('../final-route-lineage/validate.cjs').validateFinal(base);
   const proofs=validateFinal(base,new Map([...finalRoutes,...layout]));
   for(const [k,r] of proofs)assert.equal(marker.asset_digests[k.slice(7)],finalRoutes.get(k)?.after||layout.get(k)?.after||r.after,'Runtime marker lineage differs '+k);
   console.log('Runtime surface gate: 19 exact file successes, including late layout successor');return 0;
  }
 }
 const plan=[];
 for(const r of rows()){
  const p=safe(base,r.path),old=fs.readFileSync(p),hash=sha(old);assert([r.before,r.after].includes(hash),'Unknown rendered predecessor '+r.path);
  if(hash===r.after){assert.equal(sha(replace(old.toString(),r.new,r.old)),r.before);continue;}
  const next=Buffer.from(replace(old.toString(),r.old,r.new));assert.equal(sha(next),r.after);plan.push({p,old,next});
 }
 const mp=safe(base,'public/site-release.json'),old=fs.readFileSync(mp),m=JSON.parse(old);
 for(const r of rows()){
  const k=r.path.slice(7);assert([undefined,r.before,r.after].includes(m.asset_digests[k]),'Unknown rendered asset marker '+k);m.asset_digests[k]=r.after;
 }
 m.runtime_surface_continuity={lesson_language_overlay:16,module_catalogue_art:1,canonical_geometry_unchanged:true,identity_fixture_only:true};
 const next=Buffer.from(JSON.stringify(m,null,2)+'\n');if(!next.equals(old))plan.push({p:mp,old,next});
 if(check){assert.equal(plan.length,0,'Runtime finalization not applied');validateFinal(base);console.log('Runtime surface gate: 19 exact file successes');return 0;}
 function atomic(p,b){const tmp=p+'.runtime-'+process.pid;fs.writeFileSync(tmp,b,{flag:'wx',mode:fs.statSync(p).mode&0o777});fs.renameSync(tmp,p)}
 const done=[];try{for(const x of plan){assert(fs.readFileSync(x.p).equals(x.old));atomic(x.p,x.next);done.push(x);}}catch(e){for(const x of done.reverse())atomic(x.p,x.old);throw e;}
 validateFinal(base);console.log('Runtime surface publisher:',plan.length,'changed files including marker');return plan.length;
}
module.exports={validateFinal,run};
if(require.main===module)run(root,process.argv.includes('--check'));

'use strict';
// Late writer for generated pages emitted after the canonical wrapping finalizer.
// Keep exact prior bytes, preserve all body content, and inherit one shared CSS.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const here=__dirname,root=path.resolve(here,'../../..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const version=require('../../../scripts/lib/sitewide-type-zoom-version').SITEWIDE_TYPE_ZOOM_VERSION;
const LINK='<link rel="stylesheet" href="/css/site-wide-type-zoom.css?v='+version+'" data-site-wide-type-zoom="'+version+'">\n';
const re=/<link\b[^>]*\bhref=["']\/css\/site-wide-type-zoom\.css(?:\?[^"']*)?["'][^>]*>/gi;
function safe(base,rel){assert(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'),rel);const p=path.resolve(base,rel);assert(p.startsWith(base+path.sep));assert(fs.realpathSync(p)===p&&fs.lstatSync(p).isFile(),rel);return p;}
function forward(s){assert.equal((s.match(re)||[]).length,0);assert.equal(s.split('</head>').length,2);return s.replace('</head>',LINK+'</head>');}
function reverse(s){assert.equal(s.split(LINK+'</head>').length,2);assert.equal((s.match(re)||[]).length,1);return s.replace(LINK+'</head>','</head>');}
function records(base=root){
 const rows=JSON.parse(fs.readFileSync(path.join(here,'receipt.json'),'utf8'));
 assert.equal(rows.length,2160);assert.equal(new Set(rows.map(x=>x.path)).size,rows.length);
 for(const r of rows){assert(r.path.endsWith('.html')&&r.path!=='google20234ae70106ee9d.html'&&r.path!=='public/google20234ae70106ee9d.html');assert(/^[a-f0-9]{64}$/.test(r.before)&&/^[a-f0-9]{64}$/.test(r.after)&&r.before!==r.after);safe(base,r.path);}
 return rows;
}
function validateFinal(base=root,runtimeRows=new Map(),layoutRows=new Map()){
 const rows=records(base),out=new Map();
 for(const r of rows){
  const late=runtimeRows.get(r.path)||layoutRows.get(r.path);
  if(late)assert.equal(late.before,r.after,'Late predecessor is not the exact reader-wrap successor '+r.path);
  const s=late?late.previous:fs.readFileSync(safe(base,r.path),'utf8');
  assert.equal(sha(s),r.after,'Reader wrapping successor mismatch '+r.path);
  assert.equal(sha(reverse(s)),r.before,'Reader wrapping inverse mismatch '+r.path);
  out.set(r.path,r);
 }
 return out;
}
function run(base=root,check=false){
 const rows=records(base),plan=[];
 if(check){
  const marker=JSON.parse(fs.readFileSync(safe(base,'public/site-release.json'),'utf8'));
  if(marker.runtime_surface_continuity){
   const layout=marker.layout_continuity?require('../layout-continuity/validate.cjs').validateFinal(base):new Map();
   const finalRoutes=require('../final-route-lineage/validate.cjs').validateFinal(base),owners=new Map([...finalRoutes,...layout]);
   const late=require('../runtime-fixes/publish.cjs').validateFinal(base,owners);validateFinal(base,late,owners);
   for(const r of rows.filter(x=>x.path.startsWith('public/')))assert.equal(marker.asset_digests[r.path.slice(7)],finalRoutes.get(r.path)?.after||layout.get(r.path)?.after||late.get(r.path)?.after||r.after,'Reader wrapping marker lineage differs');
   console.log('Reader wrapping gate: all 2160 exact reversible source/public files, including late runtime successor');
   return 0;
  }
 }
 for(const r of rows){const p=safe(base,r.path),old=fs.readFileSync(p),s=old.toString('utf8'),h=sha(old);assert([r.before,r.after].includes(h),'Unknown reader wrapping predecessor '+r.path);
  if(h===r.after){assert.equal(sha(reverse(s)),r.before);continue;}
  const next=Buffer.from(forward(s));assert.equal(sha(next),r.after);assert.equal(sha(reverse(next.toString('utf8'))),r.before);plan.push({p,old,next});
 }
 const mp=safe(base,'public/site-release.json'),old=fs.readFileSync(mp),m=JSON.parse(old);
 for(const r of rows.filter(x=>x.path.startsWith('public/'))){const k=r.path.slice(7);assert([undefined,r.before,r.after].includes(m.asset_digests[k]),'Unknown reader wrap asset marker '+k);m.asset_digests[k]=r.after;}
 const next=Buffer.from(JSON.stringify(m,null,2)+'\n');if(!next.equals(old))plan.push({p:mp,old,next});
 if(check){assert.equal(plan.length,0,'Reader wrapping finalization not applied');validateFinal(base);console.log('Reader wrapping gate: all 2160 exact reversible source/public files');return 0;}
 function atomic(p,b){const tmp=p+'.wrap-'+process.pid;fs.writeFileSync(tmp,b,{flag:'wx',mode:fs.statSync(p).mode&0o777});fs.renameSync(tmp,p)}
 const done=[];try{for(const x of plan){assert(fs.readFileSync(x.p).equals(x.old));atomic(x.p,x.next);done.push(x);}}catch(e){for(const x of done.reverse())atomic(x.p,x.old);throw e;}
 validateFinal(base);console.log('Reader wrapping publisher:',plan.length,'changed files including marker');return plan.length;
}
module.exports={forward,reverse,validateFinal,run,LINK};
if(require.main===module)run(root,process.argv.includes('--check'));

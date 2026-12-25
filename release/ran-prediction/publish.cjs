'use strict';
// Native late owner for the public student lesson and worksheet only.
// Separate private teacher guide is not in this repository or publisher.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'../..'),C=require('./contract.json'),routes=Object.keys(C.routes),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),dump=x=>JSON.stringify(x,null,2)+'\n';
const allRoutes=Object.keys(require('../extensions/lesson-navigation-continuity/contract.json').routes);
assert.deepEqual(routes,['modules/1/index.html','modules/english/ran/index.html']);assert.equal(allRoutes.length,732);
function safe(base,rel){const f=path.join(base,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Unsafe Ran path '+rel);return f}
function transform(rel,data,reverse=false){
 const row=C.routes[rel],input=Buffer.isBuffer(data)?data:Buffer.from(data);assert(row);assert.equal(sha(input),reverse?row.after:row.before,'Unexpected Ran predecessor '+rel);
 const used=[],pieces=[];let delta=0,last=0;
 for(const s of row.spans){
  const old=Buffer.from(s.old),next=Buffer.from(s.new),pos=reverse?s.offset+delta:s.offset,from=reverse?next:old,to=reverse?old:next;
  assert(pos>=last&&input.subarray(pos,pos+from.length).equals(from),'Ran exact replacement differs '+rel);
  pieces.push(input.subarray(last,pos),to);last=pos+from.length;delta+=next.length-old.length;
 }
 pieces.push(input.subarray(last));const result=Buffer.concat(pieces);assert.equal(sha(result),reverse?row.before:row.after,'Ran successor digest '+rel);return result;
}
function lessonDigest(base){const rows={};for(const rel of allRoutes)rows['/'+rel.replace(/index\.html$/,'')]=sha(fs.readFileSync(safe(base,rel)));return sha(dump(Object.fromEntries(Object.entries(rows).sort(([a],[b])=>a<b?-1:a>b?1:0))))}
function receipt(){return Object.fromEntries(routes.map(rel=>[rel,{before:C.routes[rel].before,after:C.routes[rel].after}]))}
function pdfReceipt(){return Object.fromEntries(Object.entries(C.pdfs).map(([rel,q])=>[rel,{before:q.before,after:q.after}]))}
function put(p,data){const temp=p+'.ran-'+process.pid;try{fs.writeFileSync(temp,data,{flag:'wx',mode:fs.statSync(p).mode&0o777});fs.renameSync(temp,p)}finally{if(fs.existsSync(temp))fs.unlinkSync(temp)}}
function native(root=ROOT,check=false){
 const base=path.join(fs.realpathSync(root),'public'),mf=safe(base,'site-release.json'),prior=fs.readFileSync(mf),m=JSON.parse(prior),present=Boolean(m.ran_prediction_continuity);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');assert.equal(m.learning_modules.practice_routes,732);
 // The final boundary also checks the known later exact section repair.
 // Validate that owner first, then invert its two bytes-only successors before
 // applying the original prediction proof. Never trust a replacement digest
 // alone, skip the original print checks, or accept a mixed marker.
 const hasSection=Object.hasOwn(m,'ran_section_closure')||Object.hasOwn(m,'ran_section_aggregate');
 const section=hasSection?require('./structure.cjs'):null;
 if(section){assert(present,'Ran section successor without prediction receipt');assert.equal(section.run(root,true),0);}
 const expected=section?section.contract.lesson_aggregate.after:present?C.lesson_aggregate.after:C.lesson_aggregate.before;
 assert.equal(m.learning_modules.lesson_pages_sha256,expected,'Ran previous lesson aggregate marker differs');
 assert.equal(lessonDigest(base),expected,'Ran actual 732-lesson aggregate differs');
 const plan=[];
 if(present){
  assert.deepEqual(m.ran_prediction_continuity,receipt());assert.deepEqual(m.ran_prediction_pdfs,pdfReceipt());assert.deepEqual(m.ran_prediction_lesson_aggregate,C.lesson_aggregate);
 }else assert(!check,'Ran successor proof absent');
 for(const rel of routes){
  const q=C.routes[rel],f=safe(base,rel),old=fs.readFileSync(f);
  assert.equal(m.lesson_navigation_continuity[rel].after,q.before,'Ran navigation predecessor differs');
  const finalDigest=section?section.contract.routes[rel].after:present?q.after:q.before;
  assert([undefined,finalDigest].includes(m.asset_digests[rel]),'Ran route marker differs');
  if(present){const prediction=section?section.transform(rel,old,true):old;transform(rel,prediction,true);assert.equal(m.asset_digests[rel],finalDigest)}
  else {const next=transform(rel,old);assert(transform(rel,next,true).equals(old));plan.push([f,old,next]);m.asset_digests[rel]=q.after}
 }
 for(const [rel,q] of Object.entries(C.pdfs)){
  const f=safe(base,rel),old=fs.readFileSync(f),next=fs.readFileSync(path.join(__dirname,q.payload));
  assert.equal(sha(next),q.after,'Ran public print payload modified');
  assert.equal(sha(old),present?q.after:q.before,'Unreviewed Ran print predecessor');
  assert([undefined,present?q.after:q.before].includes(m.asset_digests[rel]),'Ran print marker differs');
  if(present)assert.equal(m.asset_digests[rel],q.after);
  else{plan.push([f,old,next]);m.asset_digests[rel]=q.after}
 }
 if(present)return 0;
 m.ran_prediction_continuity=receipt();m.ran_prediction_pdfs=pdfReceipt();m.ran_prediction_lesson_aggregate=C.lesson_aggregate;m.learning_modules.lesson_pages_sha256=C.lesson_aggregate.after;
 plan.push([mf,prior,Buffer.from(dump(m))]);
 for(const [p,b] of plan)assert(fs.readFileSync(p).equals(b),'Concurrent Ran change '+p);
 const done=[];try{for(const [p,b,n] of plan){put(p,n);done.push([p,b])}assert.equal(lessonDigest(base),C.lesson_aggregate.after)}catch(e){for(const [p,b]of done.reverse())put(p,b);throw e}
 return done.length;
}
module.exports={native,reverse:(r,s)=>transform(r,s,true).toString('utf8'),routes,contract:C,lessonDigest};
if(require.main===module)console.log('Ran prediction and paper continuity:',native(ROOT,process.argv.includes('--check')),'exact changed files');

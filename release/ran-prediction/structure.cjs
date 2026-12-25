'use strict';
// Preserve the reviewed prediction text and no-script fallback. The prior
// publisher accidentally replaced the closing watch section with that fallback.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const C=require('./structure.json'),prior=require('./publish.cjs'),routes=Object.keys(C.routes),key='ran_section_closure',sha=x=>crypto.createHash('sha256').update(x).digest('hex'),dump=x=>JSON.stringify(x,null,2)+'\n';
assert.deepEqual(routes,prior.routes);assert.equal(C.lesson_aggregate.before,prior.contract.lesson_aggregate.after);assert.equal(C.lesson_aggregate.count,732);
function transform(rel,data,reverse=false){
 const q=C.routes[rel],b=Buffer.from(data),ins=Buffer.from(q.insert);assert(q);assert.equal(q.before,prior.contract.routes[rel].after);
 assert.equal(sha(b),reverse?q.after:q.before,'Ran section exact predecessor differs '+rel);
 const out=reverse?Buffer.concat([b.subarray(0,q.offset),b.subarray(q.offset+ins.length)]):Buffer.concat([b.subarray(0,q.offset),ins,b.subarray(q.offset)]);
 if(reverse)assert(b.subarray(q.offset,q.offset+ins.length).equals(ins));
 assert.equal(sha(out),reverse?q.before:q.after,'Ran section exact successor differs '+rel);return out;
}
const receipt=()=>Object.fromEntries(routes.map(rel=>[rel,{before:C.routes[rel].before,after:C.routes[rel].after}]));
function safe(base,rel){const p=path.join(base,rel);assert.equal(fs.realpathSync(p),p);assert(fs.lstatSync(p).isFile());return p}
function put(p,data){const t=p+'.ran-section-'+process.pid;try{fs.writeFileSync(t,data,{flag:'wx',mode:fs.statSync(p).mode&0o777});fs.renameSync(t,p)}finally{if(fs.existsSync(t))fs.unlinkSync(t)}}
function run(root=path.resolve(__dirname,'../..'),check=false){
 const base=path.join(fs.realpathSync(root),'public'),mf=safe(base,'site-release.json'),raw=fs.readFileSync(mf),m=JSON.parse(raw),present=Boolean(m[key]),expected=present?C.lesson_aggregate.after:C.lesson_aggregate.before;
 assert.deepEqual(m.ran_prediction_lesson_aggregate,prior.contract.lesson_aggregate);assert.equal(m.learning_modules.lesson_pages_sha256,expected);assert.equal(prior.lessonDigest(base),expected);
 if(present){assert.deepEqual(m[key],receipt());assert.deepEqual(m.ran_section_aggregate,C.lesson_aggregate)}else assert(!check,'Ran section receipt absent');
 const plan=[];
 for(const rel of routes){const q=C.routes[rel],p=safe(base,rel),old=fs.readFileSync(p);assert.equal(m.ran_prediction_continuity[rel].after,q.before);assert.equal(m.asset_digests[rel],present?q.after:q.before);
 if(present){const prev=transform(rel,old,true);prior.reverse(rel,prev);continue}
 const next=transform(rel,old);assert(transform(rel,next,true).equals(old));plan.push([p,old,next]);m.asset_digests[rel]=q.after}
 if(present)return 0;
 m[key]=receipt();m.ran_section_aggregate=C.lesson_aggregate;m.learning_modules.lesson_pages_sha256=C.lesson_aggregate.after;plan.push([mf,raw,Buffer.from(dump(m))]);
 for(const [p,b] of plan)assert(fs.readFileSync(p).equals(b),'Concurrent Ran section change '+p);
 const done=[];try{for(const [p,b,n] of plan){put(p,n);done.push([p,b])}assert.equal(prior.lessonDigest(base),C.lesson_aggregate.after)}catch(e){for(const [p,b]of done.reverse())put(p,b);throw e}
 return done.length;
}
module.exports={key,routes,reverse:(r,s)=>transform(r,s,true).toString('utf8'),run,transform,contract:C};
if(require.main===module){
 const root=path.resolve(__dirname,'../..'),check=process.argv.includes('--check');
 console.log('Ran final section structure:',run(root,check),'exact changed files');
 if(check){assert.equal(prior.native(root,true),0);console.log('Ran composed prediction, original print and section receipts verified');}
}

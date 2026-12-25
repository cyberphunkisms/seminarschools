'use strict';
// Late exact native archive controller repair, not the held unified Work page.
// Original media metadata, artwork, route and all externalized journey bytes stay intact.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'../../..'),contract=require('./contract.json'),routes=Object.keys(contract),rel=routes[0],journey='bb/opening/journey-fa0114adab99af.json',sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const required={journey:'fa0114adab99afe467ec50975fef44a8f629a05430a7bfef15c4241bdc6f2244',entrance:'7b22dd529d67323c10ad62ac1acf6162c6fa15878d3ffe05c0b25329861e63fa'};
function exact(s,a,b){assert.equal(s.split(a).length,2,'BB clip replacement not unique');return s.replace(a,()=>b)}
function transform(route,s,reversed=false){assert.equal(route,rel);const row=contract[route];assert.equal(sha(s),reversed?row.after:row.before,'Unexpected BB clip predecessor '+route);for(const [a,b] of reversed?[...row.replacements].reverse():row.replacements){s=reversed?exact(s,b,a):exact(s,a,b)}assert.equal(sha(s),reversed?row.before:row.after,'Unexpected BB clip successor');return s}
function safe(base,r){const f=path.join(base,r);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Unsafe BB clip path '+r);return f}
function native(root=ROOT,check=false){
 const base=path.join(fs.realpathSync(root),'public'),f=safe(base,rel),mp=safe(base,'site-release.json'),old=fs.readFileSync(f,'utf8'),oldMarker=fs.readFileSync(mp,'utf8'),m=JSON.parse(oldMarker),row=contract[rel];
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');assert.equal(sha(fs.readFileSync(safe(base,journey))),required.journey,'Externalized journey modified; reconcile latest source before patch');
 assert.equal(sha(fs.readFileSync(safe(base,'bb/index.html'))),required.entrance,'Canonical entrance drift; do not apply this old route patch to a new unified BB');
 const receipt={[rel]:{before:row.before,after:row.after}};
 if(m.bb_clip_completion){assert.deepEqual(m.bb_clip_completion,receipt);assert.equal(m.asset_digests[rel],row.after,'BB clip marker differs');transform(rel,old,true);return 0}
 assert(!check,'BB clip completion guard missing');assert.equal(m.asset_digests[rel],row.before,'BB clip marker predecessor differs');
 const next=transform(rel,old);m.bb_clip_completion=receipt;m.asset_digests[rel]=row.after;
 assert.equal(fs.readFileSync(f,'utf8'),old);assert.equal(fs.readFileSync(mp,'utf8'),oldMarker);
 fs.writeFileSync(f,next);try{fs.writeFileSync(mp,JSON.stringify(m,null,2)+'\n')}catch(e){fs.writeFileSync(f,old);throw e}
 return 2;
}
module.exports={routes,native,reverse:(r,s)=>transform(r,s,true)};
if(require.main===module)console.log('Bookworm actual clip completion:',native(ROOT,process.argv.includes('--check')),'changes');

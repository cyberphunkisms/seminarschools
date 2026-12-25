'use strict';
// Exact final-stage patch, applied after dynamic-link and layout owners.
// Preserve their receipts and prove the inverse rather than editing history.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const contract=require('./contract.json'),ROOT=path.resolve(__dirname,'../../..');
const routes=Object.keys(contract),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function exact(text,a,b){assert.equal(text.split(a).length,2,'AP gallery patch anchor not unique');return text.replace(a,()=>b)}
function transform(rel,s,reverse=false){const row=contract[rel];assert(row);assert.equal(sha(s),reverse?row.after:row.before,'AP gallery predecessor differs '+rel);for(const [a,b] of reverse?[...row.replacements].reverse():row.replacements)s=reverse?exact(s,b,a):exact(s,a,b);assert.equal(sha(s),reverse?row.before:row.after,'AP gallery successor differs '+rel);return s}
function native(root=ROOT,check=false){
 const base=path.join(fs.realpathSync(root),'public');const marker=path.join(base,'site-release.json'),old=fs.readFileSync(marker,'utf8'),m=JSON.parse(old);
 assert(m.release_id==='seminar-schools-illustrated-notebooks-2026-12-22','Unexpected release identity');
 const plan=[],receipt={};
 for(const rel of routes){const c=contract[rel],f=path.join(base,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Unsafe gallery path '+rel);const s=fs.readFileSync(f,'utf8');receipt[rel]={before:c.before,after:c.after};
  if(m.ap_gallery_continuity){assert.equal(sha(s),c.after,'AP gallery successor differs '+rel);assert.equal(m.asset_digests[rel],c.after,'AP gallery marker differs '+rel);transform(rel,s,true)}
  else{assert(!check,'AP gallery repair absent');if(m.asset_digests[rel])assert.equal(m.asset_digests[rel],c.before,'AP gallery predecessor receipt differs '+rel);plan.push({f,old:s,next:transform(rel,s)});m.asset_digests[rel]=c.after;}
 }
 const overlap='modules/aparthistory/gallery/index.html';
 assert.equal(m.dynamic_link_continuity[overlap].after,contract[overlap].before,'AP gallery predecessor not bound to earlier dynamic-link repair');
 if(m.ap_gallery_continuity){assert.deepEqual(m.ap_gallery_continuity,receipt);return 0}
 m.ap_gallery_continuity=receipt;plan.push({f:marker,old,next:JSON.stringify(m,null,2)+'\n'});
 const done=[];try{for(const r of plan){assert.equal(fs.readFileSync(r.f,'utf8'),r.old,'Concurrent AP gallery edit');fs.writeFileSync(r.f,r.next);done.push(r)}}catch(e){for(const r of done.reverse())fs.writeFileSync(r.f,r.old);throw e}
 return plan.length;
}
module.exports={routes,native,reverse:(rel,s)=>transform(rel,s,true)};
if(require.main===module)console.log('AP gallery continuity:',native(ROOT,process.argv.includes('--check')),'files and marker changes');

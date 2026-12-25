'use strict';
// Before a file or an artwork is selected there is no link destination.
// Keep these controls hidden and href-free until their existing code sets it.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const spec={
 'bookwormcard/return/index.html':{id:'view-source',script:'bookwormcard/return/return-card.js',set:'link.href = sourceUrl;',show:'link.hidden = false;'},
 'modules/aparthistory/gallery/index.html':{id:'open-image',script:'modules/aparthistory/gallery/gallery.js',set:'sourceImage.href = view.url;',show:'sourceImage.hidden = false;'}
};
function transform(rel,s,reverse=false){
 const r=spec[rel];assert(r);const regex=new RegExp('<a id="'+r.id+'"([^>]*?)>','g'),m=[...s.matchAll(regex)];assert.equal(m.length,1,'Missing dynamic link '+r.id);assert(/\shidden(?:\s|$)/.test(m[0][1]),'Dynamic link starts visible');
 const before='<a id="'+r.id+'" href="#"',after='<a id="'+r.id+'"';
 if(reverse){assert(!m[0][1].includes('href='));const next=s.replace(after,before);assert.equal(transform(rel,next),s);return next}
 if(!m[0][1].includes('href='))return s;
 assert.equal(s.split(before).length,2,'Unexpected dynamic link placeholder');
 return s.replace(before,after)
}
function plan(base){
 return Object.entries(spec).map(([rel,r])=>{
  const f=path.join(base,rel),j=path.join(base,r.script);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile());
  const code=fs.readFileSync(j,'utf8');assert(code.indexOf(r.set)>=0&&code.indexOf(r.set)<code.indexOf(r.show),'Dynamic destination must be installed before showing link: '+rel);
  const old=fs.readFileSync(f,'utf8');return {rel,f,old,next:transform(rel,old)}
 })
}
function apply(rows,check=false){const changes=rows.filter(r=>r.old!==r.next);if(check){assert.equal(changes.length,0,'Dynamic link repair absent');return 0}
 const done=[];try{for(const r of changes){assert.equal(fs.readFileSync(r.f,'utf8'),r.old);fs.writeFileSync(r.f,r.next);done.push(r)}}catch(e){for(const r of done.reverse())fs.writeFileSync(r.f,r.old);throw e}return changes.length;
}
function source(root=ROOT,check=false){return apply(plan(fs.realpathSync(root)),check)}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const pub=path.join(root,'public'),rows=plan(pub),f=path.join(pub,'site-release.json'),old=fs.readFileSync(f,'utf8'),m=JSON.parse(old);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 if(m.dynamic_link_continuity){for(const r of rows){assert.equal(r.old,r.next);assert.equal(m.dynamic_link_continuity[r.rel].after,sha(r.old));if(m.asset_digests[r.rel])assert.equal(m.asset_digests[r.rel],sha(r.old))}return 0}
 assert(!check);const evidence={};for(const r of rows){const before=sha(r.old),after=sha(r.next);assert.notEqual(before,after);if(m.asset_digests[r.rel]){assert.equal(m.asset_digests[r.rel],before);m.asset_digests[r.rel]=after}evidence[r.rel]={before,after}}
 m.dynamic_link_continuity=evidence;rows.push({f,old,next:JSON.stringify(m,null,2)+'\n'});return apply(rows)
}
module.exports={source,native,reverse:(rel,s)=>transform(rel,s,true)};
if(require.main===module)console.log('Dynamic hidden links:',(process.argv.includes('--source')?source:native)(ROOT,process.argv.includes('--check')),'exact files changed');

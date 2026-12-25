'use strict';
// The module universe replaced the old long page. Preserve old fragment URLs
// while linking the home tree straight to the English subject folders.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const target=id=>'/modules/english/#'+id;
function home(s){
 const matches=[...s.matchAll(/<script type="application\/json" id="home-web-data">([\s\S]*?)<\/script>/g)];assert.equal(matches.length,1);
 const data=JSON.parse(matches[0][1]);
 for(const [nodeId,id] of [['film-scenes','film'],['short-fiction','fiction']]){
  const n=data.nodes.filter(x=>x.id===nodeId);assert.equal(n.length,1);assert(['/modules/#'+id,target(id)].includes(n[0].href),'Unreviewed home destination');n[0].href=target(id);
 }
 const render=require('../../../scripts/build-project-catalogue').renderHomeData;
 return render(s,data);
}
const compat='<nav class="doors" aria-label="English lesson collections"><a id="film" href="/modules/english/#film">Film and television scenes</a><a id="fiction" href="/modules/english/#fiction">Short fiction</a></nav>\n ';
function modules(s){
 if(s.includes(compat))return s;
 assert(!/\bid=["'](?:film|fiction)["']/.test(s),'Conflicting old module fragment');
 const a='<nav class="doors" aria-label="Bookworm journeys">';assert.equal(s.split(a).length,2,'Unexpected module universe doorway');
 return s.replace(a,()=>compat+a);
}
const script='<script id="ss-english-deep-link">(()=>{function openFolder(){const id=location.hash.slice(1);if(!["film","fiction"].includes(id))return;const folder=document.getElementById(id);if(folder?.tagName!=="DETAILS")return;folder.open=true;folder.scrollIntoView({block:"start",behavior:"auto"});setTimeout(()=>{if(location.hash==="#"+id)folder.querySelector("summary")?.focus({preventScroll:true});},150);}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",openFolder,{once:true});else openFolder();addEventListener("load",openFolder,{once:true});addEventListener("hashchange",openFolder);})();</script>';
function english(s){
 for(const id of ['film','fiction'])assert.equal((s.match(new RegExp('<details\\b[^>]*id="'+id+'"','g'))||[]).length,1,'Missing actual English folder');
 if(s.includes(script))return s;
 assert.equal(s.split('</body>').length,2);return s.replace('</body>',script+'\n</body>');
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const pub=path.join(root,'public'),marker=path.join(pub,'site-release.json'),old=fs.readFileSync(marker,'utf8'),m=JSON.parse(old);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 const rows=[['index.html',home],['modules/index.html',modules],['modules/english/index.html',english]].map(([rel,fn])=>{
  const f=path.join(pub,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile());const old=fs.readFileSync(f,'utf8');return {rel,f,old,next:fn(old)}
 });
 if(m.home_lesson_link_continuity){for(const r of rows){assert.equal(r.old,r.next);assert.equal(m.home_lesson_link_continuity[r.rel].after,sha(r.old));assert.equal(m.asset_digests[r.rel],sha(r.old))}return 0}
 assert(!check);const evidence={};for(const r of rows){assert.equal(m.asset_digests[r.rel],sha(r.old),'Unbound home/lesson predecessor');m.asset_digests[r.rel]=sha(r.next);evidence[r.rel]={before:sha(r.old),after:sha(r.next)}}
 m.home_lesson_link_continuity=evidence;
 const result=[];try{for(const r of rows){assert.equal(fs.readFileSync(r.f,'utf8'),r.old);fs.writeFileSync(r.f,r.next);result.push(r)}assert.equal(fs.readFileSync(marker,'utf8'),old);fs.writeFileSync(marker,JSON.stringify(m,null,2)+'\n')}catch(error){for(const r of result.reverse())fs.writeFileSync(r.f,r.old);fs.writeFileSync(marker,old);throw error}
 return rows.filter(r=>r.old!==r.next).length;
}
function reverse(rel,s){
 if(rel==='index.html'){
  const match=s.match(/<script type="application\/json" id="home-web-data">([\s\S]*?)<\/script>/);assert(match);
  const data=JSON.parse(match[1]);
  for(const [nodeId,id] of [['film-scenes','film'],['short-fiction','fiction']]){const n=data.nodes.find(x=>x.id===nodeId);assert(n&&n.href===target(id));n.href='/modules/#'+id}
  const p=require('../../../scripts/build-project-catalogue').renderHomeData(s,data);assert.equal(home(p),s);return p;
 }
 if(rel==='modules/index.html'){assert.equal(s.split(compat).length,2);const p=s.replace(compat,'');assert.equal(modules(p),s);return p}
 if(rel==='modules/english/index.html'){assert.equal(s.split(script+'\n').length,2);const p=s.replace(script+'\n','');assert.equal(english(p),s);return p}
 throw Error('Unexpected home lesson final route '+rel)
}
module.exports={native,home,modules,english,reverse};
if(require.main===module)console.log('Home lesson links:',native(ROOT,process.argv.includes('--check')),'exact files changed');

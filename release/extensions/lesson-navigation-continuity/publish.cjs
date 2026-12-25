'use strict';
// The footer links are lessons, not shortcuts that bypass the source scene.
// All original exercises, related edges, age flags, and teaching text stay intact.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),dump=x=>JSON.stringify(x,null,2)+'\n';
const raw=fs.readFileSync(path.join(__dirname,'contract.json'));assert.equal(sha(raw),'49d95516ae07f7ffd82444e8e52bccdb7c47a6ff06d98d79ec2ead6a7ab45c4f');
const contract=JSON.parse(raw);assert.equal(contract.schema,'related-lesson-entrance-and-series-v1');assert.equal(Object.keys(contract.routes).length,732);assert.equal(Object.keys(contract.series).length,133);
const INDEX='js/teaching-index.json',SEARCH='search/index.html';
const changedRoutes=[...Object.entries(contract.routes).filter(([,r])=>r[1]>0).map(([p])=>p),INDEX,SEARCH];
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function readIndex(s){const all=JSON.parse(s),rows=new Map(all.filter(r=>r.kind==='Lesson').map(r=>[r.code,r]));assert.equal(rows.size,366);return {all,rows,byURL:new Map([...rows.values()].map(r=>[r.url,r]))}}
function index(s,reverse=false){
 const {all,rows}=readIndex(s);assert.equal(dump(all),s,'Unexpected teaching index serialization');
 for(const [code,series] of Object.entries(contract.series)){
  const r=rows.get(code);assert(r&&/^\d+$/.test(code));
  assert.equal(r.words.match(new RegExp('^(.*?) '+code+' Lesson '))?.[1],series,'Source collection changed '+code);
  if(reverse){assert.equal(r.series,series);r.series='Canadian geography'}
  else {assert(['Canadian geography',series].includes(r.series),code);r.series=series}
 }
 return dump(all)
}
const searchPattern=/data-index="\/js\/teaching-index\.json\?v=([a-f0-9]{12})"/g;
function search(s,before,after,reverse=false){
 if(reverse){const re=/data-index="\/js\/teaching-index\.json\?v=([a-f0-9]{12})" data-ss-series-before="([a-f0-9]{12})"/g,m=[...s.matchAll(re)];assert.equal(m.length,1);return s.replace(re,(_,a,b)=>'data-index="/js/teaching-index.json?v='+b+'"')}
 if(s.includes('data-ss-series-before=')){assert(s.includes('data-index="/js/teaching-index.json?v='+after+'" data-ss-series-before="'+before+'"'));return s}
 const m=[...s.matchAll(searchPattern)];assert.equal(m.length,1);assert.equal(m[0][1],before);
 return s.replace(searchPattern,'data-index="/js/teaching-index.json?v='+after+'" data-ss-series-before="'+before+'"')
}
function lesson(rel,s,sourceRows,reverse=false){
 const [code,count]=contract.routes[rel];const match=[...s.matchAll(/<aside[^>]*\bid="related-practice"[^>]*>[\s\S]*?<\/aside>/g)];assert.equal(match.length,1,rel);
 assert(s.includes('data-code="'+code+'"'),rel);let changed=0;
 const block=match[0][0];
 const next=block.replace(/<a\b([^>]*)>([^<]*)<\/a>/g,(orig,attrs,label)=>{
  if(reverse){
   const m=attrs.match(/ href="([^"]+)" data-ss-related-entrance="" data-ss-related-prefix="([^"]*)"/);
   if(!m)return orig;
   assert(!m[1].includes('#'),rel);changed++;
   if(m[2]){const prefix=' · '+m[2]+' · ';assert.equal(label.split(prefix).length,2,rel);label=label.replace(prefix,' · ')}
   return '<a'+attrs.replace(m[0],' href="'+m[1]+'#practice-set"')+'>'+label+'</a>';
  }
  if(attrs.includes('data-ss-related-entrance=')){
   const m=attrs.match(/ href="([^"]+)" data-ss-related-entrance="" data-ss-related-prefix="([^"]*)"/);
   assert(m&&!m[1].includes('#'),rel);
   const own=sourceRows.rows.get(code),target=sourceRows.byURL.get(m[1]);assert(own&&target&&own.related_lessons.includes(m[1]),rel);
   if(m[2])assert(label.includes(' · '+m[2]+' · '),rel);
   changed++;return orig
  }
  const m=attrs.match(/ href="([^"]+)#practice-set"/);if(!m)return orig;
  const target=sourceRows.byURL.get(m[1]),own=sourceRows.rows.get(code);assert(target&&own?.related_lessons.includes(m[1]),rel+' '+m[1]);changed++;
  const source=target.code.match(/^\d+$/)&&target.title.includes(' · ')?esc(target.title.split(' · ')[0]):'';
  const prefix=source&&label.includes(' · ')&&!label.includes(source)?source:'';
  if(prefix)label=label.replace(' · ',' · '+prefix+' · ');
  return '<a'+attrs.replace(m[0],' href="'+m[1]+'" data-ss-related-entrance="" data-ss-related-prefix="'+prefix+'"')+'>'+label+'</a>';
 });
 assert.equal(changed,count,'Unexpected related route count '+rel);
 return s.slice(0,match[0].index)+next+s.slice(match[0].index+block.length)
}
function reverse(rel,s){
 if(rel===INDEX)return index(s,true);
 if(rel===SEARCH)return search(s,null,null,true);
 assert(Object.hasOwn(contract.routes,rel));return lesson(rel,s,null,true)
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const publicRoot=path.join(root,'public'),mf=path.join(publicRoot,'site-release.json'),oldMarker=fs.readFileSync(mf,'utf8'),m=JSON.parse(oldMarker);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');assert.equal(m.learning_modules.practice_routes,732);
 const get=rel=>{const f=path.join(publicRoot,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile());return fs.readFileSync(f,'utf8')};
 const idx=get(INDEX),originalIndex= m.lesson_navigation_continuity?index(idx,true):idx,newIndex=index(originalIndex),before=sha(originalIndex),after=sha(newIndex),sourceRows=readIndex(newIndex);
 const oldSearch=get(SEARCH),newSearch=search(oldSearch,before.slice(0,12),after.slice(0,12));
 const pages=[],oldManifest={},newManifest={};
 for(const rel of Object.keys(contract.routes)){
  const old=get(rel),next=lesson(rel,old,sourceRows),r='/'+rel.replace(/index\.html$/,'');
  oldManifest[r]=sha(old);newManifest[r]=sha(next);
  if(contract.routes[rel][1])pages.push({rel,old,next});
  else assert.equal(old,next,rel)
 }
 pages.push({rel:INDEX,old:idx,next:newIndex},{rel:SEARCH,old:oldSearch,next:newSearch});
 const sortObj=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:a>b?1:0));
 if(m.lesson_navigation_continuity){
  assert.deepEqual(Object.keys(m.lesson_navigation_continuity).sort(),changedRoutes.slice().sort());
  for(const r of pages){assert.equal(r.old,r.next,relSafe(r));const proof=m.lesson_navigation_continuity[r.rel];assert.equal(sha(r.old),proof.after);assert.equal(sha(reverse(r.rel,r.old)),proof.before);if(m.asset_digests[r.rel])assert.equal(m.asset_digests[r.rel],proof.after)}
  assert.equal(m.learning_modules.lesson_pages_sha256,sha(dump(sortObj(newManifest))));
  return 0;
 }
 assert(!check);const evidence={};
 for(const r of pages){assert.notEqual(r.old,r.next,r.rel);const before=sha(r.old),after=sha(r.next);assert.equal(sha(reverse(r.rel,r.next)),before,r.rel);if(m.asset_digests[r.rel]){assert.equal(m.asset_digests[r.rel],before,r.rel);m.asset_digests[r.rel]=after}evidence[r.rel]={before,after}}
 m.lesson_navigation_continuity=evidence;
 m.lesson_navigation_summary={lessons:366,routes:732,links_restored_to_entrance:2220,series_corrected:133,prior_declared_lesson_digest:m.learning_modules.lesson_pages_sha256,actual_predecessor_lesson_digest:sha(dump(sortObj(oldManifest)))};
 m.learning_modules.lesson_pages_sha256=sha(dump(sortObj(newManifest)));
 const done=[];try{for(const r of pages){const f=path.join(publicRoot,r.rel);assert.equal(fs.readFileSync(f,'utf8'),r.old);fs.writeFileSync(f,r.next);done.push(r)}fs.writeFileSync(mf,dump(m));}catch(e){for(const r of done.reverse())fs.writeFileSync(path.join(publicRoot,r.rel),r.old);fs.writeFileSync(mf,oldMarker);throw e}
 return pages.length+1;
}
const relSafe=r=>r.rel;
module.exports={contract,changedRoutes,reverse,native,readIndex,index,lesson};
if(require.main===module)console.log('Lesson navigation continuity:',native(ROOT,process.argv.includes('--check')),'exact files changed');

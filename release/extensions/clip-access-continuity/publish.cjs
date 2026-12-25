'use strict';
// Request captions if available, never certify the uploader's caption track.
// Preserve each exact reviewed scene description on both lesson addresses.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex'),dump=x=>JSON.stringify(x,null,2)+'\n';
const raw=fs.readFileSync(path.join(__dirname,'contract.json'));assert.equal(sha(raw),'19266d47e8d4727b55db3400f1378a81ce490b55efb3deee313ab0f3cc6b7ef5');
const c=JSON.parse(raw),clipByRoute=new Map();assert.equal(c.schema,'private-clip-caption-preference-reading-equivalence-v1');
for(const [code,row]of Object.entries(c.codes)){clipByRoute.set(row.primary,{...row,code,primaryPage:true});clipByRoute.set(row.alternate,{...row,code,primaryPage:false})}
const SCRIPT=c.pilot_script;
const previouslyAudited=new Set(["modules/2/index.html","modules/38/index.html"]);
const routes=[...new Set([...Object.keys(c.script_routes),...clipByRoute.keys(),SCRIPT])].sort();
const playLink='<a class="ss-go" data-ss-clip-player-link="" href="#clip-access-player">Play here with captions if available</a>';
const oldPlayerHook='  screen.hidden = false;';
const newPlayerHook=oldPlayerHook+"\n  for (const link of document.querySelectorAll('[data-ss-clip-player-link]')) link.addEventListener('click', () => {\n    for (let parent=clip.parentElement; parent; parent=parent.parentElement) if (parent.tagName === 'DETAILS') parent.open=true;\n  });";
const oldLine="if (clip.dataset.captionPolicy === 'on') videoURL.searchParams.set('cc_load_policy', '1');";
const newLine="if (['on', 'prefer'].includes(clip.dataset.captionPolicy)) videoURL.searchParams.set('cc_load_policy', '1');";
const captionNote='<p class="clip-access-note" data-ss-clip-caption-note="">The embedded player requests captions when available. You can switch them on or off if the publisher provides them.</p>';
const readNote='<p data-ss-clip-reading-note="">This is a description of the scene, not a verbatim transcript or a new subtitle track.</p>';
const returnNote='<p data-ss-clip-reading-return=""><a href="#quick-response">Go back to your response</a></p>';
function exact(s,from,to){assert.equal(s.split(from).length,2,'Unexpected or duplicated clip-access source');return s.replace(from,to)}
function fixScript(s,reverse=false){
 if(reverse){const old=exact(exact(s,newPlayerHook,oldPlayerHook),newLine,oldLine);assert.equal(sha(old),c.script_before);return old}
 if(s.includes(newLine)){assert.equal(sha(exact(exact(s,newPlayerHook,oldPlayerHook),newLine,oldLine)),c.script_before);return s}
 assert.equal(sha(s),c.script_before);return exact(exact(s,oldLine,newLine),oldPlayerHook,newPlayerHook)
}
function desc(row,s){
 const labels=row.kind==='image'?['Layout A','Layout B']:['Read the scene'];
 return labels.map((label,i)=>{const r=new RegExp('<details\\b[^>]*>\\s*<summary>'+label+'</summary>[\\s\\S]*?<\\/details>','g'),m=[...s.matchAll(r)];assert.equal(m.length,1,row.code+' '+label);assert.equal(sha(m[0][0]),row.description_sha256[i],row.code+' reviewed reading changed');return m[0][0]});
}
function linkFor(row){const target=row.primaryPage&&row.kind==='image'?'short-lesson':'scene-access',label=row.kind==='image'?'Try the image comparison instead':'Read the scene instead';return '<a class="ss-go" data-ss-media-reading-link="" href="#'+target+'">'+label+'</a>'}
const top='>Watch the clip</a>';
function playEntry(s,reverse=false){
 const open='<figure class="clip pilot-clip"',opened=open+' id="clip-access-player"';
 if(reverse){return exact(exact(s,top+playLink,top),opened,open)}
 if(s.includes(opened)){assert(s.includes(top+playLink));return s}
 return exact(exact(s,top,top+playLink),open,opened)
}
function primary(row,s,reverse){
 const attr='data-pilot-video="'+row.video+'"',newAttr=attr+' data-caption-policy="prefer"';
 const figRx=/<figure class="clip pilot-clip"[^>]*>[\s\S]*?<\/figure>/g;
 if(reverse){
  s=playEntry(s,true);s=exact(s,newAttr,attr);s=exact(s,top+linkFor(row),top);
  s=exact(s,captionNote,'');
  if(row.kind==='scene'){
   s=exact(s,' id="scene-access" data-ss-clip-reading=""','');s=exact(s,readNote,'');s=exact(s,returnNote,'');
  }
  desc(row,s);return s;
 }
 if(s.includes(newAttr)){const old=primary(row,s,true);return primary(row,old,false)}
 const parts=desc(row,s);s=exact(s,attr,newAttr);s=exact(s,top,top+linkFor(row));
 const fig=[...s.matchAll(figRx)];assert.equal(fig.length,1,row.code);s=exact(s,fig[0][0],fig[0][0]+captionNote);
 if(row.kind==='scene'){
  let old=parts[0],next=old.replace(/^<details\b([^>]*)>/,'<details$1 id="scene-access" data-ss-clip-reading="">').replace('</summary>','</summary>'+readNote).replace(/<\/details>$/,returnNote+'</details>');
  assert.notEqual(old,next);s=exact(s,old,next)
 }
 return playEntry(s,false);
}
function alternateMarkup(row,parts){
 return '<section id="scene-access" class="work-panel" aria-labelledby="scene-access-title" data-ss-clip-reading-copy=""><h2 id="scene-access-title">'+(row.kind==='image'?'Try the image comparison instead':'Read the scene instead')+'</h2>'+
  (row.kind==='image'?'<p>Choose only one of these layouts to read first. Write what you think the advertisement is selling in your notebook before opening the other layout. Compare your answers when you return to your task.</p>':'<p>If you watch the clip on YouTube, turn on CC if the publisher offers it. The description below is not a transcript or a new subtitle track.</p>')+
  parts.join('')+returnNote+'</section>';
}
function alternate(row,s,parts,reverse){
 if(reverse){
  const r=/<section id="scene-access" class="work-panel" aria-labelledby="scene-access-title" data-ss-clip-reading-copy="">[\s\S]*?<\/section>/g,m=[...s.matchAll(r)];assert.equal(m.length,1,row.code);s=exact(s,m[0][0],'');return exact(s,top+linkFor(row),top);
 }
 if(s.includes('data-ss-clip-reading-copy='))return alternate(row,alternate(row,s,null,true),parts,false);
 assert(!s.includes('id="scene-access"'),row.code);
 s=exact(s,top,top+linkFor(row));
 const quick='<section aria-labelledby="ss-question" class="ss-response" data-exercise="'+row.code+'" id="quick-response">';
 return exact(s,quick,alternateMarkup(row,parts)+quick)
}
function versionRoute(rel,s,version,reverse=false){
 const before=c.script_routes[rel];if(!before)return s;
 const base=before.split('?')[0],next='src="'+base+'?v='+version+'" data-ss-caption-script-before="'+before+'"';
 if(reverse){
  // The previous source reference is pinned by the route contract.
  const re=new RegExp('src="'+base.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')+'\\?v=[a-f0-9]{12}" data-ss-caption-script-before="'+before.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')+'"','g'),m=[...s.matchAll(re)];assert.equal(m.length,1,rel);return exact(s,m[0][0],'src="'+before+'"')
 }
 if(s.includes(next)){assert.equal(s.split(next).length,2);return s}
 return exact(s,'src="'+before+'"',next)
}
function reverse(rel,s){
 if(rel===SCRIPT)return fixScript(s,true);
 if(c.script_routes[rel])s=versionRoute(rel,s,null,true);
 if(previouslyAudited.has(rel))return playEntry(s,true);
 const row=clipByRoute.get(rel);if(!row)return s;
 return row.primaryPage?primary(row,s,true):alternate(row,s,null,true)
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const pub=path.join(root,'public'),mf=path.join(pub,'site-release.json'),oldMarker=fs.readFileSync(mf,'utf8'),m=JSON.parse(oldMarker);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');assert.equal(m.learning_modules.practice_routes,732);
 const get=rel=>{const f=path.join(pub,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile());return fs.readFileSync(f,'utf8')};
 const oldScript=get(SCRIPT),newScript=fixScript(oldScript),version=sha(newScript).slice(0,12),parts=new Map();
 for(const row of clipByRoute.values())if(row.primaryPage){const s=get(row.primary),old=m.clip_access_continuity?reverse(row.primary,s):s;parts.set(row.code,desc(row,old))}
 const pages=[];
 for(const rel of routes){
  const old=get(rel);let next=old;
  if(rel===SCRIPT)next=newScript;
  else{const row=clipByRoute.get(rel);if(row){next=row.primaryPage?primary(row,next,false):alternate(row,next,parts.get(row.code),false)}else if(previouslyAudited.has(rel))next=playEntry(next,false);next=versionRoute(rel,next,version,false)}
  pages.push({rel,old,next})
 }
 const lessonRoutes=require('../lesson-navigation-continuity/publish.cjs').contract.routes,by=new Map(pages.map(r=>[r.rel,r])),beforeManifest={},afterManifest={};
 for(const rel of Object.keys(lessonRoutes)){const r='/'+rel.replace(/index\.html$/,''),data=by.get(rel);beforeManifest[r]=sha(data?.old??get(rel));afterManifest[r]=sha(data?.next??get(rel))}
 const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:a>b?1:0)),beforeDigest=sha(dump(sorted(beforeManifest))),afterDigest=sha(dump(sorted(afterManifest)));
 if(m.clip_access_continuity){
  assert.deepEqual(Object.keys(m.clip_access_continuity).sort(),routes);
  for(const r of pages){const q=m.clip_access_continuity[r.rel];assert.equal(r.old,r.next,r.rel);assert.equal(sha(r.old),q.after,r.rel);assert.equal(sha(reverse(r.rel,r.old)),q.before,r.rel);if(m.asset_digests[r.rel])assert.equal(m.asset_digests[r.rel],q.after)}
  assert.equal(m.learning_modules.lesson_pages_sha256,afterDigest);return 0
 }
 assert(!check);assert.equal(m.learning_modules.lesson_pages_sha256,beforeDigest,'Previous lesson aggregate not verified');const evidence={};
 for(const r of pages){assert.notEqual(r.old,r.next,r.rel);const before=sha(r.old),after=sha(r.next);assert.equal(sha(reverse(r.rel,r.next)),before,r.rel);if(m.asset_digests[r.rel]){assert.equal(m.asset_digests[r.rel],before,r.rel);m.asset_digests[r.rel]=after}evidence[r.rel]={before,after}}
 m.clip_access_continuity=evidence;m.clip_access_summary={caption_preference_new:37,pilot_clips_total:39,caption_availability_certified:false,scene_reading_equivalents:36,image_reading_equivalents:1,script_version:version,script_refs:130,previous_lesson_pages_sha256:beforeDigest};m.learning_modules.lesson_pages_sha256=afterDigest;
 const done=[];try{for(const r of pages){const f=path.join(pub,r.rel);assert.equal(fs.readFileSync(f,'utf8'),r.old);fs.writeFileSync(f,r.next);done.push(r)}fs.writeFileSync(mf,dump(m))}catch(e){for(const r of done.reverse())fs.writeFileSync(path.join(pub,r.rel),r.old);fs.writeFileSync(mf,oldMarker);throw e}
 return pages.length+1
}
module.exports={contract:c,routes,reverse,native,desc};
if(require.main===module)console.log('Clip access continuity:',native(ROOT,process.argv.includes('--check')),'exact files changed');

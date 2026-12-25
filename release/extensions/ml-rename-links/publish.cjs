'use strict';
// Inter-independence renamed three rules; links published before the rename
// must continue to open the same current records, even without JavaScript.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const rootRel='polymyth/methodologylist/index.html',staticRel='polymyth/methodologylist/methodology/index.html';
const history=require('./static-history.cjs');
const staticSections=[...new Set(['methodology',...history.bySection.keys()])];
const staticRoutes=staticSections.map(s=>'polymyth/methodologylist/'+s+'/index.html');
const rules=[
 {old:'methodology-modularity-rule-paired-with-interdependency-rule-jointly-named-jazz-rule',historical:['methodology-modularity-rule-paired-with-interdependency-rule-jointly-named-jazz-rule-4ef66879','methodology-modularity-rule-paired-with-interdependency-rule-jointly-named-jazz-rule-dedbecaa'],dynamic:'methodology-modularity-rule-paired-with-inter-independence-rule-jointly-named-jazz-rule',current:'methodology-modularity-rule-paired-with-inter-independence-rule-jointly-named-jazz-rule-53deec46'},
 {old:'methodology-interdependency-rule-paired-with-modularity-rule-jointly-named-jazz-rule',historical:['methodology-interdependency-rule-paired-with-modularity-rule-jointly-named-jazz-rule-7c824d5b','methodology-interdependency-rule-paired-with-modularity-rule-jointly-named-jazz-rule-3d659530'],dynamic:'methodology-inter-independence-rule-paired-with-modularity-rule-jointly-named-jazz-rule',current:'methodology-inter-independence-rule-paired-with-modularity-rule-jointly-named-jazz-rule-9f416b98'},
 {old:'methodology-jazz-rule-folds-modularity-rule-and-interdependency-rule-into-both-at-once-name',historical:['methodology-jazz-rule-folds-modularity-rule-and-interdependency-rule-into-both-at-once-n-98d3695c','methodology-jazz-rule-folds-modularity-rule-and-interdependency-rule-into-both-at-once-n-e4e37924'],dynamic:'methodology-jazz-rule-folds-modularity-rule-and-inter-independence-rule-into-both-at-once-name',current:'methodology-jazz-rule-folds-modularity-rule-and-inter-independence-rule-into-both-at-onc-d3051c48'}
];
const aliases=Object.fromEntries(rules.flatMap(r=>[r.old,...r.historical,r.current].map(a=>[a,r.dynamic])));
const rootBefore="  if(location.hash){const h=decodeURIComponent(location.hash.slice(1));const ent=entries.find(e=>(e.id||e.s+'-'+slug(e.t))===h);if(ent)curSec=ent.s;}\n  buildTabs();bindEvents();render();\n  if(location.hash){const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(el){curSec=el.dataset.s||curSec;el.scrollIntoView()}}";
const rootAfter=`  // SS_ML_RENAMED_RULE_LINKS: exact published anchors, no change to records.
  const renamedRuleAnchors=Object.freeze(${JSON.stringify(aliases)});
  function methodologyEntryHash(){let h;try{h=decodeURIComponent(location.hash.slice(1))}catch(_){return ''}return Object.hasOwn(renamedRuleAnchors,h)?renamedRuleAnchors[h]:h}
  const entryForHash=()=>entries.find(e=>(e.id||e.s+'-'+slug(e.t))===methodologyEntryHash());
  if(location.hash){const ent=entryForHash();if(ent)curSec=ent.s;}
  buildTabs();bindEvents();render();
  const scrollForHash=()=>{const el=document.getElementById(methodologyEntryHash());if(el){curSec=el.dataset.s||curSec;el.scrollIntoView()}};
  if(location.hash)scrollForHash();
  window.addEventListener('hashchange',()=>{let h;try{h=decodeURIComponent(location.hash.slice(1))}catch(_){return}if(!Object.hasOwn(renamedRuleAnchors,h))return;const ent=entryForHash();if(ent&&ent.s!==curSec){curSec=ent.s;buildTabs();render()}scrollForHash()});`;
const nativeBefore=rootBefore.replace("===h);if(ent)","===h||getCiteAnchorId(e)===h);if(ent)");
const nativeAfter=rootAfter.replace("===methodologyEntryHash());","===methodologyEntryHash()||getCiteAnchorId(e)===methodologyEntryHash());");
function exact(s,from,to){assert.equal(s.split(from).length,2,'Methodology exact replacement missing or duplicated');return s.replace(from,to)}
function transform(rel,s,reverse=false){
 if(rel===rootRel){
  const variants=[[nativeBefore,nativeAfter],[rootBefore,rootAfter]];
  for(const [before,after] of variants){
   if(s.includes(after)){assert.equal(s.split(after).length,2);return reverse?exact(s,after,before):s}
   if(!reverse&&s.includes(before))return exact(s,before,after)
  }
  throw Error('No exact source/native ML hash initialization found')
 }
 assert(staticRoutes.includes(rel),'Unexpected ML historic section');
 const section=rel.split('/').at(-2);
 if(reverse)s=history.apply(section,s,true);
 // Heavy-page deferred layout estimates can land a no-JS fragment far
 // above its real record on mobile. Lay out preceding rows only while a
 // fragment is targeted; normal archive browsing retains deferred paint.
 const style='<style id="ml-stable-fragment-layout">.resource-list>.resource-row:has(>.legacy-anchor-alias){position:relative}.resource-list>.resource-row>.legacy-anchor-alias{position:absolute;inset-block-start:0;inset-inline-start:0;width:1px;height:1px;scroll-margin-block-start:1rem}.resource-list>.resource-row:has(~.resource-row .legacy-anchor-alias:target),.resource-list>.resource-row:has(>.legacy-anchor-alias:target),.resource-list>.resource-row:has(~.resource-row:target),.resource-list>.resource-row:target{content-visibility:visible;contain-intrinsic-size:none}.ml-historical-link:not(:target){display:none}.ml-historical-link:target{scroll-margin-block-start:1rem}</style>';
 if(reverse)s=exact(s,style,'');
 else if(!s.includes(style))s=exact(s,'</head>',style+'</head>');
 for(const r of section==='methodology'?rules:[]){
  const article='<article class="resource-row" id="'+r.current+'">';
  const prior=[r.old,...r.historical,r.dynamic];
  const spans=prior.map(a=>'<span id="'+a+'" class="legacy-anchor-alias" aria-hidden="true"></span>').join('');
  const after=article+spans;
  if(reverse){s=exact(s,after,article);continue}
  if(s.includes(after)){assert.equal(s.split(after).length,2);continue}
  for(const a of prior)assert(!s.includes('id="'+a+'"'),'Duplicate historical anchor '+a);
  s=exact(s,article,after);
 }
 return reverse?s:history.apply(section,s);
}
function apply(rows,check=false){const changed=rows.filter(r=>r.old!==r.next);if(check){assert.equal(changed.length,0,'ML legacy anchors missing');return 0}const done=[];try{for(const r of changed){assert.equal(fs.readFileSync(r.f,'utf8'),r.old);fs.writeFileSync(r.f,r.next);done.push(r)}}catch(e){for(const r of done.reverse())fs.writeFileSync(r.f,r.old);throw e}return changed.length}
function plan(base){return [rootRel,...staticRoutes].map(rel=>{const f=path.join(base,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile());const old=fs.readFileSync(f,'utf8');return {rel,f,old,next:transform(rel,old)}})}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const publicRoot=path.join(root,'public'),rows=plan(publicRoot),f=path.join(publicRoot,'site-release.json'),old=fs.readFileSync(f,'utf8'),m=JSON.parse(old);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 if(m.ml_rename_link_continuity){for(const r of rows){assert.equal(r.old,r.next);assert.equal(m.ml_rename_link_continuity[r.rel].after,sha(r.old));if(m.asset_digests[r.rel])assert.equal(m.asset_digests[r.rel],sha(r.old))}return 0}
 assert(!check);const evidence={};for(const r of rows){const before=sha(r.old),after=sha(r.next);assert.notEqual(before,after);assert.equal(sha(transform(r.rel,r.next,true)),before);if(m.asset_digests[r.rel]){assert.equal(m.asset_digests[r.rel],before);m.asset_digests[r.rel]=after}evidence[r.rel]={before,after}}
 m.ml_rename_link_continuity=evidence;rows.push({f,old,next:JSON.stringify(m,null,2)+'\n'});return apply(rows)
}
module.exports={rules,rootRel,staticRel,staticRoutes,staticSections,history,transform,reverse:(rel,s)=>transform(rel,s,true),native};
if(require.main===module)console.log('ML old rule links:',native(ROOT,process.argv.includes('--check')),'exact files changed');

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {releaseArtifactProfile}=require('./release-artifact-profile.cjs');
const ROOT=path.resolve(__dirname,'../..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const raw=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec23-exact-authoring-asset-debt.json'));
if(sha(raw)!=='e935ca2f18b8f1a343812fc85d7bdd341ef25cefa0e410f7ad25ceba6e13be43')throw Error('Exact Dec23 authoring asset debt receipt changed');
const receipt=JSON.parse(raw), assets=new Map(receipt.assets.map(r=>[r.path,r]));
// The v13 successor is exact and authoring-only, not an increase of either budget.
const v13raw=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v13-authoring-asset-transition.json'));
if(sha(v13raw)!=='0f5738e06102688cee27812fdca69797e00939a57c555e47e92dc142d5eb41fb')throw Error('Exact v13 authoring transition receipt changed');
const v13=JSON.parse(v13raw);
if(v13.schema!=='dec24-v13-exact-authoring-asset-transition-v1'||v13.prior_debt_receipt_sha256!==sha(raw)||
 v13.unchanged_budget_sha256!==receipt.unchanged_budget_sha256||v13.aggregate.original_ceiling_bytes!==receipt.aggregate.original_ceiling_bytes||
 v13.before.files!==v13.aggregate.files||v13.changed_paths.length!==144||
 new Set(v13.changed_paths.map(r=>r.path)).size!==144||
 v13.changed_paths.reduce((sum,r)=>sum+r.new.size-r.old.size,0)!==v13.aggregate.bytes-v13.before.bytes)
 throw Error('Invalid v13 authoring transition scope');
// Exact Leizu clarification successor to v13. Original budget and all previous
// receipts stay unchanged. A different aggregate cannot inherit this receipt.
const v14raw=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v14-authoring-asset-transition.json'));
if(sha(v14raw)!=='0954c6c7f0670324658a3f9a290631d3fdd19fbb43e5096dd6d45680628d3be4')throw Error('Exact v14 authoring transition receipt changed');
const v14=JSON.parse(v14raw);
const v14paths=['leizu/fa/index.html','leizu/fr/index.html','leizu/index.html','leizu/zh-hans/index.html','leizu/zh-hant/index.html','sitemap.xml'];
if(v14.schema!=='dec24-v14-exact-authoring-asset-transition-v1'||v14.prior_transition_sha256!==sha(v13raw)||
 v14.unchanged_budget_sha256!==receipt.unchanged_budget_sha256||v14.aggregate.original_ceiling_bytes!==receipt.aggregate.original_ceiling_bytes||
 !['files','bytes','tree_sha256'].every(k=>v14.before[k]===v13.aggregate[k])||v14.before.files!==v14.aggregate.files||
 JSON.stringify(v14.changed_paths.map(r=>r.path))!==JSON.stringify(v14paths)||
 v14.changed_paths.reduce((n,r)=>n+r.new.size-r.old.size,0)!==v14.aggregate.bytes-v14.before.bytes||
 JSON.stringify(v14.aggregate.explicit_downloads)!==JSON.stringify(v13.aggregate.explicit_downloads)||
 v14.aggregate.non_downloads.bytes+v14.aggregate.explicit_downloads.bytes!==v14.aggregate.bytes||
 v14.aggregate.non_downloads.count+v14.aggregate.explicit_downloads.count!==v14.aggregate.files)
 throw Error('Invalid v14 authoring transition scope');
function exactV14Source(){
 try{
  if(!exactV13Source())return false;
  for(const [file,digest] of Object.entries(v14.inverse_files))if(sha(fs.readFileSync(path.join(ROOT,file)))!==digest)return false;
  const reverse=require(path.join(ROOT,'release/leizu-scholarship-clarity/reverse.cjs')).reverse;
  for(const r of v14.changed_paths){
   const source=fs.readFileSync(path.join(ROOT,r.path)),pub=fs.readFileSync(path.join(ROOT,'public',r.path));
   if(source.length!==r.source.size||sha(source)!==r.source.sha256||pub.length!==r.new.size||sha(pub)!==r.new.sha256)return false;
   let before;
   if(r.path==='sitemap.xml'){
    const {route,before:priorDate,after}=v14.sitemap_inverse;
    const needle='<loc>'+route+'</loc><lastmod>'+after+'</lastmod>',text=pub.toString('utf8');
    if(text.split(needle).length!==2)return false;
    before=Buffer.from(text.replace(needle,'<loc>'+route+'</loc><lastmod>'+priorDate+'</lastmod>'));
   }else before=Buffer.from(reverse(r.path,pub.toString('utf8')));
   if(before.length!==r.old.size||sha(before)!==r.old.sha256)return false;
  }
  return true;
 }catch{return false}
}
function exactV13Source(){
 const r=v13.asset,src=fs.readFileSync(path.join(ROOT,r.path)),pub=fs.readFileSync(path.join(ROOT,'public',r.path));
 const compiled=fs.readFileSync(path.join(ROOT,'public',r.compiled.path));
 return src.length===r.source_bytes&&pub.length===r.public_bytes&&sha(src)===r.source_sha256&&sha(pub)===r.public_sha256&&
  compiled.length===r.compiled.bytes&&sha(compiled)===r.compiled.sha256&&compiled.length<=r.original_ceiling_bytes;
}
function scoped(){
 if(process.env.SS_RELEASE_ARTIFACT_PROFILE!=='editable-authoring')return false;
 releaseArtifactProfile(ROOT,'editable-authoring');
 return sha(fs.readFileSync(path.join(ROOT,'scripts/reports/asset-weight-budget.json')))===receipt.unchanged_budget_sha256;
}
// The independently verified authoring idempotence repair changes two owner
// programs, not their source-new.html, guide PDF, the generated page, or the
// public tree. Accept only the original pair or the exact paired successor;
// never accept a mixture, unknown bytes, or new asset totals.
const IELTS_CONTRACT='release/ielts-rubric-successor/contract.json';
const IELTS_PUBLISHER='release/ielts-rubric-successor/publish.cjs';
const IELTS_ORIGINAL=['02153e8031ebfa09199a981cbd4e11bd8486cfe419d4d09a8f57f984b31408e4','0996413dd38e8e831322b745f1e099f715f1397a7de73c91c1ee8e0f9b3b2953'];
const IELTS_REBUILT=['d0ed791b65038e25b82b7df1cad7a1982d0574ea2328925c964c7cab96df5847','c0dc90ca4380138fb31faabf85acc8eab7fc9350ac20342d185dff63aaf863ba'];
function exactIeltsPayloadPair(pinnedContract,pinnedPublisher,actualContract,actualPublisher){
 if(pinnedContract!==IELTS_ORIGINAL[0]||pinnedPublisher!==IELTS_ORIGINAL[1])return false;
 return [IELTS_ORIGINAL,IELTS_REBUILT].some(pair=>pair[0]===actualContract&&pair[1]===actualPublisher);
}
// Exact two-output IELTS guide successor. Keep old profiles and receipts separate;
// load the new receipt only for its exact tree so historical fixtures remain runnable.
const V15_TREE='84e78ffd5c4a70fe5ec18ceb57683a35de984dc4b6b33000fe3c68c04ecb432f';
function exactV15(treeSha,bytes,count,ceiling){
 try{
  const raw15=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v15-authoring-asset-transition.json'));
  if(sha(raw15)!=='2ce7ece4da61dda50006f672c6d59ca535e154d1c6f3290376ab2bc92bcfcefa')return null;
  const v=JSON.parse(raw15),a=v.aggregate,c=v.source_contract;
  if(v.schema!=='dec24-v15-exact-authoring-asset-transition-v1'||v.prior_transition_sha256!==sha(v14raw)||v.unchanged_budget_sha256!==receipt.unchanged_budget_sha256||a.original_ceiling_bytes!==v14.aggregate.original_ceiling_bytes||!['files','bytes','tree_sha256'].every(k=>v.before[k]===v14.aggregate[k])||a.tree_sha256!==treeSha||a.bytes!==bytes||a.files!==count||a.original_ceiling_bytes!==ceiling||a.files!==v.before.files||JSON.stringify(v.changed_paths.map(x=>x.path))!==JSON.stringify([c.pdf,c.route])||v.changed_paths.reduce((n,r)=>n+r.new.size-r.old.size,0)!==a.bytes-v.before.bytes||v.changed_paths[0].old.sha256!==c.pdf_before||v.changed_paths[0].new.sha256!==c.pdf_after||a.explicit_downloads.count!==v14.aggregate.explicit_downloads.count||a.explicit_downloads.bytes-v14.aggregate.explicit_downloads.bytes!==v.changed_paths[0].new.size-v.changed_paths[0].old.size||a.non_downloads.bytes+a.explicit_downloads.bytes!==a.bytes||a.non_downloads.count+a.explicit_downloads.count!==a.files||!exactV14Source())return null;
  if(!exactIeltsPayloadPair(v.payload_hashes[IELTS_CONTRACT],v.payload_hashes[IELTS_PUBLISHER],
   sha(fs.readFileSync(path.join(ROOT,IELTS_CONTRACT))),sha(fs.readFileSync(path.join(ROOT,IELTS_PUBLISHER)))))return null;
  for(const [rel,digest] of Object.entries(v.payload_hashes))if(rel!==IELTS_CONTRACT&&rel!==IELTS_PUBLISHER&&sha(fs.readFileSync(path.join(ROOT,rel)))!==digest)return null;
  for(const r of v.changed_paths){const src=fs.readFileSync(path.join(ROOT,r.path)),pub=fs.readFileSync(path.join(ROOT,'public',r.path));if(src.length!==r.source.size||sha(src)!==r.source.sha256||pub.length!==r.new.size||sha(pub)!==r.new.sha256)return null}
  return a;
 }catch{return null}
}
// Exact five-heading successor to the measured v15 editable projection.
const V16_TREE='c9e7fe197d63bd3c3b38470621e97d2fb7270c940bd8d808bad03c3b6520bee4';
function exactV16(treeSha,bytes,count,ceiling){
 try{
  const r15=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v15-authoring-asset-transition.json'));
  const raw16=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v16-authoring-asset-transition.json'));
  if(sha(raw16)!=='b12e6d0f8c0c43b4e3652b1dec4479920af208c1df738d4a2b257ec541ee5f49')return null;
  const v15=JSON.parse(r15),v=JSON.parse(raw16),a=v.aggregate,prev=v15.aggregate;
  if(v.schema!=='dec24-v16-exact-authoring-asset-transition-v1'||v.prior_transition_sha256!==sha(r15)||v.unchanged_budget_sha256!==receipt.unchanged_budget_sha256||!['files','bytes','tree_sha256'].every(k=>v.before[k]===prev[k])||a.tree_sha256!==treeSha||a.bytes!==bytes||a.files!==count||a.files!==v.before.files||a.original_ceiling_bytes!==ceiling||ceiling!==prev.original_ceiling_bytes||JSON.stringify(a.explicit_downloads)!==JSON.stringify(prev.explicit_downloads)||a.non_downloads.bytes+a.explicit_downloads.bytes!==a.bytes||a.non_downloads.count+a.explicit_downloads.count!==a.files||!exactV15(V15_TREE,prev.bytes,prev.files,prev.original_ceiling_bytes))return null;
  for(const [rel,digest] of Object.entries(v.payload_hashes))if(sha(fs.readFileSync(path.join(ROOT,rel)))!==digest)return null;
  const owner=require(path.join(ROOT,'release/saul-map-heading/publish.cjs')),c=owner.contract,paths=owner.routes.slice().sort();
  if(JSON.stringify(v.changed_paths.map(x=>x.path))!==JSON.stringify(paths)||paths.length!==5||v.changed_paths.reduce((n,r)=>n+r.new.size-r.old.size,0)!==a.bytes-prev.bytes)return null;
  for(const r of v.changed_paths){
   const p=c.authoring_public[r.path],s=c.authoring[r.path],src=fs.readFileSync(path.join(ROOT,r.path)),pub=fs.readFileSync(path.join(ROOT,'public',r.path));
   if(r.old.sha256!==p.before||r.old.size!==p.old_bytes||r.new.sha256!==p.after||r.new.size!==p.new_bytes||r.source.sha256!==s.after||r.source.size!==s.new_bytes||sha(src)!==r.source.sha256||src.length!==r.source.size||sha(pub)!==r.new.sha256||pub.length!==r.new.size)return null;
  }
  owner.authoringCheck(ROOT);
  return a;
 }catch{return null}
}
// Exact subsequent map-archive reading and provenance successor. The previous
// map-only receipt stays immutable, and the newer owner proves every inverse.
const V17_TREE='8e6130cd319ec581d408a5ef9b09c054a8166b3e7d9a8ecd9263abd2ef321222';
function exactV17(treeSha,bytes,count,ceiling){
 try{
  const r15=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v15-authoring-asset-transition.json')),r16=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v16-authoring-asset-transition.json')),r17=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v17-authoring-asset-transition.json'));
  if(sha(r16)!=='b12e6d0f8c0c43b4e3652b1dec4479920af208c1df738d4a2b257ec541ee5f49'||sha(r17)!=='a7251f2a1497adf035f5863042f0cfd7b1b3990f62921ce3f5988c049fb38a55')return null;
  const v15=JSON.parse(r15),v16=JSON.parse(r16),v=JSON.parse(r17),a=v.aggregate,prev=v16.aggregate,p15=v15.aggregate;
  if(!exactV15(V15_TREE,p15.bytes,p15.files,p15.original_ceiling_bytes)||v16.prior_transition_sha256!==sha(r15)||v.schema!=='dec24-v17-exact-authoring-asset-transition-v1'||v.prior_transition_sha256!==sha(r16)||v.unchanged_budget_sha256!==receipt.unchanged_budget_sha256||!['files','bytes','tree_sha256'].every(k=>v.before[k]===prev[k])||a.tree_sha256!==treeSha||a.bytes!==bytes||a.files!==count||a.files!==v.before.files||a.original_ceiling_bytes!==ceiling||ceiling!==prev.original_ceiling_bytes||JSON.stringify(a.explicit_downloads)!==JSON.stringify(prev.explicit_downloads)||a.non_downloads.bytes+a.explicit_downloads.bytes!==a.bytes||a.non_downloads.count+a.explicit_downloads.count!==a.files)return null;
  for(const [rel,digest] of Object.entries(v.payload_hashes))if(sha(fs.readFileSync(path.join(ROOT,rel)))!==digest)return null;
  for(const [rel,digest] of Object.entries(v16.payload_hashes))if(sha(fs.readFileSync(path.join(ROOT,rel)))!==digest)return null;
  const owner=require(path.join(ROOT,'release/saul-map-archive-fallback/publish.cjs')),c=owner.contract,paths=owner.routes.slice().sort();
  if(JSON.stringify(v.changed_paths.map(x=>x.path))!==JSON.stringify(paths)||paths.length!==5||v.changed_paths.reduce((n,r)=>n+r.new.size-r.old.size,0)!==a.bytes-prev.bytes)return null;
  for(const r of v.changed_paths){
   const p=c.kinds.authoring_public[r.path],s=c.kinds.authoring_source[r.path],previous=v16.changed_paths.find(x=>x.path===r.path),src=fs.readFileSync(path.join(ROOT,r.path)),pub=fs.readFileSync(path.join(ROOT,'public',r.path));
   if(!previous||JSON.stringify(previous.new)!==JSON.stringify(r.old)||r.old.sha256!==p.before||r.old.size!==p.old_bytes||r.new.sha256!==p.after||r.new.size!==p.new_bytes||r.source.sha256!==s.after||r.source.size!==s.new_bytes||sha(src)!==r.source.sha256||src.length!==r.source.size||sha(pub)!==r.new.sha256||pub.length!==r.new.size)return null;
  }
  owner.authoringCheck(ROOT);
  return a;
 }catch{return null}
}
// Exact shared-filter copy transition from original V17. Do not authorize any other bytes.
const V18_TREE='e3800671b3617016a511c0e0916c9f7e49d239f8fc2cf6d1b9ee281e8d0f5549';
function exactV18(treeSha,bytes,count,ceiling){
 try{
  const raw17=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec24-v17-authoring-asset-transition.json')),raw18=fs.readFileSync(path.join(ROOT,'data/futureproofing/dec25-v18-teacher-filter-authoring-transition.json'));
  if(sha(raw17)!=='a7251f2a1497adf035f5863042f0cfd7b1b3990f62921ce3f5988c049fb38a55'||sha(raw18)!=='06f4b95cc06e86750c298d39a73fae36ce5c5c5f56f43114514641f5bb810a8f')return null;
  const prior=JSON.parse(raw17).aggregate,v=JSON.parse(raw18),a=v.aggregate;
  if(!exactV17(V17_TREE,prior.bytes,prior.files,prior.original_ceiling_bytes)||v.schema!=='dec25-v18-teacher-filter-exact-authoring-transition-v1'||v.prior_transition_sha256!==sha(raw17)||v.unchanged_budget_sha256!==receipt.unchanged_budget_sha256||!['files','bytes','tree_sha256'].every(k=>v.before[k]===prior[k])||a.tree_sha256!==treeSha||a.bytes!==bytes||a.files!==count||a.files!==v.before.files||a.original_ceiling_bytes!==ceiling||ceiling!==prior.original_ceiling_bytes||JSON.stringify(a.explicit_downloads)!==JSON.stringify(prior.explicit_downloads)||a.non_downloads.bytes+a.explicit_downloads.bytes!==bytes||a.non_downloads.count+a.explicit_downloads.count!==count)return null;
  if(sha(fs.readFileSync(path.join(ROOT,'scripts/build-search-pages.js')))!==v.generator_sha256||v.changed_paths.map(r=>r.path).join('|')!=='site-release.json|teacherresources/index.html'||v.changed_paths.reduce((n,r)=>n+r.new.size-r.old.size,0)!==bytes-prior.bytes)return null;
  const html=v.changed_paths[1],marker=v.changed_paths[0],source=fs.readFileSync(path.join(ROOT,html.path)),publicHtml=fs.readFileSync(path.join(ROOT,'public',html.path)),publicMarker=fs.readFileSync(path.join(ROOT,'public',marker.path));
  if(!source.equals(publicHtml)||sha(source)!==html.new.sha256||source.length!==html.new.size||sha(publicMarker)!==marker.new.sha256||publicMarker.length!==marker.new.size)return null;
  const p=JSON.parse(publicMarker);if(p.asset_digests?.[html.path]!==html.new.sha256)return null;
  const text=publicHtml.toString('utf8'),oldHelp='<p class="finder-model">Choices within one row work together. Combining different rows narrows the list.</p>',newHelp='<p class="finder-model" id="curriculum-filter-help">Province and Program share one filter. Select Ontario and IB Diploma to see resources tagged with either. Add a subject, grade or format to narrow the list. If you include unclassified resources, entries missing the relevant grade or curriculum information can also appear.</p>';
  if(text.split(newHelp).length!==2||text.split(' aria-describedby="curriculum-filter-help"').length!==3)return null;
  const priorHtml=Buffer.from(text.replace(newHelp,oldHelp).replaceAll(' aria-describedby="curriculum-filter-help"',''));
  if(sha(priorHtml)!==html.old.sha256||priorHtml.length!==html.old.size||publicMarker.toString('utf8').split(html.new.sha256).length!==2)return null;
  const priorMarker=Buffer.from(publicMarker.toString('utf8').replace(html.new.sha256,html.old.sha256));if(sha(priorMarker)!==marker.old.sha256||priorMarker.length!==marker.old.size)return null;
  return a;
 }catch{return null}
}
function exactAggregate(treeSha,bytes,count,ceiling){
 const a=receipt.aggregate;
 if(!scoped())return null;
 const matches=r=>r.tree_sha256===treeSha&&r.bytes===bytes&&r.files===count&&r.original_ceiling_bytes===ceiling;
 if(matches(a))return a;
 if(matches(v13.aggregate)&&exactV13Source())return v13.aggregate;
 if(matches(v14.aggregate)&&exactV14Source())return v14.aggregate;
 if(treeSha===V15_TREE)return exactV15(treeSha,bytes,count,ceiling);
 if(treeSha===V16_TREE)return exactV16(treeSha,bytes,count,ceiling);
 if(treeSha===V17_TREE)return exactV17(treeSha,bytes,count,ceiling);
 if(treeSha===V18_TREE)return exactV18(treeSha,bytes,count,ceiling);
 return null;
}
function exactAsset(relative,bytes,ceiling,known){
 const next=v13.asset;
 if(relative===next.path&&next.public_bytes===bytes&&next.original_ceiling_bytes===ceiling&&next.known_budget_entry===known&&scoped()&&exactV13Source())return next;
 const r=assets.get(relative);
 if(!r||r.public_bytes!==bytes||r.original_ceiling_bytes!==ceiling||r.known_budget_entry!==known||!scoped())return null;
 const source=fs.readFileSync(path.join(ROOT,relative)),pub=fs.readFileSync(path.join(ROOT,'public',relative));
 if(source.length!==r.source_bytes||pub.length!==r.public_bytes||sha(source)!==r.source_sha256||sha(pub)!==r.public_sha256)return null;
 return r;
}
module.exports={exactAggregate,exactAsset,exactIeltsPayloadPair};

'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const CORE=require('../js/polymythcal-discovery-core.js'),POLICY=require('../js/polymythcal-policy.js');
const {syncShell}=require('./build-polymythcal-browser-assets.js'),{aliasMarkup}=require('./lib/polymythcal-compact-css.cjs');
const SRC=path.resolve(__dirname,'..'),KIT=path.join(SRC,'release/polymythcal-continuity'),VERSION='20261223-discovery-v12';
const sha=b=>b===null?null:crypto.createHash('sha256').update(b).digest('hex'),bytes=(s)=>Buffer.from(s,'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(KIT,'manifest.json'),'utf8'));
function syncMethod(s){const pattern=/href="\/css\/polymythcal-discovery(?:\.min)?\.css(?:\?v=[^"]*)?"/g;assert(s.includes('pmd-method')&&[...s.matchAll(pattern)].length===1);return aliasMarkup(s.replace(pattern,'href="/css/polymythcal-discovery.min.css?v='+VERSION+'"'));}
function fileWithin(root,n){
 assert(typeof n==='string'&&!n.startsWith('/')&&!n.includes('\\')&&n.split('/').every(x=>x&&x!=='.'&&x!=='..'),n);
 let p=root;
 for(const part of n.split('/')){p=path.join(p,part);if(fs.existsSync(p))assert(!fs.lstatSync(p).isSymbolicLink(),'Symlink '+n);}
 return p;
}
function read(root,n){const p=fileWithin(root,n);if(!fs.existsSync(p))return null;assert(fs.lstatSync(p).isFile(),n);return fs.readFileSync(p);}
function project(root,check=false){
 root=fs.realpathSync(root);assert(fs.statSync(root).isDirectory(),'Public root missing');
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'ss-cal-native-'));
 try{
  execFileSync('python3',[path.join(KIT,'extract.py'),work],{stdio:'inherit'});
  const plan=new Map(),original=new Map();
  function propose(n,expectedFrozen,expectedLive,out,reviewedPredecessor){
   assert(!plan.has(n),'Duplicate plan '+n);
   const old=read(root,n);
   const allowed=[expectedFrozen,expectedLive,sha(out)];
   if(reviewedPredecessor!==undefined){
    assert(n==='js/polymythcal-discovery.min.js'&&/^[a-f0-9]{64}$/.test(reviewedPredecessor),'Unexpected reviewed compiled-asset predecessor');
    allowed.push(reviewedPredecessor);
   }
   assert(allowed.includes(sha(old)),'Divergent newer public path; reconcile '+n);
   plan.set(n,out);original.set(n,old);
  }
  for(const row of manifest.files){
   const b=row.live===null?null:read(work,row.path);
   assert(sha(b)===row.live,row.path);
   let output=b;
   if(row.shell==='method')output=bytes(syncMethod(b.toString()));
   else if(row.shell)output=bytes(syncShell(b.toString(),row.path,row.shell,VERSION,row.slug||null));
   propose(row.path,row.frozen,row.live,output);
  }
  const objects=Object.fromEntries(['browse','watchlist','research'].map(k=>[k,JSON.parse(plan.get('polymythseminars/'+k+'.json').toString())]));
  assert.equal(objects.browse.count,manifest.counts.browse);assert.equal(objects.watchlist.count,manifest.counts.watchlist);assert.equal(objects.research.count,manifest.counts.research);
  const dated=new Set(objects.browse.events.map(x=>x.id));assert.equal(dated.size,manifest.counts.browse);
  assert(objects.watchlist.items.every(x=>!dated.has(x.id)&&!x.date&&!x.end_date),'Watch-only records must not enter chronology');
  assert(POLICY.researchCompatible(objects.browse,objects.research),'Research snapshot mismatch');
  for(const row of objects.research.records)assert(dated.has(row.id),'Unknown Research identity');
  for(const [n,obj,enc,dec,maxRaw,maxGzip] of [
   ['browse-compact-v2',objects.browse,CORE.encodeBrowseTransport,CORE.decodeBrowseTransport,3200000,350000],
   ['watchlist-compact-v3',objects.watchlist,CORE.encodeWatchlistTransport,CORE.decodeWatchlistTransport,240000,40000]]) {
   const encoded=bytes(JSON.stringify(enc(obj))+'\n');
   assert.equal(JSON.stringify(dec(JSON.parse(encoded))),JSON.stringify(obj));
   assert(encoded.length<=maxRaw&&zlib.gzipSync(encoded,{level:9}).length<=maxGzip,'Calendar transport budget');
   propose('polymythseminars/'+n+'.json',null,null,encoded);
  }
  for(const a of manifest.assets){
   const b=read(SRC,a.path);assert.equal(sha(b),a.source,'Unreviewed source asset '+a.path);
   if(a.path==='js/polymythcal-discovery.min.js')assert(b.length<=100000);
   if(a.path==='css/polymythcal-discovery.min.css')assert(b.length<=26000);
   propose(a.path,a.frozen,a.live,b,a.reviewed_predecessor);
  }
  const hdr=read(root,'_headers');assert(hdr);let hs=hdr.toString();
  for(const [legacy,compact] of [['browse','browse-compact-v2'],['watchlist','watchlist-compact-v3']]){
   const old='/polymythseminars/'+legacy+'.json\n  Cache-Control: public, max-age=300, must-revalidate';
   const addition='/polymythseminars/'+compact+'.json\n  Cache-Control: public, max-age=300, must-revalidate';
   assert(hs.split(old).length===2,'Legacy cache rule changed');
   if(hs.includes('/polymythseminars/'+compact+'.json'))assert(hs.split(addition).length===2,'Unexpected compact cache rule');
   else hs=hs.replace(old,old+'\n\n'+addition);
  }
  plan.set('_headers',bytes(hs));original.set('_headers',hdr);
  // Verify every public route needed by the exact accepted chronology/monitoring snapshot.
  for(const rel of manifest.required_routes){
   const target=plan.has(rel)?plan.get(rel):read(root,rel);
   assert(target!==null,'Missing current calendar route '+rel);
  }
  const marker=read(root,'site-release.json');assert(marker);const m=JSON.parse(marker);
  assert(m.asset_digests&&typeof m.asset_digests==='object');
  m.polymythcal_discovery_asset_version=VERSION;
  // Data is retained from a published snapshot; never advertise a new organizer-verification time.
  m.polymythcal_discovery_built_at=manifest.built_at;
  m.polymythcal_native_continuity={source_commit:manifest.source_commit,dated:manifest.counts.browse,watchlist:manifest.counts.watchlist,research:manifest.counts.research};
  for(const [n,b] of plan){if(b===null)delete m.asset_digests[n];else m.asset_digests[n]=sha(b);}
  plan.set('site-release.json',bytes(JSON.stringify(m,null,2)+'\n'));original.set('site-release.json',marker);
  const changed=[...plan].filter(([n,b])=>sha(b)!==sha(original.get(n)));
  if(check){assert.equal(changed.length,0,'Calendar final proof changed: '+changed.map(x=>x[0]).join(', '));return {verified:plan.size,changed:0};}
  // All validation precedes writes. Roll back exactly on any local I/O failure.
  const done=[];
  try{
   for(const [n,b] of changed){
    assert.equal(sha(read(root,n)),sha(original.get(n)),'Mid-build path change '+n);
    const f=fileWithin(root,n);done.push(n);
    if(b===null)fs.unlinkSync(f);else{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);}
   }
  }catch(e){for(const n of done.reverse()){const f=fileWithin(root,n),old=original.get(n);if(old===null){if(fs.existsSync(f))fs.unlinkSync(f);}else fs.writeFileSync(f,old);}throw e;}
  return {verified:plan.size,changed:changed.length,dated:dated.size,watchlist:objects.watchlist.count};
 }finally{fs.rmSync(work,{recursive:true,force:true});}
}
if(require.main===module){
 const check=process.argv.includes('--check'),root=process.argv.find((v,i)=>i>1&&v!=='--check');
 if(!check)execFileSync('python3',[path.join(SRC,'scripts/assert-build-lock.py')],{stdio:'inherit',cwd:SRC});
 console.log('Polymythcal native continuity',JSON.stringify(project(root,check)));
}
module.exports={project};

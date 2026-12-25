'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const arch=require('../../../scripts/lib/archipelagos-native-canonical.cjs');
const reviewed=require('./reviewed.json'),ROOT=path.resolve(__dirname,'../../..');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function dedupe(xml,rows,canonicalFor){
 const nodes=[...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod><\/url>/g)];
 const locs=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 assert.equal(new Set(locs).size,locs.length,'Repeated exact sitemap URL');
 const byLoc=new Map(nodes.map(x=>[x[1],x]));
 let result=xml;let removed=0;
 for(const row of rows){
  assert(row.alias.endsWith('/index.html')&&row.canonical===row.alias.replace(/index.html$/,'')&&row.sourceFile===row.alias.slice('https://seminarschools.com/'.length)&&/^grammarlogic\/pages\/[A-Za-z0-9_-]+\/index\.html$/.test(row.sourceFile),'Unreviewed duplicate route');
  assert.equal(canonicalFor(row.sourceFile),row.canonical,'Page canonical changed: '+row.sourceFile);
  const alias=byLoc.get(row.alias),canonical=byLoc.get(row.canonical);
  assert(alias&&canonical,'Expected both reviewed sitemap forms: '+row.alias);
  assert(canonical[2]>=alias[2],'Alias has a newer lastmod; review before deleting '+row.alias);
  assert.equal(result.split(alias[0]).length,2,'Duplicate/ambiguous sitemap record');
  result=result.replace(alias[0]+'\n','');
  if(result.includes(alias[0]))result=result.replace(alias[0],'');
  removed++;
 }
 const actual=[...result.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 const omitted=new Set(rows.map(r=>r.alias));
 assert.deepEqual(actual,locs.filter(x=>!omitted.has(x)),'Unexpected sitemap data loss or reordering');
 return {next:result,removed,before:locs.length,after:actual.length};
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const pub=path.join(root,'public');
 const sitemap=path.join(pub,'sitemap.xml'),marker=path.join(pub,'site-release.json');
 const before=fs.readFileSync(sitemap,'utf8'),old=fs.readFileSync(marker,'utf8'),m=JSON.parse(old);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 if(m.native_sitemap_canonical){
  assert.equal(m.asset_digests['sitemap.xml'],sha(before));assert.equal(m.native_sitemap_canonical.after_sha256,sha(before));
  assert.equal(m.native_sitemap_canonical.removed,reviewed.length);
  arch.verify(root,m,before);
  return 0;
 }
 assert(!check,'Native sitemap canonicalization not applied');
 assert.equal(m.asset_digests['sitemap.xml'],sha(before),'Unbound sitemap predecessor');
 const result=dedupe(before,reviewed,rel=>{
  const f=path.join(pub,rel);assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Unsafe canonical file');
  const text=fs.readFileSync(f,'utf8'),matches=[...text.matchAll(/<link\b(?=[^>]*\brel=["']canonical["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/gi)];
  assert.equal(matches.length,1,'Missing or ambiguous page canonical');return matches[0][1];
 });
 assert.equal(result.removed,89);
 const portal=path.join(pub,arch.physical);
 assert(fs.lstatSync(portal).isFile()&&fs.realpathSync(portal)===portal,'Unsafe Archipelagos physical portal');
 const oldPortal=fs.readFileSync(portal,'utf8'),newPortal=arch.page(oldPortal);
 if(Object.hasOwn(m.asset_digests,arch.physical))assert.equal(m.asset_digests[arch.physical],sha(oldPortal),'Unbound prior portal digest');
 result.next=arch.sitemap(result.next);
 m.asset_digests[arch.physical]=sha(newPortal);
 m.asset_digests['sitemap.xml']=sha(result.next);
 m.native_sitemap_canonical={before_sha256:sha(before),after_sha256:sha(result.next),removed:result.removed,urls_before:result.before,urls_after:result.after,scope:'Redundant reviewed Grammar Logic /index.html aliases plus one verified Archipelagos portal spelling; other routes/dates unchanged',archipelagos:{physical:arch.physical,route:arch.lower,before_sha256:sha(oldPortal),after_sha256:sha(newPortal)}};
 try{
  assert.equal(fs.readFileSync(sitemap,'utf8'),before);assert.equal(fs.readFileSync(marker,'utf8'),old);
  assert.equal(fs.readFileSync(portal,'utf8'),oldPortal);fs.writeFileSync(portal,newPortal);
  fs.writeFileSync(sitemap,result.next);fs.writeFileSync(marker,JSON.stringify(m,null,2)+'\n');arch.verify(root,m,result.next);
 }catch(error){fs.writeFileSync(portal,oldPortal);fs.writeFileSync(sitemap,before);fs.writeFileSync(marker,old);throw error}
 return result.removed;
}
module.exports={dedupe,native};
if(require.main===module)console.log('Native sitemap aliases removed:',native(ROOT,process.argv.includes('--check')));

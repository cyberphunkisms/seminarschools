'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict'),crypto=require('crypto');
const fixed=require('./publish.cjs');
const root=path.resolve(process.argv[2]||path.resolve(__dirname,'../../..')),publicRoot=path.join(root,'public'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ss-calendar-help-final-'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
let newNegative=0,positive=0;
const files=[...fixed.routes.map(([rel])=>rel),'site-release.json'];
const hashes=Object.fromEntries(files.map(rel=>[rel,sha(fs.readFileSync(path.join(publicRoot,rel)))]));
try{
 for(const rel of files){const dst=path.join(tmp,'public',rel);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(publicRoot,rel),dst)}
 const mp=path.join(tmp,'public/site-release.json'),marker=fs.readFileSync(mp),m=JSON.parse(marker);
 assert.equal(fixed.native(tmp,true),0);positive++;
 for(const [rel,locale] of fixed.routes){
  const bad=JSON.parse(marker);bad.calendar_search_help[rel].before='0'.repeat(64);fs.writeFileSync(mp,JSON.stringify(bad));
  assert.throws(()=>fixed.native(tmp,true),/Calendar help predecessor digest differs/);newNegative++;
  fs.writeFileSync(mp,marker);
  const page=path.join(tmp,'public',rel),before=fs.readFileSync(page),copy=fixed.copies[locale],s=before.toString();
  const predecessor=s.replace(copy.old+' '+copy.more,copy.old);assert.equal(sha(predecessor),m.calendar_search_help[rel].before);
  assert.equal(fixed.transform(predecessor,locale),s);positive++;
  fs.writeFileSync(page,s.replace(copy.old+' '+copy.more,copy.old+' Altered help.'));
  assert.throws(()=>fixed.native(tmp,true));newNegative++;
  fs.writeFileSync(page,before);
 }
 // Reconstruct the actual 28 prior pages and verify the real publisher recreates exact receipt.
 const oldMarker=JSON.parse(marker);delete oldMarker.calendar_search_help;
 for(const [rel,locale] of fixed.routes){
  const file=path.join(tmp,'public',rel),copy=fixed.copies[locale];
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(copy.old+' '+copy.more,copy.old));
  if(oldMarker.asset_digests[rel])oldMarker.asset_digests[rel]=m.calendar_search_help[rel].before;
 }
 fs.writeFileSync(mp,JSON.stringify(oldMarker,null,2)+'\n');
 assert.equal(fixed.native(tmp,false),fixed.routes.length);assert.equal(fixed.native(tmp,true),0);positive+=2;
 assert.deepEqual(JSON.parse(fs.readFileSync(mp)).calendar_search_help,m.calendar_search_help);positive++;
 for(const rel of fixed.routes.map(([r])=>r))assert.equal(sha(fs.readFileSync(path.join(tmp,'public',rel))),hashes[rel]);
 for(const rel of files)assert.equal(sha(fs.readFileSync(path.join(publicRoot,rel))),hashes[rel]);
 console.log(JSON.stringify({routes:fixed.routes.length,newNegative,positive,actualFinalPreserved:true,actualRecreatedPages:fixed.routes.length,actualRecreatedReceipt:true},null,2));
}finally{fs.rmSync(tmp,{recursive:true,force:true})}

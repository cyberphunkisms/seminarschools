'use strict';
// Keep the one physical, case-preserving archive directory. Netlify serves
// the portal at the lower-case spelling; other resource URLs are untouched.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const upper='https://seminarschools.com/Archipelagos/',lower='https://seminarschools.com/archipelagos/',physical='Archipelagos/index.html';
const sha=x=>createHash('sha256').update(x).digest('hex');
function exactly(s,old,replacement,label){
 const a=s.split(old).length-1,b=s.split(replacement).length-1;
 assert((a===1&&b===0)||(a===0&&b===1),'Ambiguous '+label);
 return a?s.replace(old,replacement):s;
}
function page(s){
 const canon=s.match(/<link\b(?=[^>]*\brel=["']canonical["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/gi)||[];
 assert.equal(canon.length,1,'Must have one portal canonical');
 let r=exactly(s,'<link rel="canonical" href="'+upper+'">','<link rel="canonical" href="'+lower+'">','Archipelagos portal canonical');
 r=exactly(r,'"@id":"'+upper+'#webpage","url":"'+upper+'"','"@id":"'+lower+'#webpage","url":"'+lower+'"','Archipelagos WebPage identity');
 return r;
}
function reverse(rel,s){
 assert.equal(rel,physical,'Unexpected Archipelagos route owner');
 assert.equal(page(s),s,'Archipelagos canonical is not the reviewed successor');
 const next=s.replace('<link rel="canonical" href="'+lower+'">','<link rel="canonical" href="'+upper+'">')
  .replace('"@id":"'+lower+'#webpage","url":"'+lower+'"','"@id":"'+upper+'#webpage","url":"'+upper+'"');
 assert.notEqual(next,s,'Archipelagos inverse did not restore the original identity');
 assert.equal(page(next),s,'Archipelagos inverse failed exact reconstruction');
 return next;
}
function sitemap(s){
 const old='<loc>'+upper+'</loc>',next='<loc>'+lower+'</loc>';
 const result=exactly(s,old,next,'Archipelagos sitemap route');
 const locs=x=>[...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.deepEqual(locs(result),locs(s).map(x=>x===upper?lower:x),'Unreviewed sitemap change');
 return result;
}
function verify(root,m,xml){
 const entry=m.native_sitemap_canonical?.archipelagos;
 assert(entry&&entry.physical===physical&&entry.route===lower,'Archipelagos native canonical receipt missing');
 const f=path.join(root,'public',physical);
 assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Portal physical path changed');
 const raw=fs.readFileSync(f,'utf8');
 assert.equal(page(raw),raw,'Portal canonical not aligned');
 assert.equal(sitemap(xml),xml,'Sitemap portal not aligned');
 assert.equal(m.native_sitemap_canonical.after_sha256,sha(xml),'Native sitemap final receipt mismatch');
 assert.equal(m.asset_digests['sitemap.xml'],sha(xml),'Native sitemap final asset digest mismatch');
 assert.equal(sha(raw),entry.after_sha256,'Portal receipt mismatch');
 assert.equal(m.asset_digests[physical],sha(raw),'Portal asset digest mismatch');
 return true;
}
module.exports={upper,lower,physical,sha,page,sitemap,verify,reverse};

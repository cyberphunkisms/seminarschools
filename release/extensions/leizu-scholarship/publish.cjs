'use strict';
// The published placeholder must never promise a missing form. Keep the
// existing letter, no-fee, waiver and no-debt terms and email address.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),old=require('./anchor.json').old;
const locales=['','fr/','zh-hant/','zh-hans/','fa/'];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const target=locale=>'/leizu/'+locale+'intake/?source=mulberry';
const newCopy=locale=>`  <p>Apply by emailing your letter in your own words. There is no fee. I reply within seven days, often sooner.</p>
  <div class="form-wrap">
    <a class="cta" href="mailto:saulnassau@protonmail.com">Email your application letter</a>
    <p>Send your letter to <a href="mailto:saulnassau@protonmail.com">saulnassau@protonmail.com</a>. If you have a question before applying, you can also use the <a href="${target(locale)}">Mulberry Fund enquiry form</a>.</p>
  </div>`;
function scholar(s,locale){
 assert(s.includes('full or partial waiver')&&s.includes('never a debt')&&s.includes('Apply with a letter explaining who you are'),'Scholarship terms changed');
 const copy=newCopy(locale);if(s.includes(copy)){assert(!s.includes(old));return s}
 assert.equal(s.split(old).length,2,'Unexpected application placeholder');
 return s.replace(old,()=>copy);
}
function home(s,locale){
 assert(locale);const before='href="'+target('')+'"',after='href="'+target(locale)+'"';
 if(s.split(after).length===3){assert(!s.includes(before));return s}
 assert.equal(s.split(before).length,3,'Expected both reviewed Mulberry entry links');
 assert(s.includes('data-intake-source="mulberry"'),'Missing Mulberry action identity');
 return s.replaceAll(before,after);
}
function safe(root,rel){const f=path.join(root,rel);assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Unsafe Leizu path '+rel);return f}
function plan(root,rel,fn){const f=safe(root,rel),old=fs.readFileSync(f,'utf8');return {rel,f,old,next:fn(old)}}
function rows(root){return [...locales.map(l=>plan(root,'leizu/'+l+'scholarship/index.html',s=>scholar(s,l))),...locales.filter(Boolean).map(l=>plan(root,'leizu/'+l+'index.html',s=>home(s,l)))]}
function apply(list,check){
 const changed=list.filter(r=>r.old!==r.next);if(check){assert.equal(changed.length,0,'Leizu scholarship patch missing');return 0}
 for(const r of changed)assert.equal(fs.readFileSync(r.f,'utf8'),r.old,'Concurrent Leizu mutation');
 const done=[];try{for(const r of changed){fs.writeFileSync(r.f,r.next);done.push(r)}}catch(error){for(const r of done.reverse())fs.writeFileSync(r.f,r.old);throw error}
 return changed.length;
}
function source(root=ROOT,check=false){
 root=fs.realpathSync(root);
 const list=rows(root),en=list[0],before=sha(en.old),after=sha(en.next),f=safe(root,'data/audit45-translation-governance.json'),old=fs.readFileSync(f,'utf8'),g=JSON.parse(old);
 const records=g.routes.filter(r=>r.source==='leizu/scholarship/index.html');assert.equal(records.length,4);
 for(const r of records){assert.equal(r.source_sha256,before,'Scholarship source governance differs');r.source_sha256=after;
  const row=list.find(x=>x.rel===r.route.slice(1)+'index.html');assert(row);
  const a='name="translation-source-sha256" content="'+before+'"';assert.equal(row.next.split(a).length,2);row.next=row.next.replace(a,'name="translation-source-sha256" content="'+after+'"');
 }
 list.push({f,old,next:JSON.stringify(g,null,2)+'\n'});
 return apply(list,check);
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const pub=path.join(root,'public'),list=rows(pub),f=safe(pub,'site-release.json'),old=fs.readFileSync(f,'utf8'),m=JSON.parse(old);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 if(m.leizu_scholarship_application){
  assert.equal(Object.keys(m.leizu_scholarship_application).length,list.length);
  for(const r of list){assert.equal(r.old,r.next);assert.equal(m.leizu_scholarship_application[r.rel].after,sha(r.old));if(m.asset_digests[r.rel])assert.equal(m.asset_digests[r.rel],sha(r.old));}
  return 0
 }
 assert(!check);const evidence={};
 for(const r of list){const before=sha(r.old),after=sha(r.next);assert.notEqual(before,after);
  if(m.asset_digests[r.rel]){assert.equal(m.asset_digests[r.rel],before);m.asset_digests[r.rel]=after}
  evidence[r.rel]={before,after};
 }
 m.leizu_scholarship_application=evidence;
 list.push({f,old,next:JSON.stringify(m,null,2)+'\n'});
 return apply(list,false);
}
function reverse(rel,s){
 const locale=locales.find(l=>rel==='leizu/'+l+'scholarship/index.html');
 if(locale!==undefined){const copy=newCopy(locale);assert.equal(s.split(copy).length,2,'Scholarship inverse anchor');const p=s.replace(copy,()=>old);assert.equal(scholar(p,locale),s);return p;}
 const l=locales.filter(Boolean).find(l=>rel==='leizu/'+l+'index.html');assert(l,'Unexpected scholarship final route '+rel);
 const before='href="'+target('')+'"',after='href="'+target(l)+'"';assert.equal(s.split(after).length,3);const p=s.replaceAll(after,before);assert.equal(home(p,l),s);return p;
}
module.exports={source,native,scholar,home,reverse};
if(require.main===module)console.log('Leizu application routes:',(process.argv.includes('--source')?source:native)(ROOT,process.argv.includes('--check')),'exact files changed');

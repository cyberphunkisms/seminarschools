'use strict';
// The owner merged the canonical BB entrance into /bb/; retain both former
// typed paths without shadowing the actual nested opening experience.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const olds=['/opening','/opening/'],target='/bb/';
const read=(root,rel)=>fs.readFileSync(path.join(root,rel),'utf8');
function fromRedirects(text){
 return text.split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')).map(s=>{const [from,to,status='301']=s.split(/\s+/);return {from,to,status:Number(status.replace(/!$/,'')),force:status.endsWith('!')}}).filter(r=>r.from&&r.to);
}
function fromToml(text){
 return text.split('[[redirects]]').slice(1).map(block=>{
  const get=k=>block.match(new RegExp('^\\s*'+k+'\\s*=\\s*(?:"([^"]*)"|(\\w+))','m'));
  return {from:get('from')?.[1],to:get('to')?.[1],status:Number(get('status')?.[1]||get('status')?.[2]||301),force:(get('force')?.[1]||get('force')?.[2])==='true'};
 }).filter(r=>r.from&&r.to);
}
// Exact reviewed aliases are checked against prior splat or named-parameter
// rules too. Netlify processes _redirects before netlify.toml.
function matches(pattern,route){
 const tokens=String(pattern).split(/(\*|:[A-Za-z0-9_]+)/);
 const regex=tokens.map(t=>t==='*'?'.*':/^:[A-Za-z0-9_]+$/.test(t)?'[^/]+':t.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')).join('');
 return new RegExp('^'+regex+'$').test(route)
}
const correct=(r,old)=>r&&r.from===old&&r.to===target&&r.status===301&&!r.force;
function validateSurface(rules,label,required){
 for(const old of olds){
  const exact=rules.filter(r=>r.from===old);
  assert(exact.length<2,label+' duplicates '+old);
  if(required)assert.equal(exact.length,1,label+' missing '+old);
  if(exact.length)assert(correct(exact[0],old),label+' wrong canonical destination '+old);
  const first=rules.find(r=>matches(r.from,old));
  if(first)assert(correct(first,old),label+' earlier conflicting matcher '+old+' '+first.from);
  else if(required)assert.fail(label+' unresolved '+old);
 }
}
function verify(root,{publicTree=false,authoring=false}={}){
 const a=fromRedirects(read(root,'_redirects')),b=fromToml(read(root,'netlify.toml'));
 validateSurface(a,'_redirects',true);validateSurface(b,'netlify.toml',true);
 // Native host retains its frozen prebuilt _redirects until publication. Its
 // existing rules must not conflict with the two authoritative TOML rules.
 // Editable profile mirrors root redirects and must include both aliases.
 if(publicTree){
  validateSurface(fromRedirects(read(root,'public/_redirects')),'public/_redirects',authoring);
  for(const rel of ['public/opening/index.html','public/opening.html','public/opening']){
   const f=path.join(root,rel);
   assert(!fs.existsSync(f)||!fs.statSync(f).isFile(),'legacy static file would shadow '+rel);
  }
  const html=read(root,'public/bb/index.html');assert(/<link\b(?=[^>]*rel=["']canonical["'])(?=[^>]*href=["']https:\/\/seminarschools\.com\/bb\/["'])[^>]*>/i.test(html),'canonical /bb/ public target missing or changed');
  if(!authoring)assert(fs.existsSync(path.join(root,'public/bb/opening/index.html')),'native nested BB opening route missing');
  const sm=read(root,'public/sitemap.xml');for(const old of olds)assert(!sm.includes('<loc>https://seminarschools.com'+old+'</loc>'),'legacy alias indexed '+old);
 }
 return true;
}
module.exports={verify,fromRedirects,fromToml,matches,validateSurface};

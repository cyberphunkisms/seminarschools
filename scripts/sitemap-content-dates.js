'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {resolveSiteBuildDate}=require('./polymythcal-build-date');
const ROOT=path.resolve(__dirname,'..');
const statePath=path.join(ROOT,'data/sitemap-content-state.json');
function pageHash(url){
  const parsed=new URL(url);
  if(parsed.origin!=='https://seminarschools.com')return null;
  const relative=decodeURIComponent(parsed.pathname).replace(/^\//,'')+(parsed.pathname.endsWith('/')?'index.html':'');
  const file=path.resolve(ROOT,relative);
  if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return null;
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function load(){return fs.existsSync(statePath)?JSON.parse(fs.readFileSync(statePath,'utf8')):{schema:'sitemap-content-dates-v1',pages:{}};}
function lastModified(url,state,today){
  const record=state.pages[url];
  return record&&record.sha256===pageHash(url)&&/^\d{4}-\d{2}-\d{2}$/.test(record.lastmod)?record.lastmod:today;
}
function writeStable(file,bytes){
  if(fs.existsSync(file)&&fs.readFileSync(file,'utf8')===bytes)return;
  const prior=fs.existsSync(file)?fs.statSync(file).mtimeMs:0;
  fs.writeFileSync(file,bytes);
  if(prior>Date.now()+60000)fs.utimesSync(file,new Date(prior+2000),new Date(prior+2000));
}
// The search generator executes before final metadata hygiene canonicalizes
// grammar index pages. Reconcile only the independently reviewed 89 routes
// against their final source declarations rather than advertising deleted keys.
function reconcileGrammarCanonicalRoutes(xml, root=ROOT){
  const assert=require('node:assert/strict');
  const rows=require('../release/extensions/native-sitemap/reviewed.json');
  const withdrawn=require('./lib/withdrawn-public-routes.cjs').loadWithdrawnPublicRoutes(root);
  const locs=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(locs).size,locs.length,'Repeated sitemap URL before canonical reconciliation');
  const set=new Set(locs);
  const add=[];
  for(const row of rows){
    assert(/^grammarlogic\/pages\/[A-Za-z0-9_-]+\/index\.html$/.test(row.sourceFile));
    assert.equal(row.canonical,'https://seminarschools.com/'+row.sourceFile.replace(/index\.html$/,''));
    assert(!withdrawn.has(row.sourceFile.toLowerCase()),'Withdrawn grammar route is not eligible');
    const html=fs.readFileSync(path.join(root,row.sourceFile),'utf8');
    const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||'';
    const canonicals=[...head.matchAll(/<link\b(?=[^>]*rel=["']canonical["'])(?=[^>]*href=["']([^"']+)["'])[^>]*>/gi)];
    assert.equal(canonicals.length,1,'Missing or ambiguous final grammar canonical: '+row.sourceFile);
    assert.equal(canonicals[0][1],row.canonical);
    assert(!/<meta\b(?=[^>]*name=["']robots["'])(?=[^>]*content=["'][^"']*noindex)[^>]*>/i.test(head),'Noindex grammar route');
    assert(!/<meta\b[^>]*http-equiv=["']refresh["']/i.test(head),'Redirect grammar route');
    assert(!set.has(row.alias),'Noncanonical alias was not removed earlier: '+row.alias);
    if(!set.has(row.canonical))add.push(row.canonical);
  }
  assert.equal((xml.match(/<\/urlset>/g)||[]).length,1);
  return xml.replace('</urlset>',add.map(url=>'  <url><loc>'+url+'</loc></url>\n').join('')+'</urlset>');
}
function synchronize(){
  const state=load(),today=resolveSiteBuildDate({root:ROOT}),next={schema:'sitemap-content-dates-v1',pages:{}};
  const file=path.join(ROOT,'sitemap.xml');
  const before=reconcileGrammarCanonicalRoutes(fs.readFileSync(file,'utf8'));
  const after=before.replace(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g,(all,escaped,rest)=>{
    const url=escaped.replaceAll('&amp;','&'),sha256=pageHash(url);
    const date=lastModified(url,state,today);
    if(sha256)next.pages[url]={sha256,lastmod:date};
    return '<url><loc>'+escaped+'</loc>'+rest.replace(/\s*<lastmod>[^<]+<\/lastmod>/,'')+'<lastmod>'+date+'</lastmod></url>';
  });
  writeStable(file,after);
  const rendered=JSON.stringify(next,null,2)+'\n';
  writeStable(statePath,rendered);
  console.log('SITEMAP CONTENT DATES synchronized for '+Object.keys(next.pages).length+' local URLs.');
}
if(require.main===module)synchronize();
module.exports={load,lastModified,pageHash,reconcileGrammarCanonicalRoutes};

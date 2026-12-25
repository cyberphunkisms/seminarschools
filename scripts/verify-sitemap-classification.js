#!/usr/bin/env node
'use strict';
const fs=require('fs'); const path=require('path');
const {isGeneratedDependencyDirectory}=require('./repository-walk-policy');
const ROOT=path.resolve(__dirname,'..'); const SITE='https://seminarschools.com';
const sitemap=fs.readFileSync(path.join(ROOT,'sitemap.xml'),'utf8');
const locs=[...sitemap.matchAll(/<loc>https:\/\/seminarschools\.com([^<]+)<\/loc>/g)].map(m=>m[1]);
const failures=[]; const counts={html:0,txt:0,md:0,xml:0,other:0,missing:0};
function existsFor(route){
  if(route.endsWith('/')) return fs.existsSync(path.join(ROOT, route.slice(1), 'index.html'));
  return fs.existsSync(path.join(ROOT, route.slice(1)));
}
for(const route of locs){
  const ext=path.extname(route).toLowerCase();
  if(route.endsWith('/')) counts.html++;
  else if(ext==='.txt') counts.txt++;
  else if(ext==='.md') counts.md++;
  else if(ext==='.xml') counts.xml++;
  else counts.other++;
  if(!existsFor(route)){ counts.missing++; failures.push(`${route} listed in sitemap but file is missing`); }
}
const htmls=[]; function walk(d){ for(const e of fs.readdirSync(d,{withFileTypes:true})){ if(['.git','.netlify','public'].includes(e.name)||isGeneratedDependencyDirectory(e.name)) continue; const f=path.join(d,e.name); if(e.isDirectory()) walk(f); else if(e.name==='index.html') htmls.push(f); } } for(const rel of require('./lib/source-html-inventory').sourceHtmlDocuments(ROOT)) if(rel==='index.html'||rel.endsWith('/index.html')) htmls.push(path.join(ROOT,rel));
const indexed = new Set(locs);
const withdrawn=require('./lib/withdrawn-public-routes.cjs').loadWithdrawnPublicRoutes(ROOT);
// Withdrawn answer sources may still exist in the private editable archive,
// but no corresponding route may appear in the generated public site or sitemap.
for(const rel of withdrawn.keys()){
  if(fs.existsSync(path.join(ROOT,'public',rel))) failures.push('Withdrawn route in public: '+rel);
  if(indexed.has('/'+rel)||rel.endsWith('/index.html')&&indexed.has('/'+rel.slice(0,-'index.html'.length))) failures.push('Withdrawn route in sitemap: '+rel);
}
let classifiedMissing=0;
for(const f of htmls){ const rel=path.relative(ROOT,f).replace(/\\/g,'/'); const route=rel==='index.html' ? '/' : '/' + rel.slice(0,-'index.html'.length); if(!indexed.has(route) && !indexed.has(route+'index.html')){ if(withdrawn.has(rel.toLowerCase())){classifiedMissing++;continue;} const html=fs.readFileSync(f,'utf8'); const noindex=/<meta\b(?=[^>]*name=["']robots["'])(?=[^>]*content=["'][^"']*noindex)[^>]*>/i.test(html); if(noindex || route.startsWith('/data/') || route.startsWith('/scripts/') || route.includes('/success/') || route.includes('/print/') || route.includes('/pdf/')) classifiedMissing++; else failures.push(`${route} is indexable-looking HTML missing from sitemap`); } }
if(failures.length){ console.error('SITEMAP CLASSIFICATION FAILED'); failures.slice(0,140).forEach(f=>console.error(' - '+f)); if(failures.length>140) console.error(` ... ${failures.length-140} more`); process.exit(1); }
console.log(`SITEMAP CLASSIFICATION PASSED — ${locs.length} sitemap URLs classified (${counts.html} HTML, ${counts.txt} txt, ${counts.md} md, ${counts.xml} xml, ${counts.other} other); ${classifiedMissing} non-sitemap HTML routes are intentionally classified.`);

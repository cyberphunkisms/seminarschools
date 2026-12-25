'use strict';
// Restore exact-search guidance inside the existing compact More menu. No
// event data, route, filter behavior, artwork or search algorithm is changed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..');
const copies={
 en:{old:'Search a word, a plural form, or an exact phrase in quotes. Combine filters to narrow the results. In Submissions, choose Prompt text to search the actual brief.',more:'For a word prefix, enter at least five characters. You can search a particular field with title:, person:, organizer:, place:, topic:, or format:. Similar spellings appear only as suggestions you choose. Press / to focus search.'},
 fr:{old:'Cherchez un mot, une forme au pluriel ou une expression entre guillemets. Les filtres se combinent. Dans Soumissions, choisissez Consignes pour chercher le texte de l’appel.',more:'Pour un préfixe, saisissez au moins cinq caractères. Vous pouvez chercher dans un champ avec titre:, personne:, organisme:, lieu:, sujet: ou forme:. Les graphies proches ne paraissent que comme suggestions à choisir. Appuyez sur / pour atteindre la recherche.'}
};
const routes=[];
for(const locale of ['en','fr']){
 const base='polymythseminars/'+(locale==='fr'?'fr/':'');
 for(const view of ['','research/','monitoring/'])routes.push([base+view+'index.html',locale]);
 for(const slug of 'writingclub writingkids writingjuniors writingteens writinggrads university philosophy humanities cfps lectures fellowships'.split(' '))routes.push([slug+'/'+(locale==='fr'?'fr/':'')+'index.html',locale]);
}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function transform(s,locale){
 const row=copies[locale];assert(row);
 assert(new RegExp('<html\\b[^>]*lang="'+(locale==='fr'?'fr-CA':'en-CA')+'"').test(s),'Wrong calendar locale');
 const rx=/<p id="pmdSearchHelp">([^<]*)<\/p>/g,m=[...s.matchAll(rx)];
 assert.equal(m.length,1,'Expected one search help paragraph');
 const next=row.old+' '+row.more;
 if(m[0][1]===next)return s;
 assert.equal(m[0][1],row.old,'Unknown/unlocalized search help predecessor');
 return s.replace(m[0][0],()=>'<p id="pmdSearchHelp">'+next+'</p>');
}
function safe(root,rel){const f=path.join(root,rel);assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Unsafe calendar help path');return f}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const publicRoot=path.join(root,'public');
 const rows=routes.map(([rel,locale])=>{const f=safe(publicRoot,rel),old=fs.readFileSync(f,'utf8'),next=transform(old,locale);return {rel,f,old,next}});
 const mf=safe(publicRoot,'site-release.json'),oldMarker=fs.readFileSync(mf,'utf8'),marker=JSON.parse(oldMarker);
 assert(marker.release_id==='seminar-schools-illustrated-notebooks-2026-12-22'&&marker.layout_continuity,'Wrong calendar help release');
 const existing=marker.calendar_search_help;
 if(existing){
  assert.equal(Object.keys(existing).length,routes.length);
  for(const row of rows){
   const receipt=existing[row.rel],locale=routes.find(([rel])=>rel===row.rel)[1],copy=copies[locale];
   assert.equal(row.old,row.next);assert.equal(receipt.after,sha(row.old));
   const full=copy.old+' '+copy.more;
   assert.equal(row.old.split(full).length,2,'Expected one exact reviewed help successor');
   const previous=row.old.replace(full,copy.old);
   assert.equal(sha(previous),receipt.before,'Calendar help predecessor digest differs: '+row.rel);
   assert.equal(transform(previous,locale),row.old,'Calendar help inverse differs: '+row.rel);
   if(marker.asset_digests[row.rel])assert.equal(marker.asset_digests[row.rel],sha(row.old));
  }
  return 0;
 }
 assert(!check,'Calendar help not applied');
 const evidence={};
 for(const row of rows){const before=sha(row.old),after=sha(row.next);assert.notEqual(before,after,'Unexpected unbound calendar help successor');const current=marker.asset_digests[row.rel];if(current){assert.equal(current,before,'Calendar help prior asset digest differs');marker.asset_digests[row.rel]=after}evidence[row.rel]={before,after};}
 marker.calendar_search_help=evidence;
 const changed=[];
 try{for(const row of rows){assert.equal(fs.readFileSync(row.f,'utf8'),row.old);fs.writeFileSync(row.f,row.next);changed.push(row)}assert.equal(fs.readFileSync(mf,'utf8'),oldMarker);fs.writeFileSync(mf,JSON.stringify(marker,null,2)+'\n')}
 catch(error){for(const row of changed.reverse())fs.writeFileSync(row.f,row.old);fs.writeFileSync(mf,oldMarker);throw error}
 return rows.length;
}
module.exports={copies,routes,transform,native};
if(require.main===module)console.log('Calendar search help:',native(ROOT,process.argv.includes('--check')),'exact localized pages changed');

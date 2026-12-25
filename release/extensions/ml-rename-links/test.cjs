'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const p=require('./publish.cjs'),root=path.resolve(__dirname,'../../../public');
const dynamic=fs.readFileSync(path.join(root,p.rootRel),'utf8'),staticPage=fs.readFileSync(path.join(root,p.staticRel),'utf8');
assert.equal(p.transform(p.rootRel,dynamic),dynamic);
assert.equal(p.transform(p.staticRel,staticPage),staticPage);
for(const [rel,s] of [[p.rootRel,dynamic],[p.staticRel,staticPage]]){
 assert.equal(p.transform(rel,p.reverse(rel,s)),s);
 assert.throws(()=>p.transform(rel,'unrelated file'));
}
// Test the browser resolver independently of the thousands of ML records.
const code=dynamic.match(/const renamedRuleAnchors=Object\.freeze\(.*?\);\n  function methodologyEntryHash\(\)\{[^\n]+\}/);
assert(code);const box={location:{hash:''}};vm.createContext(box);vm.runInContext(code[0],box);
const seen=new Set();
function verify(hash,expected){box.location.hash='#'+hash;assert.equal(vm.runInContext('methodologyEntryHash()',box),expected)}
for(const r of p.rules){
 for(const alias of [r.old,...r.historical,r.dynamic]){
  assert(!seen.has(alias));seen.add(alias);
  assert.equal(staticPage.split('id="'+alias+'"').length,2);
  verify(alias,r.dynamic);
 }
 verify(r.current,r.dynamic);
}
verify('unrelated-entry','unrelated-entry');verify('%E0%A4%A','');
assert(dynamic.includes('getCiteAnchorId(e)===methodologyEntryHash()'),'Native citation deep-link support was lost');
console.log('ML renamed-rule links:',seen.size,'no-JavaScript anchor aliases, 15 resolver inputs and two reversible routes');
const hist=p.history;
assert.equal(Object.keys(hist.current).length,1289);
assert.equal(hist.aliases.length,489);
const sectionFiles=new Map();
for(const [sec,alias,target,key,blobs,revs,destSection=sec] of hist.aliases){
 if(!sectionFiles.has(sec))sectionFiles.set(sec,fs.readFileSync(path.join(root,'polymyth/methodologylist',sec,'index.html'),'utf8'));
 const html=sectionFiles.get(sec),idx=html.indexOf('id="'+alias+'"');
 assert(idx>=0&&html.split('id="'+alias+'"').length===2);
 if(sec!==destSection){assert(html.includes('href="/polymyth/methodologylist/'+destSection+'/#'+target+'"'));continue}
 const prior=[...html.slice(0,idx).matchAll(/<article class="resource-row" id="([^"]+)">/g)].at(-1);
 assert.equal(prior?.[1],target,'Historical alias points to wrong article '+alias);
}
for(const [key,[sec,id]] of Object.entries(hist.current)){
 if(!sectionFiles.has(sec))sectionFiles.set(sec,fs.readFileSync(path.join(root,'polymyth/methodologylist',sec,'index.html'),'utf8'));
 assert.equal(sectionFiles.get(sec).split('id="'+id+'"').length,2,'Pinned current ML anchor missing or duplicated: '+id);
}
for(const row of hist.archivedOnly){const html=sectionFiles.get(row.section);assert.equal(html.split('id="'+row.alias+'"').length,2);assert(html.includes(row.revision+'/polymyth/methodologylist/'+row.section+'/index.html#L'+row.line))}
console.log('ML static anchors:',hist.aliases.length,'historical aliases and',Object.keys(hist.current).length,'current permanent IDs verified');

for(const [sec,ids] of Object.entries(hist.historicalIds)){const html=fs.readFileSync(path.join(root,'polymyth/methodologylist',sec,'index.html'),'utf8');hist.verifyHistoricalSection(sec,html);if(ids.length)assert.throws(()=>hist.verifyHistoricalSection(sec,html.replace('id="'+ids[0]+'"','id="deliberately-missing-anchor"')))}
console.log('Complete historical ML inventory:',Object.values(hist.historicalIds).reduce((a,b)=>a+b.length,0),'distinct addresses across 302 verified source blobs,',hist.occurrences,'historical occurrences');

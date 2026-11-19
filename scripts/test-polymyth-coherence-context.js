'use strict';
const assert=require('assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..');
const {OWNER,loadCatalog,buildCoherenceContext}=require('./lib/polymyth-coherence-context');
const {search,renderPack}=require('./build-ai-access-pack');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
let checks=0;const pass=()=>checks++;
for(const query of ['Polymyth Coherence','Polymyth Coherence *','is Blade 1 2 3 entirely polymythcoherent','check whether this is polymyth-coherent']){
 const results=search(query,8);assert.equal(results[0].doc.id,OWNER);
 const p=renderPack(query,results),c=p.polymyth_coherence_context;
 assert.equal(c.versions[0].version,'5.1.2');assert.equal(c.selection,'established-default');
 const protocol=fs.readFileSync(path.join(root,c.versions[0].sources.find(s=>s.role==='application-protocol').path),'utf8');assert(p.markdown.includes(protocol));
 const reading=JSON.parse(c.versions[0].sources.find(s=>s.role==='complete-workbook-prose-and-field-reading').text);
 assert.equal(reading.sheets.length,35);assert.equal(reading.formula_count,85768);
 assert(reading.sheets.find(s=>s.name==='GOVERNING RULES').non_formula_cells.some(c=>c.value.includes('Full Polymyth Coherence requires a Deep audit')));pass();
}
const noSearch=renderPack('Polymyth Coherence',[]);assert.equal(noSearch.polymyth_coherence_context.versions[0].sources.length,3);pass();
const explicit=buildCoherenceContext('Apply Polymyth Coherence v6.15');assert.equal(explicit.versions[0].version,'6.15.0');assert.equal(explicit.versions[0].release_authorized,false);assert(explicit.versions[0].sources.some(s=>s.text.includes('DELTA-REVALIDATION')));pass();
const comparison=buildCoherenceContext('Compare Polymyth Coherence v5.1.2 and v6.15');assert.equal(comparison.mode,'version-comparison');assert.deepEqual(comparison.versions.map(v=>v.version),['5.1.2','6.15.0']);pass();
const charity=renderPack('Polymyth Coherence full charity Eliade',search('Polymyth Coherence full charity Eliade',8));assert.equal(charity.polymyth_coherence_context.versions[0].version,'5.1.2');assert(charity.current_rule_context.owners.some(v=>v.title==='Ironmanning'&&v.body.includes('UNIVERSAL FULL CHARITY')));assert(!charity.polymyth_coherence_context.versions[0].sources.some(v=>v.text.includes('CRITERION SUBSTITUTION BAN')));pass();
assert.throws(()=>buildCoherenceContext('Polymyth Coherence v6.99'),/unavailable/);pass();
for(const q of ['the coherence of an essay','PC*','ordinary logical coherence','a weather question']){assert.equal(buildCoherenceContext(q),null);pass();}
const catalog=loadCatalog();assert.equal(catalog.versions.length,12);
const baseline=JSON.parse(fs.readFileSync(path.join(root,'data/futureproofing/polymythcal-v5-package-baseline.json')));
for(const v of catalog.versions.filter(v=>v.archive)){
 const before=baseline.files.find(f=>f.path===v.archive.path);assert(before);assert.equal(v.archive.sha256,before.sha256);assert.equal(sha(fs.readFileSync(path.join(root,v.archive.path))),before.sha256);assert.equal(v.release_authorized,false);
 assert(!fs.existsSync(path.join(root,'public',v.archive.path)));pass();
}
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'coherence-context-regression-'));
try{
 // A sparse fixture carries only the selected instrument and its bound catalog.
 const chosen=catalog.versions.find(v=>v.version==='6.15.0');
 const files=['RELEASE_MANIFEST.json','data/polymyth-coherence-version-catalog.json',chosen.archive.path,...chosen.sources.map(s=>s.path)];
 for(const rel of files){const to=path.join(temp,rel);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(path.join(root,rel),to);}
 const spec=path.join(temp,chosen.sources[0].path);fs.appendFileSync(spec,'\nforged criterion');assert.throws(()=>buildCoherenceContext('Polymyth Coherence v6.15',{root:temp}),/changed or is incomplete/);pass();
 fs.copyFileSync(path.join(root,chosen.sources[0].path),spec);fs.unlinkSync(path.join(temp,chosen.archive.path));assert.throws(()=>buildCoherenceContext('Polymyth Coherence v6.15',{root:temp}),/ENOENT/);pass();
 fs.copyFileSync(path.join(root,chosen.archive.path),path.join(temp,chosen.archive.path));
 const cp=path.join(temp,'data/polymyth-coherence-version-catalog.json');const altered=structuredClone(catalog);altered.versions.push(altered.versions[0]);fs.writeFileSync(cp,JSON.stringify(altered));const mp=path.join(temp,'RELEASE_MANIFEST.json'),m=JSON.parse(fs.readFileSync(mp));(m.ml_writing_reconciliation_2026_10_29||m.coherence_update_2026_10_29).catalog_sha256=sha(fs.readFileSync(cp));fs.writeFileSync(mp,JSON.stringify(m));assert.throws(()=>loadCatalog(temp),/duplicate/);pass();
}finally{fs.rmSync(temp,{recursive:true,force:true});}
const history=JSON.parse(fs.readFileSync(path.join(root,'polymyth/coherence/version-history.json')));assert.equal(history.latest_candidate_version,'6.15.0');assert(history.versions.filter(v=>v.standing==='unreleased-candidate').every(v=>v.release_authorized===false));assert(!JSON.stringify(history).includes('RESEARCH_ARCHIVE'));pass();
console.log(JSON.stringify({checks,passed:true,versions:12,recovered_candidate_archives:11,complete_v5_reading_sheets:35,joined_and_spaced_requests_verified:true,empty_search_still_loads_instrument:true,unknown_stale_missing_and_duplicate_sources_rejected:true,release_promoted:false,semantic_case_assessment_performed:false,external_host_invocation_verified:false}));

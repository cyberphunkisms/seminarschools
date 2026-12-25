'use strict';
// A separately owned late CV improvement. Preserve the original map owner;
// the source/public and governance preimages are independently exact.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../..'),C=require('./contract.json'),map=require('../saul-map-heading/publish.cjs');
const routes=map.routes,english='saul/index.html',gov='data/audit45-translation-governance.json',sha=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.equal(C.schema,'saul-map-archive-fallback-translation-dec24-v1');
assert.equal(sha(fs.readFileSync(require.resolve('../saul-map-heading/contract.json'))),C.map_contract_sha256,'Original CV heading contract changed');
const keys={'native_source':'source','native_public':'native','authoring_source':'authoring','authoring_public':'authoring_public'};
for(const [kind,prior] of Object.entries(keys)){
 assert.deepEqual(Object.keys(C.kinds[kind]),routes);
 for(const rel of routes){assert.equal(C.kinds[kind][rel].before,map.contract[prior][rel].after,'Unbound earlier map successor '+kind+' '+rel)}
}
function checkedPath(base,rel){const f=path.join(base,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Unsafe CV archive file '+rel);return f}
function transform(kind,rel,bytes,reverse=false){
 const row=C.kinds[kind][rel],b=Buffer.from(bytes);assert.equal(sha(b),reverse?row.after:row.before,'Unexpected CV archive preimage '+kind+' '+rel);
 let s=b.toString('utf8'),pairs=[...C.replacements];
 if(rel!==english)pairs.push([row.meta_before,row.meta_after]);
 for(const [a,z] of reverse?pairs.reverse():pairs){const from=reverse?z:a,to=reverse?a:z;assert.equal(s.split(from).length,2,'Unexpected archive/metadata literal count '+rel);s=s.replace(from,to)}
 const out=Buffer.from(s);assert.equal(sha(out),reverse?row.before:row.after,'CV archive successor differs '+rel);return out
}
function governanceTransform(profile,bytes,reverse=false){
 const c=C.governance[profile],b=Buffer.from(bytes),from=reverse?c.source_after:c.source_before,to=reverse?c.source_before:c.source_after;
 assert.equal(sha(b),reverse?c.after:c.before,'Unexpected CV archive governance preimage '+profile);
 const j=JSON.parse(b),records=j.routes.filter(x=>x.source===english);
 assert.deepEqual(records.map(x=>x.route),c.routes);assert.equal(records.length,4);assert(records.every(x=>x.source_sha256===from),'CV governance hash differs');
 const s=b.toString();assert.equal(s.split(from).length,5,'Unexpected governance source hash occurrences');const out=Buffer.from(s.replaceAll(from,to));assert.equal(sha(out),reverse?c.before:c.after,'CV governance successor differs');return out
}
function plan(base,kind,check=false){
 const states=[],rows=[];
 for(const rel of routes){const f=checkedPath(base,rel),b=fs.readFileSync(f),after=sha(b)===C.kinds[kind][rel].after;states.push(after);
 if(after)transform(kind,rel,b,true);
 else{assert(!check,'Missing CV archive successor '+rel);const t=transform(kind,rel,b);assert(transform(kind,rel,t,true).equals(b));rows.push([f,b,t])}}
 assert(states.every(x=>x===states[0]),'Mixed CV archive route state '+kind);return{after:states[0],rows};
}
function planGov(root,profile,check=false){
 const f=checkedPath(root,gov),b=fs.readFileSync(f),after=sha(b)===C.governance[profile].after;
 if(after){governanceTransform(profile,b,true);return{after,rows:[]}}
 assert(!check,'Missing CV archive governance successor');const t=governanceTransform(profile,b);assert(governanceTransform(profile,t,true).equals(b));return{after,rows:[[f,b,t]]}
}
function put(f,b){const t=f+'.cv-archive-'+process.pid;try{fs.writeFileSync(t,b,{flag:'wx',mode:fs.statSync(f).mode&0o777});fs.renameSync(t,f)}finally{if(fs.existsSync(t))fs.unlinkSync(t)}}
function commit(rows){for(const [f,b] of rows)assert(fs.readFileSync(f).equals(b),'Concurrent CV archive change');const done=[];try{for(const [f,b,n] of rows){put(f,n);done.push([f,b])}}catch(e){for(const [f,b] of done.reverse())put(f,b);throw e}return rows.length}
function pdfCheck(base){assert.equal(sha(fs.readFileSync(checkedPath(base,C.archive_pdf.path))),C.archive_pdf.sha256,'Exact CV archive PDF changed')}
function prepareAuthoring(root=ROOT){
 root=fs.realpathSync(root);pdfCheck(root);
 const f=checkedPath(root,english);
 if(sha(fs.readFileSync(f))===C.kinds.authoring_source[english].after){plan(root,'authoring_source',true);planGov(root,'authoring',true);return 0}
 // First-time source closure retains all earlier heading safeguards. The public
 // builder may call this again; recognize only the exact reviewed newer source.
 map.authoringSource(root);
 const r=plan(root,'authoring_source'),g=planGov(root,'authoring');
 assert.equal(r.after,g.after,'CV archive source/governance state differs');return commit([...r.rows,...g.rows])
}
function authoringCheck(root=ROOT){root=fs.realpathSync(root);pdfCheck(root);pdfCheck(path.join(root,'public'));plan(root,'authoring_source',true);plan(path.join(root,'public'),'authoring_public',true);planGov(root,'authoring',true);return 0}
function receipt(){return Object.fromEntries(routes.map(rel=>[rel,{before:C.kinds.native_public[rel].before,after:C.kinds.native_public[rel].after}]))}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);pdfCheck(root);pdfCheck(path.join(root,'public'));const pub=path.join(root,'public'),f=checkedPath(pub,'site-release.json'),prior=fs.readFileSync(f),m=JSON.parse(prior),present=Boolean(m.saul_map_archive_fallback);
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 assert.deepEqual(Object.keys(m.saul_map_heading_continuity||{}).sort(),routes.slice().sort(),'Missing exact preceding map receipt');
 for(const rel of routes){const h=map.contract.native[rel],r=C.kinds.native_public[rel];assert.deepEqual(m.saul_map_heading_continuity[rel],{before:h.before,after:h.after},'Previous CV map receipt changed');assert.equal(m.asset_digests[rel],present?r.after:r.before,'CV archive marker differs '+rel)}
 const s=plan(root,'native_source',check),p=plan(pub,'native_public',check),g=planGov(root,'native',check);
 assert(s.after===present&&p.after===present&&g.after===present,'CV archive source/public/governance marker disagreement');
 if(present){assert.deepEqual(m.saul_map_archive_fallback,receipt());return 0}
 assert(!check,'Missing CV archive receipt');for(const rel of routes)m.asset_digests[rel]=C.kinds.native_public[rel].after;
 m.saul_map_archive_fallback=receipt();return commit([...s.rows,...p.rows,...g.rows,[f,prior,Buffer.from(JSON.stringify(m,null,2)+'\n')]])
}
module.exports={routes,contract:C,prepareAuthoring,authoringCheck,native,reverse:(rel,s)=>transform('native_public',rel,s,true).toString('utf8')};
if(require.main===module){const mode=process.argv[2];assert(['native','native-check','authoring-source','authoring-check'].includes(mode));const n=mode==='native'?native():mode==='native-check'?native(ROOT,true):mode==='authoring-source'?prepareAuthoring():authoringCheck();console.log('CV map archive fallback and translation provenance:',mode,n,'exact changes')}

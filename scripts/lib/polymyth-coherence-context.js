'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'../..');
const OWNER='method-polymyth-coherence-assessment-routing-2026-08-08';
const CATALOG='data/polymyth-coherence-version-catalog.json';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function coherenceRequested(query){return /\bpolymyth[\s-]*(?:coheren(?:ce|t))\b/i.test(String(query||''));}
function inside(root,relative){
 if(typeof relative!=='string'||path.isAbsolute(relative))throw Error('Coherence source path must be relative');
 const p=path.resolve(root,relative);if(!p.startsWith(path.resolve(root)+path.sep))throw Error('Coherence source path escapes its archive');return p;
}
function readBound(root,record){
 const b=fs.readFileSync(inside(root,record.path));
 if(b.length!==record.bytes||sha(b)!==record.sha256)throw Error('Coherence source changed or is incomplete: '+record.path);
 return b;
}
function loadCatalog(root=ROOT){
 const b=fs.readFileSync(path.join(root,CATALOG));
 const release=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 const u=release.coherence_update_2026_10_29;
 const next=release.ml_writing_reconciliation_2026_10_29;
 if(next&&(next.schema!=='ml-writing-reconciliation-site-update-v1'||next.input_version!==34||next.predecessor_sha256!=='926c3f22a77113304684ef6e23dfd5c916c526072d496c021a7c49799c37a6ee'||next.canonical_archive_library_file_id!=='libfile_08b0551ef0b0819190a92a05888c2118'))throw Error('Unknown current Coherence catalogue successor');
 if(!u||u.input_version!==33||u.predecessor_sha256!=='645bb1837cf692f7f395e8c29296d5c0fd0d613f81a8002fa236c3a8f3f9de2f'||u.canonical_archive_library_file_id!=='libfile_08b0551ef0b0819190a92a05888c2118'||(next?next.catalog_sha256:u.catalog_sha256)!==sha(b))throw Error('Coherence version catalog is not bound to its current archive');
 const c=JSON.parse(b);
 if(c.schema!=='polymyth-coherence-version-catalog-v1'||!Array.isArray(c.versions)||new Set(c.versions.map(v=>v.version)).size!==c.versions.length)throw Error('Invalid or duplicate Coherence version catalog');
 if(c.established_version!=='5.1.2'||c.latest_candidate_version!=='6.15.0')throw Error('Unexpected Coherence version standing');
 const names=new Set(c.versions.map(v=>v.version));
 for(const v of c.archived_workbooks||[]){if(v.release_authorized!==false||v.standing!=='archival-native-workbook'||!v.variants?.length)throw Error('Invalid archival Coherence group');for(const id of [v.version,...(v.query_aliases||[])]){if(typeof id!=='string'||names.has(id))throw Error('Duplicate archival Coherence version or alias');names.add(id);}const ids=v.variants.map(x=>x.variant_id);if(new Set(ids).size!==ids.length)throw Error('Duplicate archival Coherence variant');}
 return c;
}
function requestedVersions(query,explicit){
 const values=explicit?[explicit]:[...String(query).matchAll(/\bv?(\d+\.\d+(?:\.\d+)?)(?![\d.])/gi)].map(m=>m[1]);
 return [...new Set(values.map(v=>/^\d+\.\d+$/.test(v)?v+'.0':v))];
}
function buildCoherenceContext(query,{root=ROOT,coherence_version,coherence_variant}={}){
 if(!coherenceRequested(query)&&!coherence_version)return null;
 const c=loadCatalog(root);const requested=requestedVersions(query,coherence_version);
 const ids=requested.length?requested:[c.established_version];
 const selected=ids.map(id=>{
  const v=c.versions.find(v=>v.version===id);
  if(!v){
   const matches=(c.archived_workbooks||[]).filter(v=>v.version===id||v.query_aliases?.includes(id));
   if(matches.length>1)throw Error('Duplicate archival Coherence version');
   const archived=matches[0];if(!archived)throw Error('Requested Polymyth Coherence version is unavailable: '+id+'. No fallback was selected.');
   if(archived.release_authorized!==false||!archived.variants?.length)throw Error('Invalid archival Coherence status');
   const variants=coherence_variant?archived.variants.filter(v=>v.variant_id===coherence_variant):archived.variants;
   if(!variants.length)throw Error('Requested archival Coherence variant is unavailable: '+coherence_variant);
   const seen=new Set();for(const variant of variants){if(seen.has(variant.variant_id))throw Error('Duplicate archival Coherence variant');seen.add(variant.variant_id);readBound(root,variant);}
   return {version:archived.version,requested_version:id,standing:archived.standing,release_authorized:false,summary:archived.scope,sources:[],workbook:null,archival_variants:variants.map(v=>({...v,available:true,formula_execution_performed:false})),limits:'Archive availability only. These preserved native variants retain their source status. Selecting a variant does not extract its complete criteria, execute formulas, resolve variant differences or perform an assessment.'};
  }
  if(v.standing==='unreleased-candidate'&&v.release_authorized!==false)throw Error('A Coherence candidate cannot be silently promoted');
  if(v.archive)readBound(root,v.archive);
  const sources=v.sources.map(s=>({...s,text:readBound(root,s).toString('utf8')}));
  const workbook=v.workbook?({...v.workbook,available:!!readBound(root,v.workbook),formula_execution_performed:false}):null;
  return {version:v.version,standing:v.standing,release_authorized:v.release_authorized,summary:v.summary,sources,workbook,
   limits:v.standing==='unreleased-candidate'?'Unreleased and noncertifying. Package checks do not authorize release, establish a case result or prove empirical reliability.':'Existing protocol, depth, evidence, human-adjudication and independent-review requirements govern. Loading the workbook is not a calculation or assessment.'};
 });
 if(coherence_variant&&!selected.some(v=>v.archival_variants))throw Error('An archival variant selector requires an archival workbook version');
 return {schema:'polymyth-coherence-context-v1',query:String(query),owner_id:OWNER,catalog_path:CATALOG,selection:requested.length?'explicit-version':'established-default',mode:selected.length>1?'version-comparison':'single-version',established_version:c.established_version,latest_candidate_version:c.latest_candidate_version,versions:selected,
  authority:'The selected independent instrument supplies its own criteria. ML* retains routing and project instructions. Applications, earlier results and later project interpretations cannot rewrite the selected instrument.',
  coverage:'Each listed text source is complete and hash-checked, without ranked previews or truncation. V5.1.2 includes every non-formula workbook cell and its native formula-bearing workbook. Archival native workbook records provide verified file availability and variant identity only. Their complete criteria require reading the selected workbook. Formula evaluation, semantic application, case completion, empirical reliability and external chat-host invocation are not established by source loading.'};
}
function renderCoherenceContext(c){
 if(!c)return '';
 const archival=c.versions.some(v=>v.archival_variants);
 const lines=[archival?'## POLYMYTH COHERENCE SOURCES AND ARCHIVAL AVAILABILITY':'## COMPLETE POLYMYTH COHERENCE INSTRUMENT','',c.authority,c.coverage,'',`Selection: ${c.selection}; established ${c.established_version}; latest unreleased candidate ${c.latest_candidate_version}.`];
 for(const v of c.versions){
  lines.push('',`### Instrument ${v.version}`,`Standing: ${v.standing}`,v.limits);
  if(v.workbook)lines.push(`Native workbook: ${v.workbook.path}; SHA256 ${v.workbook.sha256}. Formula execution is not performed by this pack.`);
  for(const variant of v.archival_variants||[])lines.push('',`Archival variant ${variant.variant_id}`,variant.label,`Native workbook ${variant.path}`,`SHA256 ${variant.sha256}`,v.archival_variants.length>1?'Several preserved variants are available. Their filenames and identities remain distinct.':'The selected preserved native variant is available.');
  for(const s of v.sources)lines.push('',`#### ${s.role}`,`Source: ${s.path}; SHA256 ${s.sha256}`,'',s.text);
 }
 return lines.join('\n');
}
module.exports={OWNER,CATALOG,coherenceRequested,loadCatalog,readBound,buildCoherenceContext,renderCoherenceContext};

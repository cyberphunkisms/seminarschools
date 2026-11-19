'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {parseSeedWithAddenda,parseDeclaredArray}=require('./parse-seed-with-addenda');
const ROOT=path.resolve(__dirname,'../..');
const OWNER='coreplus-handler-writing-composition-delivery-2026-08-29';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function buildWritingContext({root=ROOT,entries,bbEntries}={}){
 const ml=entries||parseSeedWithAddenda(fs.readFileSync(path.join(root,'polymyth/methodologylist/index.html'),'utf8'));
 const owners=ml.filter(e=>e.id===OWNER);if(owners.length!==1)throw Error('Complete writing retrieval requires exactly one current writing owner');
 const owner=owners[0],routes=owner.writing_routes;
 if(!Array.isArray(routes)||!routes.length)throw Error('Current writing source registry is missing');
 const seen=new Set();let bb=bbEntries;const current=[],provenance=[];
 for(const spec of routes){
  if(!['ml','bb'].includes(spec.star_file)||!['general','conditional','provenance'].includes(spec.kind)||!spec.scope?.trim())throw Error('Invalid writing source scope');
  const key=[spec.star_file,spec.id||spec.section+'\0'+spec.title].join('\0');if(seen.has(key))throw Error('Duplicate writing source route');seen.add(key);
  if(spec.star_file==='bb'&&!bb)bb=parseDeclaredArray(fs.readFileSync(path.join(root,'polymyth/bookwormburrows/index.html'),'utf8'),'const SEED');
  const rows=(spec.star_file==='ml'?ml:bb).filter(e=>spec.id?e.id===spec.id:e.s===spec.section&&e.t===spec.title);
  if(rows.length!==1||rows[0].t!==spec.title)throw Error('Writing source is missing, duplicated or renamed: '+spec.title);
  const e=rows[0];if(typeof e.b!=='string'||!e.b.trim())throw Error('Writing source body is empty: '+spec.title);
  const source={...spec,source_path:spec.star_file==='ml'?'polymyth/methodologylist/index.html and registered addenda':'polymyth/bookwormburrows/index.html',canonical_record_sha256:sha(JSON.stringify(e)),current_status:e.xc||'',source_extension:e.x||''};
  if(spec.kind==='provenance'){provenance.push({...source,body_loading:'Historical locator only. Its original record remains in ML*; current general rules control exact conflicts.'});continue;}
  current.push({...source,body:e.b});
 }
 if(current.filter(e=>e.kind==='general').length!==1||current.find(e=>e.kind==='general').id!==OWNER)throw Error('Writing registry has competing general authorities');
 return {schema:'complete-writing-context-v1',owner_id:OWNER,selection:'mandatory-independent-of-ranked-results',canonical_owner_sha256:sha(JSON.stringify(owner)),scope:'General writing rules govern every assistant-authored ML*-active response. Conditional sources retain the exact task and genre scopes stated with each record. Inclusion is source availability and never changes the requested genre.',precedence:'Current user directions and CORE control. The current general writing owner governs exact conflicts with earlier writing records. Specialist sources govern their actual scopes and retain their source-status guards. Protected source spans retain their original form.',current_sources:current,provenance_sources:provenance,coverage:'Every current source body, status and extension below is complete. No ranked preview or summary replaces it. Source retrieval does not verify semantic application, external AI compliance or installation.'};
}
function renderWritingContext(c){
 if(!c)throw Error('The mandatory complete writing context is absent');
 const lines=['## COMPLETE CURRENT WRITING SOURCES','',c.scope,'',c.precedence,'',c.coverage];
 for(const e of c.current_sources){lines.push('',`### ${e.title}`,'',`Scope. ${e.scope}`,`Source. ${e.source_path}`,`Canonical source SHA256 ${e.canonical_record_sha256}`,'');if(e.current_status)lines.push(e.current_status,'');lines.push(e.body);if(e.source_extension)lines.push('',e.source_extension);}
 lines.push('','### Earlier writing provenance','');
 for(const e of c.provenance_sources)lines.push(`${e.title}. ${e.scope}`);
 return lines.join('\n');
}
module.exports={OWNER,buildWritingContext,renderWritingContext};

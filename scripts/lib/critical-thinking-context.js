'use strict';
// Retrieve complete current owners. This does not classify a person, activate
// ML* for an external question, or replace trusted semantic application review.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {parseSeedWithAddenda}=require('./parse-seed-with-addenda');
const OWNER_ID='methodology-critical-thinking';
const SPECS=Object.freeze([
 {id:OWNER_ID},
 {s:'methodology',t:'REFLECTION AND REFRACTION (fuzzy-logic radial projection methodology)'},
 {s:'gorgonification',t:'Three-way distinction: dialectic / gorgon-versus-dialectician / gorgonwars (operational, not ideological)'},
 {s:'degorgonification',t:'Hegelianegirl'},
 {s:'degorgonification',t:'Arendtianfeminism'},
 {s:'studylist',t:'Pentagram book 4 of 5 — WORKING TITLE: GORGONWARS: ARENDTIANFEMINISM, HEGELIANEGIRLS & FAUSTIANECHICKS ASSEMBLING THE HEGELIANEKITTY ASSEMBLAGE AGAINST THE GORGON HORDE'},
 {s:'gorgonification',t:'Hivemindidiomsnakes'}
].map(Object.freeze));
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
function requested(query){return /\bcritical[\s-]+thinking\b|\bexternaliz(?:ed|ing)[\s-]+dialectic\b/i.test(String(query||''));}
function buildCriticalThinkingContext(query,{root=path.resolve(__dirname,'../..'),entries}={}){
 if(!requested(query))return null;
 const registry=entries||parseSeedWithAddenda(fs.readFileSync(path.join(root,'polymyth/methodologylist/index.html'),'utf8'));
 const owners=SPECS.map(spec=>{
  const matches=registry.filter(e=>spec.id?e.id===spec.id:e.s===spec.s&&e.t===spec.t);
  if(matches.length!==1)throw Error('Critical thinking lookup requires exactly one current owner '+(spec.id||spec.t));
  const e=matches[0];if(typeof e.b!=='string'||!e.b.trim())throw Error('Critical thinking lookup found an empty owner '+e.t);
  return {id:e.id||null,section:e.s,title:e.t,body:e.b,current_status:e.xc||'',provenance:e.x||'',canonical_record_sha256:sha(JSON.stringify(e))};
 });
 return {schema:'critical-thinking-context-v1',query:String(query),owner_id:OWNER_ID,source:'polymyth/methodologylist/index.html and registered addenda',
  authority:'Current owner retrieval. CORE controls ML* activation. External-only questions retain their external scope. Source definitions, attributed historical user requests and assistant project explanations retain separate authority.',
  limitations:'Complete owner retrieval is not semantic application, a completed Trinity Finder, fresh-case validation or external chat-host installation.',owners};
}
function renderCriticalThinkingContext(context){
 if(!context)return '';
 return ['## COMPLETE CRITICAL THINKING SOURCE CONTEXT','',context.authority,context.limitations,'',...context.owners.flatMap(e=>[
  `### ${e.title}`,`Canonical record SHA256 ${e.canonical_record_sha256}`,e.id?`ID ${e.id}`:`Section ${e.section}`,'',e.current_status,e.body,e.provenance,''
 ])].join('\n');
}
module.exports={OWNER_ID,SPECS,requested,buildCriticalThinkingContext,renderCriticalThinkingContext};

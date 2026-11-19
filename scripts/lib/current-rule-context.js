'use strict';
// Complete current records accompany ranked previews. Loading is evidence
// retrieval, not a semantic verdict or permission to activate unrelated rules.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {parseSeedWithAddenda}=require('./parse-seed-with-addenda');
const CHARITY=Object.freeze([
 ['degorgonification','Ironmanning'],
 ['degorgonification','Ironmanning escalation (external discipline)'],
 ['degorgonification','Ironmanning as degorgonification'],
 ['degorgonification','Sabachtan-first-on-object (sequencing rule for adversary analysis)'],
 ['degorgonification','Exegetical historicism'],
]);
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function charityRequested(query){return /\bfull\s+charity\b|\bironman(?:ning)?\b|\bsabachtan[-\s]+first[-\s]+on[-\s]+object\b/i.test(String(query||''));}
function buildCurrentRuleContext(query,{root=path.resolve(__dirname,'../..'),results=[],entries}={}){
 const dependencies=charityRequested(query)?CHARITY:[];
 const selected=results.map(r=>r.doc||r).filter(d=>d.star_file==='ml'&&d.section&& !['citation','corehistory'].includes(d.section));
 if(!dependencies.length&&!selected.length)return null;
 const registry=entries||parseSeedWithAddenda(fs.readFileSync(path.join(root,'polymyth/methodologylist/index.html'),'utf8'));
 const requested=new Map();
 for(const [section,title]of dependencies)requested.set(section+'\0'+title,{section,title,required:true});
 for(const d of selected)requested.set(d.section+'\0'+d.title,{section:d.section,title:d.title,required:true});
 const owners=[...requested.values()].map(spec=>{
  const found=registry.filter(e=>e.s===spec.section&&e.t===spec.title);
  if(found.length!==1)throw Error('Complete rule retrieval requires one current owner '+spec.title);
  const e=found[0];if(!e.b?.trim())throw Error('Complete rule retrieval found an empty owner '+spec.title);
  return {id:e.id||null,section:e.s,title:e.t,body:e.b,current_status:e.xc||'',provenance:e.x||'',canonical_record_sha256:sha(JSON.stringify(e))};
 });
 return {schema:'current-rule-context-v1',query:String(query),source:'polymyth/methodologylist/index.html and registered addenda',explicit_dependencies:dependencies.map(x=>x[1]),authority:'Complete current canonical records. Current status and provenance travel with the body. CORE controls activation and the exact task controls application.',limitations:'Source loading does not prove semantic application, research completeness, or external chat-host invocation.',owners};
}
function renderCurrentRuleContext(c){if(!c)return '';return ['## COMPLETE CURRENT RULE SOURCES','',c.authority,c.limitations,'',...c.owners.flatMap(e=>['### '+e.title,'Canonical record SHA256 '+e.canonical_record_sha256,e.id?'ID '+e.id:'Section '+e.section,'',e.current_status,e.body,e.provenance,''])].join('\n');}
module.exports={CHARITY,charityRequested,buildCurrentRuleContext,renderCurrentRuleContext};

/* BB-RUBRIC-7.1. Numerical rules only. Evidence judgments remain source-linked records. */
(function(root){'use strict';
const EDITION='BB-RUBRIC-7.1';
const ROUTES={"Q1":["INT","PER"],"Q2":["INT","PER","WIS"],"Q3":["PER"],"Q4":["INT","WIS"],"Q5":["INT"],"Q6":["INT","PER"],"M1":["INT","WIS"],"M2":["INT"],"M3":["INT","WIS","EMP"],"M4":["INT","DEX","PER"],"M5":["INT","ING"],"M6":["INT","ING","WIS"],"J1":["INT","WIS"],"J2":["INT","WIS","PER"],"J3":["WIS"],"J4":["WIS","EMP","CHA"],"J5":["INT","WIS","PER","ATT"],"J6":["WIS","RES","EMP"],"D1":["ING"],"D2":["ING","WIS"],"D3":["ING","ATT"],"D4":["STR","DEX","CON","INT","WIS","CHA","PER","RES","ING","EMP","ATT"],"D5":["STR","DEX","CON","INT","WIS","CHA","PER","RES","ING","EMP","ATT"],"D6":["STR","DEX","CON","INT","WIS","CHA","PER","RES","ING","EMP","ATT"],"P1":[],"P2":[],"P3":[],"P4":[],"P5":[],"P6":[],"E1":["CHA","EMP"],"E2":["STR","DEX","CON","INT","WIS","CHA","PER","RES","ING","EMP","ATT"],"E3":["STR","DEX","CON","INT","WIS","CHA","PER","RES","ING","EMP","ATT"],"E4":[],"E5":["CHA","EMP","INT"],"E6":["CHA","EMP"],"C1":["CHA","EMP"],"C2":["CHA","EMP","WIS"],"C3":[],"C4":[],"C5":[],"R1":[],"R2":[],"R3":[],"R4":[],"R5":[],"R6":[]};
function preferences(raw, expected){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Named weight object required');
 const entries=Object.entries(raw).filter(([,v])=>v!==null&&v!==undefined&&v!=='');
 for(const [k,v] of entries)if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid weight: '+k);
 const keys=entries.map(([k])=>k);const complete=expected.every(k=>keys.includes(k))&&keys.every(k=>expected.includes(k));
 if(keys.some(k=>!expected.includes(k)))throw Error('Unresolved label: preserve separately');
 // Scaling before summing also avoids overflow for large, equivalent weights.
 const max=Math.max(0,...entries.map(([,v])=>v));const scaled=entries.map(([k,v])=>[k,max?v/max:0]);const sum=scaled.reduce((s,[,v])=>s+v,0);
 return {raw:JSON.parse(JSON.stringify(raw)),meaning:'relative_preference',status:!keys.length?'absent':!max?'all_zero':complete?'complete':'partial',proportions:max?Object.fromEntries(scaled.map(([k,v])=>[k,v/sum])):null,denominator_scope:keys,unspecified:expected.filter(k=>!keys.includes(k)),affects:'supported focus and route selection; never numerical award'};
}
function form(targets,bands,allowed){
 if(!Array.isArray(targets)||!targets.length||new Set(targets).size!==targets.length||targets.some(x=>!allowed.includes(x)))throw Error('Use distinct current target codes');
 const values=targets.map(x=>bands[x]);
 if(values.some(v=>v===null||v===undefined||v==='NE'||v==='NA'||v===''))throw Error('Complete the review: record 0 with a reason where no relevant evidence is demonstrated');
 if(values.some(v=>!Number.isInteger(v)||v<0||v>4))throw Error('Descriptor bands must be integers 0 to 4');
 return {mean:values.reduce((a,b)=>a+b,0)/values.length,status:'proposed'};
}
function cardRound(value){if(value===null||value===undefined)return null;if(!Number.isFinite(value)||value<0)throw Error('Power must be a nonnegative finite number');return Math.round(value);}
function power(potential,meanBand,modifier=0,contentWeight=.30){
 if(!Number.isFinite(contentWeight)||contentWeight<0||contentWeight>1)throw Error('Content share must be between 0 and 1');
 if(!Number.isFinite(modifier)||modifier<0||modifier>10)throw Error('Feature bonus must be numeric 0 to 10');
 if(potential===null||potential===undefined||potential==='')throw Error('Content review required; record 0 with a reason for no demonstration');
 if(!Number.isFinite(potential)||potential<0||potential>10)throw Error('Potential must be 0 to 10');
 if(potential+modifier<0)throw Error('Modifier cannot make a negative ceiling');
 const base=potential*contentWeight;
 if(meanBand===null||meanBand===undefined||meanBand==='')throw Error('Writing review required; record reviewed credit 0 to 4');
 if(!Number.isFinite(meanBand)||meanBand<0||meanBand>4)throw Error('Form mean must be between 0 and 4');
 const writing=potential*(1-contentWeight)*meanBand/4;
 return {cardCurrent:cardRound(base+writing+modifier),current:base+writing+modifier,maximum:potential+modifier,base,writing,modifier,status:'proposed'};
}
function delta(previous,next){
 for(const k of ['characterId','attribute','scope','edition','contentWeight','targets','demand','support'])if(previous[k]===undefined||next[k]===undefined||JSON.stringify(previous[k])!==JSON.stringify(next[k]))return {value:null,reason:'not_comparable'};
 if(previous.status!=='accepted'||next.status!=='accepted')return {value:null,reason:'review_pending'};
 if(!Number.isFinite(previous.current)||!Number.isFinite(next.current))return {value:null,reason:'missing_rating'};
 if(!next.evidenceId||[...(previous.usedEvidenceIds||[]),previous.evidenceId].includes(next.evidenceId))return {value:0,reason:'no_new_evidence'};
 if(['recalibration','correction'].includes(next.changeType))return {value:null,reason:next.changeType};
 if(!['learning','content_revision'].includes(next.changeType))return {value:null,reason:'change_type_required'};
 return {value:next.current-previous.current,reason:next.changeType};
}
function scoreAbility(record, evidence, allowed){
 if(record.evidence_review_complete!==true)throw Error('Review the supplied work before scoring');
 const byId=new Map(evidence.map(e=>[e.id,e]));
 if(!['source_based_inference','reviewed_no_demonstration','explicit_inability'].includes(record.source_status) || !record.evidence_ids?.length || record.evidence_ids.some(id=>!byId.has(id)) || !record.scope || !record.content_rationale)throw Error('Sourced content, scope and reason required');
 if((record.modifier||0)!==0 && (!record.modifier_name || !record.modifier_scope))throw Error('Named and scoped feature bonus required');
 if(record.source_status==='reviewed_no_demonstration' && (record.potential!==0 || !record.zero_reason))throw Error('No-demonstration requires P 0 and a review reason');
 const rows=record.form_record?.targets;
 if(!rows?.length)throw Error('Selected writing rows must be reviewed');
 for(const r of rows){
  const route=ROUTES[r.code];if(!route || !route.some(x=>x==='ALL'||x==='TARGET'||x===record.attribute))throw Error('Criterion is not eligible for this ability');
  if(!r.evidence_ids?.length || r.evidence_ids.some(id=>!byId.has(id)) || !r.rationale)throw Error('Criterion evidence and reason required');
  if(r.evidence_ids.some(id=>byId.get(id).kind!=='student_text'))throw Error('Writing bands require student-authored text evidence');
 }
 const f=form(rows.map(r=>r.code),Object.fromEntries(rows.map(r=>[r.code,r.rating])),allowed);
 return power(record.potential,f.mean,record.modifier||0,record.content_weight??.30);
}
function compareCriteria(previous,next){
 if(new Set(previous.map(x=>x.code)).size!==previous.length||new Set(next.map(x=>x.code)).size!==next.length)throw Error('Distinct criterion codes required');
 const old=new Map(previous.map(x=>[x.code,x]));
 return next.map(n=>{const p=old.get(n.code);if(!p)return {code:n.code,change:null,status:'new_baseline'};
  for(const k of ['characterId','attribute','demand','support','scope','edition'])if(p[k]===undefined || n[k]===undefined || p[k]!==n[k])return {code:n.code,change:null,status:'not_comparable'};
  if(p.status!=='accepted'||n.status!=='accepted')return {code:n.code,change:null,status:'review_pending'};
  if(['recalibration','correction'].includes(n.changeType))return {code:n.code,change:null,status:n.changeType};
  if(!['learning','content_revision'].includes(n.changeType))return {code:n.code,change:null,status:'change_type_required'};
  if(!Array.isArray(n.evidence_ids)||!n.evidence_ids.some(id=>![...(p.evidence_ids||[]),...(p.usedEvidenceIds||[])].includes(id)))return {code:n.code,change:0,status:'no_new_evidence'};
  if(!Number.isInteger(p.rating)||p.rating<0||p.rating>4||!Number.isInteger(n.rating)||n.rating<0||n.rating>4)return {code:n.code,change:null,status:'pending_evidence'};
  return {code:n.code,change:n.rating-p.rating,status:'comparable'};});
}
const api={EDITION,preferences,form,power,delta,cardRound,scoreAbility,compareCriteria};if(typeof module!=='undefined')module.exports=api;else root.BookwormTabletRules=api;
})(typeof globalThis!=='undefined'?globalThis:this);

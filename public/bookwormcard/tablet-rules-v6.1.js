/* BB-RUBRIC-6.1. Numerical rules only. Evidence judgments remain source-linked records. */
(function(root){'use strict';
const EDITION='BB-RUBRIC-6.1';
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
 if(values.some(v=>v===null||v===undefined||v==='NE'||v==='NA'||v===''))return {mean:null,status:'pending_evidence'};
 if(values.some(v=>!Number.isInteger(v)||v<1||v>4))throw Error('Descriptor bands must be integers 1 to 4');
 return {mean:values.reduce((a,b)=>a+b,0)/values.length,status:'proposed'};
}
function cardRound(value){if(value===null||value===undefined)return null;if(!Number.isFinite(value)||value<0)throw Error('Power must be a nonnegative finite number');return Math.round(value);}
function power(potential,meanBand,modifier=0,contentWeight=.30){
 if(!Number.isFinite(contentWeight)||contentWeight<0||contentWeight>1)throw Error('Content share must be between 0 and 1');
 if(!Number.isFinite(modifier)||modifier<0||modifier>10)throw Error('Feature bonus must be numeric 0 to 10');
 if(potential===null||potential===undefined||potential==='')return {cardCurrent:null,current:null,maximum:null,base:null,writing:null,modifier,status:'open_content'};
 if(!Number.isFinite(potential)||potential<0||potential>10)throw Error('Potential must be 0 to 10');
 if(potential+modifier<0)throw Error('Modifier cannot make a negative ceiling');
 const base=potential*contentWeight;
 if(meanBand===null||meanBand===undefined||meanBand==='')return {cardCurrent:null,current:null,provisionalFloor:base+modifier,maximum:potential+modifier,base,writing:null,modifier,status:'pending_form'};
 if(!Number.isFinite(meanBand)||meanBand<1||meanBand>4)throw Error('Form mean must be between 1 and 4');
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
const api={EDITION,preferences,form,power,delta,cardRound};if(typeof module!=='undefined')module.exports=api;else root.BookwormTabletRules=api;
})(typeof globalThis!=='undefined'?globalThis:this);

/* BB-RUBRIC-5.0: deterministic arithmetic only. Human/AI evidence judgment stays explicit. */
(function(root){'use strict';
const EDITION='BB-RUBRIC-5.0';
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
function technique(targets,evidenceBands,allowedCodes){
 if(targets.length!==2||new Set(targets).size!==2||targets.some(c=>!allowedCodes.includes(c)))throw Error('Two distinct current codes required');
 const values=targets.map(c=>evidenceBands[c]);
 if(values.some(v=>v===null||v===undefined||v==='NE'||v==='NA'))return {candidate:null,status:'needs_evidence_or_target_review',accepted:null};
 if(values.some(v=>!Number.isInteger(v)||v<1||v>4))throw Error('Bands are 1–4; absent evidence is not zero');
 return {candidate:Math.min(...values),status:'proposed_provisional',accepted:null};
}
function comparableDelta(oldRecord,newRecord){
 const keys=['technique','scope','targets','edition','demand','support'];
 if(keys.some(k=>oldRecord[k]===undefined||newRecord[k]===undefined||JSON.stringify(oldRecord[k])!==JSON.stringify(newRecord[k])))return null;
 if(oldRecord.status!=='accepted'||newRecord.status!=='accepted')return null;
 if(![oldRecord.rating,newRecord.rating].every(v=>Number.isInteger(v)&&v>=1&&v<=4))return null;
 return newRecord.rating-oldRecord.rating;
}
const api={EDITION,preferences,technique,comparableDelta};if(typeof module!=='undefined')module.exports=api;else root.BookwormTabletRules=api;
})(typeof globalThis!=='undefined'?globalThis:this);

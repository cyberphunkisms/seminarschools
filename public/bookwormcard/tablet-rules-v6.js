/* BB-RUBRIC-6.0. Numerical rules only. Evidence judgments remain source-linked records. */
(function(root){'use strict';
const EDITION='BB-RUBRIC-6.0';
function form(targets,bands,allowed){
 if(!Array.isArray(targets)||!targets.length||new Set(targets).size!==targets.length||targets.some(x=>!allowed.includes(x)))throw Error('Use distinct current target codes');
 const values=targets.map(x=>bands[x]);
 if(values.some(v=>v===null||v===undefined||v==='NE'||v==='NA'||v===''))return {mean:null,status:'pending_evidence'};
 if(values.some(v=>!Number.isInteger(v)||v<1||v>4))throw Error('Descriptor bands must be integers 1 to 4');
 return {mean:values.reduce((a,b)=>a+b,0)/values.length,status:'proposed'};
}
function power(potential,meanBand,modifier=0,contentWeight=.30){
 if(!Number.isFinite(contentWeight)||contentWeight<0||contentWeight>1)throw Error('Content share must be between 0 and 1');
 if(!Number.isFinite(modifier)||modifier<0||modifier>10)throw Error('Feature bonus must be numeric 0 to 10');
 if(potential===null||potential===undefined||potential==='')return {current:null,maximum:null,base:null,writing:null,modifier,status:'open_content'};
 if(!Number.isFinite(potential)||potential<0||potential>10)throw Error('Potential must be 0 to 10');
 if(potential+modifier<0)throw Error('Modifier cannot make a negative ceiling');
 const base=potential*contentWeight;
 if(meanBand===null||meanBand===undefined||meanBand==='')return {current:null,provisionalFloor:base+modifier,maximum:potential+modifier,base,writing:null,modifier,status:'pending_form'};
 if(!Number.isFinite(meanBand)||meanBand<1||meanBand>4)throw Error('Form mean must be between 1 and 4');
 const writing=potential*(1-contentWeight)*meanBand/4;
 return {current:base+writing+modifier,maximum:potential+modifier,base,writing,modifier,status:'proposed'};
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
const api={EDITION,form,power,delta};if(typeof module!=='undefined')module.exports=api;else root.BookwormTabletRulesV6=api;
})(typeof globalThis!=='undefined'?globalThis:this);

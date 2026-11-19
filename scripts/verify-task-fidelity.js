#!/usr/bin/env node
'use strict';
// Exact curated-pair adjudication, not an arbitrary-language semantic model.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const g=require('./lib/mephistodata-runtime-gate');
const {SCHEMA,CHECKS}=require('./lib/task-fidelity');
const legacy=require('./fixtures/ml-execution-gates/legacy-concept-fixture-host');
const ROOT=path.resolve(__dirname,'..'),sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const fixture=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/fixtures/ml-execution-gates/task-fidelity-cases.json'),'utf8'));
const owners=g.canonicalOwnerRecords(ROOT),copy=v=>JSON.parse(JSON.stringify(v));
const definition=owners.find(e=>e.t==='Mearsheimer test (two conditions)');
const frequency=owners.find(e=>e.t==='Frequency filter (idiomary entry test)');
if(!definition||!frequency||!definition.b.includes('Both conditions must hold simultaneously.'))throw Error('Canonical definition missing');
const results=[];
function check(id,expected,fn){try{fn();results.push({id,expected,actual:'permit',pass:expected==='permit'});}catch(e){results.push({id,expected,actual:e.code||e.message,pass:e.code===expected});}}
function setup(c,{mutateReview,missingReviewer=false}={}){
 const request={ml_active:c.active,current_message:c.message,
   intent_context:{original_goal:c.message,corrections_and_source_limits:c.context},
   source_snapshots:c.active?[{title:definition.t,body:definition.b,sha256:sha(definition.b)},{title:frequency.t,body:frequency.b,sha256:sha(frequency.b)}]:[]};
 const requestSha=sha(JSON.stringify(request)),approved=new Map(),knownWorkScans=new Map();
 const id='curated-task-review.v1',did='curated-task-work-scan.v1';
 const config={...legacy('task-fixture-concept-scope'),taskFidelityVerifierId:id,draftVerifierId:did,
  verifyDraftWorkStatusAttestation(q){
   if(!knownWorkScans.has(q.draft_sha256)||sha(q.draft_bytes)!==q.draft_sha256)return {ok:false};
   return {schema_version:g.DRAFT_SCAN_ATTESTATION_SCHEMA,verifier_id:did,
    plan_integrity_sha256:q.plan_integrity_sha256,draft_sha256:q.draft_sha256,evidence_sha256:q.evidence_sha256,
    complete_scan_verified:true,no_unmapped_work_status_claims:true,
    // These are curated hypothetical answers. The task reviewer separately
    // adjudicates their reading/completion statements against fixture context.
    claim_bindings:q.local_claims.map(x=>({...x,classification:'nonclaim',evidence_verdict:'not-applicable'}))};
  },
  verifyTaskFidelityAttestation(q){
   const row=approved.get(q.draft_sha256+':'+q.evidence_sha256);
   if(q.request_sha256!==requestSha||sha(JSON.stringify(q.request_snapshot))!==requestSha
      ||!row||q.draft_bytes!==row.draft||q.evidence_bytes!==row.evidence)return {ok:false};
   const a={schema_version:SCHEMA,verifier_id:id,
    plan_integrity_sha256:q.plan_integrity_sha256,request_sha256:q.request_sha256,
    draft_sha256:q.draft_sha256,evidence_sha256:q.evidence_sha256,
    complete_final_draft_reviewed:true,result_status:c.result_status,
    checks:Object.fromEntries(CHECKS.map(k=>[k,row.good||k!==c.failed_check])),
    basis:'Curated expected judgment for '+c.id+'. '+c.context+' '+fixture.limits};
   if(mutateReview)mutateReview(a);return a;
  }};
 if(missingReviewer)delete config.verifyTaskFidelityAttestation;
 const gate=g.createRuntimeGate(config),plan=gate.planRequest(request,{owner_records:owners});
 function answer(good){const body=good?c.good:c.bad,draft=(c.active?g.DEFAULT_OPENER+' ':'')+body;
  const evidence={task_answer:body,evidence_status:'user-supplied',data_basis:[c.context],
   mephisto_status:'no-defect',no_defect_basis:body};
  const bytes=JSON.stringify(evidence);knownWorkScans.set(sha(draft),true);
  approved.set(sha(draft)+':'+sha(bytes),{draft,evidence:bytes,good});return {draft,evidence};}
 return {gate,config,request,plan,answer,knownWorkScans};
}
for(const c of fixture.cases){
 check(c.id+'.corrected','permit',()=>{const h=setup(c),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
 check(c.id+'.failure','TASK_FIDELITY_FAILURE',()=>{const h=setup(c),a=h.answer(false);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
}
const c=fixture.cases.find(c=>c.id==='ordinary-exact-task');
check('missing-reviewer','UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c,{missingReviewer:true}),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
for(const field of ['verifier_id','plan_integrity_sha256','request_sha256','draft_sha256','evidence_sha256']){
 check('forged-'+field,'UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c,{mutateReview:a=>a[field]='forged'}),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
}
for(const field of CHECKS){check('missing-check-'+field,'UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c,{mutateReview:a=>delete a.checks[field]}),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});}
check('incomplete-final-review','UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c,{mutateReview:a=>a.complete_final_draft_reviewed=false}),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
check('unknown-review-status','UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c,{mutateReview:a=>a.result_status='guaranteed'}),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
check('changed-draft','UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c),a=h.answer(true);a.draft+=' Changed.';h.knownWorkScans.set(sha(a.draft),true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
check('changed-evidence','UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c),a=h.answer(true);a.evidence.data_basis=['Altered'];h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
check('changed-task-rehashed','UNRESOLVED_TASK_FIDELITY',()=>{const h=setup(c),a=h.answer(true),p=copy(h.plan);p.task_fidelity.request_snapshot.current_message='Different task';p.current_message_sha256=sha('Different task');p.task_fidelity.request_sha256=sha(JSON.stringify(p.task_fidelity.request_snapshot));delete p.integrity_sha256;p.integrity_sha256=sha(JSON.stringify(p));h.gate.assertDeliverable(p,a.draft,a.evidence);});
check('missing-task-plan','MISSING_TASK_FIDELITY_PLAN',()=>{const h=setup(c),a=h.answer(true),p=copy(h.plan);delete p.task_fidelity;delete p.integrity_sha256;p.integrity_sha256=sha(JSON.stringify(p));h.gate.assertDeliverable(p,a.draft,a.evidence);});
check('per-delivery-trust','CALLER_SUPPLIED_TRUST_ROOT',()=>{const h=setup(c),a=h.answer(true);h.gate.assertDeliverable(h.plan,a.draft,a.evidence,{verifyTaskFidelityAttestation:()=>true});});
check('immutable-bootstrap','permit',()=>{const h=setup(c),a=h.answer(true);h.config.verifyTaskFidelityAttestation=()=>({ok:false});h.config.taskFidelityVerifierId='changed';h.gate.assertDeliverable(h.plan,a.draft,a.evidence);});
check('reviewer-without-id','MALFORMED_TRUST_BOOTSTRAP',()=>g.createRuntimeGate({verifyTaskFidelityAttestation:()=>true}));
const report={schema:'task-fidelity-validation.v1.2026-10-15',limits:fixture.limits,
 cases:fixture.cases.length,total:results.length,passed:results.filter(r=>r.pass).length,results};
const out=path.join(ROOT,'scripts/reports/task-fidelity-validation-2026-10-15.json');fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({total:report.total,passed:report.passed,failed:results.filter(r=>!r.pass),limits:report.limits},null,2));
if(report.passed!==report.total)process.exitCode=1;

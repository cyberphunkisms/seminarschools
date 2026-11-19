#!/usr/bin/env node
'use strict';

const fs=require('node:fs');
const path=require('node:path');
const base=path.join(__dirname,'../data/dominusmundi');
const d=JSON.parse(fs.readFileSync(path.join(base,'design-comparison.json'),'utf8'));
const r=JSON.parse(fs.readFileSync(path.join(base,'comparison-results.json'),'utf8'));
const progress=JSON.parse(fs.readFileSync(path.join(base,'component-progress.json'),'utf8'));
const atlas=JSON.parse(fs.readFileSync(path.join(base,'plan-v01.json'),'utf8'));
const rehearsalFile=path.join(base,'rehearsal-2026-11-05.json');
const rehearsal=fs.existsSync(rehearsalFile)?JSON.parse(fs.readFileSync(rehearsalFile,'utf8')):null;
const lines=[];
const line=value=>lines.push(value??'');
function title(value){line();line(value);line();}
function steps(values){values.forEach((value,i)=>line(`${i+1}. ${value}`));line();}
function procedure(name,value){title(name);line(value.status||'Experimental procedure');if(value.use)line(value.use);steps(value.steps);if(value.limit)line(value.limit);if(value.limits)line(value.limits);}
function refs(values){if(values?.length)line('Source references '+values.join(', '));}

line('Dominium Mundi');
line('Experimental procedure comparison and component progress');
line(progress.revision?.slice(0,10)||rehearsal?.date||'2026-11-04');
title('Current development progress');
line('Three draft approaches now have comparable procedures and 32 worked fictional cases. Six connected intervals replay the same supplied judgments across the three approaches. All resource accounts reconcile and the snapshots resume without losing pending records.');
line(rehearsal?'A separate bounded fresh-context rehearsal now has four retained task responses across two contexts. Human play, general AI reliability and final model selection remain open. The historical opening supplies a sourced setting with explicitly invented starting values.':'This comparison establishes no winning approach. Human play and a fresh independent AI rehearsal remain outstanding. The historical opening supplies a sourced setting with explicitly invented starting values.');
title('Component order and current status');
for(const item of progress.components){line(`${item.number}. ${item.title}`);line(item.status);line(item.result);line();}
if(progress.pretest_optimization){
  const optimization=progress.pretest_optimization;
  title('Pretest workflow improvements');
  for(const item of optimization.items){line(item.id+' '+item.status.replaceAll('_',' '));line(item.change);if(item.finding)line(item.finding);line();}
  line('Targeted checks '+optimization.checks);line('Targeted verification groups '+optimization.targeted_verification_groups_passed);
  line(optimization.benchmark.result);line(optimization.benchmark.limits);steps(optimization.limits);
  line(optimization.conversation_retrieval.scope);line('Complete account conversation coverage remains unverified.');
}
if(atlas.current_subset_review){
  title('Atlas obligations and the first trial');line(atlas.current_subset_review.scope);
  for(const item of atlas.current_subset_review.phases){
    title(item.phase_id+' '+item.label);line(item.verified_or_specified_subset);line(item.remaining_full_scope);line(item.first_trial_relevance);
    line('Evidence '+item.evidence_paths.join(', '));
  }
}

title('Provisional synthesis');line(d.recommendation.proposal);line(d.recommendation.reason);line(d.recommendation.limits);
line('Retained in the drafts');steps(d.recommendation.retained);
line('Revised in the drafts');steps(d.recommendation.revised);
line('Discarded as defaults in the drafts');steps(d.recommendation.discarded_as_default);

title('Shared procedure');
d.common_procedure.forEach((item,i)=>{line(`${i+1}. ${item.instruction}`);line(item.reason);line();});
title('A sovereign order');
line(d.sovereign_order_template.example.player_wording);
line(d.sovereign_order_template.example.delegation);
line(d.sovereign_order_template.example.escalation);
line(d.sovereign_order_template.limit);
for(const model of d.candidate_approaches){
  title(model.name);line('Unselected proposal');refs(model.source_refs);steps(model.procedure);
  line('Strongest case');line(model.strongest_case);line('Strongest objection');line(model.strongest_objection);
  line('Failure test');line(model.failure_test);line('Choice made available to players');line(model.distinguishing_choice);
}
title('Institutional description used in the comparison');steps(d.institution_record.fields);line(d.institution_record.comparison_rule);
title('Four contrasting institutional situations');
for(const item of d.institutional_variants){line(JSON.stringify(item,null,2));line();}

title('Shared fictional opening');
line('River starts with 100 tonnes of grain and 20 coins. Hill starts with 60 tonnes and 10 coins. Seed receives 30 tonnes, relief has priority for 50 and the army requests 50. The initial store therefore has a 30 tonne military shortfall under the supplied priorities.');
line('Seven-day decisions and the work capacities are fixture assumptions. This mixed-capability setting represents no historical date or universal development sequence.');
line(d.shared_opening.measurement_limits);
title('Paper replay findings');steps(r.findings);
for(const run of r.runs){
  title(d.candidate_approaches.find(x=>x.id===run.model).name+' paper replay');
  for(const turn of run.turns){
    line(`Interval ending on day ${turn.end_day}`);line(turn.model_reasoning);
    for(const row of turn.conservation)line(`${row.commodity} opening ${row.opening}, produced ${row.produced}, consumed or lost ${row.consumed_or_lost}, remaining ${row.remaining}, balanced ${row.balanced}`);
    line(`Repair work remaining ${turn.continuing_work.remaining_person_days} person-days under the supplied progress assumptions`);
    line(`Save and resume retained the same snapshot ${turn.save_resume_equal}`);line();
  }
  line('Reference trace');for(const row of run.trace)line(`Day ${row.day} ${row.event}`);
  steps(run.limitations);
}

title('32 worked fictional cases');
line('Each judgment is an authored proposal for comparison. A real campaign requires its referee authority. The cases are reviewed examples. The six-interval replay exercises a subset and does not execute all social and political cases.');
for(const item of d.cases){
  title(item.id+' '+item.title);line(item.setup);line('Policy orders');steps(item.orders);
  line('Proposed reference judgment');line(item.reference_judgment);
  for(const model of d.candidate_approaches){line(model.name);line(item.comparison[model.id]);}
  line('Conditions to preserve');steps(item.invariants);
}

title('Uncertainty conventions');line('These are alternatives to agree at setup. The batch adopts no universal chance table.');
for(const item of d.uncertainty_procedures)procedure(item.id.replaceAll('_',' '),item);
procedure('NPC decisions',d.npc_decision_procedure);
for(const item of d.npc_profiles){title('NPC profile');line(JSON.stringify(item,null,2));}
procedure('Private information and correction',d.information_correction_procedure);
procedure('Continuing play',d.continuity_procedure);
for(const item of d.cadence_cases){title('Cadence example');line(JSON.stringify(item,null,2));}
procedure('Human comparison trial prepared for later use',d.human_comparison_protocol);
line(d.human_comparison_protocol.participants);line(d.human_comparison_protocol.independent_ai);

if(rehearsal){
  title('Fresh context rehearsal on '+rehearsal.date);
  line(rehearsal.summary);
  line('Three referee responses cover joint allocation, conditional negotiation and resume. A separate restricted NPC response covers a stale rumour and conditional inquiry. The full input text and unedited responses are retained with hashes in data/dominusmundi/rehearsal-2026-11-05.json.');
  line('The parent assistant assessed the preregistered criteria. Each observation applies only to the exercised case.');
  for(const item of rehearsal.assessment){line(item.criterion+' '+item.status);line(item.observation);line('Evidence '+item.response+' '+item.pointer);line();}
  for(const item of rehearsal.findings){title(item.id+' '+item.category.replaceAll('_',' '));line(item.finding);line(item.consequence);line(item.boundary);line('Current followup status '+item.status.replaceAll('_',' '));}
  line('Validation limits');steps(rehearsal.limits);
}
if(d.common_procedure_implementation){
  const implementation=d.common_procedure_implementation;
  title('Common workflow implemented after the rehearsal');
  line('The two handoff findings above now have checked common procedures. The retained rehearsal text records the earlier input and response evidence.');
  steps(implementation.completed);
  line('The implementation has '+implementation.new_verification_groups+' targeted verification groups in '+implementation.checks+'.');
  steps(implementation.limits);
}
title('Ouroborosanalyses academic residue');
line(d.ouroborosanalyses.scope);
for(const item of d.ouroborosanalyses.academic_residue){title(item.id+' '+item.classification);line(item.question);line(item.explanation);}
title('Ouroborosanalyses TLDRLAYMAN residue');
for(const item of d.ouroborosanalyses.tldr_layman_residue){title(item.id+' '+item.classification);line(item.question);line(item.explanation);}

title('Bounded historical opening');
const h=d.historical_opening;line(h.title);line(h.date.value);line(h.date.status);line(h.date.uncertainty);
for(const claim of h.historical_claims){line(claim.status);line(claim.claim);refs(claim.source_refs);line();}
line('Declared play defaults');line(JSON.stringify(h.play_defaults,null,2));
line('Institutional play interpretations');for(const item of h.institution_variants){line(item.description);line(item.status);}
line('Initial decisions');steps(h.initial_decisions);steps(h.forbidden_shortcuts);line(h.calibration_limits);
const calibration=h.provenance.calibration;
if(calibration){
  title('Historical source calibration');line(calibration.scope);
  for(const item of calibration.evidence){
    title(item.id+' '+item.status.replaceAll('_',' '));refs(item.source_refs);line(item.location);
    if(item.finding)line(item.finding);
    if(item.height_to_diameter_ratios){
      line('Capacity columns in litres correspond to height to diameter ratios '+item.height_to_diameter_ratios.join(', ')+'.');
      line('Published mean capacities '+item.published_mean_capacity_litres.join(', ')+' litres.');
      for(const example of item.examples)line('Building '+example.building+' has '+(example.built_bin_count===null?'unknown':example.built_bin_count)+' built bins and '+(example.capacity_litres===null?'unmeasured capacity':example.capacity_litres.join(', ')+' litres by column')+'.');
    }
    if(item.interpretation)line(item.interpretation);
    if(item.source_version)line(item.source_version);
    line(item.applicability);if(item.conversion)line(item.conversion);
  }
  title('Historical parameter status');
  for(const item of calibration.parameters){
    line(item.id+' '+item.name);line(item.status.replaceAll('_',' '));
    line('Value '+(item.value===null?'unknown':JSON.stringify(item.value))+(item.unit?' '+item.unit:''));
    line(item.limit);refs(item.source_refs);line();
  }
  title('Source chronology');
  for(const item of calibration.chronology.site_range_by_source)line(item.source_ref+' '+item.east_mound.join(' to ')+' BCE. '+item.scope+'.');
  line(calibration.chronology.use);
  title('Referee use of the historical evidence');steps(calibration.referee_boundaries);
  line(calibration.outstanding);line(calibration.migration);
  line('Preserved predecessor '+calibration.predecessor.path);
}

title('Using the bounded software additions');
line('The trusted referee can prepare arbitrary intentions for review without applying a world effect. The review identifies declared competing resources, dependencies, control, future timing and fields that require a ruling.');
line('Before starting, send mode check_setup, audience referee and setup to scripts/prepare-dm-review.js. The result lists missing choices together, uses the current rules edition and preserves declared historical unknowns. A complete field check still requires the referee to confirm the play agreement and any necessary numerical assumptions.');
line('Create a JSON request containing campaign_id, snapshot and review. Review needs audience referee, expected_day, expected_turn_count, end_day, one candidate model and orders. Each order needs id, player, actor, intent and earliest_day. The proposed method may remain explicitly unknown. The referee checks standing instructions and asks for a material detail when required. Resources may identify inventory and quantity or explicitly unknown quantity. Optional dependencies and intended audiences remain proposals.');
line('node scripts/prepare-dm-review.js input.json');
line('Review output now includes the exact baseline and full referee snapshot. Carry the snapshot_sha256 fingerprint into a guarded review or structured turn to detect changes at the same clock. Declare already recorded shipment identifiers so the handoff can check the saved movement boundary.');
line('Use prepare_drafts to stage note claims, audiences and known or unresolved timing. Use accept_drafts with the current snapshot, prepared batch and explicit referee decisions. Accepting a conditional note requires confirmation and numeric dates. Rejected and deferred notes remain in referee history. The complete fields are described in DM* under Preparing reviews and accepting report drafts.');
line('For delivered reports use mode delivered_reports with selection containing player, role_kind and role_target. The result includes only delivered permitted plain-text report fields. It does not expose actual inventory or other report recipients.');
line('The preview supplies no ruling or remote authentication. The human referee must still check a note for an accidental disclosure. The existing structured turn runner retains its supported dispatch and authorized withdrawal operations.');
line('Run the checks and regenerate the reference replay');
line('node scripts/verify-dominus-mundi.js');line('node scripts/verify-dm-comparison.js');
line('node scripts/verify-dm-report-contract.js');
line('node scripts/verify-dm-historical-opening.js');
line('node scripts/verify-dm-pretest-optimizations.js');
line('node scripts/replay-dm-comparison.js');line('node scripts/render-dm-comparison.js');
line('The historical-households-opening.json file initializes a sourced frame with bounded evidence calibration. The rehearsal-handoff.json file links the fresh-context exercise to its retained responses. Historical numerical rates and general model performance remain unvalidated.');

title('Sources and scope');
for(const item of d.sources){line(item.id+' '+item.title);line(item.url);if(item.full_text_url)line(item.full_text_url);if(item.related_url)line(item.related_url);line(item.access);line(item.finding);line(item.limit);line();}
const target=path.join(__dirname,'../dominusmundi/design-comparison.txt');
fs.writeFileSync(target,lines.join('\n').trim()+'\n');
console.log('Rendered '+path.relative(path.join(__dirname,'..'),target));

'use strict';

// Universal delivery contract. The bootstrap reviewer owns semantic judgment.
// Hashes bind a judgment to a task and answer; they cannot make it truthful.
const SCHEMA = 'task-fidelity-review.v1.2026-10-15';
const CHECKS = Object.freeze([
  'exact_requested_act', 'target_scope_and_unit', 'definitions_and_all_criteria',
  'evidence_supports_labels_counts_and_status', 'no_adjacent_result_substitution',
  'source_access_and_depth', 'corrections_and_original_goal', 'authority_and_output',
]);

function createTaskFidelityControls({reject, sha256, deepFreeze}) {
  const copy = value => JSON.parse(JSON.stringify(value));
  function freezeTask(request) {
    let snapshot;
    try { snapshot = copy(request); }
    catch { reject('MALFORMED_REQUEST', 'The task must be serializable.'); }
    return deepFreeze({schema_version: SCHEMA, request_snapshot: snapshot,
      request_sha256: sha256(JSON.stringify(snapshot))});
  }
  function review(plan, draft, evidence, trust) {
    const task = plan.task_fidelity;
    if (!task || !task.request_snapshot || typeof task.request_snapshot !== 'object'
        || typeof task.request_snapshot.current_message !== 'string' || task.schema_version !== SCHEMA
        || task.request_sha256 !== sha256(JSON.stringify(task.request_snapshot))
        || sha256(task.request_snapshot.current_message) !== plan.current_message_sha256) {
      reject('MISSING_TASK_FIDELITY_PLAN', 'Delivery requires the exact task frozen before generation.');
    }
    if (!trust || typeof trust.verifyTaskFidelityAttestation !== 'function') {
      reject('UNRESOLVED_TASK_FIDELITY', 'Every response requires the bootstrap task-fidelity reviewer.');
    }
    const query = deepFreeze({schema_version: SCHEMA,
      plan_integrity_sha256: plan.integrity_sha256,
      request_sha256: task.request_sha256, request_snapshot: copy(task.request_snapshot),
      draft_sha256: sha256(draft), draft_bytes: draft,
      evidence_sha256: sha256(JSON.stringify(evidence)), evidence_bytes: JSON.stringify(evidence),
      required_checks: [...CHECKS]});
    let answer;
    try { answer = trust.verifyTaskFidelityAttestation(query); }
    catch { reject('UNRESOLVED_TASK_FIDELITY', 'The task-fidelity reviewer failed closed.'); }
    if (!answer || answer.schema_version !== SCHEMA
        || answer.verifier_id !== trust.taskFidelityVerifierId
        || ['plan_integrity_sha256', 'request_sha256', 'draft_sha256', 'evidence_sha256'].some(k => answer[k] !== query[k])
        || answer.complete_final_draft_reviewed !== true
        || !['answered', 'partial', 'blocked', 'no-findings'].includes(answer.result_status)
        || typeof answer.basis !== 'string' || !answer.basis.trim()
        || !answer.checks || Object.keys(answer.checks).length !== CHECKS.length
        || CHECKS.some(k => typeof answer.checks[k] !== 'boolean')) {
      reject('UNRESOLVED_TASK_FIDELITY', 'Task review must bind the exact task, complete answer, evidence and every required check.');
    }
    const failed = CHECKS.filter(k => !answer.checks[k]);
    if (failed.length) reject('TASK_FIDELITY_FAILURE', 'Repair the actual answer before delivery: ' + failed.join(', '));
    return deepFreeze({schema_version: SCHEMA, request_sha256: task.request_sha256,
      draft_sha256: query.draft_sha256, result_status: answer.result_status,
      verifier_id: answer.verifier_id});
  }
  return {freezeTask, review};
}
module.exports = {SCHEMA, CHECKS, createTaskFidelityControls};

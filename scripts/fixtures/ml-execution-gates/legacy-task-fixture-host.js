'use strict';

// Fixture-only adapter for existing register, concept and work-status suites.
// Those suites do not adjudicate task fidelity. Their scoped adapter supplies
// no semantic coverage; verify-task-fidelity.js owns the new controlled cases.
const {SCHEMA, CHECKS} = require('../../lib/task-fidelity');
module.exports = function legacyTaskFixtureHost(id) {
  return {taskFidelityVerifierId: id,
    verifyTaskFidelityAttestation(q) {
      return {schema_version: SCHEMA, verifier_id: id,
        plan_integrity_sha256: q.plan_integrity_sha256, request_sha256: q.request_sha256,
        draft_sha256: q.draft_sha256, evidence_sha256: q.evidence_sha256,
        complete_final_draft_reviewed: true, result_status: 'answered',
        checks: Object.fromEntries(CHECKS.map(k => [k, true])),
        basis: 'Legacy fixture scope only. Task semantics are tested in the dedicated curated-pair suite.'};
    }};
};

"use strict";

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

module.exports = function verifyReviewedIds(root, batch, consolidated, publicEvents) {
  const readJson = relative => JSON.parse(fs.readFileSync(path.join(root,relative),'utf8'));
  // The manual import is historical. A reviewed identity change must survive
  // in both current datasets as an alias of its documented successor.
  const reviewedMigrations = new Map();
  for (const file of fs.readdirSync(path.join(root, 'data')).sort()) {
    if (!/^polymythcal-reviewed-corrections-\d{4}-\d{2}-\d{2}\.json$/.test(file)) continue;
    const ledger = readJson('data/' + file);
    for (const [oldId, newId] of Object.entries(ledger.identity_migrations)) {
      assert(ledger.pre_correction_records?.[oldId]?.id === oldId, oldId + ': missing original record');
      assert(typeof newId === 'string' && newId && oldId !== newId && !reviewedMigrations.has(oldId), oldId + ': invalid migration');
      reviewedMigrations.set(oldId, newId);
    }
  }
  for (const [label, rows] of [['consolidated', consolidated], ['public', publicEvents]]) {
    const entries = new Map(rows.map(row => [row.id || row.identity_key, row]));
    assert(entries.size === rows.length, label + ': duplicate IDs');
    for (const {id} of batch) {
      const successor = reviewedMigrations.get(id);
      const current = entries.get(successor || id);
      assert(current, id + ': missing from ' + label);
      if (successor) {
        assert(!entries.has(id), id + ': retired identity still present in ' + label);
        assert(Array.isArray(current.legacy_ids) && current.legacy_ids.includes(id), id + ': missing reviewed alias in ' + label);
      }
    }
  }
};

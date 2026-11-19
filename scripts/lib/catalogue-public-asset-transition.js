'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {isGeneratedDependencyDirectory} = require('../repository-walk-policy');

const schema = 'seminar-schools-catalogue-public-asset-transition-v1';
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const baseline = Object.freeze({
  library_version: 84,
  archive_sha256: 'e1e1dd09a31f151dba9fda8c622daeb5b0fca77cfe230ced3ee0e4b5fa473259',
  manifest_sha256: '5264306ddc6c9f02789ff2dab41ee017658298d916245a2ebdff41d7bbb8ec09',
  tree_sha256: '64745632d461b4d517d1d111ba8c81590b645c64c98c5adec5273fe76cbebbaa',
  files: 10241,
  bytes: 301298444,
});
const budgetHashes = Object.freeze({
  'scripts/reports/asset-weight-budget.json': '9e1fd31b6f66ac20d3a0bc19cbb1ed7f06d9829ab38b2d4bb84149a830b11f96',
  'scripts/reports/page-size-budget.json': '8b64cc45ec6fdfb629392feb623564901fc2cbb609ee7ce023dbcd397eed8560',
});
const retiredOrPrivateAssets = new Set(['js/polymythcal-revamp.js', 'polymythseminars/events.json']);

function publishedRows(root) {
  const directory = path.join(root, 'public');
  const rows = [];
  function walk(current) {
    for (const entry of fs.readdirSync(current, {withFileTypes: true})) {
      const file = path.join(current, entry.name);
      if (entry.isDirectory() && !isGeneratedDependencyDirectory(entry.name)) walk(file);
      else if (entry.isFile()) {
        const raw = fs.readFileSync(file);
        rows.push({path: path.relative(directory, file).split(path.sep).join('/'), bytes: raw.length, sha256: sha256(raw)});
      }
    }
  }
  if (fs.existsSync(directory)) walk(directory);
  return rows;
}

function summarize(rows) {
  const ordered = [...rows].sort((a, b) => a.path.localeCompare(b.path));
  return {
    files: ordered.length,
    bytes: ordered.reduce((total, row) => total + row.bytes, 0),
    tree_sha256: sha256(ordered.map(row => `${row.path}\0${row.bytes}\0${row.sha256}\n`).join('')),
  };
}

function verifyBaseline(rows) {
  assert.deepEqual(summarize(rows), {
    files: baseline.files,
    bytes: baseline.bytes,
    tree_sha256: baseline.tree_sha256,
  }, 'Public asset predecessor differs from verified v84');
}

function assertSafePath(relative) {
  assert(typeof relative === 'string' && relative && !/[\\\u0000]/.test(relative));
  assert(relative.split('/').every(part => part && part !== '.' && part !== '..'), `Unsafe public asset path ${relative}`);
}

function unchangedBudget(root) {
  for (const [relative, expected] of Object.entries(budgetHashes)) {
    assert.equal(sha256(fs.readFileSync(path.join(root, relative))), expected, `Original budget changed: ${relative}`);
  }
  return JSON.parse(fs.readFileSync(path.join(root, 'scripts/reports/asset-weight-budget.json'), 'utf8'));
}

function ceilingFor(budget, relative) {
  const known = !retiredOrPrivateAssets.has(relative) && budget.knownLargeAssets.find(row => row.path === relative);
  if (known) return known.ceilingBytes;
  const extension = path.extname(relative).toLowerCase();
  // The HTML ceiling is evaluated independently by the original page gate.
  return extension === '.html' ? null : budget.limitsByExtension[extension] ?? budget.defaultFileLimitBytes;
}

function sourceEvidence(root, row) {
  if (row.path === 'site-release.json') {
    const producer = 'scripts/build-public-deploy.js';
    return {producer, sha256: sha256(fs.readFileSync(path.join(root, producer)))};
  }
  const source = path.join(root, row.path);
  assert(fs.lstatSync(source).isFile(), `Changed public asset has no regular source: ${row.path}`);
  const bytes = fs.readFileSync(source);
  assert.equal(bytes.length, row.bytes, `Changed public asset has different source size: ${row.path}`);
  assert.equal(sha256(bytes), row.sha256, `Changed public asset differs from source: ${row.path}`);
  return {path: row.path, sha256: row.sha256};
}

function candidateChanges(predecessorManifest, currentRows) {
  assert.equal(sha256(predecessorManifest), baseline.manifest_sha256, 'Expected the original verified v84 manifest');
  const before = JSON.parse(predecessorManifest).files.filter(row => row.path.startsWith('public/'))
    .map(row => ({path: row.path.slice('public/'.length), bytes: row.bytes, sha256: row.sha256}));
  verifyBaseline(before);
  const prior = new Map(before.map(row => [row.path, row]));
  const current = new Map(currentRows.map(row => [row.path, row]));
  const removed = before.filter(row => !current.has(row.path)).map(row => row.path);
  assert(!removed.length, `Public asset paths removed: ${removed.join(', ')}`);
  return currentRows.filter(row => prior.get(row.path)?.sha256 !== row.sha256)
    .map(row => ({path: row.path, before: prior.get(row.path) ?? null, after: row}))
    .sort((a, b) => a.path.localeCompare(b.path));
}

function createTransition(root, currentRows, changes, approval) {
  const budget = unchangedBudget(root);
  assert(Array.isArray(approval.paths) && Array.isArray(approval.oversized_paths));
  const approved = new Set(approval.paths);
  const oversized = new Set(approval.oversized_paths);
  assert.equal(approved.size, approval.paths.length, 'Duplicate approved path');
  assert.equal(oversized.size, approval.oversized_paths.length, 'Duplicate approved size outlier');
  for (const relative of approved) assertSafePath(relative);
  const unknown = changes.filter(row => !approved.has(row.path)).map(row => row.path);
  assert(!unknown.length, `Unapproved public changes: ${unknown.join(', ')}`);
  assert.equal(changes.length, approved.size, 'Approved list contains unchanged public assets');
  const expectedOversized = [];
  const entries = changes.map(change => {
    const originalCeiling = ceilingFor(budget, change.path);
    const exceedsCeiling = originalCeiling !== null && change.after.bytes > originalCeiling;
    if (exceedsCeiling) {
      assert(oversized.has(change.path), `No explicit size approval for ${change.path}`);
      expectedOversized.push(change.path);
    }
    return {...change, original_ceiling_bytes: originalCeiling, oversized_change_approved: exceedsCeiling, source: sourceEvidence(root, change.after)};
  });
  assert.deepEqual([...oversized].sort(), expectedOversized.sort(), 'Approved size outliers differ from actual changed outliers');
  const sourcePins = [
    ...Object.entries(approval.exact_pdf_sha256 ?? {}).map(([path, sha256]) => ({path, sha256})),
    ...(approval.unchanged_calendar_and_dm_inputs ?? []),
    ...(approval.reviewed_changed_source_pins ?? []),
  ];
  const receipt = {
    schema, baseline, unchanged_budget_sha256: budgetHashes,
    after: summarize(currentRows), changes: entries, reviewed_source_pins: sourcePins,
  };
  verifyTransition(root, receipt, currentRows);
  return receipt;
}

function verifyTransition(root, receipt, currentRows) {
  const budget = unchangedBudget(root);
  assert.equal(receipt.schema, schema);
  assert.deepEqual(receipt.baseline, baseline);
  assert.deepEqual(receipt.unchanged_budget_sha256, budgetHashes);
  assert.deepEqual(receipt.after, summarize(currentRows), 'Final public assets differ from the reviewed transition');
  for (const row of receipt.reviewed_source_pins) {
    assertSafePath(row.path);
    assert.equal(sha256(fs.readFileSync(path.join(root, row.path))), row.sha256, `Reviewed source changed: ${row.path}`);
  }
  const current = new Map(currentRows.map(row => [row.path, row]));
  const predecessor = new Map(current);
  const changed = new Set();
  for (const entry of receipt.changes) {
    assertSafePath(entry.path);
    assert(!changed.has(entry.path), `Duplicate public asset change ${entry.path}`);
    changed.add(entry.path);
    assert(current.has(entry.path), `Changed public asset missing ${entry.path}`);
    assert.deepEqual(entry.after, current.get(entry.path), `Changed public asset drift ${entry.path}`);
    assert.deepEqual(entry.source, sourceEvidence(root, entry.after), `Changed public asset source drift ${entry.path}`);
    const limit = ceilingFor(budget, entry.path);
    assert.equal(entry.original_ceiling_bytes, limit);
    assert.equal(entry.oversized_change_approved, limit !== null && entry.after.bytes > limit);
    if (entry.before === null) predecessor.delete(entry.path);
    else {
      assert.equal(entry.before.path, entry.path);
      assert.notDeepEqual(entry.before, entry.after);
      predecessor.set(entry.path, entry.before);
    }
  }
  verifyBaseline(predecessor.values());
  return {
    after: receipt.after,
    exactAsset: (relative, size) => current.has(relative) && current.get(relative).bytes === size,
  };
}

function readTransition(root, release, currentRows) {
  const update = release.website_catalogue_v84_update;
  if (!update?.public_asset_transition_path && !update?.public_asset_transition_sha256) return null;
  const relative = update.public_asset_transition_path;
  assertSafePath(relative);
  assert(relative.startsWith('UPDATE_SOURCES/'), 'Asset transition receipt must stay in private source records');
  const raw = fs.readFileSync(path.join(root, relative));
  assert.equal(sha256(raw), update.public_asset_transition_sha256, 'Asset transition is not bound to the release manifest');
  return verifyTransition(root, JSON.parse(raw), currentRows);
}

module.exports = {baseline, retiredOrPrivateAssets, publishedRows, summarize, candidateChanges, createTransition, verifyTransition, readTransition};

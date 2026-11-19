#!/usr/bin/env node
'use strict';

// Run after all public build writers finish. Inspection never records approval.
// Usage: node scripts/record-catalogue-public-asset-transition.js BASELINE_MANIFEST
//        node scripts/record-catalogue-public-asset-transition.js BASELINE_MANIFEST APPROVAL_JSON RECEIPT_PATH
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {publishedRows, candidateChanges, createTransition, summarize} = require('./lib/catalogue-public-asset-transition');

const root = path.resolve(__dirname, '..');
const [manifest, approvalFile, outputPath, ...rest] = process.argv.slice(2);
assert(manifest && !rest.length && Boolean(approvalFile) === Boolean(outputPath), 'Supply the v84 manifest and optionally both the approval JSON and private receipt path');
const current = publishedRows(root);
const changes = candidateChanges(fs.readFileSync(manifest), current);
if (!approvalFile) {
  console.log(JSON.stringify({after: summarize(current), changes}, null, 2));
} else {
  const destination = path.resolve(root, outputPath);
  assert(destination.startsWith(path.join(root, 'UPDATE_SOURCES') + path.sep), 'Receipt output must stay in private source records');
  const approval = JSON.parse(fs.readFileSync(approvalFile));
  const receipt = createTransition(root, current, changes, approval);
  const raw = `${JSON.stringify(receipt, null, 2)}\n`;
  fs.mkdirSync(path.dirname(destination), {recursive: true});
  fs.writeFileSync(destination, raw);
  console.log(JSON.stringify({
    public_asset_transition_path: path.relative(root, destination).split(path.sep).join('/'),
    public_asset_transition_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    public_asset_count: receipt.after.files,
    public_asset_bytes: receipt.after.bytes,
    changed_paths: changes.length,
  }, null, 2));
}

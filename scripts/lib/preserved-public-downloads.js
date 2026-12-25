'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function loadPreservedDownloads(root) {
  const contract = JSON.parse(fs.readFileSync(path.join(root, 'data/futureproofing/preserved-public-downloads.json'), 'utf8'));
  if (contract.schema !== 'seminarschools-preserved-public-downloads-v1') throw Error('Invalid public download preservation contract');
  const records = new Map();
  for (const row of contract.files) {
    for (const name of [row.path, row.source]) {
      if (!name || name.startsWith('/') || name.includes('\\') || name.includes(':') || name.split('/').some(p => !p || p === '.' || p === '..')) throw Error('Unsafe preserved download path');
    }
    if (records.has(row.path)) throw Error('Duplicate preserved download');
    const bytes = fs.readFileSync(path.join(root, row.source));
    if (bytes.length !== row.bytes || sha(bytes) !== row.sha256) throw Error('Preserved publication bytes changed: ' + row.path);
    records.set(row.path, row);
  }
  return records;
}
function verifyPreservedDownloads(root, publicRoot, records = loadPreservedDownloads(root)) {
  const failures = [];
  for (const row of records.values()) {
    const target = path.join(publicRoot, row.path);
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) failures.push('Missing original public download: ' + row.path);
    else { const b = fs.readFileSync(target); if (b.length !== row.bytes || sha(b) !== row.sha256) failures.push('Original public download bytes changed: ' + row.path); }
  }
  for (const file of [path.join(root, '_redirects'), path.join(publicRoot, '_redirects')]) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const [from, , status] = line.trim().split(/\s+/);
      if (from && records.has(from.replace(/^\//, '')) && /!$/.test(status || '')) failures.push('Forced redirect shadows an original download: ' + from);
    }
  }
  return failures;
}
// The prebuilt predecessor verifier intentionally retains the historical
// contract before the later withdrawal stage. Final public verifiers must
// instead use the latest exact-byte withdrawal ledger.
function loadActivePreservedDownloads(root) {
  const {loadWithdrawnPublicRoutes, activePreservedDownloads} = require('./withdrawn-public-routes.cjs');
  return activePreservedDownloads(loadPreservedDownloads(root), loadWithdrawnPublicRoutes(root));
}
function verifyActivePreservedDownloads(root, publicRoot) {
  const {loadWithdrawnPublicRoutes} = require('./withdrawn-public-routes.cjs');
  const failures = verifyPreservedDownloads(root, publicRoot, loadActivePreservedDownloads(root));
  for (const {route} of loadWithdrawnPublicRoutes(root).values()) {
    if (fs.existsSync(path.join(publicRoot,route))) failures.push('Withdrawn answer route remains published: ' + route);
  }
  return failures;
}
module.exports = {loadPreservedDownloads, loadActivePreservedDownloads, verifyPreservedDownloads, verifyActivePreservedDownloads};

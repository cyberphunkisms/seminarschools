'use strict';
// A reviewed withdrawal supersedes a formerly public source file. The source
// remains editable, but no builder or historical preserved-download rule may
// put it back into a public projection.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
function loadWithdrawnPublicRoutes(root) {
  const rows = JSON.parse(fs.readFileSync(path.join(root,'release/december/withdraw.json'),'utf8'));
  assert(rows && typeof rows === 'object' && !Array.isArray(rows), 'Invalid public withdrawal ledger');
  const routes = new Map();
  for (const [name, digest] of Object.entries(rows)) {
    assert(name.startsWith('public/') && !/[\\:*?"<>|\x00-\x1f]/.test(name)
      && name.split('/').every(part => part && part !== '.' && part !== '..' && !/[ .]$/.test(part)),
      'Unsafe reviewed withdrawal path: ' + name);
    assert(/^[a-f0-9]{64}$/.test(digest), 'Invalid withdrawal proof: ' + name);
    const route = name.slice(7), key = route.toLowerCase();
    assert(!routes.has(key), 'Duplicate reviewed withdrawal: ' + route);
    routes.set(key, {route,digest});
  }
  assert(routes.size > 0, 'Missing reviewed withdrawals');
  return routes;
}
function activePreservedDownloads(records, withdrawals) {
  const active = new Map();
  for (const [name, row] of records) {
    const withdrawal = withdrawals.get(name.toLowerCase());
    if (withdrawal) {
      // A later exact-byte withdrawal supersedes the former public
      // preservation instruction. Never infer authority from a similar name.
      assert.equal(withdrawal.digest, row.sha256, 'Preserved withdrawal has different bytes: ' + name);
    } else active.set(name,row);
  }
  return active;
}
module.exports = {loadWithdrawnPublicRoutes, activePreservedDownloads};

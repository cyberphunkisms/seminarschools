'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

// Both copies must match the accepted release exactly. The original ceiling
// still applies to subsequent revisions and to every other page.
function makeExactPageCheck(version, receiptSha256) {
  const receiptPath = path.join(root, `data/futureproofing/preserved-${version}-page-sizes.json`);
  const receiptBytes = fs.readFileSync(receiptPath);
  if (sha256(receiptBytes) !== receiptSha256) {
    throw new Error(`Preserved ${version} page size receipt changed`);
  }
  const receipt = JSON.parse(receiptBytes);
  const pages = new Map(receipt.pages.map(page => [page.path, page]));

  return function exactPreservedPage(relative, bytes, originalCeiling) {
    const page = pages.get(relative);
    if (!page || page.bytes !== bytes || page.original_ceiling_bytes !== originalCeiling) return null;

    const budget = fs.readFileSync(path.join(root, 'scripts/reports/page-size-budget.json'));
    if (sha256(budget) !== receipt.unchanged_budget_sha256) return null;
    const source = fs.readFileSync(path.join(root, relative));
    const published = fs.readFileSync(path.join(root, 'public', relative));
    if (source.length !== bytes || published.length !== bytes) return null;
    if (sha256(source) !== page.sha256 || sha256(published) !== page.sha256) return null;
    return page;
  };
}

const exactPreservedV84Page = makeExactPageCheck('v84', 'b84a3450751b9f2c0148b8ab96622787329c997f390d3fde230c1b98fc3e6407');
const exactPreservedV86Page = makeExactPageCheck('v86', 'd6269461acbbf44d78072827251f37fec4e03b0712ff03bc77603e412bf89d91');
const exactPreservedV87Page = makeExactPageCheck('v87', '97247909172f9c85df32461046dac7037474c5bd82bb347537caea53df5c281c');

module.exports = { exactPreservedV84Page, exactPreservedV86Page, exactPreservedV87Page };

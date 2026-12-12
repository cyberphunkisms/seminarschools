'use strict';
// Historical size debt is not a new ceiling. Every byte on both sides of the
// editable publisher and the unchanged old budget must match the receipt.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const receiptFile = path.join(root, 'data/futureproofing/preserved-r107-page-sizes.json');
const pin = 'c6d0c71ac48078deeb203259d44b7da2a5fc535b9229fb1b8d1d4e33132bf1a8';

function makeExactPageCheck(rootDir, receiptPath, expectedPin) {
  const raw = fs.readFileSync(receiptPath);
  if (sha(raw) !== expectedPin) throw Error('R107 size debt receipt hash differs');
  const receipt = JSON.parse(raw);
  if (receipt.schema !== 'retained-r107-page-size-debt-v1'
      || receipt.productionCommit !== 'bb3bc9725385312d3645d56a19f4f254f25dcc7c'
      || receipt.originalCeilingsUnchanged !== true) throw Error('Invalid R107 size debt receipt');
  const rows = new Map(receipt.pages.map(row => {
    if (!/^(?!\.)(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.html$/.test(row.path)
        || row.path.split('/').some(p => p === '..' || p === '.')
        || !Number.isInteger(row.ceilingBytes)
        || !Number.isInteger(row.publishedBytes) || row.publishedBytes <= row.ceilingBytes
        || !Number.isInteger(row.sourceBytes) || row.sourceBytes <= 0
        || ![row.sourceSha256,row.publishedSha256].every(x => /^[a-f0-9]{64}$/.test(x))) {
      throw Error('Malformed R107 size debt row');
    }
    return [row.path,row];
  }));
  if (rows.size !== receipt.pages.length) throw Error('Repeated R107 size debt row');
  if (sha(fs.readFileSync(path.join(rootDir,'scripts/reports/page-size-budget.json'))) !== receipt.budgetSha256) {
    throw Error('Original page budget changed');
  }
  return function exactRetainedR107Page(relative, size, ceiling) {
    const row = rows.get(relative);
    if (!row || row.publishedBytes !== size || row.ceilingBytes !== ceiling) return false;
    const source = fs.readFileSync(path.join(rootDir,relative));
    const published = fs.readFileSync(path.join(rootDir,'public',relative));
    return source.length === row.sourceBytes && published.length === row.publishedBytes
      && sha(source) === row.sourceSha256 && sha(published) === row.publishedSha256;
  };
}

module.exports = {makeExactPageCheck, createR107PageCheck: () => makeExactPageCheck(root,receiptFile,pin)};

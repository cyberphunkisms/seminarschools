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

const exactPreservedDec23Page = makeExactPageCheck('dec23', 'f2f2043a1eacdde600611943d005aa9f8a2a413bc917dc5f6bc2764d3cffdf8a');
// Unlike earlier same-byte source/public exceptions, the historical editable
// projection may render a reviewed epigraph. Bind both distinct exact bytes,
// and never certify the production artifact using this authoring-only debt.
const authoringReceiptBytes = fs.readFileSync(path.join(root,'data/futureproofing/preserved-dec23-authoring-page-sizes.json'));
if (sha256(authoringReceiptBytes) !== '7c2a6f2bd6a20d922c75d1f724e5f1f0114506fbfa30513fad8d0f2c5b549a6c')
  throw new Error('Preserved Dec23 authoring size receipt changed');
const authoringReceipt = JSON.parse(authoringReceiptBytes);
const authoringPages = new Map(authoringReceipt.pages.map(page=>[page.path,page]));
// A successor receipt cannot extend the ceiling or admit arbitrary bytes. The
// three ML fragments are losslessly reversible to the prior exact receipt;
// the two speech volumes retain the identical verified native bytes and sizes.
const routeTransitionBytes=fs.readFileSync(path.join(root,'data/futureproofing/r120-exact-authoring-route-transition.json'));
if(sha256(routeTransitionBytes)!=='347f1e0a21b9d93eb5b04ae3bf7535484aeb4161adcf146ec088c1b8307c75b2')
  throw Error('R120 exact authoring route transition receipt changed');
const routeTransition=JSON.parse(routeTransitionBytes);
if(routeTransition.schema!=='r120-exact-authoring-route-transition-v1'||
   routeTransition.prior_receipt_sha256!==sha256(authoringReceiptBytes)||
   routeTransition.unchanged_budget_sha256!==authoringReceipt.unchanged_budget_sha256)
  throw Error('R120 exact authoring route transition predecessor mismatch');
const routeTransitionPages=new Map(routeTransition.pages.map(page=>[page.path,page]));
function exactRouteTransition(relative,source,published,originalCeiling,budgeted) {
  const row=routeTransitionPages.get(relative), prior=authoringPages.get(relative);
  if(!row||!prior||row.original_ceiling_bytes!==originalCeiling||prior.original_ceiling_bytes!==originalCeiling||
     row.legacy_budget_entry!==budgeted||prior.legacy_budget_entry!==budgeted||
     row.source_bytes!==source.length||row.public_bytes!==published.length||
     sha256(source)!==row.source_sha256||sha256(published)!==row.public_sha256) return null;
  if(row.kind==='reversible-published-anchor-restoration') {
    const rename=require('../../release/extensions/ml-rename-links/publish.cjs');
    for(const [bytes,expected,expectedLength] of [[source,prior.source_sha256,prior.source_bytes],[published,prior.public_sha256,prior.public_bytes]]) {
      const next=bytes.toString('utf8'), previous=rename.reverse(relative,next);
      if(Buffer.byteLength(previous)!==expectedLength||sha256(previous)!==expected||rename.transform(relative,previous)!==next) return null;
    }
  } else if(row.kind==='unchanged-native-speech-volume') {
    if(row.source_bytes!==prior.source_bytes||row.public_bytes!==prior.public_bytes||
       row.native_bytes!==prior.verified_native_preview_bytes||row.native_sha256!==prior.verified_native_preview_sha256) return null;
  } else return null;
  return row;
}
function exactPreservedAuthoringPage(relative, bytes, originalCeiling, budgeted) {
  if (process.env.SS_RELEASE_ARTIFACT_PROFILE !== 'editable-authoring') return null;
  const page = authoringPages.get(relative);
  if (!page || page.original_ceiling_bytes !== originalCeiling ||
      page.legacy_budget_entry !== budgeted) return null;
  require('./release-artifact-profile.cjs').releaseArtifactProfile(root,'editable-authoring');
  if (sha256(fs.readFileSync(path.join(root,'scripts/reports/page-size-budget.json'))) !== authoringReceipt.unchanged_budget_sha256)
    return null;
  const source = fs.readFileSync(path.join(root,relative)), published=fs.readFileSync(path.join(root,'public',relative));
  if(published.length!==bytes) return null;
  if(source.length===page.source_bytes&&bytes===page.public_bytes&&
     sha256(source)===page.source_sha256&&sha256(published)===page.public_sha256) return page;
  return exactRouteTransition(relative,source,published,originalCeiling,budgeted);
}
module.exports = { exactPreservedV84Page, exactPreservedV86Page, exactPreservedV87Page, exactPreservedDec23Page, exactPreservedAuthoringPage, exactRouteTransition };

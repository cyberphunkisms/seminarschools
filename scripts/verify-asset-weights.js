#!/usr/bin/env node
'use strict';
const fs=require('fs'); const path=require('path'); const crypto=require('crypto'); const ROOT=path.resolve(__dirname,'..');
const {retiredOrPrivateAssets,publishedRows,summarize,readTransition}=require('./lib/catalogue-public-asset-transition');
const reportPath=path.join(ROOT,'scripts','reports','asset-weight-report.json');
const budgetPath=path.join(ROOT,'scripts','reports','asset-weight-budget.json');
const release=JSON.parse(fs.readFileSync(path.join(ROOT,'RELEASE_MANIFEST.json'),'utf8'));
const failures=[],warnings=[];
const successor=require('./lib/ml-writing-reconciliation-release-binding');
const currentWebsite=require('./lib/current-website-asset-receipt');
const repaired=require('./lib/technical-repair-size-receipt');
const authoringDebt=require('./lib/dec23-authoring-asset-debt');
function authorizedGrowth(rel,size){return repaired.exactAsset(release,rel,size)||currentWebsite.exactAsset(release,rel,size)||successor.authorizedPublicAsset(release,rel,size)||catalogue?.exactAsset(rel,size);}
const receiptPath='data/futureproofing/audit-repair-asset-baselines-2026-10-29.json';
const receipt=JSON.parse(fs.readFileSync(path.join(ROOT,receiptPath),'utf8'));
if(receipt.schema!=='audit-repair-asset-baselines-v1'||receipt.input_library_version!==32||receipt.predecessor_zip_sha256!=='676bb3ae75b4cc984a89a7e623c267da409f66d1f3b96cc8982dddbef835d742')throw Error('Invalid measured asset predecessor');
if(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,receiptPath))).digest('hex')!==release.audit_repair_2026_10_29?.asset_baseline_sha256)throw Error('Asset receipt hash is not release-bound');
const debt=new Map(receipt.exceptions.map(x=>[x.path,x]));
function exactDebt(rel,size,ceiling){const row=debt.get(rel);return row&&row.bytes===size&&row.original_ceiling_bytes===ceiling&&crypto.createHash('sha256').update(fs.readFileSync(path.join(publicPath,rel))).digest('hex')===row.sha256;}
const publicPath=path.join(ROOT,'public');
const {transition,exactAsset}=require('./lib/dm-v57-size-debt');
const inherited=new Map(transition.inherited_assets.map(row=>[row.path,row]));
function inheritedV57(rel,size){
  return exactAsset(inherited.get(rel),path.join(publicPath,rel),size);
}
if(!fs.existsSync(publicPath)) failures.push('missing generated public deploy surface');
if(fs.existsSync(path.join(publicPath,'polymythseminars','events.json'))) failures.push('private polymythseminars/events.json is present in the public deploy surface');
if(!fs.existsSync(reportPath)) failures.push('missing scripts/reports/asset-weight-report.json');
if(!fs.existsSync(budgetPath)) failures.push('missing scripts/reports/asset-weight-budget.json');
const publicAssets=publishedRows(ROOT);
const publicFiles=publicAssets.map(row=>path.join(publicPath,row.path));
const {bytes:totalBytes,tree_sha256:publicTreeSha256}=summarize(publicAssets);
const catalogue=readTransition(ROOT,release,publicAssets);
let knownCount=0;
if(fs.existsSync(reportPath)) {
  const r=JSON.parse(fs.readFileSync(reportPath,'utf8'));
  if(r.scope!=='public') failures.push('asset report does not describe the public deploy surface');
  if(!Array.isArray(r.largestAssets) || r.largestAssets.length<10) failures.push('asset report lacks largestAssets list');
  if(r.generatedAt!==release.generated_at) failures.push('asset report release timestamp is stale');
  if(r.totalFiles!==publicFiles.length) failures.push(`asset report file count is stale: ${r.totalFiles} != ${publicFiles.length}`);
  if(r.totalBytes!==totalBytes) failures.push(`asset report byte count is stale: ${r.totalBytes} != ${totalBytes}`);
  if(r.publicTreeSha256!==publicTreeSha256) failures.push(`asset report public-tree digest is stale: ${r.publicTreeSha256||'missing'} != ${publicTreeSha256}`);
}
if(fs.existsSync(budgetPath)){
  const budget=JSON.parse(fs.readFileSync(budgetPath,'utf8'));
  if(budget.schema!=='asset-weight-budget-v1') failures.push(`unsupported asset budget schema ${budget.schema||'missing'}`);
  if(totalBytes>Number(budget.totalPublicCeilingBytes||0)){const a=receipt.aggregate;if(a.bytes===totalBytes&&a.tree_sha256===publicTreeSha256&&a.original_ceiling_bytes===budget.totalPublicCeilingBytes)warnings.push(`Known inherited aggregate debt: ${totalBytes} bytes exceeds the original ${budget.totalPublicCeilingBytes}; exact tree is pinned`);else if(transition.after.bytes===totalBytes&&transition.after.tree_sha256===publicTreeSha256)warnings.push(`Inherited aggregate ceiling debt with exact Dominium Mundi changes: ${totalBytes} bytes, original ceiling ${budget.totalPublicCeilingBytes}`);else if(require('./lib/coherence-update-release-binding').currentPublicDebt(release,publicTreeSha256,totalBytes))warnings.push(`Inherited aggregate size debt remains above ${budget.totalPublicCeilingBytes}; the exact authorized source changes are separately recorded without raising that ceiling`);else if(currentWebsite.exactAggregate(release,publicTreeSha256,totalBytes))warnings.push(`Current approved source assets retain measured aggregate debt of ${totalBytes} bytes; original ${budget.totalPublicCeilingBytes} ceiling is unchanged`);else if(catalogue)warnings.push(`Reviewed public asset transition from exact v84: ${totalBytes} bytes, original aggregate ceiling ${budget.totalPublicCeilingBytes}`);else if(repaired.exactAggregate(release,publicTreeSha256,totalBytes))warnings.push(`Exact current retained assets: ${totalBytes} bytes; original aggregate ceiling remains size debt`);else if(authoringDebt.exactAggregate(publicTreeSha256,totalBytes,publicFiles.length,budget.totalPublicCeilingBytes)) { const a=authoringDebt.exactAggregate(publicTreeSha256,totalBytes,publicFiles.length,budget.totalPublicCeilingBytes); if(a.tree_sha256==='b2296a567e36817480e210ce0c7af73537cc4f36797b73b060b5c16f62b2de40') require('./test-v13-authoring-asset-debt.cjs'); if(a.tree_sha256==='acdb8b751baba8ef32890c90c2f49065e78c2edadbe1037f4feeec84553bd778') require('./test-v14-authoring-asset-debt.cjs'); if(a.tree_sha256==='84e78ffd5c4a70fe5ec18ceb57683a35de984dc4b6b33000fe3c68c04ecb432f') require('./test-v15-authoring-asset-debt.cjs'); if(a.tree_sha256==='c9e7fe197d63bd3c3b38470621e97d2fb7270c940bd8d808bad03c3b6520bee4') require('./test-v16-authoring-asset-debt.cjs'); if(a.tree_sha256==='8e6130cd319ec581d408a5ef9b09c054a8166b3e7d9a8ecd9263abd2ef321222') require('./test-v17-authoring-asset-debt.cjs'); if(a.tree_sha256==='e3800671b3617016a511c0e0916c9f7e49d239f8fc2cf6d1b9ee281e8d0f5549') require('./test-v18-authoring-asset-debt.cjs'); warnings.push(`Exact measured editable authoring aggregate ${totalBytes} bytes (explicit downloads ${a.explicit_downloads.bytes}, all other files ${a.non_downloads.bytes}); original ceiling ${budget.totalPublicCeilingBytes} remains debt; no authority for native or new bytes`); } else failures.push(`public deploy is ${totalBytes} bytes; ceiling ${budget.totalPublicCeilingBytes}`);}
  const configuredKnown=new Map((budget.knownLargeAssets||[]).map(row=>[row.path,row]));
  if(configuredKnown.size!==(budget.knownLargeAssets||[]).length) failures.push('asset budget contains duplicate known-large paths');
  const currentContracts=new Map([...configuredKnown].filter(([rel])=>['polymyth/methodologylist.txt','polymyth/concordance/concordance-index.json','polymyth/methodologylist/mephistodata-rule-hardening-addendum.js','js/polymythcal-discovery.js','css/polymythcal-discovery.css','polymythseminars/browse.json','polymythseminars/watchlist.json'].includes(rel)));
  const known=new Map(
    [...configuredKnown].filter(([rel])=>!retiredOrPrivateAssets.has(rel)),
  );
  for(const [rel,contract] of currentContracts) known.set(rel,{path:rel,...contract});
  // Calendar payloads change with legitimate harvests. Their measured bytes and
  // hashes are verified in the asset report above; the narrow ceiling still applies.
  const variableCalendarPayloads=new Set(['polymythseminars/browse.json','polymythseminars/watchlist.json']);
  for(const [rel,contract] of currentContracts){
    const row=known.get(rel); const file=path.join(publicPath,rel);
    if(row.ceilingBytes!==contract.ceilingBytes) failures.push(`${rel} ceiling must remain the current narrow ${contract.ceilingBytes} bytes`);
    if(!variableCalendarPayloads.has(rel)&&fs.existsSync(file)&&row.baselineBytes!==fs.statSync(file).size&&!authorizedGrowth(rel,fs.statSync(file).size)&&!inheritedV57(rel,fs.statSync(file).size)&&!authoringDebt.exactAsset(rel,fs.statSync(file).size,row.ceilingBytes,true)) failures.push(`${rel} baseline is stale: ${row.baselineBytes} != ${fs.statSync(file).size}`);
  }
  for(const [rel,row] of known){
    const file=path.join(publicPath,rel);
    if(!fs.existsSync(file)){ if(repaired.retired(release,rel))continue; failures.push(`${rel} known-large asset is missing`); continue; }
    const size=fs.statSync(file).size;knownCount+=1;
    if(!Number.isInteger(row.baselineBytes)||!Number.isInteger(row.ceilingBytes)||(row.ceilingBytes<row.baselineBytes&&!exactDebt(rel,size,row.ceilingBytes)&&!authorizedGrowth(rel,size)&&!inheritedV57(rel,size)&&!authoringDebt.exactAsset(rel,size,row.ceilingBytes,true))) failures.push(`${rel} has invalid baseline/ceiling metadata`);
    if(size>row.ceilingBytes){if(authorizedGrowth(rel,size))warnings.push(`${rel} has an exact separately recorded authorized source update; original ceiling ${row.ceilingBytes} remains debt`);else if(exactDebt(rel,size,row.ceilingBytes)||inheritedV57(rel,size))warnings.push(`${rel} retains exact inherited size debt ${size} over ${row.ceilingBytes}`);else if(authoringDebt.exactAsset(rel,size,row.ceilingBytes,true))warnings.push(`${rel} exact authoring-only source/render debt ${size}; original ceiling ${row.ceilingBytes} unchanged`);else failures.push(`${rel} is ${size} bytes; ceiling ${row.ceilingBytes}`);}
  }
  for(const file of publicFiles){
    const rel=path.relative(publicPath,file).replace(/\\/g,'/');
    if(known.has(rel)||path.extname(file).toLowerCase()==='.html') continue;
    const ext=path.extname(file).toLowerCase();
    const limit=Number(budget.limitsByExtension?.[ext]||budget.defaultFileLimitBytes||0);
    const size=fs.statSync(file).size;
    if(size>limit){
      if(repaired.exactAsset(release,rel,size)||currentWebsite.exactAsset(release,rel,size)||catalogue?.exactAsset(rel,size))warnings.push(`${rel} retains its exact approved source bytes; original ${limit} type ceiling remains debt`);
      else if(inheritedV57(rel,size))warnings.push(`${rel} retains exact inherited size debt ${size} over ${limit}`);
      else if(authoringDebt.exactAsset(rel,size,limit,false))warnings.push(`${rel} exact authoring-only source/render debt ${size}; original type ceiling ${limit} unchanged`);else failures.push(`${rel} is ${size} bytes; unbudgeted ${ext||'file'} ceiling ${limit}`);
    }
  }
}
if(failures.length){ console.error('ASSET WEIGHT CHECK FAILED'); failures.forEach(f=>console.error(' - '+f)); process.exit(1); }
console.log(`ASSET WEIGHT REGRESSION CHECK PASSED — ${publicFiles.length} deploy files / ${totalBytes} bytes; ${knownCount} tracked large assets; exact retained size exceptions are reported below.`);

for(const warning of warnings)console.warn('KNOWN SIZE DEBT — '+warning);

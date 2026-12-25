#!/usr/bin/env node
'use strict';
const fs=require('fs'); const path=require('path');
const {isGeneratedDependencyDirectory}=require('./repository-walk-policy');
const ROOT=path.resolve(__dirname,'..');
function configuredPublishDir(){ const fp=path.join(ROOT,'netlify.toml'); if(!fs.existsSync(fp)) return '.'; const m=fs.readFileSync(fp,'utf8').match(/\bpublish\s*=\s*"([^"]+)"/); return m?m[1]:'.'; }
const SITE_ROOT=path.resolve(ROOT, configuredPublishDir());
const budgetPath=path.join(ROOT,'scripts','reports','page-size-budget.json');
const failures=[]; const warnings=[];
const successor=require('./lib/ml-writing-reconciliation-release-binding');
function walk(dir,acc=[]){ for(const e of fs.readdirSync(dir,{withFileTypes:true})){ if(['.git','.netlify','public'].includes(e.name)||isGeneratedDependencyDirectory(e.name)) continue; const full=path.join(dir,e.name); if(e.isDirectory()) walk(full,acc); else if(e.isFile() && e.name.endsWith('.html')) acc.push(full); } return acc; }
if(!fs.existsSync(budgetPath)){ console.error('PAGE SIZE BUDGET FAILED — missing scripts/reports/page-size-budget.json'); process.exit(1); }
const budget=JSON.parse(fs.readFileSync(budgetPath,'utf8'));
if(budget.schema!=='page-size-budget-v3') failures.push(`unsupported page budget schema ${budget.schema||'missing'}`);
// Measured metadata belongs in the versioned budget, rather than stale code overrides.
const release=JSON.parse(fs.readFileSync(path.join(ROOT,'RELEASE_MANIFEST.json'),'utf8'));
const preserved=new Map((require('./lib/audit-repair-release-binding').amendment(release)?.page_size_outliers||[]).map(x=>[x.path,x]));
const byPath=new Map((budget.budgetedLargePages||[]).map(row=>[row.path,row]));
const crypto=require('crypto');
const {transition,exactAsset}=require('./lib/dm-v57-size-debt');
const {exactPreservedV84Page,exactPreservedV86Page,exactPreservedV87Page,exactPreservedDec23Page,exactPreservedAuthoringPage}=require('./lib/preserved-v84-page-sizes');
const inherited=new Map(transition.inherited_pages.map(row=>[row.path,row]));
function exactPreservedReleasePage(rel,size,ceiling){
  return exactPreservedV84Page(rel,size,ceiling)||exactPreservedV86Page(rel,size,ceiling)||exactPreservedV87Page(rel,size,ceiling)||exactPreservedDec23Page(rel,size,ceiling)||exactPreservedAuthoringPage(rel,size,ceiling,true);
}
function inheritedV57(rel,size){
  const row=inherited.get(rel);
  return row?.original_ceiling_bytes===byPath.get(rel)?.ceilingBytes && exactAsset(row,path.join(SITE_ROOT,rel),size);
}
function authorizedGrowth(rel,size){return require('./lib/technical-repair-size-receipt').exactAsset(release,rel,size)||successor.authorizedPublicAsset(release,rel,size);}
function exactDebt(rel,size){const record=preserved.get(rel);return record&&record.bytes===size&&record.original_ceiling_bytes===byPath.get(rel)?.ceilingBytes&&crypto.createHash('sha256').update(fs.readFileSync(path.join(SITE_ROOT,rel))).digest('hex')===record.sha256;}
const discoveryShells=[
  'polymythseminars/index.html','polymythseminars/fr/index.html',
  'polymythseminars/research/index.html','polymythseminars/fr/research/index.html',
  'polymythseminars/monitoring/index.html','polymythseminars/fr/monitoring/index.html',
];
const discoveryShellCeilingBytes=32000;
if(byPath.size!==(budget.budgetedLargePages||[]).length) failures.push('page-size budget contains duplicate paths');
for(const row of byPath.values()){
  const file=path.join(SITE_ROOT,row.path);
  if(!fs.existsSync(file)){ failures.push(`${row.path} budget entry has no deployed file`); continue; }
  const size=fs.statSync(file).size;
  const inheritedReleasePage=exactPreservedReleasePage(row.path,size,row.ceilingBytes);
  if(!Number.isInteger(row.baselineBytes)||!Number.isInteger(row.ceilingBytes)||row.baselineBytes<=0||(row.ceilingBytes<row.baselineBytes&&!exactDebt(row.path,size)&&!authorizedGrowth(row.path,size)&&!inheritedV57(row.path,size)&&!inheritedReleasePage)) failures.push(`${row.path} has an invalid baseline/ceiling`);
  if(preserved.has(row.path)&&size!==row.baselineBytes&&!authorizedGrowth(row.path,size)&&!inheritedV57(row.path,size)&&!inheritedReleasePage) failures.push(`${row.path} current-release baseline is stale: ${row.baselineBytes} != ${size}`);
  if(size<=(budget.unbudgetedLimitBytes||350000)) failures.push(`${row.path} is now ${size} bytes and no longer needs a large-page exception`);
}
for(const f of walk(SITE_ROOT)){
  const rel=path.relative(SITE_ROOT,f).replace(/\\/g,'/'); const size=fs.statSync(f).size;
  const row=byPath.get(rel);
  if(row){ if(size>row.ceilingBytes){if(authorizedGrowth(rel,size))warnings.push(`${rel} has an exact separately recorded authorized source update; original ceiling ${row.ceilingBytes} remains debt`);else if(exactDebt(rel,size)||inheritedV57(rel,size)||exactPreservedReleasePage(rel,size,row.ceilingBytes))warnings.push(`${rel} remains above its original ceiling ${row.ceilingBytes}; exact inherited size debt ${size}`);else failures.push(`${rel} ${size} exceeds budget ceiling ${row.ceilingBytes}`);} }
  else if(size > (budget.unbudgetedLimitBytes || 350000) && !authorizedGrowth(rel,size)){ if(exactPreservedAuthoringPage(rel,size,budget.unbudgetedLimitBytes||350000,false)) warnings.push(`${rel} exact disclosed authoring-only size debt ${size}; unbudgeted ceiling unchanged`); else failures.push(`${rel} is ${size} bytes and lacks a page-size budget entry`); }
  else if(size > (budget.warningLimitBytes || 250000)) warnings.push(`${rel} is ${size} bytes`);
}
for(const rel of discoveryShells){
  const file=path.join(SITE_ROOT,rel);
  if(!fs.existsSync(file)){ failures.push(`${rel} discovery shell is missing`); continue; }
  const html=fs.readFileSync(file,'utf8'); const size=fs.statSync(file).size;
  if(size>discoveryShellCeilingBytes) failures.push(`${rel} is ${size} bytes; discovery shell ceiling ${discoveryShellCeilingBytes}`);
  if(html.includes('id="events-fallback"')||html.includes('id="eventsContainer"')) failures.push(`${rel} embeds a legacy full-corpus fallback`);
}
if(failures.length){ console.error('PAGE SIZE BUDGET FAILED'); failures.forEach(f=>console.error(' - '+f)); process.exit(1); }
console.log(`PAGE SIZE REGRESSION CHECK PASSED — ${(budget.budgetedLargePages||[]).length} current heavy pages budgeted; six Discovery v2 shells stay below ${discoveryShellCeilingBytes} bytes; exact inherited outliers remain disclosed; no unrecorded HTML over ${budget.unbudgetedLimitBytes||350000} bytes.`);
if(warnings.length) {
  console.log(`PAGE SIZE BUDGET WARNINGS — ${warnings.length} heavy-page warnings and exact inherited debts.`);
  for(const warning of warnings.filter(w=>/original ceiling|size debt|above its original ceiling/.test(w))) console.warn(' - '+warning);
}

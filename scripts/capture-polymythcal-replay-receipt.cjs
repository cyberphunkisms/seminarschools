#!/usr/bin/env node
'use strict';
// Capture evidence, not raw candidate data or credentials. This does not
// validate, publish, upload, or change any calendar file.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {parseArgs} = require('node:util');

const FILES = Object.freeze([
  ['canonical-editorial', 'data/polymyth-seminar-events.json'],
  ['seminar-merge', 'seminars/events.json'],
  ['public-editorial-mirror', 'polymythseminars/events.json'],
  ['legacy-chronology', 'polymythseminars/browse.json'],
  ['compact-chronology', 'polymythseminars/browse-compact-v2.json'],
  ['legacy-monitoring', 'polymythseminars/watchlist.json'],
  ['compact-monitoring', 'polymythseminars/watchlist-compact-v3.json'],
  ['research', 'polymythseminars/research.json'],
  ['author-app', 'js/polymythcal-discovery.js'],
  ['delivered-app', 'js/polymythcal-discovery.min.js'],
  ['author-css', 'css/polymythcal-discovery.css'],
  ['delivered-css', 'css/polymythcal-discovery.min.css'],
  ['projection-report', 'scripts/reports/polymythcal-browser-payload-report.json'],
  ['reviewed-ledger-manifest', 'data/polymythcal-build-manifest.json'],
  ['lifecycle-log', 'data/polymythcal-lifecycle-log.json'],
  ['lifecycle-state', 'data/polymythcal-lifecycle-state.json'],
  ['manual-input', 'data/manual-events.json'],
  ['source-roster', 'scripts/sources.json'],
  ['dependency-lock', 'package-lock.json'],
  ['packed-source', 'SOURCE_SUPPORT.br'],
]);
const MAX_BYTES = 128 * 1024 * 1024;
const md = b => crypto.createHash('sha256').update(b).digest('hex');
function info(file, allowedRoot) {
  // Directory traversal and symlinks are rejected, even for missing optional outputs.
  const rel = path.relative(allowedRoot, file);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return {state:'refused'};
  try {
    if (fs.realpathSync(file) !== file) return {state:'refused'};
    const s = fs.lstatSync(file);
    if (!s.isFile() || s.size > MAX_BYTES) return {state:'refused'};
    const bytes = fs.readFileSync(file);
    const item = {state:'present', sha256:md(bytes), rawBytes:bytes.length};
    if (/\.(json|js|css)$/.test(file)) item.gzipBytes = zlib.gzipSync(bytes,{level:9}).length;
    if (file.endsWith('.json')) {
      try {
        const j = JSON.parse(bytes);
        const lists = ['events','items','records','source_yields'];
        item.listCounts = Object.fromEntries(lists.filter(k=>Array.isArray(j?.[k])).map(k=>[k,j[k].length]));
        if (Number.isSafeInteger(j?.count)) item.declaredCount = j.count;
        if (Number.isSafeInteger(j?._total_events)) item.declaredTotal = j._total_events;
      } catch { item.jsonState='invalid'; }
    }
    return item;
  } catch (e) {
    return {state:e.code === 'ENOENT' ? 'missing' : 'unreadable'};
  }
}
function receipt({root, structured, phase, outcome, sha, run, attempt}) {
  if (!['before','after'].includes(phase) ||
      (phase==='before' ? outcome !== 'not-started' : !['success','failure','cancelled'].includes(outcome)) ||
      !/^[0-9a-f]{40}$/.test(sha) || !/^[1-9][0-9]*$/.test(run) ||
      !/^[1-9][0-9]*$/.test(attempt)) throw Error('Invalid replay identity');
  root=fs.realpathSync(root);
  structured=path.resolve(structured);
  const entries = Object.fromEntries(FILES.map(([key,rel])=>[key,info(path.join(root,rel),root)]));
  // The structured source is already included in the existing diagnostic
  // artifact. Record its exact fingerprint without adding it to the receipt.
  entries['structured-input']=info(structured,path.dirname(structured));
  return {schema:'polymythcal-replay-receipt-v1', phase, outcome, headSha:sha,
    runId:run, runAttempt:attempt, capturedAt:new Date().toISOString(), nodeVersion:process.version, zlibVersion:process.versions.zlib,
    files:entries};
}
function changed(before, after) {
  if (before.phase !== 'before' || after.phase !== 'after' ||
      !['headSha','runId','runAttempt'].every(k=>before[k]===after[k]))
    throw Error('Mismatched replay receipt identity');
  return Object.fromEntries(Object.entries(after.files).map(([k,v])=>{
    const b=before.files[k];
    const state=!b || !['present','missing'].includes(b.state) || !['present','missing'].includes(v.state)
      ? 'unknown' : b.state==='present' && v.state==='present'
      ? (b.sha256===v.sha256?'same-bytes':'changed-bytes')
      : b.state===v.state?'missing-both':v.state==='present'?'created':'removed';
    return [k,state];
  }));
}
function main() {
  const {values} = parseArgs({options:{phase:{type:'string'}, outcome:{type:'string'}, sha:{type:'string'},
    run:{type:'string'}, attempt:{type:'string'}, output:{type:'string'}, before:{type:'string'}}});
  const out = receipt({...values, root:path.resolve(__dirname,'..'),structured:'/tmp/polymythcal-structured.json'});
  if(values.before) {
    try {out.fileChanges=changed(JSON.parse(fs.readFileSync(values.before,'utf8')),out);}
    catch {out.comparison='unavailable-or-mismatched-before-receipt';}
  }
  const target=path.resolve(values.output);
  const tmp=target+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(out,null,2)+'\n',{flag:'wx',mode:0o600});
  fs.renameSync(tmp,target);
  console.log('Calendar '+out.phase+' receipt recorded ('+out.outcome+'); this is evidence, not publication.');
}
if(require.main===module)main();
module.exports={receipt,changed};

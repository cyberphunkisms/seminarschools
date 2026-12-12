#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
require('./verify-ap-gallery-order.cjs');
const baseline=JSON.parse(fs.readFileSync(path.join(root,'PUBLIC_FILES_SHA256.json'),'utf8'));
const reviewed=require('./lib/verify-public-cgc1w.cjs')(root);
const allowedAssets=new Set(['public/robots.txt','public/js/footer.js','public/campaigns/thank-you-mam/dm-board/index.html']);
assert.equal(reviewed.updated_public_assets.length,allowedAssets.size,'Scoped public update count differs');
assert.equal(baseline.files.length,baseline.count,'Baseline inventory count differs');
assert.equal(baseline.files.reduce((sum,row)=>sum+row.bytes,0),baseline.total_bytes,'Baseline public byte count differs');
const rows=new Map(baseline.files.map(row=>[row.path,row]));
assert.equal(rows.size,baseline.count,'Baseline public inventory has duplicate paths');
for(const row of reviewed.updated_public_assets){
 assert(allowedAssets.delete(row.path) && rows.has(row.path),'Unexpected scoped public update');
 rows.set(row.path,row);
}
assert.equal(allowedAssets.size,0,'A scoped public update is missing');
for(const row of reviewed.files){
 assert(!rows.has(row.path),'A scoped course path shadows the baseline');
 rows.set(row.path,row);
}
const releaseManifests = new Map();
for (const name of ['r105-site-synthesis','r105-project-branches','r105-ap-study-activities','r105-ap-complete-modules','r105-ap-gallery-audit','r105-ap-gallery-media','r105-ap-gallery-order']) {
 const manifest = path.join(root,'release',name,'manifest.json');
 if (fs.existsSync(manifest)) releaseManifests.set(name,JSON.parse(fs.readFileSync(manifest,'utf8')));
}
const studentManifest = path.join(root,'data/public-student-modules.json');
if (fs.existsSync(studentManifest)) {
 const publicRoot = path.join(root,'public');
 const {verifyPublicStudentModules} = require('./lib/public-student-modules.cjs');
 const galleryUpdates = ['r105-ap-study-activities','r105-ap-complete-modules','r105-ap-gallery-audit','r105-ap-gallery-media','r105-ap-gallery-order']
  .flatMap(name => releaseManifests.get(name)?.files ?? []);
 const updatedPaths = new Set(galleryUpdates.map(row=>row.path));
 const studentNames = verifyPublicStudentModules(root,publicRoot,galleryUpdates);
 const {public_files: hashes} = JSON.parse(fs.readFileSync(studentManifest,'utf8'));
 for (const name of studentNames) {
  const relative = 'public/modules/'+name;
  if (name.startsWith('cgc1w/')) {
   assert.equal(rows.get(relative)?.sha256,hashes[name],'Student and geography manifests disagree: '+name);
   continue;
  }
  assert(!rows.has(relative),'A reviewed student path shadows the baseline: '+name);
  // The release chain below carries the gallery's predecessor and current bytes.
  if (updatedPaths.has(relative)) continue;
  rows.set(relative,{path:relative,bytes:fs.statSync(path.join(root,relative)).size,sha256:hashes[name]});
 }
}
const releaseFiles=new Map();
for (const [name,synthesis] of releaseManifests) {
 assert.equal(synthesis.version,1,'Unknown release format: '+name);
 const reviewedPaths=new Set();
 for (const row of synthesis.files) {
  assert(typeof row.path==='string' && !row.path.split('/').some(x=>x==='..'||x==='.'||!x)
    && !row.path.includes('\\') && !reviewedPaths.has(row.path),'Unsafe release path');
  reviewedPaths.add(row.path);
  const predecessor=releaseFiles.get(row.path);
  if (predecessor) assert.equal(predecessor.sha256,row.before,'Release predecessor differs: '+row.path);
  releaseFiles.set(row.path,row);
  if (!row.path.startsWith('public/')) continue;
  const before=rows.get(row.path);
  if (before?.sha256===row.sha256 && before.bytes===row.bytes) continue;
  assert.equal(before?.sha256??null,row.before,'Public release predecessor differs: '+row.path);
  rows.set(row.path,row);
 }
}
for (const row of releaseFiles.values()) {
 if (row.path.startsWith('public/')) continue;
 const file=path.join(root,row.path);
 assert(fs.lstatSync(file).isFile(),'Release member is not a regular file: '+row.path);
 const bytes=fs.readFileSync(file);
 assert.equal(bytes.length,row.bytes,'Release byte count: '+row.path);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.sha256,'Release hash: '+row.path);
}
const m={files:[...rows.values()],count:rows.size,total_bytes:[...rows.values()].reduce((sum,row)=>sum+row.bytes,0)};
assert(Array.isArray(m.files)&&m.files.length===m.count,'Public inventory count differs');
assert.deepEqual(require('./lib/preserved-public-downloads').verifyPreservedDownloads(root,path.join(root,'public')),[], 'Preserved downloads must remain available');
const expected=new Set();let bytes=0;
for(const row of m.files){
 assert(typeof row.path==='string'&&row.path.startsWith('public/')&&!row.path.split('/').some(x=>x==='..'||x==='.'||!x),'Unsafe public path');
 assert(!expected.has(row.path),'Duplicate public file');expected.add(row.path);
 const p=path.join(root,row.path),stat=fs.lstatSync(p);assert(stat.isFile()&&!stat.isSymbolicLink(),'Public member is not a regular file');
 const raw=fs.readFileSync(p);assert.equal(raw.length,row.bytes,row.path+' byte count');
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),row.sha256,row.path+' hash');bytes+=raw.length;
}
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
 const p=path.join(dir,entry.name);assert(!entry.isSymbolicLink(),'Public symlinks are not permitted');
 if(entry.isDirectory())walk(p);else{assert(entry.isFile(),'Unexpected public member');assert(expected.has(path.relative(root,p).split(path.sep).join('/')),'Unlisted public file');}
}}
walk(path.join(root,'public'));assert.equal(bytes,m.total_bytes,'Total public bytes differ');
for(const p of ['EDITABLE_MASTERS','UPDATE_SOURCES','data/polymyth-seminar-events.json','polymythseminars/events.json'])assert(!fs.existsSync(path.join(root,'public',p)),'Private source path in public export');
console.log(`Prebuilt website verified: ${m.count} public files / ${bytes} bytes. Full release status remains in CURRENT_RELEASE_STATUS.json.`);

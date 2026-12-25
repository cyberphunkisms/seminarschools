'use strict';
// A second editable build must keep local source changes and must not reapply
// historical public snapshots. Recognise only a fully hydrated, byte-verified
// authoring projection. The initial/native restoration paths remain strict.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {releaseArtifactProfile} = require('./release-artifact-profile.cjs');
const {loadWithdrawnPublicRoutes} = require('./withdrawn-public-routes.cjs');

function verifyHydratedAuthoring(root, selected, reviewedReleases = []) {
  if (selected !== 'editable-authoring') return null;
  root = fs.realpathSync(root);
  const markerFile = path.join(root,'public/site-release.json');
  if (!fs.existsSync(markerFile)) return null;
  const marker = JSON.parse(fs.readFileSync(markerFile,'utf8'));
  const release = fs.readFileSync(path.join(root,'RELEASE_ID.txt'),'utf8').trim();
  if (marker.release_id !== release) return null;
  releaseArtifactProfile(root, selected); // rejects native-only routes/markers
  function safeFile(relative) {
    assert(typeof relative === 'string' && !/[\\:\x00-\x1f]/u.test(relative)
      && !relative.split('/').some(part=>!part||part==='.'||part==='..'||part.toLowerCase()==='.git'),
      'Unsafe hydrated file: '+relative);
    const filename=path.join(root,relative);
    assert(fs.lstatSync(filename).isFile() && fs.realpathSync(filename)===filename,
      'Hydrated file missing, linked or not regular: '+relative);
    return filename;
  }
  const readJson=rel=>JSON.parse(fs.readFileSync(safeFile(rel),'utf8'));
  const source=readJson('SOURCE_RESTORE_MANIFEST.json');
  assert.equal(source.schema,'seminarschools-restorable-source-v1');
  const sourceNames=new Set();
  for(const row of [...source.packed,...source.aliases,...(source.additional_payloads||[]).flatMap(p=>p.packed)]){
    assert(!row.path.startsWith('public/') && !sourceNames.has(row.path.toLowerCase()),'Duplicate or public source inventory path: '+row.path);
    safeFile(row.path);sourceNames.add(row.path.toLowerCase());
  }
  assert(sourceNames.size>0,'No hydrated source files');
  // Late reviewed source owners may be intentionally edited after restoration;
  // prove presence, never overwrite those edits with historical bytes.
  for(const name of reviewedReleases){
    const manifest='release/'+name+'/manifest.json';
    if(!fs.existsSync(path.join(root,manifest)))continue;
    for(const row of readJson(manifest).files){
      if(!row.path.startsWith('public/')){safeFile(row.path);sourceNames.add(row.path.toLowerCase());}
    }
  }
  const inventory=readJson('PUBLIC_FILES_SHA256.json');
  assert.equal(inventory.schema,'seminarschools-prebuilt-public-inventory-v1');
  assert.equal(inventory.count,inventory.files.length,'Hydrated public count differs');
  const rows=new Map(), withdrawn=loadWithdrawnPublicRoutes(root);
  let total=0;
  for(const row of inventory.files){
    assert(row.path.startsWith('public/') && !rows.has(row.path.toLowerCase()),'Duplicate or unsafe hydrated public path: '+row.path);
    assert(!withdrawn.has(row.path.slice('public/'.length).toLowerCase()),'Withdrawn public file in hydrated inventory: '+row.path);
    const bytes=fs.readFileSync(safeFile(row.path));
    assert.equal(bytes.length,row.bytes,'Hydrated public bytes differ: '+row.path);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.sha256,'Hydrated public checksum differs: '+row.path);
    total+=bytes.length;rows.set(row.path.toLowerCase(),row.path);
  }
  assert(rows.has('public/site-release.json'),'Hydrated inventory missing release marker');
  assert.equal(total,inventory.total_bytes,'Hydrated public byte count differs');
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const filename=path.join(dir,entry.name);
      if(entry.isDirectory())walk(filename);
      else{
        const relative=path.relative(root,filename).split(path.sep).join('/');
        assert(entry.isFile() && rows.get(relative.toLowerCase())===relative,'Unlisted/linked hydrated public file: '+relative);
        rows.delete(relative.toLowerCase());
      }
    }
  }
  walk(path.join(root,'public'));
  assert.equal(rows.size,0,'Hydrated inventory lists absent public files');
  return {sourceFiles:sourceNames.size,publicFiles:inventory.count,bytes:total};
}
module.exports={verifyHydratedAuthoring};

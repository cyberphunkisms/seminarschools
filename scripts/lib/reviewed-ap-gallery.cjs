'use strict';
// Only the reviewed AP entrance, gallery, medium browser and their local assets.
// No traversal of other module paths, including teacher-only files.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const {withPageEpigraph} = require('./page-epigraphs.mjs');
const files = Object.freeze([
  'aparthistory/index.html', 'aparthistory/entrance.css',
  ...['index.html','gallery.css','gallery.js','additional-works.js','works.js',
    'learning.js','study-guides.js','media-catalog.js','media/index.html','media/browse-media.js']
    .map(name => 'modules/aparthistory/gallery/' + name),
]);
const pages = Object.freeze(files.filter(name => name.endsWith('.html')));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// Generated from the approved source files with the shared geometry, reader
// zoom, generic WebPage metadata and keyboard generators in build:locked.
// On a rebuild the existing keyboard helper precedes the geometry scripts.
// Pin both exact layouts so no other HTML changes can enter the public build.
const projections = {
  "aparthistory/index.html": {
    "source": "e66c3eb356fabedfadc73a1129aa9180ba15b0baee56e304584164cd326021a3",
    "public": "ca3bb25bfc56cb035881269940a73810f89f40968d1b474a8f819d30aa66307d",
    "generated": [
      "58bce7560d59a169b079392a7b1632b1d49e8547af7e206d3906b8d9ef231975",
      "42b096d7896d4185ba38fb22bc403ea12e7376a963be1d24544f546693314795",
      "09aca1c5bb3e5412905d078f0bae5d66979dad3e019047cf5d08a6f746d0c6f4",
      "40b59542f0b35f3034124201c8c23c9f33cb5f622d83b639dd0442f52306eca7"
    ]
  },
  "modules/aparthistory/gallery/index.html": {
    "source": "64c00d99826b9df5532b2dabc65ab403c726e32e3c1a2e0464cc34e39f994857",
    "public": "d22c797d684268618b7bb219f97ed676a0d5a73f7045aa8819832472dca69855",
    "generated": [
      "aea9bf69e8ba048f0fd549226ac74035fd853daf58ee349467c1a41405eaf8f0",
      "8727d38bfca3c4c2a62684e8128779c7fe582907bee25d0c35a6dfa4f36fae18",
      "3e7eba7eda46e3218292218349cd289ebb3f41bad7d3a2d7aae14d24a99486a6",
      "de81737a8b1e39b2439798aa900391c388922169ef5810f1d9b2a3cd35c5030e"
    ]
  },
  "modules/aparthistory/gallery/media/index.html": {
    "source": "263f8e1e0435d4001bb99edb2cf0c8457ec36ed500c4e34661ed41a6b117da01",
    "public": "565fd3feb4775352cbb63ea7bf5b263d99a31a3f66a9a28894c7f37ec278af7c",
    "generated": [
      "77c63ee2588300c450ab3b6774650a017d1ef44a8987654abbebc50e02c8d0e7",
      "4246b56bccbf1e6f50354132b8c16af7042f776d368fbf512e1366f025d0135b",
      "2f13f5b5ce89a0de83d8a37a8dd195f8f7ab28a7260ce16f8a4a8f3224cb9c98",
      "71485e4c3c14523ed49c252e8f2ed4d04184c9c84e9ff800e9c5330791e0dbdc"
    ]
  }
};
function verify(root) {
  const approved = new Map();
  const wanted = new Set(files.flatMap(name => [name,'public/'+name]));
  for (const release of ['r105-site-synthesis','r105-ap-study-activities','r105-ap-complete-modules',
    'r105-ap-gallery-audit','r105-ap-gallery-media','r105-ap-gallery-order']) {
    const doc = JSON.parse(fs.readFileSync(path.join(root,'release',release,'manifest.json'),'utf8'));
    assert.equal(doc.version,1);
    for (const row of doc.files) {
      if (!wanted.has(row.path)) continue;
      assert.equal(row.before,approved.get(row.path)?.sha256 ?? null,'AP predecessor differs: '+row.path);
      approved.set(row.path,row);
    }
  }
  assert.equal(approved.size,wanted.size,'Incomplete reviewed AP release');
  function matches(name, bytes) {
    const ref=approved.get(name);
    assert.equal(bytes.length,ref.bytes,'AP length differs: '+name);
    assert.equal(sha(bytes),ref.sha256,'AP hash differs: '+name);
  }
  for (const name of files) {
    const file=path.join(root,name);
    assert(fs.lstatSync(file).isFile() && fs.realpathSync(file)===path.join(fs.realpathSync(root),name),'Expected regular AP source: '+name);
    const bytes=fs.readFileSync(file);
    const projection=projections[name];
    if (projection && sha(bytes)!==projection.source) {
      assert.equal(approved.get(name).sha256,projection.source,'AP source revision differs: '+name);
      assert.equal(approved.get('public/'+name).sha256,projection.public,'AP published revision differs: '+name);
      assert(projection.generated.includes(sha(bytes)),'Unexpected AP build projection: '+name);
      continue;
    }
    matches(name,bytes);
    matches('public/'+name,projection ? Buffer.from(withPageEpigraph(bytes.toString('utf8'),name)) : bytes);
  }
  return files;
}
module.exports={pages,verify};

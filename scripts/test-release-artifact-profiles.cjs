'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {releaseArtifactProfile} = require('./lib/release-artifact-profile.cjs');
const {loadWithdrawnPublicRoutes, activePreservedDownloads} = require('./lib/withdrawn-public-routes.cjs');
const root = fs.mkdtempSync(path.join(os.tmpdir(),'ss-release-profile-'));
const put = (name, data) => {
  const target = path.join(root,name);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,typeof data === 'string' ? data : JSON.stringify(data));
};
try {
  put('RELEASE_ID.txt','editable-projection');
  put('public/site-release.json',{release_id:'editable-projection'});
  assert(releaseArtifactProfile(root,'editable-authoring').authoring);
  assert.throws(()=>releaseArtifactProfile(root,'native'),/assembled host artifact/);
  assert.throws(()=>releaseArtifactProfile(root,'unknown'),/Unknown release artifact profile/);
  put('public/bb/opening/index.html','synthetic native route');
  assert.throws(()=>releaseArtifactProfile(root,'editable-authoring'),/distinct source projection/);
  put('public/site-release.json',{release_id:'current-native',layout_continuity:{edition:1},runtime_surface_continuity:{edition:1}});
  assert(!releaseArtifactProfile(root,'native').authoring);
  assert.throws(()=>releaseArtifactProfile(root,'editable-authoring'),/distinct source projection/);
  put('public/site-release.json',{release_id:'current-native',layout_continuity:{edition:1}});
  assert.throws(()=>releaseArtifactProfile(root,'native'),/assembled host artifact/);

  const digest='a'.repeat(64), other='b'.repeat(64), key='book/Answers.pdf';
  put('release/december/withdraw.json',{['public/'+key]:digest});
  const blocked=loadWithdrawnPublicRoutes(root);
  assert(blocked.has(key.toLowerCase()));
  const records=new Map([[key,{path:key,sha256:digest}],['book/Questions.pdf',{path:'book/Questions.pdf',sha256:other}]]);
  const active=activePreservedDownloads(records,blocked);
  assert(!active.has(key) && active.has('book/Questions.pdf') && records.size===2);
  assert.throws(()=>activePreservedDownloads(new Map([[key,{sha256:other}]]),blocked),/different bytes/);
  put('release/december/withdraw.json',{['public/'+key]:digest,['public/'+key.toLowerCase()]:digest});
  assert.throws(()=>loadWithdrawnPublicRoutes(root),/Duplicate reviewed withdrawal/);
  put('release/december/withdraw.json',{'public/../private.pdf':digest});
  assert.throws(()=>loadWithdrawnPublicRoutes(root),/Unsafe reviewed withdrawal/);
  put('release/december/withdraw.json',{'public/book/Answers.pdf':'bad'});
  assert.throws(()=>loadWithdrawnPublicRoutes(root),/Invalid withdrawal proof/);
  console.log('Release artifact profiles and exact-byte public withdrawals passed: 13 positive and negative controls.');
} finally {fs.rmSync(root,{recursive:true,force:true});}

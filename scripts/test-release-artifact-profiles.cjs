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

  // Hydration regression: exercise the actual restore decision on an exact
  // editable projection; a native or old snapshot must never take this path.
  const hydratedRoot=path.join(root,'hydrated');
  const hput=(name,data)=>put('hydrated/'+name,data);
  const {createHash}=require('node:crypto');
  const {verifyHydratedAuthoring}=require('./lib/verify-hydrated-authoring.cjs');
  const probe=(profile='editable-authoring')=>verifyHydratedAuthoring(hydratedRoot,profile,['r105-site-synthesis']);
  const hsha=b=>createHash('sha256').update(b).digest('hex');
  hput('RELEASE_ID.txt','editable');
  hput('public/site-release.json',{release_id:'old'});
  assert.equal(probe(),null);
  hput('public/site-release.json',{release_id:'editable'});
  hput('source.html','original');
  hput('late.html','late source');
  hput('SOURCE_RESTORE_MANIFEST.json',{schema:'seminarschools-restorable-source-v1',packed:[{path:'source.html'}],aliases:[]});
  hput('release/r105-site-synthesis/manifest.json',{files:[{path:'late.html'}]});
  hput('release/december/withdraw.json',{'public/answer.pdf':'a'.repeat(64)});
  hput('public/index.html','render');
  const inventory=()=>['public/index.html','public/site-release.json'].map(name=>{
    const b=fs.readFileSync(path.join(hydratedRoot,name));return {path:name,bytes:b.length,sha256:hsha(b)};
  });
  const bind=(rows=inventory())=>hput('PUBLIC_FILES_SHA256.json',{schema:'seminarschools-prebuilt-public-inventory-v1',count:rows.length,total_bytes:rows.reduce((a,r)=>a+r.bytes,0),files:rows});
  bind();
  assert.equal(probe('native'),null);
  assert.equal(probe().sourceFiles,2);
  hput('source.html','local edit survives');
  assert.equal(probe().publicFiles,2);
  assert.equal(fs.readFileSync(path.join(hydratedRoot,'source.html'),'utf8'),'local edit survives');
  fs.rmSync(path.join(hydratedRoot,'late.html'));
  assert.throws(()=>probe(),/ENOENT/);
  hput('late.html','late source');
  hput('public/index.html','broken'); // same length, wrong digest
  assert.throws(()=>probe(),/checksum differs/);
  hput('public/index.html','render');
  hput('public/unlisted.html','unknown');
  assert.throws(()=>probe(),/Unlisted/);
  fs.rmSync(path.join(hydratedRoot,'public/unlisted.html'));
  bind([...inventory(),inventory()[0]]);
  assert.throws(()=>probe(),/Duplicate/);
  bind();
  hput('public/bb/opening/index.html','native route');
  assert.throws(()=>probe(),/distinct source projection/);
  fs.rmSync(path.join(hydratedRoot,'public/bb'),{recursive:true});
  hput('public/answer.pdf','withdrawn');
  bind([...inventory(),{path:'public/answer.pdf',bytes:9,sha256:hsha(Buffer.from('withdrawn'))}]);
  assert.throws(()=>probe(),/Withdrawn public file/);
  fs.rmSync(path.join(hydratedRoot,'public/answer.pdf'));
  bind();
  assert.equal(probe().publicFiles,2);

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
  console.log('Release artifact profiles and exact-byte public withdrawals passed: 13 profile/withdrawal controls plus 12 hydrated rebuild controls.');
} finally {fs.rmSync(root,{recursive:true,force:true});}

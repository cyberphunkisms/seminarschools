'use strict';
// GitHub's connector caps the request envelope at 16 MiB. These reviewed
// binary owners are stored as bounded, content-verified parts, then recreated
// byte-for-byte before ANY existing publish or source restoration step.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const paths=[
 'release/annotation-notebook/Quest-Worksheets-grade4.tail',
 'release/reading-room/illustrations-assets.zip',
 'release/polymyth-pet-guest/guest-public-assets.zip',
];
function safe(root,rel,exists=true){
 assert(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.includes(':')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'),'Unsafe transport path: '+rel);
 const p=path.resolve(root,rel);assert(p.startsWith(root+path.sep),'Transport escape');
 if(exists)assert(fs.lstatSync(p).isFile()&&fs.realpathSync(p)===p,'Linked/non-file transport path: '+rel);
 else assert(fs.realpathSync(path.dirname(p))===path.dirname(p),'Linked transport owner directory: '+rel);
 return p;
}
function restore(root,opts={}){
 root=fs.realpathSync(root);
 const manifestFile=safe(root,'release/transport/manifest.json');
 const m=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
 assert.equal(m.schema,'seminar-schools-exact-release-transport-v1');
 assert.equal(m.part_limit,10*1024*1024);
 assert.deepEqual(m.files.map(r=>r.path),paths,'Unexpected or reordered reviewed transport owners');
 const plan=[],seen=new Set();
 // Validate all parts and existing originals before writing a single file.
 for(const row of m.files){
  assert(Number.isSafeInteger(row.bytes)&&row.bytes>m.part_limit&&/^[a-f0-9]{64}$/.test(row.sha256)&&/^[a-f0-9]{40}$/.test(row.git_blob_sha1));
  const hashes=[crypto.createHash('sha256'),crypto.createHash('sha1').update('blob '+row.bytes+'\0')];let length=0;
  const pieces=[];
  for(const [i,part] of row.parts.entries()){
   const expected='release/transport/'+path.basename(row.path)+'.part'+String(i+1).padStart(3,'0');
   assert.equal(part.path,expected,'Unexpected transport part name/order');assert(!seen.has(part.path),'Duplicate transport part');seen.add(part.path);
   assert(Number.isSafeInteger(part.bytes)&&part.bytes>0&&part.bytes<=m.part_limit);
   if(i<row.parts.length-1)assert.equal(part.bytes,m.part_limit);
   const p=safe(root,part.path),b=fs.readFileSync(p);
   assert.equal(b.length,part.bytes,'Transport part size differs '+part.path);assert.equal(digest(b),part.sha256,'Transport part checksum differs '+part.path);
   length+=b.length;for(const h of hashes)h.update(b);pieces.push(p);
  }
  assert.equal(length,row.bytes,'Transport owner size differs '+row.path);
  assert.equal(hashes[0].digest('hex'),row.sha256,'Transport owner SHA256 differs '+row.path);
  assert.equal(hashes[1].digest('hex'),row.git_blob_sha1,'Transport owner Git blob differs '+row.path);
  const dst=safe(root,row.path,fs.existsSync(path.join(root,row.path)));
  if(fs.existsSync(dst)){
   const b=fs.readFileSync(dst);assert.equal(b.length,row.bytes,'Existing owner size differs '+row.path);assert.equal(digest(b),row.sha256,'Existing owner differs '+row.path);
  }else plan.push({row,dst,pieces});
 }
 if(opts.check) {assert.equal(plan.length,0,'Missing reconstructed owners');return {restored:0,verified:m.files.length,parts:seen.size};}
 for(const {row,dst,pieces} of plan){
  const temporary=dst+'.restore-transport-'+process.pid;let fd;
  try{
   fd=fs.openSync(temporary,'wx',0o644);for(const p of pieces)fs.writeFileSync(fd,fs.readFileSync(p));fs.closeSync(fd);fd=undefined;
   const b=fs.readFileSync(temporary);assert.equal(b.length,row.bytes);assert.equal(digest(b),row.sha256);
   // Hard-link placement refuses to overwrite existing destinations even if
   // a concurrent process creates one after our initial validation.
   try{fs.linkSync(temporary,dst);}catch(e){if(e.code!=='EEXIST')throw e;const existing=fs.readFileSync(safe(root,row.path));assert.equal(existing.length,row.bytes);assert.equal(digest(existing),row.sha256);}
  }finally{if(fd!==undefined)fs.closeSync(fd);if(fs.existsSync(temporary))fs.unlinkSync(temporary);}
 }
 return {restored:plan.length,verified:m.files.length,parts:seen.size};
}
module.exports=restore;
if(require.main===module)console.log(JSON.stringify(restore(path.resolve(__dirname,'../..'),{check:process.argv.includes('--check')})));

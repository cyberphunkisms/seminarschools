'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {verifyReviewedPublicGeometry:verify}=require('./verify-reviewed-public-geometry.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'public-route-receipt-fixture-')),pub=path.join(root,'public');
const H=s=>crypto.createHash('sha256').update(s).digest('hex');
fs.mkdirSync(pub);fs.writeFileSync(path.join(pub,'a.html'),'A');fs.writeFileSync(path.join(pub,'b.html'),'B');fs.writeFileSync(path.join(root,'a.html'),'A source');
const original={schema:'geometry-reviewed-public-routes-v1',total:2,samePathRoutes:['a.html'],publicRoutes:{'a.html':H('A'),'b.html':H('B')}};
const run=(x,src=[])=>verify(root,pub,x,src);
let tests=0;
try {
 const source=[];const result=run(original,source);assert.deepEqual([...result.keys()],['b.html']);assert.deepEqual(source,[path.join(root,'a.html')]);tests++;
 const cases=[
  ['schema',r=>r.schema='other'],
  ['route count',r=>r.total=3],
  ['raw duplicates',r=>r.samePathRoutes.push('a.html')],
  ['private metadata',r=>r.source_hash='hidden'],
  ['empty digest',r=>r.publicRoutes['b.html']=''],
  ['wrong public digest',r=>r.publicRoutes['b.html']=H('X')],
  ['unsafe traversal',r=>{delete r.publicRoutes['b.html'];r.publicRoutes['../a.html']=H('A source')}],
  ['unsafe Windows path',r=>{delete r.publicRoutes['b.html'];r.publicRoutes['foo\\b.html']=H('B')}],
  ['missing route',r=>{delete r.publicRoutes['b.html'];r.publicRoutes['missing.html']=H('B')}],
  ['unknown same path',r=>r.samePathRoutes.push('missing.html')],
  ['missing source twin',r=>r.samePathRoutes.push('b.html')],
  ['unsupported extension',r=>{delete r.publicRoutes['b.html'];r.publicRoutes['b.txt']=H('B')}]
 ];
 for(const [name,edit] of cases){const r=structuredClone(original);edit(r);assert.throws(()=>run(r),undefined,name);tests++}
 fs.symlinkSync(path.join(pub,'b.html'),path.join(pub,'symlink.html'));const r=structuredClone(original);delete r.publicRoutes['b.html'];r.publicRoutes['symlink.html']=H('B');assert.throws(()=>run(r));tests++;
 console.log(tests,'public-route receipt controls passed')
} finally {fs.rmSync(root,{recursive:true,force:true})}

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const {receipt,changed}=require('./capture-polymythcal-replay-receipt.cjs');
const stamp={sha:'0'.repeat(40),run:'49472772711',attempt:'1'};
function sandbox(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'calendar-replay-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const structured=path.join(root,'structured.json');
  const put=(rel,data)=>{const f=path.join(root,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);};
  const get=(phase,outcome)=>receipt({root,structured,phase,outcome,...stamp});
  return {root,structured,put,get};
}
test('hashes/counts match exact inputs; private values never appear in receipt',t=>{
  const {put,get}=sandbox(t);
  const data=Buffer.from(JSON.stringify({events:[{title:'PRIVATE_TEST_SENTINEL',token:'NEVER_EXPOSE_ME'}],count:1})+'\n');
  put('data/polymyth-seminar-events.json',data);put('structured.json',data);
  const r=get('before','not-started'); const e=r.files['canonical-editorial'];
  assert.equal(e.state,'present');
  assert.equal(e.sha256,crypto.createHash('sha256').update(data).digest('hex'));
  assert.equal(e.rawBytes,data.length);assert.equal(e.gzipBytes,zlib.gzipSync(data,{level:9}).length);
  assert.equal(e.listCounts.events,1);assert.equal(e.declaredCount,1);
  assert.deepEqual(r.files['structured-input'],e);
  assert.doesNotMatch(JSON.stringify(r),/PRIVATE_TEST_SENTINEL|NEVER_EXPOSE_ME/);
});
test('a failed publication distinguishes old, updated, created, removed and absent files',t=>{
  const {root,put,get}=sandbox(t);
  put('data/polymyth-seminar-events.json','{"events":[]}');
  put('polymythseminars/browse.json','{"events":[1]}');
  put('polymythseminars/watchlist.json','{"items":[]}');
  const before=get('before','not-started');
  put('polymythseminars/browse.json','{"events":[1,2]}');
  put('polymythseminars/browse-compact-v2.json','{"events":[1,2]}');
  fs.unlinkSync(path.join(root,'polymythseminars/watchlist.json'));
  const after=get('after','failure'), diff=changed(before,after);
  assert.equal(after.outcome,'failure');
  assert.equal(diff['canonical-editorial'],'same-bytes');
  assert.equal(diff['legacy-chronology'],'changed-bytes');
  assert.equal(diff['compact-chronology'],'created');
  assert.equal(diff['legacy-monitoring'],'removed');
  assert.equal(diff['compact-monitoring'],'missing-both');
  assert.equal(after.files['legacy-chronology'].listCounts.events,2);
});
test('invalid and symbolic files are never silently treated as complete',t=>{
  const {root,put,get}=sandbox(t);
  put('secret.json','{"events":[{"private":"SECRET-MARKER"}]}');
  put('polymythseminars/browse.json','not json SECRET-MARKER');
  fs.symlinkSync(path.join(root,'secret.json'),path.join(root,'polymythseminars/watchlist.json'));
  const before=get('before','not-started'),after=get('after','failure');
  assert.equal(after.files['legacy-chronology'].jsonState,'invalid');
  assert.equal(after.files['legacy-monitoring'].state,'refused');
  assert.equal(changed(before,after)['legacy-monitoring'],'unknown');
  assert.doesNotMatch(JSON.stringify(after),/SECRET-MARKER/);
});
test('reused run identifiers do not authorize merging unsuitable receipts',t=>{
  const {root,structured,get}=sandbox(t);
  const b=get('before','not-started'),a=get('after','success');
  for(const [key,value] of [['headSha','1'.repeat(40)],['runId','3'],['runAttempt','2'],['phase','before']])
    assert.throws(()=>changed(b,{...a,[key]:value}),/Mismatched/);
  assert.throws(()=>receipt({root,structured,phase:'before',outcome:'success',...stamp}),/Invalid replay/);
  assert.throws(()=>receipt({root,structured,phase:'after',outcome:'success',...stamp,run:'arbitrary secret'}),/Invalid replay/);
});

'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const {loadPreservedDownloads, verifyPreservedDownloads} = require('./lib/preserved-public-downloads');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'seminar-preservation-'));
const put = (name, data) => { const p = path.join(root, name); fs.mkdirSync(path.dirname(p), {recursive:true}); fs.writeFileSync(p, data); };
try {
  const b = Buffer.from('Already public, withdrawn history stays withdrawn.\n');
  const row = {path:'polymyth/research/download.txt', source:'data/futureproofing/frozen.txt', bytes:b.length, sha256:crypto.createHash('sha256').update(b).digest('hex')};
  put(row.source, b); put('data/futureproofing/preserved-public-downloads.json', JSON.stringify({schema:'seminarschools-preserved-public-downloads-v1', files:[row]}));
  let records = loadPreservedDownloads(root);
  assert.match(verifyPreservedDownloads(root, path.join(root,'public'), records).join('\n'), /Missing original/);
  put('public/'+row.path,b);
  assert.deepEqual(verifyPreservedDownloads(root,path.join(root,'public'),records),[]);
  put('_redirects', '/'+row.path+' /projects/research/ 302!\n');
  assert.match(verifyPreservedDownloads(root,path.join(root,'public'),records).join('\n'), /Forced redirect/);
  put('_redirects',''); put('public/'+row.path,'new private notes');
  assert.match(verifyPreservedDownloads(root,path.join(root,'public'),records).join('\n'), /bytes changed/);
  put(row.source,'new private notes');
  assert.throws(() => loadPreservedDownloads(root), /publication bytes changed/);
  console.log('Public download regression checks passed: missing file, valid snapshot, forced redirect, changed output, changed source.');
} finally { fs.rmSync(root,{recursive:true,force:true}); }

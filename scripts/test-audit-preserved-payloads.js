'use strict';
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {readArchivePath,readPreservedPayload}=require('./lib/preserved-payload'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'preserved-payload-test-'));let checks=0;
const write=(name,value)=>fs.writeFileSync(path.join(root,name),typeof value==='object'&&!Buffer.isBuffer(value)?JSON.stringify(value):value);
try{
 const basis=Buffer.from('Alpha 漢字\nBeta\nOmega\n'),target=Buffer.from('Alpha 漢字\nRestored فارسی\nOmega\n');write('basis.txt',basis);
 const start=basis.indexOf(Buffer.from('Beta')),stop=start+4,recipe={basis:'basis.txt',basis_sha256:sha(basis),sha256:sha(target),bytes:target.length,operations:[[start,stop,Buffer.from('Restored فارسی').toString('base64')]]};
 write('alias.json',{schema:'lossless-payload-reference-v1',target:'basis.txt',sha256:sha(basis),bytes:basis.length});assert.deepEqual(readArchivePath(root,'alias.json'),basis);checks++;
 write('delta.json',{schema:'lossless-payload-byte-splices-v1',...recipe});assert.deepEqual(readArchivePath(root,'delta.json'),target);checks++;
 write('bundle.json',{schema:'historical-byte-splices-v1',recipes:{exact:recipe}});assert.deepEqual(readPreservedPayload(root,{encoding:'byte-splices-v1',path:'bundle.json',key:'exact'},sha(target)),target);checks++;
 write('cycle.json',{schema:'lossless-payload-reference-v1',target:'cycle.json',sha256:sha(basis),bytes:basis.length});assert.throws(()=>readArchivePath(root,'cycle.json'),/Cyclic/);checks++;
 assert.throws(()=>readArchivePath(root,'../escape.txt'),/escapes/);checks++;
 write('wrong.json',{schema:'lossless-payload-reference-v1',target:'basis.txt',sha256:'0'.repeat(64),bytes:basis.length});assert.throws(()=>readArchivePath(root,'wrong.json'),/mismatch/);checks++;
 write('invalid.json',{schema:'lossless-payload-byte-splices-v1',...recipe,operations:[[stop,start,'']]});assert.throws(()=>readArchivePath(root,'invalid.json'),/Invalid/);checks++;
 write('basis.txt',Buffer.from('tampered'));assert.throws(()=>readArchivePath(root,'delta.json'),/basis mismatch/);checks++;
 console.log(JSON.stringify({passed:checks,scope:'Independent Unicode byte reconstruction and rejection of cycles, escapes, digest tampering, invalid intervals and changed delta bases'}));
}finally{fs.rmSync(root,{recursive:true,force:true});}

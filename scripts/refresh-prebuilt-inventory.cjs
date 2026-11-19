'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),files=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
const p=path.join(dir,e.name);if(e.isSymbolicLink())throw Error('No symlinks in public');
if(e.isDirectory())walk(p);else if(e.isFile()){const b=fs.readFileSync(p);files.push({path:path.relative(root,p).split(path.sep).join('/'),bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')});}
else throw Error('Unexpected public file type');}}
walk(path.join(root,'public'));files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
fs.writeFileSync(path.join(root,'PUBLIC_FILES_SHA256.json'),JSON.stringify({schema:'seminarschools-prebuilt-public-inventory-v1',count:files.length,total_bytes:files.reduce((s,r)=>s+r.bytes,0),files},null,2)+'\n');
console.log('Updated prebuilt inventory for '+files.length+' public files.');

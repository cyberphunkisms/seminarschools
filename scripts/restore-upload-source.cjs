'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
require('./grammarlogic/build.cjs');
const root=path.resolve(__dirname,'..'),m=require('./grammarlogic/manifest.cjs').sources(JSON.parse(fs.readFileSync(path.join(root,'SOURCE_RESTORE_MANIFEST.json'),'utf8')));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function target(name){if(typeof name!=='string'||name.includes('\\')||name.includes(':')||name.startsWith('/')||name.split('/').some(p=>!p||p==='.'||p==='..'))throw Error('Unsafe source path');return path.join(root,name);}
function install(row,b){if(b.length!==row.bytes||sha(b)!==row.sha256)throw Error('Source bytes differ '+row.path);const dest=target(row.path);if(fs.existsSync(dest))return;fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b,{flag:'wx'});}
let restored=0;const need=m.packed.some(r=>!fs.existsSync(target(r.path)));
if(need){const raw=fs.readFileSync(target(m.payload));if(raw.length!==m.payload_bytes||sha(raw)!==m.payload_sha256)throw Error('Source payload checksum differs');const b=zlib.brotliDecompressSync(raw);if(b.subarray(0,10).toString()!=='SSSOURCE1\n')throw Error('Source payload header differs');let at=10;for(const row of m.packed){if(at+12>b.length)throw Error('Truncated source record');const pn=b.readUInt32BE(at),n=Number(b.readBigUInt64BE(at+4));at+=12;if(at+pn+n>b.length)throw Error('Truncated source bytes');const name=b.subarray(at,at+pn).toString();at+=pn;if(name!==row.path||n!==row.bytes)throw Error('Source record differs');const missing=!fs.existsSync(target(row.path));install(row,b.subarray(at,at+n));if(missing)restored++;at+=n;}if(at!==b.length)throw Error('Unexpected source payload tail');}
let pending=m.aliases.filter(r=>!fs.existsSync(target(r.path)));
while(pending.length){let progressed=0;const next=[];for(const row of pending){const from=target(row.from);if(!fs.existsSync(from)){next.push(row);continue;}install(row,fs.readFileSync(from));restored++;progressed++;}if(!progressed)throw Error('Unresolved source copies');pending=next;}
console.log('Restored '+restored+' source files; existing local edits were retained.');

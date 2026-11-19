'use strict';
// Private historical variants can share identical snapshots or exact byte
// deltas. Current canonical sources and editable masters remain direct files.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function inside(root,relative){const p=path.resolve(root,relative);if(p!==path.resolve(root)&&!p.startsWith(path.resolve(root)+path.sep))throw Error('Archive path escapes its root');return p;}
function readArchivePath(root,relative,seen=new Set(),historical=false){
 if(seen.has(relative))throw Error('Cyclic preserved payload reference');seen.add(relative);
 const raw=historical?require('./bookwormcard-wording-release-binding').readPredecessorPath(root,relative):fs.readFileSync(inside(root,relative));
 if(raw.subarray(0,200).includes(Buffer.from('lossless-payload-'))){
  const r=JSON.parse(raw);if(r.schema==='lossless-payload-reference-v1'){
   const value=readArchivePath(root,r.target,seen,true);if(value.length!==r.bytes||sha(value)!==r.sha256)throw Error('Preserved snapshot alias mismatch '+relative);return value;
  }
  if(r.schema==='lossless-payload-byte-splices-v1'){
   const basis=readArchivePath(root,r.basis,seen,true);if(sha(basis)!==r.basis_sha256)throw Error('Preserved snapshot basis mismatch '+relative);
   const pieces=[];let cursor=0;
   for(const [start,stop,value]of r.operations){if(!Number.isInteger(start)||!Number.isInteger(stop)||start<cursor||stop<start||stop>basis.length)throw Error('Invalid snapshot splice');pieces.push(basis.subarray(cursor,start),Buffer.from(value,'base64'));cursor=stop;}
   pieces.push(basis.subarray(cursor));const value=Buffer.concat(pieces);if(value.length!==r.bytes||sha(value)!==r.sha256)throw Error('Preserved snapshot reconstruction mismatch '+relative);return value;
  }
 }
 return raw;
}
const bundles=new Map();
function readPreservedPayload(root,record,expected){
 let value;
 if(record.encoding==='byte-splices-v1'){
  const p=inside(root,record.path),stat=fs.statSync(p),key=p+'\0'+stat.size+'\0'+stat.mtimeMs;
  if(!bundles.has(key)){const b=JSON.parse(fs.readFileSync(p));if(b.schema!=='historical-byte-splices-v1')throw Error('Unknown historical delta bundle');bundles.set(key,b);}
  const recipe=bundles.get(key).recipes[record.key];if(!recipe)throw Error('Missing historical byte recipe '+record.key);
  const basis=readArchivePath(root,recipe.basis,new Set(),true);if(sha(basis)!==recipe.basis_sha256)throw Error('Historical delta basis changed '+recipe.basis);
  const pieces=[];let previous=0;
  for(const [start,stop,encoded]of recipe.operations){if(!Number.isInteger(start)||!Number.isInteger(stop)||start<previous||stop<start||stop>basis.length)throw Error('Invalid historical delta bounds');pieces.push(basis.subarray(previous,start),Buffer.from(encoded,'base64'));previous=stop;}
  pieces.push(basis.subarray(previous));value=Buffer.concat(pieces);
  if(value.length!==recipe.bytes||sha(value)!==recipe.sha256)throw Error('Historical delta reconstruction mismatch '+record.key);
 }else value=readArchivePath(root,record.path,new Set(),true);
 if(expected&&sha(value)!==expected)throw Error('Preserved payload SHA mismatch '+record.path);
 return value;
}
module.exports={readArchivePath,readPreservedPayload};

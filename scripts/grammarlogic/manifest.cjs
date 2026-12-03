'use strict';
const fs=require('node:fs');
const path=require('node:path');
const prefix='public/grammarlogic/';
function rows() {
  const pages=JSON.parse(fs.readFileSync(path.join(__dirname,'expected-output.json'))).files;
  if (!pages.length) throw Error('Missing Grammar Logic inventory');
  const seen=new Set();
  return pages.map(([relative,bytes,sha256])=>{
    if (typeof relative!=='string' || relative.split('/').some(p=>!p||p==='.'||p==='..') ||
        !/^[A-Za-z0-9_./-]+$/.test(relative) || seen.has(relative) || !Number.isSafeInteger(bytes) ||
        bytes<1 || !/^[0-9a-f]{64}$/.test(sha256)) throw Error('Invalid Grammar Logic inventory record');
    seen.add(relative);return {path:prefix+relative,bytes,sha256};
  });
}
exports.publicInventory = base => {
  const files=base.files.filter(r=>!r.path.startsWith(prefix)).concat(rows());
  return {...base, count:files.length,total_bytes:files.reduce((n,r)=>n+r.bytes,0),files};
};
exports.sources = base => {
  const aliases=base.aliases.filter(r=>!r.path.startsWith('grammarlogic/')).map(r=>{
    // Preserve the original editions of independent public resource routes.
    if (r.from.startsWith(prefix)) return {...r,from:'public/'+r.path};
    return r;
  });
  for(const r of rows()) aliases.push({...r,path:r.path.slice(7),from:r.path});
  return {...base,aliases};
};

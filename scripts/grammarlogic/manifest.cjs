'use strict';
const fs=require('node:fs');
const path=require('node:path');
const prefix='public/grammarlogic/';
function rows(pages = JSON.parse(fs.readFileSync(path.join(__dirname,'expected-output.json'))).files) {
  if (!pages.length) throw Error('Missing Grammar Logic inventory');
  const seen=new Set();
  return pages.map(([relative,bytes,sha256])=>{
    if (typeof relative!=='string' || relative.split('/').some(p=>!p||p==='.'||p==='..') ||
        !/^[A-Za-z0-9_./-]+$/.test(relative) || seen.has(relative) || !Number.isSafeInteger(bytes) ||
        bytes<1 || !/^[0-9a-f]{64}$/.test(sha256)) throw Error('Invalid Grammar Logic inventory record');
    seen.add(relative);return {path:prefix+relative,bytes,sha256};
  });
}
exports.publicInventory = (base, reviewed) => {
  const files=base.files.filter(r=>!r.path.startsWith(prefix)).concat(rows(reviewed));
  return {...base, count:files.length,total_bytes:files.reduce((n,r)=>n+r.bytes,0),files};
};
exports.sources = (base, reviewed) => {
  const aliases=base.aliases.filter(r=>!r.path.startsWith('grammarlogic/')).map(r=>{
    // Preserve the original editions of independent public resource routes.
    if (!reviewed && r.from.startsWith(prefix)) return {...r,from:'public/'+r.path};
    return r;
  });
  for(const r of rows(reviewed)) aliases.push({...r,path:r.path.slice(7),from:r.path});
  return {...base,aliases};
};

if (require.main === module) {
  const {reviewed, publicInventory, sources} = JSON.parse(fs.readFileSync(0, 'utf8'));
  const nextPublic = exports.publicInventory(publicInventory, reviewed);
  const nextSources = exports.sources(sources, reviewed);
  function ordered(original, proposed) {
    const next = new Map(proposed.map(row => [row.path, row]));
    if (original.length === proposed.length && original.every(row => {
      const candidate = next.get(row.path);
      return candidate && candidate.bytes === row.bytes && candidate.sha256 === row.sha256 && candidate.from === row.from;
    })) return original;
    return proposed.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  }
  nextPublic.files = ordered(publicInventory.files, nextPublic.files);
  nextSources.aliases = ordered(sources.aliases, nextSources.aliases);
  process.stdout.write(JSON.stringify([nextPublic, nextSources]));
}

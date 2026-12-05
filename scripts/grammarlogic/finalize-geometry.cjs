'use strict';
const fs=require('node:fs'),path=require('node:path');
const {applyGeometryToHtml,routeTypeFor}=require('../apply-visible-geometry.js');
const root=path.resolve(process.argv[2] || '');
if (path.basename(root)!=='grammarlogic' || !fs.existsSync(path.join(root,'catalog.json'))) {
  throw new Error('Supply the reviewed Grammar Logic course directory.');
}
const buildPaths=new Set();
function scoped(dir) {
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const p=path.join(dir,e.name);
    if(e.isSymbolicLink()) throw new Error('Unexpected linked course member');
    if(e.isDirectory()) scoped(p);
    else if(e.isFile() && e.name.endsWith('.html'))buildPaths.add(p);
  }
}
for(const dir of ['games','practice','pages'])scoped(path.join(root,dir));
let updated=0;
const changes=[];
for(const p of [...buildPaths].sort()){
  const relative='grammarlogic/'+path.relative(root,p).split(path.sep).join('/');
  const source=fs.readFileSync(p,'utf8');
  routeTypeFor(relative,source);
  const next=applyGeometryToHtml(source,relative);
  if(next!==source)changes.push([p,next]);
}
for(const [p,next] of changes){
  fs.writeFileSync(p,next,'utf8');updated++;
}
console.log(`Grammar Logic geometry: ${updated} changed of ${buildPaths.size} generated HTML pages.`);

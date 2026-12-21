const {applyGeometryToHtml}=require('../../scripts/apply-visible-geometry.js');
const fs=require('node:fs'),path=require('node:path');
for(const name of ['gif/index.html','gif/jimcathy/index.html']){
 const p=path.join(process.argv[2],name);
 const s=applyGeometryToHtml(fs.readFileSync(p,'utf8'),name);
 if(!s.includes('data-geometry-seed')||!s.includes('/gif/player.js'))throw Error(name);
 fs.writeFileSync(p,s);
}

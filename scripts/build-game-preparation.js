'use strict';
const fs=require('fs'),path=require('path');
const {parseDeclaredArray}=require('./lib/parse-seed-with-addenda');
const root=path.resolve(__dirname,'..');
const entries=parseDeclaredArray(fs.readFileSync(path.join(root,'polymyth/bookwormburrows/index.html'),'utf8'),'const SEED');
const owner=entries.find(e=>e.id==='dm-047');
const marker='GAME PREPARATION ACROSS ALL VERSIONS, 2026-11-14.';
if(!owner||owner.b.split(marker).length!==2)throw Error('Shared game preparation owner missing or duplicated');
const rule=marker+owner.b.split(marker)[1];
fs.writeFileSync(path.join(root,'games/preparation.txt'),rule.trim()+'\n');
for(const relative of ['games/index.html','games/scramble-for-africa/index.html','Archipelagos/index.html','bbinvite/guide/index.html','bookwormcard/guide/index.html','polymyth/dmboard/index.html']){
 const p=path.join(root,relative);let text=fs.readFileSync(p,'utf8');
 text=text.replace(/<p id="shared-game-preparation">[\s\S]*?<\/p>\s*/g,'');
 if(!text.includes('href="/games/preparation.txt"')){
  const closing=text.includes('</main>')?'</main>':'</body>';
  if(!text.includes(closing))throw Error('Missing page body in '+relative);
  text=text.replace(closing,'<p id="shared-game-preparation"><a href="/games/preparation.txt">Prepare the game and check obvious solutions</a></p>\n'+closing);
 }
 fs.writeFileSync(p,text);
}
console.log('Shared game preparation generated from BB dm-047.');


'use strict';

const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const bytes=fs.readFileSync(path.join(root,'data/futureproofing/dm-v57-public-asset-transition.json'));
if(sha(bytes)!=='b7435f21290f07770bedb03c7b807a617318e37e08e82e89974c6884a99a2efa') throw Error('Dominium Mundi asset transition receipt changed');
const transition=JSON.parse(bytes);
if(transition.schema!=='dm-v57-public-asset-transition-v1'||transition.predecessor_version!==57||
   transition.predecessor_archive_sha256!=='0c6fcc32455e86c95e5832cc1d5081375d27d7cb1b5e47f85a82e8c315ce72a8') throw Error('Invalid Dominium Mundi predecessor');

function exactAsset(row,filename,size) {
  return row?.bytes===size && sha(fs.readFileSync(filename))===row.sha256;
}

module.exports={transition,exactAsset};

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const key='multiverse_hosted_css_continuity',route='modules/multiverse/index.html',prefix='modules/assets/multiverse/hosted-css/';
const before='536ad4edc722ca76bae2655133f34c0a54ab0befb2ae2dea2c4bef8d750e4b9d',after='2e1e54bed0499d17245734a2907d4353e857082e524b93fcadf1527daa03cf2d';
const assets={'f386bd87e4ad62435c10b44f0d57b04c92a288c21d178a85d27dcfa69ef0e0a2.png':3110771,'fddf8ba46151b7c56ab674e745abb99da41bbdfce51678de105443b3ad1335d5.png':3247121};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function reverse(rel,current,publicRoot,marker){
 assert.equal(rel,route);assert.equal(sha(current),after,'Multiverse hosted successor differs');assert.deepEqual(marker[key],{[route]:{before,after}});assert.equal(marker.asset_digests[route],after);
 for(const [name,bytes] of Object.entries(assets)){
  const rp=prefix+name,f=path.resolve(publicRoot,rp);
  assert(f.startsWith(publicRoot+path.sep)&&fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Unsafe hosted image '+rp);
  const data=fs.readFileSync(f);assert.equal(data.length,bytes);assert.equal(sha(data)+'.png',name);assert.equal(marker.asset_digests[rp],name.slice(0,-4));
  const url='/'+rp;assert.equal(current.split(url).length,2,'Hosted image URL not unique');current=current.replace(url,'data:image/png;base64,'+data.toString('base64'));
 }
 assert.equal(sha(current),before,'Multiverse hosted inverse differs');return current;
}
module.exports={key,route,prefix,assets,before,after,reverse};

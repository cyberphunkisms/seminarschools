'use strict';
// Compose the late repair with every exact prior native owner; no prior
// reader/runtime assertion is waived when a stylesheet or HTML successor exists.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const H=__dirname, sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const manifestBytes=fs.readFileSync(path.join(H,'manifest.json')), M=JSON.parse(manifestBytes);
function safe(base,rel){assert(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'),rel);const p=path.resolve(base,rel);assert(p.startsWith(base+path.sep)&&fs.realpathSync(p)===p&&fs.lstatSync(p).isFile(),rel);return p;}
function validateFinal(base=path.resolve(H,'../../..')){
 const marker=JSON.parse(fs.readFileSync(safe(base,'public/site-release.json'),'utf8'));
 if(!marker.layout_continuity)return new Map();
 assert.equal(marker.layout_continuity.manifest_sha256,sha(manifestBytes));
 const previous=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(H,'previous-owners.json.gz'))));
 const map=new Map(),late=require('../final-route-lineage/validate.cjs').validateFinal(base);
 for(const [rel,r] of Object.entries(M.rows)){
  const key='public/'+rel,successor=late.get(key);
  if(successor)assert.equal(successor.before,r.after,'Final route is not the exact layout successor '+key);
  assert.equal(sha(successor?successor.previous:fs.readFileSync(safe(base,key))),r.after,'Layout successor mismatch '+key);
  assert.equal(marker.asset_digests[rel],successor?successor.after:r.after,'Layout marker mismatch '+key);
  const p=previous[key];if(p!==undefined)assert.equal(sha(p),r.before,'Layout inverse predecessor mismatch '+key);
  map.set(key,{...r,previous:p});
 }
 for(const key of Object.keys(previous))assert(map.has(key),key);
 for(const [rel,r] of Object.entries(M.source))assert.equal(sha(fs.readFileSync(safe(base,rel))),r.after,'Layout editable-source mismatch '+rel);
 return map;
}
module.exports={validateFinal};

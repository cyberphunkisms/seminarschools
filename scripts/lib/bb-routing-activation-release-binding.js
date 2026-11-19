'use strict';
// Bind this scoped retrieval repair after the preceding complete archive.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'../..'),KEY='bb_routing_activation_2026_10_29';
const BASE='42e145e6158c4149c53c9122e322dfe30a02c984fdf2906257fe2db4ad185f3e';
const ID='libfile_08b0551ef0b0819190a92a05888c2118';
const V37_MANIFEST_SHA='d383a1c09115c80eb56914e4e4848783bcb82b56d25e45bffeed83e64512cce3';
const V37_PREFIX_RECIPE_SHA='0dcb8b01f42b77099d8367fb6b6d22b04043d83a4c14295cf9c2a45218ccc0da';
const V37_MANIFEST_RECOVERY='data/futureproofing/bb-routing-v37-release-manifest-recovery.json';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function inside(root,rel){const p=path.resolve(root,rel);if(!p.startsWith(path.resolve(root)+path.sep))throw Error('BB routing path escapes archive');return p;}
function amendment(m){const u=m?.[KEY];if(!u)return null;if(u.schema!=='bb-routing-activation-update-v1'||u.input_version!==37||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!==ID)throw Error('BB routing predecessor mismatch');return u;}
let cached;
function receipt(m,root=ROOT){
 const u=amendment(m);if(!u)return null;const p=inside(root,u.receipt_path),stat=fs.statSync(p),key=[p,stat.size,stat.mtimeMs,u.receipt_sha256].join('\0');
 if(cached?.key===key)return cached.value;
 const raw=fs.readFileSync(p);if(sha(raw)!==u.receipt_sha256)throw Error('BB routing receipt changed');const c=JSON.parse(raw);
 if(c.schema!=='bb-routing-activation-preservation-v1'||c.input_version!==37||c.predecessor_sha256!==BASE||c.canonical_archive_library_file_id!==ID)throw Error('BB routing receipt identity mismatch');
 cached={key,value:c};return c;
}
function readPredecessorPath(root,relative){
 const m=JSON.parse(fs.readFileSync(inside(root,'RELEASE_MANIFEST.json'))),c=receipt(m,root),r=c?.changes.find(r=>r.path===relative);
 if(!r)return fs.readFileSync(inside(root,relative));let raw=fs.readFileSync(inside(root,r.storage_path));
 if(r.storage_encoding==='bb-routing-byte-splices-v1'){
  const recipe=JSON.parse(raw),basis=fs.readFileSync(inside(root,recipe.basis));
  if(recipe.schema!==r.storage_encoding||sha(basis)!==recipe.basis_sha256)throw Error('BB predecessor basis changed '+relative);
  const chunks=[];let cursor=0;for(const [a,b,value]of recipe.operations){if(!Number.isInteger(a)||!Number.isInteger(b)||a<cursor||b<a||b>basis.length)throw Error('Invalid BB predecessor splice');chunks.push(basis.subarray(cursor,a),Buffer.from(value,'base64'));cursor=b;}chunks.push(basis.subarray(cursor));raw=Buffer.concat(chunks);
 }else if(r.storage_encoding==='bb-routing-copy-chunks-v1'){
  const recipe=JSON.parse(raw),basis=fs.readFileSync(inside(root,recipe.basis));
  if(recipe.schema!==r.storage_encoding||sha(basis)!==recipe.basis_sha256)throw Error('BB predecessor chunk basis changed '+relative);
  raw=Buffer.concat(recipe.segments.map(s=>{if(typeof s==='string')return Buffer.from(s,'base64');if(!Array.isArray(s)||s.length!==2||!Number.isInteger(s[0])||!Number.isInteger(s[1])||s[0]<0||s[1]<s[0]||s[1]>basis.length)throw Error('Invalid BB predecessor chunk');return basis.subarray(s[0],s[1]);}));
 }else if(r.storage_encoding==='bb-routing-manifest-prefix-v1'){
  const recipe=JSON.parse(raw),basis=fs.readFileSync(inside(root,recipe.basis));
  if(recipe.schema!==r.storage_encoding||recipe.basis!=='RELEASE_MANIFEST.json'||!Number.isInteger(recipe.prefix_bytes)||recipe.prefix_bytes<0||recipe.prefix_bytes>basis.length)throw Error('Invalid BB predecessor manifest recipe');
  const originalRecipe=sha(raw)===V37_PREFIX_RECIPE_SHA;
  raw=Buffer.concat([basis.subarray(0,recipe.prefix_bytes),Buffer.from(recipe.suffix_base64,'base64')]);
  // Later releases can change the mutable prefix. Decode the authentic v36
  // basis and preserved v37 addition, with the original target digest below.
  if(originalRecipe&&relative==='RELEASE_MANIFEST.json'&&r.before_sha256===V37_MANIFEST_SHA&&sha(raw)!==V37_MANIFEST_SHA&&fs.existsSync(inside(root,V37_MANIFEST_RECOVERY))){
   raw=require('./bookwormcard-combined-release-binding').decode(root,V37_MANIFEST_RECOVERY);
  }
 }
 if(raw.length!==r.before_bytes||sha(raw)!==r.before_sha256)throw Error('BB routing predecessor payload changed '+relative);return raw;
}
function currentArtifactHash(m,relative,expected){const c=receipt(m);if(!c)return expected;const r=c.changes.find(r=>r.path===relative&&r.before_sha256===expected);return r?.after_sha256||expected;}
function projectedManifest(m){const c=receipt(m);if(!c)return m;const prior=JSON.parse(readPredecessorPath(ROOT,'RELEASE_MANIFEST.json')),view={...m};delete view[KEY];if(!require('node:util').isDeepStrictEqual(view,prior))throw Error('Unlisted BB routing metadata change');return prior;}
function currentPublicDebt(m,tree,bytes){const c=receipt(m);return !!c&&c.public_after.tree_sha256===tree&&c.public_after.bytes===bytes;}
function authorizedPublicAsset(m,relative,bytes){const c=receipt(m),r=c?.changes.find(r=>r.path==='public/'+relative);return !!r&&r.after_bytes===bytes&&sha(fs.readFileSync(inside(ROOT,r.path)))===r.after_sha256;}
module.exports={KEY,BASE,ID,amendment,receipt,readPredecessorPath,currentArtifactHash,projectedManifest,currentPublicDebt,authorizedPublicAsset};

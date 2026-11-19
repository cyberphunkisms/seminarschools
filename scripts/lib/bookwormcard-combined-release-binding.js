'use strict';
// Preserve the preceding two-PDF stage while exposing one current document.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const KEY='bookwormcard_combined_2026_10_29';
const BASE='15efa350b3a748b5770400eadc940175752284fdadfb69cba72909df6c2858b6';
const ROOT=path.resolve(__dirname,'../..');
const routing=require('./bb-routing-activation-release-binding');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function inside(root,relative){const p=path.resolve(root,relative);if(!p.startsWith(path.resolve(root)+path.sep))throw Error('Card revision path escapes archive');return p;}
function amendment(m){const u=m?.[KEY];if(!u)return null;if(u.schema!=='bookwormcard-combined-document-v1'||u.input_version!==36||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!=='libfile_08b0551ef0b0819190a92a05888c2118')throw Error('Card revision predecessor mismatch');return u;}
function receipt(m,root=ROOT){const u=amendment(m);if(!u)return null;const raw=fs.readFileSync(inside(root,u.receipt_path));if(sha(raw)!==u.receipt_sha256)throw Error('Card revision receipt changed');const c=JSON.parse(raw);if(c.input_version!==36||c.predecessor_sha256!==BASE||c.schema!=='bookwormcard-combined-preservation-v1')throw Error('Card revision receipt identity mismatch');return c;}
function decode(root,relative,seen=new Set()){
 if(seen.has(relative))throw Error('Cyclic card snapshot');seen.add(relative);
 const raw=fs.readFileSync(inside(root,relative));if(!raw.subarray(0,200).includes(Buffer.from('lossless-payload-')))return raw;
 const r=JSON.parse(raw);let value;
 if(r.schema==='lossless-payload-reference-v1')value=decode(root,r.target,seen);
 else if(r.schema==='lossless-payload-json-overlay-v1'){
  const basis=decode(root,r.basis,seen);if(sha(basis)!==r.basis_sha256)throw Error('Card JSON snapshot basis changed');
  const data={...JSON.parse(basis),...r.set};for(const key of r.remove)delete data[key];
  const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
  value=Buffer.from(JSON.stringify(sorted(data),null,2)+'\n');
 }
 else if(r.schema==='lossless-payload-byte-splices-v1'){
  const basis=decode(root,r.basis,seen);if(sha(basis)!==r.basis_sha256)throw Error('Card snapshot basis changed');let cursor=0;const parts=[];
  for(const [a,b,s]of r.operations){if(!Number.isInteger(a)||!Number.isInteger(b)||a<cursor||b<a||b>basis.length)throw Error('Invalid card snapshot delta');parts.push(basis.subarray(cursor,a),Buffer.from(s,'base64'));cursor=b;}
  parts.push(basis.subarray(cursor));value=Buffer.concat(parts);
 }else return raw;
 if(value.length!==r.bytes||sha(value)!==r.sha256)throw Error('Card snapshot reconstruction changed');return value;
}
let cache;
function state(root=ROOT){const p=inside(root,'RELEASE_MANIFEST.json');if(!fs.existsSync(p))return {c:null,rows:new Map()};const st=fs.statSync(p),key=[p,st.size,st.mtimeMs].join('\0');if(cache?.key===key)return cache;const m=JSON.parse(fs.readFileSync(p)),c=receipt(m,root);return cache={key,m,c,rows:new Map((c?.changes||[]).map(r=>[r.path,r]))};}
function readPredecessorPath(root,relative){const {rows}=state(root),r=rows.get(relative);if(!r)return routing.readPredecessorPath(root,relative);const raw=decode(root,r.storage_path);if(raw.length!==r.before_bytes||sha(raw)!==r.before_sha256)throw Error('Changed v36 predecessor bytes '+relative);return raw;}
function currentArtifactHash(m,relative,expected){const c=receipt(m),r=c?.changes.find(r=>r.path===relative&&r.before_sha256===expected);return routing.currentArtifactHash(m,relative,r?.after_sha256||expected);}
function projectedManifest(m){m=routing.projectedManifest(m);const c=receipt(m);if(!c)return m;const before=JSON.parse(readPredecessorPath(ROOT,'RELEASE_MANIFEST.json')),current={...m};delete current[KEY];if(!require('node:util').isDeepStrictEqual(current,before))throw Error('Unlisted card revision metadata change');return before;}
function currentPublicDebt(m,tree,bytes){if(routing.currentPublicDebt(m,tree,bytes))return true;const c=receipt(m);return !!c&&c.public_after.tree_sha256===tree&&c.public_after.bytes===bytes;}
function authorizedPublicAsset(m,relative,bytes){if(routing.authorizedPublicAsset(m,relative,bytes))return true;const c=receipt(m);if(!c)return false;const r=c.changes.find(r=>r.path==='public/'+relative);return !!r&&r.after_bytes===bytes&&sha(fs.readFileSync(inside(ROOT,r.path)))===r.after_sha256;}
module.exports={KEY,BASE,amendment,receipt,readPredecessorPath,currentArtifactHash,projectedManifest,currentPublicDebt,authorizedPublicAsset,decode};

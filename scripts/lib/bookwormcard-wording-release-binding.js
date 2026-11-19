'use strict';
// Keep the current card revision and the earlier verified stages distinct.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const KEY='bookwormcard_wording_2026_10_29';
const BASE='73558fc50aca694fcaefbef1616347d34b15c9585bc38812c883fd506b6ceb70';
const ROOT=path.resolve(__dirname,'../..');
const combined=require('./bookwormcard-combined-release-binding');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function inside(root,relative){const p=path.resolve(root,relative);if(!p.startsWith(path.resolve(root)+path.sep))throw Error('Card revision path escapes archive');return p;}
function amendment(m){const u=m?.[KEY];if(!u)return null;if(u.schema!=='bookwormcard-player-wording-v1'||u.input_version!==35||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!=='libfile_08b0551ef0b0819190a92a05888c2118')throw Error('Card revision predecessor mismatch');return u;}
function receipt(m,root=ROOT){const u=amendment(m);if(!u)return null;const raw=fs.readFileSync(inside(root,u.receipt_path));if(sha(raw)!==u.receipt_sha256)throw Error('Card revision receipt changed');const c=JSON.parse(raw);if(c.input_version!==35||c.predecessor_sha256!==BASE||c.schema!=='bookwormcard-wording-preservation-v1')throw Error('Card revision receipt identity mismatch');return c;}
function decode(root,relative,seen=new Set()){
 if(seen.has(relative))throw Error('Cyclic card snapshot');seen.add(relative);
 const raw=fs.readFileSync(inside(root,relative));if(!raw.subarray(0,200).includes(Buffer.from('lossless-payload-')))return raw;
 const r=JSON.parse(raw);let value;
 if(r.schema==='lossless-payload-reference-v1')value=decode(root,r.target,seen);
 else if(r.schema==='lossless-payload-byte-splices-v1'){
  const basis=decode(root,r.basis,seen);if(sha(basis)!==r.basis_sha256)throw Error('Card snapshot basis changed');let cursor=0;const parts=[];
  for(const [a,b,s]of r.operations){if(!Number.isInteger(a)||!Number.isInteger(b)||a<cursor||b<a||b>basis.length)throw Error('Invalid card snapshot delta');parts.push(basis.subarray(cursor,a),Buffer.from(s,'base64'));cursor=b;}
  parts.push(basis.subarray(cursor));value=Buffer.concat(parts);
 }else return raw;
 if(value.length!==r.bytes||sha(value)!==r.sha256)throw Error('Card snapshot reconstruction changed');return value;
}
let cache;
function state(root=ROOT){const p=inside(root,'RELEASE_MANIFEST.json');if(!fs.existsSync(p))return {c:null,rows:new Map()};const st=fs.statSync(p),key=[p,st.size,st.mtimeMs].join('\0');if(cache?.key===key)return cache;const m=JSON.parse(fs.readFileSync(p)),c=receipt(m,root);return cache={key,m,c,rows:new Map((c?.changes||[]).map(r=>[r.path,r]))};}
function readPredecessorPath(root,relative){const {rows}=state(root),r=rows.get(relative);if(!r)return combined.readPredecessorPath(root,relative);const raw=decode(root,r.storage_path);if(raw.length!==r.before_bytes||sha(raw)!==r.before_sha256)throw Error('Changed v35 predecessor bytes '+relative);return raw;}
function currentArtifactHash(m,relative,expected){const c=receipt(m);if(!c)return expected;const r=c.changes.find(r=>r.path===relative&&r.before_sha256===expected);return combined.currentArtifactHash(m,relative,r?.after_sha256||expected);}
function projectedManifest(m){m=combined.projectedManifest(m);const c=receipt(m);if(!c)return m;const before=JSON.parse(readPredecessorPath(ROOT,'RELEASE_MANIFEST.json')),current={...m};delete current[KEY];if(!require('node:util').isDeepStrictEqual(current,before))throw Error('Unlisted card revision metadata change');return before;}
function currentPublicDebt(m,tree,bytes){if(combined.currentPublicDebt(m,tree,bytes))return true;const c=receipt(m);return !!c&&c.public_after.tree_sha256===tree&&c.public_after.bytes===bytes;}
function authorizedPublicAsset(m,relative,bytes){if(combined.authorizedPublicAsset(m,relative,bytes))return true;const c=receipt(m);if(!c)return false;const r=c.changes.find(r=>r.path==='public/'+relative);return !!r&&r.after_bytes===bytes&&sha(fs.readFileSync(inside(ROOT,r.path)))===r.after_sha256;}
module.exports={KEY,BASE,amendment,receipt,readPredecessorPath,currentArtifactHash,projectedManifest,currentPublicDebt,authorizedPublicAsset,decode};

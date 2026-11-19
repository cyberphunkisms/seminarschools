'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {readArchivePath}=require('./preserved-payload');
const card=require('./bookwormcard-wording-release-binding');
const ROOT=path.resolve(__dirname,'../..'),KEY='ml_writing_reconciliation_2026_10_29';
const BASE='926c3f22a77113304684ef6e23dfd5c916c526072d496c021a7c49799c37a6ee';
const ID='libfile_08b0551ef0b0819190a92a05888c2118';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const receipts=new Map(),routeMaps=new WeakMap();
function amendment(m){const u=m[KEY];if(!u)return null;if(u.schema!=='ml-writing-reconciliation-site-update-v1'||u.input_version!==34||u.predecessor_sha256!==BASE||u.canonical_archive_library_file_id!==ID)throw Error('ML writing reconciliation predecessor mismatch');return u;}
function receipt(m,field){const u=amendment(m);if(!u)return null;const p=u[field+'_path'],h=u[field+'_sha256'];if(!p||!h)throw Error('Missing ML reconciliation receipt '+field);const resolved=path.resolve(ROOT,p);if(!resolved.startsWith(ROOT+path.sep))throw Error('Receipt escapes the archive');const stat=fs.statSync(resolved,{bigint:true}),key=[resolved,h,stat.ino,stat.size,stat.mtimeNs].join('\0');if(receipts.has(key))return receipts.get(key);const raw=fs.readFileSync(resolved);if(sha(raw)!==h)throw Error('ML reconciliation receipt changed '+field);const c=JSON.parse(raw);if(c.input_version!==34||c.predecessor_sha256!==BASE)throw Error('ML reconciliation receipt identity mismatch '+field);receipts.set(key,c);return c;}
function readPredecessorFile(m,relative){const u=amendment(m);if(!u)return fs.readFileSync(path.join(ROOT,relative));const c=receipt(m,'preservation');if(!routeMaps.has(c))routeMaps.set(c,new Map(c.payloads.map(r=>[r.path,r])));const r=routeMaps.get(c).get(relative);if(!r)throw Error('Predecessor member not catalogued '+relative);const p=path.resolve(ROOT,r.storage_path);if(!p.startsWith(ROOT+path.sep))throw Error('Snapshot escapes archive');const raw=r.storage_encoding==='lossless-reference-v1'?readArchivePath(ROOT,r.storage_path):card.readPredecessorPath(ROOT,r.storage_path);if(raw.length!==r.bytes||sha(raw)!==r.sha256)throw Error('Predecessor payload changed '+relative);return raw;}
function currentArtifactHash(m,relative,expected){const u=amendment(m);if(!u?.artifact_transitions_sha256)return expected;const c=receipt(m,'artifact_transitions');const r=c.records.find(r=>r.path===relative&&r.before_sha256===expected);return card.currentArtifactHash(m,relative,r?r.after_sha256:expected);}
function at(o,p){return p.split('/').slice(1).reduce((o,k)=>o?.[k.replace(/~1/g,'/').replace(/~0/g,'~')],o);}
function put(o,p,value){const ks=p.split('/').slice(1).map(k=>k.replace(/~1/g,'/').replace(/~0/g,'~'));const last=ks.pop();let target=o;for(const k of ks)target=target[k];target[last]=value;}
function projectedManifest(m){m=card.projectedManifest(m);if(!amendment(m))return m;const before=JSON.parse(readPredecessorFile(m,'RELEASE_MANIFEST.json')),view=JSON.parse(JSON.stringify(m));delete view[KEY];const c=receipt(m,'metadata_transitions');for(const r of c.records){if(sha(JSON.stringify(at(view,r.pointer)))!==r.after_sha256||sha(JSON.stringify(at(before,r.pointer)))!==r.before_sha256)throw Error('Unlisted metadata transition '+r.pointer);put(view,r.pointer,at(before,r.pointer));}if(JSON.stringify(view)!==JSON.stringify(before))throw Error('Current release contains an unlisted historical metadata change');return before;}
function publicReceipt(m){const u=amendment(m);if(!u?.public_asset_receipt_sha256)return null;const c=receipt(m,'public_asset_receipt');if(c.unknown_public_changes!==0||c.original_asset_ceilings_changed!==false||c.canonical_owner_changes!==3)throw Error('Public update scope changed');for(const [rel,h]of Object.entries(c.unchanged_budgets)){if(sha(fs.readFileSync(path.join(ROOT,rel)))!==h)throw Error('Original asset budget changed '+rel);}return c;}
function currentPublicDebt(m,tree,bytes){if(card.currentPublicDebt(m,tree,bytes))return true;const c=publicReceipt(m);return !!c&&c.after.tree_sha256===tree&&c.after.bytes===bytes;}
function authorizedPublicAsset(m,relative,bytes){if(card.authorizedPublicAsset(m,relative,bytes))return true;const c=publicReceipt(m);if(!c)return false;const r=c.changes.find(r=>r.path===relative);return !!r?.after&&r.after.bytes===bytes&&sha(fs.readFileSync(path.join(ROOT,'public',relative)))===r.after.sha256;}
function projectCanonicalPredecessor(entries,m){
 if(!amendment(m))return entries;
 const c=receipt(m,'canonical_changes');
 return entries.map(e=>{const {semantic_sha256,...raw}=e;const r=c.changes.find(x=>x.id===raw.id&&raw.id);return r&&require('node:util').isDeepStrictEqual(raw,r.after)?structuredClone(r.before):e;});
}
module.exports={KEY,BASE,ID,amendment,receipt,readPredecessorFile,currentArtifactHash,projectedManifest,publicReceipt,currentPublicDebt,authorizedPublicAsset,projectCanonicalPredecessor};

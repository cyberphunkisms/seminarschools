'use strict';
// Record approved source assets exactly while preserving the original limits.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'../..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function receipt(manifest){
  const update=manifest.website_update_2026_11_06;
  if(!update?.public_asset_receipt_path)return null;
  if(update.predecessor_archive_sha256!=='ae2c125478efe3f2ba75faae4ced560fcd7f7e6e82b8f667352a50c5a68c3395')throw Error('Website predecessor identity changed');
  const p=path.resolve(ROOT,update.public_asset_receipt_path);
  if(!p.startsWith(ROOT+path.sep))throw Error('Asset receipt leaves source tree');
  const raw=fs.readFileSync(p);
  if(sha(raw)!==update.public_asset_receipt_sha256)throw Error('Website asset receipt changed');
  const record=JSON.parse(raw);
  if(record.schema!=='website-public-assets-2026-11-06-v1'||record.original_ceilings_changed!==false)throw Error('Invalid website asset receipt');
  for(const row of record.unchanged_budgets)if(sha(fs.readFileSync(path.join(ROOT,row.path)))!==row.sha256)throw Error('Original asset limit changed');
  return record;
}
function exactAggregate(manifest,tree,bytes){const r=receipt(manifest);return !!r&&r.after.tree_sha256===tree&&r.after.bytes===bytes;}
function exactAsset(manifest,relative,bytes){const r=receipt(manifest),row=r?.approved_oversized_assets.find(row=>row.path===relative);return !!row&&row.bytes===bytes&&sha(fs.readFileSync(path.join(ROOT,'public',relative)))===row.sha256;}
module.exports={exactAggregate,exactAsset};

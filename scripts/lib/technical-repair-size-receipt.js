// Exact preserved asset receipt. Original performance limits remain unchanged.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'../..');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function receipt(manifest){
 const link=manifest.technical_repairs_2026_11_15;
 if(!link?.size_receipt_path)return null;
 const name=path.resolve(ROOT,link.size_receipt_path);
 if(!name.startsWith(ROOT+path.sep))throw Error('Invalid receipt path');
 const raw=fs.readFileSync(name);
 if(sha(raw)!==link.size_receipt_sha256)throw Error('Size receipt changed');
 const r=JSON.parse(raw);
 if(r.schema!=='preserved-public-size-debt-v1'||r.input_source_version!==121||r.original_ceilings_changed!==false)throw Error('Invalid size receipt');
 for(const b of r.unchanged_budgets)if(sha(fs.readFileSync(path.join(ROOT,b.path)))!==b.sha256)throw Error('Original size budget changed');
 return r;
}
function exactAsset(manifest,relative,size){
 const row=receipt(manifest)?.assets.find(x=>x.path===relative);
 if(!row||row.bytes!==size)return false;
 const source=path.join(ROOT,relative),pub=path.join(ROOT,'public',relative);
 return fs.existsSync(source)&&fs.existsSync(pub)&&sha(fs.readFileSync(source))===row.sha256&&sha(fs.readFileSync(pub))===row.sha256;
}
function exactAggregate(manifest,tree,bytes){const r=receipt(manifest);return !!r&&r.aggregate.tree_sha256===tree&&r.aggregate.bytes===bytes;}
function retired(manifest,relative){
 const row=receipt(manifest)?.retired.find(x=>x.path===relative);
 return !!row&&!fs.existsSync(path.join(ROOT,'public',relative))&&fs.existsSync(path.join(ROOT,relative))&&sha(fs.readFileSync(path.join(ROOT,relative)))===row.sha256;
}
module.exports={exactAsset,exactAggregate,retired};

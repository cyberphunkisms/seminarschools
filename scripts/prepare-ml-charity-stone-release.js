'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const {KEY,BASE,CONTRACT,sha}=require('./lib/ml-charity-stone-release-binding');
const root=path.resolve(__dirname,'..');
const option=name=>process.argv.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const inventoryPath=option('--predecessor-manifest'),releasePath=option('--predecessor-release');
assert(inventoryPath&&releasePath,'Pass the unmodified v25 payload manifest and release manifest');
const baseline=JSON.parse(fs.readFileSync(inventoryPath)),prior=JSON.parse(fs.readFileSync(releasePath));
assert.equal(baseline.file_count,21602);assert.equal(baseline.files.length,21602);
const read=p=>fs.readFileSync(path.join(root,p));
const currentRelease=JSON.parse(read('RELEASE_MANIFEST.json'));
for(const [key,value]of Object.entries(prior))assert.equal(JSON.stringify(currentRelease[key]),JSON.stringify(value),'Prior release field changed '+key);
const c=JSON.parse(read(CONTRACT));assert.equal(c.predecessor_archive_sha256,BASE);assert.equal(c.input_library_version,25);
c.baseline_payloads=baseline.files;
c.prior_release_fields=Object.fromEntries(Object.entries(prior).map(([k,v])=>[k,sha(JSON.stringify(v))]));
fs.writeFileSync(path.join(root,CONTRACT),JSON.stringify(c,null,2)+'\n');
// Refresh existing public counterparts only. Private provenance, manuscripts,
// export datasets and operator scripts remain in their established locations.
let publicCopies=0;
const oldByPath=new Map(baseline.files.map(f=>[f.path,f]));
for(const old of baseline.files){
 if(old.path.startsWith('public/')||!oldByPath.has('public/'+old.path))continue;
 const current=read(old.path);
 if(sha(current)!==old.sha256){fs.writeFileSync(path.join(root,'public',old.path),current);publicCopies++;}
}
const metadata=JSON.parse(read('public/site-release.json'));
metadata.ml_charity_stone_amendment={date:'2026-10-27',input_library_version:25,canonical_entries:1275,reading_list_positions:580};
fs.writeFileSync(path.join(root,'public/site-release.json'),JSON.stringify(metadata,null,2)+'\n');
const ignored=new Set(['node_modules','.git','__pycache__']);
function files(dir,prefix=''){
 const result=[];
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(ignored.has(e.name))continue;
  const relative=prefix?prefix+'/'+e.name:e.name;
  assert(!e.isSymbolicLink(),'Unexpected symlink '+relative);
  if(e.isDirectory())result.push(...files(path.join(dir,e.name),relative));
  else if(e.isFile())result.push(relative);
 }
 return result;
}
const changed={},artifacts={},added=[];
for(const relative of files(root).sort()){
 if(relative==='RELEASE_MANIFEST.json'||relative==='PACKAGE_CONTENTS_SHA256.json')continue;
 const hash=sha(read(relative)),old=oldByPath.get(relative);
 if(!old){added.push(relative);artifacts[relative]=hash;continue;}
 if(hash===old.sha256)continue;
 assert(!relative.startsWith('EDITABLE_MASTERS/'),'Editable master changed '+relative);
 assert(relative!=='CHARTER.txt','Protected CORE changed');
 changed[relative]=old.sha256;artifacts[relative]=hash;
}
for(const old of baseline.files)assert(fs.existsSync(path.join(root,old.path)),'Lost predecessor path '+old.path);
const amendment={
 schema:'ml-charity-stone-update-v1',input_version:25,predecessor_sha256:BASE,
 library_file_id:'libfile_08b0551ef0b0819190a92a05888c2118',
 date:'2026-10-27',preservation_contract:CONTRACT,
 before_canonical_count:1271,after_canonical_count:1275,
 changed_canonical_owners:8,added_canonical_owners:4,
 reading_list_positions:580,supplied_uncertain_positions:177,
 validation_scope:'Focused canonical amendment and derived ML surfaces with whole-archive predecessor preservation. Historical release fields remain unchanged. This amendment does not assert a fresh global site certification or deployment.',
 predecessor_artifact_sha256:changed,artifact_sha256:artifacts,added_paths:added,
};
currentRelease[KEY]=amendment;
fs.writeFileSync(path.join(root,'RELEASE_MANIFEST.json'),JSON.stringify(currentRelease,null,2)+'\n');
console.log(JSON.stringify({changed_existing_files:Object.keys(changed).length,added_files:added.length,public_counterparts_refreshed:publicCopies}));

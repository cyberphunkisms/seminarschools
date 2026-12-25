'use strict';
// Regenerate only the current editable public-source retrieval mirror. This
// does not rewrite ML* bodies, advance game state, or sync to any external host.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
if(process.env.SS_RELEASE_ARTIFACT_PROFILE!=='editable-authoring')throw Error('Current public-source retrieval refresh requires editable-authoring scope');
require('./lib/release-artifact-profile.cjs').releaseArtifactProfile(ROOT,'editable-authoring');
const rows=fs.readFileSync(path.join(ROOT,'hf_export/data/all_meaninglib_rows.jsonl'),'utf8').trim().split(/\n/).map(JSON.parse);
const stamps=new Set(rows.map(r=>r.exported_at));
if(stamps.size!==1||!stamps.values().next().value||Number.isNaN(Date.parse(stamps.values().next().value)))throw Error('Existing single snapshot timestamp required');
const env={...process.env,MEPHISTODATA_GENERATED_AT:stamps.values().next().value};
for(const args of [['scripts/export-meaninglib-dataset.js','--ml-only'],['scripts/build-meaninglib-search.js'],['scripts/build-ai-access-pack.js']]){
 const run=spawnSync(process.execPath,args,{cwd:ROOT,env,stdio:'inherit'});
 if(run.error)throw run.error;if(run.status!==0)process.exit(run.status||1);
}
const activation='polymyth/mephistodata-activation.md';
if(!fs.readFileSync(path.join(ROOT,activation)).equals(fs.readFileSync(path.join(ROOT,'public',activation))))
 throw Error('Activation guide changed after the public build; regenerate the public artifact before certification');

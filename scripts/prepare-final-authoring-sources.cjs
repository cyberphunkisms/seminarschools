'use strict';
// Exact source-only repairs retained from reviewed native/public variants.
// Run before release identity so the copied homepage and asset manifest
// describe the same final editable source. The public builder repeats this
// idempotent function under the same verified repository writer lease.
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
function prepareFinalAuthoringSources(ROOT=root){
 require('../release/extensions/pilot-fallback/publish.cjs').source(ROOT);
 require('../release/extensions/leizu-continuity/publish.cjs').source(ROOT);
 require('./revise-home.cjs').apply(ROOT,{sourceOnly:true});
 require('../release/extensions/leizu-scholarship/publish.cjs').source(ROOT);
 require('../release/extensions/dynamic-link-continuity/publish.cjs').source(ROOT);
 require('../release/saul-map-archive-fallback/publish.cjs').prepareAuthoring(ROOT);
}
if(require.main===module){
 execFileSync(process.execPath,[path.join(root,'scripts/run-python.js'),path.join(root,'scripts/assert-build-lock.py')],{cwd:root,stdio:'inherit'});
 prepareFinalAuthoringSources(root);
 console.log('Final reviewed authoring sources prepared before release identity.');
}
module.exports={prepareFinalAuthoringSources};
